import { useCallback, useEffect, useState } from 'react';
import { getOverview, getSeries } from '../api.ts';
import { playlistName } from '../core/tracker/constants.ts';
import { LifetimeTiles } from './LifetimeTiles.tsx';
import { SeasonsTable } from './SeasonsTable.tsx';
import { ChartPanel } from './ChartPanel.tsx';
import { PlaylistTabs } from './PlaylistTabs.tsx';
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

const PANEL_ID = 'playlist-panel';

type Props = {
  /** Changes when a new sync lands, so the data is read again. */
  syncKey: string;
};

export function Dashboard({ syncKey }: Props) {
  const [playlistId, setPlaylistId] = useState(() => playlistFromSearch(window.location.search));

  const select = useCallback((id: number) => {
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
  const series = useLoad(`${syncKey}:${playlistId}`, () => getSeries(playlistId));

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
            />
            <SeasonsTable
              playlistName={playlistName(playlistId)}
              rows={seasonRows(overview.data.seasonResults, playlistId)}
            />
          </>
        ) : null}
      </div>
      {overview.state === 'ready' && overview.data.lifetime ? (
        <LifetimeTiles tiles={lifetimeTiles(overview.data.lifetime)} />
      ) : null}
    </>
  );
}
