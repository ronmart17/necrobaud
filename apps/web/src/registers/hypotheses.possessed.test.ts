import { describe, expect, it } from 'vitest';
import { CRYPT_DEVICES } from '../crypt/devices';
import { specValue } from '../crypt/virtualDevice';
import { initialState, reducer } from '../board/state';
import type { Action, FoundDevice } from '../board/state';
import { createVirtualTransport } from '../transport/virtual';
import { hypothesizeAll } from './hypotheses';
import type { RegisterSeries } from './hypotheses';
import { runInterrogation } from './interrogation';

const REFRESH_MS = 2000;
const FOUND: FoundDevice = {
  config: { baud: 9600, dataBits: 8, parity: 'even', stopBits: 1 },
  address: 17,
};

function inverter() {
  const d = CRYPT_DEVICES.find((x) => x.id === 'possessed-inverter');
  if (d === undefined) throw new Error('missing possessed-inverter');
  return d;
}

/** Samples of the real descriptor, taken every refresh interval like the app does. */
function inputSeries(count: number): RegisterSeries[] {
  const device = inverter();
  const out: RegisterSeries[] = [];
  for (const [key, spec] of Object.entries(device.input)) {
    const register = Number(key);
    const samples = Array.from({ length: count }, (_, i) => specValue(spec, register, i * REFRESH_MS));
    out.push({ fn: 4, register, samples });
  }
  return out;
}

function find(rows: ReturnType<typeof hypothesizeAll>, register: number) {
  return rows.find((r) => r.fn === 4 && r.registers.includes(register));
}

describe('Possessed inverter hypotheses on raw samples', () => {
  for (const count of [3, 5, 10, 20]) {
    it(`classifies input 1 as frequency and input 2 as AC power with ${count} samples`, () => {
      const rows = hypothesizeAll(inputSeries(count));
      const freq = find(rows, 1);
      expect(freq?.registers).toEqual([1]);
      expect(freq?.hypothesis).toMatchObject({ rule: 'frequency', label: 'Frequency', unit: 'Hz', scale: 0.01 });
      const power = find(rows, 2);
      expect(power?.registers).toEqual([2]);
      expect(power?.hypothesis).toMatchObject({ rule: 'ac-power', label: 'AC power', unit: 'W', scale: 1 });
    });
  }

  it('does not call a frequency register a counter even when both words only grow', () => {
    const rows = hypothesizeAll([
      { fn: 4, register: 0, samples: [2300, 2302, 2304] },
      { fn: 4, register: 1, samples: [5000, 5001, 5002] },
      { fn: 4, register: 2, samples: [1750, 1800, 1900] },
    ]);
    expect(find(rows, 1)?.hypothesis.rule).toBe('frequency');
    expect(find(rows, 2)?.hypothesis.rule).toBe('ac-power');
  });
});

describe('Possessed inverter through the interrogation path', () => {
  it('ends with Frequency on input 1 and AC power on input 2', async () => {
    let clock = 1_000_000;
    const transport = createVirtualTransport(inverter(), { now: () => clock });
    await transport.open(FOUND.config);
    let state = initialState();
    const dispatch = (a: Action): void => {
      state = reducer(state, a);
    };
    const abort = new AbortController();
    let waits = 0;
    await runInterrogation(transport, FOUND, dispatch, abort.signal, {
      responseTimeoutMs: 20,
      wait: () => {
        waits += 1;
        clock += REFRESH_MS;
        if (waits >= 6) abort.abort();
        return Promise.resolve();
      },
    });
    const one = state.registers.find((r) => r.fn === 4 && r.register === 1);
    const two = state.registers.find((r) => r.fn === 4 && r.register === 2);
    expect(one?.hypothesis).toMatchObject({ rule: 'frequency', unit: 'Hz', scale: 0.01, span: 1 });
    expect(two?.hypothesis).toMatchObject({ rule: 'ac-power', unit: 'W', scale: 1, span: 1 });
  });
});
