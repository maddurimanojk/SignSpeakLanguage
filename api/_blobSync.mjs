import { get, put } from '@vercel/blob';

const memoryStore = (globalThis.__signspeakSyncStore ??= new Map());

export function hasBlobToken() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

export async function readJsonState(pathname, fallbackValue) {
  if (hasBlobToken()) {
    try {
      const result = await get(pathname, { access: 'private', useCache: false });
      if (result && result.statusCode === 200 && result.stream) {
        const text = await new Response(result.stream).text();
        if (text && text.trim()) {
          return { data: JSON.parse(text), storageMode: 'vercel_blob' };
        }
      }
    } catch (err) {
      // Missing blob or transient error falls back cleanly
      if (err?.name !== 'BlobNotFoundError') {
        console.warn('[BlobSync] read error:', err?.message || err);
      }
    }
    return { data: structuredClone(fallbackValue), storageMode: 'vercel_blob' };
  }

  const cached = memoryStore.get(pathname);
  return {
    data: cached ? structuredClone(cached) : structuredClone(fallbackValue),
    storageMode: 'memory',
  };
}

export async function writeJsonState(pathname, payload) {
  if (hasBlobToken()) {
    await put(pathname, JSON.stringify(payload), {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
    });
    return 'vercel_blob';
  }
  memoryStore.set(pathname, structuredClone(payload));
  return 'memory';
}

export function setCorsHeaders(res, methods = 'GET, POST, DELETE, OPTIONS') {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
}
