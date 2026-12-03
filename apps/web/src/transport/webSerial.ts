import { err, ok } from '@necrobaud/codec';
import type { DataCallback, SerialConfig, Transport, TransportError, TransportResult, Unsubscribe } from './types';

/** Time to ignore bytes after opening a port, so boot logs are not mistaken for replies. */
export const BOOT_FLUSH_MS = 2000;

/* Minimal structural types for the parts of Web Serial we use (no DOM typings for it). */
export interface SerialReaderLike {
  read(): Promise<{ done: boolean; value?: Uint8Array }>;
  cancel(): Promise<void>;
  releaseLock(): void;
}
export interface SerialWriterLike {
  write(chunk: Uint8Array): Promise<void>;
  releaseLock(): void;
}
export interface SerialPortLike {
  readable: { getReader(): SerialReaderLike } | null;
  writable: { getWriter(): SerialWriterLike } | null;
  open(options: {
    baudRate: number;
    dataBits: number;
    parity: 'none' | 'even' | 'odd';
    stopBits: number;
  }): Promise<void>;
  close(): Promise<void>;
  /** Optional in the interface so test fakes may omit it; real Web Serial ports have it. */
  setSignals?(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void>;
}
export interface SerialLike {
  requestPort(): Promise<SerialPortLike>;
}

/** True when the browser exposes Web Serial. Otherwise the app falls back to Crypt mode. */
export function isWebSerialSupported(nav: object | undefined = globalThis.navigator): boolean {
  return nav !== undefined && 'serial' in nav && (nav as { serial?: unknown }).serial !== undefined;
}

export function getBrowserSerial(nav: object | undefined = globalThis.navigator): SerialLike | undefined {
  return isWebSerialSupported(nav) ? (nav as unknown as { serial: SerialLike }).serial : undefined;
}

export interface WebSerialOptions {
  serial?: SerialLike | undefined;
  flushMs?: number;
  /** Replaceable for tests. */
  delay?: (ms: number) => Promise<void>;
}

function toIoError(e: unknown): TransportError {
  if (e instanceof Error && e.name === 'NotFoundError') return { kind: 'cancelled' };
  return { kind: 'io', message: e instanceof Error ? e.message : String(e) };
}

const defaultDelay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export function createWebSerialTransport(options: WebSerialOptions = {}): Transport {
  const flushMs = options.flushMs ?? BOOT_FLUSH_MS;
  const delay = options.delay ?? defaultDelay;
  const callbacks = new Set<DataCallback>();

  let port: SerialPortLike | undefined;
  let reader: SerialReaderLike | undefined;
  let readLoop: Promise<void> = Promise.resolve();
  let flushing = false;

  async function pump(r: SerialReaderLike): Promise<void> {
    try {
      for (;;) {
        const { done, value } = await r.read();
        if (done) return;
        if (value === undefined || value.length === 0 || flushing) continue;
        for (const cb of [...callbacks]) cb(value.slice());
      }
    } catch {
      // Read errors end the loop; close() or the next open() recovers.
    }
  }

  async function teardown(): Promise<TransportResult> {
    const p = port;
    const r = reader;
    port = undefined;
    reader = undefined;
    flushing = false;
    try {
      if (r !== undefined) {
        await r.cancel();
        await readLoop;
        r.releaseLock();
      }
      if (p !== undefined) await p.close();
      return ok(undefined);
    } catch (e) {
      return err(toIoError(e));
    }
  }

  return {
    async open(config: SerialConfig): Promise<TransportResult> {
      if (port !== undefined) return err({ kind: 'already_open' });
      const serial = options.serial ?? getBrowserSerial();
      if (serial === undefined) return err({ kind: 'unsupported' });
      try {
        const p = await serial.requestPort();
        await p.open({
          baudRate: config.baud,
          dataBits: config.dataBits,
          parity: config.parity,
          stopBits: config.stopBits,
        });
        if (p.readable === null || p.writable === null) {
          await p.close();
          return err({ kind: 'io', message: 'port is not readable and writable' });
        }
        // Release DTR and RTS. On ESP32 and many USB-serial boards these lines drive the
        // reset/boot pins, and leaving them asserted keeps the device from answering.
        // The boot flush below then covers the restart this may cause.
        try {
          await p.setSignals?.({ dataTerminalReady: false, requestToSend: false });
        } catch {
          // Some adapters do not support control lines; carry on.
        }
        port = p;
        flushing = true;
        reader = p.readable.getReader();
        readLoop = pump(reader);
        await delay(flushMs);
        flushing = false;
        return ok(undefined);
      } catch (e) {
        const failure = toIoError(e);
        await teardown();
        return err(failure);
      }
    },

    async write(bytes: Uint8Array): Promise<TransportResult> {
      if (port?.writable == null) return err({ kind: 'not_open' });
      const writer = port.writable.getWriter();
      try {
        await writer.write(bytes);
        return ok(undefined);
      } catch (e) {
        return err(toIoError(e));
      } finally {
        writer.releaseLock();
      }
    },

    onData(callback: DataCallback): Unsubscribe {
      callbacks.add(callback);
      return () => {
        callbacks.delete(callback);
      };
    },

    async close(): Promise<TransportResult> {
      if (port === undefined) return err({ kind: 'not_open' });
      return teardown();
    },
  };
}
