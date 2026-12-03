import { BOARD_HEIGHT, BOARD_WIDTH, GLYPH_SLOTS } from './layout';
import { Planchette } from './Planchette';
import { resultText } from './queue';
import { PALETTE } from './palette';
import type { State } from './state';
import { SERIF } from '../theme';

export { PALETTE };


function fontSize(glyph: string): number {
  return glyph.length > 2 ? 34 : glyph.length === 1 ? 40 : 44;
}

export interface BoardProps {
  state: Pick<State, 'phase' | 'found' | 'glyphQueue'>;
}

export function Board({ state }: BoardProps) {
  const text = resultText(state);
  return (
    <figure style={{ margin: 0 }}>
      <div className="nb-board">
      <svg
        viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
        role="img"
        aria-label="Spirit board with the letters A to Z, the digits 0 to 9, YES, NO and GOODBYE"
        style={{ width: '100%', maxWidth: 960, height: 'auto', display: 'block' }}
      >
        <rect width={BOARD_WIDTH} height={BOARD_HEIGHT} rx={28} fill="none" />
        <rect
          x={14}
          y={14}
          width={BOARD_WIDTH - 28}
          height={BOARD_HEIGHT - 28}
          rx={20}
          fill="none"
          stroke={PALETTE.ink}
          strokeWidth={3}
        />
        <g fill={PALETTE.ink} fontFamily={SERIF} textAnchor="middle" dominantBaseline="central">
          {GLYPH_SLOTS.map((slot) => (
            <text key={slot.glyph} x={slot.x} y={slot.y} fontSize={fontSize(slot.glyph)}>
              {slot.glyph}
            </text>
          ))}
        </g>
        <Planchette phase={state.phase} queue={state.glyphQueue} />
      </svg>
      </div>
      <figcaption
        role="status"
        aria-live="polite"
        style={{ color: PALETTE.parchment, fontFamily: SERIF, minHeight: '1.5em', marginTop: 20 }}
      >
        {text}
      </figcaption>
    </figure>
  );
}
