import type { DataCallback, SerialConfig, Transport, TransportResult, Unsubscribe } from './types';

export interface RecordingTransport extends Transport {
  /** Copies of every request passed to write(), in order, including failed writes. */
  readonly requests: readonly Uint8Array[];
  /** Every config passed to open(), in order. */
  readonly configs: readonly SerialConfig[];
}

/** Wraps a transport and records every written request. Behaviour is otherwise unchanged. */
export function createRecordingTransport(inner: Transport): RecordingTransport {
  const requests: Uint8Array[] = [];
  const configs: SerialConfig[] = [];
  return {
    requests,
    configs,
    open(config: SerialConfig): Promise<TransportResult> {
      configs.push({ ...config });
      return inner.open(config);
    },
    write(bytes: Uint8Array): Promise<TransportResult> {
      requests.push(bytes.slice());
      return inner.write(bytes);
    },
    onData(callback: DataCallback): Unsubscribe {
      return inner.onData(callback);
    },
    close(): Promise<TransportResult> {
      return inner.close();
    },
  };
}
