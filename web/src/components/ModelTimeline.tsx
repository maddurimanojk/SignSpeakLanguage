import React from 'react';
import { CheckCircle2 } from 'lucide-react';

export const ModelTimeline: React.FC = () => {
  const phases = [
    {
      phase: 'Phase 1',
      title: 'Mobile & Web Prototype',
      status: 'Completed',
      isDone: true,
      desc: 'React Web & Expo mobile apps, real-time camera UI, TTS synthesis, and translation history.',
    },
    {
      phase: 'Phase 2',
      title: 'AI & Inference Pipeline',
      status: 'Completed',
      isDone: true,
      desc: 'MediaPipe 21-joint normalization, FastAPI REST endpoints, and @tf.function graph inference.',
    },
    {
      phase: 'Phase 3',
      title: 'Dataset & Provenance Audit',
      status: 'Completed',
      isDone: true,
      desc: 'INCLUDE-50 external sequences & core ISL datasets verified with participant-aware GroupKFold splits.',
    },
    {
      phase: 'Phase 4',
      title: 'Model Training & Weights',
      status: 'Completed',
      isDone: true,
      desc: 'Trained Keras LSTM model binaries (isl_external_model.keras) integrated in active production inference.',
    },
    {
      phase: 'Phase 5',
      title: '180-Sign Learning Curriculum',
      status: 'Completed',
      isDone: true,
      desc: 'Expanded learning dictionary to 180 AI-supported ISL signs across 6 categories with TTS practice.',
    },
    {
      phase: 'Phase 6',
      title: 'Evaluation & Verification',
      status: 'Completed',
      isDone: true,
      desc: 'Held-out benchmark verified (87.25% accuracy, 86.58% weighted F1) and 207/207 automated tests passed.',
    },
  ];

  return (
    <section className="py-24 relative bg-slate-900/40 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-secondary">Development & Verification</h2>
          <p className="text-3xl sm:text-4xl font-extrabold text-white">
            Model Development Status
          </p>
          <p className="text-base text-slate-400 leading-relaxed">
            Verified milestones from initial prototype architecture through held-out evaluation and deployment.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {phases.map((p, idx) => (
            <div
              key={idx}
              className="glass-panel p-6 rounded-3xl border border-emerald-500/40 bg-emerald-950/10 transition-all"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">{p.phase}</span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {p.status}
                </span>
              </div>

              <h3 className="text-lg font-bold text-white mb-2">{p.title}</h3>
              <p className="text-xs text-slate-300 leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
