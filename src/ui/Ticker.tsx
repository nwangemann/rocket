import { useState, type CSSProperties } from 'react';
import { repeatsFor, type TickerItem } from './tickerLogic.ts';

type Props = {
  items: readonly TickerItem[];
  selected: number;
  onSelect: (id: number) => void;
};

/** Seconds each item takes to cross the strip: slow enough to read. */
const SECONDS_PER_ITEM = 3.5;

/**
 * Every playlist with data as `3V3 1,021 ▲ 12`, scrolling like a market ticker. Each item
 * selects its playlist. It stops on hover, while anything in it has focus, and with the pause
 * button; under reduced motion it does not move and scrolls by hand instead. The second half of
 * the track only closes the loop, so it is hidden from assistive technology and the Tab key.
 */
export function Ticker({ items, selected, onSelect }: Props) {
  const [paused, setPaused] = useState(false);
  // An empty strip keeps its height, so the page does not shift when the data arrives.
  if (items.length === 0) return <div className="ticker" aria-hidden="true" />;
  const reps = repeatsFor(items.length);
  const half = Array.from({ length: reps }, (_, rep) => items.map((item) => ({ item, rep })));
  const style = {
    '--ticker-seconds': `${reps * items.length * SECONDS_PER_ITEM}s`,
  } as CSSProperties;

  return (
    <section className="ticker" aria-label="Playlists at a glance" data-paused={paused}>
      <button
        type="button"
        className="ticker-pause"
        aria-pressed={paused}
        onClick={() => setPaused((p) => !p)}
      >
        <span aria-hidden="true">{paused ? '▶' : '❚❚'}</span>
        <span className="sr-only">Pause the ticker</span>
      </button>
      <div className="ticker-window">
        <ul className="ticker-track" style={style}>
          {[0, 1].flatMap((copy) =>
            half.flat().map(({ item, rep }) => {
              const hidden = copy === 1 || rep > 0;
              return (
                <li key={`${copy}-${rep}-${item.id}`} aria-hidden={hidden || undefined}>
                  <button
                    type="button"
                    className={`ticker-item tone-${item.tone}`}
                    aria-current={item.id === selected && !hidden ? 'true' : undefined}
                    tabIndex={hidden ? -1 : undefined}
                    onClick={() => onSelect(item.id)}
                  >
                    <span className="ticker-label">{item.label}</span>
                    <span className="ticker-rating">{item.ratingText}</span>
                    {item.changeText ? (
                      <>
                        <span className="ticker-change" aria-hidden="true">
                          {item.changeText}
                        </span>
                        <span className="sr-only">{item.changeWord}</span>
                      </>
                    ) : null}
                    {item.streak ? (
                      <>
                        <span className={`streak tone-${item.streak.tone}`} aria-hidden="true">
                          {item.streak.text}
                        </span>
                        <span className="sr-only">{item.streak.spoken}</span>
                      </>
                    ) : null}
                  </button>
                </li>
              );
            }),
          )}
        </ul>
      </div>
    </section>
  );
}
