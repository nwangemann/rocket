import { useCallback, useEffect, useState } from 'react';
import { getStatus } from '../api.ts';
import type { Status } from '../core/api/types.ts';

const IDLE_REFRESH_MS = 10 * 60 * 1000;
const PENDING_POLL_MS = 3000;

/**
 * Reads `/status` on load and every 10 minutes, and every 3 seconds while a sync is pending
 * (so a sync that lands shows up quickly).
 */
export function useStatus(): {
  status: Status | null;
  loadError: string | null;
  refresh: () => Promise<void>;
} {
  const [status, setStatus] = useState<Status | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setStatus(await getStatus());
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const id = setInterval(() => void refresh(), IDLE_REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [refresh]);

  const pending = status?.pending === true;
  useEffect(() => {
    if (!pending) return;
    const id = setInterval(() => void refresh(), PENDING_POLL_MS);
    return () => clearInterval(id);
  }, [pending, refresh]);

  return { status, loadError, refresh };
}

/** The current time, refreshed every 30 seconds, for "synced 3 h ago" text. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
