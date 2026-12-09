const fs = require('fs');
const http = require('http');
const https = require('https');
const env = require('./config/env');
const { initDatabase } = require('./db/repository');
const { createApp } = require('./app');

async function startServer() {
  const dbMode = await initDatabase();
  const app = createApp();

  let server;
  let protocol = 'http';

  if (env.ENABLE_HTTPS && fs.existsSync(env.SSL_KEY_PATH) && fs.existsSync(env.SSL_CERT_PATH)) {
    const credentials = {
      key: fs.readFileSync(env.SSL_KEY_PATH),
      cert: fs.readFileSync(env.SSL_CERT_PATH)
    };
    server = https.createServer(credentials, app);
    protocol = 'https';
  } else {
    server = http.createServer(app);
  }

  server.listen(env.PORT, () => {
    console.log(`Secure E-Commerce Server listening on ${protocol}://localhost:${env.PORT} (DB mode: ${dbMode})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
