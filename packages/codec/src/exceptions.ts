/** Standard Modbus exception codes 01 to 0B and their names. */
export const EXCEPTION_NAMES: Readonly<Record<number, string>> = {
  0x01: 'Illegal function',
  0x02: 'Illegal data address',
  0x03: 'Illegal data value',
  0x04: 'Server device failure',
  0x05: 'Acknowledge',
  0x06: 'Server device busy',
  0x07: 'Negative acknowledge',
  0x08: 'Memory parity error',
  0x09: 'Reserved',
  0x0a: 'Gateway path unavailable',
  0x0b: 'Gateway target failed to respond',
};

export const UNKNOWN_EXCEPTION_NAME = 'Unknown exception';

/** Name for an exception code. Codes outside 01 to 0B get a generic name. */
export function exceptionName(code: number): string {
  return Object.prototype.hasOwnProperty.call(EXCEPTION_NAMES, code)
    ? (EXCEPTION_NAMES[code] ?? UNKNOWN_EXCEPTION_NAME)
    : UNKNOWN_EXCEPTION_NAME;
}
