import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, CameraOff, RefreshCw, Hand, CheckCircle, AlertTriangle } from 'lucide-react';
import { pushPhoneCameraFrame, clearPhoneCameraFrame, fetchBackendHealth } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const MobileCamera: React.FC = () => {
  const { settings } = useAuth();
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sign, setSign] = useState<string>('—');
  const [confidence, setConfidence] = useState<number>(0);
  const [handDetected, setHandDetected] = useState<boolean>(false);
  const [framesSent, setFramesSent] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = useRef<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stopCamera = useCallback(() => {
    activeRef.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    clearPhoneCameraFrame(window.location.origin);
    setStreaming(false);
  }, []);

  const pumpFrames = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    activeRef.current = true;

    const tick = async () => {
      if (!activeRef.current) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth > 0) {
        let canvas = canvasRef.current;
        if (!canvas) {
          canvas = document.createElement('canvas');
          canvasRef.current = canvas;
        }
        canvas.width = 256;
        canvas.height = 192;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const b64 = canvas.toDataURL('image/jpeg', 0.65);
          const targetUrl =
            window.location.protocol === 'https:' ? window.location.origin : settings.backendUrl;
          const res = await pushPhoneCameraFrame(b64, targetUrl);
          if (res?.prediction) {
            setFramesSent((n) => n + 1);
            setHandDetected(Boolean(res.prediction.hand_detected));
            setSign(res.prediction.sign);
            setConfidence(Math.round((res.prediction.confidence || 0) * 100));
          }
        }
      }
      if (activeRef.current) {
        timerRef.current = setTimeout(tick, 180);
      }
    };

    timerRef.current = setTimeout(tick, 100);
  }, [settings.backendUrl]);

  const startCamera = useCallback(
    async (mode: 'user' | 'environment' = facingMode) => {
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera requires HTTPS or localhost. Open this page via the HTTPS Online link.');
        return;
      }

      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode }, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStreaming(true);
        pumpFrames();
      } catch (err: any) {
        setError(err?.message || 'Camera permission denied. Allow camera access and retry.');
      }
    },
    [facingMode, pumpFrames]
  );

  useEffect(() => {
    fetchBackendHealth(window.location.origin);
    return () => stopCamera();
  }, [stopCamera]);

  return (
    <div className="max-w-lg mx-auto space-y-5 pb-10">
      <div className="glass-panel p-5 rounded-3xl border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-extrabold text-white">Wireless Phone Camera</h1>
            <p className="text-xs text-slate-400">Streams live ISL video to your desktop translator</p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              streaming
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            {streaming ? `Live • ${framesSent} frames` : 'Ready'}
          </span>
        </div>

        <div className="relative aspect-[3/4] sm:aspect-video bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${streaming ? 'block' : 'hidden'}`}
          />

          {!streaming && (
            <div className="p-6 text-center space-y-3">
              <Camera className="w-10 h-10 text-cyan-400 mx-auto" />
              <p className="text-xs text-slate-300">
                Tap <strong>Start Phone Camera</strong> below to stream live signs to your PC screen.
              </p>
            </div>
          )}

          {streaming && (
            <div className="absolute bottom-3 left-3 right-3 p-3 rounded-xl bg-slate-950/85 border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  {handDetected ? 'Detected Sign' : 'Show Hand'}
                </span>
                <span className="text-xl font-black text-white">{sign}</span>
              </div>
              <span className="text-sm font-extrabold text-cyan-400">{confidence}%</span>
            </div>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex gap-2.5">
          {!streaming ? (
            <button
              type="button"
              onClick={() => startCamera(facingMode)}
              className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-extrabold text-sm flex items-center justify-center gap-2"
            >
              <Camera className="w-4 h-4" />
              Start Phone Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="flex-1 py-3.5 rounded-2xl bg-rose-600 text-white font-extrabold text-sm flex items-center justify-center gap-2"
            >
              <CameraOff className="w-4 h-4" />
              Stop Streaming
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = facingMode === 'user' ? 'environment' : 'user';
              setFacingMode(next);
              if (streaming) startCamera(next);
            }}
            className="px-4 py-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4 text-cyan-400" />
            Flip
          </button>
        </div>

        {streaming && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>Connected! Open /translate on your PC and choose "Phone Camera" to view & speak live.</span>
          </div>
        )}
      </div>
    </div>
  );
};
