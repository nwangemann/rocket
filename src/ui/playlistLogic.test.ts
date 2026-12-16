import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAYLIST, morePlaylists, playlistFromSearch, searchFor } from './playlistLogic.ts';

describe('playlistFromSearch', () => {
  it('defaults to 3v3', () => {
    expect(playlistFromSearch('')).toBe(DEFAULT_PLAYLIST);
    expect(playlistFromSearch('?x=1')).toBe(13);
  });

  it('reads a whole number', () => {
    expect(playlistFromSearch('?p=11')).toBe(11);
  });

  it('ignores anything else', () => {
    expect(playlistFromSearch('?p=abc')).toBe(13);
    expect(playlistFromSearch('?p=-3')).toBe(13);
    expect(playlistFromSearch('?p=1.5')).toBe(13);
    expect(playlistFromSearch('?p=')).toBe(13);
  });
});

describe('searchFor', () => {
  it('leaves the default out', () => {
    expect(searchFor(13)).toBe('');
    expect(searchFor(10)).toBe('?p=10');
  });
});

describe('morePlaylists', () => {
  it('lists the playlists with data that have no tab, by id', () => {
    expect(morePlaylists([13, 0, 10, 27, 0, 11])).toEqual([
      { id: 0, name: 'Casual' },
      { id: 27, name: 'Hoops' },
    ]);
  });

  it('is empty when only the main three have data', () => {
    expect(morePlaylists([10, 11, 13])).toEqual([]);
  });
});
