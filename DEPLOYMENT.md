# SignSpeak AI — App Conversion & Cloud Deployment Guide

Your repository is configured for **5 production deployment & app targets**:

---

## 1. Installable Web App (PWA — Phone & Desktop Browser)
Configured in `web/public/manifest.webmanifest`, `web/public/sw.js`, `web/index.html`, and `web/src/components/Navbar.tsx`.
- Open your deployed HTTPS URL (or `http://127.0.0.1:8000`) in Chrome, Edge, or Android Chrome.
- Click **"Install App"** in the top navbar or the browser address-bar install icon to add **SignSpeak AI** as a standalone app with offline shell caching.

---

## 2. Permanent Unified Cloud Deployment (Render.com / Railway / Hugging Face Spaces)
Both the React web frontend (`web/dist`) and the FastAPI + TensorFlow + MediaPipe AI backend run together inside the root **`Dockerfile`**.

### Option A: Render.com (`render.yaml`)
1. Go to https://dashboard.render.com → **New** → **Blueprint** (or **Web Service**).
2. Connect GitHub repository `maddurimanojk/SignSpeakLanguage`.
3. Render automatically reads `render.yaml` and builds `./Dockerfile` (health check `/health`).

### Option B: Hugging Face Spaces (Docker — 16 GB Free RAM)
1. Create a new **Space** → choose **Docker** SDK (`Blank`).
2. Connect GitHub repository `maddurimanojk/SignSpeakLanguage` (or push to the Space remote); set Space port `7860` (`PORT=7860` is supported in `./Dockerfile`).

### Option C: Railway (`railway.json`)
1. Go to https://railway.app → **New Project** → **Deploy from GitHub repo**.
2. Railway uses `railway.json` + `./Dockerfile` automatically.

---

## 3. Vercel Frontend + Cloud Backend Split (`web/vercel.json` + `backend/Dockerfile`)
1. Deploy `backend/Dockerfile` to Render / Railway / Cloud Run first and note its HTTPS URL.
2. Import `maddurimanojk/SignSpeakLanguage` into Vercel with **Root Directory = `web`**.
3. Set Vercel environment variables:
   - `VITE_ONLINE_API_URL=https://<your-backend-domain>`
   - `VITE_API_URL=https://<your-backend-domain>`

---

## 4. Android Mobile App (APK)

### Option A: Wrap Web App via Capacitor (`web/capacitor.config.json`)
```bash
cd web
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
Build signed/debug APK directly from Android Studio (**Build → Build APK(s)**).

### Option B: Expo Native App (`mobile/eas.json`)
```bash
cd mobile
npm install
npx eas build -p android --profile preview
```

---

## 5. Windows Desktop App Installer (`.exe`) (`desktop/`)
```bash
cd web
npm run build
cd ../desktop
npm install
npm run dist:win
```
Produces standalone Windows `.exe` installer and portable `.exe` under `desktop/release/`.
