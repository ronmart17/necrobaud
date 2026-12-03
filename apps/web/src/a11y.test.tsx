import { FOCUS_CSS as css } from './focusStyles';
import { CHANGED_BG } from './theme';
import { DISPLAY, FOOTER_TEXT, NARROW_QUERY, SERIF, TAGLINE, TAGLINE_COLOR, THEME_CSS, TOUCH_TARGET } from './theme';
import { Logo } from './Logo';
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
      <Board state={{ phase: 'found', found, glyphQueue: ['9', '6', 'YES'] }} reducedMotion />,
    );
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('9600');
    expect(html).toContain('17');
  });

  it('announces a failure as text', () => {
    const html = renderToStaticMarkup(
      <Board state={{ phase: 'failed', found: undefined, glyphQueue: ['GOODBYE'] }} reducedMotion />,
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
describe('cards and register table (task 10.4)', () => {
  const noop = (): void => undefined;
  const sections = [
    renderToStaticMarkup(<RegisterTable rows={[row]} onEdit={noop} />),
    renderToStaticMarkup(<ExportPanel />),
    renderToStaticMarkup(<SeanceLog log={[]} />),
  ];

  it('puts the Registers, Resurrection and transcript sections in cards with an h2', () => {
    for (const html of sections) {
      expect(html).toMatch(/<section class="nb-card" aria-labelledby="[\w-]+"><h2 id="[\w-]+">/);
    }
  });

  it('styles cards dark, bordered, rounded and shadowed, with parchment headings', () => {
    expect(THEME_CSS).toMatch(/\.nb-card\s*{[^}]*background: rgba\(20, 15, 28/);
    expect(THEME_CSS).toMatch(/\.nb-card\s*{[^}]*border: 1px solid/);
    expect(THEME_CSS).toMatch(/\.nb-card\s*{[^}]*border-radius: 12px/);
    expect(THEME_CSS).toMatch(/\.nb-card\s*{[^}]*box-shadow/);
    expect(THEME_CSS).toMatch(/\.nb-card > h2\s*{[^}]*color: #d9c7a1/);
  });

  it('zebra-stripes rows, sticks the header and scrolls inside its own container', () => {
    expect(THEME_CSS).toContain('.nb-table tbody tr:nth-child(odd)');
    expect(THEME_CSS).toContain('.nb-table tbody tr:nth-child(even)');
    expect(THEME_CSS).toMatch(/\.nb-table th\s*{[^}]*position: sticky/);
    expect(THEME_CSS).toMatch(/\.nb-table-scroll\s*{[^}]*overflow: auto/);
    expect(THEME_CSS).toMatch(/\.nb-table\s*{[^}]*min-width: 640px/);
    expect(THEME_CSS).toMatch(/\.nb-table \.nb-value\s*{[^}]*font-family/);
  });

  it('highlights changed rows statically, and fades only when motion is allowed', () => {
    expect(THEME_CSS).toContain(`.nb-table tbody tr[data-changed='true'] { background: ${CHANGED_BG}; }`);
    const [before = '', after = ''] = THEME_CSS.split('@media (prefers-reduced-motion: no-preference)');
    expect(before).not.toContain('nb-changed-fade');
    expect(after).toMatch(/tr\[data-changed='true'\]\s*{\s*animation: nb-changed-fade/);
    expect(THEME_CSS).toMatch(/@keyframes nb-changed-fade/);
  });
});

describe('look and feel (task 10.3)', () => {
  it('uses self-hosted display and body fonts with fallbacks', () => {
    expect(SERIF).toMatch(/^"EB Garamond", /);
    expect(DISPLAY).toMatch(/^Cinzel, /);
    expect(SERIF).toContain('serif');
    expect(THEME_CSS).toContain('font-feature-settings: "lnum" 1');
    expect(THEME_CSS).not.toMatch(/https?:/);
  });
  it('has touch-sized controls at narrow widths', () => {
    expect(NARROW_QUERY).toContain('max-width: 600px');
    const block = THEME_CSS.split(`@media ${NARROW_QUERY} {`)[1] ?? '';
    expect(block).toContain(`min-height: ${TOUCH_TARGET}px`);
    expect(TOUCH_TARGET).toBeGreaterThanOrEqual(44);
  });
  it('drifts fog and flickers only when motion is allowed', () => {
    const [before = '', after = ''] = THEME_CSS.split('@media (prefers-reduced-motion: no-preference)');
    expect(before).not.toContain('animation:');
    expect(after).toContain('nb-flicker');
    expect(after).toContain('nb-fog-a');
    expect(THEME_CSS).toMatch(/body::before, body::after\s*{[^}]*pointer-events: none/);
    expect(THEME_CSS.toLowerCase()).not.toContain('ouija');
  });
  it('renders the wordmark, tagline and footer text', () => {
    const logo = renderToStaticMarkup(<Logo />);
    expect(logo).toContain('Necrobaud');
    expect(logo).toContain(TAGLINE);
    expect(FOOTER_TEXT).toBe('Built with Kiro for Kiroween 2026');
  });
  it('puts the tagline as a plain HTML paragraph after the wordmark, outside any SVG', () => {
    const logo = renderToStaticMarkup(<Logo />);
    const wordmark = logo.indexOf('>Necrobaud<');
    const tagline = logo.indexOf(`<p class="nb-tagline">${TAGLINE}</p>`);
    expect(wordmark).toBeGreaterThan(-1);
    expect(tagline).toBeGreaterThan(wordmark);
    expect(logo.slice(logo.lastIndexOf('</svg>'))).toContain(TAGLINE);
    expect(logo.slice(0, logo.lastIndexOf('</svg>'))).not.toContain(TAGLINE);
  });
  it('styles the tagline as visible, centred, readable text', () => {
    const rule = /\.nb-tagline\s*{([^}]*)}/.exec(THEME_CSS)?.[1] ?? '';
    expect(rule).not.toBe('');
    expect(rule).not.toMatch(/display:\s*none|visibility:\s*hidden|opacity:\s*0\b|overflow:\s*hidden|clip|height:\s*0|text-indent|position:\s*absolute/);
    expect(rule).toContain('text-align: center');
    expect(rule).toContain('font-style: italic');
    expect(rule).toContain(`color: ${TAGLINE_COLOR}`);
    expect(rule).not.toContain('nowrap');
    const size = /font-size:\s*([\d.]+)rem/.exec(rule)?.[1];
    expect(Number(size) * 16).toBeGreaterThanOrEqual(14);
    expect(/\.nb-tagline[^{]*{[^}]*z-index/.test(THEME_CSS)).toBe(false);
  });
});
