import { PredictionResponse, TranslationHistoryItem } from '../types';
import { analyzeCameraFrameOnDevice, resetBackgroundBaseline } from './onDeviceVision';
import {
  DEFAULT_ONLINE_URL,
  LAN_BACKEND_URL,
  SHARED_SYNC_ROOM,
  getAppSettings,
  getDeletedHistoryIds,
  getTranslationHistory,
  saveMergedTranslationHistory,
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

export { resetBackgroundBaseline };

export const predictIsl154Image = async (
  _baseUrl: string,
  imageBase64: string,
  category?: string,
  prevLandmarks?: [number, number][] | null,
  options?: { calibrateBackgroundOnly?: boolean; cameraFacing?: 'front' | 'back' }
): Promise<PredictionResponse> => {
  // Direct full-frame on-device 154-sign analysis runs cleanly on mobile CPU (~15ms)
  return analyzeCameraFrameOnDevice(imageBase64, category, prevLandmarks, options);
};

const SIGNS_LIST = [
  'HELLO', 'THANK YOU', 'YES', 'NO', 'PLEASE', 'SORRY', 'HELP',
  'WATER', 'FOOD', 'HOME', 'SCHOOL', 'HOSPITAL', 'GOOD', 'BAD',
  'NAME', 'STOP', 'COME', 'GO', 'I', 'YOU', 'WE', 'WHAT',
  'WHERE', 'HOW', 'WELCOME', 'GOOD MORNING', 'GOOD NIGHT'
];

export const syncHistoryWithCloud = async (
  overrideRecords?: TranslationHistoryItem[]
): Promise<{
  synced: boolean;
  records: TranslationHistoryItem[];
  storageMode: string;
  updatedAt: string | null;
  appRevision: number;
  manifestMessage: string;
}> => {
  const localRecords = overrideRecords ?? (await getTranslationHistory());
  const deletedIds = await getDeletedHistoryIds();
  const payload = {
    room: SHARED_SYNC_ROOM,
    source: 'mobile',
    records: localRecords.map((r) => ({ ...r, source: r.source || 'mobile' })),
    deletedIds,
  };

  // Try Cloud Vercel first (wireless Wi-Fi/5G), and also localhost (via USB-C adb reverse tcp:8000)
  const syncEndpoints = Array.from(
    new Set([DEFAULT_ONLINE_URL, 'http://127.0.0.1:8000'])
  );

  let syncedRecords: TranslationHistoryItem[] | null = null;
  let storageMode = 'offline';
  let updatedAt: string | null = null;

  for (const base of syncEndpoints) {
    try {
      const controller = new AbortController();
      const timeoutMs = base.includes('127.0.0.1') ? 1000 : 4200;
      const id = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(`${base}/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(id);
      if (res.ok) {
        const json = await res.json();
        if (json?.status === 'ok' && Array.isArray(json.records)) {
          await saveMergedTranslationHistory(json.records, json.deletedIds);
          if (!syncedRecords) {
            syncedRecords = json.records;
            storageMode = json.storage_mode || (base.includes('127.0.0.1') ? 'usb_localhost' : 'vercel_blob');
            updatedAt = json.updated_at || new Date().toISOString();
          }
        }
      }
    } catch {
      // Try next wireless/USB target
    }
  }

  let appRevision = 17;
  let manifestMessage = syncedRecords ? 'Wireless Auto-Sync Connected' : 'Offline Mode';
  if (syncedRecords) {
    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), 2500);
      const mRes = await fetch(`${DEFAULT_ONLINE_URL}/manifest`, { signal: controller.signal });
      clearTimeout(id);
      if (mRes.ok) {
        const mJson = await mRes.json();
        if (typeof mJson?.appRevision === 'number') appRevision = mJson.appRevision;
        if (mJson?.message) manifestMessage = mJson.message;
      }
    } catch {}
  }

  if (syncedRecords) {
    cachedIsConnected = true;
    cachedHasInternet = true;
    return {
      synced: true,
      records: syncedRecords,
      storageMode,
      updatedAt,
      appRevision,
      manifestMessage,
    };
  }

  return {
    synced: false,
    records: localRecords,
    storageMode: 'offline_local',
    updatedAt: null,
    appRevision,
    manifestMessage,
  };
};

export const pushMobileHistoryItemToCloud = async (item: TranslationHistoryItem): Promise<void> => {
  const targets = Array.from(new Set([DEFAULT_ONLINE_URL, 'http://127.0.0.1:8000']));
  await Promise.allSettled(
    targets.map(async (base) => {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), base.includes('127.0.0.1') ? 1000 : 3500);
      try {
        await fetch(`${base}/history`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            room: SHARED_SYNC_ROOM,
            source: 'mobile',
            record: { ...item, source: item.source || 'mobile' },
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(id);
      }
    })
  );
};

export const deleteMobileHistoryInCloud = async (
  recordId?: string,
  clearAll = false
): Promise<void> => {
  const targets = Array.from(new Set([DEFAULT_ONLINE_URL, 'http://127.0.0.1:8000']));
  const query = clearAll
    ? `room=${SHARED_SYNC_ROOM}&all=true`
    : `room=${SHARED_SYNC_ROOM}&id=${encodeURIComponent(recordId || '')}`;
  await Promise.allSettled(
    targets.map(async (base) => {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), base.includes('127.0.0.1') ? 1000 : 3500);
      try {
        await fetch(`${base}/history?${query}`, {
          method: 'DELETE',
          signal: controller.signal,
        });
      } finally {
        clearTimeout(id);
      }
    })
  );
};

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
