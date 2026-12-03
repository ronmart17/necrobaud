import { applyEdit } from '../registers/edit';
import type { RegisterEdit } from '../registers/edit';
import type { Hypothesis } from '../registers/hypotheses';
import type { RegisterReading, SweepFunction } from '../registers/sweep';
import type { ScanEvent } from '../summoning/scanner';
import type { SerialConfig } from '../transport/types';

export type Mode = 'crypt' | 'hardware';
export type Phase = 'idle' | 'scanning' | 'found' | 'failed';

export interface FoundDevice {
  config: SerialConfig;
  address: number;
}

/** One line of the séance transcript. */
export interface LogEntry {
  outcome: ScanEvent['type'];
  /** Settings of the attempt. Absent for a failure that is not tied to settings. */
  config?: SerialConfig;
  address?: number;
  /** Bytes heard for a `heard` entry. */
  bytes?: number;
  /** Failure reason for a `failed` entry. */
  reason?: string;
  /** Raw request bytes sent for this attempt, when captured. */
  request?: readonly number[] | undefined;
  /** Raw response bytes heard for this attempt, when captured. */
  response?: readonly number[] | undefined;
  /** Plain text of the entry, for the transcript and screen readers. */
  text: string;
}

/** One row of the live register table. */
export interface RegisterRow {
  fn: SweepFunction;
  register: number;
  raw: number;
  /** Raw value before the latest update, when the value changed. */
  previousRaw?: number | undefined;
  /** True when the latest update changed the raw value. */
  changed: boolean;
  /** Always a hypothesis, never shown as a fact. */
  hypothesis?: Hypothesis;
  name?: string;
  scale?: number;
  unit?: string;
}

export interface State {
  mode: Mode;
  deviceId: string;
  phase: Phase;
  found?: FoundDevice | undefined;
  /** Newest first. */
  log: LogEntry[];
  registers: RegisterRow[];
  /** Glyphs the planchette still has to visit. */
  glyphQueue: string[];
}

export type Action =
  | { type: 'scan'; event: ScanEvent }
  | { type: 'registers'; readings: readonly RegisterReading[] }
  | { type: 'edit_register'; fn: SweepFunction; register: number; edit: RegisterEdit }
  | { type: 'set_mode'; mode: Mode }
  | { type: 'set_device'; deviceId: string }
  | { type: 'summon' };

export const DEFAULT_DEVICE_ID = 'possessed-inverter';
export const DRIFT_GLYPHS: readonly string[] = ['YES', 'NO'];
export const GOODBYE = 'GOODBYE';

export function initialState(): State {
  return {
    mode: 'crypt',
    deviceId: DEFAULT_DEVICE_ID,
    phase: 'idle',
    log: [],
    registers: [],
    glyphQueue: [],
  };
}

const PARITY_LETTER: Record<SerialConfig['parity'], string> = {
  none: 'N',
  even: 'E',
  odd: 'O',
};

/** Framing in the usual short form, for example "8E1". */
export function framingLabel(config: SerialConfig): string {
  return `${config.dataBits}${PARITY_LETTER[config.parity]}${config.stopBits}`;
}

/** Glyphs spelling baud, framing, MODBUS and address, then YES. */
export function spellDiscovery(config: SerialConfig, address: number): string[] {
  const text = `${config.baud}${framingLabel(config)}MODBUS${address}`;
  return [...text, 'YES'];
}

function describeConfig(config: SerialConfig): string {
  return `${config.baud} baud ${framingLabel(config)}`;
}

export function logEntryFor(event: ScanEvent): LogEntry {
  switch (event.type) {
    case 'trying':
      return {
        outcome: 'trying',
        config: event.config,
        address: event.address,
        text: `Trying ${describeConfig(event.config)}, address ${event.address}`,
      };
    case 'heard':
      return {
        outcome: 'heard',
        config: event.config,
        bytes: event.bytes,
        text: `Heard ${event.bytes} byte(s) at ${describeConfig(event.config)}`,
      };
    case 'confirmed':
      return {
        outcome: 'confirmed',
        config: event.config,
        address: event.address,
        text: `Answered at ${describeConfig(event.config)}, address ${event.address}`,
      };
    case 'failed':
      return { outcome: 'failed', reason: event.reason, text: `Failed: ${event.reason}` };
  }
}

function reduceScan(state: State, event: ScanEvent): State {
  const log = [logEntryFor(event), ...state.log];
  switch (event.type) {
    case 'trying':
      return { ...state, phase: 'scanning', found: undefined, log, glyphQueue: [...DRIFT_GLYPHS] };
    case 'heard':
      return { ...state, log };
    case 'confirmed':
      return {
        ...state,
        phase: 'found',
        found: { config: event.config, address: event.address },
        log,
        glyphQueue: spellDiscovery(event.config, event.address),
      };
    case 'failed':
      return { ...state, phase: 'failed', found: undefined, log, glyphQueue: [GOODBYE] };
  }
}

function sameRegister(row: RegisterRow, reading: RegisterReading): boolean {
  return row.fn === reading.fn && row.register === reading.register;
}

function mergeReading(rows: RegisterRow[], reading: RegisterReading): RegisterRow[] {
  const index = rows.findIndex((row) => sameRegister(row, reading));
  const existing = rows[index];
  if (existing === undefined) {
    return [...rows, { fn: reading.fn, register: reading.register, raw: reading.raw, changed: false }];
  }
  const changed = existing.raw !== reading.raw;
  const updated: RegisterRow = changed
    ? { ...existing, raw: reading.raw, previousRaw: existing.raw, changed: true }
    : { ...existing, changed: false, previousRaw: undefined };
  return rows.map((row, i) => (i === index ? updated : row));
}

function byAddress(a: RegisterRow, b: RegisterRow): number {
  return a.fn - b.fn || a.register - b.register;
}

/** Merges readings into the table: keeps edits and hypotheses, flags changed values. */
export function mergeReadings(
  rows: readonly RegisterRow[],
  readings: readonly RegisterReading[],
): RegisterRow[] {
  const seen = new Set<string>();
  let next = [...rows];
  for (const reading of readings) {
    seen.add(`${reading.fn}:${reading.register}`);
    next = mergeReading(next, reading);
  }
  // Rows not in this refresh are not "changed" any more.
  return next
    .map((row) =>
      seen.has(`${row.fn}:${row.register}`) || !row.changed
        ? row
        : { ...row, changed: false, previousRaw: undefined },
    )
    .sort(byAddress);
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'scan':
      return reduceScan(state, action.event);
    case 'registers':
      return { ...state, registers: mergeReadings(state.registers, action.readings) };
    case 'edit_register':
      return {
        ...state,
        registers: state.registers.map((row) =>
          row.fn === action.fn && row.register === action.register
            ? applyEdit(row, action.edit)
            : row,
        ),
      };
    case 'set_mode':
      return { ...state, mode: action.mode };
    case 'set_device':
      return { ...state, deviceId: action.deviceId };
    case 'summon':
      return { ...state, phase: 'scanning', found: undefined, log: [], registers: [], glyphQueue: [] };
  }
}
