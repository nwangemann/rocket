import { describe, expect, it } from 'vitest';
import { SHORTCUT_LIST, shortcutFor } from './shortcuts.ts';

const press = (key: string, extra: Partial<Parameters<typeof shortcutFor>[0]> = {}) =>
  shortcutFor({ key, ctrlKey: false, metaKey: false, altKey: false, target: null, ...extra });

describe('shortcutFor', () => {
  it('maps 1, 2 and 3 to the main playlists', () => {
    expect(press('1')).toEqual({ type: 'playlist', id: 10 });
    expect(press('2')).toEqual({ type: 'playlist', id: 11 });
    expect(press('3')).toEqual({ type: 'playlist', id: 13 });
  });

  it('maps L, W and M to the chart modes, in either case', () => {
    expect(press('l')).toEqual({ type: 'mode', mode: 'line' });
    expect(press('W')).toEqual({ type: 'mode', mode: 'week' });
    expect(press('m')).toEqual({ type: 'mode', mode: 'month' });
  });

  it('maps C to compare and ? to the list', () => {
    expect(press('c')).toEqual({ type: 'compare' });
    expect(press('C')).toEqual({ type: 'compare' });
    expect(press('?')).toEqual({ type: 'help' });
  });

  it('ignores other keys and modified keys', () => {
    expect(press('x')).toBeNull();
    expect(press('4')).toBeNull();
    expect(press('c', { metaKey: true })).toBeNull();
    expect(press('c', { ctrlKey: true })).toBeNull();
    expect(press('c', { altKey: true })).toBeNull();
  });

  it('leaves text fields alone but not toggles', () => {
    expect(press('c', { target: { tagName: 'SELECT' } })).toBeNull();
    expect(press('c', { target: { tagName: 'INPUT' } })).toBeNull();
    expect(press('c', { target: { tagName: 'DIV', isContentEditable: true } })).toBeNull();
    expect(press('c', { target: { tagName: 'BUTTON' } })).toEqual({ type: 'compare' });
    expect(press('c', { target: { tagName: 'INPUT', type: 'checkbox' } })).toEqual({
      type: 'compare',
    });
  });
});

describe('SHORTCUT_LIST', () => {
  it('lists only keys that do something, apart from Esc', () => {
    for (const { keys } of SHORTCUT_LIST)
      for (const key of keys) if (key !== 'Esc') expect(press(key)).not.toBeNull();
  });
});
