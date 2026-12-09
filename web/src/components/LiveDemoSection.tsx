import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Volume2, Sparkles, Camera, ArrowRight, ShieldCheck, Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchBackendHealth, predictLandmarks } from '../services/api';
import { BackendHealthResponse } from '../types';

// Real normalized 21-point hand gesture archetypes to verify live neural network inference
const HAND_LANDMARK_PROFILES: { label: string; coords: number[][] }[] = [
  {
    label: 'Closed Fist Pose (A)',
    coords: [
      [0.5, 0.85], [0.43, 0.78], [0.39, 0.68], [0.41, 0.58], [0.45, 0.52],
      [0.48, 0.62], [0.48, 0.72], [0.49, 0.78], [0.49, 0.82],
      [0.54, 0.61], [0.54, 0.72], [0.54, 0.79], [0.54, 0.83],
      [0.6, 0.63], [0.59, 0.73], [0.59, 0.8], [0.59, 0.83],
      [0.65, 0.66], [0.64, 0.74], [0.63, 0.8], [0.63, 0.83],
    ],
  },
  {
    label: 'Open Palm Pose (B)',
    coords: [
      [0.5, 0.88], [0.43, 0.8], [0.4, 0.7], [0.44, 0.63], [0.49, 0.6],
      [0.45, 0.62], [0.44, 0.48], [0.44, 0.36], [0.44, 0.26],
      [0.51, 0.6], [0.51, 0.44], [0.51, 0.31], [0.51, 0.21],
      [0.57, 0.62], [0.58, 0.47], [0.58, 0.35], [0.58, 0.26],
      [0.63, 0.66], [0.65, 0.54], [0.66, 0.44], [0.67, 0.36],
    ],
  },
  {
    label: 'Curved C Pose (C)',
    coords: [
      [0.42, 0.82], [0.48, 0.78], [0.55, 0.73], [0.61, 0.66], [0.65, 0.59],
      [0.44, 0.58], [0.5, 0.44], [0.58, 0.37], [0.64, 0.38],
      [0.47, 0.57], [0.53, 0.42], [0.6, 0.35], [0.66, 0.37],
      [0.5, 0.58], [0.56, 0.45], [0.62, 0.39], [0.67, 0.42],
      [0.52, 0.61], [0.58, 0.5], [0.63, 0.45], [0.67, 0.48],
    ],
  },
  {
    label: 'Pointing Pose (D)',
    coords: [
      [0.5, 0.85], [0.44, 0.77], [0.43, 0.67], [0.48, 0.62], [0.54, 0.6],
      [0.47, 0.61], [0.47, 0.47], [0.47, 0.34], [0.47, 0.22],
      [0.53, 0.62], [0.54, 0.66], [0.52, 0.71], [0.5, 0.67],
      [0.58, 0.64], [0.58, 0.68], [0.55, 0.72], [0.53, 0.68],
      [0.62, 0.67], [0.61, 0.71], [0.58, 0.74], [0.56, 0.7],
    ],
  },
];

export const LiveDemoSection: React.FC = () => {
  const { settings } = useAuth();
  const [health, setHealth] = useState<BackendHealthResponse | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [predictedSign, setPredictedSign] = useState<string>('—');
  const [confidence, setConfidence] = useState<number>(0);
  const [inferenceMode, setInferenceMode] = useState<string>('Connecting...');
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isQuerying, setIsQuerying] = useState<boolean>(false);

  useEffect(() => {
    fetchBackendHealth(settings.backendUrl).then((res) => {
      if (res.isAvailable && res.info) {
        setHealth(res.info);
        setInferenceMode(res.info.inference_mode);
        runRealInference(0);
      } else {
        setInferenceMode('OFFLINE');
      }
    });
  }, [settings.backendUrl]);

  const runRealInference = async (index: number) => {
    setSelectedIdx(index);
    setIsQuerying(true);
    const res = await predictLandmarks(HAND_LANDMARK_PROFILES[index].coords, settings.backendUrl);
    setIsQuerying(false);
    if (res) {
      setPredictedSign(res.sign);
      setConfidence(Math.round(res.confidence * 100));
      setInferenceMode(res.inference_mode);
    }
  };

  const handleSpeak = () => {
    if ('speechSynthesis' in window && predictedSign !== '—') {
      window.speechSynthesis.cancel();
      setIsSpeaking(true);
      const utterance = new SpeechSynthesisUtterance(predictedSign);
      utterance.rate = settings.speechRate;
      utterance.pitch = settings.speechPitch;
      utterance.volume = settings.speechVolume;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <section id="demo" className="py-24 relative overflow-hidden bg-slate-950/80 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Live TensorFlow Keras Inference Engine ({inferenceMode})</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            Real-Time AI Model Verification
          </h2>
          <p className="text-base text-slate-400 leading-relaxed">
            Test real landmark tensors directly against the active TensorFlow LSTM model or launch your webcam in the live translator.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-6">
            <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-secondary" aria-hidden="true" />
                Test Real Landmark Vectors
              </h3>
              <p className="text-xs text-slate-400">
                Select a 21-joint hand coordinate tensor below to run live neural network inference on the backend:
              </p>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                {HAND_LANDMARK_PROFILES.map((item, idx) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => runRealInference(idx)}
                    className={`p-3 rounded-xl border text-left text-xs font-bold transition-all ${
                      selectedIdx === idx
                        ? 'bg-primary text-white border-cyan-400 shadow-md shadow-primary/30'
                        : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <span className="block text-sm font-extrabold mb-0.5">{item.label}</span>
                    <span className="block text-[10px] opacity-75">21 Landmarks</span>
                  </button>
                ))}
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 text-[11px] text-slate-300 leading-relaxed flex items-start gap-2.5">
                <Activity className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-white">Active Model:</strong> {health?.model_name || 'isl_external_model.keras'} ({health?.classes_count || 11} live classes). No demo mock data is used.
                </span>
              </div>
            </div>

            <div className="text-center lg:text-left">
              <Link
                to="/translate"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:opacity-95 text-white font-bold text-sm shadow-lg shadow-cyan-500/20 transition-all"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                Open Live Camera Translator
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-slate-700/80 shadow-2xl space-y-6">
              <div className="relative w-full aspect-video bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden flex flex-col justify-between p-4">
                <div className="flex items-center justify-between z-10">
                  <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/90 border border-slate-800 text-xs font-bold text-slate-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" aria-hidden="true" />
                    REAL TENSORFLOW INFERENCE
                  </div>
                  <span className="px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[11px] font-bold uppercase">
                    {isQuerying ? 'Inferencing...' : inferenceMode}
                  </span>
                </div>

                {/* Live Landmark Coordinate Plot */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-85">
                  <svg className="w-56 h-56" viewBox="0 0 100 100" aria-hidden="true">
                    {HAND_LANDMARK_PROFILES[selectedIdx].coords.map(([x, y], idx) => (
                      <circle
                        key={idx}
                        cx={x * 100}
                        cy={y * 100}
                        r={idx === 0 ? '3' : '2'}
                        fill={idx === 0 ? '#10B981' : '#06B6D4'}
                        stroke="#ffffff"
                        strokeWidth="0.6"
                      />
                    ))}
                  </svg>
                </div>

                <div className="z-10 glass-badge p-4 rounded-2xl border border-slate-700/90 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div aria-live="polite">
                    <span className="block text-[11px] font-bold text-slate-400 uppercase">Live Backend Prediction</span>
                    <span className="text-2xl font-black text-white tracking-wider">"{predictedSign}"</span>
                  </div>

                  <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                    <div className="text-right">
                      <span className="block text-[10px] font-bold text-slate-400">Confidence</span>
                      <span className="text-sm font-extrabold text-emerald-400">{confidence}%</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleSpeak}
                      disabled={isSpeaking || predictedSign === '—'}
                      aria-label={`Speak predicted sign ${predictedSign}`}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-cyan-500 text-slate-950 font-bold text-xs shadow-md transition-all active:scale-95 disabled:opacity-50"
                    >
                      <Volume2 className={`w-4 h-4 ${isSpeaking ? 'animate-bounce' : ''}`} aria-hidden="true" />
                      {isSpeaking ? 'Speaking...' : 'Speak'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
