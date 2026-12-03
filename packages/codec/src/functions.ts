export type ReadFunction = 1 | 2 | 3 | 4;

export const READ_FUNCTIONS: readonly ReadFunction[] = [1, 2, 3, 4];
export const WRITE_FUNCTIONS: readonly number[] = [5, 6, 15, 16, 22, 23];

export function isReadFunction(code: number): code is ReadFunction {
  return READ_FUNCTIONS.some((f) => f === code);
}
