import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, importPayload, startSync } from '../api.ts';
import { Banner } from './Banner.tsx';
import { Dashboard, type ReportRequest } from './Dashboard.tsx';
import { Footer } from './Footer.tsx';
import { Header } from './Header.tsx';
import { NotConfigured, SetupPanel } from './SetupPanel.tsx';
import { bannerFor, shouldAutoSync, showSetupByDefault } from './statusLogic.ts';
import { useNow, useStatus } from './useStatus.ts';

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
      <main>
        {banner ? <Banner banner={banner} /> : null}
        {setupOpen ? (
          <SetupPanel
            onImport={importFile}
            syncKey={String(status.revision)}
            onReport={openReport}
          />
        ) : null}
        {status.lastSync ? (
          <Dashboard syncKey={String(status.revision)} reportRequest={reportRequest} />
        ) : null}
      </main>
      <Footer />
    </>
  );
}
