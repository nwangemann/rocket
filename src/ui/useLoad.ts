import { useEffect, useEffectEvent, useState } from 'react';

export type Loaded<T> =
  { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: T };

type Result<T> = { key: string; outcome: Exclude<Loaded<T>, { state: 'loading' }> };

/**
 * Runs `load` whenever `key` changes and returns its result. While the result on screen belongs
 * to an older key the state is `loading`, so a slow answer never shows under the wrong playlist.
 */
export function useLoad<T>(key: string, load: () => Promise<T>): Loaded<T> {
  const [result, setResult] = useState<Result<T> | null>(null);
  // `load` is rebuilt every render, so the effect reads the latest one without depending on it.
  const start = useEffectEvent(load);

  useEffect(() => {
    let current = true;
    start().then(
      (data) => {
        if (current) setResult({ key, outcome: { state: 'ready', data } });
      },
      (failure: unknown) => {
        const message = failure instanceof Error ? failure.message : String(failure);
        if (current) setResult({ key, outcome: { state: 'error', message } });
      },
    );
    return () => {
      current = false;
    };
    // The key says when the data is a different request.
  }, [key]);

  return result && result.key === key ? result.outcome : { state: 'loading' };
}
