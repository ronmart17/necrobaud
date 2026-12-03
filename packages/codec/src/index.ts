export type { CodecError, Result } from './types';
export { ok, err } from './types';
export { crc16, appendCrc, checkCrc } from './crc';
export { READ_FUNCTIONS, WRITE_FUNCTIONS, isReadFunction } from './functions';
export type { ReadFunction } from './functions';
export { buildReadRequest } from './request';
export type { ReadRequest } from './request';
export { parseResponse } from './response';
export type { ExpectedResponse, ParsedResponse } from './response';
export { silentIntervalMs, splitFrames } from './framing';
export type { TimestampedByte } from './framing';
export { EXCEPTION_NAMES, exceptionName } from './exceptions';
export {
  decodeUint16,
  decodeInt16,
  decodeUint32,
  decodeInt32,
  decodeFloat32,
  encodeUint32,
} from './values';
export type { WordOrder } from './values';
