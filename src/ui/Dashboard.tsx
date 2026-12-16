import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { getLifetime, getOverview, getSeries } from '../api.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import type { LifetimeDay } from '../core/api/types.ts';
import { playlistName } from '../core/tracker/constants.ts';
import { rankEvents } from '../core/analytics/rankEvents.ts';
import { DayDrawer } from './DayDrawer.tsx';
import { dayDetails, type Opener } from './dayLogic.ts';
import { RecordsPanel } from './RecordsPanel.tsx';
import { Ticker } from './Ticker.tsx';
import { tickerItems } from './tickerLogic.ts';
import { Heatmap } from './Heatmap.tsx';
import { LifetimeTiles } from './LifetimeTiles.tsx';
import { SeasonsPanel } from './SeasonsPanel.tsx';
import { ChartPanel } from './ChartPanel.tsx';
import { PlaylistTabs } from './PlaylistTabs.tsx';
import { COMPARE_IDS, type CompareSeries } from './compareData.ts';
import { ShortcutsSheet } from './ShortcutsSheet.tsx';
import { keyOf, shortcutFor } from './shortcuts.ts';
import type { ChartMode } from './chartData.ts';
import { canTransition, transition } from './viewTransition.ts';
import { Button } from './theme/Button.tsx';
import { Hero } from './Hero.tsx';
import { Tiles } from './Tiles.tsx';
import { morePlaylists, playlistFromSearch, searchFor } from './playlistLogic.ts';
import { lifetimeTiles, seasonRows } from './seasonsLogic.ts';
import { buildTiles, type Tile } from './tilesLogic.ts';
import { useLoad } from './useLoad.ts';

/** The hero and the six tiles beside it. */
function Overview({ tiles }: { tiles: readonly Tile[] }) {
  const hero = tiles.find((tile) => tile.id === 'current');
  return (
    <div className="overview">
      {hero ? <Hero tile={hero} /> : null}
      <Tiles tiles={tiles.filter((tile) => tile.id !== 'current')} />
    </div>
  );
}

type DrawerProps = {
  date: string;
  opener: Opener | null;
  playlist: string;
  points: readonly DailyPoint[];
  lifetime: readonly LifetimeDay[];
  lifetimeReady: boolean;
  onClose: () => void;
  onSelect: (date: string) => void;
};

/** The day drawer for a date of the series; nothing when the date is not a point. */
function DrawerFor({
  date,
  opener,
  playlist,
  points,
  lifetime,
  lifetimeReady,
  onClose,
  onSelect,
}: DrawerProps) {
  const details = dayDetails(points, lifetime, rankEvents(points), date);
  return details ? (
    <DayDrawer
      details={details}
      playlistName={playlist}
      lifetimeReady={lifetimeReady}
      returnTo={opener}
      onClose={onClose}
      onSelect={onSelect}
    />
  ) : null;
}

/** Ticker order: the main playlists first, then the others by id. */
function byOrder(a: CompareSeries, b: CompareSeries): number {
  return orderOf(a.id) - orderOf(b.id);
}

function orderOf(id: number): number {
  const at = (COMPARE_IDS as readonly number[]).indexOf(id);
  return at === -1 ? 100 + id : at;
}

const NO_SERIES: readonly CompareSeries[] = [];
const PANEL_ID = 'playlist-panel';

type Props = {
  /** Changes when a new sync lands, so the data is read again. */
  syncKey: string;
};

export function Dashboard({ syncKey }: Props) {
  const [playlistId, setPlaylistId] = useState(() => playlistFromSearch(window.location.search));

  const [goTo, setGoTo] = useState<{ date: string; n: number } | null>(null);
  const [mode, setMode] = useState<ChartMode>('line');
  const [compare, setCompare] = useState(false);
  const [seasonTable, setSeasonTable] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [day, setDay] = useState<{ date: string; opener: Opener | null } | null>(null);

  // Ends the wait of a view transition once the new playlist is on the page.
  const finishTransition = useRef<(() => void) | null>(null);
  const select = useCallback((id: number) => {
    const apply = () => {
      setDay(null);
      setGoTo(null);
      window.history.pushState(null, '', `${window.location.pathname}${searchFor(id)}`);
      setPlaylistId(id);
    };
    // The change cross-fades where the browser can; flushSync puts it on the page at once.
    if (canTransition())
      transition(
        () => flushSync(apply),
        (finish) => {
          finishTransition.current = finish;
        },
      );
    else apply();
  }, []);

  // Keyboard shortcuts. A key does nothing while a dialog (the day panel, the list) is open.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
      const action = shortcutFor(keyOf(event));
      if (!action) return;
      if (action.type === 'playlist') select(action.id);
      else if (action.type === 'mode') {
        setMode(action.mode);
        setCompare(false);
      } else if (action.type === 'compare') setCompare((on) => !on);
      else setSheet(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [select]);

  // The back and forward buttons move between playlists.
  useEffect(() => {
    const onPop = () => setPlaylistId(playlistFromSearch(window.location.search));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const overview = useLoad(syncKey, getOverview);
  const lifetime = useLoad(syncKey, getLifetime);
  const series = useLoad(`${syncKey}:${playlistId}`, () => getSeries(playlistId));
  useEffect(() => {
    if (series.state !== 'loading' && overview.state === 'ready') {
      finishTransition.current?.();
      finishTransition.current = null;
    }
  }, [series.state, overview.state]);

  const withData =
    overview.state === 'ready' ? overview.data.playlists.map((p) => p.playlistId) : [];
  // The ticker shows every playlist with data and compare mode overlays the three main ones:
  // both read the same series.
  const wanted = [...new Set([...COMPARE_IDS, ...withData])];
  const everything = useLoad(`${syncKey}:all:${wanted.join(',')}`, () =>
    Promise.all(
      wanted.map(async (id): Promise<CompareSeries> => {
        const loaded = await getSeries(id);
        return { id, name: playlistName(id), points: loaded.points };
      }),
    ),
  );
  const allSeries = everything.state === 'ready' ? everything.data : NO_SERIES;
  const compareSeries = allSeries.filter((s) => (COMPARE_IDS as readonly number[]).includes(s.id));
  const more = morePlaylists(withData);

  return (
    <>
      <Ticker
        items={tickerItems(allSeries.toSorted(byOrder))}
        selected={playlistId}
        onSelect={select}
      />
      <PlaylistTabs
        selected={playlistId}
        more={more}
        panelId={PANEL_ID}
        onSelect={select}
        trailing={<Button onClick={() => setSheet(true)}>Keys ?</Button>}
      />
      <div
        id={PANEL_ID}
        role="tabpanel"
        aria-labelledby={`tab-${playlistId}`}
        aria-busy={overview.state === 'loading' || series.state === 'loading'}
        tabIndex={-1}
      >
        {overview.state === 'error' ? <p role="alert">{overview.message}</p> : null}
        {series.state === 'error' ? <p role="alert">{series.message}</p> : null}
        {overview.state === 'ready' && series.state === 'ready' ? (
          <>
            <h2 className="sr-only">Summary</h2>
            <Overview
              tiles={buildTiles({
                points: series.data.points,
                snapshot: overview.data.playlists.find((p) => p.playlistId === playlistId) ?? null,
                peak: overview.data.allTimePeaks.find((p) => p.playlistId === playlistId) ?? null,
              })}
            />
            <h2 className="sr-only">Charts</h2>
            <ChartPanel
              playlistName={playlistName(playlistId)}
              points={series.data.points}
              seasonMarkers={series.data.seasonMarkers}
              compareSeries={compareSeries}
              goTo={goTo}
              mode={mode}
              onMode={setMode}
              compare={compare}
              onCompare={setCompare}
              onPickDay={(date, opener) => setDay({ date, opener })}
            />
            <RecordsPanel
              playlistName={playlistName(playlistId)}
              points={series.data.points}
              onGo={(date) => setGoTo((prev) => ({ date, n: (prev?.n ?? 0) + 1 }))}
            />
            <Heatmap
              playlistName={playlistName(playlistId)}
              points={series.data.points}
              onPickDay={(date, opener) => setDay({ date, opener })}
            />
            <SeasonsPanel
              table={seasonTable}
              onTable={setSeasonTable}
              playlistName={playlistName(playlistId)}
              rows={seasonRows(overview.data.seasonResults, playlistId)}
            />
            {day ? (
              <DrawerFor
                date={day.date}
                opener={day.opener}
                playlist={playlistName(playlistId)}
                points={series.data.points}
                lifetime={lifetime.state === 'ready' ? lifetime.data : []}
                lifetimeReady={lifetime.state !== 'loading'}
                onClose={() => setDay(null)}
                onSelect={(date) => setDay({ date, opener: day.opener })}
              />
            ) : null}
          </>
        ) : null}
      </div>
      {sheet ? <ShortcutsSheet onClose={() => setSheet(false)} /> : null}
      {overview.state === 'ready' && overview.data.lifetime ? (
        <LifetimeTiles tiles={lifetimeTiles(overview.data.lifetime)} />
      ) : null}
    </>
  );
}
