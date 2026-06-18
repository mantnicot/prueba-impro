export const NFC_PREFIX = 'nfc-carnet:';
export const NFC_TEST_TEXT = 'HOLA-NFC-TEST';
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
  recordCount: number;
}

export interface NfcTagEvent {
  serialNumber: string;
  result: NfcReadResult;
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

function shortId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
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
    return new TextDecoder(encoding).decode(bytes);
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
    reason = 'Requiere HTTPS';
  } else if (!isAndroid) {
    canUse = false;
    reason = 'Solo Android (iPhone no soporta Web NFC)';
  } else if (!isChrome) {
    canUse = false;
    reason = 'Usa Google Chrome';
  } else if (!hasNdefReader) {
    canUse = false;
    reason = 'Actualiza Chrome desde Play Store';
  }

  return { secureContext, hasNdefReader, isAndroid, isChrome, canUse, reason, userAgent: ua };
}

export function isNfcSupported(): boolean {
  return getNfcDiagnostics().canUse;
}

function assertNfcReady(): void {
  const check = getNfcDiagnostics();
  if (!check.canUse) throw new Error(check.reason);
}

function vibrateOnTag(): void {
  navigator.vibrate?.([120, 60, 120]);
}

export function createCarnetLocal(payload: CreateCarnetPayload): Carnet {
  return {
    id: shortId(),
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

  try {
    const data = JSON.parse(raw.slice(prefixIndex + NFC_PREFIX.length)) as CompactCarnet;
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
      return { carnet, rawTexts, recordTypes, recordCount: message.records.length };
    }
  }

  return { carnet: null, rawTexts, recordTypes, recordCount: message.records.length };
}

export function getNfcPayloadSize(carnet: Carnet): number {
  return new TextEncoder().encode(encodeNfcPayload(carnet)).length;
}

/** Patrón oficial Google: async en onClick → await scan() → addEventListener */
export async function runNfcScan(
  callbacks: {
    onStarted: () => void;
    onTag: (event: NfcTagEvent) => void;
    onError: (message: string) => void;
  },
  signal?: AbortSignal
): Promise<() => void> {
  assertNfcReady();

  const ndef = new NDEFReader();

  const onReading = (event: NDEFReadingEvent) => {
    vibrateOnTag();
    callbacks.onTag({
      serialNumber: event.serialNumber ?? 'desconocido',
      result: parseNfcMessage(event.message),
    });
  };

  const onReadingError = () => {
    callbacks.onError('readingerror: no se pudieron leer los datos. Prueba más despacio.');
  };

  ndef.addEventListener('reading', onReading);
  ndef.addEventListener('readingerror', onReadingError);

  try {
    await ndef.scan(signal ? { signal } : undefined);
    callbacks.onStarted();
  } catch (err: unknown) {
    ndef.removeEventListener('reading', onReading);
    ndef.removeEventListener('readingerror', onReadingError);
    const msg = err instanceof Error ? err.message : 'Error desconocido';
    throw new Error(`scan() falló: ${msg}`);
  }

  return () => {
    ndef.removeEventListener('reading', onReading);
    ndef.removeEventListener('readingerror', onReadingError);
  };
}

/** Patrón oficial Google: async en onClick → await write() */
export async function writeNfcTag(carnet: Carnet): Promise<void> {
  assertNfcReady();

  const payload = encodeNfcPayload(carnet);
  const size = new TextEncoder().encode(payload).length;
  if (size > NFC_MAX_BYTES) {
    throw new Error(`Datos demasiado grandes (${size} bytes).`);
  }

  const ndef = new NDEFReader();
  await ndef.write({
    records: [{ recordType: 'text', data: payload }],
  });
}

export async function writeNfcTestTag(): Promise<void> {
  assertNfcReady();
  const ndef = new NDEFReader();
  await ndef.write({
    records: [{ recordType: 'text', data: NFC_TEST_TEXT }],
  });
}

export async function writeNfcRawText(text: string): Promise<void> {
  assertNfcReady();
  const ndef = new NDEFReader();
  await ndef.write({
    records: [{ recordType: 'text', data: text }],
  });
}
