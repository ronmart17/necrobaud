import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { err, ok } from './index';
import type { CodecError, Result } from './index';

describe('Result helpers', () => {
  it('ok wraps a value', () => {
    expect(ok(5)).toEqual({ ok: true, value: 5 });
  });

  it('err wraps a CodecError', () => {
    const e: CodecError = { kind: 'truncated' };
    const r: Result<number> = err(e);
    expect(r).toEqual({ ok: false, error: { kind: 'truncated' } });
  });

  it('ok preserves any value', () => {
    fc.assert(
      fc.property(fc.integer(), (n) => {
        const r = ok(n);
        return r.ok && r.value === n;
      }),
    );
  });
});
