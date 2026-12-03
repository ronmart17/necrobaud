import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { initialState, mergeReadings, reducer } from '../board/state';
import type { RegisterRow, State } from '../board/state';
import { applyEdit, parseEdit, parseScale } from './edit';
import { RegisterTable } from './RegisterTable';
import { scaledText, toRowView } from './tableModel';

const plain: RegisterRow = { fn: 3, register: 7, raw: 50, changed: false };

function withRows(rows: RegisterRow[]): State {
  return { ...initialState(), registers: rows };
}

describe('parseScale', () => {
  it('accepts numbers, comma decimals and empty', () => {
    expect(parseScale('0.1')).toEqual({ ok: true, value: 0.1 });
    expect(parseScale(' 0,01 ')).toEqual({ ok: true, value: 0.01 });
    expect(parseScale('1e-3')).toEqual({ ok: true, value: 0.001 });
    expect(parseScale('')).toEqual({ ok: true, value: undefined });
  });

  it('returns typed errors and never throws', () => {
    for (const bad of ['abc', '1.2.3', 'Infinity', 'NaN', '0x10', '1e999']) {
      const result = parseScale(bad);
      expect(result.ok).toBe(false);
    }
    expect(parseScale('1e999')).toMatchObject({ ok: false, error: { kind: 'scale-not-finite' } });
    expect(parseScale('abc')).toMatchObject({ ok: false, error: { kind: 'scale-not-a-number' } });
  });

  it('is total over arbitrary strings', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const r = parseScale(s);
        return r.ok ? r.value === undefined || Number.isFinite(r.value) : true;
      }),
    );
  });
});

describe('parseEdit', () => {
  it('trims text and maps empty fields to no override', () => {
    expect(parseEdit({ name: ' Grid ', scale: '0.1', unit: '' })).toEqual({
      ok: true,
      value: { name: 'Grid', scale: 0.1, unit: undefined },
    });
  });

  it('fails on a bad scale', () => {
    expect(parseEdit({ name: 'x', scale: 'oops', unit: 'V' }).ok).toBe(false);
  });
});

describe('edit_register reducer', () => {
  it('sets name, scale and unit on the matching row only', () => {
    const other: RegisterRow = { fn: 4, register: 7, raw: 1, changed: false };
    const next = reducer(withRows([plain, other]), {
      type: 'edit_register',
      fn: 3,
      register: 7,
      edit: { name: 'Temp', scale: 0.5, unit: 'C' },
    });
    expect(next.registers[0]).toMatchObject({ name: 'Temp', scale: 0.5, unit: 'C' });
    expect(next.registers[1]).toEqual(other);
    expect(scaledText(next.registers[0] as RegisterRow)).toBe('25 C');
  });

  it('clears overrides when fields are undefined', () => {
    const edited = applyEdit(plain, { name: 'A', scale: 2, unit: 'x' });
    expect(applyEdit(edited, {})).toEqual(plain);
  });

  it('ignores a non-finite scale', () => {
    expect(applyEdit({ ...plain, scale: 2 }, { scale: Number.NaN }).scale).toBeUndefined();
  });

  it('keeps edits across refreshes', () => {
    const edited = reducer(withRows(mergeReadings([], [{ fn: 3, register: 7, raw: 50 }])), {
      type: 'edit_register',
      fn: 3,
      register: 7,
      edit: { name: 'Temp', scale: 0.5, unit: 'C' },
    });
    const refreshed = reducer(edited, {
      type: 'registers',
      readings: [{ fn: 3, register: 7, raw: 60 }],
    });
    expect(refreshed.registers[0]).toMatchObject({ name: 'Temp', scale: 0.5, unit: 'C', raw: 60, changed: true });
  });

  it('shows a user name as a name, not a hypothesis', () => {
    expect(toRowView({ ...plain, name: 'Temp' }).hypothesisText).toBe('Name: Temp');
  });
});

describe('RegisterTable editing', () => {
  it('renders labelled inputs and a save button per row when editable', () => {
    const html = renderToStaticMarkup(<RegisterTable rows={[plain]} onEdit={() => undefined} />);
    expect(html).toContain('aria-label="Name for holding register 7"');
    expect(html).toContain('aria-label="Scale for holding register 7"');
    expect(html).toContain('aria-label="Unit for holding register 7"');
    expect(html).toContain('>Save</button>');
    expect(html).toContain('>Edit</th>');
  });

  it('prefills with current overrides', () => {
    const html = renderToStaticMarkup(
      <RegisterTable rows={[{ ...plain, name: 'Temp', scale: 0.5, unit: 'C' }]} onEdit={() => undefined} />,
    );
    expect(html).toContain('value="Temp"');
    expect(html).toContain('value="0.5"');
    expect(html).toContain('value="C"');
  });

  it('has no edit controls without onEdit', () => {
    expect(renderToStaticMarkup(<RegisterTable rows={[plain]} />)).not.toContain('<input');
  });
});
