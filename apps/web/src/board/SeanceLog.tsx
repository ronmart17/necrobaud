import { useState } from 'react';
import { PALETTE } from './Board';
import { NO_BYTES_TEXT, hexLines } from './logHex';
import type { LogEntry } from './state';
import { MONO } from '../theme';

export interface SeanceLogProps {
  /** Newest first, as kept by the reducer. */
  log: readonly LogEntry[];
  /** Initial state of the hex toggle. */
  initialHex?: boolean;
}

export function SeanceLog({ log, initialHex = false }: SeanceLogProps) {
  const [hex, setHex] = useState(initialHex);
  return (
    <section aria-labelledby="seance-heading" style={{ color: PALETTE.parchment, margin: '16px 0' }}>
      <h2 id="seance-heading">Séance transcript</h2>
      <button type="button" aria-pressed={hex} onClick={() => setHex((h) => !h)}>
        {hex ? 'Hide hex bytes' : 'Show hex bytes'}
      </button>
      {log.length === 0 ? (
        <p>No attempts yet.</p>
      ) : (
        <ol reversed style={{ paddingLeft: 24 }}>
          {log.map((entry, i) => (
            <li key={log.length - i}>
              <span>{entry.text}</span>
              {hex && <HexLines entry={entry} />}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function HexLines({ entry }: { entry: LogEntry }) {
  const lines = hexLines(entry);
  if (lines.length === 0) {
    return <div style={{ fontFamily: MONO, opacity: 0.7 }}>{NO_BYTES_TEXT}</div>;
  }
  return (
    <div style={{ fontFamily: MONO }}>
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}
