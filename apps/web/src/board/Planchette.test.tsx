import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Planchette, PLANCHETTE_PATH, WINDOW_RADIUS } from './Planchette';

describe('Planchette shape', () => {
  it('is one evenodd heart path with a round window subpath at the glyph centre', () => {
    const html = renderToStaticMarkup(
      <svg>
        <Planchette phase="found" queue={['A']} />
      </svg>,
    );
    expect(html).toContain('fill-rule="evenodd"');
    expect(PLANCHETTE_PATH.match(/M/g)).toHaveLength(2);
    expect(PLANCHETTE_PATH).toContain(`M${WINDOW_RADIUS} 0 A${WINDOW_RADIUS}`);
    expect(html).toContain(`r="${WINDOW_RADIUS}"`);
    expect(html).toContain('aria-hidden="true"');
  });
});
