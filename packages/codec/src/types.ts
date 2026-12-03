export type CodecError =
  | { kind: 'crc'; expected: number; actual: number }
  | { kind: 'length'; expected: number; actual: number }
  | { kind: 'range'; field: 'address' | 'start' | 'quantity' | 'baud' | 'register'; value: number }
  | { kind: 'forbidden_function'; code: number }
  | { kind: 'truncated' }
  | { kind: 'unexpected_function'; code: number };

export type Result<T, E = CodecError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E = CodecError>(error: E): Result<never, E> {
  return { ok: false, error };
}
