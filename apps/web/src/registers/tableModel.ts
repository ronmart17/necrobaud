import type { RegisterRow } from '../board/state';

export const NO_HYPOTHESIS_TEXT = 'No hypothesis';
export const NOT_SCALED_TEXT = '—';

/** One row of the table as plain text, ready to render. */
export interface RowView {
  key: string;
  type: 'holding' | 'input';
  address: number;
  raw: number;
  rawText: string;
  /** Always starts with "Hypothesis:" so a guess is never read as a fact. */
  hypothesisText: string;
  scaledText: string;
  confidenceText: string;
  changed: boolean;
  /** Text for screen readers and non-colour cue when the value changed. */
  changeText: string;
}

export function rowKey(row: Pick<RegisterRow, 'fn' | 'register'>): string {
  return `${row.fn}:${row.register}`;
}

export function registerType(fn: RegisterRow['fn']): RowView['type'] {
  return fn === 3 ? 'holding' : 'input';
}

/** Rows whose value changed since the previous refresh. Pure. */
export function changedRows(rows: readonly RegisterRow[]): RegisterRow[] {
  return rows.filter((row) => row.changed);
}

export function formatRaw(raw: number): string {
  return `0x${raw.toString(16).toUpperCase().padStart(4, '0')} (${raw})`;
}

/** Number text without float noise, for example 230.1 and not 230.10000000000002. */
export function formatScaled(value: number): string {
  if (!Number.isFinite(value)) return NOT_SCALED_TEXT;
  return String(Number(value.toFixed(4)));
}

export function scaledText(row: RegisterRow): string {
  const hypothesis = row.hypothesis;
  const scale = row.scale ?? hypothesis?.scale;
  if (scale === undefined) return NOT_SCALED_TEXT;
  // A 32-bit counter needs two registers, so one raw word cannot be scaled alone.
  if (hypothesis?.span === 2 && row.scale === undefined) return NOT_SCALED_TEXT;
  const unit = row.unit ?? hypothesis?.unit ?? '';
  const text = formatScaled(row.raw * scale);
  return unit === '' ? text : `${text} ${unit}`;
}

export function hypothesisText(row: RegisterRow): string {
  // A name typed by the user is theirs, not a guess.
  if (row.name !== undefined) return `Name: ${row.name}`;
  const label = row.hypothesis?.label ?? '';
  return label === '' ? NO_HYPOTHESIS_TEXT : `Hypothesis: ${label}`;
}

export function changeText(row: RegisterRow): string {
  if (!row.changed) return '';
  return row.previousRaw === undefined ? 'changed' : `changed from ${row.previousRaw}`;
}

export function toRowView(row: RegisterRow): RowView {
  return {
    key: rowKey(row),
    type: registerType(row.fn),
    address: row.register,
    raw: row.raw,
    rawText: formatRaw(row.raw),
    hypothesisText: hypothesisText(row),
    scaledText: scaledText(row),
    confidenceText: row.hypothesis === undefined ? NOT_SCALED_TEXT : row.hypothesis.confidence,
    changed: row.changed,
    changeText: changeText(row),
  };
}

export function toRowViews(rows: readonly RegisterRow[]): RowView[] {
  return rows.map(toRowView);
}
