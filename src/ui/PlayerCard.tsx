import { useEffect, useMemo, useRef } from 'react';
import { characterSheet } from '../core/analytics/character.ts';
import { type CleanInterval, playstyle } from '../core/analytics/playstyle.ts';
import { cardData, cardFileName, type CardInput } from './cardLogic.ts';
import { CARD_FONTS, CARD_HEIGHT, CARD_WIDTH, paintCard } from './cardPaint.ts';
import { Button } from './theme/Button.tsx';
import { Panel } from './theme/Panel.tsx';

type Props = Omit<CardInput, 'sheet'> & {
  clean: readonly CleanInterval[];
  /** The latest sync date: the character sheet's recent window ends here. */
  asOf: string;
};

/** Pixels per card unit: sharp on dense screens, and a saved file of 1200 by 1680. */
const SCALE = 2;

/** Saves the canvas as a PNG through a link the browser treats as a download. */
function save(canvas: HTMLCanvasElement, name: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
}

/**
 * The player card, an optional panel: the selected playlist's rating and rank, the six
 * attributes and the season record, drawn on a canvas that can be saved as a picture.
 */
export function PlayerCard({ clean, asOf, ...input }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sheet = useMemo(() => characterSheet(playstyle(clean, asOf)), [clean, asOf]);
  const { player, playlistId, points, results, seasonMarkers, snapshot } = input;
  const card = useMemo(
    () => cardData({ player, playlistId, points, results, seasonMarkers, snapshot, sheet }),
    [player, playlistId, points, results, seasonMarkers, snapshot, sheet],
  );

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !card) return;
    let live = true;
    const paint = () => {
      if (!live) return;
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      paintCard(ctx, card);
    };
    paint();
    // The first paint may come before the fonts: paint again once they are in.
    Promise.all(CARD_FONTS.map((font) => document.fonts.load(font))).then(paint, () => {});
    return () => {
      live = false;
    };
  }, [card]);

  if (!card) return null;
  return (
    <Panel className="card-panel" aria-labelledby="card-title">
      <div className="panel-head">
        <h2 id="card-title">Player card</h2>
        <Button
          onClick={() => {
            if (canvas.current) save(canvas.current, cardFileName(playlistId));
          }}
        >
          Save image
        </Button>
      </div>
      <canvas
        ref={canvas}
        className="player-card"
        width={CARD_WIDTH * SCALE}
        height={CARD_HEIGHT * SCALE}
        role="img"
        aria-label={card.description}
      />
    </Panel>
  );
}
