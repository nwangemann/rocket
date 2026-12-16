import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { MAIN_PLAYLIST_IDS } from '../core/tracker/constants.ts';
import { Button } from './theme/Button.tsx';
import { TAB_LABELS } from './playlistLogic.ts';

type Props = {
  selected: number;
  more: readonly { id: number; name: string }[];
  /** The id of the element the selected tab controls. */
  panelId: string;
  onSelect: (playlistId: number) => void;
  /** Something at the right-hand end of the bar. */
  trailing?: ReactNode;
};

/** 1v1, 2v2 and 3v3 as tabs, and a select for the other playlists that have data. */
export function PlaylistTabs({ selected, more, panelId, onSelect, trailing }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const moreSelected = more.some((playlist) => playlist.id === selected);

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const tabs = [...(list.current?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])];
    const at = tabs.findIndex((tab) => tab === document.activeElement);
    if (at < 0) return;
    const next =
      event.key === 'ArrowRight'
        ? (at + 1) % tabs.length
        : event.key === 'ArrowLeft'
          ? (at - 1 + tabs.length) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? tabs.length - 1
              : -1;
    if (next < 0) return;
    event.preventDefault();
    tabs[next]?.focus();
    tabs[next]?.click();
  }

  return (
    <div className="playlist-bar">
      <div ref={list} className="tabs" role="tablist" aria-label="Playlist" onKeyDown={move}>
        {MAIN_PLAYLIST_IDS.map((id) => (
          <Button
            key={id}
            variant="tab"
            role="tab"
            id={`tab-${id}`}
            aria-selected={id === selected}
            aria-controls={panelId}
            tabIndex={id === selected || (moreSelected && id === MAIN_PLAYLIST_IDS[0]) ? 0 : -1}
            onClick={() => onSelect(id)}
          >
            {TAB_LABELS[id] ?? id}
          </Button>
        ))}
      </div>
      {more.length > 0 ? (
        <span className="select-wrap">
          <select
            className="more"
            aria-label="More playlists"
            value={moreSelected ? selected : ''}
            onChange={(event) => {
              if (event.target.value !== '') onSelect(Number(event.target.value));
            }}
          >
            <option value="">More</option>
            {more.map((playlist) => (
              <option key={playlist.id} value={playlist.id}>
                {playlist.name}
              </option>
            ))}
          </select>
        </span>
      ) : null}
      {trailing ? <div className="playlist-bar-end">{trailing}</div> : null}
    </div>
  );
}
