import { PALETTE } from './palette';

/** Axis-aligned box in board units. */
export interface Box {
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Inner border: inside the outer frame at 14, clear of the planchette at GOODBYE (bottom edge 576). */
export const INNER_BORDER = { x: 20, y: 20, width: 960, height: 560, rx: 14 } as const;

const SUN = { cx: 70, cy: 70, core: 14, rayFrom: 19, rayTo: 27, rays: 8 } as const;
const MOON_PATH = 'M 936 48 A 24 24 0 1 0 936 92 A 22 22 0 0 1 936 48 Z';

/** Bottom corner ornaments, centred here. The top corners carry the sun and the moon. */
export const ORNAMENT_CENTRES: readonly { x: number; y: number }[] = [
  { x: 52, y: 548 },
  { x: 948, y: 548 },
];
const ORNAMENT_RADIUS = 12;

/** Boxes of the sun, moon and ornaments. Glyphs and the planchette never reach these. */
export const DECOR_BOXES: readonly Box[] = [
  { name: 'sun', x0: 70 - SUN.rayTo, y0: 70 - SUN.rayTo, x1: 70 + SUN.rayTo, y1: 70 + SUN.rayTo },
  { name: 'moon', x0: 900, y0: 46, x1: 938, y1: 94 },
  ...ORNAMENT_CENTRES.map(({ x, y }, i) => ({
    name: `ornament-${i}`,
    x0: x - ORNAMENT_RADIUS,
    y0: y - ORNAMENT_RADIUS,
    x1: x + ORNAMENT_RADIUS,
    y1: y + ORNAMENT_RADIUS,
  })),
];

function rayLines(): { x1: number; y1: number; x2: number; y2: number }[] {
  return Array.from({ length: SUN.rays }, (_, i) => {
    const a = (i * 2 * Math.PI) / SUN.rays;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return {
      x1: SUN.cx + c * SUN.rayFrom,
      y1: SUN.cy + s * SUN.rayFrom,
      x2: SUN.cx + c * SUN.rayTo,
      y2: SUN.cy + s * SUN.rayTo,
    };
  });
}

/** Decorative shapes only. Hidden from assistive technology; drawn in the board SVG. */
export function Decorations() {
  const stroke = PALETTE.decor;
  return (
    <g aria-hidden="true" data-decoration="true" fill="none" stroke={stroke} strokeLinecap="round">
      <rect
        data-decor="inner-border"
        x={INNER_BORDER.x}
        y={INNER_BORDER.y}
        width={INNER_BORDER.width}
        height={INNER_BORDER.height}
        rx={INNER_BORDER.rx}
        strokeWidth={1.5}
      />
      <g data-decor="sun" strokeWidth={2.5}>
        <circle cx={SUN.cx} cy={SUN.cy} r={SUN.core} fill={stroke} />
        {rayLines().map((l) => (
          <line key={`${l.x1}:${l.y1}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
        ))}
      </g>
      <path data-decor="moon" d={MOON_PATH} fill={stroke} strokeWidth={1.5} strokeLinejoin="round" />
      {ORNAMENT_CENTRES.map(({ x, y }, i) => (
        <g key={i} data-decor="ornament" transform={`translate(${x} ${y})`} strokeWidth={2}>
          <path d="M 0 -10 L 10 0 L 0 10 L -10 0 Z" />
          <circle r={3} fill={stroke} />
        </g>
      ))}
    </g>
  );
}
