import { useState } from 'react';
import { applyAmbient, readAmbient } from './ambient.ts';

export function Footer() {
  const [ambient, setAmbient] = useState(readAmbient);
  const toggle = () => {
    applyAmbient(!ambient);
    setAmbient(!ambient);
  };
  return (
    <footer className="footer">
      <p>
        Unofficial fan project, not affiliated with or endorsed by Psyonix or Epic Games. Rocket
        League is their trademark. All artwork here is original.
      </p>
      <button type="button" className="footer-toggle" aria-pressed={ambient} onClick={toggle}>
        Background lights
      </button>
    </footer>
  );
}
