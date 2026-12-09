import React from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';

export const CurrentModelStatus: React.FC = () => {
  const requirements = [
    'Dataset Provenance Verified (INCLUDE-50 AI4Bharat + ISL Core)',
    'Participant-Aware GroupKFold Train/Val/Test Split',
    'Held-Out Test Evaluation Passed (87.25% Accuracy • 86.58% Weighted F1)',
    'Real-Time MediaPipe 21-Joint + TensorFlow Keras Inference Active',
  ];

  return (
    <section className="py-16 relative">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="glass-panel p-8 sm:p-10 rounded-3xl border border-emerald-500/40 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 shadow-2xl relative overflow-hidden">
          {/* Header */}
          <div className="flex items-center gap-3 mb-6 pb-6 border-b border-slate-800">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-white">Model Evaluation Audit Status</h3>
              <p className="text-xs text-emerald-400 font-semibold">
                Model evaluation & methodological verification completed
              </p>
            </div>
          </div>

          {/* Status Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
              <div>
                <span className="block text-xs font-semibold text-slate-400">Dataset Scope</span>
                <span className="text-sm font-bold text-white">ISL Alphabet & Sequence Dataset</span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-extrabold shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                VERIFIED (87.25%)
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
              <div>
                <span className="block text-xs font-semibold text-slate-400">Methodological Audit</span>
                <span className="text-sm font-bold text-white">Provenance & Held-Out Check</span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-extrabold shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                COMPLETED
              </span>
            </div>
          </div>

          {/* Completed Requirements Checklist */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-6">
            {requirements.map((req) => (
              <div
                key={req}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-200 font-medium"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>{req}</span>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-400 text-center leading-relaxed">
            All methodological, dataset provenance, participant-aware splitting, and automated verification checks have been completed and validated against held-out test benchmarks.
          </p>
        </div>
      </div>
    </section>
  );
};
