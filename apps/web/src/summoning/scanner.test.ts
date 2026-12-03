import { describe, expect, it } from 'vitest';
import { sameSerial } from '../crypt/descriptor';
import { CRYPT_DEVICES } from '../crypt/devices';
import { createVirtualTransport, seededRandom } from '../transport/virtual';
import { SCAN_ADDRESSES, SCAN_BAUDS, scan, scanConfigs } from './scanner';
import type { ScanEvent } from './scanner';

const FAST = { listenMs: 2, responseTimeoutMs: 3 };

async function collect(events: AsyncGenerator<ScanEvent>): Promise<ScanEvent[]> {
  const out: ScanEvent[] = [];
  for await (const e of events) out.push(e);
  return out;
}

describe('scanner', () => {
  it('lists 32 settings, common bauds first', () => {
    const configs = scanConfigs();
    expect(configs).toHaveLength(SCAN_BAUDS.length * 4);
    expect(configs[0]).toEqual({ baud: 9600, dataBits: 8, parity: 'none', stopBits: 1 });
    expect(configs[1]).toEqual({ baud: 9600, dataBits: 8, parity: 'even', stopBits: 1 });
    expect(configs[2]).toEqual({ baud: 9600, dataBits: 8, parity: 'odd', stopBits: 1 });
    expect(configs[3]).toEqual({ baud: 9600, dataBits: 8, parity: 'none', stopBits: 2 });
    expect(configs[4]?.baud).toBe(19200);
  });

  for (const device of CRYPT_DEVICES) {
    it(`confirms ${device.id} with its true settings and stops`, async () => {
      const transport = createVirtualTransport(device, { random: seededRandom(7) });
      const events = await collect(scan(transport, FAST));
      const last = events[events.length - 1];
      expect(last?.type).toBe('confirmed');
      if (last?.type !== 'confirmed') return;
      expect(sameSerial(last.config, device.serial)).toBe(true);
      expect(last.address).toBe(device.address);
      expect(events.filter((e) => e.type === 'confirmed')).toHaveLength(1);
      expect(events.some((e) => e.type === 'trying')).toBe(true);
      expect(SCAN_ADDRESSES).toContain(last.address);
    });
  }

  it('fails when nothing answers at any setting', async () => {
    const device = CRYPT_DEVICES[0];
    if (device === undefined) throw new Error('missing device');
    const silentTransport = createVirtualTransport(
      { ...device, address: 99 },
      { random: seededRandom(1) },
    );
    const events = await collect(scan(silentTransport, FAST));
    expect(events[events.length - 1]).toEqual({
      type: 'failed',
      reason: 'no device answered at any known setting',
    });
  }, 20_000);

  it('stops with a cancelled event when aborted', async () => {
    const device = CRYPT_DEVICES[0];
    if (device === undefined) throw new Error('missing device');
    const controller = new AbortController();
    controller.abort();
    const events = await collect(
      scan(createVirtualTransport(device), { ...FAST, signal: controller.signal }),
    );
    expect(events).toEqual([{ type: 'failed', reason: 'cancelled' }]);
  });
});
