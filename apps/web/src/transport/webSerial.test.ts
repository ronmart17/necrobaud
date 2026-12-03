import { describe, expect, it } from 'vitest';
import type { SerialConfig } from './types';
import {
  BOOT_FLUSH_MS,
  createWebSerialTransport,
  getBrowserSerial,
  isWebSerialSupported,
  type SerialLike,
  type SerialPortLike,
  type SerialReaderLike,
} from './webSerial';

const config: SerialConfig = { baud: 9600, dataBits: 8, parity: 'even', stopBits: 1 };

interface FakePort {
  port: SerialPortLike;
  push(bytes: Uint8Array): void;
  written: Uint8Array[];
  opened: Array<Parameters<SerialPortLike['open']>[0]>;
  signals: Array<{ dataTerminalReady?: boolean; requestToSend?: boolean }>;
}

function createFakePort(): FakePort {
  const queue: Uint8Array[] = [];
  let waiting: ((r: { done: boolean; value?: Uint8Array }) => void) | undefined;
  let cancelled = false;
  const written: Uint8Array[] = [];
  const opened: FakePort['opened'] = [];
  const signals: FakePort['signals'] = [];
  const reader: SerialReaderLike = {
    read() {
      if (cancelled) return Promise.resolve({ done: true });
      const next = queue.shift();
      if (next !== undefined) return Promise.resolve({ done: false, value: next });
      return new Promise((resolve) => {
        waiting = resolve;
      });
    },
    cancel() {
      cancelled = true;
      waiting?.({ done: true });
      return Promise.resolve();
    },
    releaseLock() {},
  };
  const port: SerialPortLike = {
    readable: { getReader: () => reader },
    writable: {
      getWriter: () => ({
        write: (chunk) => {
          written.push(chunk.slice());
          return Promise.resolve();
        },
        releaseLock() {},
      }),
    },
    open: (o) => {
      opened.push(o);
      return Promise.resolve();
    },
    close: () => Promise.resolve(),
    setSignals: (sig) => {
      signals.push(sig);
      return Promise.resolve();
    },
  };
  return {
    port,
    signals,
    written,
    opened,
    push(bytes) {
      if (waiting !== undefined) {
        const w = waiting;
        waiting = undefined;
        w({ done: false, value: bytes });
      } else queue.push(bytes);
    },
  };
}

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('feature detection', () => {
  it('detects navigator.serial', () => {
    expect(isWebSerialSupported({ serial: {} })).toBe(true);
    expect(isWebSerialSupported({})).toBe(false);
    expect(isWebSerialSupported(undefined)).toBe(false);
    expect(getBrowserSerial({})).toBeUndefined();
  });
});

describe('web serial transport', () => {
  it('uses a 2000 ms boot flush by default', () => {
    expect(BOOT_FLUSH_MS).toBe(2000);
  });

  it('discards bytes received during the flush and delivers later ones', async () => {
    const fake = createFakePort();
    const serial: SerialLike = { requestPort: () => Promise.resolve(fake.port) };
    let release: () => void = () => {};
    const delays: number[] = [];
    const t = createWebSerialTransport({
      serial,
      delay: (ms) => {
        delays.push(ms);
        return new Promise((r) => {
          release = r;
        });
      },
    });
    const got: number[][] = [];
    t.onData((b) => got.push([...b]));

    const opening = t.open(config);
    await tick();
    fake.push(Uint8Array.of(0x42, 0x4f, 0x4f, 0x54)); // boot log
    await tick();
    release();
    expect((await opening).ok).toBe(true);
    fake.push(Uint8Array.of(0x11, 0x03));
    await tick();

    expect(delays).toEqual([2000]);
    expect(got).toEqual([[0x11, 0x03]]);
    expect(fake.opened[0]).toEqual({ baudRate: 9600, dataBits: 8, parity: 'even', stopBits: 1 });
    expect(fake.signals).toEqual([{ dataTerminalReady: false, requestToSend: false }]);

    expect((await t.write(Uint8Array.of(1, 2, 3))).ok).toBe(true);
    expect(fake.written.map((w) => [...w])).toEqual([[1, 2, 3]]);
    expect((await t.close()).ok).toBe(true);
  });

  it('returns typed errors instead of throwing', async () => {
    const none = createWebSerialTransport({ serial: undefined, delay: () => Promise.resolve() });
    const noSerial = await none.open(config);
    expect(noSerial.ok === false && noSerial.error.kind).toBe('unsupported');

    const notOpen = await none.write(Uint8Array.of(1));
    expect(notOpen.ok === false && notOpen.error.kind).toBe('not_open');

    const denied = createWebSerialTransport({
      serial: {
        requestPort: () => Promise.reject(Object.assign(new Error('none'), { name: 'NotFoundError' })),
      },
    });
    const cancelled = await denied.open(config);
    expect(cancelled.ok === false && cancelled.error.kind).toBe('cancelled');
  });
});
