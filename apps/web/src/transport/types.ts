import type { Result } from '@necrobaud/codec';

export type Parity = 'none' | 'even' | 'odd';

export interface SerialConfig {
  baud: number;
  dataBits: 7 | 8;
  parity: Parity;
  stopBits: 1 | 2;
}

export type TransportError =
  | { kind: 'unsupported' }
  | { kind: 'not_open' }
  | { kind: 'already_open' }
  | { kind: 'cancelled' }
  | { kind: 'io'; message: string };

export type TransportResult = Result<void, TransportError>;

export type DataCallback = (bytes: Uint8Array) => void;

/** Removes a previously registered callback. */
export type Unsubscribe = () => void;

/**
 * Byte pipe to a device. Real hardware and virtual devices implement the same interface.
 * Methods never throw: failures are returned as typed errors.
 */
export interface Transport {
  open(config: SerialConfig): Promise<TransportResult>;
  write(bytes: Uint8Array): Promise<TransportResult>;
  onData(callback: DataCallback): Unsubscribe;
  close(): Promise<TransportResult>;
}
