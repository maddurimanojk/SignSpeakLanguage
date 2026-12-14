import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Search,
  ShieldCheck,
  Volume2,
  VolumeX,
  CheckCircle2,
  Play,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  X,
  Trophy,
  Flame,
  RotateCcw,
  Sparkles,
  Zap,
  Layers,
  Hand,
} from 'lucide-react';
import { LEARN_WORD_SIGNS } from '../data/islCurriculum';
import { useAuth } from '../context/AuthContext';
import { ISLSignItem } from '../types';
import { HandSignDiagram } from '../components/HandSignDiagram';

const PRACTICAL_ISL_SIGNS: ISLSignItem[] = LEARN_WORD_SIGNS;

const ESSENTIAL_SIGN_NAMES = [
  'Hello / Namaste',
  'Help',
  'Water',
  'Food / Eat',
  'Yes',
  'No',
  'Thank You',
  'Please',
  'Doctor',
  'Hospital',
  'Home',
  'Stop',
];

const SIMPLE_TOPICS: { id: string; emoji: string; label: string; sub: string }[] = [
  { id: 'Essential', emoji: '⭐', label: '12 Important Words', sub: 'Start here first (2 min)' },
  { id: 'Emergency', emoji: '🚨', label: 'Help & Doctor', sub: 'Safety & health words' },
  { id: 'Food', emoji: '🍲', label: 'Food & Water', sub: 'Eating, drinking & meals' },
  { id: 'People', emoji: '👨‍👩‍👧', label: 'Family & People', sub: 'Mother, Father, Friend' },
  { id: 'Places', emoji: '🏥', label: 'Home & Places', sub: 'Home, Hospital, Bus' },
  { id: 'Phrases', emoji: '💬', label: 'Daily Talk & Actions', sub: 'Hello, Happy, Yes, Sorry' },
];

export const Learn: React.FC = () => {
  const { settings } = useAuth();
  const [simpleMode, setSimpleMode] = useState<boolean>(true);
  const [learningMethod, setLearningMethod] = useState<'step' | 'flashcard' | 'practice'>('step');
  const [flashcardRevealed, setFlashcardRevealed] = useState<boolean>(false);
  const [autoVoice, setAutoVoice] = useState<boolean>(true);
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
  const [sessionIndex, setSessionIndex] = useState<number | null>(0);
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

  const essentialSigns = useMemo(() => {
    return ESSENTIAL_SIGN_NAMES.map((name) => PRACTICAL_ISL_SIGNS.find((s) => s.name === name)).filter(
      (s): s is ISLSignItem => Boolean(s)
    );
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: PRACTICAL_ISL_SIGNS.length,
      Essential: essentialSigns.length,
    };
    for (const item of PRACTICAL_ISL_SIGNS) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [essentialSigns.length]);

  const filteredSigns = useMemo(() => {
    if (selectedCategory === 'Essential') {
      const q = searchTerm.trim().toLowerCase();
      return q
        ? essentialSigns.filter((s) => s.name.toLowerCase().includes(q) || s.gestureHint.toLowerCase().includes(q))
        : essentialSigns;
    }

    return PRACTICAL_ISL_SIGNS.filter((sign) => {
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
  }, [essentialSigns, selectedCategory, selectedDifficulty, searchTerm]);

  const speakSign = useCallback(
    (text: string, slower = false) => {
      if (!('speechSynthesis' in window) || !text) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = slower ? Math.min(0.85, settings.speechRate) : settings.speechRate;
      utterance.pitch = settings.speechPitch;
      utterance.volume = settings.speechVolume;
      if (settings.speechVoiceURI) {
        const match = window.speechSynthesis.getVoices().find((v) => v.voiceURI === settings.speechVoiceURI);
        if (match) utterance.voice = match;
      }
      window.speechSynthesis.speak(utterance);
    },
    [settings.speechPitch, settings.speechRate, settings.speechVoiceURI, settings.speechVolume]
  );

  const toggleLearned = (id: string) => {
    setLearnedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const openStepCardAt = (index: number, signsList = filteredSigns) => {
    setQuizDeck(null);
    setFlashcardRevealed(false);
    const bounded = Math.max(0, Math.min(index, Math.max(0, signsList.length - 1)));
    setSessionIndex(bounded);
    const target = signsList[bounded];
    if (autoVoice && target) {
      speakSign(target.name, simpleMode);
    }
  };

  const startDailyChallenge = () => {
    const pool = filteredSigns.length >= 4 ? filteredSigns : essentialSigns;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(5, shuffled.length));
    const deck = chosen.map((target) => {
      const distractors = PRACTICAL_ISL_SIGNS.filter((s) => s.id !== target.id)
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
      speakSign(current.target.name, true);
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

  const progressPct = Math.round((learnedIds.length / Math.max(PRACTICAL_ISL_SIGNS.length, 1)) * 100);
  const fullCategories = ['All', 'Essential', 'Emergency', 'Food', 'People', 'Places', 'Phrases'];

  return (
    <div className="space-y-6 pb-12">
      {/* Simple Mode / Full Mode Top Bar */}
      <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSimpleMode(true);
                  setSelectedCategory('Essential');
                  setSelectedDifficulty('All');
                  setSearchTerm('');
                  setSessionIndex(0);
                }}
                className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                  simpleMode
                    ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Easy Quick Learn
              </button>

              <button
                type="button"
                onClick={() => {
                  setSimpleMode(false);
                  if (selectedCategory === 'Essential') setSelectedCategory('All');
                }}
                className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                  !simpleMode
                    ? 'bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/25'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                All {PRACTICAL_ISL_SIGNS.length} Real-Life Signs
              </button>

              <button
                type="button"
                onClick={() => setAutoVoice((v) => !v)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border transition-all ${
                  autoVoice
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {autoVoice ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                Voice: {autoVoice ? 'ON' : 'OFF'}
              </button>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              {simpleMode
                ? `Learn ${PRACTICAL_ISL_SIGNS.length} Real-Life Word Signs`
                : `Word Sign Curriculum (${PRACTICAL_ISL_SIGNS.length} Signs)`}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {simpleMode
                ? 'Word signs only (no numbers or A–Z letters). Pick a learning method below—Step-by-Step Visual, Flashcard Recall, Mirror Practice, or 5-Sign Picture Quiz.'
                : `Browse, listen, and practice all ${PRACTICAL_ISL_SIGNS.length} real-life ISL word & phrase signs across daily topics.`}
            </p>
          </div>

          <div className="glass-badge p-5 rounded-2xl border border-slate-800 min-w-[260px] space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">{simpleMode ? 'Signs You Know' : 'Session Progress'}</span>
              <span className="text-cyan-400">
                {learnedIds.length} / {PRACTICAL_ISL_SIGNS.length} ({progressPct}%)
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
                  setSelectedCategory('Essential');
                  openStepCardAt(0, essentialSigns);
                }}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-black flex items-center justify-center gap-2 hover:opacity-95"
              >
                <Zap className="w-4 h-4" aria-hidden="true" />
                Quick Learn: 12 Important Signs
              </button>
              <button
                type="button"
                onClick={startDailyChallenge}
                className="w-full py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-amber-500/25"
              >
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                5-Sign Picture Game ({challengeStreak} <Flame className="w-3.5 h-3.5 text-orange-400 inline" />)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Big Icon Topic Picker (Simple & Fast for Anyone) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {SIMPLE_TOPICS.map((topic) => {
          const active = selectedCategory === topic.id;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => {
                setSelectedCategory(topic.id);
                setSelectedDifficulty('All');
                const nextList =
                  topic.id === 'Essential'
                    ? essentialSigns
                    : PRACTICAL_ISL_SIGNS.filter((s) => s.category === topic.id);
                openStepCardAt(0, nextList);
              }}
              className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-1 ${
                active
                  ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-lg shadow-cyan-500/10'
                  : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              <span className="text-2xl leading-none">{topic.emoji}</span>
              <span className="text-xs font-black leading-tight mt-1">{topic.label}</span>
              <span className="text-[11px] text-slate-400 leading-tight">{topic.sub}</span>
            </button>
          );
        })}
      </div>

      {/* Learning Method Switcher */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-cyan-400">
          <Hand className="w-4 h-4" />
          <span>Learning Method</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setQuizDeck(null);
              setLearningMethod('step');
              if (sessionIndex === null) setSessionIndex(0);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
              !quizDeck && learningMethod === 'step'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            1. Step-by-Step Visual
          </button>
          <button
            type="button"
            onClick={() => {
              setQuizDeck(null);
              setLearningMethod('flashcard');
              setFlashcardRevealed(false);
              if (sessionIndex === null) setSessionIndex(0);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
              !quizDeck && learningMethod === 'flashcard'
                ? 'bg-purple-500 text-white'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            2. Flashcard Flip Recall
          </button>
          <button
            type="button"
            onClick={() => {
              setQuizDeck(null);
              setLearningMethod('practice');
              if (sessionIndex === null) setSessionIndex(0);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
              !quizDeck && learningMethod === 'practice'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            3. Mirror &amp; Camera Practice
          </button>
          <button
            type="button"
            onClick={startDailyChallenge}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
              quizDeck
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 border border-slate-800 text-amber-300 hover:border-amber-500/40'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            4. 5-Sign Picture Quiz
          </button>
        </div>
      </div>

      {/* 5-Sign Picture Game */}
      {quizDeck && (
        <div
          role="region"
          aria-label="5-Sign Picture Game"
          className="glass-panel p-6 sm:p-8 rounded-3xl border border-amber-500/40 bg-slate-900/95 space-y-5 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                Picture Game • {quizFinished ? 'Done!' : `${quizIndex + 1} of ${quizDeck.length}`}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-800 text-cyan-300 text-xs font-bold">
                Score: {quizScore} / {quizDeck.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setQuizDeck(null)}
              aria-label="Close picture game"
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {quizFinished ? (
            <div className="text-center space-y-4 py-6">
              <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
              <h2 className="text-2xl font-black text-white">
                Great Job! {quizScore} / {quizDeck.length} Correct
              </h2>
              <p className="text-sm text-slate-300 max-w-md mx-auto">
                {quizScore >= Math.ceil(quizDeck.length * 0.6)
                  ? `Awesome! Your learning streak is now ${challengeStreak}.`
                  : 'Good try! Play one more quick round to build your streak.'}
              </p>
              <button
                type="button"
                onClick={startDailyChallenge}
                className="px-6 py-3 rounded-xl bg-amber-500 text-slate-950 text-sm font-black inline-flex items-center gap-2 hover:bg-amber-400"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
            </div>
          ) : (
            (() => {
              const currentQ = quizDeck[quizIndex];
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <HandSignDiagram sign={currentQ.target} />
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm text-cyan-300 font-bold leading-relaxed">
                        👉 {currentQ.target.gestureHint}
                      </p>
                      <button
                        type="button"
                        onClick={() => speakSign(currentQ.target.gestureHint, true)}
                        className="shrink-0 p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300"
                        title="Hear hint aloud"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-xl font-black text-white">Which sign matches this hand picture?</h3>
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
                            className={`p-4 rounded-2xl border text-left font-black text-base transition-all ${btnClass}`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>

                    {selectedOption !== null && (
                      <div className="flex items-center justify-between pt-2">
                        <span
                          className={`text-sm font-black ${
                            selectedOption === currentQ.target.name ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {selectedOption === currentQ.target.name
                            ? '✓ Correct!'
                            : `Answer: ${currentQ.target.name}`}
                        </span>
                        <button
                          type="button"
                          onClick={handleNextQuizQuestion}
                          className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 text-sm font-black inline-flex items-center gap-1"
                        >
                          {quizIndex + 1 >= quizDeck.length ? 'See Score' : 'Next'}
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

      {/* Step-by-Step Big Visual Lesson Card */}
      {activeSessionSign && !quizDeck && (
        <div
          role="region"
          aria-label="Step-by-Step Hand Sign Lesson"
          className="glass-panel p-6 sm:p-8 rounded-3xl border-2 border-cyan-500/40 bg-slate-900/95 space-y-5 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-3.5 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-black">
                Step {(sessionIndex ?? 0) + 1} of {filteredSigns.length}
              </span>
              {learnedIds.includes(activeSessionSign.id) && (
                <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black">
                  ✓ Learned
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSessionIndex(null)}
              aria-label="Close big sign card"
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800">
              {learningMethod === 'flashcard' && !flashcardRevealed ? (
                <button
                  type="button"
                  onClick={() => {
                    setFlashcardRevealed(true);
                    if (autoVoice) speakSign(activeSessionSign.name, true);
                  }}
                  className="w-full min-h-[260px] flex flex-col items-center justify-center gap-3 text-center p-6 rounded-2xl bg-gradient-to-br from-purple-950/50 to-slate-950 border-2 border-dashed border-purple-500/50 hover:border-purple-400 transition-all"
                >
                  <Layers className="w-10 h-10 text-purple-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-purple-300">
                    Flashcard Memory Test
                  </span>
                  <span className="text-3xl font-black text-white">{activeSessionSign.name}</span>
                  <span className="text-xs text-slate-300 max-w-xs">
                    Try making this hand sign from memory first, then tap here to reveal the hand diagram!
                  </span>
                </button>
              ) : (
                <HandSignDiagram sign={activeSessionSign} />
              )}
            </div>

            <div className="space-y-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                  Word Sign ({activeSessionSign.category})
                </span>
                <h2 className="text-3xl sm:text-5xl font-black text-white mt-1">{activeSessionSign.name}</h2>
              </div>

              {learningMethod === 'practice' ? (
                <div className="p-4 rounded-2xl bg-slate-950 border border-emerald-500/30 space-y-2.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 block">
                    3-Step Mirror Practice Guide
                  </span>
                  <p className="text-xs text-slate-200 font-semibold">
                    <strong className="text-cyan-300">Step 1 (Posture):</strong> {activeSessionSign.description}
                  </p>
                  <p className="text-sm text-white font-bold">
                    <strong className="text-emerald-300">Step 2 (Hand Shape):</strong> 👉 {activeSessionSign.gestureHint}
                  </p>
                  <p className="text-xs text-slate-300">
                    <strong className="text-amber-300">Step 3 (Verify):</strong> Hold steady in front of your camera and speak/test once learned.
                  </p>
                </div>
              ) : learningMethod === 'flashcard' && !flashcardRevealed ? (
                <button
                  type="button"
                  onClick={() => setFlashcardRevealed(true)}
                  className="w-full p-4 rounded-2xl bg-purple-500/15 border border-purple-500/40 text-purple-200 text-sm font-black hover:bg-purple-500/25"
                >
                  Tap to Reveal Hand Diagram &amp; Answer
                </button>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 block">
                    How to Make This Hand Sign
                  </span>
                  <p className="text-base sm:text-lg text-white font-bold leading-snug">
                    👉 {activeSessionSign.gestureHint}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => speakSign(activeSessionSign.name, true)}
                  className="py-3.5 px-4 rounded-2xl bg-cyan-500 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-2 hover:bg-cyan-400"
                >
                  <Volume2 className="w-5 h-5" />
                  Hear Word
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!learnedIds.includes(activeSessionSign.id)) {
                      toggleLearned(activeSessionSign.id);
                    }
                    const next = Math.min(filteredSigns.length - 1, (sessionIndex ?? 0) + 1);
                    if (next > (sessionIndex ?? 0)) {
                      openStepCardAt(next);
                    }
                  }}
                  className="py-3.5 px-4 rounded-2xl bg-emerald-500 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-2 hover:bg-emerald-400"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  {learnedIds.includes(activeSessionSign.id) ? 'I Know This ✓' : 'Got It & Next →'}
                </button>
              </div>

              <Link
                to="/translate"
                className="w-full py-3 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-extrabold flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 text-cyan-400" />
                Practice on Live Camera
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => openStepCardAt(Math.max(0, (sessionIndex ?? 0) - 1))}
              disabled={(sessionIndex ?? 0) <= 0}
              className="px-5 py-3 rounded-xl bg-slate-800 text-white text-sm font-black inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>

            <button
              type="button"
              onClick={() => openStepCardAt(Math.min(filteredSigns.length - 1, (sessionIndex ?? 0) + 1))}
              disabled={(sessionIndex ?? 0) >= filteredSigns.length - 1}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-sm font-black inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              Next Sign
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Search & Full Filter Bar (Always reachable, cleaner in Simple Mode) */}
      {!simpleMode && (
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
                placeholder={`Search across ${PRACTICAL_ISL_SIGNS.length} word signs (Water, Happy, Doctor...)`}
                className="block w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-sm font-medium transition-all"
              />
            </div>

            <select
              aria-label="Filter by difficulty"
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="w-full md:w-auto px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-cyan-500"
            >
              <option value="All">All Levels</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {fullCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setSessionIndex(0);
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
      )}

      {/* Visual Hand Sign Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredSigns.map((sign, idx) => {
          const isLearned = learnedIds.includes(sign.id);
          return (
            <div
              key={sign.id}
              className={`glass-panel p-5 rounded-3xl border space-y-4 transition-all group flex flex-col justify-between ${
                isLearned ? 'border-emerald-500/50 bg-emerald-950/10' : 'border-slate-800 hover:border-cyan-500/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-2xl font-black text-white group-hover:text-cyan-400 transition-colors">
                    {sign.name}
                  </h3>
                  {!simpleMode && (
                    <span className="text-[11px] font-bold text-slate-400">
                      {sign.category} • {sign.difficulty}
                    </span>
                  )}
                </div>

                {!simpleMode ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[10px] font-bold flex items-center gap-1 shrink-0">
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                    AI Supported
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => openStepCardAt(idx)}
                    className="px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-extrabold shrink-0"
                  >
                    Big View
                  </button>
                )}
              </div>

              <HandSignDiagram sign={sign} compact />

              <p className="text-sm text-slate-200 font-semibold bg-slate-950 p-3.5 rounded-xl border border-slate-800 leading-relaxed">
                👉 {sign.gestureHint}
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => speakSign(sign.name, true)}
                  aria-label={`Listen to ${sign.name}`}
                  className="py-2.5 px-3 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25 text-xs font-black inline-flex items-center justify-center gap-1.5"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  Hear
                </button>

                <button
                  type="button"
                  onClick={() => toggleLearned(sign.id)}
                  aria-pressed={isLearned}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 border transition-all ${
                    isLearned
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {isLearned ? 'Done ✓' : 'Got It'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
