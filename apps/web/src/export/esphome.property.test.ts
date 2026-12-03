import fc from 'fast-check';
import { describe, it } from 'vitest';
import { parse } from 'yaml';
import type { RegisterRow } from '../board/state';
import { exportEsphome } from './esphome';
import type { ExportInput } from './model';

const registerRow: fc.Arbitrary<RegisterRow> = fc.record(
  {
    fn: fc.constantFrom<3 | 4>(3, 4),
    register: fc.integer({ min: 0, max: 0xffff }),
    raw: fc.integer({ min: 0, max: 0xffff }),
    changed: fc.boolean(),
    name: fc.string({ unit: 'binary' }),
    scale: fc.oneof(
      fc.double({ noNaN: true, noDefaultInfinity: true }),
      fc.constantFrom(0.1, 0.01, 1, 1e-7, 1e21),
    ),
    unit: fc.string({ unit: 'binary' }),
  },
  { requiredKeys: ['fn', 'register', 'raw', 'changed'] },
);

const input: fc.Arbitrary<ExportInput> = fc.record({
  deviceId: fc.string({ unit: 'binary' }),
  found: fc.record({
    config: fc.record({
      baud: fc.constantFrom(1200, 9600, 19200, 115200),
      dataBits: fc.constantFrom<7 | 8>(7, 8),
      parity: fc.constantFrom<'none' | 'even' | 'odd'>('none', 'even', 'odd'),
      stopBits: fc.constantFrom<1 | 2>(1, 2),
    }),
    address: fc.integer({ min: 1, max: 247 }),
  }),
  registers: fc.array(registerRow, { maxLength: 30 }),
});

interface Doc {
  sensor: { name: string; register_type: string; address: number }[];
}

describe('ESPHome export property', () => {
  /** **Validates: Requirements 5.3** */
  it('parses back as YAML with one sensor per register', () => {
    fc.assert(
      fc.property(input, (value) => {
        const doc = parse(exportEsphome(value)) as Doc;
        return (
          Array.isArray(doc.sensor) &&
          doc.sensor.length === value.registers.length &&
          doc.sensor.every((s) => s.register_type === 'holding' || s.register_type === 'read')
        );
      }),
      { numRuns: 200 },
    );
  });
});
