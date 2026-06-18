export const NFC_PREFIX = 'nfc-carnet:';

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

export interface NfcDiagnostics {
  secureContext: boolean;
  hasNdefReader: boolean;
  isAndroid: boolean;
  isChrome: boolean;
  canUse: boolean;
  reason: string;
  userAgent: string;
}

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

export function decodeNdefRecord(record: NDEFRecord): string {
  const bytes = recordToBytes(record.data);
  if (bytes.length === 0) return '';

  const encoding = record.encoding || 'utf-8';

  if (record.recordType === 'text') {
    const langLength = bytes[0] & 0x3f;
    const textStart = 1 + langLength;
    if (textStart < bytes.length) {
      return new TextDecoder(encoding).decode(bytes.subarray(textStart));
    }
  }

  if (record.recordType === 'url') {
    const prefixCode = bytes[0];
    const prefixes = ['', 'http://www.', 'https://www.', 'http://', 'https://'];
    const prefix = prefixes[prefixCode] ?? '';
    return prefix + new TextDecoder(encoding).decode(bytes.subarray(1));
  }

  return new TextDecoder(encoding).decode(bytes);
}

export function getNfcDiagnostics(): NfcDiagnostics {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const secureContext = typeof window !== 'undefined' && window.isSecureContext;
  const hasNdefReader = typeof window !== 'undefined' && 'NDEFReader' in window;
  const isAndroid = /Android/i.test(ua);
  const isChrome = /Chrome\//i.test(ua) && !/Edg/i.test(ua) && !/OPR/i.test(ua);

  let reason = 'Listo para usar NFC';
  let canUse = true;

  if (!secureContext) {
    canUse = false;
    reason = 'Requiere HTTPS (abre la URL de Vercel, no un archivo local)';
  } else if (!isAndroid) {
    canUse = false;
    reason = 'Web NFC solo funciona en Android (iPhone no soportado)';
  } else if (!isChrome) {
    canUse = false;
    reason = 'Abre la app con Google Chrome (no Samsung Internet ni Firefox)';
  } else if (!hasNdefReader) {
    canUse = false;
    reason = 'Este Chrome no tiene Web NFC. Actualiza Chrome desde Play Store';
  }

  return { secureContext, hasNdefReader, isAndroid, isChrome, canUse, reason, userAgent: ua };
}

export function isNfcSupported(): boolean {
  return getNfcDiagnostics().canUse;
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
  const prefixIndex = raw.indexOf(NFC_PREFIX);
  if (prefixIndex === -1) return null;

  const payload = raw.slice(prefixIndex);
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
    if (carnet) return { carnet, rawTexts, recordTypes };
  }

  return { carnet: null, rawTexts, recordTypes };
}

export function getNfcPayloadSize(carnet: Carnet): number {
  return new TextEncoder().encode(encodeNfcPayload(carnet)).length;
}

function buildWriteRecords(payload: string) {
  return [{ recordType: 'text' as const, data: payload }];
}

/**
 * IMPORTANTE: debe llamarse de forma SÍNCRONA dentro del onClick del botón.
 * Chrome pierde el permiso si hay await/setState antes de scan() o write().
 */
export function beginNfcWrite(
  carnet: Carnet,
  onSuccess: () => void,
  onError: (message: string) => void
): void {
  const check = getNfcDiagnostics();
  if (!check.canUse) {
    onError(check.reason);
    return;
  }

  const payload = encodeNfcPayload(carnet);
  const size = new TextEncoder().encode(payload).length;
  if (size > NFC_MAX_BYTES) {
    onError(`Datos demasiado grandes (${size} bytes). Acorta empresa o cargo.`);
    return;
  }

  const ndef = new NDEFReader();

  ndef
    .write({ records: buildWriteRecords(payload), overwrite: true })
    .then(() => onSuccess())
    .catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Error desconocido';
      onError(`Error al escribir: ${msg}. ¿Acercaste la etiqueta vacía?`);
    });
}

/**
 * IMPORTANTE: llamar de forma SÍNCRONA en el onClick, sin async/await antes.
 */
export function beginNfcScan(
  onRead: (result: NfcReadResult) => void,
  onError: (message: string) => void,
  onStarted: () => void
): () => void {
  const check = getNfcDiagnostics();
  if (!check.canUse) {
    onError(check.reason);
    return () => {};
  }

  const ndef = new NDEFReader();
  let active = true;

  ndef.onreading = (event: NDEFReadingEvent) => {
    if (!active) return;
    onRead(parseNfcMessage(event.message));
  };

  ndef.onreadingerror = () => {
    if (!active) return;
    onError('Error leyendo la etiqueta. Mantén el móvil quieto 3 segundos sobre ella.');
  };

  ndef.scan().then(onStarted).catch((err: unknown) => {
    active = false;
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    onError(`No se pudo iniciar NFC: ${msg}`);
  });

  return () => {
    active = false;
    ndef.onreading = null;
    ndef.onreadingerror = null;
  };
}

/** Escaneo de una sola lectura; iniciar en onClick síncrono. */
export function beginNfcReadOnce(
  onResult: (result: NfcReadResult) => void,
  onError: (message: string) => void,
  onWaiting: () => void
): void {
  const stop = beginNfcScan(
    (result) => {
      stop();
      onResult(result);
    },
    (msg) => {
      stop();
      onError(msg);
    },
    onWaiting
  );
}
