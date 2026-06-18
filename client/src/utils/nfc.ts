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
  if (!text.startsWith(NFC_PREFIX)) return null;

  try {
    const data = JSON.parse(text.slice(NFC_PREFIX.length)) as CompactCarnet;
    if (!data.id || !data.n || !data.a || !data.e) return null;
    return fromCompact(data);
  } catch {
    return null;
  }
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
  await ndef.write({
    records: [{ recordType: 'text', data: payload }],
  });
}

export function startNfcScan(
  onRead: (carnet: Carnet) => void,
  onError: (message: string) => void
): () => void {
  if (!isNfcSupported()) {
    onError('Web NFC no está disponible. Usa Chrome en Android con HTTPS.');
    return () => {};
  }

  const ndef = new NDEFReader();
  let active = true;

  const handleReading = (event: NDEFReadingEvent) => {
    if (!active) return;

    for (const record of event.message.records) {
      const decoder = new TextDecoder(record.encoding || 'utf-8');
      let text = '';

      if (record.recordType === 'text') {
        text = decoder.decode(record.data);
      } else if (record.recordType === 'url') {
        text = decoder.decode(record.data);
      } else if (record.recordType === 'mime' && record.mediaType === 'text/plain') {
        text = decoder.decode(record.data);
      }

      const carnet = parseNfcPayload(text);
      if (carnet) {
        onRead(carnet);
        return;
      }
    }

    onError('La etiqueta NFC no contiene un carnet válido de esta app.');
  };

  ndef.addEventListener('reading', handleReading);
  ndef.addEventListener('readingerror', () => {
    if (active) onError('No se pudo leer la etiqueta NFC.');
  });

  ndef.scan().catch(() => {
    if (active) onError('No se pudo iniciar el escaneo NFC. Verifica permisos.');
  });

  return () => {
    active = false;
    ndef.removeEventListener('reading', handleReading);
  };
}
