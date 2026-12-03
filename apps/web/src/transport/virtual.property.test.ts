import { buildReadRequest, checkCrc, parseResponse } from '@necrobaud/codec';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { sameSerial } from '../crypt/descriptor';
import { CRYPT_DEVICES } from '../crypt/devices';
import { createVirtualTransport, seededRandom } from './virtual';
import type { SerialConfig } from './types';

const configArb: fc.Arbitrary<SerialConfig> = fc.record({
  baud: fc.constantFrom(1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200),
  dataBits: fc.constantFrom<7 | 8>(7, 8),
  parity: fc.constantFrom<'none' | 'even' | 'odd'>('none', 'even', 'odd'),
  stopBits: fc.constantFrom<1 | 2>(1, 2),
});

async function listen(
  deviceIndex: number,
  config: SerialConfig,
  address: number,
  seed: number,
): Promise<Uint8Array[]> {
  const device = CRYPT_DEVICES[deviceIndex];
  if (device === undefined) throw new Error('missing device');
  const transport = createVirtualTransport(device, { random: seededRandom(seed), now: () => 0 });
  const heard: Uint8Array[] = [];
  transport.onData((bytes) => heard.push(bytes));
  await transport.open(config);
  const req = buildReadRequest({ address, fn: 3, start: 0, quantity: 1 });
  if (!req.ok) throw new Error('bad request');
  await transport.write(req.value);
  await Promise.resolve();
  return heard;
}

describe('virtual transport', () => {
  it('answers with a valid frame when the settings match', async () => {
    for (const [i, device] of CRYPT_DEVICES.entries()) {
      const heard = await listen(i, device.serial, device.address, 1);
      expect(heard).toHaveLength(1);
      expect(parseResponse(heard[0] ?? new Uint8Array(), { fn: 3 }).ok).toBe(true);
    }
  });

  it('rejects write before open', async () => {
    const device = CRYPT_DEVICES[0];
    if (device === undefined) throw new Error('missing device');
    const t = createVirtualTransport(device);
    const result = await t.write(new Uint8Array([1]));
    expect(result).toEqual({ ok: false, error: { kind: 'not_open' } });
  });

  /**
   * Property: wrong settings never produce a valid CRC frame.
   * **Validates: Requirements 3.2**
   */
  it('wrong settings never produce a valid CRC frame', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: CRYPT_DEVICES.length - 1 }),
        configArb,
        fc.integer({ min: 1, max: 247 }),
        fc.integer(),
        async (deviceIndex, config, address, seed) => {
          const device = CRYPT_DEVICES[deviceIndex];
          fc.pre(device !== undefined && !sameSerial(config, device.serial));
          const heard = await listen(deviceIndex, config, device?.address ?? address, seed);
          for (const bytes of heard) {
            expect(checkCrc(bytes).ok).toBe(false);
          }
        },
      ),
    );
  });
});
