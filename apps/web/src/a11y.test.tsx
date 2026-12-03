import { FOCUS_CSS as css } from './focusStyles';
import { SERIF, THEME_CSS } from './theme';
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

describe('theme (task 9.4)', () => {
  it('applies lining numerals globally with a stack that has them', () => {
    expect(THEME_CSS).toMatch(/html\s*{\s*font-variant-numeric:\s*lining-nums/);
    expect(THEME_CSS).toMatch(/body\s*{[^}]*font-variant-numeric:\s*lining-nums/);
    expect(SERIF).not.toContain('Georgia');
  });

  it('centres a max-width layout, with vignette, glow and CSS-only parchment', () => {
    expect(THEME_CSS).toMatch(/\.nb-page\s*{[^}]*max-width:\s*\d+px;[^}]*margin:\s*0 auto/);
    expect(THEME_CSS).toContain('rgba(0, 0, 0, 0.65)');
    expect(THEME_CSS).toMatch(/\.nb-board\s*{[^}]*box-shadow:[^;]*rgba\(240, 164, 58/);
    expect(THEME_CSS).toMatch(/\.nb-board\s*{[^}]*radial-gradient/);
    expect(THEME_CSS).not.toMatch(/url\(/);
    expect(THEME_CSS.toLowerCase()).not.toContain('ouija');
  });

  it('styles every control kind in hover, disabled and pressed states without touching the outline', () => {
    for (const needle of [
      'button {',
      'button:hover:not(:disabled)',
      'button:disabled',
      "button[aria-pressed='true']",
      'button.nb-primary',
      "input[type='text'], select {",
      'select:disabled',
    ]) {
      expect(THEME_CSS).toContain(needle);
    }
    expect(THEME_CSS).not.toMatch(/outline/);
    expect(css).toMatch(/outline:\s*3px solid #f0a43a/);
  });

  it('only animates when motion is allowed', () => {
    const noPref = THEME_CSS.split('@media (prefers-reduced-motion: no-preference)')[1] ?? '';
    expect(noPref).toContain('transition');
    expect(THEME_CSS).toMatch(/prefers-reduced-motion: reduce\)\s*{[^}]*transition: none !important/);
    const outside = THEME_CSS.split('@media (prefers-reduced-motion: no-preference)')[0] ?? '';
    expect(outside).not.toContain('transition:');
  });
});