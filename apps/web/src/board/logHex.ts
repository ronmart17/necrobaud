import type { LogEntry } from './state';

/** Bytes as upper-case hex pairs separated by spaces, for example "11 03 00". */
export function formatHex(bytes: readonly number[]): string {
  return bytes.map((b) => (b & 0xff).toString(16).padStart(2, '0').toUpperCase()).join(' ');
}

/** Text lines for the hex view of one entry. Empty when no bytes were captured. */
export function hexLines(entry: LogEntry): string[] {
  const lines: string[] = [];
  if (entry.request !== undefined && entry.request.length > 0) {
    lines.push(`Request: ${formatHex(entry.request)}`);
  }
  if (entry.response !== undefined && entry.response.length > 0) {
    lines.push(`Response: ${formatHex(entry.response)}`);
  }
  return lines;
}

export const NO_BYTES_TEXT = 'No bytes captured for this attempt.';
