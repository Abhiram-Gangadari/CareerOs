import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  MapPin,
  MessageSquareCode,
  Send,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { useCareerOS } from '../../context/CareerOSContext';
import {
  fetchLiveJobs,
  type ApiResult,
  type LiveJobItem,
} from '../../services/externalApiService';
import { evaluateMockInterviewAnswer } from '../../services/geminiService';
import type { JobListing } from '../../types/careeros';
import {
  calculateJobMatch,
  calculateReadinessScore,
  getActiveTrack,
} from '../../utils/calculations';
import { sanitizeText, toSafeExternalUrl } from '../../utils/security';
import { ProgressRing } from '../ui/ProgressRing';
import { SourceBadge } from '../ui/SourceBadge';

export const JobsModule: React.FC = () => {
  const {
    state,
    toggleJobApply,
    setActiveMockInterviewJobId,
    setActiveModule,
    markSkillLearned,
  } = useCareerOS();

  const [filterTrackOnly, setFilterTrackOnly] = useState(false);
  const [showAllLive, setShowAllLive] = useState(false);

  // Live API Jobs State (Remotive + Arbeitnow)
  const [liveJobsState, setLiveJobsState] = useState<{
    key: string;
    result: ApiResult<LiveJobItem[]>;
  } | null>(null);
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const activeTrack = getActiveTrack(state);
  const liveFetchKey = `${activeTrack.id}:${JSON.stringify(state.learnedSkills)}`;
  const liveJobsResult =
    liveJobsState?.key === liveFetchKey ? liveJobsState.result : null;
  const liveLoading = manualRefreshing || !liveJobsResult;

  useEffect(() => {
    let active = true;
    fetchLiveJobs(activeTrack, state.learnedSkills).then((res) => {
      if (active) {
        setLiveJobsState({ key: liveFetchKey, result: res });
      }
    });
    return () => {
      active = false;
    };
  }, [activeTrack, state.learnedSkills, liveFetchKey]);

  const handleRefreshLiveJobs = () => {
    setManualRefreshing(true);
    fetchLiveJobs(activeTrack, state.learnedSkills, true).then((res) => {
      setLiveJobsState({ key: liveFetchKey, result: res });
      setManualRefreshing(false);
    });
  };

  // Mock Interview local state
  const [questionIdx, setQuestionIdx] = useState(0);
  const [answerText, setAnswerText] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState<{
    score: number;
    feedback: string;
    nextTip: string;
    usedGemini: boolean;
  } | null>(null);

  const readiness = calculateReadinessScore(state);

  const enrichedJobs = state.jobs
    .map((job) => ({
      job,
      match: calculateJobMatch(job, state),
    }))
    .filter(({ job }) =>
      filterTrackOnly ? job.trackIds.includes(state.activeTrackId) : true
    )
    .sort((a, b) => b.match.matchScore - a.match.matchScore);

  const interviewJob: JobListing | undefined = state.jobs.find(
    (j) => j.id === state.activeMockInterviewJobId
  );

  const openInterview = (jobId: string) => {
    setActiveMockInterviewJobId(jobId);
    setQuestionIdx(0);
    setAnswerText('');
    setEvalResult(null);
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewJob || !answerText.trim()) return;
    setIsEvaluating(true);
    try {
      const q =
        interviewJob.interviewQuestions[
          questionIdx % interviewJob.interviewQuestions.length
        ];
      const res = await evaluateMockInterviewAnswer(
        interviewJob,
        q,
        sanitizeText(answerText),
        state
      );
      setEvalResult(res);
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold mb-2">
              <Briefcase className="w-3.5 h-3.5" />
              Module 07 · Internships & Jobs (Readiness & AI Mock Interview)
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Role Matching & AI Mock Interview Studio
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Every Match Score below is computed live against your Module 3 skills, Module 4 projects, and {readiness.overall}% Career Readiness Score.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {liveJobsResult && (
              <SourceBadge
                source={liveJobsResult.source}
                providerLabel={liveJobsResult.providerLabel}
                fetchedAt={liveJobsResult.fetchedAt}
                loading={liveLoading}
                onRefresh={handleRefreshLiveJobs}
              />
            )}
            <button
              onClick={() => setFilterTrackOnly((v) => !v)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                filterTrackOnly
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {filterTrackOnly ? 'Showing Active Track Only' : 'Show All Roles'}
            </button>
          </div>
        </div>
      </div>

      {/* Live Remote & Global Market Openings (Remotive + Arbeitnow) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-500" />
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Live Market Openings for {activeTrack.shortTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scored against your {activeTrack.title} target and learned skills (45-min localStorage cache).
              </p>
            </div>
          </div>

          {liveJobsResult && liveJobsResult.data.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllLive((v) => !v)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400 border border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              {showAllLive ? 'Show Top 4 Openings' : `View All (${liveJobsResult.data.length})`}
            </button>
          )}
        </div>

        {liveLoading && !liveJobsResult ? (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-4">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
            Fetching live openings from Remotive &amp; Arbeitnow...
          </div>
        ) : (
          (() => {
            const rawList = liveJobsResult?.data || [];
            const filteredLive = filterTrackOnly
              ? rawList.filter((j) => j.trackRelevant)
              : rawList;
            const visibleLive = showAllLive
              ? filteredLive.slice(0, 16)
              : filteredLive.slice(0, 4);

            if (visibleLive.length === 0) {
              return (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                  No direct keyword matches in the current live remote batch for {activeTrack.title}. Toggle &ldquo;Show All Roles&rdquo; or use the role-specific prep cards below.
                </p>
              );
            }

            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {visibleLive.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 flex flex-col justify-between gap-3 hover:border-indigo-500/40 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <ProgressRing
                        value={item.matchScore}
                        size={48}
                        strokeWidth={4}
                        colorClass={
                          item.matchScore >= 70
                            ? 'text-emerald-500'
                            : item.matchScore >= 50
                            ? 'text-indigo-500'
                            : 'text-amber-500'
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                            {item.sourceName}
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {item.type}
                          </span>
                          {item.trackRelevant && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              Role Match
                            </span>
                          )}
                        </div>
                        <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {item.company} · {item.location}
                        </p>
                      </div>
                    </div>

                    {item.matchedSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {item.matchedSkills.map((sk) => (
                          <span
                            key={sk}
                            className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                          >
                            Matches: {sk}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px]">
                      <span className="font-mono text-slate-500 dark:text-slate-400 truncate">
                        {item.salaryOrStipend}
                      </span>
                      <a
                        href={toSafeExternalUrl(item.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0"
                      >
                        Apply Live
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()
        )}
      </div>

      {/* Interactive Mock Interview Studio (if active) */}
      {interviewJob && (
        <div className="rounded-2xl border-2 border-indigo-500/60 bg-gradient-to-br from-indigo-500/10 via-white to-violet-500/10 dark:from-indigo-950/60 dark:via-[#111827] dark:to-violet-950/40 p-6 shadow-xl">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <MessageSquareCode className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-indigo-600 dark:text-indigo-400">
                  AI Mock Interview Prep · Question{' '}
                  {(questionIdx % interviewJob.interviewQuestions.length) + 1} of{' '}
                  {interviewJob.interviewQuestions.length}
                </span>
                <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  {interviewJob.title} @ {interviewJob.company}
                </h2>
              </div>
            </div>

            <button
              type="button"
              aria-label="Close mock interview prep"
              onClick={() => setActiveMockInterviewJobId(null)}
              className="p-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 mb-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Interviewer Prompt
            </p>
            <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
              &ldquo;
              {
                interviewJob.interviewQuestions[
                  questionIdx % interviewJob.interviewQuestions.length
                ]
              }
              &rdquo;
            </p>
          </div>

          <form onSubmit={handleEvaluate} className="space-y-3">
            <textarea
              aria-label="Mock interview answer"
              rows={4}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Draft your technical answer here (reference your architecture choices, React/API patterns, or projects like CampusPulse / FlowBoard)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {interviewJob.interviewQuestions.map((_, i) => (
                  <button
                    type="button"
                    key={i}
                    onClick={() => {
                      setQuestionIdx(i);
                      setEvalResult(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono cursor-pointer ${
                      questionIdx === i
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Q{i + 1}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={isEvaluating || !answerText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {isEvaluating ? 'Scoring Answer...' : 'Evaluate Answer with AI'}
              </button>
            </div>
          </form>

          {evalResult && (
            <div className="mt-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  AI Interview Score: {evalResult.score}/100
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  {evalResult.usedGemini ? 'Gemini 2.5 Flash' : 'Smart Rubric Engine'}
                </span>
              </div>
              <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                {evalResult.feedback}
              </p>
              <p className="text-xs text-indigo-700 dark:text-indigo-300 font-medium">
                💡 Next-level tip: {evalResult.nextTip}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Job Match Cards */}
      <div className="space-y-4">
        {enrichedJobs.map(({ job, match }) => (
          <div
            key={job.id}
            className={`rounded-2xl border p-5 transition-all bg-white dark:bg-[#111827] ${
              match.unlocked
                ? 'border-slate-200 dark:border-slate-800 hover:border-indigo-500/40'
                : 'border-slate-200/80 dark:border-slate-800/80 opacity-90'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <ProgressRing
                  value={match.matchScore}
                  size={58}
                  strokeWidth={5}
                  colorClass={
                    match.matchScore >= 75
                      ? 'text-emerald-500'
                      : match.matchScore >= 55
                      ? 'text-indigo-500'
                      : 'text-amber-500'
                  }
                />
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                      {job.title}
                    </h3>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {job.type} · {job.level}
                    </span>
                    {match.unlocked ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        <Unlock className="w-3 h-3" /> Ready to Apply
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400">
                        <Lock className="w-3 h-3" /> Needs {job.minReadiness}% Readiness
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                      <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                      {job.company}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {job.location}
                    </span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                      {job.stipendOrSalary}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 max-w-3xl">
                    {job.description}
                  </p>

                  {/* Skill Match Breakdown */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {match.matchedRequired.map((s) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                      >
                        ✓ {s}
                      </span>
                    ))}
                    {match.missingRequired.map((s) => (
                      <button
                        key={s}
                        onClick={() => markSkillLearned(s, 80)}
                        title="Click to jump-learn or upskill in Module 3"
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 cursor-pointer"
                      >
                        + Missing: {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap lg:flex-col items-center lg:items-end gap-2 shrink-0">
                <button
                  onClick={() => openInterview(job.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/20 cursor-pointer"
                >
                  <MessageSquareCode className="w-3.5 h-3.5" />
                  Mock Interview Prep
                </button>

                <div className="flex items-center gap-2">
                  {match.missingRequired.length > 0 && (
                    <button
                      onClick={() => setActiveModule('skills')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:text-indigo-500 cursor-pointer"
                    >
                      Close Gaps <ChevronRight className="w-3 h-3" />
                    </button>
                  )}

                  <button
                    onClick={() => toggleJobApply(job.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      job.applied
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {job.applied ? 'Applied ✓' : 'Track Application'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
