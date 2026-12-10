import { analyzeJpegBase64 } from '../../_isl154Core.mjs';

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ detail: 'Method not allowed' });

  try {
    const body = req.body || {};
    const result = analyzeJpegBase64(body.image || '', body.category, body.prev_landmarks);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ detail: err?.message || 'Image inference error' });
  }
}
