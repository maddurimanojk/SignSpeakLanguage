import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Smartphone,
  Download,
  Globe,
  Camera,
  LogIn,
  UserPlus,
  Github,
  ExternalLink,
  Copy,
  Check,
  Terminal,
} from 'lucide-react';

const APK_DOWNLOAD_URL =
  'https://github.com/maddurimanojk/SignSpeakLanguage/releases/download/v1.0.15/SignSpeak-Expo.apk';
const GITHUB_REPO_URL = 'https://github.com/maddurimanojk/SignSpeakLanguage';
const VERCEL_APP_URL = 'https://sign-speak-language.vercel.app';

export const MobileAppHub: React.FC = () => {
  const [expoUrl, setExpoUrl] = useState('exp://127.0.0.1:8081');
  const [copiedCmd, setCopiedCmd] = useState(false);

  const handleCopyExpoCommand = () => {
    navigator.clipboard?.writeText('npx expo start');
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-8">
      <div className="glass-panel p-8 rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-bold uppercase tracking-wider">
          <Globe className="w-3.5 h-3.5" />
          All-in-One SignSpeak Portal
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          Web, Vercel Cloud &amp; <span className="text-cyan-400">Expo Go / Android APK</span>
        </h1>
        <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
          Everything in one unified place: run the live ISL translator in your browser, install the standalone Android APK (v1.0.15 on Expo 58.0.7), or launch directly in Expo Go.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/translate"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-sm font-extrabold shadow-lg shadow-cyan-500/20"
          >
            <Camera className="w-4 h-4" />
            Open Web / Vercel Translator
          </Link>
          <a
            href={APK_DOWNLOAD_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 text-sm font-extrabold"
          >
            <Download className="w-4 h-4" />
            Download Android APK (v1.0.15)
          </a>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-sm font-bold"
          >
            <LogIn className="w-4 h-4 text-cyan-400" />
            Log In
          </Link>
          <Link
            to="/signup"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-sm font-bold"
          >
            <UserPlus className="w-4 h-4 text-cyan-400" />
            Sign Up
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2.5 text-emerald-400 font-extrabold text-base">
            <Smartphone className="w-5 h-5" />
            Standalone Mobile APK (v1.0.15 · Expo 58.0.7)
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Pre-compiled universal Android APK with native Google MediaPipe 21-keypoint hand detection and 154 ISL word/number signs. Works both online and offline without any PC server running.
          </p>
          <a
            href={APK_DOWNLOAD_URL}
            target="_blank"
            rel="noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold transition-colors"
          >
            <Download className="w-4 h-4" />
            Download SignSpeak-Expo.apk (v1.0.15)
          </a>
        </div>

        <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2.5 text-cyan-400 font-extrabold text-base">
            <Terminal className="w-5 h-5" />
            Expo Go (SDK 58 · Expo 58.0.7)
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Run <code className="text-cyan-300">npx expo start</code> in the <code className="text-cyan-300">mobile/</code> directory and launch directly in Expo Go on your phone:
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={expoUrl}
              onChange={(e) => setExpoUrl(e.target.value)}
              aria-label="Expo Go URL"
              className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 font-mono"
            />
            <a
              href={expoUrl}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-extrabold"
            >
              Open
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <button
            type="button"
            onClick={handleCopyExpoCommand}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-bold text-slate-200"
          >
            {copiedCmd ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-cyan-400" />}
            {copiedCmd ? 'Copied: npx expo start' : 'Copy Expo Go Start Command'}
          </button>
        </div>
      </div>

      <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <span>
          Unified App URL: <strong className="text-white">{VERCEL_APP_URL}</strong>
        </span>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 font-bold"
        >
          <Github className="w-4 h-4" />
          maddurimanojk/SignSpeakLanguage
        </a>
      </div>
    </div>
  );
};
