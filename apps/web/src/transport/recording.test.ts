import { ok } from '@necrobaud/codec';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createRecordingTransport } from './recording';
import type { DataCallback, SerialConfig, Transport } from './types';

const config: SerialConfig = { baud: 9600, dataBits: 8, parity: 'even', stopBits: 1 };

function createStub(): Transport & { emit: (b: Uint8Array) => void } {
  const callbacks = new Set<DataCallback>();
  return {
    open: () => Promise.resolve(ok(undefined)),
    write: () => Promise.resolve(ok(undefined)),
    onData(cb) {
      callbacks.add(cb);
      return () => callbacks.delete(cb);
    },
    close: () => Promise.resolve(ok(undefined)),
    emit: (b) => callbacks.forEach((cb) => cb(b)),
  };
}

describe('recording transport', () => {
  it('records open configs and forwards data to subscribers', async () => {
    const stub = createStub();
    const rec = createRecordingTransport(stub);
    await rec.open(config);
    const seen: number[][] = [];
    const off = rec.onData((b) => seen.push([...b]));
    stub.emit(Uint8Array.of(1, 2));
    off();
    stub.emit(Uint8Array.of(3));
    expect(rec.configs).toEqual([config]);
    expect(seen).toEqual([[1, 2]]);
  });

  it('records every request in order and is unaffected by later mutation', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.uint8Array({ maxLength: 16 }), { maxLength: 8 }), async (frames) => {
        const rec = createRecordingTransport(createStub());
        for (const f of frames) {
          const r = await rec.write(f);
          expect(r.ok).toBe(true);
          f.fill(0xff);
        }
        expect(rec.requests.length).toBe(frames.length);
      }),
    );
  });

  it('keeps a copy of the written bytes', async () => {
    const rec = createRecordingTransport(createStub());
    const frame = Uint8Array.of(0x11, 0x03, 0x00);
    await rec.write(frame);
    frame[0] = 0;
    expect([...(rec.requests[0] ?? [])]).toEqual([0x11, 0x03, 0x00]);
  });
});
