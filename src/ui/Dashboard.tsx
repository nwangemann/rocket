import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { getDashboard, getReport } from '../api.ts';
import type { SessionReport as Report } from '../core/analytics/sessionReport.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import type { LifetimeDay, SeasonMarker } from '../core/api/types.ts';
import { playlistName } from '../core/tracker/constants.ts';
import { rankEvents } from '../core/analytics/rankEvents.ts';
import { DayDrawer } from './DayDrawer.tsx';
import { dayDetails, type Opener, type SeriesResults } from './dayLogic.ts';
import { RecordsPanel } from './RecordsPanel.tsx';
import { Ticker } from './Ticker.tsx';
import { tickerItems } from './tickerLogic.ts';
import { Heatmap } from './Heatmap.tsx';
import { AchievementsPanel } from './AchievementsPanel.tsx';
import { BossPanel } from './BossPanel.tsx';
import { QuestsPanel } from './QuestsPanel.tsx';
import { ExperiencePanel } from './ExperiencePanel.tsx';
import { PlayerCard } from './PlayerCard.tsx';
import {
  MarketPanel,
  PacePanel,
  ReportCardPanel,
  RivalryPanel,
  SplitsPanel,
  YearPanel,
} from './ReadingsPanel.tsx';
import { CharacterPanel } from './CharacterPanel.tsx';
import { useExtras } from './useExtras.ts';
import { applyMood, moodOf } from './lights.ts';
import { AllocationPanel } from './AllocationPanel.tsx';
import { PlaystylePanel } from './PlaystylePanel.tsx';
import { PopulationPanel } from './PopulationPanel.tsx';
import { LifetimeTiles } from './LifetimeTiles.tsx';
import { SeasonsPanel } from './SeasonsPanel.tsx';
import { ChartPanel } from './ChartPanel.tsx';
import { PlaylistTabs } from './PlaylistTabs.tsx';
import { COMPARE_IDS, type CompareSeries } from './compareData.ts';
import { ShortcutsSheet } from './ShortcutsSheet.tsx';
import { keyOf, shortcutFor } from './shortcuts.ts';
import type { ChartMode, Indicator } from './chartData.ts';
import { canTransition, transition } from './viewTransition.ts';
import { Button } from './theme/Button.tsx';
import { Hero } from './Hero.tsx';
import { Tiles } from './Tiles.tsx';
import { morePlaylists, playlistFromSearch, searchFor } from './playlistLogic.ts';
import { careerArc, currentSeason } from './careerLogic.ts';
import { lifetimeTiles, seasonRows } from './seasonsLogic.ts';
import { buildTiles, standingOf, type Tile } from './tilesLogic.ts';
import { useLoad } from './useLoad.ts';
import { SessionReport } from './SessionReport.tsx';
import { DISMISSED_KEY, showLatest } from './reportLogic.ts';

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
  seasonMarkers: readonly SeasonMarker[];
  results: SeriesResults;
  onClose: () => void;
  onSelect: (date: string) => void;
};

/** The day drawer for a date of the series; nothing when the date is not a point. */
function DrawerFor({ date, opener, playlist, points, onClose, onSelect, ...data }: DrawerProps) {
  const { lifetime, seasonMarkers, results } = data;
  const details = dayDetails(points, lifetime, rankEvents(points), seasonMarkers, date, results);
  return details ? (
    <DayDrawer
      details={details}
      playlistName={playlist}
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

const NO_POINTS: readonly DailyPoint[] = [];
const NO_MARKERS: readonly SeasonMarker[] = [];
const NO_RESULTS: SeriesResults = { results: [], step: null };
const PANEL_ID = 'playlist-panel';

/** A past sync's report asked for from the sync list; `n` tells two asks for one sync apart. */
export type ReportRequest = { syncId: number; opener: HTMLElement; n: number };

function readDismissed(): string | null {
  try {
    return window.localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

function storeDismissed(syncId: number): void {
  try {
    window.localStorage.setItem(DISMISSED_KEY, String(syncId));
  } catch {
    // Without storage the card shows again on the next load.
  }
}

type Props = {
  /** Changes when a new sync lands, so the data is read again. */
  syncKey: string;
  reportRequest?: ReportRequest | null;
  /** The player's name, for the player card. */
  player?: string | null;
};

export function Dashboard({ syncKey, reportRequest = null, player = null }: Props) {
  const [playlistId, setPlaylistId] = useState(() => playlistFromSearch(window.location.search));

  const [goTo, setGoTo] = useState<{ date: string; n: number } | null>(null);
  const [mode, setMode] = useState<ChartMode>('line');
  const [compare, setCompare] = useState(false);
  const [indicator, setIndicator] = useState<Indicator>('drawdown');
  const [showTime, setShowTime] = useState(true);
  const [seasonTable, setSeasonTable] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [day, setDay] = useState<{ date: string; opener: Opener | null } | null>(null);
  const [dismissed, setDismissed] = useState(readDismissed);
  const [past, setPast] = useState<{ report: Report | null; request: ReportRequest } | null>(null);

  // A past report opens when the sync list asks for it.
  useEffect(() => {
    if (!reportRequest) return;
    let live = true;
    const show = (report: Report | null) => {
      if (live) setPast({ report, request: reportRequest });
    };
    getReport(reportRequest.syncId).then(show, () => show(null));
    return () => {
      live = false;
    };
  }, [reportRequest]);

  const select = useCallback((id: number) => {
    const apply = () => {
      setDay(null);
      setGoTo(null);
      window.history.pushState(null, '', `${window.location.pathname}${searchFor(id)}`);
      setPlaylistId(id);
    };
    // The change cross-fades where the browser can; flushSync puts it on the page at once.
    if (canTransition()) transition(() => flushSync(apply));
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

  const extras = useExtras();
  const loaded = useLoad(syncKey, getDashboard);
  const data = loaded.state === 'ready' ? loaded.data : null;
  const series = data?.series.find((s) => s.playlistId === playlistId);
  const population = data?.populations.find((p) => p.playlistId === playlistId);
  const points = series?.points ?? NO_POINTS;
  const snapshot = data?.overview.playlists.find((p) => p.playlistId === playlistId) ?? null;
  const standing = useMemo(() => standingOf(snapshot), [snapshot]);
  const latestSync = data?.lifetime.at(-1)?.localDate ?? null;
  const allocationInput = useMemo(
    () =>
      data
        ? {
            snapshots: data.overview.playlists,
            seasonResults: data.overview.seasonResults,
            series: data.series,
            markers: data.series[0]?.seasonMarkers ?? NO_MARKERS,
          }
        : null,
    [data],
  );
  const named = useMemo(
    () =>
      (data?.series ?? []).map((s): CompareSeries => ({
        id: s.playlistId,
        name: playlistName(s.playlistId),
        points: s.points,
      })),
    [data],
  );
  // The ticker shows every playlist with data; compare mode overlays the three main ones.
  const tickerSeries = named.toSorted(byOrder).map((s) => ({
    ...s,
    winStreak: data?.overview.playlists.find((p) => p.playlistId === s.id)?.winStreak ?? null,
  }));
  const compareSeries = useMemo(
    () => named.filter((s) => (COMPARE_IDS as readonly number[]).includes(s.id)),
    [named],
  );
  // The background lights take the mood of the selected playlist's week while the extra is on.
  const mood = extras.includes('lights') ? moodOf(points) : null;
  useEffect(() => {
    applyMood(mood);
    return () => applyMood(null);
  }, [mood]);

  const more = morePlaylists(named.map((s) => s.id));
  const season = data ? currentSeason(data.overview.playlists) : null;
  const seasonStart =
    data?.series[0]?.seasonMarkers.find((marker) => marker.season === season)?.date ?? null;

  const latest = data?.report ?? null;
  const card = past ?? (showLatest(latest, dismissed) ? { report: latest, request: null } : null);
  const closeReport = () => {
    // Closing the latest report, also when opened from the list, keeps it closed until a new one.
    const id = card?.report?.syncId;
    if (latest && id === latest.syncId) {
      storeDismissed(id);
      setDismissed(String(id));
    }
    setPast(null);
    card?.request?.opener.focus();
  };

  return (
    <>
      {card ? (
        <SessionReport
          key={card.request ? `past-${card.request.n}` : 'latest'}
          report={card.report}
          takeFocus={card.request !== null}
          onClose={closeReport}
        />
      ) : null}
      <Ticker items={tickerItems(tickerSeries)} selected={playlistId} onSelect={select} />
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
        aria-busy={loaded.state === 'loading'}
        tabIndex={-1}
      >
        {loaded.state === 'error' ? <p role="alert">{loaded.message}</p> : null}
        {data ? (
          // A new playlist gets new panels: the charts and their ranges belong to one series.
          <Fragment key={playlistId}>
            <h2 className="sr-only">Summary</h2>
            <Overview
              tiles={buildTiles({
                points: points,
                form: series?.form ?? [],
                seasonMarkers: series?.seasonMarkers ?? NO_MARKERS,
                snapshot: data.overview.playlists.find((p) => p.playlistId === playlistId) ?? null,
                peak: data.overview.allTimePeaks.find((p) => p.playlistId === playlistId) ?? null,
              })}
            />
            <h2 className="sr-only">Charts</h2>
            <ChartPanel
              playlistName={playlistName(playlistId)}
              points={points}
              seasonMarkers={series?.seasonMarkers ?? NO_MARKERS}
              standing={standing}
              results={series?.results ?? NO_RESULTS.results}
              compareSeries={compareSeries}
              goTo={goTo}
              mode={mode}
              onMode={setMode}
              compare={compare}
              onCompare={setCompare}
              indicator={indicator}
              onIndicator={setIndicator}
              showTime={showTime}
              onShowTime={setShowTime}
              onPickDay={(date, opener) => setDay({ date, opener })}
            />
            <RecordsPanel
              playlistName={playlistName(playlistId)}
              points={points}
              onGo={(date) => setGoTo((prev) => ({ date, n: (prev?.n ?? 0) + 1 }))}
            />
            <AchievementsPanel
              playlistName={playlistName(playlistId)}
              points={points}
              lifetime={data.lifetime}
              onGo={(date) => setGoTo((prev) => ({ date, n: (prev?.n ?? 0) + 1 }))}
            />
            {extras.includes('boss') ? (
              <BossPanel
                playlistName={playlistName(playlistId)}
                points={points}
                onGo={(date) => setGoTo((prev) => ({ date, n: (prev?.n ?? 0) + 1 }))}
              />
            ) : null}
            {extras.includes('market') ? (
              <MarketPanel playlistName={playlistName(playlistId)} points={points} />
            ) : null}
            {extras.includes('splits') ? (
              <SplitsPanel playlistName={playlistName(playlistId)} points={points} />
            ) : null}
            {extras.includes('pace') ? (
              <PacePanel playlistName={playlistName(playlistId)} points={points} />
            ) : null}
            {extras.includes('year') ? (
              <YearPanel playlistName={playlistName(playlistId)} points={points} />
            ) : null}
            {extras.includes('card') && latestSync ? (
              <PlayerCard
                player={player}
                playlistId={playlistId}
                points={points}
                results={series?.results ?? NO_RESULTS.results}
                seasonMarkers={series?.seasonMarkers ?? NO_MARKERS}
                snapshot={data.overview.playlists.find((p) => p.playlistId === playlistId) ?? null}
                clean={data.clean}
                asOf={latestSync}
              />
            ) : null}
            <Heatmap
              playlistName={playlistName(playlistId)}
              points={points}
              onPickDay={(date, opener) => setDay({ date, opener })}
            />
            <SeasonsPanel
              table={seasonTable}
              onTable={setSeasonTable}
              playlistName={playlistName(playlistId)}
              rows={seasonRows(data.overview.seasonResults, playlistId)}
              career={careerArc(
                data.overview.seasonResults,
                playlistId,
                currentSeason(data.overview.playlists),
              )}
            />
            {day ? (
              <DrawerFor
                date={day.date}
                opener={day.opener}
                playlist={playlistName(playlistId)}
                points={points}
                lifetime={data.lifetime}
                seasonMarkers={series?.seasonMarkers ?? NO_MARKERS}
                results={series ?? NO_RESULTS}
                onClose={() => setDay(null)}
                onSelect={(date) => setDay({ date, opener: day.opener })}
              />
            ) : null}
          </Fragment>
        ) : null}
      </div>
      {sheet ? <ShortcutsSheet onClose={() => setSheet(false)} /> : null}
      {data && latestSync && extras.includes('quests') ? (
        <QuestsPanel series={data.series} lifetime={data.lifetime} asOf={latestSync} />
      ) : null}
      {data && extras.includes('rivalry') ? (
        <RivalryPanel series={data.series} seasonStart={seasonStart} />
      ) : null}
      {data && extras.includes('report') ? (
        <ReportCardPanel rows={data.overview.seasonResults} season={season} />
      ) : null}
      {population ? <PopulationPanel population={population} /> : null}
      {data && latestSync ? <PlaystylePanel clean={data.clean} asOf={latestSync} /> : null}
      {data && latestSync && extras.includes('character') ? (
        <CharacterPanel clean={data.clean} asOf={latestSync} />
      ) : null}
      {data && allocationInput ? (
        <AllocationPanel input={allocationInput} current={currentSeason(data.overview.playlists)} />
      ) : null}
      {data && extras.includes('experience') ? (
        <ExperiencePanel overview={data.overview} season={currentSeason(data.overview.playlists)} />
      ) : null}
      {data?.overview.lifetime ? (
        <LifetimeTiles tiles={lifetimeTiles(data.overview.lifetime, data.lifetime)} />
      ) : null}
    </>
  );
}
