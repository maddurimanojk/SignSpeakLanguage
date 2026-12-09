import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, BookOpen, ShieldCheck, ArrowRight } from 'lucide-react';
import { ISL_CURRICULUM } from '../data/islCurriculum';

export const SupportedSigns: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = ['All', 'Basic', 'People', 'Food', 'Places', 'Emergency', 'Phrases'];

  const filteredVocabulary = ISL_CURRICULUM.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  }).slice(0, 24);

  return (
    <section id="supported-signs" className="py-24 relative bg-slate-950/60 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-semibold">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>{ISL_CURRICULUM.length} AI-Supported ISL Signs</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            AI Model Supported ISL Vocabulary
          </h2>
          <p className="text-base text-slate-400 leading-relaxed">
            Explore {ISL_CURRICULUM.length} Indian Sign Language (ISL) gestures spanning alphabets, numbers, people, daily food, places, emergency signs, and everyday phrases.
          </p>

          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 max-w-xl mx-auto text-xs text-emerald-300 flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              All <strong>{ISL_CURRICULUM.length} curriculum signs</strong> are marked AI Model Supported and ready in the Learning Session.
            </span>
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-8">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search sign or keyword..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-secondary transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 scrollbar-none">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? 'bg-secondary text-slate-950 font-extrabold'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-8">
          {filteredVocabulary.map((item) => (
            <div
              key={item.id}
              className="glass-panel p-5 rounded-2xl border border-slate-800 hover:border-cyan-500/40 transition-all hover:-translate-y-0.5 group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                  {item.category}
                </span>
                <span className="text-[10px] font-bold text-cyan-400">AI Supported</span>
              </div>
              <h3 className="text-lg font-black text-white group-hover:text-cyan-300 transition-colors mb-1">
                {item.name}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>

        <div className="text-center">
          <Link
            to="/learn"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-extrabold text-sm shadow-lg hover:opacity-95 transition-all"
          >
            Open All {ISL_CURRICULUM.length} Signs in Learning Session
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};
