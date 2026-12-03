import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SeanceLog } from './SeanceLog';
import { formatHex, hexLines } from './logHex';
import type { LogEntry } from './state';

const newest: LogEntry = {
  outcome: 'confirmed',
  address: 17,
  text: 'Answered at 9600 baud 8E1, address 17',
  request: [0x11, 0x03, 0x00, 0x00, 0x00, 0x01, 0x85, 0x9b],
  response: [0x11, 0x03, 0x02, 0x00, 0x0a, 0xff],
};
const oldest: LogEntry = { outcome: 'trying', text: 'Trying 9600 baud 8E1, address 1' };

describe('formatHex', () => {
  it('pads and upper-cases bytes', () => {
    expect(formatHex([0, 10, 255])).toBe('00 0A FF');
    expect(formatHex([])).toBe('');
  });
});

describe('hexLines', () => {
  it('returns request and response lines, none when absent', () => {
    expect(hexLines(newest)).toEqual([
      'Request: 11 03 00 00 00 01 85 9B',
      'Response: 11 03 02 00 0A FF',
    ]);
    expect(hexLines(oldest)).toEqual([]);
  });
});

describe('SeanceLog', () => {
  it('lists entries in the given order (newest first) as text', () => {
    const html = renderToStaticMarkup(<SeanceLog log={[newest, oldest]} />);
    expect(html.indexOf(newest.text)).toBeGreaterThan(-1);
    expect(html.indexOf(newest.text)).toBeLessThan(html.indexOf(oldest.text));
  });

  it('hides hex by default and shows it when toggled on', () => {
    const off = renderToStaticMarkup(<SeanceLog log={[newest]} />);
    expect(off).not.toContain('Request:');
    expect(off).toContain('aria-pressed="false"');
    const on = renderToStaticMarkup(<SeanceLog log={[newest]} initialHex />);
    expect(on).toContain('Request: 11 03 00 00 00 01 85 9B');
    expect(on).toContain('aria-pressed="true"');
  });

  it('shows Confirming and No answer lines as text, with hex still toggling', () => {
    const confirming: LogEntry = { outcome: 'trying', text: 'Confirming 9600 baud 8E1, address 17' };
    const noAnswer: LogEntry = { outcome: 'failed', text: 'No answer at 9600 baud 8N1' };
    const html = renderToStaticMarkup(<SeanceLog log={[confirming, noAnswer]} initialHex />);
    expect(html).toContain('Confirming 9600 baud 8E1, address 17');
    expect(html).toContain('No answer at 9600 baud 8N1');
    expect(html).toContain('aria-pressed="true"');
  });

  it('says so when the log is empty or bytes are missing', () => {
    expect(renderToStaticMarkup(<SeanceLog log={[]} />)).toContain('No attempts yet.');
    expect(renderToStaticMarkup(<SeanceLog log={[oldest]} initialHex />)).toContain(
      'No bytes captured',
    );
  });
});
