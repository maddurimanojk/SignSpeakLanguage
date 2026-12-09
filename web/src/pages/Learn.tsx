import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Search,
  ShieldCheck,
  Volume2,
  CheckCircle2,
  Play,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  X,
  Trophy,
  Flame,
  RotateCcw,
} from 'lucide-react';
import { ISL_CURRICULUM } from '../data/islCurriculum';
import { useAuth } from '../context/AuthContext';
import { ISLSignItem } from '../types';
import { HandSignDiagram } from '../components/HandSignDiagram';

export const Learn: React.FC = () => {
  const { settings } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [learnedIds, setLearnedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('signspeak_learned_signs') || '[]');
    } catch {
      return [];
    }
  });
  const [sessionIndex, setSessionIndex] = useState<number | null>(null);
  const [challengeStreak, setChallengeStreak] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem('signspeak_challenge_streak') || '0', 10) || 0;
    } catch {
      return 0;
    }
  });
  const [quizDeck, setQuizDeck] = useState<{ target: ISLSignItem; options: string[] }[] | null>(null);
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState<number>(0);
  const [quizFinished, setQuizFinished] = useState<boolean>(false);

  useEffect(() => {
    localStorage.setItem('signspeak_learned_signs', JSON.stringify(learnedIds));
  }, [learnedIds]);

  const categories = ['All', 'Basic', 'People', 'Food', 'Places', 'Emergency', 'Phrases'];

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: ISL_CURRICULUM.length };
    for (const item of ISL_CURRICULUM) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredSigns = useMemo(() => {
    return ISL_CURRICULUM.filter((sign) => {
      const matchesCategory = selectedCategory === 'All' || sign.category === selectedCategory;
      const matchesDifficulty = selectedDifficulty === 'All' || sign.difficulty === selectedDifficulty;
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        sign.name.toLowerCase().includes(q) ||
        sign.description.toLowerCase().includes(q) ||
        sign.gestureHint.toLowerCase().includes(q);
      return matchesCategory && matchesDifficulty && matchesSearch;
    });
  }, [selectedCategory, selectedDifficulty, searchTerm]);

  const speakSign = (text: string) => {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = settings.speechRate;
    utterance.pitch = settings.speechPitch;
    utterance.volume = settings.speechVolume;
    if (settings.speechVoiceURI) {
      const match = window.speechSynthesis.getVoices().find((v) => v.voiceURI === settings.speechVoiceURI);
      if (match) utterance.voice = match;
    }
    window.speechSynthesis.speak(utterance);
  };

  const toggleLearned = (id: string) => {
    setLearnedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const startDailyChallenge = () => {
    const pool = filteredSigns.length >= 4 ? filteredSigns : ISL_CURRICULUM;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(5, shuffled.length));
    const deck = chosen.map((target) => {
      const distractors = ISL_CURRICULUM.filter((s) => s.id !== target.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((s) => s.name);
      const options = [target.name, ...distractors].sort(() => Math.random() - 0.5);
      return { target, options };
    });
    setSessionIndex(null);
    setQuizDeck(deck);
    setQuizIndex(0);
    setSelectedOption(null);
    setQuizScore(0);
    setQuizFinished(false);
  };

  const handleAnswerQuiz = (option: string) => {
    if (!quizDeck || selectedOption !== null) return;
    const current = quizDeck[quizIndex];
    setSelectedOption(option);
    if (option === current.target.name) {
      setQuizScore((prev) => prev + 1);
      speakSign(current.target.name);
      if (!learnedIds.includes(current.target.id)) {
        setLearnedIds((prev) => [...prev, current.target.id]);
      }
    }
  };

  const handleNextQuizQuestion = () => {
    if (!quizDeck) return;
    if (quizIndex + 1 >= quizDeck.length) {
      setQuizFinished(true);
      if (quizScore >= Math.ceil(quizDeck.length * 0.6)) {
        const nextStreak = challengeStreak + 1;
        setChallengeStreak(nextStreak);
        localStorage.setItem('signspeak_challenge_streak', String(nextStreak));
      }
    } else {
      setQuizIndex((prev) => prev + 1);
      setSelectedOption(null);
    }
  };

  const activeSessionSign: ISLSignItem | null =
    sessionIndex !== null && filteredSigns.length > 0
      ? filteredSigns[Math.min(sessionIndex, filteredSigns.length - 1)]
      : null;

  const progressPct = Math.round((learnedIds.length / ISL_CURRICULUM.length) * 100);

  return (
    <div className="space-y-8 pb-12">
      {/* Top Header + Learning Session Progress */}
      <div className="glass-panel p-8 sm:p-10 rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-bold uppercase tracking-wider">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              AI-Supported ISL Learning Curriculum ({ISL_CURRICULUM.length} Signs)
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Learn Indian Sign Language (ISL)
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Master {ISL_CURRICULUM.length} AI-model-supported ISL gestures across alphabets, numbers, people, daily food, places, emergency, and conversational phrases with voice playback.
            </p>
          </div>

          <div className="glass-badge p-5 rounded-2xl border border-slate-800 min-w-[260px] space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">Session Progress</span>
              <span className="text-cyan-400">
                {learnedIds.length} / {ISL_CURRICULUM.length} ({progressPct}%)
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuizDeck(null);
                  setSessionIndex(0);
                }}
                disabled={filteredSigns.length === 0}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Start Guided Learning Session
              </button>
              <button
                type="button"
                onClick={startDailyChallenge}
                className="w-full py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-amber-500/25"
              >
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                Daily 5-Sign Challenge ({challengeStreak} Streak <Flame className="w-3.5 h-3.5 text-orange-400 inline" />)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Daily 5-Sign Visual Hand Challenge */}
      {quizDeck && (
        <div
          role="region"
          aria-label="Daily 5-Sign Challenge Quiz"
          className="glass-panel p-6 sm:p-8 rounded-3xl border border-amber-500/40 bg-slate-900/95 space-y-5 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                Daily Challenge • {quizFinished ? 'Completed' : `Question ${quizIndex + 1} of ${quizDeck.length}`}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-800 text-cyan-300 text-xs font-bold">
                Score: {quizScore} / {quizDeck.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setQuizDeck(null)}
              aria-label="Close daily challenge"
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {quizFinished ? (
            <div className="text-center space-y-4 py-6">
              <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
              <h2 className="text-2xl font-black text-white">
                Challenge Complete: {quizScore} / {quizDeck.length} Correct
              </h2>
              <p className="text-sm text-slate-300 max-w-md mx-auto">
                {quizScore >= Math.ceil(quizDeck.length * 0.6)
                  ? `Great work! Your learning streak is now ${challengeStreak}. Correctly identified signs have been marked as mastered.`
                  : 'Keep practicing! Score at least 3/5 to extend your daily challenge streak.'}
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={startDailyChallenge}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 hover:bg-amber-400"
                >
                  <RotateCcw className="w-4 h-4" />
                  Play Another 5-Sign Round
                </button>
              </div>
            </div>
          ) : (
            (() => {
              const currentQ = quizDeck[quizIndex];
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <HandSignDiagram sign={currentQ.target} />
                    <p className="text-xs text-cyan-300 font-semibold leading-relaxed">
                      Hint: {currentQ.target.gestureHint}
                    </p>
                    <span className="text-[11px] text-slate-400 block">
                      Category: {currentQ.target.category} • Meaning clue: {currentQ.target.description}
                    </span>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-xl font-black text-white">
                      Which ISL sign matches this hand posture?
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {currentQ.options.map((option) => {
                        const isPicked = selectedOption === option;
                        const isAnswer = option === currentQ.target.name;
                        let btnClass = 'bg-slate-950 border-slate-800 text-white hover:border-cyan-500/50';
                        if (selectedOption !== null) {
                          if (isAnswer) {
                            btnClass = 'bg-emerald-500/20 border-emerald-500 text-emerald-300';
                          } else if (isPicked) {
                            btnClass = 'bg-rose-500/20 border-rose-500 text-rose-300';
                          } else {
                            btnClass = 'bg-slate-950 border-slate-800 text-slate-500';
                          }
                        }
                        return (
                          <button
                            key={option}
                            type="button"
                            disabled={selectedOption !== null}
                            onClick={() => handleAnswerQuiz(option)}
                            className={`p-3.5 rounded-2xl border text-left font-extrabold text-sm transition-all ${btnClass}`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>

                    {selectedOption !== null && (
                      <div className="flex items-center justify-between pt-2">
                        <span
                          className={`text-xs font-extrabold ${
                            selectedOption === currentQ.target.name ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {selectedOption === currentQ.target.name
                            ? 'Correct! Added to your mastered signs.'
                            : `Answer: ${currentQ.target.name}`}
                        </span>
                        <button
                          type="button"
                          onClick={handleNextQuizQuestion}
                          className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-black inline-flex items-center gap-1"
                        >
                          {quizIndex + 1 >= quizDeck.length ? 'Finish Challenge' : 'Next Sign'}
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* Guided Interactive Practice Session Card */}
      {activeSessionSign && (
        <div
          role="region"
          aria-label="Active Guided Learning Session"
          className="glass-panel p-6 sm:p-8 rounded-3xl border border-cyan-500/40 bg-slate-900/95 space-y-5 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-extrabold">
                Guided Session • Card {(sessionIndex ?? 0) + 1} of {filteredSigns.length}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                AI Model Supported
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSessionIndex(null)}
              aria-label="Close guided learning session"
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {activeSessionSign.category} • {activeSessionSign.difficulty}
              </span>
              <h2 className="text-3xl font-black text-white">{activeSessionSign.name}</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{activeSessionSign.description}</p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
              <HandSignDiagram sign={activeSessionSign} />

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 block mb-1">
                  Gesture Posture Instructions
                </span>
                <p className="text-sm text-slate-200 font-medium leading-relaxed">
                  👉 {activeSessionSign.gestureHint}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => speakSign(activeSessionSign.name)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Volume2 className="w-4 h-4" />
                  Speak Word
                </button>

                <button
                  type="button"
                  onClick={() => toggleLearned(activeSessionSign.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
                    learnedIds.includes(activeSessionSign.id)
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-200'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {learnedIds.includes(activeSessionSign.id) ? 'Learned ✓' : 'Mark as Learned'}
                </button>

                <Link
                  to="/translate"
                  className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  Try in Translator
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setSessionIndex((i) => Math.max(0, (i ?? 0) - 1))}
              disabled={(sessionIndex ?? 0) <= 0}
              className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous Sign
            </button>

            <button
              type="button"
              onClick={() => {
                const next = Math.min(filteredSigns.length - 1, (sessionIndex ?? 0) + 1);
                setSessionIndex(next);
                speakSign(filteredSigns[next]?.name || '');
              }}
              disabled={(sessionIndex ?? 0) >= filteredSigns.length - 1}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              Next Sign
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Filter and Search Controls */}
      <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative flex-1 w-full">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
              <Search className="w-4 h-4" aria-hidden="true" />
            </div>
            <input
              type="text"
              aria-label="Search ISL signs"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={`Search across ${ISL_CURRICULUM.length} ISL signs, descriptions, or gesture hints...`}
              className="block w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-sm font-medium transition-all"
            />
          </div>

          <select
            aria-label="Filter by difficulty"
            value={selectedDifficulty}
            onChange={(e) => setSelectedDifficulty(e.target.value)}
            className="w-full md:w-auto px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-cyan-500"
          >
            <option value="All">All Difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setSessionIndex(null);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                selectedCategory === cat
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md'
                  : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
              }`}
            >
              {cat} ({categoryCounts[cat] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredSigns.map((sign) => {
          const isLearned = learnedIds.includes(sign.id);
          return (
            <div
              key={sign.id}
              className={`glass-panel p-6 rounded-3xl border space-y-4 transition-all group flex flex-col justify-between ${
                isLearned ? 'border-emerald-500/40' : 'border-slate-800 hover:border-cyan-500/40'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 text-[11px] font-extrabold uppercase">
                    {sign.category} • {sign.difficulty}
                  </span>

                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[10px] font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                    AI Model Supported
                  </span>
                </div>

                <h3 className="text-xl font-extrabold text-white group-hover:text-cyan-400 transition-colors">
                  {sign.name}
                </h3>

                <p className="text-xs text-slate-400 leading-relaxed">{sign.description}</p>
              </div>

              <div className="pt-4 border-t border-slate-800/80 space-y-3">
                <HandSignDiagram sign={sign} compact />

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Gesture Posture Hint
                  </span>
                  <p className="text-xs text-slate-300 font-medium bg-slate-950 p-3 rounded-xl border border-slate-800 leading-relaxed">
                    👉 {sign.gestureHint}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => speakSign(sign.name)}
                    aria-label={`Listen to ${sign.name}`}
                    className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-cyan-400 hover:border-cyan-500/40 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Speak
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleLearned(sign.id)}
                    aria-pressed={isLearned}
                    className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-all ${
                      isLearned
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {isLearned ? 'Learned' : 'Mark Learned'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
