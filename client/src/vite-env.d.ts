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
  message: NDEFMessage;
}

interface NDEFWriteOptions {
  records: Array<{
    recordType: string;
    data: string;
    mediaType?: string;
  }>;
}

declare class NDEFReader extends EventTarget {
  scan(): Promise<void>;
  write(options: NDEFWriteOptions): Promise<void>;
  addEventListener(type: 'reading', listener: (event: NDEFReadingEvent) => void): void;
  addEventListener(type: 'readingerror', listener: () => void): void;
  removeEventListener(type: 'reading', listener: (event: NDEFReadingEvent) => void): void;
  removeEventListener(type: 'readingerror', listener: () => void): void;
}
