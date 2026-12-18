import { readJsonState, writeJsonState, setCorsHeaders } from './_blobSync.mjs';

const DEFAULT_ROOM = 'signspeak-shared';
const MAX_RECORDS = 500;
const MAX_TOMBSTONES = 500;

function sanitizeRoom(raw) {
  const clean = String(raw || DEFAULT_ROOM)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  return clean || DEFAULT_ROOM;
}

function getBlobPath(room) {
  return `sync/history-${sanitizeRoom(room)}.json`;
}

function normalizeRecord(raw, fallbackSource = 'unknown') {
  if (!raw || typeof raw !== 'object') return null;
  const sentence = String(raw.sentence || raw.translation || '').trim();
  if (!sentence) return null;
  const id = String(raw.id || `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const dateTime = String(raw.dateTime || raw.createdAt || new Date().toISOString());
  return {
    id,
    userId: String(raw.userId || 'local_guest'),
    dateTime,
    sentence,
    confidence: typeof raw.confidence === 'number' ? raw.confidence : Number(raw.confidence) || 0.8,
    durationSeconds:
      typeof raw.durationSeconds === 'number' ? raw.durationSeconds : Number(raw.durationSeconds) || 2.0,
    signCount:
      typeof raw.signCount === 'number'
        ? raw.signCount
        : Number(raw.signCount) || sentence.split(/\s+/).filter(Boolean).length,
    status: raw.status || 'Completed',
    source: String(raw.source || fallbackSource),
    updatedAt: String(raw.updatedAt || dateTime),
  };
}

function mergeRecords(existingRecords, incomingRecords, deletedSet) {
  const byId = new Map();
  for (const r of existingRecords) {
    if (r && r.id && !deletedSet.has(r.id)) {
      byId.set(r.id, r);
    }
  }
  for (const raw of incomingRecords) {
    const rec = normalizeRecord(raw);
    if (!rec || deletedSet.has(rec.id)) continue;
    const prev = byId.get(rec.id);
    if (!prev || String(rec.updatedAt) >= String(prev.updatedAt || '')) {
      byId.set(rec.id, rec);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime())
    .slice(0, MAX_RECORDS);
}

export default async function handler(req, res) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  const room = sanitizeRoom(req.query?.room || req.body?.room || DEFAULT_ROOM);
  const blobPath = getBlobPath(room);
  const initialState = {
    room,
    records: [],
    deletedIds: [],
    clearedAt: null,
    updatedAt: new Date().toISOString(),
  };

  try {
    const { data: state, storageMode } = await readJsonState(blobPath, initialState);
    const existingRecords = Array.isArray(state.records) ? state.records : [];
    const existingDeleted = Array.isArray(state.deletedIds) ? state.deletedIds : [];

    if (req.method === 'GET') {
      return res.status(200).json({
        status: 'ok',
        room,
        storage_mode: storageMode,
        count: existingRecords.length,
        records: existingRecords,
        deletedIds: existingDeleted,
        clearedAt: state.clearedAt || null,
        updated_at: state.updatedAt || new Date().toISOString(),
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

      if (body.clearAll) {
        const clearedState = {
          room,
          records: [],
          deletedIds: Array.from(
            new Set([...existingDeleted, ...existingRecords.map((r) => r.id)])
          ).slice(-MAX_TOMBSTONES),
          clearedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const savedMode = await writeJsonState(blobPath, clearedState);
        return res.status(200).json({
          status: 'ok',
          synced: true,
          room,
          storage_mode: savedMode,
          count: 0,
          records: [],
          deletedIds: clearedState.deletedIds,
          clearedAt: clearedState.clearedAt,
          updated_at: clearedState.updatedAt,
        });
      }

      const incomingDeleted = Array.isArray(body.deletedIds) ? body.deletedIds.map(String) : [];
      const mergedDeleted = Array.from(new Set([...existingDeleted, ...incomingDeleted])).slice(
        -MAX_TOMBSTONES
      );
      const deletedSet = new Set(mergedDeleted);

      const batch = [];
      if (body.record) batch.push({ ...body.record, source: body.record.source || body.source });
      if (Array.isArray(body.records)) {
        for (const item of body.records) {
          batch.push({ ...item, source: item?.source || body.source });
        }
      }

      // If a record is intentionally created right now via `record`, remove any accidental tombstone
      if (body.record?.id) {
        deletedSet.delete(String(body.record.id));
      }

      const mergedRecords = mergeRecords(existingRecords, batch, deletedSet);
      const nextState = {
        room,
        records: mergedRecords,
        deletedIds: Array.from(deletedSet),
        clearedAt: state.clearedAt || null,
        updatedAt: new Date().toISOString(),
      };

      const savedMode = await writeJsonState(blobPath, nextState);
      return res.status(200).json({
        status: 'ok',
        synced: true,
        room,
        storage_mode: savedMode,
        count: mergedRecords.length,
        records: mergedRecords,
        deletedIds: nextState.deletedIds,
        clearedAt: nextState.clearedAt,
        updated_at: nextState.updatedAt,
      });
    }

    if (req.method === 'DELETE') {
      const targetId = req.query?.id ? String(req.query.id) : null;
      const clearAll = String(req.query?.all || '').toLowerCase() === 'true';

      if (clearAll) {
        const clearedState = {
          room,
          records: [],
          deletedIds: Array.from(
            new Set([...existingDeleted, ...existingRecords.map((r) => r.id)])
          ).slice(-MAX_TOMBSTONES),
          clearedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const savedMode = await writeJsonState(blobPath, clearedState);
        return res.status(200).json({
          status: 'ok',
          synced: true,
          room,
          storage_mode: savedMode,
          count: 0,
          records: [],
          deletedIds: clearedState.deletedIds,
          updated_at: clearedState.updatedAt,
        });
      }

      if (!targetId) {
        return res.status(400).json({ detail: 'Provide ?id=<recordId> or ?all=true' });
      }

      const nextRecords = existingRecords.filter((r) => r.id !== targetId);
      const nextDeleted = Array.from(new Set([...existingDeleted, targetId])).slice(-MAX_TOMBSTONES);
      const nextState = {
        room,
        records: nextRecords,
        deletedIds: nextDeleted,
        clearedAt: state.clearedAt || null,
        updatedAt: new Date().toISOString(),
      };
      const savedMode = await writeJsonState(blobPath, nextState);
      return res.status(200).json({
        status: 'ok',
        synced: true,
        room,
        storage_mode: savedMode,
        count: nextRecords.length,
        records: nextRecords,
        deletedIds: nextDeleted,
        updated_at: nextState.updatedAt,
      });
    }

    return res.status(405).json({ detail: 'Method not allowed' });
  } catch (err) {
    console.error('[api/history] error:', err);
    return res.status(500).json({ detail: err?.message || 'History sync error' });
  }
}
