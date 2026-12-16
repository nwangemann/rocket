// Typed fetch helpers for the local API (design section 8).

import type {
  LifetimeDay,
  Overview,
  SeriesResponse,
  Status,
  SyncRecord,
} from './core/api/types.ts';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch {
    throw new ApiError(0, 'Cannot reach the Rocket server. Start it with npm start.');
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `The server answered ${response.status}`;
    throw new ApiError(response.status, message);
  }
  return body as T;
}

export const getStatus = () => request<Status>('/status');

export const getSyncs = () => request<SyncRecord[]>('/syncs');

export const getOverview = () => request<Overview>('/overview');

export const getLifetime = () => request<LifetimeDay[]>('/lifetime');

export const getSeries = (playlistId: number) =>
  request<SeriesResponse>(`/series?playlist=${playlistId}`);

export const startSync = () => request<{ url: string }>('/sync/start', { method: 'POST' });

type ImportResult = {
  ok: true;
  syncId: number;
  points: number;
  seasons: number;
  duplicate?: true;
};

/** Sends the text of a downloaded `rocket-sync-*.json` file to the server. */
export function importPayload(text: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return Promise.reject(new ApiError(400, 'That file is not valid JSON.'));
  }
  return request<ImportResult>('/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(parsed),
  });
}
