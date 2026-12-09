import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Camera,
  CameraOff,
  Volume2,
  Trash2,
  Save,
  Wifi,
  WifiOff,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  Upload,
  Globe,
  Laptop,
  Eye,
  Type,
  Keyboard,
  Hand,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchBackendHealth,
  predictImage,
  isInternetOnline,
  LOCALHOST_BACKEND_URL,
  ONLINE_BACKEND_URL,
} from '../services/api';
import { BackendHealthResponse } from '../types';

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm
];

type CameraState = 'idle' | 'requesting' | 'active' | 'denied' | 'no-camera' | 'error';

export const Translate: React.FC = () => {
  const { settings, updateSettings, addTranslationRecord } = useAuth();

  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  const [isOnline, setIsOnline] = useState<boolean>(isInternetOnline());
  const [backendAvailable, setBackendAvailable] = useState<boolean>(false);
  const [backendInfo, setBackendInfo] = useState<BackendHealthResponse | null>(null);
  const [backendLatency, setBackendLatency] = useState<number | null>(null);

  const [currentPrediction, setCurrentPrediction] = useState<string>('—');
  const [currentConfidence, setCurrentConfidence] = useState<number>(0);
  const [handDetected, setHandDetected] = useState<boolean>(false);
  const [topProbs, setTopProbs] = useState<[string, number][]>([]);
  const [sentenceWords, setSentenceWords] = useState<string[]>([]);
  const [savedSuccessMessage, setSavedSuccessMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loopActiveRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);
  const backendAvailableRef = useRef<boolean>(false);
  const settingsRef = useRef(settings);

  useEffect(() => {
    backendAvailableRef.current = backendAvailable;
  }, [backendAvailable]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const announce = useCallback((msg: string) => {
    if (settingsRef.current.screenReaderAnnouncements) {
      setAnnouncement(msg);
    }
  }, []);

  const speakText = useCallback((text: string) => {
    if ('speechSynthesis' in window && text) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = settingsRef.current.speechRate;
      utterance.pitch = settingsRef.current.speechPitch;
      utterance.volume = settingsRef.current.speechVolume;
      if (settingsRef.current.speechVoiceURI) {
        const match = window.speechSynthesis.getVoices().find((v) => v.voiceURI === settingsRef.current.speechVoiceURI);
        if (match) utterance.voice = match;
      }
      window.speechSynthesis.speak(utterance);
    }
  }, []);

  const checkBackend = useCallback(async (urlOverride?: string) => {
    const res = await fetchBackendHealth(urlOverride || settingsRef.current.backendUrl);
    setBackendAvailable(res.isAvailable);
    backendAvailableRef.current = res.isAvailable;
    if (res.info) setBackendInfo(res.info);
    if (res.latencyMs !== undefined) setBackendLatency(res.latencyMs);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = all.filter((d) => d.kind === 'videoinput');
      setCameras(videoDevices);
      if (videoDevices.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(videoDevices[0].deviceId);
      }
    } catch {
      // Ignore device enumeration errors prior to permission
    }
  }, [selectedDeviceId]);

  const drawHandOverlay = useCallback((landmarks: number[][]) => {
    const canvas = overlayCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    if (!landmarks || landmarks.length < 21) return;

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
      const p1 = landmarks[startIdx];
      const p2 = landmarks[endIdx];
      if (!p1 || !p2) continue;
      ctx.beginPath();
      ctx.moveTo(p1[0] * width, p1[1] * height);
      ctx.lineTo(p2[0] * width, p2[1] * height);
      ctx.stroke();
    }

    for (let i = 0; i < landmarks.length; i++) {
      const [x, y] = landmarks[i];
      ctx.beginPath();
      ctx.arc(x * width, y * height, i === 0 ? 6 : 4, 0, 2 * Math.PI);
      ctx.fillStyle = i === 0 ? '#10b981' : '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }, []);

  const handlePredictionResponse = useCallback(
    (res: Awaited<ReturnType<typeof predictImage>>) => {
      if (!res) return;

      const detected = Boolean(res.hand_detected && res.is_valid);
      setHandDetected(detected);

      if (res.landmarks && res.landmarks.length > 0) {
        drawHandOverlay(res.landmarks);
      } else {
        drawHandOverlay([]);
      }

      if (res.all_probabilities) {
        const sorted = Object.entries(res.all_probabilities)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4);
        setTopProbs(sorted);
      } else {
        setTopProbs([]);
      }

      if (detected && res.confidence >= settingsRef.current.confidenceThreshold) {
        setCurrentPrediction(res.sign);
        setCurrentConfidence(res.confidence);

        setSentenceWords((prev) => {
          if (prev.length === 0 || prev[prev.length - 1] !== res.sign) {
            const updated = [...prev, res.sign];
            if (settingsRef.current.autoSpeak) speakText(res.sign);
            announce(`Detected sign ${res.sign} with ${Math.round(res.confidence * 100)} percent confidence`);
            return updated;
          }
          return prev;
        });
      } else if (!detected) {
        setCurrentPrediction('NO HAND');
        setCurrentConfidence(0);
      } else {
        setCurrentPrediction(res.sign);
        setCurrentConfidence(res.confidence);
      }
    },
    [announce, drawHandOverlay, speakText]
  );

  const startInferenceLoop = useCallback(() => {
    if (intervalRef.current) clearTimeout(intervalRef.current);
    loopActiveRef.current = true;

    const tick = async () => {
      if (!loopActiveRef.current) return;

      if (streamRef.current && videoRef.current && backendAvailableRef.current && !inFlightRef.current) {
        const video = videoRef.current;
        if (video.readyState >= 2 && video.videoWidth > 0) {
          let canvas = captureCanvasRef.current;
          if (!canvas) {
            canvas = document.createElement('canvas');
            captureCanvasRef.current = canvas;
          }

          canvas.width = 256;
          canvas.height = 192;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageBase64 = canvas.toDataURL('image/jpeg', 0.7);

            inFlightRef.current = true;
            try {
              const res = await predictImage(imageBase64, settingsRef.current.backendUrl);
              handlePredictionResponse(res);
            } catch (e) {
              console.error('Inference frame error:', e);
            } finally {
              inFlightRef.current = false;
            }
          }
        }
      }

      if (loopActiveRef.current) {
        intervalRef.current = setTimeout(tick, 140);
      }
    };

    intervalRef.current = setTimeout(tick, 50);
  }, [handlePredictionResponse]);

  const stopCamera = useCallback(() => {
    loopActiveRef.current = false;
    if (intervalRef.current) {
      clearTimeout(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    drawHandOverlay([]);
    setIsTranslating(false);
    setCameraState('idle');
    setHandDetected(false);
    announce('Camera translation stopped');
  }, [announce, drawHandOverlay]);

  const startCamera = useCallback(
    async (deviceOverride?: string) => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('error');
        setCameraError(
          'Browser camera API is unavailable. Please open the app on http://localhost:5173 or HTTPS.'
        );
        return;
      }

      setCameraState('requesting');
      setCameraError(null);

      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }

        const deviceToUse = deviceOverride ?? selectedDeviceId;
        const videoConstraints: MediaTrackConstraints = deviceToUse
          ? { deviceId: { exact: deviceToUse }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setIsTranslating(true);
        setCameraState('active');
        setCameraError(null);
        announce('Camera access active. Real-time sign recognition started.');
        refreshDevices();
        checkBackend();
        startInferenceLoop();
      } catch (err: any) {
        console.error('Camera access error:', err);
        setIsTranslating(false);
        const name = err?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraState('denied');
          setCameraError(
            'Camera permission was denied. Click the camera icon in your browser address bar, allow camera access, and click Retry.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraState('no-camera');
          setCameraError(
            'No webcam was detected on this device. Connect a camera or use "Upload Hand Image" below to test real AI recognition.'
          );
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setCameraState('error');
          setCameraError(
            'Your camera is currently in use by another application (e.g. Zoom/Teams). Close the other app and click Retry.'
          );
        } else {
          setCameraState('error');
          setCameraError(err?.message || 'Unable to access camera. Check browser permissions and retry.');
        }
      }
    },
    [announce, checkBackend, refreshDevices, selectedDeviceId, startInferenceLoop]
  );

  // Check backend, devices, and existing camera permissions on mount
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    checkBackend();
    refreshDevices();

    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: 'camera' as PermissionName })
        .then((status) => {
          if (status.state === 'granted') {
            startCamera();
          }
        })
        .catch(() => {
          // Ignore browsers that do not support camera permission queries
        });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      stopCamera();
    };
  }, []);

  // Re-check backend whenever settings.backendUrl changes
  useEffect(() => {
    checkBackend(settings.backendUrl);
  }, [settings.backendUrl, checkBackend]);

  const handleSaveToHistory = useCallback(async () => {
    if (sentenceWords.length === 0) return;
    const sentenceStr = sentenceWords.join(' ');
    try {
      await addTranslationRecord({
        dateTime: new Date().toISOString(),
        sentence: sentenceStr,
        confidence: currentConfidence || 0.88,
        durationSeconds: 12,
        signCount: sentenceWords.length,
        status: 'Completed',
      });
      setSavedSuccessMessage('Sentence saved to your translation history!');
      announce('Sentence saved to history');
    } catch {
      setSavedSuccessMessage('Could not save sentence.');
    }
    setTimeout(() => setSavedSuccessMessage(null), 3500);
  }, [addTranslationRecord, announce, currentConfidence, sentenceWords]);

  // Keyboard shortcuts for accessibility
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        if (isTranslating) stopCamera();
        else startCamera();
      } else if (key === 'v') {
        e.preventDefault();
        if (sentenceWords.length > 0) speakText(sentenceWords.join(' '));
      } else if (key === 'c') {
        e.preventDefault();
        setSentenceWords([]);
      } else if (key === 'h') {
        e.preventDefault();
        handleSaveToHistory();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveToHistory, isTranslating, sentenceWords, speakText, startCamera, stopCamera]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const res = await predictImage(dataUrl, settings.backendUrl);
      handlePredictionResponse(res);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const switchConnectionMode = (mode: 'localhost' | 'online') => {
    const nextUrl = mode === 'online' ? ONLINE_BACKEND_URL : LOCALHOST_BACKEND_URL;
    updateSettings({ connectionMode: mode, backendUrl: nextUrl });
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Screen reader live region */}
      <div className="sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      {/* Top Header & Connection Mode Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">
            Live Sign Language Translation
          </h1>
          <p className="text-sm text-slate-400">
            Real-time Indian Sign Language (ISL) camera recognition & speech accessibility portal
          </p>
        </div>

        {/* Network, Connection Mode & AI Backend Indicators */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${
              isOnline
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" aria-hidden="true" /> : <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />}
            {isOnline ? 'Internet Online' : 'Offline'}
          </div>

          {/* Connection Switcher: Localhost vs Online Mode */}
          <div
            role="group"
            aria-label="Backend Connection Mode"
            className="inline-flex rounded-full bg-slate-900 border border-slate-800 p-0.5"
          >
            <button
              type="button"
              onClick={() => switchConnectionMode('localhost')}
              aria-pressed={settings.connectionMode === 'localhost'}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                settings.connectionMode === 'localhost'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" aria-hidden="true" />
              Localhost
            </button>
            <button
              type="button"
              onClick={() => switchConnectionMode('online')}
              aria-pressed={settings.connectionMode === 'online'}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                settings.connectionMode === 'online'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              Online Mode
            </button>
          </div>

          <div
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border ${
              backendAvailable
                ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            {backendAvailable
              ? `${backendInfo?.inference_mode || 'REAL_MODEL'} (${backendInfo?.model_name || 'Keras'})${backendLatency !== null ? ` • ${backendLatency}ms` : ''}`
              : 'Backend Disconnected'}
          </div>
        </div>
      </div>

      {/* Accessibility Quick Bar */}
      <div
        role="region"
        aria-label="Quick Accessibility Options"
        className="glass-panel px-5 py-3 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateSettings({ autoSpeak: !settings.autoSpeak })}
            aria-pressed={settings.autoSpeak}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              settings.autoSpeak
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            Auto-Speak: {settings.autoSpeak ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ highContrast: !settings.highContrast })}
            aria-pressed={settings.highContrast}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              settings.highContrast
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            High Contrast
          </button>

          <button
            type="button"
            onClick={() =>
              updateSettings({
                textScale: settings.textScale === 'normal' ? 'large' : settings.textScale === 'large' ? 'xlarge' : 'normal',
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border bg-slate-900 border-slate-800 text-slate-300 hover:text-white"
          >
            <Type className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            Text Size: {settings.textScale.toUpperCase()}
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-400">
          <Keyboard className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
          <span>Shortcuts: Alt+S (Camera) • Alt+V (Speak) • Alt+C (Clear) • Alt+H (Save)</span>
        </div>
      </div>

      {/* Main Viewport Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns: Video Feed + Landmarks */}
        <div className="lg:col-span-2 space-y-4">
          <div className="relative aspect-video bg-slate-900 rounded-3xl border border-slate-800 overflow-hidden shadow-2xl flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              aria-label="Live sign language camera feed"
              className={`w-full h-full object-cover ${isTranslating ? 'block' : 'hidden'}`}
            />

            <canvas
              ref={overlayCanvasRef}
              aria-hidden="true"
              className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${isTranslating ? 'block' : 'hidden'}`}
            />

            {!isTranslating && (
              <div className="text-center p-8 space-y-4 max-w-md">
                <div className="w-16 h-16 rounded-full bg-slate-800 text-cyan-400 flex items-center justify-center mx-auto border border-slate-700">
                  {cameraState === 'denied' || cameraState === 'no-camera' || cameraState === 'error' ? (
                    <AlertTriangle className="w-8 h-8 text-amber-400" aria-hidden="true" />
                  ) : (
                    <Camera className="w-8 h-8" aria-hidden="true" />
                  )}
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-lg font-extrabold text-white">
                    {cameraState === 'requesting'
                      ? 'Requesting Camera Permission...'
                      : cameraState === 'denied'
                      ? 'Camera Permission Blocked'
                      : cameraState === 'no-camera'
                      ? 'No Webcam Detected'
                      : cameraState === 'error'
                      ? 'Camera Access Issue'
                      : 'Ready to Enable Live Camera'}
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {cameraError ||
                      'Click "Enable & Start Camera" below to capture live hand landmarks for real-time TensorFlow ISL translation, or upload a hand sign photo.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => startCamera()}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-xs shadow-lg hover:opacity-95 inline-flex items-center gap-2"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    {cameraState === 'idle' ? 'Enable & Start Camera' : 'Retry Camera Access'}
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 hover:text-white font-bold text-xs inline-flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                    Test with Hand Image
                  </button>
                </div>
              </div>
            )}

            {/* Overlays during live translation */}
            {isTranslating && (
              <>
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <div className="px-3 py-1.5 rounded-full bg-slate-950/85 backdrop-blur-md border border-slate-800 text-cyan-400 text-xs font-bold flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" aria-hidden="true" />
                    Live Camera Active
                  </div>

                  <div
                    className={`px-3 py-1.5 rounded-full bg-slate-950/85 backdrop-blur-md border text-xs font-bold flex items-center gap-1.5 ${
                      handDetected ? 'border-emerald-500/40 text-emerald-400' : 'border-slate-700 text-slate-400'
                    }`}
                  >
                    <Hand className="w-3.5 h-3.5" aria-hidden="true" />
                    {handDetected ? '21 Landmarks Tracked' : 'Show Hand in Frame'}
                  </div>
                </div>

                <div className="absolute bottom-4 left-4 right-4 bg-slate-950/85 backdrop-blur-md p-4 rounded-2xl border border-slate-800 flex items-center justify-between">
                  <div aria-live="polite">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Detected Gesture ({backendInfo?.inference_mode || 'REAL_MODEL'})
                    </span>
                    <span className="text-2xl font-black text-white">{currentPrediction}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      AI Confidence
                    </span>
                    <span className="text-lg font-extrabold text-cyan-400">
                      {Math.round(currentConfidence * 100)}%
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Hidden File Input for Image Sign Testing */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
            aria-label="Upload hand sign image for AI inference"
          />

          {/* Action & Camera Selector Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!isTranslating ? (
              <button
                type="button"
                onClick={() => startCamera()}
                className="flex-1 min-w-[200px] py-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-extrabold text-sm shadow-xl shadow-cyan-500/20 hover:opacity-95 transition-all flex items-center justify-center gap-2"
              >
                <Camera className="w-5 h-5" aria-hidden="true" />
                Start Live Camera Translation
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="flex-1 min-w-[200px] py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm shadow-xl shadow-rose-600/20 transition-all flex items-center justify-center gap-2"
              >
                <CameraOff className="w-5 h-5" aria-hidden="true" />
                Stop Camera Translation
              </button>
            )}

            {cameras.length > 0 && (
              <select
                aria-label="Select Webcam Device"
                value={selectedDeviceId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedDeviceId(id);
                  if (isTranslating) startCamera(id);
                }}
                className="px-3.5 py-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 text-xs font-bold focus:outline-none focus:border-cyan-500 max-w-[220px]"
              >
                {cameras.map((cam, idx) => (
                  <option key={cam.deviceId || idx} value={cam.deviceId}>
                    {cam.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 hover:text-white hover:border-slate-700 transition-all text-xs font-bold inline-flex items-center gap-2"
              title="Upload hand sign image to test inference"
            >
              <Upload className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              Upload Image
            </button>

            <button
              type="button"
              onClick={() => checkBackend()}
              className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-all"
              title="Refresh AI Backend Connection"
              aria-label="Refresh AI Backend Connection"
            >
              <RefreshCw className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Supported Classes & Live Model Probabilities */}
          <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-300">
                Active Model Vocabulary ({backendInfo?.supported_signs_count || 11} signs):
                <span className="text-cyan-400 ml-2 font-mono">
                  {(backendInfo?.supported_signs || ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K']).join(', ')}
                </span>
              </span>
              <span className="text-slate-400">Threshold: {Math.round(settings.confidenceThreshold * 100)}%</span>
            </div>

            {topProbs.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {topProbs.map(([sign, prob]) => (
                  <div key={sign} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className="text-white">{sign}</span>
                      <span className="text-cyan-400">{Math.round(prob * 100)}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-cyan-400 rounded-full"
                        style={{ width: `${Math.round(prob * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 1 Column: Active Sentence & Speech Controls */}
        <div className="space-y-6">
          <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h2 className="text-lg font-extrabold text-white">Active Sentence</h2>
              <button
                type="button"
                onClick={() => setSentenceWords([])}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 transition-all"
                title="Clear Sentence (Alt+C)"
                aria-label="Clear active sentence"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Sentence Display Area */}
            <div
              aria-live="polite"
              aria-label="Recognized sign sentence"
              className="min-h-[140px] p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-wrap items-start gap-2"
            >
              {sentenceWords.length === 0 ? (
                <span className="text-slate-400 text-xs italic">
                  Recognized signs from your camera or uploaded image will appear here in real time...
                </span>
              ) : (
                sentenceWords.map((word, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-extrabold text-sm"
                  >
                    {word}
                  </span>
                ))
              )}
            </div>

            {/* Confidence Slider quick adjustment */}
            <div>
              <label
                htmlFor="translate-confidence"
                className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2"
              >
                Confidence Threshold: {Math.round(settings.confidenceThreshold * 100)}%
              </label>
              <input
                id="translate-confidence"
                type="range"
                min="0.40"
                max="0.95"
                step="0.05"
                value={settings.confidenceThreshold}
                onChange={(e) => updateSettings({ confidenceThreshold: parseFloat(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>

            {/* Controls: Speech & Save */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => speakText(sentenceWords.join(' '))}
                disabled={sentenceWords.length === 0}
                className="w-full py-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 font-extrabold text-sm hover:border-cyan-500/50 hover:text-white transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Volume2 className="w-5 h-5 text-cyan-400" aria-hidden="true" />
                Speak Sentence (Alt+V)
              </button>

              <button
                type="button"
                onClick={handleSaveToHistory}
                disabled={sentenceWords.length === 0}
                className="w-full py-3.5 rounded-2xl bg-slate-800 border border-slate-700 text-white font-extrabold text-sm hover:bg-slate-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Save className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                Save to History (Alt+H)
              </button>

              {savedSuccessMessage && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold text-center"
                >
                  {savedSuccessMessage}
                </div>
              )}
            </div>
          </div>

          {/* Service Status Notice */}
          {!backendAvailable && (
            <div className="p-6 rounded-3xl bg-slate-900/90 border border-amber-500/30 space-y-3">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                <span>Backend Connection Notice</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Could not reach AI backend at <code className="text-cyan-400 font-mono">{settings.backendUrl}</code>.
              </p>
              <button
                type="button"
                onClick={() => switchConnectionMode('localhost')}
                className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-extrabold text-xs hover:opacity-90"
              >
                Switch to Localhost (127.0.0.1:8000)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
