import { BackendHealthResponse, PredictionResponse } from '../types';

export const LOCALHOST_BACKEND_URL = 'http://127.0.0.1:8000';
export const ONLINE_BACKEND_URL = 'https://signspeak-ai-api.onrender.com';
const DEFAULT_BACKEND_URL = import.meta.env.VITE_API_URL || LOCALHOST_BACKEND_URL;

export function isLocalBackendUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(url.trim());
}

export function getBackendUrl(): string {
  const saved = localStorage.getItem('signspeak_backend_url');
  if (saved && saved.trim().length > 0) {
    return saved.trim().replace(/\/+$/, '');
  }
  return DEFAULT_BACKEND_URL.replace(/\/+$/, '');
}

export function setBackendUrl(url: string): void {
  localStorage.setItem('signspeak_backend_url', url.trim().replace(/\/+$/, ''));
}

export function isInternetOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

export async function fetchBackendHealth(
  urlOverride?: string
): Promise<{ isAvailable: boolean; info: BackendHealthResponse | null; error?: string; latencyMs?: number; activeUrl?: string }> {
  const primary = (urlOverride || getBackendUrl()).replace(/\/+$/, '');

  if (!isLocalBackendUrl(primary) && !isInternetOnline()) {
    return {
      isAvailable: false,
      info: null,
      error: 'Internet connection required to connect to Online Cloud backend.',
    };
  }

  const candidates = isLocalBackendUrl(primary)
    ? Array.from(new Set([primary, 'http://127.0.0.1:8000', 'http://localhost:8000']))
    : [primary];

  const probeUrl = async (url: string) => {
    const controller = new AbortController();
    const timeoutMs = isLocalBackendUrl(url) ? 1500 : 6000;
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
        return { url, data, latencyMs };
      }
      throw new Error(`HTTP ${response.status}`);
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  };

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
    const fastest = await firstFulfilled(candidates.map(probeUrl));
    if (!urlOverride || isLocalBackendUrl(urlOverride)) {
      setBackendUrl(fastest.url);
    }
    return {
      isAvailable: true,
      info: fastest.data,
      latencyMs: fastest.latencyMs,
      activeUrl: fastest.url,
    };
  } catch {
    return {
      isAvailable: false,
      info: null,
      error: `Unable to reach AI server at ${primary}.`,
    };
  }
}

export async function predictLandmarks(landmarks: number[][], urlOverride?: string): Promise<PredictionResponse | null> {
  const targetUrl = (urlOverride || getBackendUrl()).replace(/\/+$/, '');
  if (!isLocalBackendUrl(targetUrl) && !isInternetOnline()) {
    throw new Error('Internet connection required for Online Cloud translation.');
  }

  try {
    const response = await fetch(`${targetUrl}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ landmarks, timestamp: new Date().toISOString() }),
    });

    if (response.ok) {
      return await response.json();
    }
    return null;
  } catch (err) {
    console.error('API Prediction error:', err);
    return null;
  }
}

export async function predictSequence(sequence: number[][][], urlOverride?: string): Promise<PredictionResponse | null> {
  const targetUrl = (urlOverride || getBackendUrl()).replace(/\/+$/, '');
  if (!isLocalBackendUrl(targetUrl) && !isInternetOnline()) {
    throw new Error('Internet connection required for Online Cloud translation.');
  }

  try {
    const response = await fetch(`${targetUrl}/predict/sequence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sequence, timestamp: new Date().toISOString() }),
    });

    if (response.ok) {
      return await response.json();
    }
    return null;
  } catch (err) {
    console.error('API Sequence Prediction error:', err);
    return null;
  }
}

export async function predictImage(imageBase64: string, urlOverride?: string): Promise<PredictionResponse | null> {
  const targetUrl = (urlOverride || getBackendUrl()).replace(/\/+$/, '');
  if (!isLocalBackendUrl(targetUrl) && !isInternetOnline()) {
    throw new Error('Internet connection required for Online Cloud translation.');
  }

  try {
    const response = await fetch(`${targetUrl}/predict/image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: imageBase64, timestamp: new Date().toISOString() }),
    });

    if (response.ok) {
      return await response.json();
    }
    return null;
  } catch (err) {
    console.error('API Image Prediction error:', err);
    return null;
  }
}
