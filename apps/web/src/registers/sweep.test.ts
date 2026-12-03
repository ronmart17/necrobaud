import { describe, expect, it } from 'vitest';
import { CRYPT_DEVICES } from '../crypt/devices';
import { createRecordingTransport } from '../transport/recording';
import type { Transport } from '../transport/types';
import { createVirtualTransport } from '../transport/virtual';
import { groupRuns, refresh, runRefreshLoop, sweep } from './sweep';
import type { RegisterReading, SweepTarget, Wait } from './sweep';

const FAST = { responseTimeoutMs: 20 };

async function openDevice(index: number) {
  const device = CRYPT_DEVICES[index];
  if (device === undefined) throw new Error('missing device');
  const recording = createRecordingTransport(createVirtualTransport(device, { now: () => 0 }));
  const opened = await recording.open(device.serial);
  if (!opened.ok) throw new Error('open failed');
  const target: SweepTarget = { address: device.address, baud: device.serial.baud };
  return { device, recording, target };
}

function keys(readings: readonly RegisterReading[], fn: 3 | 4): number[] {
  return readings.filter((r) => r.fn === fn).map((r) => r.register);
}

describe('sweep', () => {
  for (let i = 0; i < CRYPT_DEVICES.length; i++) {
    it(`finds exactly the mapped registers of virtual device ${i}`, async () => {
      const { device, recording, target } = await openDevice(i);
      const result = await sweep(recording, target, FAST);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const holding = Object.keys(device.holding).map(Number).sort((a, b) => a - b);
      const input = [
        ...Object.keys(device.input).map(Number),
        ...device.counters32.flatMap((c) => [c.start, c.start + 1]),
      ].sort((a, b) => a - b);
      expect(keys(result.value, 3)).toEqual(holding.filter((r) => r <= 199));
      expect(keys(result.value, 4)).toEqual(input.filter((r) => r <= 199));
    });
  }

  it('reads in blocks of 10 and retries one by one only after exception 02', async () => {
    const { device, recording, target } = await openDevice(0);
    await sweep(recording, target, FAST);
    const quantities = recording.requests.map((r) => ((r[4] ?? 0) << 8) | (r[5] ?? 0));
    expect(new Set(quantities)).toEqual(new Set([10, 1]));
    // First request is the block 0..9 of function 03.
    const first = recording.requests[0];
    expect(first?.[0]).toBe(device.address);
    expect(first?.[1]).toBe(3);
    expect(((first?.[2] ?? 0) << 8) | (first?.[3] ?? 0)).toBe(0);
    // 20 blocks per function, plus 10 single reads for each block that had an unmapped register.
    const blocks = quantities.filter((q) => q === 10).length;
    expect(blocks).toBe(40);
  });

  it('records raw values', async () => {
    const { recording, target } = await openDevice(0);
    const result = await sweep(recording, target, FAST);
    if (!result.ok) throw new Error('sweep failed');
    const holding1 = result.value.find((r) => r.fn === 3 && r.register === 1);
    expect(holding1?.raw).toBe(300);
  });

  it('returns a typed error when the transport is not open', async () => {
    const device = CRYPT_DEVICES[0];
    if (device === undefined) throw new Error('missing device');
    const result = await sweep(createVirtualTransport(device), { address: 17, baud: 9600 }, FAST);
    expect(result).toEqual({ ok: false, error: { kind: 'transport', error: { kind: 'not_open' } } });
  });

  it('returns cancelled when aborted', async () => {
    const { recording, target } = await openDevice(0);
    const controller = new AbortController();
    controller.abort();
    const result = await sweep(recording, target, { ...FAST, signal: controller.signal });
    expect(result).toEqual({ ok: false, error: { kind: 'cancelled' } });
    expect(recording.requests).toHaveLength(0);
  });

  it('does not retry on a silent device and moves on', async () => {
    const silent: Transport = {
      open: () => Promise.resolve({ ok: true, value: undefined }),
      write: () => Promise.resolve({ ok: true, value: undefined }),
      onData: () => () => undefined,
      close: () => Promise.resolve({ ok: true, value: undefined }),
    };
    const result = await sweep(silent, { address: 1, baud: 9600 }, { responseTimeoutMs: 1 });
    expect(result).toEqual({ ok: true, value: [] });
  });
});

describe('groupRuns', () => {
  it('groups consecutive registers per function, at most 10 each', () => {
    const known: RegisterReading[] = [
      ...Array.from({ length: 12 }, (_, i): RegisterReading => ({ fn: 4, register: 5 + i, raw: 0 })),
      { fn: 3, register: 0, raw: 0 },
      { fn: 3, register: 2, raw: 0 },
    ];
    expect(groupRuns(known)).toEqual([
      { fn: 3, start: 0, quantity: 1 },
      { fn: 3, start: 2, quantity: 1 },
      { fn: 4, start: 5, quantity: 10 },
      { fn: 4, start: 15, quantity: 2 },
    ]);
  });
});

describe('refresh loop', () => {
  it('refreshes known registers with fresh values on every tick and stops on abort', async () => {
    const device = CRYPT_DEVICES[0];
    if (device === undefined) throw new Error('missing device');
    let clock = 0;
    const transport = createVirtualTransport(device, { now: () => clock });
    await transport.open(device.serial);
    const target: SweepTarget = { address: device.address, baud: device.serial.baud };
    const first = await sweep(transport, target, FAST);
    if (!first.ok) throw new Error('sweep failed');

    const controller = new AbortController();
    const waits: number[] = [];
    const fakeWait: Wait = (ms) => {
      waits.push(ms);
      clock += ms;
      return Promise.resolve();
    };
    const updates: RegisterReading[][] = [];
    await runRefreshLoop(transport, target, first.value, {
      ...FAST,
      wait: fakeWait,
      signal: controller.signal,
      onUpdate: (u) => {
        if (!u.ok) throw new Error('refresh failed');
        updates.push(u.value);
        if (updates.length === 3) controller.abort();
      },
    });
    expect(waits).toEqual([2000, 2000, 2000]);
    expect(updates).toHaveLength(3);
    expect(keys(updates[2] ?? [], 4)).toEqual(keys(first.value, 4));
    // Input register 2 drifts with time, so it changed.
    const before = first.value.find((r) => r.fn === 4 && r.register === 2)?.raw;
    const after = updates[0]?.find((r) => r.fn === 4 && r.register === 2)?.raw;
    expect(after).not.toBe(before);
  });

  it('keeps old values when a refresh gets no answer', async () => {
    const silent: Transport = {
      open: () => Promise.resolve({ ok: true, value: undefined }),
      write: () => Promise.resolve({ ok: true, value: undefined }),
      onData: () => () => undefined,
      close: () => Promise.resolve({ ok: true, value: undefined }),
    };
    const known: RegisterReading[] = [{ fn: 3, register: 0, raw: 7 }];
    const result = await refresh(silent, { address: 1, baud: 9600 }, known, { responseTimeoutMs: 1 });
    expect(result).toEqual({ ok: true, value: known });
  });

  it('ends and reports when the transport fails', async () => {
    const device = CRYPT_DEVICES[0];
    if (device === undefined) throw new Error('missing device');
    const closed = createVirtualTransport(device);
    const controller = new AbortController();
    const updates: boolean[] = [];
    await runRefreshLoop(closed, { address: 17, baud: 9600 }, [{ fn: 3, register: 0, raw: 1 }], {
      ...FAST,
      wait: () => Promise.resolve(),
      signal: controller.signal,
      onUpdate: (u) => updates.push(u.ok),
    });
    expect(updates).toEqual([false]);
  });
});
