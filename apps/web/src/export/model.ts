import type { FoundDevice, RegisterRow, State } from '../board/state';
import type { Confidence } from '../registers/hypotheses';
import { registerType } from '../registers/tableModel';

/** Everything an exporter needs. Built from the reducer state, no hidden inputs. */
export interface ExportInput {
  deviceId: string;
  found: FoundDevice;
  registers: readonly RegisterRow[];
}

/**
 * Maps the reducer state to exporter input. Returns undefined until a device is found
 * and at least one register has been read, which keeps the export buttons disabled.
 */
export function exportInputFromState(
  state: Pick<State, 'deviceId' | 'found' | 'registers'>,
): ExportInput | undefined {
  if (state.found === undefined || state.registers.length === 0) return undefined;
  return {
    deviceId: state.deviceId,
    found: state.found,
    registers: [...state.registers],
  };
}

/** Where a name came from: typed by the user, guessed by a rule, or a placeholder. */
export type NameSource = 'user' | 'hypothesis' | 'none';

export interface ExportHypothesis {
  label: string;
  rule: string;
  confidence: Confidence;
  source: 'rule' | 'user';
}

/** One register with the user's edits already applied. */
export interface ExportRegister {
  type: 'holding' | 'input';
  /** Modbus read function code: 3 for holding, 4 for input. */
  fn: 3 | 4;
  address: number;
  raw: number;
  name: string;
  nameSource: NameSource;
  scale: number;
  unit: string;
  /** The guess behind the name, scale or unit. Absent when no rule matched. */
  hypothesis?: ExportHypothesis;
}

/** Text without control characters and lone surrogates, safe on one line of any format. */
export function cleanText(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += text.slice(i, i + 2);
        i += 1;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) continue;
    if (code < 0x20 || code === 0x7f || (code >= 0x80 && code <= 0x9f)) {
      out += ' ';
      continue;
    }
    if (code === 0x2028 || code === 0x2029 || code === 0xfeff) {
      out += ' ';
      continue;
    }
    out += text[i];
  }
  return out.trim();
}

function defaultName(type: ExportRegister['type'], address: number): string {
  return `${type === 'holding' ? 'Holding' : 'Input'} ${address}`;
}

function finiteOr(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isFinite(value) ? value : fallback;
}

/** Applies edits over hypotheses over defaults. Pure and total. */
export function toExportRegister(row: RegisterRow): ExportRegister {
  const type = registerType(row.fn);
  const hypothesis = row.hypothesis;
  const userName = row.name === undefined ? '' : cleanText(row.name);
  const guessLabel = hypothesis === undefined ? '' : cleanText(hypothesis.label);

  let name = defaultName(type, row.register);
  let nameSource: NameSource = 'none';
  if (userName !== '') {
    name = userName;
    nameSource = 'user';
  } else if (guessLabel !== '') {
    name = guessLabel;
    nameSource = 'hypothesis';
  }

  // A 32-bit counter cannot be scaled from one word, so only a user scale applies.
  const guessedScale = hypothesis === undefined || hypothesis.span === 2 ? 1 : hypothesis.scale;
  const out: ExportRegister = {
    type,
    fn: row.fn,
    address: row.register,
    raw: row.raw,
    name,
    nameSource,
    scale: finiteOr(row.scale, finiteOr(guessedScale, 1)),
    unit: cleanText(row.unit ?? hypothesis?.unit ?? ''),
  };
  if (hypothesis !== undefined) {
    out.hypothesis = {
      label: cleanText(hypothesis.label),
      rule: cleanText(hypothesis.rule),
      confidence: hypothesis.confidence,
      source: hypothesis.source,
    };
  }
  return out;
}

export function toExportRegisters(rows: readonly RegisterRow[]): ExportRegister[] {
  return rows.map(toExportRegister);
}
