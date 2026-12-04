import React, { useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Flag,
  KeyRound,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { useCareerOS } from '../../context/CareerOSContext';
import { calculateReadinessScore, getActiveTrack } from '../../utils/calculations';
import { ProgressRing } from '../ui/ProgressRing';

export const TopStatusBar: React.FC = () => {
  const {
    state,
    setActiveTrack,
    setActiveModule,
    toggleTheme,
    toggleAgentDrawer,
    setGeminiApiKey,
  } = useCareerOS();

  const [showKeyModal, setShowKeyModal] = useState(false);
  const [keyDraft, setKeyDraft] = useState(state.geminiApiKey);

  useEffect(() => {
    if (!showKeyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowKeyModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showKeyModal]);

  const track = getActiveTrack(state);
  const readiness = calculateReadinessScore(state);
  const hasApiKey = Boolean(state.geminiApiKey.trim());

  const saveKey = (e: React.FormEvent) => {
    e.preventDefault();
    setGeminiApiKey(keyDraft.trim());
    setShowKeyModal(false);
  };

  return (
    <>
      <header className="no-print h-16 px-3 lg:px-5 border-b border-slate-200 dark:border-slate-800/90 bg-white/90 dark:bg-[#0C111D]/90 backdrop-blur-md flex items-center justify-between gap-2.5 shrink-0 z-20">
        {/* Left: Target Role Switcher + Active Milestone */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5 min-w-0 shrink">
            <Target className="w-4 h-4 text-indigo-500 shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500 leading-none whitespace-nowrap">
                Target Role
              </span>
              <select
                value={state.activeTrackId}
                onChange={(e) => setActiveTrack(e.target.value)}
                aria-label="Target Role"
                className="bg-transparent text-xs font-semibold text-slate-900 dark:text-white focus:outline-none cursor-pointer pr-1 truncate max-w-[230px]"
              >
                {(['Tech', 'Hybrid', 'Non-Tech'] as const).map((category) => {
                  const groupTracks = state.tracks.filter(
                    (t) => t.category === category
                  );
                  if (groupTracks.length === 0) return null;
                  return (
                    <optgroup
                      key={category}
                      label={category}
                      className="bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 font-semibold"
                    >
                      {groupTracks.map((t) => (
                        <option
                          key={t.id}
                          value={t.id}
                          className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-normal"
                        >
                          {t.title} ({t.matchScore}% fit)
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>
          </div>

          <button
            onClick={() => setActiveModule('roadmap')}
            className="hidden 2xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-left hover:bg-amber-500/15 transition-colors cursor-pointer min-w-0 max-w-[230px]"
          >
            <Flag className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <div className="min-w-0">
              <span className="block text-[10px] uppercase tracking-wider font-semibold text-amber-600 dark:text-amber-400 leading-none whitespace-nowrap">
                Active Milestone
              </span>
              <span className="block text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                {readiness.activeMilestoneTitle}
              </span>
            </div>
          </button>
        </div>

        {/* Right: Career Readiness Ring, Gemini Mode, Theme, Agent Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Readiness Score Pill */}
          <button
            onClick={() => setActiveModule('skills')}
            title="View detailed Career Readiness breakdown"
            className="flex items-center gap-2.5 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/40 transition-colors cursor-pointer"
          >
            <ProgressRing
              value={readiness.overall}
              size={36}
              strokeWidth={3.5}
              colorClass={
                readiness.overall >= 75
                  ? 'text-emerald-500'
                  : readiness.overall >= 50
                  ? 'text-indigo-500'
                  : 'text-amber-500'
              }
            />
            <div className="hidden sm:block text-left">
              <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500 leading-none">
                Career Readiness
              </span>
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                {track.shortTitle} · {readiness.overall}%
              </span>
            </div>
          </button>

          {/* Gemini API / Demo Mode pill */}
          <button
            onClick={() => {
              setKeyDraft(state.geminiApiKey);
              setShowKeyModal(true);
            }}
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
              hasApiKey
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-500/40'
            }`}
            title="Configure Google Gemini API key (or run in Demo Mode)"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{hasApiKey ? 'Gemini Live' : 'Demo AI'}</span>
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle dark/light mode"
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-500 transition-colors cursor-pointer"
          >
            {state.theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          {/* Agent Drawer Toggle */}
          <button
            type="button"
            onClick={toggleAgentDrawer}
            aria-expanded={state.agentOpen}
            aria-label={state.agentOpen ? 'Close AI Career Agent' : 'Open AI Career Agent'}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              state.agentOpen
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm shadow-indigo-500/30'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-indigo-500/50'
            }`}
          >
            <Bot className="w-4 h-4" aria-hidden="true" />
            <span className="hidden lg:inline">AI Agent</span>
            {state.agentOpen ? (
              <PanelRightClose className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Gemini API Key Modal */}
      {showKeyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gemini-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-indigo-500" aria-hidden="true" />
                <h3
                  id="gemini-modal-title"
                  className="font-display font-bold text-base text-slate-900 dark:text-white"
                >
                  Google Gemini Integration
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close Gemini API settings"
                onClick={() => setShowKeyModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
              CareerOS works out-of-the-box in <strong>Demo AI Mode</strong> using a live state-aware engine. Optionally add a Google Gemini API key (<code className="font-mono text-[11px]">@google/genai</code>) to power live LLM reasoning, mock interview grading, and resume tailoring. Stored locally in your browser.
            </p>

            <form onSubmit={saveKey} className="space-y-3">
              <input
                type="password"
                aria-label="Google Gemini API Key"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="AIzaSy... (leave blank for Demo Mode)"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {keyDraft.trim() ? 'Will use Gemini 2.5 Flash' : 'Demo Mode active'}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setKeyDraft('');
                      setGeminiApiKey('');
                      setShowKeyModal(false);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Use Demo Mode
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    Save Setting
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
