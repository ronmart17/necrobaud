import { buildReadRequest, err, ok, parseResponse, silentIntervalMs } from '@necrobaud/codec';
import type { CodecError, Result } from '@necrobaud/codec';
import type { Transport, TransportError } from '../transport/types';

/** Register functions that are swept: 03 holding and 04 input. */
export type SweepFunction = 3 | 4;

export interface RegisterReading {
  fn: SweepFunction;
  register: number;
  /** Raw 16-bit value as sent by the device. */
  raw: number;
}

export type SweepError =
  | { kind: 'transport'; error: TransportError }
  | { kind: 'request'; error: CodecError }
  | { kind: 'cancelled' };

/** Device already confirmed by the scanner, with the transport open at its settings. */
export interface SweepTarget {
  address: number;
  baud: number;
}

export interface SweepOptions {
  /** Response timeout per request. Default 150 ms plus the silent interval. */
  responseTimeoutMs?: number;
  signal?: AbortSignal;
}

export const SWEEP_FUNCTIONS: readonly SweepFunction[] = [3, 4];
export const SWEEP_FIRST_REGISTER = 0;
export const SWEEP_LAST_REGISTER = 199;
export const SWEEP_BLOCK_SIZE = 10;
export const REFRESH_INTERVAL_MS = 2000;

const BASE_RESPONSE_TIMEOUT_MS = 150;
const EXCEPTION_ILLEGAL_ADDRESS = 0x02;

type BlockOutcome =
  | { kind: 'values'; values: number[] }
  | { kind: 'exception'; code: number }
  | { kind: 'silent' };

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true;
}

function timeoutFor(target: SweepTarget, options: SweepOptions): number {
  if (options.responseTimeoutMs !== undefined) return options.responseTimeoutMs;
  const silent = silentIntervalMs(target.baud);
  return BASE_RESPONSE_TIMEOUT_MS + (silent.ok ? silent.value : 0);
}

/**
 * Sends one read request and waits for a matching answer or the timeout.
 * The request is built only with the codec read builder, so it can never be a write.
 */
async function readBlock(
  transport: Transport,
  target: SweepTarget,
  fn: SweepFunction,
  start: number,
  quantity: number,
  timeoutMs: number,
): Promise<Result<BlockOutcome, SweepError>> {
  const request = buildReadRequest({ address: target.address, fn, start, quantity });
  if (!request.ok) return err({ kind: 'request', error: request.error });

  const received: number[] = [];
  let outcome: BlockOutcome | undefined;
  let wake: (() => void) | undefined;

  const unsubscribe = transport.onData((chunk) => {
    for (const b of chunk) received.push(b);
    const parsed = parseResponse(Uint8Array.from(received), { fn, quantity });
    if (parsed.ok && parsed.value.address === target.address) {
      if (parsed.value.kind === 'registers') {
        outcome = { kind: 'values', values: parsed.value.values };
      } else if (parsed.value.kind === 'exception') {
        outcome = { kind: 'exception', code: parsed.value.code };
      }
      if (outcome !== undefined) wake?.();
    }
  });

  try {
    const sent = await transport.write(request.value);
    if (!sent.ok) return err({ kind: 'transport', error: sent.error });
    if (outcome === undefined) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(done, Math.max(0, timeoutMs));
        function done(): void {
          clearTimeout(timer);
          wake = undefined;
          resolve();
        }
        wake = done;
      });
    }
  } finally {
    unsubscribe();
  }
  return ok(outcome ?? { kind: 'silent' });
}

/** Reads `quantity` registers; on exception 02 for a block of several, retries one by one. */
async function readWithRetry(
  transport: Transport,
  target: SweepTarget,
  fn: SweepFunction,
  start: number,
  quantity: number,
  options: SweepOptions,
): Promise<Result<RegisterReading[], SweepError>> {
  if (isAborted(options.signal)) return err({ kind: 'cancelled' });
  const timeoutMs = timeoutFor(target, options);
  const block = await readBlock(transport, target, fn, start, quantity, timeoutMs);
  if (!block.ok) return block;

  if (block.value.kind === 'values') {
    const readings = block.value.values.map(
      (raw, i): RegisterReading => ({ fn, register: start + i, raw }),
    );
    return ok(readings);
  }
  const illegalAddress =
    block.value.kind === 'exception' && block.value.code === EXCEPTION_ILLEGAL_ADDRESS;
  if (!illegalAddress || quantity === 1) return ok([]);

  const found: RegisterReading[] = [];
  for (let register = start; register < start + quantity; register++) {
    const single = await readWithRetry(transport, target, fn, register, 1, options);
    if (!single.ok) return single;
    found.push(...single.value);
  }
  return ok(found);
}

/**
 * Sweeps holding (03) and input (04) registers 0 to 199 in blocks of 10.
 * A block answered with exception 02 is retried register by register.
 * Returns every responding register with its raw value, in function then register order.
 * Total: transport failures and cancellation come back as typed errors.
 */
export async function sweep(
  transport: Transport,
  target: SweepTarget,
  options: SweepOptions = {},
): Promise<Result<RegisterReading[], SweepError>> {
  const readings: RegisterReading[] = [];
  for (const fn of SWEEP_FUNCTIONS) {
    for (let start = SWEEP_FIRST_REGISTER; start <= SWEEP_LAST_REGISTER; start += SWEEP_BLOCK_SIZE) {
      const quantity = Math.min(SWEEP_BLOCK_SIZE, SWEEP_LAST_REGISTER - start + 1);
      const result = await readWithRetry(transport, target, fn, start, quantity, options);
      if (!result.ok) return result;
      readings.push(...result.value);
    }
  }
  return ok(readings);
}

/** One request: consecutive registers of the same function, at most one sweep block long. */
export interface ReadRun {
  fn: SweepFunction;
  start: number;
  quantity: number;
}

/** Groups known registers into runs of consecutive registers, at most 10 per run. */
export function groupRuns(known: readonly RegisterReading[]): ReadRun[] {
  const sorted = [...known].sort((a, b) => a.fn - b.fn || a.register - b.register);
  const runs: ReadRun[] = [];
  for (const r of sorted) {
    const last = runs[runs.length - 1];
    if (
      last !== undefined &&
      last.fn === r.fn &&
      last.start + last.quantity === r.register &&
      last.quantity < SWEEP_BLOCK_SIZE
    ) {
      last.quantity += 1;
    } else {
      runs.push({ fn: r.fn, start: r.register, quantity: 1 });
    }
  }
  return runs;
}

/**
 * Re-reads the known registers. A run that gets no usable answer keeps its previous values,
 * so the table never loses a register because of one lost frame.
 */
export async function refresh(
  transport: Transport,
  target: SweepTarget,
  known: readonly RegisterReading[],
  options: SweepOptions = {},
): Promise<Result<RegisterReading[], SweepError>> {
  const previous = new Map<string, RegisterReading>();
  for (const r of known) previous.set(`${r.fn}:${r.register}`, r);

  const updated: RegisterReading[] = [];
  for (const run of groupRuns(known)) {
    if (isAborted(options.signal)) return err({ kind: 'cancelled' });
    const block = await readBlock(
      transport,
      target,
      run.fn,
      run.start,
      run.quantity,
      timeoutFor(target, options),
    );
    if (!block.ok) return block;
    for (let i = 0; i < run.quantity; i++) {
      const register = run.start + i;
      const old = previous.get(`${run.fn}:${register}`);
      const fresh = block.value.kind === 'values' ? block.value.values[i] : undefined;
      if (fresh !== undefined) updated.push({ fn: run.fn, register, raw: fresh });
      else if (old !== undefined) updated.push(old);
    }
  }
  return ok(updated);
}

/** Waits `ms` and resolves early when the signal aborts. Injectable for tests. */
export type Wait = (ms: number, signal: AbortSignal) => Promise<void>;

export const realWait: Wait = (ms, signal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish);
  });

export interface RefreshLoopOptions extends SweepOptions {
  /** Time between refreshes. Default 2000 ms. */
  intervalMs?: number;
  /** Timer replacement for tests. Defaults to a setTimeout based wait. */
  wait?: Wait;
  /** Called after each refresh with the new readings, or with the error that ended the loop. */
  onUpdate: (update: Result<RegisterReading[], SweepError>) => void;
  /** Stops the loop. */
  signal: AbortSignal;
}

/**
 * Refreshes the known registers every 2 seconds until the signal aborts.
 * Resolves when the loop ends. A transport error is reported once through `onUpdate`
 * and ends the loop. Total: never throws.
 */
export async function runRefreshLoop(
  transport: Transport,
  target: SweepTarget,
  initial: readonly RegisterReading[],
  options: RefreshLoopOptions,
): Promise<void> {
  const wait = options.wait ?? realWait;
  const intervalMs = options.intervalMs ?? REFRESH_INTERVAL_MS;
  let current: readonly RegisterReading[] = initial;

  while (!options.signal.aborted) {
    await wait(intervalMs, options.signal);
    if (options.signal.aborted) return;
    const result = await refresh(transport, target, current, options);
    if (!result.ok && result.error.kind === 'cancelled') return;
    options.onUpdate(result);
    if (!result.ok) return;
    current = result.value;
  }
}
