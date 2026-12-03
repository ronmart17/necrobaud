import { describe, expect, it } from 'vitest';
import { CRYPT_DEVICES } from '../crypt/devices';
import { initialState, reducer, applyHypotheses } from '../board/state';
import type { Action, FoundDevice, RegisterRow, State } from '../board/state';
import { createVirtualTransport } from '../transport/virtual';
import type { Transport } from '../transport/types';
import { NO_REGISTERS_MESSAGE, describeSweepError, runInterrogation } from './interrogation';

const WRITE_FUNCTIONS = new Set([0x05, 0x06, 0x0f, 0x10, 0x16, 0x17]);
const FOUND: FoundDevice = {
  config: { baud: 9600, dataBits: 8, parity: 'even', stopBits: 1 },
  address: 17,
};

function device(id: string) {
  const d = CRYPT_DEVICES.find((x) => x.id === id);
  if (d === undefined) throw new Error(`missing device ${id}`);
  return d;
}

function recorder(): { dispatch: (a: Action) => void; state: () => State } {
  let state = initialState();
  return {
    dispatch: (a) => {
      state = reducer(state, a);
    },
    state: () => state,
  };
}

async function opened(id: string): Promise<{ transport: Transport; sent: Uint8Array[] }> {
  const inner = createVirtualTransport(device(id));
  const sent: Uint8Array[] = [];
  const transport: Transport = {
    ...inner,
    write: (bytes) => {
      sent.push(bytes);
      return inner.write(bytes);
    },
  };
  await transport.open(FOUND.config);
  return { transport, sent };
}

describe('runInterrogation', () => {
  it('sweeps, shows hypotheses, refreshes, keeps edits and sends only reads', async () => {
    const { transport, sent } = await opened('possessed-inverter');
    const rec = recorder();
    const abort = new AbortController();
    let waits = 0;
    const done = runInterrogation(transport, FOUND, rec.dispatch, abort.signal, {
      responseTimeoutMs: 20,
      wait: () => {
        waits += 1;
        if (waits === 1) {
          const first = rec.state().registers[0];
          if (first === undefined) throw new Error('no rows after sweep');
          rec.dispatch({
            type: 'edit_register',
            fn: first.fn,
            register: first.register,
            edit: { name: 'Mine', scale: 3, unit: 'X' },
          });
        }
        if (waits >= 3) abort.abort();
        return Promise.resolve();
      },
    });
    await done;

    const rows = rec.state().registers;
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((r) => r.hypothesis?.kind === 'hypothesis')).toBe(true);
    const edited = rows[0];
    expect(edited).toMatchObject({ name: 'Mine', scale: 3, unit: 'X' });
    expect(waits).toBeGreaterThanOrEqual(2);

    expect(sent.length).toBeGreaterThan(0);
    for (const frame of sent) {
      const fn = frame[1] ?? 0;
      expect(WRITE_FUNCTIONS.has(fn)).toBe(false);
      expect([1, 2, 3, 4]).toContain(fn);
    }
  });

  it('stops without dispatching when already aborted', async () => {
    const { transport } = await opened('possessed-inverter');
    const rec = recorder();
    const abort = new AbortController();
    abort.abort();
    await runInterrogation(transport, FOUND, rec.dispatch, abort.signal, { responseTimeoutMs: 20 });
    expect(rec.state().registers).toEqual([]);
  });

  it('reports a transport error as text and ends the loop', async () => {
    const { transport } = await opened('possessed-inverter');
    await transport.close();
    const rec = recorder();
    const messages: string[] = [];
    await runInterrogation(
      transport,
      FOUND,
      rec.dispatch,
      new AbortController().signal,
      { responseTimeoutMs: 20 },
      (m) => messages.push(m),
    );
    expect(messages).toEqual([describeSweepError({ kind: 'transport', error: { kind: 'not_open' } })]);
  });

  it('says so when no register answers', async () => {
    const { transport } = await opened('silent-drive');
    const messages: string[] = [];
    await runInterrogation(
      transport,
      { ...FOUND, address: 99 },
      () => undefined,
      new AbortController().signal,
      { responseTimeoutMs: 1 },
      (m) => messages.push(m),
    );
    expect(messages).toEqual([NO_REGISTERS_MESSAGE]);
  });
});

describe('applyHypotheses', () => {
  it('replaces hypotheses and leaves user edits alone', () => {
    const row: RegisterRow = {
      fn: 3,
      register: 1,
      raw: 5,
      changed: false,
      name: 'Mine',
      scale: 2,
      unit: 'A',
    };
    const hypothesis = {
      kind: 'hypothesis' as const,
      source: 'rule' as const,
      rule: 'x',
      label: 'X',
      unit: 'V',
      scale: 0.1,
      confidence: 'low' as const,
      span: 1 as const,
    };
    const [withGuess] = applyHypotheses([row], [{ fn: 3, register: 1, registers: [1], hypothesis }]);
    expect(withGuess).toMatchObject({ name: 'Mine', scale: 2, unit: 'A', hypothesis });
    const [cleared] = applyHypotheses(withGuess ? [withGuess] : [], []);
    expect(cleared?.hypothesis).toBeUndefined();
    expect(cleared?.name).toBe('Mine');
  });
});
