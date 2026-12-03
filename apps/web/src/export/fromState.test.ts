import { describe, expect, it } from 'vitest';
import { initialState, mergeReadings, reducer } from '../board/state';
import type { State } from '../board/state';
import { exportFiles } from './files';
import { exportInputFromState } from './model';

const CONFIG = { baud: 9600, dataBits: 8, parity: 'even', stopBits: 1 } as const;

function foundState(): State {
  let state = reducer(initialState(), {
    type: 'scan',
    event: { type: 'confirmed', config: CONFIG, address: 17 },
  });
  state = {
    ...state,
    registers: mergeReadings([], [
      { fn: 3, register: 0, raw: 2301 },
      { fn: 4, register: 5, raw: 77 },
    ]),
  };
  return state;
}

describe('exportInputFromState', () => {
  it('is undefined before a device is found', () => {
    expect(exportInputFromState(initialState())).toBeUndefined();
  });

  it('is undefined when found but no registers exist', () => {
    const state = reducer(initialState(), {
      type: 'scan',
      event: { type: 'confirmed', config: CONFIG, address: 17 },
    });
    expect(exportInputFromState(state)).toBeUndefined();
  });

  it('carries device settings and registers', () => {
    const input = exportInputFromState(foundState());
    expect(input?.found).toEqual({ config: CONFIG, address: 17 });
    expect(input?.registers).toHaveLength(2);
  });

  it('reflects user edits and hypotheses in all three files', () => {
    let state = foundState();
    state = reducer(state, {
      type: 'hypotheses',
      items: [
        {
          fn: 3,
          register: 0,
          registers: [0],
          hypothesis: {
            kind: 'hypothesis',
            source: 'rule',
            rule: 'mains-voltage',
            label: 'Mains voltage',
            unit: 'V',
            scale: 0.1,
            confidence: 'high',
            span: 1,
          },
        },
      ],
    });
    state = reducer(state, {
      type: 'edit_register',
      fn: 4,
      register: 5,
      edit: { name: 'Heatsink', scale: 0.5, unit: 'C' },
    });
    const input = exportInputFromState(state);
    expect(input).toBeDefined();
    if (input === undefined) return;
    const [json, csv, yaml] = exportFiles(input).map((f) => f.content);
    expect(json).toContain('Heatsink');
    expect(json).toContain('Mains voltage');
    expect(json).toMatch(/hypothesis/i);
    expect(csv).toContain('Heatsink');
    expect(csv).toContain('Mains voltage');
    expect(yaml).toContain('Heatsink');
    expect(yaml).toMatch(/Hypothesis \(high confidence\)/);
  });
});
