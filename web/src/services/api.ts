import { BackendHealthResponse, PredictionResponse, TranslationRecord } from '../types';

export const SHARED_SYNC_ROOM = 'signspeak-shared';

export function detectWebSource(): 'localhost' | 'vercel' {
  if (typeof window !== 'undefined' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(window.location.origin)) {
    return 'localhost';
  }
  return 'vercel';
}

export const LOCALHOST_BACKEND_URL = 'http://127.0.0.1:8000';
const ACTIVE_TUNNEL_URL = 'https://sign-speak-language.vercel.app/api';
const LIVE_DISCOVERY_URL =
  'https://raw.githubusercontent.com/maddurimanojk/SignSpeakLanguage/main/web/public/live-backend.json';

function isTemporaryTunnelUrl(url: string): boolean {
  return /\.trycloudflare\.com/i.test(url);
}

function isStaticFrontendHost(): boolean {
  if (typeof window === 'undefined' || !window.location?.hostname) return false;
  const host = window.location.hostname;
  return host.endsWith('.vercel.app') || host.endsWith('.github.io');
}

function resolveOnlineBackendUrl(): string {
  const envUrl = (import.meta.env.VITE_ONLINE_API_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && !isTemporaryTunnelUrl(envUrl)) {
    return envUrl;
  }
  if (
    typeof window !== 'undefined' &&
    window.location?.origin &&
    window.location.protocol.startsWith('http') &&
    !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(window.location.origin) &&
    !isStaticFrontendHost()
  ) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return ACTIVE_TUNNEL_URL;
}

export let ONLINE_BACKEND_URL = resolveOnlineBackendUrl();

const DEAD_LEGACY_HOSTS = ['signspeak-ai-api.onrender.com'];

export function isLocalBackendUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(url.trim());
}

export function sanitizeBackendUrl(url: string): string {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) return ONLINE_BACKEND_URL;
  if (DEAD_LEGACY_HOSTS.some((dead) => clean.includes(dead))) {
    return ONLINE_BACKEND_URL;
  }
  if (isTemporaryTunnelUrl(clean) && clean !== ACTIVE_TUNNEL_URL) {
    return ONLINE_BACKEND_URL;
  }
  if (
    typeof window !== 'undefined' &&
    isStaticFrontendHost() &&
    clean === window.location.origin.replace(/\/+$/, '')
  ) {
    return ONLINE_BACKEND_URL;
  }
  return clean;
}

function getRuntimeOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return ONLINE_BACKEND_URL;
}

const DEFAULT_BACKEND_URL = isStaticFrontendHost()
  ? ONLINE_BACKEND_URL
  : import.meta.env.VITE_API_URL && !isTemporaryTunnelUrl(import.meta.env.VITE_API_URL)
  ? import.meta.env.VITE_API_URL
  : typeof window !== 'undefined'
  ? getRuntimeOrigin()
  : ONLINE_BACKEND_URL;

export function getBackendUrl(): string {
  const saved = localStorage.getItem('signspeak_backend_url');
  if (saved && saved.trim().length > 0) {
    const clean = sanitizeBackendUrl(saved);
    if (clean !== saved) {
      localStorage.setItem('signspeak_backend_url', clean);
    }
    return clean;
  }
  return sanitizeBackendUrl(DEFAULT_BACKEND_URL);
}

export function setBackendUrl(url: string): void {
  localStorage.setItem('signspeak_backend_url', sanitizeBackendUrl(url));
}

export function isInternetOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

export async function fetchBackendHealth(
  urlOverride?: string
): Promise<{ isAvailable: boolean; info: BackendHealthResponse | null; error?: string; latencyMs?: number; activeUrl?: string }> {
  // Strictly stay offline whenever network is unavailable
  if (!isInternetOnline()) {
    return {
      isAvailable: false,
      info: null,
      error: 'Offline: No network/internet connection available.',
    };
  }

  const rawPrimary = urlOverride || getBackendUrl();
  const primary = sanitizeBackendUrl(rawPrimary);
  const origin = getRuntimeOrigin();

  const candidates = isLocalBackendUrl(primary)
    ? Array.from(new Set([primary, origin, LOCALHOST_BACKEND_URL, ONLINE_BACKEND_URL]))
    : isStaticFrontendHost()
    ? Array.from(new Set([primary, ONLINE_BACKEND_URL]))
    : Array.from(new Set([primary, ONLINE_BACKEND_URL, origin]));

  const probeUrl = async (url: string) => {
    const controller = new AbortController();
    const timeoutMs = isLocalBackendUrl(url) ? 1800 : 5000;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const start = performance.now();

    try {
      const response = await fetch(`${url}/health`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const latencyMs = Math.round(performance.now() - start);
      if (response.ok) {
        const data: BackendHealthResponse = await response.json();
        if (data.public_url) {
          ONLINE_BACKEND_URL = data.public_url.replace(/\/+$/, '');
        }
        return { url, data, latencyMs };
      }
      throw new Error(`HTTP ${response.status}`);
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  };

  try {
    const fastest = await probeUrl(primary);
    setBackendUrl(fastest.url);
    return {
      isAvailable: true,
      info: fastest.data,
      latencyMs: fastest.latencyMs,
      activeUrl: fastest.url,
    };
  } catch {
    if (!isInternetOnline()) {
      return {
        isAvailable: false,
        info: null,
        error: 'Offline: Network disconnected.',
      };
    }

    const firstFulfilled = <T,>(promises: Promise<T>[]): Promise<T> =>
      new Promise((resolve, reject) => {
        let rejections = 0;
        promises.forEach((p) =>
          p.then(resolve).catch(() => {
            rejections += 1;
            if (rejections === promises.length) reject(new Error('All probes failed'));
          })
        );
      });

    try {
      const fallback = await firstFulfilled(candidates.map(probeUrl));
      setBackendUrl(fallback.url);
      return {
        isAvailable: true,
        info: fallback.data,
        latencyMs: fallback.latencyMs,
        activeUrl: fallback.url,
      };
    } catch {
      try {
        const res = await fetch(`${LIVE_DISCOVERY_URL}?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const payload = await res.json();
          const discoveredUrl = (payload?.backendUrl || '').trim().replace(/\/+$/, '');
          if (discoveredUrl && discoveredUrl.startsWith('https://')) {
            const liveProbe = await probeUrl(discoveredUrl);
            ONLINE_BACKEND_URL = discoveredUrl;
            setBackendUrl(liveProbe.url);
            return {
              isAvailable: true,
              info: liveProbe.data,
              latencyMs: liveProbe.latencyMs,
              activeUrl: liveProbe.url,
            };
          }
        }
      } catch {
        // Ignore discovery network failure
      }
      return {
        isAvailable: false,
        info: null,
        error: `Unable to reach AI server at ${primary}. Check internet connection.`,
      };
    }
  }
}

async function fetchJsonWithTimeout<T>(
  url: string,
  options: RequestInit,
  timeoutMs = 3200
): Promise<T | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutId);
    if (response.ok) return (await response.json()) as T;
    return null;
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

export async function predictLandmarks(landmarks: number[][], urlOverride?: string): Promise<PredictionResponse | null> {
  if (!isInternetOnline()) return null;
  const targetUrl = sanitizeBackendUrl(urlOverride || getBackendUrl());
  return fetchJsonWithTimeout<PredictionResponse>(
    `${targetUrl}/predict`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ landmarks, timestamp: new Date().toISOString() }),
    },
    2800
  );
}

export async function predictSequence(sequence: number[][][], urlOverride?: string): Promise<PredictionResponse | null> {
  if (!isInternetOnline()) return null;
  const targetUrl = sanitizeBackendUrl(urlOverride || getBackendUrl());
  return fetchJsonWithTimeout<PredictionResponse>(
    `${targetUrl}/predict/sequence`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sequence, timestamp: new Date().toISOString() }),
    },
    3200
  );
}

export async function predictImage(imageBase64: string, urlOverride?: string): Promise<PredictionResponse | null> {
  if (!isInternetOnline()) return null;
  const targetUrl = sanitizeBackendUrl(urlOverride || getBackendUrl());
  return fetchJsonWithTimeout<PredictionResponse>(
    `${targetUrl}/predict/image`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: imageBase64, timestamp: new Date().toISOString() }),
    },
    3200
  );
}

export async function pushPhoneCameraFrame(
  imageBase64: string,
  urlOverride?: string
): Promise<{ status: string; frame_id: number; prediction: PredictionResponse } | null> {
  if (!isInternetOnline()) return null;
  const targetUrl = sanitizeBackendUrl(urlOverride || getBackendUrl());
  return fetchJsonWithTimeout<{ status: string; frame_id: number; prediction: PredictionResponse }>(
    `${targetUrl}/camera/push`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: imageBase64, source: 'phone' }),
    },
    2800
  );
}

export async function fetchLatestPhoneCameraFrame(
  urlOverride?: string
): Promise<{ active: boolean; frame_id: number; image: string; prediction: PredictionResponse | null } | null> {
  if (!isInternetOnline()) return null;
  const targetUrl = sanitizeBackendUrl(urlOverride || getBackendUrl());
  return fetchJsonWithTimeout<{ active: boolean; frame_id: number; image: string; prediction: PredictionResponse | null }>(
    `${targetUrl}/camera/latest`,
    { method: 'GET' },
    2500
  );
}

export async function clearPhoneCameraFrame(urlOverride?: string): Promise<void> {
  if (!isInternetOnline()) return;
  const targetUrl = sanitizeBackendUrl(urlOverride || getBackendUrl());
  await fetchJsonWithTimeout(`${targetUrl}/camera/clear`, { method: 'POST' }, 2000);
}

export async function fetchDatasetSamplePrediction(
  index: number,
  urlOverride?: string
): Promise<(PredictionResponse & { expected_sign?: string; sample_file?: string; total_samples?: number }) | null> {
  if (!isInternetOnline()) return null;
  const targetUrl = sanitizeBackendUrl(urlOverride || getBackendUrl());
  return fetchJsonWithTimeout<
    PredictionResponse & { expected_sign?: string; sample_file?: string; total_samples?: number }
  >(`${targetUrl}/samples/sequence/${index}`, { method: 'GET' }, 3200);
}

export interface CloudHistorySyncResponse {
  status: string;
  synced?: boolean;
  room: string;
  storage_mode: string;
  count: number;
  records: TranslationRecord[];
  deletedIds?: string[];
  updated_at: string;
}

export interface LiveManifestResponse {
  status: string;
  version: string;
  appRevision: number;
  syncSource: string;
  cloudUrl: string;
  expoUrl?: string;
  apkDownloadUrl?: string;
  message?: string;
  updatedAt: string;
}

function getSyncTargets(): string[] {
  const targets = [ONLINE_BACKEND_URL];
  if (detectWebSource() === 'localhost') {
    targets.push(LOCALHOST_BACKEND_URL);
  }
  return Array.from(new Set(targets));
}

export async function syncHistoryWithCloud(
  localRecords: TranslationRecord[],
  deletedIds: string[] = []
): Promise<CloudHistorySyncResponse | null> {
  if (!isInternetOnline()) return null;
  const source = detectWebSource();
  const payload = {
    room: SHARED_SYNC_ROOM,
    source,
    records: localRecords.map((r) => ({ ...r, source: r.source || source })),
    deletedIds,
  };

  let primaryResult: CloudHistorySyncResponse | null = null;
  for (const base of getSyncTargets()) {
    const res = await fetchJsonWithTimeout<CloudHistorySyncResponse>(
      `${base}/history`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      4500
    );
    if (res && res.status === 'ok' && !primaryResult) {
      primaryResult = res;
    }
  }
  return primaryResult;
}

export async function pushSingleHistoryToCloud(
  record: TranslationRecord
): Promise<CloudHistorySyncResponse | null> {
  if (!isInternetOnline()) return null;
  const source = record.source || detectWebSource();
  let primaryResult: CloudHistorySyncResponse | null = null;
  for (const base of getSyncTargets()) {
    const res = await fetchJsonWithTimeout<CloudHistorySyncResponse>(
      `${base}/history`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          room: SHARED_SYNC_ROOM,
          source,
          record: { ...record, source },
        }),
      },
      4000
    );
    if (res && res.status === 'ok' && !primaryResult) {
      primaryResult = res;
    }
  }
  return primaryResult;
}

export async function deleteHistoryInCloud(
  id?: string,
  clearAll = false
): Promise<CloudHistorySyncResponse | null> {
  if (!isInternetOnline()) return null;
  const query = clearAll
    ? `room=${SHARED_SYNC_ROOM}&all=true`
    : `room=${SHARED_SYNC_ROOM}&id=${encodeURIComponent(id || '')}`;
  let primaryResult: CloudHistorySyncResponse | null = null;
  for (const base of getSyncTargets()) {
    const res = await fetchJsonWithTimeout<CloudHistorySyncResponse>(
      `${base}/history?${query}`,
      { method: 'DELETE' },
      4000
    );
    if (res && res.status === 'ok' && !primaryResult) {
      primaryResult = res;
    }
  }
  return primaryResult;
}

export async function fetchLiveManifest(): Promise<LiveManifestResponse | null> {
  if (!isInternetOnline()) return null;
  return fetchJsonWithTimeout<LiveManifestResponse>(
    `${ONLINE_BACKEND_URL}/manifest`,
    { method: 'GET' },
    3500
  );
}
