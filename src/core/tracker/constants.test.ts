import { describe, expect, it } from 'vitest';
import {
  DIVISION_NAMES,
  MAIN_PLAYLIST_IDS,
  PLAYLIST_NAMES,
  TIER_NAMES,
  playlistName,
  seasonLabel,
  tierName,
} from './constants.ts';

describe('playlists', () => {
  it('names the playlists of the design', () => {
    expect(PLAYLIST_NAMES[0]).toBe('Casual');
    expect(PLAYLIST_NAMES[10]).toBe('Ranked Duel 1v1');
    expect(PLAYLIST_NAMES[11]).toBe('Ranked Doubles 2v2');
    expect(PLAYLIST_NAMES[13]).toBe('Ranked Standard 3v3');
    expect(PLAYLIST_NAMES[27]).toBe('Hoops');
    expect(PLAYLIST_NAMES[28]).toBe('Rumble');
    expect(PLAYLIST_NAMES[29]).toBe('Dropshot');
    expect(PLAYLIST_NAMES[30]).toBe('Snowday');
    expect(PLAYLIST_NAMES[34]).toBe('Tournament Matches');
    expect(PLAYLIST_NAMES[61]).toBe('Ranked 4v4 Quads');
    expect(PLAYLIST_NAMES[63]).toBe('Heatseeker');
    expect(Object.keys(PLAYLIST_NAMES)).toHaveLength(11);
  });

  it('lists the three main playlists', () => {
    expect(MAIN_PLAYLIST_IDS).toEqual([10, 11, 13]);
  });

  it('falls back for an unknown playlist id', () => {
    expect(playlistName(13)).toBe('Ranked Standard 3v3');
    expect(playlistName(99)).toBe('Playlist 99');
  });
});

describe('tiers and divisions', () => {
  it('has 23 tiers, 0 to 22', () => {
    expect(TIER_NAMES).toHaveLength(23);
    expect(TIER_NAMES[0]).toBe('Unranked');
    expect(TIER_NAMES[1]).toBe('Bronze I');
    expect(TIER_NAMES[14]).toBe('Diamond II');
    expect(TIER_NAMES[19]).toBe('Grand Champion I');
    expect(TIER_NAMES[22]).toBe('Supersonic Legend');
  });

  it('has four divisions', () => {
    expect(DIVISION_NAMES).toEqual(['Division I', 'Division II', 'Division III', 'Division IV']);
  });

  it('names a tier, or says it is unknown', () => {
    expect(tierName(15)).toBe('Diamond III');
    expect(tierName(40)).toBe('Tier 40');
    expect(tierName(null)).toBe('Unknown');
  });
});

describe('seasonLabel', () => {
  it('marks seasons 1 to 14 as legacy', () => {
    expect(seasonLabel(1)).toBe('Season 1 (legacy)');
    expect(seasonLabel(14)).toBe('Season 14 (legacy)');
  });

  it('counts from 1 again at season 15', () => {
    expect(seasonLabel(15)).toBe('Season 1');
    expect(seasonLabel(38)).toBe('Season 24');
  });
});
