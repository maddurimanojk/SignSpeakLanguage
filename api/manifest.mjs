import { readJsonState, writeJsonState, setCorsHeaders } from './_blobSync.mjs';

const MANIFEST_PATH = 'sync/live-manifest.json';

const DEFAULT_MANIFEST = {
  version: '1.0.17',
  appRevision: 17,
  syncSource: 'vercel',
  cloudUrl: 'https://sign-speak-language.vercel.app',
  cloudApiUrl: 'https://sign-speak-language.vercel.app/api',
  apkDownloadUrl:
    'https://github.com/maddurimanojk/SignSpeakLanguage/releases/latest/download/SignSpeak-Expo.apk',
  expoUrl: 'exp://127.0.0.1:8081',
  signCount: 200,
  wirelessSyncEnabled: true,
  message: 'Wireless Cloud & Localhost Sync Ready',
  updatedBy: 'developer',
  updatedAt: new Date().toISOString(),
};

export default async function handler(req, res) {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const { data: current, storageMode } = await readJsonState(MANIFEST_PATH, DEFAULT_MANIFEST);

    if (req.method === 'GET') {
      return res.status(200).json({
        status: 'ok',
        storage_mode: storageMode,
        ...DEFAULT_MANIFEST,
        ...current,
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      const nextManifest = {
        ...DEFAULT_MANIFEST,
        ...current,
        ...body,
        appRevision:
          typeof body.appRevision === 'number'
            ? body.appRevision
            : Number(current.appRevision || 17) + 1,
        updatedAt: new Date().toISOString(),
      };
      const savedMode = await writeJsonState(MANIFEST_PATH, nextManifest);
      return res.status(200).json({
        status: 'ok',
        synced: true,
        storage_mode: savedMode,
        ...nextManifest,
      });
    }

    return res.status(405).json({ detail: 'Method not allowed' });
  } catch (err) {
    console.error('[api/manifest] error:', err);
    return res.status(500).json({ detail: err?.message || 'Manifest error' });
  }
}
