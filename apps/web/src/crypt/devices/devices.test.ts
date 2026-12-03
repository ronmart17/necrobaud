import { describe, expect, it } from 'vitest';
import { parseDescriptor } from '../descriptor';
import { CRYPT_DEVICES } from './index';

const FILES = import.meta.glob<unknown>('./*.json', { eager: true, import: 'default' });

describe('crypt device descriptors', () => {
  it('finds at least one descriptor file', () => {
    expect(Object.keys(FILES).length).toBeGreaterThan(0);
  });

  for (const [path, raw] of Object.entries(FILES)) {
    it(`${path} is valid and registered in CRYPT_DEVICES`, () => {
      const parsed = parseDescriptor(raw);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) return;
      expect(CRYPT_DEVICES.map((d) => d.id)).toContain(parsed.value.id);
    });
  }
});
