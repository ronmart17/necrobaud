import type { RegisterRow } from '../board/state';

/**
 * The user's overrides for one register. A field left `undefined` clears the
 * override, so the hypothesis shows through again.
 */
export interface RegisterEdit {
  name?: string | undefined;
  scale?: number | undefined;
  unit?: string | undefined;
}

export type EditError =
  | { kind: 'scale-not-a-number'; input: string }
  | { kind: 'scale-not-finite'; input: string };

export type EditResult<T> = { ok: true; value: T } | { ok: false; error: EditError };

export const MAX_TEXT_LENGTH = 64;

const NUMBER_PATTERN = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

/** Parses scale text. Empty means "no override". Never throws. */
export function parseScale(input: string): EditResult<number | undefined> {
  const text = input.trim().replace(',', '.');
  if (text === '') return { ok: true, value: undefined };
  if (!NUMBER_PATTERN.test(text)) return { ok: false, error: { kind: 'scale-not-a-number', input } };
  const value = Number(text);
  if (!Number.isFinite(value)) return { ok: false, error: { kind: 'scale-not-finite', input } };
  return { ok: true, value };
}

function cleanText(input: string): string | undefined {
  const text = input.trim().slice(0, MAX_TEXT_LENGTH);
  return text === '' ? undefined : text;
}

/** Turns the three form fields into an edit, or a typed error. */
export function parseEdit(fields: {
  name: string;
  scale: string;
  unit: string;
}): EditResult<RegisterEdit> {
  const scale = parseScale(fields.scale);
  if (!scale.ok) return scale;
  return {
    ok: true,
    value: { name: cleanText(fields.name), scale: scale.value, unit: cleanText(fields.unit) },
  };
}

export function editErrorText(error: EditError): string {
  switch (error.kind) {
    case 'scale-not-a-number':
      return `Scale must be a number, for example 0.1. Got "${error.input}".`;
    case 'scale-not-finite':
      return `Scale must be a finite number. Got "${error.input}".`;
  }
}

/** Applies an edit to one row. Pure. A non-finite scale is ignored. */
export function applyEdit(row: RegisterRow, edit: RegisterEdit): RegisterRow {
  const { name: _n, scale: _s, unit: _u, ...rest } = row;
  const next: RegisterRow = { ...rest };
  if (edit.name !== undefined && edit.name !== '') next.name = edit.name;
  if (edit.scale !== undefined && Number.isFinite(edit.scale)) next.scale = edit.scale;
  if (edit.unit !== undefined && edit.unit !== '') next.unit = edit.unit;
  return next;
}
