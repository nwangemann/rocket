import type { Status } from '../core/api/types.ts';
import { lastSyncedText } from './statusLogic.ts';
import { Button } from './theme/Button.tsx';

type Props = {
  status: Status;
  now: Date;
  setupOpen: boolean;
  starting: boolean;
  onSync: () => void;
  onToggleSetup: () => void;
};

/** The project's own mark: a hexagon with a boost bolt. Original artwork. */
function Logo() {
  return (
    <svg className="logo" viewBox="0 0 40 46" aria-hidden="true">
      <defs>
        <linearGradient id="logo-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f9bff" />
          <stop offset="1" stopColor="#1257b8" />
        </linearGradient>
      </defs>
      <path d="M20 1 38 11.5v23L20 45 2 34.5v-23z" fill="url(#logo-fill)" />
      <path d="M23.5 8 12 26h7l-2.5 12L28 19.5h-7z" fill="#ff8a1f" />
    </svg>
  );
}

export function Header({ status, now, setupOpen, starting, onSync, onToggleSetup }: Props) {
  return (
    <header className="header">
      <div className="header-inner">
        <div className="brand">
          <Logo />
          <h1>Rocket</h1>
        </div>
        {status.player ? (
          <span className="player">
            <span>{status.player}</span>
          </span>
        ) : null}
        {status.demo ? (
          <span className="badge">
            <span>Demo data</span>
          </span>
        ) : (
          <div className="sync-controls">
            <span className="last-sync">Last synced {lastSyncedText(status.lastSync, now)}</span>
            <Button variant="primary" onClick={onSync} disabled={status.pending || starting}>
              Sync
            </Button>
            <Button
              aria-label="Setup"
              aria-expanded={setupOpen}
              aria-controls="setup-panel"
              onClick={onToggleSetup}
            >
              ⚙
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
