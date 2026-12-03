import { describe, expect, it } from 'vitest';
import { CRYPT_DEVICES } from '../crypt/devices';
import { initialState, reducer } from '../board/state';
import type { Action, State } from '../board/state';
import { createVirtualTransport } from '../transport/virtual';
import type { Transport } from '../transport/types';
import {
  createPortCachingSerial,
  defaultTransportFactory,
  describeFailure,
  runSummon,
} from './summon';

const FAST = { listenMs: 1, responseTimeoutMs: 20 };
const WRITE_FUNCTIONS = new Set([0x05, 0x06, 0x0f, 0x10, 0x16, 0x17]);

function recorder(): { actions: Action[]; dispatch: (a: Action) => void; state: () => State } {
  const actions: Action[] = [];
  let state = initialState();
  return {
    actions,
    dispatch: (a) => {
      actions.push(a);
      state = reducer(state, a);
    },
    state: () => state,
  };
}

function device(id: string) {
  const d = CRYPT_DEVICES.find((x) => x.id === id);
  if (d === undefined) throw new Error(`missing device ${id}`);
  return d;
}

describe('runSummon', () => {
  it('dispatches every scan event and reports the confirmed device', async () => {
    const rec = recorder();
    const found: unknown[] = [];
    const transport = createVirtualTransport(device('possessed-inverter'));
    const outcome = await runSummon({
      transport,
      dispatch: rec.dispatch,
      scanOptions: FAST,
      onConfirmed: (f) => found.push(f),
    });
    expect(outcome.confirmed).toBe(true);
    expect(rec.actions.every((a) => a.type === 'scan')).toBe(true);
    expect(rec.state().phase).toBe('found');
    // One line per event, plus a "No answer" line for each setting the scan moved past.
    const log = rec.state().log;
    const noAnswer = log.filter((l) => l.text.startsWith('No answer at ')).length;
    expect(log.length - noAnswer).toBe(rec.actions.length);
    expect(found).toHaveLength(1);
  });

  it('never sends a write function code', async () => {
    const sent: Uint8Array[] = [];
    const inner = createVirtualTransport(device('possessed-inverter'));
    const spy: Transport = {
      ...inner,
      write: (bytes) => {
        sent.push(bytes);
        return inner.write(bytes);
      },
    };
    await runSummon({ transport: spy, dispatch: () => undefined, scanOptions: FAST });
    expect(sent.length).toBeGreaterThan(0);
    for (const frame of sent) expect(WRITE_FUNCTIONS.has(frame[1] ?? 0)).toBe(false);
  });

  it('stops on abort and ends in a failed state', async () => {
    const rec = recorder();
    const controller = new AbortController();
    controller.abort();
    const outcome = await runSummon({
      transport: createVirtualTransport(device('silent-drive')),
      dispatch: rec.dispatch,
      signal: controller.signal,
      scanOptions: FAST,
    });
    expect(outcome.confirmed).toBe(false);
    expect(outcome.message).toBe('cancelled');
    expect(rec.state().phase).toBe('failed');
  });

  it('turns a denied port request into a message instead of throwing', async () => {
    const rec = recorder();
    const denied: Transport = {
      open: () => Promise.resolve({ ok: false, error: { kind: 'cancelled' } }),
      write: () => Promise.resolve({ ok: false, error: { kind: 'not_open' } }),
      onData: () => () => undefined,
      close: () => Promise.resolve({ ok: false, error: { kind: 'not_open' } }),
    };
    const outcome = await runSummon({ transport: denied, dispatch: rec.dispatch });
    expect(outcome.confirmed).toBe(false);
    expect(outcome.message).toBe(describeFailure('cannot open port: cancelled'));
    expect(rec.state().phase).toBe('failed');
  });

  it('survives a transport that throws', async () => {
    const rec = recorder();
    const broken: Transport = {
      open: () => Promise.reject(new Error('boom')),
      write: () => Promise.resolve({ ok: true, value: undefined }),
      onData: () => () => undefined,
      close: () => Promise.resolve({ ok: true, value: undefined }),
    };
    const outcome = await runSummon({ transport: broken, dispatch: rec.dispatch });
    expect(outcome).toEqual({ confirmed: false, message: 'boom' });
    expect(rec.state().phase).toBe('failed');
  });
});

describe('defaultTransportFactory', () => {
  it('returns a transport for a known Crypt device and a message for an unknown one', () => {
    expect(typeof defaultTransportFactory('crypt', 'possessed-inverter')).toBe('object');
    expect(defaultTransportFactory('crypt', 'nope')).toContain('nope');
  });
});

describe('createPortCachingSerial', () => {
  it('asks for the port only once', async () => {
    let calls = 0;
    const port = { readable: null, writable: null, open: () => Promise.resolve(), close: () => Promise.resolve() };
    const serial = createPortCachingSerial({
      requestPort: () => {
        calls += 1;
        return Promise.resolve(port);
      },
    });
    await serial.requestPort();
    await serial.requestPort();
    expect(calls).toBe(1);
  });
});
