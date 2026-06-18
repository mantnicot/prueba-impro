export const NFC_PREFIX = 'nfc-carnet:';
export const NFC_MIME_TYPE = 'text/plain';

/** Máximo recomendado para etiquetas NTAG213/215 (sin foto en la etiqueta). */
export const NFC_MAX_BYTES = 480;

export interface Carnet {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string | null;
  empresa: string | null;
  cargo: string | null;
  foto: string | null;
  created_at: string;
}

export interface CreateCarnetPayload {
  nombre: string;
  apellido: string;
  email: string;
  telefono?: string;
  empresa?: string;
  cargo?: string;
  foto?: string;
}

export interface NfcReadResult {
  carnet: Carnet | null;
  rawTexts: string[];
  recordTypes: string[];
}

/** Formato compacto que se graba en la etiqueta NFC. */
interface CompactCarnet {
  id: string;
  n: string;
  a: string;
  e: string;
  t?: string;
  emp?: string;
  c?: string;
  ca: string;
}

function toCompact(carnet: Carnet): CompactCarnet {
  const compact: CompactCarnet = {
    id: carnet.id,
    n: carnet.nombre,
    a: carnet.apellido,
    e: carnet.email,
    ca: carnet.created_at,
  };
  if (carnet.telefono) compact.t = carnet.telefono;
  if (carnet.empresa) compact.emp = carnet.empresa;
  if (carnet.cargo) compact.c = carnet.cargo;
  return compact;
}

function fromCompact(data: CompactCarnet): Carnet {
  return {
    id: data.id,
    nombre: data.n,
    apellido: data.a,
    email: data.e,
    telefono: data.t ?? null,
    empresa: data.emp ?? null,
    cargo: data.c ?? null,
    foto: null,
    created_at: data.ca,
  };
}

function recordToBytes(data: BufferSource | undefined): Uint8Array {
  if (!data) return new Uint8Array(0);
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  return new Uint8Array(0);
}

/** Decodifica un registro NDEF (text, mime o url) a string legible. */
export function decodeNdefRecord(record: NDEFRecord): string {
  const bytes = recordToBytes(record.data);
  if (bytes.length === 0) return '';

  const encoding = record.encoding || 'utf-8';

  if (record.recordType === 'text') {
    // Los registros text NDEF incluyen: [status][idioma][texto]
    const langLength = bytes[0] & 0x3f;
    const textStart = 1 + langLength;
    if (textStart < bytes.length) {
      return new TextDecoder(encoding).decode(bytes.subarray(textStart));
    }
  }

  if (record.recordType === 'url') {
    // Primer byte es prefix code (0x00 = sin prefijo)
    const prefixCode = bytes[0];
    const prefixes = ['', 'http://www.', 'https://www.', 'http://', 'https://'];
    const prefix = prefixes[prefixCode] ?? '';
    const rest = new TextDecoder(encoding).decode(bytes.subarray(1));
    return prefix + rest;
  }

  return new TextDecoder(encoding).decode(bytes);
}

export function createCarnetLocal(payload: CreateCarnetPayload): Carnet {
  return {
    id: crypto.randomUUID(),
    nombre: payload.nombre.trim(),
    apellido: payload.apellido.trim(),
    email: payload.email.trim(),
    telefono: payload.telefono?.trim() || null,
    empresa: payload.empresa?.trim() || null,
    cargo: payload.cargo?.trim() || null,
    foto: payload.foto ?? null,
    created_at: new Date().toISOString(),
  };
}

export function encodeNfcPayload(carnet: Carnet): string {
  return `${NFC_PREFIX}${JSON.stringify(toCompact(carnet))}`;
}

export function parseNfcPayload(raw: string): Carnet | null {
  const text = raw.trim();

  // Buscar el prefijo aunque haya bytes basura delante (común en registros text mal decodificados)
  const prefixIndex = text.indexOf(NFC_PREFIX);
  if (prefixIndex === -1) return null;

  const payload = text.slice(prefixIndex);

  try {
    const data = JSON.parse(payload.slice(NFC_PREFIX.length)) as CompactCarnet;
    if (!data.id || !data.n || !data.a || !data.e) return null;
    return fromCompact(data);
  } catch {
    return null;
  }
}

export function parseNfcMessage(message: NDEFMessage): NfcReadResult {
  const rawTexts: string[] = [];
  const recordTypes: string[] = [];

  for (const record of message.records) {
    recordTypes.push(record.recordType);
    const text = decodeNdefRecord(record);
    if (text) rawTexts.push(text);

    const carnet = parseNfcPayload(text);
    if (carnet) {
      return { carnet, rawTexts, recordTypes };
    }
  }

  return { carnet: null, rawTexts, recordTypes };
}

export function getNfcPayloadSize(carnet: Carnet): number {
  return new TextEncoder().encode(encodeNfcPayload(carnet)).length;
}

export function isNfcSupported(): boolean {
  return typeof window !== 'undefined' && 'NDEFReader' in window;
}

export async function writeNfcTag(carnet: Carnet): Promise<void> {
  if (!isNfcSupported()) {
    throw new Error('Web NFC no está disponible en este dispositivo o navegador.');
  }

  const payload = encodeNfcPayload(carnet);
  const size = new TextEncoder().encode(payload).length;
  if (size > NFC_MAX_BYTES) {
    throw new Error(
      `Los datos son demasiado grandes para la etiqueta (${size} bytes). Reduce empresa o cargo.`
    );
  }

  const ndef = new NDEFReader();

  // MIME text/plain: sin prefijo de idioma (más fiable que recordType "text")
  await ndef.write({
    records: [
      {
        recordType: 'mime',
        mediaType: NFC_MIME_TYPE,
        data: payload,
      },
    ],
  });
}

export async function readNfcTagOnce(): Promise<NfcReadResult> {
  if (!isNfcSupported()) {
    throw new Error('Web NFC no está disponible. Usa Chrome en Android con HTTPS.');
  }

  return new Promise((resolve, reject) => {
    const ndef = new NDEFReader();

    const cleanup = () => {
      ndef.removeEventListener('reading', onReading);
      ndef.removeEventListener('readingerror', onReadingError);
    };

    const onReading = (event: NDEFReadingEvent) => {
      cleanup();
      resolve(parseNfcMessage(event.message));
    };

    const onReadingError = () => {
      cleanup();
      reject(new Error('Error al leer la etiqueta. Mantén el móvil quieto y vuelve a acercar.'));
    };

    ndef.addEventListener('reading', onReading);
    ndef.addEventListener('readingerror', onReadingError);

    ndef.scan().catch((err: unknown) => {
      cleanup();
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar el escaneo NFC';
      reject(new Error(`${msg}. ¿Diste permiso NFC a Chrome?`));
    });
  });
}

export async function startNfcScanSession(
  onRead: (result: NfcReadResult) => void,
  onError: (message: string) => void
): Promise<(() => void) | null> {
  if (!isNfcSupported()) {
    onError('Web NFC no está disponible. Usa Chrome en Android con HTTPS.');
    return null;
  }

  const ndef = new NDEFReader();
  let active = true;

  const handleReading = (event: NDEFReadingEvent) => {
    if (!active) return;
    onRead(parseNfcMessage(event.message));
  };

  const handleReadingError = () => {
    if (!active) return;
    onError('Se detectó la etiqueta pero falló la lectura. Intenta de nuevo más despacio.');
  };

  ndef.addEventListener('reading', handleReading);
  ndef.addEventListener('readingerror', handleReadingError);

  try {
    await ndef.scan();
  } catch (err: unknown) {
    active = false;
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    onError(`No se pudo iniciar NFC: ${msg}`);
    return null;
  }

  return () => {
    active = false;
    ndef.removeEventListener('reading', handleReading);
    ndef.removeEventListener('readingerror', handleReadingError);
  };
}
