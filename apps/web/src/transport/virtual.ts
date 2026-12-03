import { checkCrc } from '@necrobaud/codec';
import { sameSerial } from '../crypt/descriptor';
import type { DeviceDescriptor } from '../crypt/descriptor';
import { respond } from '../crypt/virtualDevice';
import type { DataCallback, SerialConfig, Transport, TransportResult, Unsubscribe } from './types';

export interface VirtualTransportOptions {
  /** Uniform random numbers in [0, 1). Defaults to Math.random. */
  random?: () => number;
  /** Clock in milliseconds, used for value drift. Defaults to Date.now. */
  now?: () => number;
}

const MAX_NOISE_BYTES = 16;

/** Small seeded generator for reproducible noise in tests. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Garbage as heard from a device that runs at other settings.
 * Guaranteed not to carry a valid CRC.
 */
export function noiseBytes(random: () => number): Uint8Array {
  const length = 1 + Math.floor(random() * MAX_NOISE_BYTES);
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) bytes[i] = Math.floor(random() * 256) & 0xff;
  if (checkCrc(bytes).ok) {
    // A single changed byte always breaks a CRC-16.
    const last = length - 1;
    bytes[last] = ((bytes[last] ?? 0) ^ 0xff) & 0xff;
  }
  return bytes;
}

/**
 * Transport that talks to one virtual device. When the opened settings differ from
 * the device's own, it stays silent or returns random bytes, like real hardware.
 */
export function createVirtualTransport(
  device: DeviceDescriptor,
  options: VirtualTransportOptions = {},
): Transport {
  const random = options.random ?? Math.random;
  const now = options.now ?? Date.now;
  const listeners = new Set<DataCallback>();
  let config: SerialConfig | undefined;

  function deliver(bytes: Uint8Array): void {
    queueMicrotask(() => {
      for (const listener of [...listeners]) listener(bytes.slice());
    });
  }

  return {
    open(next: SerialConfig): Promise<TransportResult> {
      if (config !== undefined) {
        return Promise.resolve({ ok: false, error: { kind: 'already_open' } });
      }
      config = { ...next };
      return Promise.resolve({ ok: true, value: undefined });
    },
    write(bytes: Uint8Array): Promise<TransportResult> {
      if (config === undefined) {
        return Promise.resolve({ ok: false, error: { kind: 'not_open' } });
      }
      if (sameSerial(config, device.serial)) {
        const reply = respond(device, bytes, now());
        if (reply !== undefined) deliver(reply);
      } else if (random() < 0.5) {
        deliver(noiseBytes(random));
      }
      return Promise.resolve({ ok: true, value: undefined });
    },
    onData(callback: DataCallback): Unsubscribe {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    },
    close(): Promise<TransportResult> {
      if (config === undefined) {
        return Promise.resolve({ ok: false, error: { kind: 'not_open' } });
      }
      config = undefined;
      return Promise.resolve({ ok: true, value: undefined });
    },
  };
}
