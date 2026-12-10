import { PredictionResponse } from '../types';
import {
  DEFAULT_ONLINE_URL,
  LAN_BACKEND_URL,
  getAppSettings,
  sanitizeMobileBackendUrl,
  saveAppSettings,
} from './storage';

const LIVE_DISCOVERY_URL =
  'https://raw.githubusercontent.com/maddurimanojk/SignSpeakLanguage/main/web/public/live-backend.json';

let cachedOnlineUrl = DEFAULT_ONLINE_URL;
let cachedIsConnected = false;
let cachedHasInternet = true;

export const getActiveBackendState = () => ({
  url: cachedOnlineUrl,
  isConnected: cachedIsConnected,
  hasInternet: cachedHasInternet,
});

export const checkInternetAccess = async (timeoutMs = 2000): Promise<boolean> => {
  const probeUrls = [
    'https://clients3.google.com/generate_204',
    'https://1.1.1.1/cdn-cgi/trace',
  ];
  for (const url of probeUrls) {
    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store', signal: controller.signal });
      clearTimeout(id);
      if (res.status >= 200 && res.status < 500) {
        return true;
      }
    } catch {
      // Try next probe
    }
  }
  return false;
};

const probeHealthEndpoint = async (
  url: string,
  timeoutMs = 3500
): Promise<{ ok: boolean; url: string; info?: any }> => {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) return { ok: false, url: clean };
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${clean}/health`, { signal: controller.signal });
    clearTimeout(id);
    if (res.ok) {
      const data = await res.json();
      return { ok: true, url: clean, info: data };
    }
    return { ok: false, url: clean };
  } catch {
    return { ok: false, url: clean };
  }
};

export const checkBackendHealth = async (
  baseUrl?: string
): Promise<{ isAvailable: boolean; hasInternet: boolean; info?: any; activeUrl?: string }> => {
  const stored = await getAppSettings();
  const primary = sanitizeMobileBackendUrl(baseUrl || stored.backendUrl);

  const candidates = Array.from(
    new Set([primary, DEFAULT_ONLINE_URL, LAN_BACKEND_URL])
  );

  // Try preferred URL first
  const direct = await probeHealthEndpoint(primary, 3500);
  if (direct.ok) {
    cachedOnlineUrl = direct.url;
    cachedIsConnected = true;
    cachedHasInternet = true;
    return { isAvailable: true, hasInternet: true, info: direct.info, activeUrl: direct.url };
  }

  // Probe remaining online/LAN candidates
  for (const cand of candidates.slice(1)) {
    const timeout = cand.startsWith('http://192.168.') ? 1800 : 3500;
    const res = await probeHealthEndpoint(cand, timeout);
    if (res.ok) {
      cachedOnlineUrl = res.url;
      cachedIsConnected = true;
      cachedHasInternet = true;
      await saveAppSettings({ backendUrl: res.url, isDemoMode: false });
      return { isAvailable: true, hasInternet: true, info: res.info, activeUrl: res.url };
    }
  }

  // Auto-discover latest live tunnel from GitHub raw config if tunnel rotated
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${LIVE_DISCOVERY_URL}?t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(id);
    if (res.ok) {
      cachedHasInternet = true;
      const payload = await res.json();
      const discovered = (payload?.backendUrl || '').trim().replace(/\/+$/, '');
      if (discovered && discovered.startsWith('https://')) {
        const probe = await probeHealthEndpoint(discovered, 4000);
        if (probe.ok) {
          cachedOnlineUrl = probe.url;
          cachedIsConnected = true;
          await saveAppSettings({ backendUrl: probe.url, isDemoMode: false });
          return { isAvailable: true, hasInternet: true, info: probe.info, activeUrl: probe.url };
        }
      }
    }
  } catch {
    // Check general internet connectivity accurately when backend is offline
  }

  const netUp = await checkInternetAccess();
  cachedHasInternet = netUp;
  cachedIsConnected = false;
  return { isAvailable: false, hasInternet: netUp, activeUrl: primary };
};

export const predictLandmarkFrame = async (
  baseUrl: string,
  landmarks: number[]
): Promise<PredictionResponse> => {
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${baseUrl}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ landmarks, timestamp: new Date().toISOString() }),
      signal: controller.signal,
    });
    clearTimeout(id);
    if (res.ok) {
      return await res.json();
    }
    throw new Error(`HTTP Error ${res.status}`);
  } catch (e) {
    // Client-side fallback prediction for offline / mobile demo mode
    return generateFallbackClientPrediction(landmarks);
  }
};

export const predictLandmarkSequence = async (
  baseUrl: string,
  sequence: number[][]
): Promise<PredictionResponse> => {
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${baseUrl}/predict/sequence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sequence, timestamp: new Date().toISOString() }),
      signal: controller.signal,
    });
    clearTimeout(id);
    if (res.ok) {
      return await res.json();
    }
    throw new Error(`HTTP Error ${res.status}`);
  } catch (e) {
    return generateFallbackClientPrediction(sequence[sequence.length - 1] || []);
  }
};

export const predictIsl154Image = async (
  baseUrl: string,
  imageBase64: string,
  category?: string,
  prevLandmarks?: [number, number][] | null
): Promise<PredictionResponse> => {
  const targetUrl = (baseUrl || cachedOnlineUrl || DEFAULT_ONLINE_URL).trim().replace(/\/+$/, '');
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${targetUrl}/predict/isl154/image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: imageBase64,
        category: category && category !== 'All' ? category : undefined,
        prev_landmarks: prevLandmarks || undefined,
        timestamp: new Date().toISOString(),
      }),
      signal: controller.signal,
    });
    clearTimeout(id);
    if (res.ok) {
      const data = await res.json();
      return {
        ...data,
        timestamp: data.timestamp || new Date().toISOString(),
      };
    }
    throw new Error(`HTTP ${res.status}`);
  } catch {
    return {
      sign: 'NO_HAND_DETECTED',
      confidence: 0,
      timestamp: new Date().toISOString(),
      is_valid: false,
      hand_detected: false,
      inference_mode: 'OFFLINE',
      message: 'Turn on internet and tap Net badge to connect live 154-sign recognition.',
    };
  }
};

const SIGNS_LIST = [
  'HELLO', 'THANK YOU', 'YES', 'NO', 'PLEASE', 'SORRY', 'HELP',
  'WATER', 'FOOD', 'HOME', 'SCHOOL', 'HOSPITAL', 'GOOD', 'BAD',
  'NAME', 'STOP', 'COME', 'GO', 'I', 'YOU', 'WE', 'WHAT',
  'WHERE', 'HOW', 'WELCOME', 'GOOD MORNING', 'GOOD NIGHT'
];

function generateFallbackClientPrediction(landmarks: number[]): PredictionResponse {
  if (!landmarks || landmarks.length === 0) {
    return {
      sign: 'NO_HAND_DETECTED',
      confidence: 0,
      timestamp: new Date().toISOString(),
      is_valid: false,
      inference_mode: 'DEMO_MOCK',
    };
  }

  const sum = landmarks.reduce((acc, v) => acc + Math.abs(v), 0);
  const idx = Math.floor(sum * 100) % SIGNS_LIST.length;
  const sign = SIGNS_LIST[idx];
  const conf = Math.min(0.98, Math.max(0.72, 0.85 + ((sum * 10) % 0.12)));

  return {
    sign,
    confidence: Math.round(conf * 100) / 100,
    timestamp: new Date().toISOString(),
    is_valid: true,
    inference_mode: 'DEMO_MOCK',
  };
}
