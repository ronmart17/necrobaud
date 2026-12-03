import { crc16, isReadFunction } from '@necrobaud/codec';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

describe('codec workspace link', () => {
  it('resolves the codec and computes the known CRC check value', () => {
    const data = new TextEncoder().encode('123456789');
    expect(crc16(data)).toBe(0x4b37);
  });

  it('rejects write function codes', () => {
    fc.assert(
      fc.property(fc.constantFrom(5, 6, 15, 16, 22, 23), (code) => !isReadFunction(code)),
    );
  });
});
