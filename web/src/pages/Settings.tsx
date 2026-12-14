import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  Volume2,
  ShieldCheck,
  Save,
  LogIn,
  LogOut,
  CheckCircle,
  Globe,
  Laptop,
  Accessibility,
  RefreshCw,
  AlertTriangle,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchBackendHealth,
  LOCALHOST_BACKEND_URL,
  ONLINE_BACKEND_URL,
} from '../services/api';
import { ConnectionMode, TextScale } from '../types';

export const Settings: React.FC = () => {
  const { user, isAuthenticated, updateProfile, settings, updateSettings, logout } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>(settings.connectionMode);
  const [backendUrl, setBackendUrlState] = useState(settings.backendUrl);
  const [speechRate, setSpeechRate] = useState(settings.speechRate);
  const [speechPitch, setSpeechPitch] = useState(settings.speechPitch);
  const [speechVolume, setSpeechVolume] = useState(settings.speechVolume);
  const [speechVoiceURI, setSpeechVoiceURI] = useState(settings.speechVoiceURI || '');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [confidenceThreshold, setConfidenceThreshold] = useState(settings.confidenceThreshold);
  const [autoSpeak, setAutoSpeak] = useState(settings.autoSpeak);
  const [highContrast, setHighContrast] = useState(settings.highContrast);
  const [textScale, setTextScale] = useState<TextScale>(settings.textScale);
  const [reduceMotion, setReduceMotion] = useState(settings.reduceMotion);
  const [screenReaderAnnouncements, setScreenReaderAnnouncements] = useState(
    settings.screenReaderAnnouncements
  );

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [connStatus, setConnStatus] = useState<{
    testing: boolean;
    ok?: boolean;
    message?: string;
  }>({ testing: false });

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const loadVoices = () => setVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  const handleModeSelect = (mode: ConnectionMode) => {
    setConnectionMode(mode);
    if (mode === 'localhost') {
      setBackendUrlState(LOCALHOST_BACKEND_URL);
      testConnection(LOCALHOST_BACKEND_URL);
    } else if (mode === 'online') {
      setBackendUrlState(ONLINE_BACKEND_URL);
      testConnection(ONLINE_BACKEND_URL);
    }
  };

  const testConnection = async (urlToTest?: string) => {
    const target = urlToTest || backendUrl;
    setConnStatus({ testing: true });
    const res = await fetchBackendHealth(target);
    if (res.isAvailable && res.info) {
      setConnStatus({
        testing: false,
        ok: true,
        message: `Connected (${res.latencyMs ?? 0}ms) • ${res.info.inference_mode} • ${res.info.model_name} (${res.info.classes_count} classes)`,
      });
    } else {
      setConnStatus({
        testing: false,
        ok: false,
        message: res.error || `Unable to reach ${target}`,
      });
    }
  };

  const testSpeech = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance('SignSpeak AI voice accessibility is active.');
    u.rate = speechRate;
    u.pitch = speechPitch;
    u.volume = speechVolume;
    const match = voices.find((v) => v.voiceURI === speechVoiceURI);
    if (match) u.voice = match;
    window.speechSynthesis.speak(u);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAuthenticated) {
      updateProfile(fullName, email);
    }
    updateSettings({
      connectionMode,
      backendUrl,
      speechRate,
      speechPitch,
      speechVolume,
      speechVoiceURI,
      confidenceThreshold,
      autoSpeak,
      highContrast,
      textScale,
      reduceMotion,
      screenReaderAnnouncements,
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-8 pb-12 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">
            Platform, Online Connection & Accessibility Settings
          </h1>
          <p className="text-sm text-slate-400">
            Configure Localhost or Online Cloud server connection, visual accessibility, and voice synthesis
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-8">
        {/* Online & Localhost Connection Mode */}
        <div className="glass-panel p-8 rounded-3xl border border-slate-800 space-y-6">
          <div className="flex items-center gap-3 text-purple-400 font-extrabold text-base border-b border-slate-800 pb-4">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            AI Backend Connection Mode (Online / Localhost)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleModeSelect('localhost')}
              aria-pressed={connectionMode === 'localhost'}
              className={`p-4 rounded-2xl border text-left transition-all ${
                connectionMode === 'localhost'
                  ? 'bg-cyan-500/15 border-cyan-400 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 font-extrabold text-sm mb-1">
                <Laptop className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                Localhost Server
              </div>
              <span className="text-[11px] text-slate-400 block font-mono">{LOCALHOST_BACKEND_URL}</span>
            </button>

            <button
              type="button"
              onClick={() => handleModeSelect('online')}
              aria-pressed={connectionMode === 'online'}
              className={`p-4 rounded-2xl border text-left transition-all ${
                connectionMode === 'online'
                  ? 'bg-cyan-500/15 border-cyan-400 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 font-extrabold text-sm mb-1">
                <Globe className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                Online Cloud Mode
              </div>
              <span className="text-[11px] text-slate-400 block font-mono truncate">{ONLINE_BACKEND_URL}</span>
            </button>

            <button
              type="button"
              onClick={() => handleModeSelect('custom')}
              aria-pressed={connectionMode === 'custom'}
              className={`p-4 rounded-2xl border text-left transition-all ${
                connectionMode === 'custom'
                  ? 'bg-cyan-500/15 border-cyan-400 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 font-extrabold text-sm mb-1">
                <ShieldCheck className="w-4 h-4 text-purple-400" aria-hidden="true" />
                Custom Server URL
              </div>
              <span className="text-[11px] text-slate-400 block">Remote LAN / HTTPS tunnel</span>
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="backend-url-input"
                className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2"
              >
                Active FastAPI Server URL
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="backend-url-input"
                  type="url"
                  value={backendUrl}
                  onChange={(e) => {
                    setBackendUrlState(e.target.value);
                    setConnectionMode('custom');
                  }}
                  placeholder="http://127.0.0.1:8000"
                  className="flex-1 px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="button"
                  onClick={() => testConnection()}
                  disabled={connStatus.testing}
                  className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${connStatus.testing ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Test & Connect
                </button>
              </div>
            </div>

            {connStatus.message && (
              <div
                role="status"
                className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                  connStatus.ok
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                }`}
              >
                {connStatus.ok ? (
                  <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{connStatus.message}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="confidence-range"
                className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2"
              >
                Prediction Confidence Threshold: {Math.round(confidenceThreshold * 100)}%
              </label>
              <input
                id="confidence-range"
                type="range"
                min="0.40"
                max="0.95"
                step="0.05"
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>
          </div>
        </div>

        {/* Accessibility Settings */}
        <div className="glass-panel p-8 rounded-3xl border border-slate-800 space-y-6">
          <div className="flex items-center gap-3 text-cyan-400 font-extrabold text-base border-b border-slate-800 pb-4">
            <Accessibility className="w-5 h-5" aria-hidden="true" />
            Visual & Screen-Reader Accessibility
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <label htmlFor="a11y-high-contrast" className="text-sm font-bold text-white block">
                  High Contrast Mode
                </label>
                <span className="text-xs text-slate-400">
                  Increases border visibility and background contrast for low-vision users
                </span>
              </div>
              <input
                id="a11y-high-contrast"
                type="checkbox"
                checked={highContrast}
                onChange={(e) => {
                  setHighContrast(e.target.checked);
                  updateSettings({ highContrast: e.target.checked });
                }}
                className="w-5 h-5 accent-cyan-500 rounded"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <span className="text-sm font-bold text-white block">Interface Text Size</span>
                <span className="text-xs text-slate-400">Scale typography across all pages</span>
              </div>
              <div className="flex gap-2">
                {(['normal', 'large', 'xlarge'] as const).map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => {
                      setTextScale(scale);
                      updateSettings({ textScale: scale });
                    }}
                    aria-pressed={textScale === scale}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold capitalize ${
                      textScale === scale
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-900 border border-slate-800 text-slate-300'
                    }`}
                  >
                    {scale === 'xlarge' ? 'Extra Large' : scale}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <label htmlFor="a11y-reduce-motion" className="text-sm font-bold text-white block">
                  Reduce Motion
                </label>
                <span className="text-xs text-slate-400">Disables pulsing glows and animations</span>
              </div>
              <input
                id="a11y-reduce-motion"
                type="checkbox"
                checked={reduceMotion}
                onChange={(e) => {
                  setReduceMotion(e.target.checked);
                  updateSettings({ reduceMotion: e.target.checked });
                }}
                className="w-5 h-5 accent-cyan-500 rounded"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <label htmlFor="a11y-sr-live" className="text-sm font-bold text-white block">
                  Screen Reader Live Announcements
                </label>
                <span className="text-xs text-slate-400">
                  Announce recognized signs and camera status via ARIA live regions
                </span>
              </div>
              <input
                id="a11y-sr-live"
                type="checkbox"
                checked={screenReaderAnnouncements}
                onChange={(e) => setScreenReaderAnnouncements(e.target.checked)}
                className="w-5 h-5 accent-cyan-500 rounded"
              />
            </div>
          </div>
        </div>

        {/* Speech Synthesis Settings */}
        <div className="glass-panel p-8 rounded-3xl border border-slate-800 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3 text-emerald-400 font-extrabold text-base">
              <Volume2 className="w-5 h-5" aria-hidden="true" />
              Text-to-Speech (TTS) Voice Preferences
            </div>
            <button
              type="button"
              onClick={testSpeech}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold hover:bg-emerald-500/25"
            >
              Test Voice Output
            </button>
          </div>

          <div className="space-y-4">
            {voices.length > 0 && (
              <div>
                <label
                  htmlFor="tts-voice"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2"
                >
                  Speech Voice
                </label>
                <select
                  id="tts-voice"
                  value={speechVoiceURI}
                  onChange={(e) => setSpeechVoiceURI(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-cyan-500"
                >
                  <option value="">System Default Voice</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="tts-rate" className="block text-xs font-bold uppercase text-slate-300 mb-2">
                  Speed: {speechRate}x
                </label>
                <input
                  id="tts-rate"
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <label htmlFor="tts-pitch" className="block text-xs font-bold uppercase text-slate-300 mb-2">
                  Pitch: {speechPitch}
                </label>
                <input
                  id="tts-pitch"
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={speechPitch}
                  onChange={(e) => setSpeechPitch(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <label htmlFor="tts-volume" className="block text-xs font-bold uppercase text-slate-300 mb-2">
                  Volume: {Math.round(speechVolume * 100)}%
                </label>
                <input
                  id="tts-volume"
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.1"
                  value={speechVolume}
                  onChange={(e) => setSpeechVolume(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <label htmlFor="tts-autospeak" className="text-sm font-bold text-white block">
                  Auto-Speak Translated Words
                </label>
                <span className="text-xs text-slate-400">
                  Automatically speak recognized gestures during live camera translation
                </span>
              </div>
              <input
                id="tts-autospeak"
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
                className="w-5 h-5 accent-cyan-500 rounded"
              />
            </div>
          </div>
        </div>

        {/* User Profile Info */}
        <div className="glass-panel p-8 rounded-3xl border border-slate-800 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3 text-cyan-400 font-extrabold text-base">
              <User className="w-5 h-5" aria-hidden="true" />
              Account & Session Profile
            </div>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 hover:bg-rose-500/25 hover:text-white text-xs font-bold transition-all"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Log Out
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-bold text-slate-100"
                >
                  <LogIn className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                  Log In
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-xs font-bold text-cyan-300 hover:bg-cyan-500/25"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {isAuthenticated ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label htmlFor="profile-name" className="block text-xs font-bold uppercase text-slate-300 mb-2">
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm font-medium focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label htmlFor="profile-email" className="block text-xs font-bold uppercase text-slate-300 mb-2">
                  Email Address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm font-medium focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Currently using instant local guest access. All translation settings, accessibility preferences, and history work locally, or sign in to sync across devices.
            </p>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <button
            type="submit"
            className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-extrabold text-sm shadow-xl shadow-cyan-500/20 hover:opacity-95 transition-all inline-flex items-center gap-2"
          >
            <Save className="w-5 h-5" aria-hidden="true" />
            Save All Settings
          </button>

          {savedSuccess && (
            <span role="status" className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4" aria-hidden="true" />
              Settings saved and applied!
            </span>
          )}

          {isAuthenticated && (
            <button
              type="button"
              onClick={logout}
              className="px-5 py-3 rounded-2xl bg-slate-900 border border-slate-800 text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/30 text-xs font-bold transition-all flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign Out
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
