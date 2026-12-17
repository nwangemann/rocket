import { useEffect, useId, useRef } from 'react';
import type { SessionReport as Report } from '../core/analytics/sessionReport.ts';
import { reportView } from './reportLogic.ts';
import { Button } from './theme/Button.tsx';
import { Panel } from './theme/Panel.tsx';

type Props = {
  /** Null for a sync that has no report (the first one, or one where nothing came back). */
  report: Report | null;
  /** Put focus on the card when it appears (it was opened from a button). */
  takeFocus: boolean;
  onClose: () => void;
};

/**
 * What changed since the sync before: a card above the ticker. The close button or Escape (with
 * focus in the card, or nowhere in particular) closes it.
 */
export function SessionReport({ report, takeFocus, onClose }: Props) {
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (takeFocus) title.current?.focus();
  }, [takeFocus]);

  // Escape closes it while focus is in the card or on nothing; a dialog takes Escape first.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('dialog[open]')) return;
      const active = document.activeElement;
      if (
        active &&
        active !== document.body &&
        !title.current?.closest('.report-card')?.contains(active)
      )
        return;
      event.preventDefault();
      close.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const view = report ? reportView(report) : null;
  return (
    <Panel className="report-card" aria-labelledby={titleId}>
      <div className="report-head">
        <h2 id={titleId} ref={title} tabIndex={-1}>
          Since the sync before
        </h2>
        <Button onClick={onClose} aria-label="Close the session report">
          Close
        </Button>
      </div>
      {view ? (
        <>
          <p className="report-when">{view.when}</p>
          {view.empty ? <p className="report-empty">{view.empty}</p> : null}
          {view.playlists.length > 0 ? (
            <ul className="report-playlists">
              {view.playlists.map((p) => (
                <li key={p.id}>
                  <span className="report-name">{p.name}</span>
                  {p.change ? (
                    <span className={`report-change tone-${p.tone}`}>{p.change}</span>
                  ) : null}
                  {p.matches ? <span>{p.matches}</span> : null}
                  {p.result ? (
                    <span>
                      {p.result}
                      {p.source ? <small className="report-source"> {p.source}</small> : null}
                    </span>
                  ) : null}
                  {p.streak ? (
                    <span className={`report-streak tone-${p.streak.tone}`}>
                      <span aria-hidden="true">{p.streak.text}</span>
                      <span className="sr-only">{p.streak.spoken}</span>
                    </span>
                  ) : null}
                  {p.rank ? <span className="report-rank">{p.rank}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          {view.lifetime.length > 0 ? (
            <ul className="report-lifetime">
              {view.lifetime.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <p className="report-empty">
          No report for this sync: it is the first one, or nothing came back.
        </p>
      )}
    </Panel>
  );
}
