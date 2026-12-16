import type { Status } from '../core/api/types.ts';
import { lastSyncedText } from './statusLogic.ts';

type Props = {
  status: Status;
  now: Date;
  setupOpen: boolean;
  starting: boolean;
  onSync: () => void;
  onToggleSetup: () => void;
};

export function Header({ status, now, setupOpen, starting, onSync, onToggleSetup }: Props) {
  return (
    <header className="header">
      <h1>Rocket</h1>
      {status.player ? <span className="player">{status.player}</span> : null}
      {status.demo ? (
        <span className="badge">Demo data</span>
      ) : (
        <div className="sync-controls">
          <span className="last-sync">Last synced {lastSyncedText(status.lastSync, now)}</span>
          <button
            type="button"
            className="primary"
            onClick={onSync}
            disabled={status.pending || starting}
          >
            Sync
          </button>
          <button
            type="button"
            aria-label="Setup"
            aria-expanded={setupOpen}
            aria-controls="setup-panel"
            onClick={onToggleSetup}
          >
            ⚙
          </button>
        </div>
      )}
    </header>
  );
}
