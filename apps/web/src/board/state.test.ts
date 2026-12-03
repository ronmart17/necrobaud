import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Hypothesis } from '../registers/hypotheses';
import type { RegisterReading } from '../registers/sweep';
import type { ScanEvent } from '../summoning/scanner';
import { NO_DEVICE_REASON } from '../summoning/scanner';
import type { SerialConfig } from '../transport/types';
import {
  GOODBYE,
  initialState,
  reducer,
  spellDiscovery,
  type Action,
  type RegisterRow,
  type State,
} from './state';

const cfg: SerialConfig = { baud: 9600, dataBits: 8, parity: 'even', stopBits: 1 };

const trying: ScanEvent = { type: 'trying', config: cfg, address: 17 };
const heard: ScanEvent = { type: 'heard', config: cfg, bytes: 5 };
const confirmed: ScanEvent = { type: 'confirmed', config: cfg, address: 17 };
const failed: ScanEvent = { type: 'failed', reason: 'no answer' };

const scan = (event: ScanEvent): Action => ({ type: 'scan', event });

const hyp: Hypothesis = {
  kind: 'hypothesis',
  source: 'rule',
  rule: 'test',
  label: 'Mains voltage',
  unit: 'V',
  scale: 0.1,
  confidence: 'high',
  span: 1,
};

const arbConfig: fc.Arbitrary<SerialConfig> = fc.record({
  baud: fc.constantFrom(1200, 2400, 4800, 9600, 19200, 38400, 115200),
  dataBits: fc.constantFrom<7 | 8>(7, 8),
  parity: fc.constantFrom<SerialConfig['parity']>('none', 'even', 'odd'),
  stopBits: fc.constantFrom<1 | 2>(1, 2),
});

const arbScanEvent: fc.Arbitrary<ScanEvent> = fc.oneof(
  fc.record({ type: fc.constant('trying' as const), config: arbConfig, address: fc.integer({ min: 1, max: 247 }) }),
  fc.record({ type: fc.constant('heard' as const), config: arbConfig, bytes: fc.integer({ min: 0, max: 64 }) }),
  fc.record({ type: fc.constant('confirmed' as const), config: arbConfig, address: fc.integer({ min: 1, max: 247 }) }),
  fc.record({ type: fc.constant('failed' as const), reason: fc.string() }),
);

const arbReading: fc.Arbitrary<RegisterReading> = fc.record({
  fn: fc.constantFrom<3 | 4>(3, 4),
  register: fc.integer({ min: 0, max: 50 }),
  raw: fc.integer({ min: 0, max: 0xffff }),
});

const arbAction: fc.Arbitrary<Action> = fc.oneof(
  arbScanEvent.map((event): Action => ({ type: 'scan', event })),
  fc.array(arbReading, { maxLength: 10 }).map((readings): Action => ({ type: 'registers', readings })),
  fc.constantFrom<'crypt' | 'hardware'>('crypt', 'hardware').map((mode): Action => ({ type: 'set_mode', mode })),
  fc.string().map((deviceId): Action => ({ type: 'set_device', deviceId })),
  fc.constant<Action>({ type: 'summon' }),
);

describe('scan events', () => {
  it('trying moves to scanning with a YES/NO queue', () => {
    const next = reducer(initialState(), scan(trying));
    expect(next.phase).toBe('scanning');
    expect(next.glyphQueue).toEqual(['YES', 'NO']);
    expect(next.log).toHaveLength(1);
    expect(next.log[0]?.outcome).toBe('trying');
  });

  it('confirmed moves to found and spells 9600 8E1 MODBUS 17 then YES', () => {
    const next = reducer(reducer(initialState(), scan(trying)), scan(confirmed));
    expect(next.phase).toBe('found');
    expect(next.found).toEqual({ config: cfg, address: 17 });
    expect(next.glyphQueue.join('')).toBe('96008E1MODBUS17YES');
    expect(next.glyphQueue.slice(0, -1).join('')).toBe('96008E1MODBUS17');
    expect(next.glyphQueue.at(-1)).toBe('YES');
    expect(next.glyphQueue).toEqual(spellDiscovery(cfg, 17));
  });

  it('failed moves to failed with GOODBYE', () => {
    const next = reducer(reducer(initialState(), scan(trying)), scan(failed));
    expect(next.phase).toBe('failed');
    expect(next.found).toBeUndefined();
    expect(next.glyphQueue).toEqual([GOODBYE]);
    expect(next.log[0]?.outcome).toBe('failed');
  });

  it('heard only appends to the log', () => {
    const before = reducer(initialState(), scan(trying));
    const next = reducer(before, scan(heard));
    expect(next).toEqual({ ...before, log: next.log });
    expect(next.log).toHaveLength(2);
    expect(next.log[0]?.outcome).toBe('heard');
    expect(next.log[0]?.bytes).toBe(5);
  });

  it('keeps the log newest first', () => {
    let state = initialState();
    for (const event of [trying, heard, confirmed]) state = reducer(state, scan(event));
    expect(state.log.map((entry) => entry.outcome)).toEqual(['confirmed', 'heard', 'trying']);
  });
});

describe('transcript labels', () => {
  const n81: SerialConfig = { baud: 9600, dataBits: 8, parity: 'none', stopBits: 1 };
  const run = (events: ScanEvent[]): string[] =>
    events.reduce((s, e) => reducer(s, scan(e)), initialState()).log.map((l) => l.text).reverse();

  it('labels the second probe of the same address as Confirming', () => {
    expect(run([trying, trying, confirmed])).toEqual([
      'Trying 9600 baud 8E1, address 17',
      'Confirming 9600 baud 8E1, address 17',
      'Answered at 9600 baud 8E1, address 17',
    ]);
  });

  it('does not label a probe of another address as Confirming', () => {
    const texts = run([trying, { ...trying, address: 18 }]);
    expect(texts.some((t) => t.startsWith('Confirming'))).toBe(false);
  });

  it('shows settings that were left behind as No answer, with the real baud and framing', () => {
    const next: ScanEvent = { type: 'trying', config: cfg, address: 1 };
    expect(run([{ type: 'trying', config: n81, address: 1 }, next])).toEqual([
      'Trying 9600 baud 8N1, address 1',
      'No answer at 9600 baud 8N1',
      'Trying 9600 baud 8E1, address 1',
    ]);
  });

  it('places No answer before the heard line of the next settings', () => {
    expect(run([{ type: 'trying', config: n81, address: 1 }, heard])).toEqual([
      'Trying 9600 baud 8N1, address 1',
      'No answer at 9600 baud 8N1',
      'Heard 5 byte(s) at 9600 baud 8E1',
    ]);
  });

  it('closes the last settings when the scan runs out, but not on cancel', () => {
    const exhausted: ScanEvent = { type: 'failed', reason: NO_DEVICE_REASON };
    expect(run([trying, exhausted]).slice(1)).toEqual([
      'No answer at 9600 baud 8E1',
      'Failed: ' + NO_DEVICE_REASON,
    ]);
    expect(run([trying, { type: 'failed', reason: 'cancelled' }])).toHaveLength(2);
  });

  it('adds one No answer line per abandoned setting', () => {
    fc.assert(
      fc.property(fc.array(arbConfig, { minLength: 1, maxLength: 8 }), (configs) => {
        const events = configs.map((config): ScanEvent => ({ type: 'trying', config, address: 1 }));
        const log = events.reduce((s, e) => reducer(s, scan(e)), initialState()).log;
        const switches = configs.filter((c, i) => i > 0 && !sameCfg(c, configs[i - 1])).length;
        expect(log.filter((l) => l.text.startsWith('No answer at ')).length).toBe(switches);
      }),
    );
  });
});

function sameCfg(a: SerialConfig | undefined, b: SerialConfig | undefined): boolean {
  return a !== undefined && b !== undefined && JSON.stringify(a) === JSON.stringify(b);
}

describe('summon', () => {
  it('resets log, registers, found and queue but keeps mode and device', () => {
    let state = initialState();
    state = reducer(state, { type: 'set_mode', mode: 'hardware' });
    state = reducer(state, { type: 'set_device', deviceId: 'silent-drive' });
    state = reducer(state, scan(confirmed));
    state = reducer(state, { type: 'registers', readings: [{ fn: 3, register: 1, raw: 5 }] });
    const next = reducer(state, { type: 'summon' });
    expect(next.phase).toBe('scanning');
    expect(next.found).toBeUndefined();
    expect(next.log).toEqual([]);
    expect(next.registers).toEqual([]);
    expect(next.glyphQueue).toEqual([]);
    expect(next.mode).toBe('hardware');
    expect(next.deviceId).toBe('silent-drive');
  });
});

describe('set_mode and set_device', () => {
  it('set_mode changes only the mode', () => {
    const before = initialState();
    expect(reducer(before, { type: 'set_mode', mode: 'hardware' })).toEqual({ ...before, mode: 'hardware' });
  });

  it('set_device changes only the device id', () => {
    const before = initialState();
    expect(reducer(before, { type: 'set_device', deviceId: 'haunted-meter' })).toEqual({
      ...before,
      deviceId: 'haunted-meter',
    });
  });
});

describe('register merge', () => {
  const regs = (state: State, readings: RegisterReading[]): State =>
    reducer(state, { type: 'registers', readings });

  it('adds new rows unchanged', () => {
    const next = regs(initialState(), [{ fn: 3, register: 0, raw: 10 }]);
    expect(next.registers).toEqual([{ fn: 3, register: 0, raw: 10, changed: false }]);
  });

  it('sets changed and previousRaw when raw changes, clears them when it does not', () => {
    const first = regs(initialState(), [{ fn: 3, register: 0, raw: 10 }]);
    const second = regs(first, [{ fn: 3, register: 0, raw: 12 }]);
    expect(second.registers[0]).toMatchObject({ raw: 12, previousRaw: 10, changed: true });
    const third = regs(second, [{ fn: 3, register: 0, raw: 12 }]);
    expect(third.registers[0]?.changed).toBe(false);
    expect(third.registers[0]?.previousRaw).toBeUndefined();
  });

  it('keeps edits and hypotheses across updates', () => {
    const first = regs(initialState(), [{ fn: 4, register: 7, raw: 1 }]);
    const edited: State = {
      ...first,
      registers: first.registers.map(
        (row): RegisterRow => ({ ...row, name: 'Grid', scale: 0.5, unit: 'V', hypothesis: hyp }),
      ),
    };
    const next = regs(edited, [{ fn: 4, register: 7, raw: 2 }]);
    expect(next.registers[0]).toMatchObject({
      name: 'Grid',
      scale: 0.5,
      unit: 'V',
      hypothesis: hyp,
      raw: 2,
      changed: true,
    });
  });

  it('clears the changed flag on rows missing from the latest refresh', () => {
    const a = regs(initialState(), [
      { fn: 3, register: 0, raw: 1 },
      { fn: 3, register: 1, raw: 1 },
    ]);
    const b = regs(a, [
      { fn: 3, register: 0, raw: 2 },
      { fn: 3, register: 1, raw: 2 },
    ]);
    const c = regs(b, [{ fn: 3, register: 0, raw: 2 }]);
    expect(c.registers[1]).toMatchObject({ raw: 2, changed: false });
  });

  it('sorts by function then register', () => {
    const next = regs(initialState(), [
      { fn: 4, register: 1, raw: 0 },
      { fn: 3, register: 9, raw: 0 },
      { fn: 3, register: 2, raw: 0 },
      { fn: 4, register: 0, raw: 0 },
    ]);
    expect(next.registers.map((r) => [r.fn, r.register])).toEqual([
      [3, 2],
      [3, 9],
      [4, 0],
      [4, 1],
    ]);
  });
});

describe('reducer properties', () => {
  it('is total and does not mutate its input', () => {
    fc.assert(
      fc.property(fc.array(arbAction, { maxLength: 15 }), (actions) => {
        let state = initialState();
        for (const action of actions) {
          const snapshot = structuredClone(state);
          const next = reducer(state, action);
          expect(state).toEqual(snapshot);
          expect(next).toBeDefined();
          state = next;
        }
      }),
    );
  });

  it('keeps registers unique and sorted', () => {
    fc.assert(
      fc.property(fc.array(arbAction, { maxLength: 15 }), (actions) => {
        const state = actions.reduce(reducer, initialState());
        const keys = state.registers.map((r) => `${r.fn}:${r.register}`);
        expect(new Set(keys).size).toBe(keys.length);
        for (let i = 1; i < state.registers.length; i++) {
          const a = state.registers[i - 1];
          const b = state.registers[i];
          if (a !== undefined && b !== undefined) {
            expect(a.fn * 100000 + a.register).toBeLessThan(b.fn * 100000 + b.register);
          }
        }
      }),
    );
  });

  it('spells any discovery as baud, framing, MODBUS, address, YES', () => {
    fc.assert(
      fc.property(arbConfig, fc.integer({ min: 1, max: 247 }), (config, address) => {
        const next = reducer(initialState(), scan({ type: 'confirmed', config, address }));
        const glyphs = next.glyphQueue;
        expect(glyphs.at(-1)).toBe('YES');
        const text = glyphs.slice(0, -1).join('');
        expect(text.startsWith(String(config.baud))).toBe(true);
        expect(text.endsWith(`MODBUS${address}`)).toBe(true);
      }),
    );
  });
});
