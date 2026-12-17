// Typed fetch helpers for the local API.

import type { SessionReport } from './core/analytics/sessionReport.ts';
import type { DashboardData, Status, SyncRecord } from './core/api/types.ts';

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

export const getDashboard = () => request<DashboardData>('/dashboard');

/** The session report of a past sync; null for the first sync or a failed one. */
export const getReport = (syncId: number) =>
  request<SessionReport | null>(`/report?sync=${syncId}`);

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
