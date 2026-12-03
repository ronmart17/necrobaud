import type { RegisterReading, SweepFunction } from './sweep';

/** How sure a rule is. 'none' means the rule does not match at all. */
export type Confidence = 'low' | 'medium' | 'high';
export type Score = Confidence | 'none';

/** Where a hypothesis came from. Both kinds are still guesses, never facts. */
export type HypothesisSource = 'rule' | 'user';

/**
 * A guess about what a register (or a pair of registers) means.
 * `kind` is always 'hypothesis' so the UI cannot show it as a fact by accident.
 */
export interface Hypothesis {
  kind: 'hypothesis';
  source: HypothesisSource;
  /** Rule name, or 'user override'. */
  rule: string;
  /** Short human label, for example "Mains voltage". */
  label: string;
  unit: string;
  /** Multiply the raw value by this to get the guessed physical value. */
  scale: number;
  confidence: Confidence;
  /** 1 for a single register, 2 for a 32-bit counter. */
  span: 1 | 2;
  /** For a 32-bit counter: which register holds the high word. */
  highWord?: 'first' | 'second';
}

/** A rule for one register. `test` looks at samples taken over time. */
export interface Rule {
  name: string;
  label: string;
  unit: string;
  scale: number;
  test: (samples: readonly number[]) => Score;
}

export interface RangeRule extends Rule {
  ranges: readonly (readonly [number, number])[];
}

/** Samples of one register over time, oldest first. */
export interface RegisterSeries {
  fn: SweepFunction;
  register: number;
  samples: readonly number[];
}

/** The hypothesis chosen for a register, covering `registers` (two for a counter). */
export interface RegisterHypothesis {
  fn: SweepFunction;
  register: number;
  registers: readonly number[];
  hypothesis: Hypothesis;
}

/** User correction of a hypothesis. */
export interface HypothesisOverride {
  label: string;
  unit: string;
  scale: number;
}

/** Overrides keyed by `overrideKey(fn, register)`. */
export type OverrideMap = ReadonlyMap<string, HypothesisOverride>;

const CONFIDENCE_RANK: Record<Score, number> = { none: 0, low: 1, medium: 2, high: 3 };

/** Fraction of samples in range that counts as "most". */
const MOST_FRACTION = 0.5;
/** Samples kept per register by `recordSamples`. */
export const MAX_SAMPLES = 20;

export function scoreRank(score: Score): number {
  return CONFIDENCE_RANK[score];
}

function inAnyRange(value: number, ranges: readonly (readonly [number, number])[]): boolean {
  return ranges.some(([min, max]) => value >= min && value <= max);
}

/**
 * Confidence for range rules: high when every sample is in range, medium when more than half are,
 * low when at least one is, none otherwise. A single sample cannot prove stability, so it caps at medium.
 */
export function rangeConfidence(
  samples: readonly number[],
  ranges: readonly (readonly [number, number])[],
): Score {
  if (samples.length === 0) return 'none';
  const hits = samples.filter((s) => inAnyRange(s, ranges)).length;
  if (hits === 0) return 'none';
  if (hits === samples.length) return samples.length === 1 ? 'medium' : 'high';
  if (hits / samples.length > MOST_FRACTION) return 'medium';
  return 'low';
}

function rangeRule(
  name: string,
  label: string,
  unit: string,
  scale: number,
  ranges: readonly (readonly [number, number])[],
): RangeRule {
  return { name, label, unit, scale, ranges, test: (samples) => rangeConfidence(samples, ranges) };
}

export function isPowerOfTwo(value: number): boolean {
  return Number.isInteger(value) && value > 0 && value <= 0x8000 && (value & (value - 1)) === 0;
}

/**
 * Status or flags: every sample is a power of two (zero is allowed as "no flag set").
 * Several distinct values give high, a constant value gives medium, all zeros give none.
 */
export function statusConfidence(samples: readonly number[]): Score {
  if (samples.length === 0) return 'none';
  if (!samples.every((s) => s === 0 || isPowerOfTwo(s))) return 'none';
  const nonZero = samples.filter((s) => s !== 0);
  if (nonZero.length === 0) return 'none';
  return new Set(samples).size > 1 ? 'high' : 'medium';
}

export const AC_POWER_RANGE: readonly [number, number] = [100, 10000];
/** Relative spread between samples that counts as fluctuating. */
export const AC_POWER_MIN_FLUCTUATION = 0.01;

/**
 * AC power: raw values in 100..10000 whose in-range samples spread by more than 1% of their maximum.
 * A single sample cannot fluctuate, so it never matches. Confidence follows the range rule.
 */
export function acPowerConfidence(samples: readonly number[]): Score {
  const inRange = samples.filter((s) => inAnyRange(s, [AC_POWER_RANGE]));
  if (inRange.length < 2) return 'none';
  const max = Math.max(...inRange);
  const min = Math.min(...inRange);
  if ((max - min) / max <= AC_POWER_MIN_FLUCTUATION) return 'none';
  return rangeConfidence(samples, [AC_POWER_RANGE]);
}

/** Lowers confidence by one level. Low stays low. */
export function lowerConfidence(confidence: Confidence): Confidence {
  return confidence === 'high' ? 'medium' : 'low';
}

/**
 * Fixed rule order, most specific first. On equal scores the earlier rule wins, so the broad
 * AC power rule comes last and only wins when nothing narrower fits as well.
 */
export const RULES: readonly Rule[] = [
  rangeRule('mains-voltage', 'Mains voltage', 'V', 0.1, [[2000, 2600]]),
  rangeRule('frequency', 'Frequency', 'Hz', 0.01, [
    [4950, 5050],
    [5950, 6050],
  ]),
  rangeRule('temperature', 'Temperature', '°C', 0.1, [[150, 900]]),
  { name: 'status-flags', label: 'Status or flags', unit: '', scale: 1, test: statusConfidence },
  { name: 'ac-power', label: 'AC power', unit: 'W', scale: 1, test: acPowerConfidence },
];

function toHypothesis(rule: Rule, confidence: Confidence): Hypothesis {
  return {
    kind: 'hypothesis',
    source: 'rule',
    rule: rule.name,
    label: rule.label,
    unit: rule.unit,
    scale: rule.scale,
    confidence,
    span: 1,
  };
}

/** Runs every rule in order and returns the best match, or undefined when nothing matches. */
export function hypothesize(
  samples: readonly number[],
  rules: readonly Rule[] = RULES,
): Hypothesis | undefined {
  let best: { rule: Rule; score: Score } | undefined;
  for (const rule of rules) {
    const score = rule.test(samples);
    if (score === 'none') continue;
    if (best === undefined || scoreRank(score) > scoreRank(best.score)) best = { rule, score };
  }
  return best === undefined || best.score === 'none' ? undefined : toHypothesis(best.rule, best.score);
}

/** Combines two 16-bit words into a 32-bit value. */
export function combineWords(high: number, low: number): number {
  return high * 0x10000 + low;
}

/** Raw ranges that any single-register measurement rule accepts: voltage, frequency, temperature, power. */
const STANDALONE_RANGES: readonly (readonly [number, number])[] = [
  ...RULES.flatMap((rule) => ('ranges' in rule ? (rule as RangeRule).ranges : [])),
  AC_POWER_RANGE,
];

/**
 * A word is a plausible standalone value when any of its samples lies in a range a single-register
 * measurement rule accepts. The high word of a real counter is small and outside those ranges for a
 * long time, so a high word that looks like a voltage, frequency, temperature or power reading
 * means the pair is two separate registers. Status flags are not measurements and are ignored here.
 */
export function isPlausibleStandalone(samples: readonly number[]): boolean {
  return samples.some((s) => inAnyRange(s, STANDALONE_RANGES));
}

/**
 * 32-bit counter: the combined value never decreases over time and grows at least once, and the
 * high word is not itself a plausible standalone value (see `isPlausibleStandalone`).
 * Three or more samples give high, two give medium. A constant value is not a counter (none).
 * Samples are paired by index; the shorter series decides the length.
 */
export function counterConfidence(
  highSamples: readonly number[],
  lowSamples: readonly number[],
): Score {
  const n = Math.min(highSamples.length, lowSamples.length);
  if (n < 2) return 'none';
  if (isPlausibleStandalone(highSamples.slice(0, n))) return 'none';
  let grew = false;
  let previous = -1;
  for (let i = 0; i < n; i++) {
    const high = highSamples[i];
    const low = lowSamples[i];
    if (high === undefined || low === undefined) return 'none';
    const combined = combineWords(high, low);
    if (previous >= 0 && combined < previous) return 'none';
    if (previous >= 0 && combined > previous) grew = true;
    previous = combined;
  }
  if (!grew) return 'none';
  return n >= 3 ? 'high' : 'medium';
}

/** Hypothesis for two adjacent registers, trying both word orders. */
export function hypothesizeCounter(
  first: readonly number[],
  second: readonly number[],
): Hypothesis | undefined {
  const highFirst = counterConfidence(first, second);
  const highSecond = counterConfidence(second, first);
  const firstWins = scoreRank(highFirst) >= scoreRank(highSecond);
  const score = firstWins ? highFirst : highSecond;
  if (score === 'none') return undefined;
  return {
    kind: 'hypothesis',
    source: 'rule',
    rule: 'counter-32bit',
    label: '32-bit counter',
    unit: '',
    scale: 1,
    confidence: score,
    span: 2,
    highWord: firstWins ? 'first' : 'second',
  };
}

export function overrideKey(fn: SweepFunction, register: number): string {
  return `${fn}:${register}`;
}

/** Applies a user correction. The result is still labelled a hypothesis. */
export function applyOverride(base: Hypothesis, override: HypothesisOverride): Hypothesis {
  return {
    ...base,
    source: 'user',
    rule: 'user override',
    label: override.label,
    unit: override.unit,
    scale: override.scale,
  };
}

/** A hypothesis that exists only because the user typed it, for registers no rule matched. */
export function userHypothesis(override: HypothesisOverride): Hypothesis {
  return {
    kind: 'hypothesis',
    source: 'user',
    rule: 'user override',
    label: override.label,
    unit: override.unit,
    scale: override.scale,
    confidence: 'low',
    span: 1,
  };
}

function byFnThenRegister(a: RegisterSeries, b: RegisterSeries): number {
  return a.fn - b.fn || a.register - b.register;
}

/**
 * Guesses every register in the series. A 32-bit counter claims two adjacent registers of the same
 * function when its score is at least as good as the best single-register guess of either one.
 * Pairs are taken left to right and never overlap. Overrides replace the rule result.
 */
export function hypothesizeAll(
  series: readonly RegisterSeries[],
  overrides: OverrideMap = new Map(),
): RegisterHypothesis[] {
  const sorted = [...series].sort(byFnThenRegister);
  const out: RegisterHypothesis[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    if (current === undefined) continue;
    const next = sorted[i + 1];
    const single = hypothesize(current.samples);

    if (next !== undefined && next.fn === current.fn && next.register === current.register + 1) {
      const counter = hypothesizeCounter(current.samples, next.samples);
      const nextSingle = hypothesize(next.samples);
      const bestSingle = Math.max(
        scoreRank(single?.confidence ?? 'none'),
        scoreRank(nextSingle?.confidence ?? 'none'),
      );
      if (counter !== undefined && scoreRank(counter.confidence) >= bestSingle) {
        out.push(finish(current, [current.register, next.register], counter, overrides));
        i += 1;
        continue;
      }
    }
    if (single !== undefined || overrides.has(overrideKey(current.fn, current.register))) {
      out.push(finish(current, [current.register], single, overrides));
    }
  }
  return out;
}

/** Holding registers (function 03) are usually settings, so rule guesses there are less certain. */
function adjustForKind(fn: SweepFunction, hypothesis: Hypothesis): Hypothesis {
  if (fn !== 3 || hypothesis.source !== 'rule') return hypothesis;
  return { ...hypothesis, confidence: lowerConfidence(hypothesis.confidence) };
}

function finish(
  head: RegisterSeries,
  registers: readonly number[],
  guess: Hypothesis | undefined,
  overrides: OverrideMap,
): RegisterHypothesis {
  const override = overrides.get(overrideKey(head.fn, head.register));
  let hypothesis: Hypothesis;
  if (override === undefined && guess !== undefined) hypothesis = guess;
  else if (override !== undefined && guess !== undefined) hypothesis = applyOverride(guess, override);
  else hypothesis = userHypothesis(override ?? { label: '', unit: '', scale: 1 });
  return { fn: head.fn, register: head.register, registers, hypothesis: adjustForKind(head.fn, hypothesis) };
}

/**
 * Appends new readings to the per-register history, keeping the last `max` samples.
 * Pure: returns a new array and leaves the input untouched.
 */
export function recordSamples(
  history: readonly RegisterSeries[],
  readings: readonly RegisterReading[],
  max: number = MAX_SAMPLES,
): RegisterSeries[] {
  const map = new Map<string, RegisterSeries>();
  for (const h of history) map.set(overrideKey(h.fn, h.register), h);
  for (const r of readings) {
    const key = overrideKey(r.fn, r.register);
    const old = map.get(key);
    const samples = [...(old?.samples ?? []), r.raw].slice(-Math.max(1, max));
    map.set(key, { fn: r.fn, register: r.register, samples });
  }
  return [...map.values()].sort(byFnThenRegister);
}
