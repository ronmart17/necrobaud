import { describe, expect, it } from 'vitest';
import {
  applyOverride,
  counterConfidence,
  hypothesize,
  hypothesizeAll,
  hypothesizeCounter,
  overrideKey,
  recordSamples,
  statusConfidence,
} from './hypotheses';
import type { HypothesisOverride, RegisterSeries } from './hypotheses';

describe('range rules', () => {
  it('guesses mains voltage with scale 0.1 V and high confidence', () => {
    const h = hypothesize([2290, 2301, 2315]);
    expect(h).toMatchObject({ rule: 'mains-voltage', unit: 'V', scale: 0.1, confidence: 'high' });
  });

  it('guesses frequency in both 50 Hz and 60 Hz ranges', () => {
    expect(hypothesize([4998, 5000, 5002])).toMatchObject({ rule: 'frequency', scale: 0.01, unit: 'Hz' });
    expect(hypothesize([5995, 6000, 6004])).toMatchObject({ rule: 'frequency', confidence: 'high' });
  });

  it('guesses temperature with scale 0.1 C', () => {
    expect(hypothesize([408, 412, 415])).toMatchObject({
      rule: 'temperature',
      unit: '°C',
      scale: 0.1,
      confidence: 'high',
    });
  });

  it('gives medium when most samples are in range and low when few are', () => {
    expect(hypothesize([2300, 2301, 2302, 5])?.confidence).toBe('medium');
    expect(hypothesize([2300, 5, 7, 9])?.confidence).toBe('low');
  });

  it('caps a single sample at medium', () => {
    expect(hypothesize([2301])?.confidence).toBe('medium');
  });

  it('returns undefined when no rule matches', () => {
    expect(hypothesize([])).toBeUndefined();
    expect(hypothesize([1234])).toBeUndefined();
    expect(hypothesize([65000, 64000])).toBeUndefined();
  });
});

describe('status rule', () => {
  it('is high for changing powers of two', () => {
    expect(hypothesize([1, 2, 4, 1])).toMatchObject({ rule: 'status-flags', confidence: 'high' });
  });

  it('is medium for one constant power of two and allows zero', () => {
    expect(statusConfidence([8, 8, 8])).toBe('medium');
    expect(statusConfidence([0, 1, 0])).toBe('high');
  });

  it('rejects other values and all-zero series', () => {
    expect(statusConfidence([3])).toBe('none');
    expect(statusConfidence([0, 0])).toBe('none');
    expect(statusConfidence([])).toBe('none');
  });
});

describe('32-bit counter rule', () => {
  it('detects a combined value that only grows', () => {
    expect(counterConfidence([0, 0, 1], [65530, 65535, 4])).toBe('high');
    expect(counterConfidence([0, 0], [100, 200])).toBe('medium');
  });

  it('rejects constant, decreasing and too short series', () => {
    expect(counterConfidence([0, 0], [100, 100])).toBe('none');
    expect(counterConfidence([0, 0], [200, 100])).toBe('none');
    expect(counterConfidence([0], [100])).toBe('none');
  });

  it('finds the high word in either position', () => {
    expect(hypothesizeCounter([0, 0, 1], [65530, 65535, 4])?.highWord).toBe('first');
    expect(hypothesizeCounter([65530, 65535, 4], [0, 0, 1])?.highWord).toBe('second');
  });
});

describe('hypothesizeAll', () => {
  const series = (register: number, samples: number[]): RegisterSeries => ({ fn: 4, register, samples });

  it('claims two adjacent registers for a counter and keeps others single', () => {
    const result = hypothesizeAll([
      series(0, [2300, 2301, 2302]),
      series(2, [0, 0, 0]),
      series(3, [100, 200, 300]),
    ]);
    expect(result.map((r) => [r.register, r.registers.length, r.hypothesis.rule])).toEqual([
      [0, 1, 'mains-voltage'],
      [2, 2, 'counter-32bit'],
    ]);
  });

  it('always yields hypotheses, never facts', () => {
    const result = hypothesizeAll([series(0, [2300, 2301]), series(1, [1, 2, 4])]);
    expect(result.length).toBeGreaterThan(0);
    for (const r of result) expect(r.hypothesis.kind).toBe('hypothesis');
  });

  it('is deterministic', () => {
    const input = [series(0, [2300, 2301]), series(1, [4950, 5000])];
    expect(hypothesizeAll(input)).toEqual(hypothesizeAll(input));
  });
});

describe('AC power rule', () => {
  it('guesses W with scale 1 for fluctuating values in range', () => {
    expect(hypothesize([1500, 1620, 1480])).toMatchObject({
      rule: 'ac-power',
      unit: 'W',
      scale: 1,
      confidence: 'high',
    });
  });

  it('ignores steady values, single samples and out-of-range values', () => {
    expect(hypothesize([1500, 1501, 1502])).toBeUndefined();
    expect(hypothesize([1500])).toBeUndefined();
    expect(hypothesize([20, 50, 99])).toBeUndefined();
    expect(hypothesize([10001, 20000])).toBeUndefined();
  });

  it('loses to narrower rules on equal confidence', () => {
    expect(hypothesize([1, 2, 4, 1])?.rule).toBe('status-flags');
    expect(hypothesize([128, 256, 512])?.rule).toBe('status-flags');
  });
});

describe('holding registers', () => {
  it('lowers rule confidence one level for function 03 only', () => {
    const samples = [1500, 1620, 1480];
    const input = hypothesizeAll([{ fn: 4, register: 0, samples }]);
    const holding = hypothesizeAll([{ fn: 3, register: 0, samples }]);
    expect(input[0]?.hypothesis.confidence).toBe('high');
    expect(holding[0]?.hypothesis.confidence).toBe('medium');
  });

  it('keeps low at low', () => {
    const holding = hypothesizeAll([{ fn: 3, register: 0, samples: [2300, 5, 7, 9] }]);
    expect(holding[0]?.hypothesis.confidence).toBe('low');
  });
});

describe('user override', () => {
  const override: HypothesisOverride = { label: 'Battery voltage', unit: 'V', scale: 0.01 };

  it('replaces label, unit and scale but stays a hypothesis', () => {
    const base = hypothesize([2300, 2301]);
    expect(base).toBeDefined();
    if (base === undefined) return;
    const changed = applyOverride(base, override);
    expect(changed).toMatchObject({ kind: 'hypothesis', source: 'user', ...override });
  });

  it('applies through hypothesizeAll, also to registers no rule matched', () => {
    const overrides = new Map([
      [overrideKey(4, 0), override],
      [overrideKey(4, 5), { label: 'Mystery', unit: '', scale: 1 }],
    ]);
    const result = hypothesizeAll(
      [
        { fn: 4, register: 0, samples: [2300, 2301] },
        { fn: 4, register: 5, samples: [1234, 1235] },
      ],
      overrides,
    );
    expect(result.map((r) => [r.hypothesis.label, r.hypothesis.source, r.hypothesis.kind])).toEqual([
      ['Battery voltage', 'user', 'hypothesis'],
      ['Mystery', 'user', 'hypothesis'],
    ]);
  });
});

describe('recordSamples', () => {
  it('appends readings and keeps only the last samples', () => {
    const first = recordSamples([], [{ fn: 4, register: 0, raw: 1 }], 2);
    const second = recordSamples(first, [{ fn: 4, register: 0, raw: 2 }], 2);
    const third = recordSamples(second, [{ fn: 4, register: 0, raw: 3 }], 2);
    expect(third).toEqual([{ fn: 4, register: 0, samples: [2, 3] }]);
    expect(first[0]?.samples).toEqual([1]);
  });
});
