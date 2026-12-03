import { FOCUS_CSS as css } from './focusStyles';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Board } from './board/Board';
import { Controls } from './board/Controls';
import { SeanceLog } from './board/SeanceLog';
import { ExportPanel } from './export/ExportPanel';
import { exportFiles } from './export/files';
import { RegisterTable } from './registers/RegisterTable';
import type { RegisterRow } from './board/state';

const found = {
  config: { baud: 9600, dataBits: 8 as const, parity: 'even' as const, stopBits: 1 as const },
  address: 17,
};
const row: RegisterRow = { fn: 3, register: 0, raw: 2301, changed: false };

/** Interactive elements that would be skipped by Tab or ignore Enter and Space. */
function nonKeyboardControls(html: string): string[] {
  return [...html.matchAll(/<(div|span|li|td)\b[^>]*\bonclick\b[^>]*>/gi)].map((m) => m[0]);
}

describe('keyboard operation (Requirement 6.2)', () => {
  const noop = (): void => undefined;
  const markup = [
    renderToStaticMarkup(
      <Controls
        state={{ mode: 'crypt', deviceId: 'possessed-inverter', phase: 'idle' }}
        webSerial
        onMode={noop}
        onDevice={noop}
        onSummon={noop}
      />,
    ),
    renderToStaticMarkup(<SeanceLog log={[]} />),
    renderToStaticMarkup(<RegisterTable rows={[row]} onEdit={noop} />),
    renderToStaticMarkup(
      <ExportPanel input={{ deviceId: 'possessed-inverter', found, registers: [row] }} />,
    ),
  ].join('');

  it('uses native controls only, with no click handlers on generic elements', () => {
    expect(nonKeyboardControls(markup)).toEqual([]);
    expect(markup).toContain('type="radio"');
    expect(markup).toContain('<select');
    expect(markup).toContain('Summon');
    expect(markup).toContain('aria-pressed');
    expect(markup).toContain('Save</button>');
  });

  it('never removes elements from the tab order', () => {
    expect(markup).not.toMatch(/tabindex="-1"/i);
  });

  it('offers JSON, CSV and YAML export as enabled buttons once a device is found', () => {
    const html = renderToStaticMarkup(
      <ExportPanel input={{ deviceId: 'possessed-inverter', found, registers: [row] }} />,
    );
    for (const label of ['Export JSON', 'Export CSV', 'Export ESPHome YAML']) {
      expect(html).toContain(`>${label}</button>`);
    }
    expect(html).not.toContain('disabled');
    expect(renderToStaticMarkup(<ExportPanel />)).toContain('disabled');
  });

  it('builds three downloads', () => {
    const files = exportFiles({ deviceId: 'possessed-inverter', found, registers: [row] });
    expect(files.map((f) => f.filename)).toEqual([
      'necrobaud-registers.json',
      'necrobaud-registers.csv',
      'necrobaud-esphome.yaml',
    ]);
  });
});

describe('focus styles (Requirement 6.2)', () => {
  it('draws a candle-coloured outline on :focus-visible on the dark background', () => {
    expect(css).toMatch(/:focus-visible\s*{[^}]*outline:\s*3px solid #f0a43a/);
    expect(css).toContain('background: #0e0b14');
    expect(css).not.toMatch(/outline:\s*(none|0)\b/);
  });
});

describe('planchette results as text (Requirement 6.1)', () => {
  it('announces the discovery in a live text region', () => {
    const html = renderToStaticMarkup(
      <Board state={{ phase: 'found', found, glyphQueue: ['9', '6', 'YES'] }} />,
    );
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('9600');
    expect(html).toContain('17');
  });

  it('announces a failure as text', () => {
    const html = renderToStaticMarkup(
      <Board state={{ phase: 'failed', found: undefined, glyphQueue: ['GOODBYE'] }} />,
    );
    expect(html).toMatch(/<figcaption[^>]*>[^<]+</);
  });
});
