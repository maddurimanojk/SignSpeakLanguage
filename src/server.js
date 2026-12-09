const fs = require('fs');
const http = require('http');
const https = require('https');
const { exec } = require('child_process');
const env = require('./config/env');
const { initDatabase } = require('./db/repository');
const { createApp } = require('./app');

function openBrowser(url) {
  if (process.platform === 'win32') {
    exec(`start "" "${url}"`);
  } else if (process.platform === 'darwin') {
    exec(`open "${url}"`);
  } else {
    exec(`xdg-open "${url}"`);
  }
}

function listenWithFallback(server, startPort, maxAttempts = 5) {
  return new Promise((resolve, reject) => {
    let currentPort = startPort;
    let attempts = 0;

    const tryListen = () => {
      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE' && attempts < maxAttempts) {
          attempts += 1;
          currentPort += 1;
          console.warn(`Port ${currentPort - 1} is already in use, trying port ${currentPort}...`);
          tryListen();
        } else {
          reject(err);
        }
      });

      server.listen(currentPort, '0.0.0.0', () => {
        resolve(currentPort);
      });
    };

    tryListen();
  });
}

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

  const actualPort = await listenWithFallback(server, env.PORT);
  const url = `${protocol}://127.0.0.1:${actualPort}`;
  console.log(`Secure E-Commerce Server listening on ${url} (DB mode: ${dbMode})`);
  console.log(`Also reachable at ${protocol}://localhost:${actualPort}`);

  if (process.argv.includes('--open')) {
    openBrowser(url);
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
