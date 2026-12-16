import { describe, expect, it, vi } from 'vitest';
import { canTransition, settleWithin, transition } from './viewTransition.ts';

describe('canTransition', () => {
  it('needs the API and no request for reduced motion', () => {
    const withApi = { startViewTransition: () => ({}) } as unknown as Document;
    expect(canTransition(withApi, false)).toBe(true);
    expect(canTransition(withApi, true)).toBe(false);
    expect(canTransition({} as Document, false)).toBe(false);
  });
});

describe('settleWithin', () => {
  it('resolves with the promise, or at the limit when it never does', async () => {
    vi.useFakeTimers();
    let first = false;
    void settleWithin(Promise.resolve(), 1000).then(() => (first = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(first).toBe(true);

    let second = false;
    void settleWithin(new Promise<void>(noop), 1000).then(() => (second = true));
    await vi.advanceTimersByTimeAsync(999);
    expect(second).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(second).toBe(true);
    vi.useRealTimers();
  });
});

const noop = () => {};

describe('transition', () => {
  it('applies the change inside the transition and waits for finish', async () => {
    let finish: () => void = noop;
    const order: string[] = [];
    const doc = {
      startViewTransition: (update: () => Promise<void>) => {
        order.push('start');
        void update().then(() => order.push('settled'));
      },
    } as unknown as Document;
    transition(
      () => order.push('update'),
      (done) => (finish = done),
      1500,
      doc,
    );
    expect(order).toEqual(['start', 'update']);
    finish();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(order).toEqual(['start', 'update', 'settled']);
  });
});
