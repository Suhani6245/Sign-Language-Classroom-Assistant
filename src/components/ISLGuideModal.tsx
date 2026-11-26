import React, { useState } from 'react';
import { X, BookOpen, HandMetal, Sparkles } from 'lucide-react';
import { ISL_CLASSROOM_DICTIONARY } from '../services/islRecognition';
import type { ISLGesture } from '../types';

interface ISLGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSign?: (gesture: ISLGesture) => void;
}

export const ISLGuideModal: React.FC<ISLGuideModalProps> = ({
  isOpen,
  onClose,
  onSelectSign,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | 'classroom' | 'finger_alphabet' | 'number'>('all');

  if (!isOpen) return null;

  const gestures = Object.values(ISL_CLASSROOM_DICTIONARY).filter(
    (g) => activeCategory === 'all' || g.category === activeCategory
  );

  return (
    <div 
      role="dialog" 
      aria-modal="true" 
      aria-label="Indian Sign Language Classroom Reference Guide"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div 
              aria-hidden="true" 
              className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0"
            >
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white m-0">
                ISL Classroom Reference Guide
              </h2>
              <p className="text-xs text-slate-400 m-0">
                Official Indian Sign Language signs supported by the platform.
              </p>
            </div>
          </div>

          <button
            type="button"
            id="close-isl-guide-btn"
            aria-label="Close ISL Guide Modal"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors border border-slate-700/60"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div 
          role="tablist" 
          aria-label="Filter gestures by category"
          className="px-4 py-3 bg-slate-950/50 border-b border-slate-800 flex items-center flex-wrap gap-2"
        >
          {(
            [
              { id: 'all', label: 'All Signs' },
              { id: 'classroom', label: 'Classroom' },
              { id: 'finger_alphabet', label: 'Fingerspelling' },
              { id: 'number', label: 'Numbers (1-5)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === tab.id}
              onClick={() => setActiveCategory(tab.id)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                activeCategory === tab.id
                  ? 'bg-amber-500 text-black border-amber-400 shadow-md'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Gestures Grid */}
        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {gestures.map((gesture) => (
            <div
              key={gesture.id}
              className="bg-slate-950/60 border border-slate-800 hover:border-amber-500/40 rounded-xl p-4 flex flex-col justify-between transition-all group"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] px-2 py-0.5 rounded-full font-mono bg-slate-800 text-amber-400 border border-slate-700">
                    {gesture.category.toUpperCase().replace('_', ' ')}
                  </span>
                  <span className="text-xs text-slate-300 font-semibold">
                    {gesture.hindiMeaning}
                  </span>
                </div>

                <h3 className="text-sm sm:text-base font-bold text-white group-hover:text-amber-300 transition-colors m-0 mb-1">
                  {gesture.name}
                </h3>

                <p className="text-xs font-semibold text-sky-400 mb-1.5">
                  Meaning: "{gesture.englishMeaning}"
                </p>

                <p className="text-xs text-slate-400 leading-relaxed mb-3">
                  {gesture.description}
                </p>
              </div>

              {onSelectSign && (
                <button
                  type="button"
                  aria-label={`Broadcast ${gesture.name} sign`}
                  onClick={() => {
                    onSelectSign(gesture);
                    onClose();
                  }}
                  className="w-full min-h-[44px] mt-2 py-2 px-3 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-black text-slate-200 text-xs font-bold flex items-center justify-center gap-2 border border-slate-700 transition-all"
                >
                  <HandMetal className="w-4 h-4" aria-hidden="true" />
                  <span>Broadcast Sign</span>
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/90 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Two-handed signs (like Namaste) require both hands visible to the webcam.</span>
          </div>
          <button
            type="button"
            id="footer-close-isl-guide-btn"
            aria-label="Close Guide"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition-colors border border-slate-700 shrink-0"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
};
