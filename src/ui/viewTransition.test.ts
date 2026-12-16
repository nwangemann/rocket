import { describe, expect, it, vi } from 'vitest';
import { canTransition, transition } from './viewTransition.ts';

describe('canTransition', () => {
  it('needs the API and no request for reduced motion', () => {
    const withApi = { startViewTransition: () => ({}) } as unknown as Document;
    expect(canTransition(withApi, false)).toBe(true);
    expect(canTransition(withApi, true)).toBe(false);
    expect(canTransition({} as Document, false)).toBe(false);
  });
});

describe('transition', () => {
  it('runs the change and handles the rejections of a skipped transition', () => {
    const ready = { catch: vi.fn<(handler: () => void) => void>() };
    const finished = { catch: vi.fn<(handler: () => void) => void>() };
    const update = vi.fn<() => void>();
    const doc = {
      startViewTransition: (run: () => void) => {
        run();
        return { ready, finished };
      },
    } as unknown as Document;
    transition(update, doc);
    expect(update).toHaveBeenCalledOnce();
    expect(ready.catch).toHaveBeenCalledOnce();
    expect(finished.catch).toHaveBeenCalledOnce();
  });
});
