import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { CancelSlot } from './Controls';
import { atFinalGlyph, attemptText, visibleResultText } from './queue';
import type { FoundDevice, LogEntry } from './state';

const config = { baud: 9600, dataBits: 8, parity: 'even', stopBits: 1 } as const;
const found: FoundDevice = { config, address: 17 };

function entry(outcome: LogEntry['outcome'], address?: number): LogEntry {
  return { outcome, config, ...(address === undefined ? {} : { address }), text: '' };
}

describe('visibleResultText', () => {
  it('hides a spelled result until the planchette is done', () => {
    expect(visibleResultText({ phase: 'found', found }, false)).toBe('');
    expect(visibleResultText({ phase: 'failed', found: undefined }, false)).toBe('');
    expect(visibleResultText({ phase: 'found', found }, true)).toContain('The board says');
  });

  it('shows the scanning text at once', () => {
    expect(visibleResultText({ phase: 'scanning', found: undefined }, false)).not.toBe('');
  });
});

describe('atFinalGlyph', () => {
  it('is true only on the last glyph of a non-looping queue', () => {
    expect(atFinalGlyph(['A', 'B'], 0, false)).toBe(false);
    expect(atFinalGlyph(['A', 'B'], 1, false)).toBe(true);
    expect(atFinalGlyph(['A', 'B'], 1, true)).toBe(false);
    expect(atFinalGlyph([], 0, false)).toBe(false);
  });
});

describe('attemptText', () => {
  it('is empty unless scanning', () => {
    expect(attemptText({ phase: 'idle', log: [] })).toBe('');
    expect(attemptText({ phase: 'found', log: [entry('trying', 17)] })).toBe('');
    expect(attemptText({ phase: 'failed', log: [] })).toBe('');
  });

  it('listens at the first setting before any event', () => {
    expect(attemptText({ phase: 'scanning', log: [] })).toBe('Listening at 9600 baud 8N1…');
  });

  it('names the address being asked', () => {
    expect(attemptText({ phase: 'scanning', log: [entry('trying', 17)] })).toBe(
      'Asking address 17 at 9600 baud 8E1…',
    );
  });

  it('reports heard bytes', () => {
    expect(attemptText({ phase: 'scanning', log: [entry('heard')] })).toBe('Hearing something at 9600 baud 8E1…');
  });
});

describe('Board text', () => {
  const state = { phase: 'found' as const, found, glyphQueue: ['9', 'YES'] };

  it('shows The board says at once with reduced motion', () => {
    expect(renderToStaticMarkup(<Board state={state} reducedMotion />)).toContain('The board says');
  });

  it('keeps it hidden on the first frame without reduced motion, but keeps the live region', () => {
    const html = renderToStaticMarkup(<Board state={state} reducedMotion={false} />);
    expect(html).not.toContain('The board says');
    expect(html).toMatch(/<figcaption[^>]*aria-live="polite"/);
  });

  it('shows the current attempt under the board while scanning', () => {
    const html = renderToStaticMarkup(
      <Board
        state={{ phase: 'scanning', found: undefined, glyphQueue: ['YES', 'NO'], log: [entry('trying', 17)] }}
        reducedMotion={false}
      />,
    );
    expect(html).toContain('Asking address 17 at 9600 baud 8E1…');
  });

  it('keeps an empty attempt line when idle, with reserved height', () => {
    const html = renderToStaticMarkup(
      <Board state={{ phase: 'idle', found: undefined, glyphQueue: [] }} reducedMotion />,
    );
    expect(html).toMatch(/class="nb-attempt"[^>]*min-height:1\.5em[^>]*><\/p>/);
  });
});

describe('CancelSlot', () => {
  it('always renders the button in a fixed-height slot', () => {
    const idle = renderToStaticMarkup(<CancelSlot active={false} onCancel={() => undefined} />);
    const active = renderToStaticMarkup(<CancelSlot active onCancel={() => undefined} />);
    for (const html of [idle, active]) {
      expect(html).toContain('Cancel');
      expect(html).toContain('height:44px');
    }
    expect(idle).toContain('visibility:hidden');
    expect(idle).toContain('disabled=""');
    expect(idle).toContain('tabindex="-1"');
    expect(idle).toContain('aria-hidden="true"');
    expect(active).toContain('visibility:visible');
    expect(active).not.toContain('disabled=""');
  });
});
