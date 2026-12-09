import React, { useState, useEffect, useRef } from 'react';
import {
  AlertOctagon,
  Volume2,
  Maximize2,
  X,
  Plus,
  Trash2,
  HeartPulse,
  Mic,
  MicOff,
  MessageSquare,
  Send,
  ShieldAlert,
  Save,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface QuickPhrase {
  id: string;
  category: 'Emergency' | 'Hospital' | 'Travel' | 'Shopping' | 'Daily' | 'Custom';
  text: string;
}

interface EmergencyCard {
  name: string;
  bloodGroup: string;
  allergies: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  communicationNote: string;
}

const DEFAULT_PHRASES: QuickPhrase[] = [
  // Emergency
  { id: 'em1', category: 'Emergency', text: 'I cannot speak. Please read my screen.' },
  { id: 'em2', category: 'Emergency', text: 'I am Deaf / Hard of Hearing. Please write or speak slowly.' },
  { id: 'em3', category: 'Emergency', text: 'Emergency! Please help me call an ambulance.' },
  { id: 'em4', category: 'Emergency', text: 'Please call my emergency contact right now.' },
  // Hospital
  { id: 'ho1', category: 'Hospital', text: 'I need to see a doctor.' },
  { id: 'ho2', category: 'Hospital', text: 'I have pain / fever. Please check me.' },
  { id: 'ho3', category: 'Hospital', text: 'Where is the pharmacy for this medicine?' },
  { id: 'ho4', category: 'Hospital', text: 'I have a medicine allergy. Please check my Medical ID.' },
  // Travel
  { id: 'tr1', category: 'Travel', text: 'Where is the nearest bus stop or train station?' },
  { id: 'tr2', category: 'Travel', text: 'Please tell me when my stop arrives.' },
  { id: 'tr3', category: 'Travel', text: 'I am lost. Can you help me with directions?' },
  { id: 'tr4', category: 'Travel', text: 'How long will it take to reach there?' },
  // Shopping
  { id: 'sh1', category: 'Shopping', text: 'How much does this cost?' },
  { id: 'sh2', category: 'Shopping', text: 'Please give me the bill / receipt.' },
  { id: 'sh3', category: 'Shopping', text: 'Can I pay using UPI or cash?' },
  { id: 'sh4', category: 'Shopping', text: 'I would like drinking water and food, please.' },
  // Daily
  { id: 'da1', category: 'Daily', text: 'Hello! Nice to meet you.' },
  { id: 'da2', category: 'Daily', text: 'Thank you very much for your patience.' },
  { id: 'da3', category: 'Daily', text: 'Please wait a moment while I type.' },
  { id: 'da4', category: 'Daily', text: 'Could you please repeat that slowly?' },
];

const DEFAULT_MEDICAL_CARD: EmergencyCard = {
  name: '',
  bloodGroup: '',
  allergies: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  communicationNote: 'I use Indian Sign Language (ISL) and text-to-speech to communicate.',
};

export const LifeHub: React.FC = () => {
  const { settings } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [typedText, setTypedText] = useState<string>('');
  const [fullscreenText, setFullscreenText] = useState<string | null>(null);
  const [customPhrases, setCustomPhrases] = useState<QuickPhrase[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('signspeak_custom_phrases') || '[]');
    } catch {
      return [];
    }
  });
  const [newCustomPhrase, setNewCustomPhrase] = useState<string>('');

  const [medicalCard, setMedicalCard] = useState<EmergencyCard>(() => {
    try {
      return { ...DEFAULT_MEDICAL_CARD, ...JSON.parse(localStorage.getItem('signspeak_medical_card') || '{}') };
    } catch {
      return DEFAULT_MEDICAL_CARD;
    }
  });
  const [cardSaved, setCardSaved] = useState<boolean>(false);

  // Two-Way Listener (Speech-to-Captions for Hearing Person's Reply)
  const [isListening, setIsListening] = useState<boolean>(false);
  const [listenerTranscript, setListenerTranscript] = useState<string>('');
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    localStorage.setItem('signspeak_custom_phrases', JSON.stringify(customPhrases));
  }, [customPhrases]);

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setSpeechSupported(false);
    }
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const speakPhrase = (text: string, urgent = false) => {
    if (!('speechSynthesis' in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = urgent ? 0.95 : settings.speechRate;
    u.pitch = settings.speechPitch;
    u.volume = urgent ? 1.0 : settings.speechVolume;
    if (settings.speechVoiceURI) {
      const match = window.speechSynthesis.getVoices().find((v) => v.voiceURI === settings.speechVoiceURI);
      if (match) u.voice = match;
    }
    window.speechSynthesis.speak(u);
  };

  const triggerEmergencySOS = () => {
    const sosMsg = medicalCard.name
      ? `Emergency! My name is ${medicalCard.name}. I cannot speak. Please read my screen and help me.`
      : 'Emergency! I cannot speak. Please read my screen and help me immediately.';
    setTypedText(sosMsg);
    setFullscreenText(sosMsg);
    speakPhrase(sosMsg, true);
  };

  const toggleListenerMic = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setSpeechSupported(false);
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SR();
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: any) => {
      let full = '';
      for (let i = 0; i < event.results.length; i++) {
        full += event.results[i][0].transcript + ' ';
      }
      setListenerTranscript(full.trim());
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const addCustomPhrase = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCustomPhrase.trim();
    if (!trimmed) return;
    setCustomPhrases((prev) => [{ id: `cu_${Date.now()}`, category: 'Custom', text: trimmed }, ...prev]);
    setNewCustomPhrase('');
  };

  const deleteCustomPhrase = (id: string) => {
    setCustomPhrases((prev) => prev.filter((p) => p.id !== id));
  };

  const saveMedicalCard = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('signspeak_medical_card', JSON.stringify(medicalCard));
    setCardSaved(true);
    setTimeout(() => setCardSaved(false), 3000);
  };

  const allPhrases = [...customPhrases, ...DEFAULT_PHRASES];
  const categories = ['All', 'Custom', 'Emergency', 'Hospital', 'Travel', 'Shopping', 'Daily'];
  const visiblePhrases = allPhrases.filter((p) => selectedCategory === 'All' || p.category === selectedCategory);

  return (
    <div className="space-y-8 pb-12">
      {/* Fullscreen "Show to Listener" Big Display Modal */}
      {fullscreenText && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen Message Display"
          className="fixed inset-0 z-[100] bg-slate-950/98 flex flex-col items-center justify-center p-6 sm:p-12 text-center"
        >
          <button
            type="button"
            onClick={() => setFullscreenText(null)}
            aria-label="Close fullscreen message"
            className="absolute top-6 right-6 p-3 rounded-2xl bg-slate-800 text-white hover:bg-slate-700"
          >
            <X className="w-6 h-6" />
          </button>

          <span className="text-xs font-extrabold uppercase tracking-widest text-cyan-400 mb-6">
            SignSpeak AI • Read Screen Message
          </span>
          <p className="text-3xl sm:text-5xl lg:text-6xl font-black text-white leading-tight max-w-5xl break-words">
            {fullscreenText}
          </p>

          {medicalCard.emergencyContactPhone && (
            <div className="mt-8 p-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm font-bold">
              Emergency Contact: {medicalCard.emergencyContactName || 'Family'} ({medicalCard.emergencyContactPhone})
              {medicalCard.bloodGroup ? ` • Blood Group: ${medicalCard.bloodGroup}` : ''}
              {medicalCard.allergies ? ` • Allergies: ${medicalCard.allergies}` : ''}
            </div>
          )}

          <div className="mt-8 flex gap-4">
            <button
              type="button"
              onClick={() => speakPhrase(fullscreenText, true)}
              className="px-6 py-3.5 rounded-2xl bg-cyan-500 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2"
            >
              <Volume2 className="w-5 h-5" />
              Speak Aloud Again
            </button>
          </div>
        </div>
      )}

      {/* Header + 1-Tap SOS */}
      <div className="glass-panel p-8 rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold uppercase tracking-wider">
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            Daily Life AAC & Emergency Support
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Life Assistant & Quick Communicator
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            1-tap spoken sentences, fullscreen display cards, two-way live voice captions for listeners, and your personal Medical ID — ready anytime even without a camera.
          </p>
        </div>

        <button
          type="button"
          onClick={triggerEmergencySOS}
          className="px-6 py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm shadow-xl shadow-rose-600/30 inline-flex items-center justify-center gap-2.5 shrink-0 transition-all"
        >
          <AlertOctagon className="w-6 h-6" aria-hidden="true" />
          1-TAP EMERGENCY SOS
        </button>
      </div>

      {/* Type-to-Speak + Two-Way Conversation Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Type to Speak & Show Fullscreen */}
        <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-cyan-400 font-extrabold text-sm">
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            Your Message (Speak Aloud or Show Big Text)
          </div>

          <textarea
            rows={3}
            aria-label="Type a message to speak aloud or display fullscreen"
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder="Type anything you want to say... or tap any phrase tile below!"
            className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-white text-base font-semibold placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => speakPhrase(typedText)}
              disabled={!typedText.trim()}
              className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-extrabold text-xs inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Volume2 className="w-4 h-4" />
              Speak Aloud
            </button>

            <button
              type="button"
              onClick={() => typedText.trim() && setFullscreenText(typedText)}
              disabled={!typedText.trim()}
              className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Maximize2 className="w-4 h-4 text-cyan-400" />
              Show Fullscreen
            </button>

            <button
              type="button"
              onClick={() => setTypedText('')}
              className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400"
              aria-label="Clear typed message"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right: Two-Way Listener (Convert Other Person's Voice to Captions) */}
        <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-400 font-extrabold text-sm">
              <Mic className="w-4 h-4" aria-hidden="true" />
              Listener Reply Captions (Voice → Text)
            </div>

            <button
              type="button"
              onClick={toggleListenerMic}
              disabled={!speechSupported}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40'
              }`}
            >
              {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {isListening ? 'Stop Listening' : 'Listen to Reply'}
            </button>
          </div>

          <div
            aria-live="polite"
            className="min-h-[104px] p-4 rounded-2xl bg-slate-950 border border-slate-800 text-sm text-slate-200 font-semibold leading-relaxed"
          >
            {listenerTranscript ? (
              listenerTranscript
            ) : (
              <span className="text-slate-500 italic text-xs">
                {speechSupported
                  ? 'Tap "Listen to Reply" so a hearing person (doctor, cashier, friend) can speak and their reply appears here as live text.'
                  : 'Browser voice recognition is unavailable here. They can type a reply directly below.'}
              </span>
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Other person typed reply"
              value={listenerTranscript}
              onChange={(e) => setListenerTranscript(e.target.value)}
              placeholder="Or hand the keyboard/phone for them to type a reply..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={() => setListenerTranscript('')}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400 hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* Quick-Speak Daily Life Phrase Board */}
      <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-slate-800 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-white">Daily Life Quick-Speak Board</h2>
            <p className="text-xs text-slate-400">
              Tap any card to speak it aloud immediately, or add your own personal phrases
            </p>
          </div>

          <form onSubmit={addCustomPhrase} className="flex gap-2">
            <input
              type="text"
              value={newCustomPhrase}
              onChange={(e) => setNewCustomPhrase(e.target.value)}
              placeholder="Add custom phrase (e.g., home address)..."
              className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-cyan-500 w-60"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-cyan-500 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Save
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedCategory === cat
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white'
                  : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {visiblePhrases.map((phrase) => (
            <div
              key={phrase.id}
              className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all ${
                phrase.category === 'Emergency'
                  ? 'bg-rose-950/20 border-rose-500/30 hover:border-rose-400'
                  : 'bg-slate-950 border-slate-800 hover:border-cyan-500/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {phrase.category}
                </span>
                {phrase.category === 'Custom' && (
                  <button
                    type="button"
                    onClick={() => deleteCustomPhrase(phrase.id)}
                    aria-label="Delete custom phrase"
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <p className="text-sm font-bold text-white leading-snug">{phrase.text}</p>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTypedText(phrase.text);
                    speakPhrase(phrase.text, phrase.category === 'Emergency');
                  }}
                  className="flex-1 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-cyan-300 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Speak
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreenText(phrase.text)}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300"
                  title="Show Fullscreen"
                  aria-label={`Show ${phrase.text} fullscreen`}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Personal Medical & Emergency ID Card */}
      <form onSubmit={saveMedicalCard} className="glass-panel p-6 sm:p-8 rounded-3xl border border-slate-800 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5 text-rose-400 font-extrabold text-base">
            <HeartPulse className="w-5 h-5" aria-hidden="true" />
            Personal Medical & Emergency ID Card
          </div>
          <button
            type="button"
            onClick={() =>
              setFullscreenText(
                `EMERGENCY ID — Name: ${medicalCard.name || 'Not Set'} | ${medicalCard.communicationNote}`
              )
            }
            className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold"
          >
            Display ID Fullscreen
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="med-name" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Full Name
            </label>
            <input
              id="med-name"
              type="text"
              value={medicalCard.name}
              onChange={(e) => setMedicalCard({ ...medicalCard, name: e.target.value })}
              placeholder="Your Name"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm"
            />
          </div>

          <div>
            <label htmlFor="med-blood" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Blood Group
            </label>
            <input
              id="med-blood"
              type="text"
              value={medicalCard.bloodGroup}
              onChange={(e) => setMedicalCard({ ...medicalCard, bloodGroup: e.target.value })}
              placeholder="e.g., O+, B+"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm"
            />
          </div>

          <div>
            <label htmlFor="med-allergies" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Allergies / Conditions
            </label>
            <input
              id="med-allergies"
              type="text"
              value={medicalCard.allergies}
              onChange={(e) => setMedicalCard({ ...medicalCard, allergies: e.target.value })}
              placeholder="e.g., None / Penicillin"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm"
            />
          </div>

          <div>
            <label htmlFor="med-ec-name" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Emergency Contact Name
            </label>
            <input
              id="med-ec-name"
              type="text"
              value={medicalCard.emergencyContactName}
              onChange={(e) => setMedicalCard({ ...medicalCard, emergencyContactName: e.target.value })}
              placeholder="Family / Caregiver"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm"
            />
          </div>

          <div>
            <label htmlFor="med-ec-phone" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Emergency Contact Phone
            </label>
            <input
              id="med-ec-phone"
              type="tel"
              value={medicalCard.emergencyContactPhone}
              onChange={(e) => setMedicalCard({ ...medicalCard, emergencyContactPhone: e.target.value })}
              placeholder="+91 ..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm"
            />
          </div>

          <div>
            <label htmlFor="med-note" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Communication Note
            </label>
            <input
              id="med-note"
              type="text"
              value={medicalCard.communicationNote}
              onChange={(e) => setMedicalCard({ ...medicalCard, communicationNote: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm"
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-extrabold text-xs inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Save Emergency ID Locally
          </button>

          {cardSaved && (
            <span className="text-xs font-bold text-emerald-400 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Emergency ID saved!
            </span>
          )}
        </div>
      </form>
    </div>
  );
};
