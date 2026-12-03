import { describe, expect, it } from 'vitest';
import { finalStep, glyphAtStep, GLYPH_MS, nextStep, resultText } from './queue';

describe('glyph queue', () => {
  it('uses 250 ms per glyph', () => {
    expect(GLYPH_MS).toBe(250);
  });

  it('drifts between YES and NO when looping', () => {
    const q = ['YES', 'NO'];
    expect([0, 1, 2, 3].map((s) => glyphAtStep(q, s, true))).toEqual(['YES', 'NO', 'YES', 'NO']);
  });

  it('rests on the last glyph when not looping', () => {
    expect(glyphAtStep(['9', 'YES'], 5, false)).toBe('YES');
    expect(nextStep(['9', 'YES'], 1, false)).toBeUndefined();
    expect(nextStep(['9', 'YES'], 0, false)).toBe(1);
    expect(finalStep(['9', 'YES'])).toBe(1);
  });

  it('handles an empty queue', () => {
    expect(glyphAtStep([], 0, true)).toBeUndefined();
    expect(nextStep([], 0, false)).toBeUndefined();
    expect(finalStep([])).toBe(0);
  });
});

describe('resultText', () => {
  it('describes a found device', () => {
    const text = resultText({
      phase: 'found',
      found: { config: { baud: 9600, dataBits: 8, parity: 'even', stopBits: 1 }, address: 17 },
    });
    expect(text).toContain('9600');
    expect(text).toContain('8E1');
    expect(text).toContain('MODBUS');
    expect(text).toContain('17');
  });

  it('says GOODBYE on failure and nothing when idle', () => {
    expect(resultText({ phase: 'failed', found: undefined })).toContain('GOODBYE');
    expect(resultText({ phase: 'idle', found: undefined })).toBe('');
    expect(resultText({ phase: 'scanning', found: undefined })).not.toBe('');
  });
});
