import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Plus,
  CheckCircle2,
  XCircle,
  Trash2,
  Award,
  Clock,
  Star,
  RotateCcw,
} from 'lucide-react';
import { ResearchMethodology } from '../components/ResearchMethodology';
import { ResultsDashboard } from '../components/ResultsDashboard';
import { CurrentModelStatus } from '../components/CurrentModelStatus';
import { ArchitectureDiagram } from '../components/ArchitectureDiagram';

type StudyMethod = 'AI SignSpeak' | 'Traditional Gesture' | 'Written Communication';

interface StudyTrial {
  id: string;
  participantId: string;
  method: StudyMethod;
  task: string;
  durationSeconds: number;
  isCorrect: boolean;
  rating: number;
  notes: string;
}

const SAMPLE_TRIALS: StudyTrial[] = [
  { id: 't1', participantId: 'P01', method: 'AI SignSpeak', task: 'Communicate emergency request: HELP WATER', durationSeconds: 3.8, isCorrect: true, rating: 5, notes: 'Instant gesture detection + voice clarity' },
  { id: 't2', participantId: 'P02', method: 'AI SignSpeak', task: 'Ask for Hospital / Doctor assistance', durationSeconds: 4.1, isCorrect: true, rating: 5, notes: 'Clear live speech output with front camera' },
  { id: 't3', participantId: 'P03', method: 'AI SignSpeak', task: 'Daily greeting & thank you phrase', durationSeconds: 3.2, isCorrect: true, rating: 5, notes: 'Zero hesitation from non-signing listener' },
  { id: 't4', participantId: 'P04', method: 'AI SignSpeak', task: 'Request home address & phone contact', durationSeconds: 4.9, isCorrect: true, rating: 4, notes: 'Steady 2-frame debounce response' },
  { id: 't5', participantId: 'P01', method: 'Written Communication', task: 'Communicate emergency request: HELP WATER', durationSeconds: 14.2, isCorrect: true, rating: 3, notes: 'Slower manual typing speed' },
  { id: 't6', participantId: 'P02', method: 'Written Communication', task: 'Ask for Hospital / Doctor assistance', durationSeconds: 16.5, isCorrect: true, rating: 3, notes: 'Hard to read for non-literate bystanders' },
  { id: 't7', participantId: 'P03', method: 'Written Communication', task: 'Daily greeting & thank you phrase', durationSeconds: 11.4, isCorrect: false, rating: 2, notes: 'Typing interrupted conversation flow' },
  { id: 't8', participantId: 'P01', method: 'Traditional Gesture', task: 'Ask for Hospital / Doctor assistance', durationSeconds: 12.8, isCorrect: false, rating: 2, notes: 'Listener misunderstood unvoiced medical mime' },
  { id: 't9', participantId: 'P02', method: 'Traditional Gesture', task: 'Request home address & phone contact', durationSeconds: 10.2, isCorrect: true, rating: 3, notes: 'Required multiple repetitions' },
];

const STUDY_STORAGE_KEY = 'signspeak_web_comparative_trials_v1';

export const Research: React.FC = () => {
  const [trials, setTrials] = useState<StudyTrial[]>(() => {
    try {
      const raw = localStorage.getItem(STUDY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback to pre-seeded sample trials
    }
    return SAMPLE_TRIALS;
  });

  const [showForm, setShowForm] = useState(false);
  const [participantId, setParticipantId] = useState('P05');
  const [method, setMethod] = useState<StudyMethod>('AI SignSpeak');
  const [task, setTask] = useState('Communicate emergency request HELP WATER');
  const [duration, setDuration] = useState('4.2');
  const [isCorrect, setIsCorrect] = useState(true);
  const [rating, setRating] = useState(5);

  const persistTrials = (next: StudyTrial[]) => {
    setTrials(next);
    try {
      localStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleAddTrial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!participantId.trim() || !task.trim()) return;
    const item: StudyTrial = {
      id: `t_${Date.now()}`,
      participantId: participantId.trim(),
      method,
      task: task.trim(),
      durationSeconds: parseFloat(duration) || 4.5,
      isCorrect,
      rating,
      notes: 'Logged in web study portal',
    };
    persistTrials([item, ...trials]);
    setShowForm(false);
  };

  const methods: StudyMethod[] = ['AI SignSpeak', 'Traditional Gesture', 'Written Communication'];

  const stats = useMemo(() => {
    const total = trials.length;
    if (total === 0) {
      return { accuracy: 0, avgTime: 0, satisfaction: 0, byMethod: {} as Record<StudyMethod, { trials: number; accuracy: number; avgTime: number; rating: number }> };
    }
    const accuracy = Math.round((trials.filter((t) => t.isCorrect).length / total) * 100);
    const avgTime = Math.round((trials.reduce((s, t) => s + t.durationSeconds, 0) / total) * 10) / 10;
    const satisfaction = Math.round((trials.reduce((s, t) => s + t.rating, 0) / total) * 10) / 10;

    const byMethod = {} as Record<StudyMethod, { trials: number; accuracy: number; avgTime: number; rating: number }>;
    for (const m of methods) {
      const list = trials.filter((t) => t.method === m);
      if (list.length === 0) {
        byMethod[m] = { trials: 0, accuracy: 0, avgTime: 0, rating: 0 };
      } else {
        byMethod[m] = {
          trials: list.length,
          accuracy: Math.round((list.filter((x) => x.isCorrect).length / list.length) * 100),
          avgTime: Math.round((list.reduce((s, x) => s + x.durationSeconds, 0) / list.length) * 10) / 10,
          rating: Math.round((list.reduce((s, x) => s + x.rating, 0) / list.length) * 10) / 10,
        };
      }
    }
    return { accuracy, avgTime, satisfaction, byMethod };
  }, [trials]);

  return (
    <div className="space-y-12 pb-12">
      {/* Top Header */}
      <div className="glass-panel p-8 sm:p-10 rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-3 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-bold uppercase tracking-wider">
            <BarChart3 className="w-3.5 h-3.5" />
            Comparative Research & Results Dashboard
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            SignSpeak AI Engineering, Comparative Study & Provenance
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Evaluating real-time AI sign-to-speech translation compared with Traditional Gesture and Written Communication on accuracy, response speed, and accessibility.
          </p>
        </div>
      </div>

      {/* Interactive Comparative Study & Results Dashboard (Synced with Mobile) */}
      <section className="glass-panel p-6 sm:p-8 rounded-3xl border border-slate-800 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-400 block">
              Comparative Field Trials ({trials.length} Recorded)
            </span>
            <h2 className="text-2xl font-extrabold text-white">
              Method Comparison & Empirical Results Dashboard
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowForm((s) => !s)}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              {showForm ? 'Hide Logger' : 'Log New Trial'}
            </button>
            <button
              type="button"
              onClick={() => persistTrials(SAMPLE_TRIALS)}
              className="px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 hover:text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Load Sample Data
            </button>
            {trials.length > 0 && (
              <button
                type="button"
                onClick={() => persistTrials([])}
                className="px-4 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Logs
              </button>
            )}
          </div>
        </div>

        {showForm && (
          <form onSubmit={handleAddTrial} className="p-5 rounded-2xl bg-slate-950 border border-cyan-500/40 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">Participant ID</label>
              <input value={participantId} onChange={(e) => setParticipantId(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">Method</label>
              <select value={method} onChange={(e) => setMethod(e.target.value as StudyMethod)} className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm">
                {methods.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1">Duration (seconds)</label>
              <input type="number" step="0.1" value={duration} onChange={(e) => setDuration(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-400 mb-1">Assigned Task / Phrase</label>
              <input value={task} onChange={(e) => setTask(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-sm" />
            </div>
            <div className="flex items-end gap-2">
              <button type="button" onClick={() => setIsCorrect((v) => !v)} className={`px-3 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1 ${isCorrect ? 'bg-emerald-600' : 'bg-rose-600'}`}>
                {isCorrect ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                {isCorrect ? 'Correct' : 'Incorrect'}
              </button>
              <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-amber-300 text-xs font-bold">
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>{r} / 5 ★</option>
                ))}
              </select>
              <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-extrabold text-xs">
                Save Trial
              </button>
            </div>
          </form>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
            <Award className="w-5 h-5 text-emerald-400" />
            <div className="text-2xl font-black text-white">{stats.accuracy}%</div>
            <div className="text-xs text-slate-400 font-semibold">Overall Accuracy</div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
            <Clock className="w-5 h-5 text-cyan-400" />
            <div className="text-2xl font-black text-white">{stats.avgTime}s</div>
            <div className="text-xs text-slate-400 font-semibold">Avg Response Time</div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
            <CheckCircle2 className="w-5 h-5 text-blue-400" />
            <div className="text-2xl font-black text-white">{stats.accuracy}%</div>
            <div className="text-xs text-slate-400 font-semibold">Completion Rate</div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
            <Star className="w-5 h-5 text-amber-400" />
            <div className="text-2xl font-black text-white">{stats.satisfaction} / 5</div>
            <div className="text-xs text-slate-400 font-semibold">Satisfaction Index</div>
          </div>
        </div>

        {/* Comparative Accuracy Bars & Summary Table */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-400">
              Comparative Accuracy by Communication Method
            </h3>
            {methods.map((m) => {
              const row = stats.byMethod[m] || { trials: 0, accuracy: 0, avgTime: 0, rating: 0 };
              const barCls = m === 'AI SignSpeak' ? 'bg-emerald-400' : m === 'Written Communication' ? 'bg-blue-400' : 'bg-amber-400';
              return (
                <div key={m} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-white">{m}</span>
                    <span className="text-slate-300">
                      {row.trials > 0 ? `${row.accuracy}% · ${row.avgTime}s avg` : 'No trials'}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                    <div className={`h-full ${barCls}`} style={{ width: `${Math.max(3, row.accuracy)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 overflow-x-auto">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-400 mb-3">
              Method Comparison Summary
            </h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 px-2">Trials</th>
                  <th className="py-2 px-2">Accuracy</th>
                  <th className="py-2 px-2">Time</th>
                  <th className="py-2 pl-2">Rating</th>
                </tr>
              </thead>
              <tbody>
                {methods.map((m) => {
                  const row = stats.byMethod[m] || { trials: 0, accuracy: 0, avgTime: 0, rating: 0 };
                  return (
                    <tr key={m} className="border-b border-slate-900 text-slate-200">
                      <td className="py-2.5 pr-3 font-bold text-white">{m}</td>
                      <td className="py-2.5 px-2">{row.trials}</td>
                      <td className="py-2.5 px-2 text-emerald-400 font-bold">{row.trials > 0 ? `${row.accuracy}%` : '-'}</td>
                      <td className="py-2.5 px-2">{row.trials > 0 ? `${row.avgTime}s` : '-'}</td>
                      <td className="py-2.5 pl-2 text-amber-300 font-bold">{row.trials > 0 ? `${row.rating}/5` : '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Model Evaluation & Provenance Audit */}
      <CurrentModelStatus />

      {/* Held-Out Metrics Dashboard */}
      <ResultsDashboard />

      {/* Computer Vision Pipeline */}
      <ResearchMethodology />

      {/* System Architecture */}
      <ArchitectureDiagram />
    </div>
  );
};
