// Draws the player card on a canvas, so the picture on the page and the saved file are the same.
// Canvas cannot read CSS custom properties, so the colours repeat the tokens as `chartTheme` does.

import type { CardData } from './cardLogic.ts';
import { TIER_COLORS } from './chartTheme.ts';
import { badgeShape } from './rankBadge.ts';

/** The card's size in its own units: a trading card's 5 by 7. */
export const CARD_WIDTH = 600;
export const CARD_HEIGHT = 840;

const BG_0 = '#070b16';
const BG_1 = '#0e1526';
const BG_2 = '#17223b';
const LINE = '#26365c';
const TEXT = '#eaf1ff';
const TEXT_DIM = '#8fa3c8';
const BOOST = '#ffd23f';
const DISPLAY = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const BODY = "'Inter', system-ui, sans-serif";

/** The fonts the card uses, to wait for before the first paint. */
export const CARD_FONTS = [`italic 700 40px ${DISPLAY}`, `500 16px ${BODY}`];

const HEX = 'M24 2 45 13.5v21L24 49 3 34.5v-21Z';
const INNER = 'M24 6.5 41 16v18L24 44 7 34V16Z';
const STAR = 'm24 13 3.4 7.6 8.2.8-6.2 5.5 1.8 8.1L24 30.6l-7.2 4.4 1.8-8.1-6.2-5.5 8.2-.8Z';
const CUT = 28;

/** A hex colour mixed towards white (amount above 0) or black (below), by that share. */
export function shade(hex: string, amount: number): string {
  const target = amount > 0 ? 255 : 0;
  const share = Math.abs(amount);
  const channel = (at: number) => {
    const value = Number.parseInt(hex.slice(at, at + 2), 16);
    return Math.round(value + (target - value) * share)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/** The card's outline: a rectangle with its top-left and bottom-right corners cut. */
function outline(ctx: CanvasRenderingContext2D, inset: number) {
  const right = CARD_WIDTH - inset;
  const bottom = CARD_HEIGHT - inset;
  ctx.beginPath();
  ctx.moveTo(inset + CUT, inset);
  ctx.lineTo(right, inset);
  ctx.lineTo(right, bottom - CUT);
  ctx.lineTo(right - CUT, bottom);
  ctx.lineTo(inset, bottom);
  ctx.lineTo(inset, inset + CUT);
  ctx.closePath();
}

function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  font: string,
  colour: string,
  align: CanvasTextAlign = 'left',
  maxWidth?: number,
) {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.fillText(value, x, y, maxWidth);
}

/** The rank badge of `RankBadge`, in a 48 by 60 box scaled and moved to `x`, `y`. */
function badge(ctx: CanvasRenderingContext2D, card: CardData, x: number, y: number, scale: number) {
  const shape = badgeShape(card.tierId, card.divisionId);
  const colour = TIER_COLORS[shape.family];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const fill = ctx.createLinearGradient(8, 0, 30, 50);
  fill.addColorStop(0, shade(colour, 0.3));
  fill.addColorStop(1, shade(colour, -0.28));
  const hex = new Path2D(HEX);
  ctx.fillStyle = fill;
  // A canvas fill, not Array.fill: the rule mistakes it.
  // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type
  ctx.fill(hex);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.stroke(hex);
  ctx.strokeStyle = 'rgba(7, 11, 22, 0.3)';
  ctx.stroke(new Path2D(INNER));
  ctx.strokeStyle = BG_0;
  ctx.fillStyle = BG_0;
  if (shape.star) {
    const star = new Path2D(STAR);
    // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type
    ctx.fill(star);
  }
  if (shape.family === 'unranked') {
    ctx.lineWidth = 3;
    ctx.stroke(new Path2D('M17 25h14'));
  }
  ctx.lineWidth = 3.2;
  for (let i = 0; i < shape.chevrons; i += 1) {
    const at = 25 + (i - (shape.chevrons - 1) / 2) * 7.5;
    ctx.stroke(new Path2D(`M15 ${at + 3.5}l9-7 9 7`));
  }
  if (shape.pips)
    for (let i = 0; i < 4; i += 1) {
      const lit = i < shape.pipsLit;
      ctx.beginPath();
      ctx.arc(24 + (i - 1.5) * 9, 55, 3.2, 0, 2 * Math.PI);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = lit ? colour : 'rgba(143, 163, 200, 0.55)';
      ctx.stroke();
      if (lit) {
        ctx.fillStyle = colour;
        ctx.fill();
      }
    }
  ctx.restore();
}

/** Paints the whole card into a context already scaled so the card is `CARD_WIDTH` wide. */
export function paintCard(ctx: CanvasRenderingContext2D, card: CardData): void {
  const colour = TIER_COLORS[badgeShape(card.tierId, card.divisionId).family];
  ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.textBaseline = 'alphabetic';

  // The card, a glow of the tier's colour from the top, and its frame.
  outline(ctx, 4);
  ctx.fillStyle = BG_1;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const glow = ctx.createRadialGradient(170, 250, 10, 170, 250, 420);
  glow.addColorStop(0, `${colour}55`);
  glow.addColorStop(1, `${colour}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.restore();
  outline(ctx, 4);
  ctx.lineWidth = 3;
  ctx.strokeStyle = colour;
  ctx.stroke();
  outline(ctx, 14);
  ctx.lineWidth = 1;
  ctx.strokeStyle = LINE;
  ctx.stroke();

  // Name and playlist.
  const left = 48;
  const right = CARD_WIDTH - 48;
  const wide = right - left;
  text(ctx, card.player.toUpperCase(), left, 92, `italic 700 52px ${DISPLAY}`, TEXT, 'left', wide);
  text(ctx, card.playlist, left, 124, `500 20px ${BODY}`, TEXT_DIM, 'left', wide);

  // Badge, rating, rank and class.
  badge(ctx, card, left, 168, 3.6);
  const mid = 260;
  text(ctx, card.rating, mid, 290, `italic 700 132px ${DISPLAY}`, TEXT, 'left', right - mid);
  text(ctx, card.rank, mid, 328, `500 20px ${BODY}`, TEXT_DIM, 'left', right - mid);
  if (card.className)
    text(
      ctx,
      card.className.toUpperCase(),
      mid,
      366,
      `italic 700 30px ${DISPLAY}`,
      BOOST,
      'left',
      right - mid,
    );

  // Six attributes, three across.
  const top = 430;
  const gap = 12;
  const cell = (wide - 2 * gap) / 3;
  const tall = 104;
  card.attributes.forEach((attribute, i) => {
    const x = left + (i % 3) * (cell + gap);
    const y = top + Math.floor(i / 3) * (tall + gap);
    ctx.fillStyle = BG_0;
    ctx.fillRect(x, y, cell, tall);
    ctx.lineWidth = 1;
    ctx.strokeStyle = LINE;
    ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, tall - 1);
    const centre = x + cell / 2;
    text(ctx, attribute.score, centre, y + 60, `italic 700 56px ${DISPLAY}`, TEXT, 'center');
    text(
      ctx,
      attribute.name.toUpperCase(),
      centre,
      y + 88,
      `italic 600 20px ${DISPLAY}`,
      TEXT_DIM,
      'center',
      cell - 12,
    );
  });

  // The season strip.
  const strip = 680;
  ctx.fillStyle = BG_2;
  ctx.fillRect(left, strip, wide, 78);
  if (card.season) {
    text(
      ctx,
      card.season.toUpperCase(),
      left + 16,
      strip + 30,
      `italic 700 22px ${DISPLAY}`,
      BOOST,
    );
    text(
      ctx,
      card.record.length > 0 ? card.record.join('  ·  ') : 'No matches yet',
      left + 16,
      strip + 58,
      `500 18px ${BODY}`,
      TEXT,
      'left',
      wide - 32,
    );
  } else text(ctx, 'No season yet', left + 16, strip + 46, `500 18px ${BODY}`, TEXT_DIM);

  text(ctx, card.asOf, left, 800, `500 15px ${BODY}`, TEXT_DIM);
  text(ctx, 'ROCKET', right - CUT, 800, `italic 700 18px ${DISPLAY}`, TEXT_DIM, 'right');
}
