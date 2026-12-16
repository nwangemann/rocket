import { useCallback, useEffect, useState } from 'react';
import { getLifetime, getOverview, getSeries } from '../api.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import type { LifetimeDay } from '../core/api/types.ts';
import { playlistName } from '../core/tracker/constants.ts';
import { rankEvents } from '../core/analytics/rankEvents.ts';
import { DayDrawer } from './DayDrawer.tsx';
import { dayDetails, type Opener } from './dayLogic.ts';
import { Heatmap } from './Heatmap.tsx';
import { LifetimeTiles } from './LifetimeTiles.tsx';
import { SeasonsTable } from './SeasonsTable.tsx';
import { ChartPanel } from './ChartPanel.tsx';
import { PlaylistTabs } from './PlaylistTabs.tsx';
import { COMPARE_IDS, type CompareSeries } from './compareData.ts';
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

const NO_SERIES: readonly CompareSeries[] = [];
const PANEL_ID = 'playlist-panel';

type Props = {
  /** Changes when a new sync lands, so the data is read again. */
  syncKey: string;
};

export function Dashboard({ syncKey }: Props) {
  const [playlistId, setPlaylistId] = useState(() => playlistFromSearch(window.location.search));

  const [day, setDay] = useState<{ date: string; opener: Opener | null } | null>(null);

  const select = useCallback((id: number) => {
    setDay(null);
    window.history.pushState(null, '', `${window.location.pathname}${searchFor(id)}`);
    setPlaylistId(id);
  }, []);

  // The back and forward buttons move between playlists.
  useEffect(() => {
    const onPop = () => setPlaylistId(playlistFromSearch(window.location.search));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const overview = useLoad(syncKey, getOverview);
  const lifetime = useLoad(syncKey, getLifetime);
  const series = useLoad(`${syncKey}:${playlistId}`, () => getSeries(playlistId));
  // Compare mode overlays the three main playlists, whichever one is selected.
  const compare = useLoad(`${syncKey}:compare`, () =>
    Promise.all(
      COMPARE_IDS.map(async (id): Promise<CompareSeries> => {
        const loaded = await getSeries(id);
        return { id, name: playlistName(id), points: loaded.points };
      }),
    ),
  );

  const withData =
    overview.state === 'ready' ? overview.data.playlists.map((p) => p.playlistId) : [];
  const more = morePlaylists(withData);

  return (
    <>
      <PlaylistTabs selected={playlistId} more={more} panelId={PANEL_ID} onSelect={select} />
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
              compareSeries={compare.state === 'ready' ? compare.data : NO_SERIES}
              onPickDay={(date, opener) => setDay({ date, opener })}
            />
            <Heatmap
              playlistName={playlistName(playlistId)}
              points={series.data.points}
              onPickDay={(date, opener) => setDay({ date, opener })}
            />
            <SeasonsTable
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
      {overview.state === 'ready' && overview.data.lifetime ? (
        <LifetimeTiles tiles={lifetimeTiles(overview.data.lifetime)} />
      ) : null}
    </>
  );
}
