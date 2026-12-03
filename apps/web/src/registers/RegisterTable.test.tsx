import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { RegisterRow } from '../board/state';
import { mergeReadings } from '../board/state';
import { RegisterTable } from './RegisterTable';
import { changedRows, formatScaled, scaledText, toRowView } from './tableModel';

const voltage: RegisterRow = {
  fn: 4,
  register: 0,
  raw: 2301,
  changed: true,
  previousRaw: 2299,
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
};
const plain: RegisterRow = { fn: 3, register: 7, raw: 5, changed: false };

describe('tableModel', () => {
  it('selects only changed rows', () => {
    expect(changedRows([voltage, plain])).toEqual([voltage]);
  });

  it('detects change between refreshes via the reducer merge', () => {
    const first = mergeReadings([], [{ fn: 3, register: 1, raw: 10 }]);
    const second = mergeReadings(first, [{ fn: 3, register: 1, raw: 11 }]);
    const third = mergeReadings(second, [{ fn: 3, register: 1, raw: 11 }]);
    expect(changedRows(first)).toEqual([]);
    expect(changedRows(second)).toHaveLength(1);
    expect(changedRows(third)).toEqual([]);
  });

  it('scales with unit and avoids float noise', () => {
    expect(scaledText(voltage)).toBe('230.1 V');
    expect(formatScaled(2301 * 0.1)).toBe('230.1');
    expect(scaledText(plain)).toBe('—');
  });

  it('prefers user scale and unit', () => {
    expect(scaledText({ ...voltage, scale: 0.01, unit: 'kV' })).toBe('23.01 kV');
  });

  it('labels hypotheses and maps function to type', () => {
    expect(toRowView(voltage).hypothesisText).toBe('Hypothesis: Mains voltage');
    expect(toRowView(voltage).type).toBe('input');
    expect(toRowView(plain).type).toBe('holding');
    expect(toRowView(plain).hypothesisText).toBe('No hypothesis');
  });
});

describe('RegisterTable', () => {
  it('shows all six columns and the row content', () => {
    const html = renderToStaticMarkup(<RegisterTable rows={[voltage, plain]} />);
    for (const h of ['Type', 'Address', 'Raw value', 'Hypothesis', 'Scaled value', 'Confidence']) {
      expect(html).toContain(`>${h}</th>`);
    }
    expect(html).toContain('Hypothesis: Mains voltage');
    expect(html).toContain('230.1 V');
    expect(html).toContain('high');
  });

  it('marks changed rows with text, not colour alone', () => {
    const html = renderToStaticMarkup(<RegisterTable rows={[voltage, plain]} />);
    expect(html).toContain('data-changed="true"');
    expect(html).toContain('data-changed="false"');
    expect(html).toContain('changed from 2299');
  });

  it('uses table and scroll classes, with monospace value cells and no inline row background', () => {
    const html = renderToStaticMarkup(<RegisterTable rows={[voltage, plain]} />);
    expect(html).toContain('<table class="nb-table">');
    expect(html).toContain('class="nb-table-scroll"');
    expect(html).toContain('class="nb-value"');
    expect(html).not.toMatch(/<tr[^>]*style=/);
  });

  it('says so when empty', () => {
    expect(renderToStaticMarkup(<RegisterTable rows={[]} />)).toContain('No registers read yet.');
  });
});
