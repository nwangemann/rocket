import { useId } from 'react';
import { badgeLabel, badgeShape } from './rankBadge.ts';

export type BadgeSize = 'sm' | 'md' | 'lg';

const WIDTHS: Record<BadgeSize, number> = { sm: 26, md: 52, lg: 112 };

type Props = {
  tierId: number;
  divisionId: number | null;
  size?: BadgeSize;
  /** Hide it from screen readers when the same rank is written next to it. */
  decorative?: boolean;
};

const HEX = 'M24 2 45 13.5v21L24 49 3 34.5v-21Z';
const INNER = 'M24 6.5 41 16v18L24 44 7 34V16Z';
// A five-point star centred on (24, 25).
const STAR = 'm24 13 3.4 7.6 8.2.8-6.2 5.5 1.8 8.1L24 30.6l-7.2 4.4 1.8-8.1-6.2-5.5 8.2-.8Z';

/**
 * A rank badge, drawn for this project: a hexagon shield in the tier family's colour, one to
 * three chevrons for I to III (a star for Supersonic Legend) and four pips for the division.
 */
export function RankBadge({ tierId, divisionId, size = 'md', decorative }: Props) {
  const id = useId();
  const shape = badgeShape(tierId, divisionId);
  const colour = `var(--tier-${shape.family})`;
  const width = WIDTHS[size];
  const label = badgeLabel(tierId, divisionId);
  return (
    <svg
      className={`rank-badge rank-badge-${size}`}
      viewBox="0 0 48 60"
      width={width}
      height={(width * 60) / 48}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
    >
      {decorative ? null : <title>{label}</title>}
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" style={{ stopColor: `color-mix(in srgb, ${colour} 70%, white)` }} />
          <stop offset="1" style={{ stopColor: `color-mix(in srgb, ${colour} 72%, black)` }} />
        </linearGradient>
      </defs>
      <path d={HEX} fill={`url(#${id}-fill)`} />
      <path d={HEX} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
      <path d={INNER} fill="none" stroke="#070b16" strokeOpacity="0.3" strokeWidth="1" />
      {shape.star ? <path d={STAR} fill="#070b16" /> : null}
      {tierId <= 0 || tierId > 22 || shape.family === 'unranked' ? (
        <path d="M17 25h14" stroke="#070b16" strokeWidth="3" strokeLinecap="square" />
      ) : null}
      {Array.from({ length: shape.chevrons }, (_, i) => {
        const y = 25 + (i - (shape.chevrons - 1) / 2) * 7.5;
        return (
          <path
            key={i}
            d={`M15 ${y + 3.5}l9-7 9 7`}
            fill="none"
            stroke="#070b16"
            strokeWidth="3.2"
            strokeLinejoin="miter"
          />
        );
      })}
      {shape.pips
        ? [0, 1, 2, 3].map((i) => (
            <circle
              key={i}
              cx={24 + (i - 1.5) * 9}
              cy={55}
              r={3.2}
              fill={i < shape.pipsLit ? colour : 'none'}
              stroke={i < shape.pipsLit ? colour : 'var(--text-dim)'}
              strokeOpacity={i < shape.pipsLit ? 1 : 0.55}
              strokeWidth="1.2"
            />
          ))
        : null}
    </svg>
  );
}
