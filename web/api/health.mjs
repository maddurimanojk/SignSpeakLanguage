export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  return res.status(200).json({
    status: 'ok',
    service: 'SignSpeak AI Cloud API',
    inference_mode: 'VERCEL_CLOUD_ISL_154',
    classes_count: 154,
    public_url: 'https://sign-speak-language.vercel.app/api',
    sync_enabled: true,
    storage_mode:
      process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID ? 'vercel_blob' : 'memory',
    timestamp: new Date().toISOString(),
  });
}
