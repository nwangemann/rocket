import { useEffect, useId, useRef } from 'react';
import { resultSourceText, type DayDetails, type Opener } from './dayLogic.ts';
import { dayText } from './crosshair.ts';
import { RankBadge } from './RankBadge.tsx';
import { signed, toneOf, rankText } from './tilesLogic.ts';
import { Button } from './theme/Button.tsx';

type Props = {
  details: DayDetails;
  playlistName: string;
  /** Where focus goes when the drawer closes: the chart or the heatmap cell that opened it. */
  returnTo: Opener | null;
  onClose: () => void;
  onSelect: (date: string) => void;
};

/**
 * A side panel for one day, opened from a chart click or a heatmap cell. It is a modal dialog:
 * the page behind it is inert, Escape or a click on the backdrop closes it, and focus goes back to
 * whatever opened it. Previous and next move between the points of the series.
 */
export function DayDrawer({ details, playlistName, returnTo, onClose, onSelect }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const back = useRef(returnTo);
  useEffect(() => {
    back.current = returnTo;
  });
  const { point } = details;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    closeButton.current?.focus();
    return () => {
      element.close();
      // Strict mode runs this once with the dialog still on the page: only a real removal moves focus.
      if (!element.isConnected) back.current?.focus();
    };
  }, []);

  // A disabled previous or next button drops focus: put it on the close button instead.
  useEffect(() => {
    if (dialog.current && !dialog.current.contains(document.activeElement))
      closeButton.current?.focus();
  });

  const tone = details.change === null ? 'neutral' : toneOf(details.change);
  const arrow = tone === 'up' ? '▲ ' : tone === 'down' ? '▼ ' : '';

  return (
    <dialog
      ref={dialog}
      className="day-drawer"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' && details.previous) onSelect(details.previous.date);
        if (event.key === 'ArrowRight' && details.next) onSelect(details.next.date);
      }}
    >
      <div className="drawer-frame">
        <header className="drawer-header">
          <div>
            <p className="drawer-kicker">{playlistName}</p>
            <h2 id={titleId} className="drawer-title">
              {dayText(point.date)}
            </h2>
          </div>
          <button ref={closeButton} type="button" className="drawer-close" onClick={onClose}>
            <span aria-hidden="true">{'×'}</span>
            <span className="sr-only">Close</span>
          </button>
        </header>

        <div className="drawer-rank">
          {point.tierId === null ? null : (
            <RankBadge tierId={point.tierId} divisionId={point.divisionId} size="md" decorative />
          )}
          <div>
            <div className="drawer-rating">{point.rating}</div>
            <div className="drawer-rank-text">{rankText(point.tierId, point.divisionId)}</div>
          </div>
        </div>

        <dl className="drawer-facts">
          <div>
            <dt>Change</dt>
            <dd className={`tone-${tone}`}>
              {details.change === null ? (
                'First point of the series'
              ) : (
                <>
                  {arrow}
                  {signed(details.change)}
                  <span className="drawer-dim">
                    {' '}
                    since the previous point
                    {details.gapDays !== null && details.gapDays > 1
                      ? `, ${details.gapDays} days earlier`
                      : ''}
                  </span>
                </>
              )}
            </dd>
          </div>
          {details.events.length > 0 ? (
            <div>
              <dt>Events</dt>
              <dd className="drawer-events">{details.events.join(' · ')}</dd>
            </div>
          ) : null}
          <div>
            <dt>Matches</dt>
            <dd>
              {details.matchesSince === null ? (
                <span className="drawer-dim">Not known for this day</span>
              ) : (
                <>
                  {details.matchesSince}
                  <span className="drawer-dim"> since the previous sync</span>
                  {details.result && details.result.source !== 'none' ? (
                    <span className="drawer-result">
                      <span className="drawer-result-score">
                        {details.result.wins}–{details.result.losses}
                      </span>
                      <span className="sr-only"> won and lost, </span>
                      <span className="drawer-dim drawer-small">
                        {' '}
                        {resultSourceText(details.result)}
                      </span>
                    </span>
                  ) : null}
                </>
              )}
            </dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd className="drawer-dim">
              {point.source === 'sync' ? 'Your sync that day' : 'Tracker daily history'}
            </dd>
          </div>
        </dl>

        {details.step === null ? null : (
          <p className="drawer-dim drawer-note">
            Estimates take about {details.step} points a match.
          </p>
        )}

        <section aria-labelledby={`${titleId}-life`}>
          <h3 id={`${titleId}-life`} className="drawer-subtitle">
            Lifetime changes
          </h3>
          {details.lifetime?.some((stat) => stat.rate !== null) ? (
            <p className="drawer-dim drawer-note">Rates are per counted match.</p>
          ) : null}
          {details.lifetime ? (
            <ul className="drawer-stats">
              {details.lifetime.map((stat) => (
                <li key={stat.id}>
                  <span className="drawer-stat-label">{stat.label}</span>
                  <span className="drawer-stat-value">{signed(stat.change)}</span>
                  {stat.rate === null ? null : (
                    <span className="drawer-stat-rate">{stat.rate.toFixed(1)} / match</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="drawer-dim">Needs a sync on this day and on an earlier one.</p>
          )}
        </section>

        <footer className="drawer-nav">
          <Button
            disabled={!details.previous}
            onClick={() => details.previous && onSelect(details.previous.date)}
          >
            Previous day
          </Button>
          <Button
            disabled={!details.next}
            onClick={() => details.next && onSelect(details.next.date)}
          >
            Next day
          </Button>
        </footer>
      </div>
    </dialog>
  );
}
