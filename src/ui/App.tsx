import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, importPayload, startSync } from '../api.ts';
import { Banner } from './Banner.tsx';
import { Dashboard, type ReportRequest } from './Dashboard.tsx';
import { Footer } from './Footer.tsx';
import { Header } from './Header.tsx';
import { NotConfigured, SetupPanel } from './SetupPanel.tsx';
import {
  BANNER_DISMISSED_KEY,
  bannerFor,
  bannerKey,
  shouldAutoSync,
  showSetupByDefault,
} from './statusLogic.ts';
import { useNow, useStatus } from './useStatus.ts';

function readDismissed(): string | null {
  try {
    return localStorage.getItem(BANNER_DISMISSED_KEY);
  } catch {
    return null;
  }
}

function storeDismissed(key: string) {
  try {
    localStorage.setItem(BANNER_DISMISSED_KEY, key);
  } catch {
    // Storage refused (private mode): the banner stays hidden for this page session only.
  }
}

function messageOf(error: unknown): string {
  return error instanceof ApiError || error instanceof Error ? error.message : String(error);
}

export function App() {
  const { status, loadError, refresh } = useStatus();
  const now = useNow();
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [setupToggled, setSetupToggled] = useState(false);
  const [reportRequest, setReportRequest] = useState<ReportRequest | null>(null);
  const openReport = useCallback(
    (syncId: number, opener: HTMLElement) =>
      setReportRequest((prev) => ({ syncId, opener, n: (prev?.n ?? 0) + 1 })),
    [],
  );
  const prompted = useRef(false);
  const main = useRef<HTMLElement>(null);
  const [dismissed, setDismissed] = useState(readDismissed);

  const sync = useCallback(async () => {
    setStarting(true);
    setError(null);
    try {
      await startSync();
    } catch (failure) {
      setError(messageOf(failure));
    }
    await refresh();
    setStarting(false);
  }, [refresh]);

  // The automatic prompt: once per page session, when the last sync is over 24 hours old.
  useEffect(() => {
    if (status && shouldAutoSync(status, prompted.current)) {
      prompted.current = true;
      void sync();
    }
  }, [status, sync]);

  const importFile = useCallback(
    async (text: string) => {
      try {
        const result = await importPayload(text);
        setError(null);
        await refresh();
        if (result.duplicate) return 'That file was imported before. Nothing was added.';
        return `Imported: ${result.points} history points, ${result.seasons} past seasons.`;
      } catch (failure) {
        const message = `Import failed: ${messageOf(failure)}`;
        setError(message);
        return message;
      }
    },
    [refresh],
  );

  if (!status)
    return (
      <main>
        <h1>Rocket</h1>
        <p role={loadError ? 'alert' : 'status'}>{loadError ?? 'Loading…'}</p>
      </main>
    );

  if (!status.configured)
    return (
      <>
        <main>
          <h1>Rocket</h1>
          <NotConfigured />
        </main>
        <Footer />
      </>
    );

  const banner = bannerFor(status, error);
  const shownBanner =
    banner && (banner.kind === 'error' || bannerKey(banner, status.revision) !== dismissed)
      ? banner
      : null;
  const dismissBanner = () => {
    if (!banner) return;
    if (banner.kind === 'error') setError(null);
    else {
      const key = bannerKey(banner, status.revision);
      storeDismissed(key);
      setDismissed(key);
    }
    // The button is gone: focus moves to the top of the page instead of being lost.
    main.current?.focus();
  };
  const setupOpen = !status.demo && showSetupByDefault(status) !== setupToggled;

  return (
    <>
      <Header
        status={status}
        now={now}
        setupOpen={setupOpen}
        starting={starting}
        onSync={() => void sync()}
        onToggleSetup={() => setSetupToggled((open) => !open)}
      />
      <main ref={main} tabIndex={-1}>
        {shownBanner ? <Banner banner={shownBanner} onDismiss={dismissBanner} /> : null}
        {setupOpen ? (
          <SetupPanel
            onImport={importFile}
            syncKey={String(status.revision)}
            onReport={openReport}
          />
        ) : null}
        {status.lastSync ? (
          <Dashboard
            syncKey={String(status.revision)}
            reportRequest={reportRequest}
            player={status.player}
            demo={status.demo}
          />
        ) : null}
      </main>
      <Footer />
    </>
  );
}
