import { useId, useState, type ChangeEvent } from 'react';
import { Panel } from './theme/Panel.tsx';
import { SyncHistory } from './SyncHistory.tsx';
import { BOOKMARKLET_HREF } from './bookmarklet.generated.ts';

/** Shown instead of the app when `ROCKET_PLAYER` is not set. */
export function NotConfigured() {
  return (
    <Panel aria-labelledby="not-configured">
      <h2 id="not-configured">Set up your player</h2>
      <p>
        Create a file named <code>.env</code> in the project folder (copy <code>.env.example</code>)
        with your platform and player name, then restart the app:
      </p>
      <pre>
        {`ROCKET_PLATFORM=epic
ROCKET_PLAYER=YourEpicName`}
      </pre>
    </Panel>
  );
}

type Props = {
  /** Reads a chosen file and imports it; resolves to a message to show. */
  onImport: (text: string) => Promise<string>;
  /** Changes when a new sync lands. */
  syncKey: string;
  /** Opens the session report of a sync; the button is where focus returns. */
  onReport: (syncId: number, opener: HTMLElement) => void;
};

export function SetupPanel({ onImport, syncKey, onReport }: Props) {
  const inputId = useId();
  const [message, setMessage] = useState<string | null>(null);

  async function chosen(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setMessage(await onImport(await file.text()));
    input.value = '';
  }

  return (
    <Panel className="setup" id="setup-panel" aria-labelledby="setup-title">
      <h2 id="setup-title">How to sync</h2>
      <ol>
        <li>
          Drag this link to your bookmarks bar:{' '}
          {/* React refuses javascript: URLs as a prop, so the link is set on the element. */}
          <a ref={(el) => el?.setAttribute('href', BOOKMARKLET_HREF)} className="bookmark">
            Rocket Sync
          </a>
        </li>
        <li>Click Sync here. Your profile on Tracker Network opens in your browser.</li>
        <li>On that page, click the Rocket Sync bookmark. This page picks up the result.</li>
      </ol>
      <p>
        If the bookmark cannot send the data, it saves a <code>rocket-sync-….json</code> file to
        your downloads instead. Rocket picks it up from there when you click Sync or start the app.
        For a file kept anywhere else, import it here:
      </p>
      <p>
        <label htmlFor={inputId}>Import file </label>
        <input id={inputId} type="file" accept=".json,application/json" onChange={chosen} />
      </p>
      {message ? <p role="status">{message}</p> : null}
      <SyncHistory syncKey={syncKey} onReport={onReport} />
    </Panel>
  );
}
