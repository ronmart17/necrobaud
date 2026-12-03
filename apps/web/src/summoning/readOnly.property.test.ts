import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CRYPT_DEVICES } from '../crypt/devices';
import { refresh, sweep } from '../registers/sweep';
import { createRecordingTransport } from '../transport/recording';
import type { RecordingTransport } from '../transport/recording';
import { createVirtualTransport, seededRandom } from '../transport/virtual';
import { scan } from './scanner';

const FAST = { listenMs: 2, responseTimeoutMs: 3 };
const WRITE_CODES: readonly number[] = [0x05, 0x06, 0x0f, 0x10, 0x16, 0x17];
const READ_CODES: readonly number[] = [0x01, 0x02, 0x03, 0x04];

/** Function code of every recorded RTU request: byte index 1. */
function functionCodes(recorder: RecordingTransport): number[] {
  return recorder.requests.map((frame) => frame[1] ?? -1);
}

function expectReadOnly(recorder: RecordingTransport): void {
  const codes = functionCodes(recorder);
  expect(codes.length).toBeGreaterThan(0);
  for (const code of codes) {
    expect(WRITE_CODES).not.toContain(code);
    expect(READ_CODES).toContain(code);
  }
}

const deviceIndex = fc.integer({ min: 0, max: CRYPT_DEVICES.length - 1 });
/** Half of the runs use the real address, the rest an address nobody answers to. */
const addressChoice = fc.option(fc.integer({ min: 1, max: 247 }), { nil: undefined });

describe('read-only guarantee', () => {
  it('a full scan, sweep and refresh sends no write function code', async () => {
    // **Validates: Requirements 6.1, 6.2**
    await fc.assert(
      fc.asyncProperty(deviceIndex, fc.integer(), addressChoice, async (index, seed, address) => {
        const device = CRYPT_DEVICES[index];
        if (device === undefined) throw new Error('missing device');
        const descriptor = address === undefined ? device : { ...device, address };
        const recorder = createRecordingTransport(
          createVirtualTransport(descriptor, { random: seededRandom(seed) }),
        );

        let confirmed: { address: number; baud: number } | undefined;
        for await (const event of scan(recorder, FAST)) {
          if (event.type === 'confirmed') {
            confirmed = { address: event.address, baud: event.config.baud };
          }
        }
        if (confirmed !== undefined) {
          const swept = await sweep(recorder, confirmed, { responseTimeoutMs: 3 });
          if (swept.ok) await refresh(recorder, confirmed, swept.value, { responseTimeoutMs: 3 });
          await recorder.close();
        }
        expectReadOnly(recorder);
      }),
      { numRuns: 6 },
    );
  }, 60_000);
});
