import { useState } from 'react';
import { applyAmbient, readAmbient } from './ambient.ts';
import { EXTRAS, EXTRA_LABELS, setExtra } from './extras.ts';
import { useExtras } from './useExtras.ts';

export function Footer() {
  const [ambient, setAmbient] = useState(readAmbient);
  const extras = useExtras();
  const toggle = () => {
    applyAmbient(!ambient);
    setAmbient(!ambient);
  };
  return (
    <footer className="footer">
      <p>
        Unofficial fan project, not affiliated with or endorsed by Psyonix, Epic Games or Tracker
        Network. Rocket League is a trademark of Psyonix LLC. All artwork here is original.
      </p>
      <div className="footer-toggles">
        <button type="button" className="footer-toggle" aria-pressed={ambient} onClick={toggle}>
          Background lights
        </button>
        {EXTRAS.map((extra) => {
          const on = extras.includes(extra);
          return (
            <button
              key={extra}
              type="button"
              className="footer-toggle"
              aria-pressed={on}
              onClick={() => setExtra(extra, !on)}
            >
              {EXTRA_LABELS[extra]}
            </button>
          );
        })}
      </div>
    </footer>
  );
}
