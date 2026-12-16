import { describe, expect, it } from 'vitest';
import { shortcutFor } from './shortcuts.ts';

const press = (key: string, extra: Partial<Parameters<typeof shortcutFor>[0]> = {}) =>
  shortcutFor({ key, ctrlKey: false, metaKey: false, altKey: false, target: null, ...extra });

describe('shortcutFor', () => {
  it('maps C to compare, in either case', () => {
    expect(press('c')).toBe('compare');
    expect(press('C')).toBe('compare');
  });

  it('ignores other keys and modified keys', () => {
    expect(press('x')).toBeNull();
    expect(press('c', { metaKey: true })).toBeNull();
    expect(press('c', { ctrlKey: true })).toBeNull();
    expect(press('c', { altKey: true })).toBeNull();
  });

  it('leaves text fields alone but not toggles', () => {
    expect(press('c', { target: { tagName: 'SELECT' } })).toBeNull();
    expect(press('c', { target: { tagName: 'INPUT' } })).toBeNull();
    expect(press('c', { target: { tagName: 'DIV', isContentEditable: true } })).toBeNull();
    expect(press('c', { target: { tagName: 'BUTTON' } })).toBe('compare');
    expect(press('c', { target: { tagName: 'INPUT', type: 'checkbox' } as never })).toBe('compare');
  });
});
