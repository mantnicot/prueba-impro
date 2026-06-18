/// <reference types="vite/client" />

interface NDEFRecord {
  recordType: string;
  mediaType?: string;
  encoding?: string;
  data?: BufferSource;
}

interface NDEFMessage {
  records: NDEFRecord[];
}

interface NDEFReadingEvent extends Event {
  serialNumber?: string;
  message: NDEFMessage;
}

interface NDEFWriteOptions {
  records: Array<{
    recordType: string;
    data: string | BufferSource;
    mediaType?: string;
  }>;
  overwrite?: boolean;
}

declare class NDEFReader extends EventTarget {
  onreading: ((event: NDEFReadingEvent) => void) | null;
  onreadingerror: ((event: Event) => void) | null;
  scan(options?: { signal?: AbortSignal }): Promise<void>;
  write(options: NDEFWriteOptions & { overwrite?: boolean }): Promise<void>;
  addEventListener(type: 'reading', listener: (event: NDEFReadingEvent) => void): void;
  addEventListener(type: 'readingerror', listener: () => void): void;
  removeEventListener(type: 'reading', listener: (event: NDEFReadingEvent) => void): void;
  removeEventListener(type: 'readingerror', listener: () => void): void;
}
