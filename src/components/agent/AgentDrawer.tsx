import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  Play,
  Send,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useCareerOS } from '../../context/CareerOSContext';
import { calculateReadinessScore, getActiveTrack } from '../../utils/calculations';
import { toSafeExternalUrl } from '../../utils/security';

const QUICK_PROMPTS = [
  'Give me a complete roadmap and required skills for Financial Analyst',
  'What hackathons or competitions fit my current skills?',
  'Compare Product Manager vs Full-Stack AI Engineer for my profile',
  "I don't know what a Supply Chain Manager does — explain it and give me YouTube links",
  'Give me a roadmap for Quant Researcher',
  'What should I do next?',
];

function renderInlineMarkdown(line: string): React.ReactNode[] {
  // Tokenize markdown links [label](https://...), bold **...**, italic _..._, inline code `...`, and bare https:// URLs
  const tokenRegex =
    /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|_[^_]+_|`[^`]+`|https?:\/\/[^\s)]+)/g;
  const parts = line.split(tokenRegex);

  return parts.map((part, idx) => {
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={toSafeExternalUrl(linkMatch[2])}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 underline decoration-indigo-400/50 hover:text-indigo-500 break-words"
        >
          <span>{linkMatch[1]}</span>
          <ExternalLink className="w-2.5 h-2.5 inline shrink-0" aria-hidden="true" />
        </a>
      );
    }

    if (/^https?:\/\/[^\s)]+$/.test(part)) {
      return (
        <a
          key={idx}
          href={toSafeExternalUrl(part)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-600 dark:text-indigo-400 underline break-all hover:text-indigo-500"
        >
          {part}
        </a>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong
          key={idx}
          className="font-semibold text-slate-900 dark:text-white"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-600 dark:text-slate-300">
          {part.slice(1, -1)}
        </em>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 font-mono text-[10px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return <span key={idx}>{part}</span>;
  });
}

function formatMessageText(text: string): React.ReactNode {
  return text.split('\n').map((rawLine, i) => {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      return <div key={i} className="h-1.5" />;
    }

    if (line.startsWith('### ')) {
      return (
        <h4
          key={i}
          className={`font-display font-bold text-xs text-slate-900 dark:text-white ${
            i > 0 ? 'mt-2' : ''
          }`}
        >
          {renderInlineMarkdown(line.slice(4))}
        </h4>
      );
    }

    const bulletMatch = line.match(/^(\s*)[•\-*]\s+(.*)$/);
    if (bulletMatch) {
      const indented = bulletMatch[1].length >= 2;
      return (
        <div
          key={i}
          className={`flex items-start gap-1.5 mt-1 ${indented ? 'pl-3' : ''}`}
        >
          <span className="text-indigo-500 dark:text-indigo-400 font-bold leading-relaxed shrink-0">
            •
          </span>
          <span className="min-w-0 flex-1">
            {renderInlineMarkdown(bulletMatch[2])}
          </span>
        </div>
      );
    }

    return (
      <p key={i} className={i > 0 ? 'mt-1.5' : ''}>
        {renderInlineMarkdown(line)}
      </p>
    );
  });
}

export const AgentDrawer: React.FC = () => {
  const {
    state,
    isAgentThinking,
    toggleAgentDrawer,
    sendAgentMessage,
    executeAgentAction,
  } = useCareerOS();

  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.agentMessages, isAgentThinking]);

  useEffect(() => {
    if (!state.agentOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        toggleAgentDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.agentOpen, toggleAgentDrawer]);

  if (!state.agentOpen) return null;

  const track = getActiveTrack(state);
  const readiness = calculateReadinessScore(state);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isAgentThinking) return;
    const text = input;
    setInput('');
    await sendAgentMessage(text);
  };

  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-labelledby="agent-drawer-title"
      className="no-print w-full sm:w-80 2xl:w-96 shrink-0 border-l border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0C111D] flex flex-col h-full"
    >
      {/* Drawer Header */}
      <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800/90 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-sm shadow-indigo-500/30">
            <Bot className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h2
                id="agent-drawer-title"
                className="font-display font-bold text-sm text-slate-900 dark:text-white"
              >
                AI Career Agent
              </h2>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Module 08 · Tech &amp; Non-Tech Copilot
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
            {state.geminiApiKey.trim() ? 'Gemini Live' : 'OS Demo AI'}
          </span>
          <button
            type="button"
            onClick={toggleAgentDrawer}
            aria-label="Close AI Career Agent"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Context Strip */}
      <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[11px] shrink-0">
        <span className="text-slate-500 dark:text-slate-400 truncate">
          Synced: <strong className="text-slate-800 dark:text-slate-200">{track.shortTitle}</strong>
        </span>
        <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
          Readiness {readiness.overall}%
        </span>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {state.agentMessages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[94%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? 'bg-indigo-600 text-white rounded-br-sm'
                    : msg.proactive
                    ? 'bg-gradient-to-br from-indigo-500/10 to-violet-500/10 border border-indigo-500/25 text-slate-700 dark:text-slate-200 rounded-bl-sm'
                    : 'bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-bl-sm'
                }`}
              >
                {msg.proactive && (
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                    <Zap className="w-3 h-3" />
                    Proactive OS Suggestion
                  </div>
                )}

                <div>{formatMessageText(msg.content)}</div>

                {/* Executable Action Chips */}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
                    {msg.actions.map((act) => (
                      <button
                        key={act.id}
                        disabled={act.executed}
                        onClick={() => executeAgentAction(msg.id, act)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-left transition-all ${
                          act.executed
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 cursor-default'
                            : 'bg-white dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xs cursor-pointer'
                        }`}
                      >
                        <span className="truncate">{act.label}</span>
                        {act.executed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Play className="w-3 h-3 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span className="text-[10px] text-slate-400 mt-1 px-1">
                {msg.timestamp}
              </span>
            </div>
          );
        })}

        {isAgentThinking && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500 animate-spin" />
            <span>Analyzing across all 18 roles...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts + Composer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800/90 space-y-2.5 shrink-0 bg-white dark:bg-[#0C111D]">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              onClick={() => sendAgentMessage(qp)}
              disabled={isAgentThinking}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-indigo-500/50 hover:text-indigo-500 whitespace-nowrap cursor-pointer"
            >
              {qp}
            </button>
          ))}
        </div>

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            aria-label="Ask AI Career Agent"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about any Tech or Non-Tech role..."
            className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={!input.trim() || isAgentThinking}
            aria-label="Send message to AI Career Agent"
            className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </aside>
  );
};
