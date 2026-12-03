import { useState } from 'react';
import { PALETTE } from '../board/Board';
import type { RegisterRow } from '../board/state';
import { editErrorText, MAX_TEXT_LENGTH, parseEdit } from './edit';
import type { RegisterEdit } from './edit';
import { rowKey, toRowViews } from './tableModel';
import { MONO as MONO_FONT } from '../theme';

export interface RegisterTableProps {
  rows: readonly RegisterRow[];
  /** Called with a validated edit. Absent means the table is read-only. */
  onEdit?: (fn: RegisterRow['fn'], register: number, edit: RegisterEdit) => void;
}

const INPUT: React.CSSProperties = { width: '7em', marginRight: 4 };

function fieldValue(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === 'string' ? value : '';
}

interface RowEditorProps {
  row: RegisterRow;
  label: string;
  onEdit: NonNullable<RegisterTableProps['onEdit']>;
}

/** Labelled name, scale and unit inputs for one register. Enter saves. */
export function RowEditor({ row, label, onEdit }: RowEditorProps) {
  const [error, setError] = useState<string | undefined>(undefined);
  const errorId = `edit-error-${rowKey(row).replace(':', '-')}`;
  const submit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = parseEdit({
      name: fieldValue(data, 'name'),
      scale: fieldValue(data, 'scale'),
      unit: fieldValue(data, 'unit'),
    });
    if (!result.ok) {
      setError(editErrorText(result.error));
      return;
    }
    setError(undefined);
    onEdit(row.fn, row.register, result.value);
  };
  return (
    <form onSubmit={submit} aria-label={`Edit ${label}`}>
      <input
        name="name"
        type="text"
        aria-label={`Name for ${label}`}
        placeholder="name"
        defaultValue={row.name ?? ''}
        maxLength={MAX_TEXT_LENGTH}
        style={INPUT}
      />
      <input
        name="scale"
        type="text"
        inputMode="decimal"
        aria-label={`Scale for ${label}`}
        placeholder="scale"
        defaultValue={row.scale === undefined ? '' : String(row.scale)}
        aria-invalid={error !== undefined}
        aria-describedby={error === undefined ? undefined : errorId}
        style={INPUT}
      />
      <input
        name="unit"
        type="text"
        aria-label={`Unit for ${label}`}
        placeholder="unit"
        defaultValue={row.unit ?? ''}
        maxLength={MAX_TEXT_LENGTH}
        style={{ ...INPUT, width: '4em' }}
      />
      <button type="submit">Save</button>
      {error !== undefined && (
        <span id={errorId} role="alert" style={{ display: 'block', color: PALETTE.candle }}>
          {error}
        </span>
      )}
    </form>
  );
}

const CELL: React.CSSProperties = { padding: '4px 10px', textAlign: 'left' };
const MONO: React.CSSProperties = { ...CELL, fontFamily: MONO_FONT };
/** Candle-tinted background with parchment text keeps AA contrast on the dark theme. */
export const CHANGED_BG = '#3a2a10';

export function RegisterTable({ rows, onEdit }: RegisterTableProps) {
  const views = toRowViews(rows);
  return (
    <section aria-labelledby="registers-heading" style={{ color: PALETTE.parchment, margin: '16px 0' }}>
      <h2 id="registers-heading">Registers</h2>
      <p style={{ margin: '0 0 8px' }}>
        Types and scales are hypotheses, not facts. Changed values are marked with ▲.
      </p>
      {views.length === 0 ? (
        <p>No registers read yet.</p>
      ) : (
        <div
          role="region"
          aria-labelledby="registers-heading"
          tabIndex={0}
          style={{ overflowX: 'auto' }}
        >
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <caption style={{ position: 'absolute', left: -9999 }}>Live register table</caption>
            <thead>
              <tr>
                <th scope="col" style={CELL}>Type</th>
                <th scope="col" style={CELL}>Address</th>
                <th scope="col" style={CELL}>Raw value</th>
                <th scope="col" style={CELL}>Hypothesis</th>
                <th scope="col" style={CELL}>Scaled value</th>
                <th scope="col" style={CELL}>Confidence</th>
                {onEdit !== undefined && <th scope="col" style={CELL}>Edit</th>}
              </tr>
            </thead>
            <tbody>
              {views.map((v, i) => (
                <tr
                  key={v.key}
                  data-changed={v.changed ? 'true' : 'false'}
                  style={{
                    background: v.changed ? CHANGED_BG : 'transparent',
                    borderBottom: `1px solid ${PALETTE.parchment}33`,
                  }}
                >
                  <td style={CELL}>{v.type}</td>
                  <td style={MONO}>{v.address}</td>
                  <td style={{ ...MONO, color: v.changed ? PALETTE.candle : PALETTE.parchment }}>
                    {v.changed && <span aria-hidden="true">▲ </span>}
                    {v.rawText}
                    {v.changed && (
                      <span style={{ position: 'absolute', left: -9999 }}> ({v.changeText})</span>
                    )}
                  </td>
                  <td style={CELL}>{v.hypothesisText}</td>
                  <td style={MONO}>{v.scaledText}</td>
                  <td style={CELL}>{v.confidenceText}</td>
                  {onEdit !== undefined && rows[i] !== undefined && (
                    <td style={CELL}>
                      <RowEditor
                        row={rows[i]}
                        label={`${v.type} register ${v.address}`}
                        onEdit={onEdit}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
