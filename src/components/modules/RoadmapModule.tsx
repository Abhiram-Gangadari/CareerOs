import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  FolderGit2,
  GitBranch,
  PlayCircle,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { useCareerOS } from '../../context/CareerOSContext';
import { calculateReadinessScore, getActiveTrack } from '../../utils/calculations';
import { RoleImage } from '../ui/RoleImage';

export const RoadmapModule: React.FC = () => {
  const {
    state,
    toggleMilestone,
    setActiveModule,
    sendAgentMessage,
  } = useCareerOS();

  const track = getActiveTrack(state);
  const readiness = calculateReadinessScore(state);
  const nodes = state.roadmapNodes.filter((n) => n.trackId === track.id);
  const completedCount = nodes.filter((n) => n.status === 'completed').length;
  const totalWeeks = nodes.reduce((sum, n) => sum + n.estimatedWeeks, 0);
  const remainingWeeks = nodes
    .filter((n) => n.status !== 'completed')
    .reduce((sum, n) => sum + n.estimatedWeeks, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <RoleImage
          src={track.imageUrl}
          alt={track.imageAlt}
          category={track.category}
          className="h-32 sm:h-36"
          scrimClassName="bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/30"
        >
          <div className="h-full px-6 py-4 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-950/65 border border-white/15 backdrop-blur-xs text-violet-300 text-xs font-semibold">
                <GitBranch className="w-3.5 h-3.5" />
                Module 02 · Dynamic Path Roadmap
              </div>
              <span className="px-2.5 py-1 rounded-full bg-slate-950/65 border border-white/15 backdrop-blur-xs text-[11px] font-medium text-slate-200">
                {track.category} · {track.domain}
              </span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white drop-shadow-xs">
              {track.title} Roadmap
            </h1>
          </div>
        </RoleImage>

        <div className="p-6 pt-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Checking off a milestone automatically boosts your Career Readiness Score, unlocks skills in Module 3, and syncs to your Resume.
            </p>

            <div className="flex items-center gap-3 shrink-0">
              <div className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                  Milestones
                </span>
                <span className="font-mono font-bold text-base text-slate-900 dark:text-white">
                  {completedCount}/{nodes.length}
                </span>
              </div>
              <div className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                  Remaining
                </span>
                <span className="font-mono font-bold text-base text-indigo-500">
                  {remainingWeeks}w / {totalWeeks}w
                </span>
              </div>
              <button
                onClick={() =>
                  sendAgentMessage(
                    `What should I focus on for my current milestone "${readiness.activeMilestoneTitle}"?`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Coach Me
              </button>
            </div>
          </div>

          {/* Overall Track Bar */}
          <div className="mt-5">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Path Completion ({readiness.roadmapScore}%)
              </span>
              <span className="font-mono text-slate-500">
                Overall Readiness: {readiness.overall}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={readiness.roadmapScore}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Roadmap path completion"
              className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 transition-all duration-500"
                style={{ width: `${Math.max(6, readiness.roadmapScore)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Node-Based Interactive Timeline */}
      <div className="relative pl-6 sm:pl-8 space-y-5">
        {/* Vertical Spine */}
        <div className="absolute left-3 sm:left-4 top-4 bottom-4 w-0.5 bg-gradient-to-b from-emerald-500 via-indigo-500 to-slate-300 dark:to-slate-800" />

        {nodes.map((node, index) => {
          const isCompleted = node.status === 'completed';
          const isCurrent = node.status === 'in_progress';
          const linkedProject = state.projects.find(
            (p) => p.roadmapNodeId === node.id
          );

          return (
            <div key={node.id} className="relative">
              {/* Node Connector Marker */}
              <button
                type="button"
                onClick={() => toggleMilestone(node.id)}
                aria-label={
                  isCompleted
                    ? `Mark ${node.title} as in progress`
                    : `Check off ${node.title}`
                }
                title={
                  isCompleted ? 'Mark as in progress' : 'Check off milestone'
                }
                className={`absolute -left-6 sm:-left-8 top-5 w-7 h-7 rounded-full flex items-center justify-center border-2 transition-all cursor-pointer z-10 ${
                  isCompleted
                    ? 'bg-emerald-500 border-emerald-400 text-white shadow-md shadow-emerald-500/30'
                    : isCurrent
                    ? 'bg-indigo-600 border-indigo-400 text-white shadow-md shadow-indigo-500/40 animate-pulse'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-400 hover:border-indigo-400'
                }`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : isCurrent ? (
                  <PlayCircle className="w-4 h-4" />
                ) : (
                  <Circle className="w-3.5 h-3.5" />
                )}
              </button>

              {/* Node Card */}
              <div
                className={`rounded-2xl border p-5 transition-all ${
                  isCompleted
                    ? 'border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/5'
                    : isCurrent
                    ? 'border-indigo-500/50 bg-white dark:bg-[#111827] ring-1 ring-indigo-500/20 shadow-lg shadow-indigo-500/5'
                    : 'border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-[#111827]/70 opacity-90'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        Step {index + 1} · Phase {node.phase}: {node.phaseTitle}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                          isCompleted
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : isCurrent
                            ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {isCompleted
                          ? 'Completed'
                          : isCurrent
                          ? 'Active Focus'
                          : 'Upcoming'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <Clock className="w-3 h-3" />~{node.estimatedWeeks} weeks
                      </span>
                    </div>

                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                      {node.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {node.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Deliverable:
                        </span>{' '}
                        {node.deliverable}
                      </div>
                    </div>

                    {node.skillsUnlocked.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 mr-1">
                          <Unlock className="w-3 h-3" />
                          Skills unlocked:
                        </span>
                        {node.skillsUnlocked.map((sk) => (
                          <button
                            key={sk}
                            onClick={() => setActiveModule('skills')}
                            className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20 hover:bg-cyan-500/20 cursor-pointer"
                          >
                            {sk}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-row lg:flex-col items-center lg:items-end gap-2 shrink-0">
                    <button
                      onClick={() => toggleMilestone(node.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        isCompleted
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/25'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isCompleted ? 'Completed (Undo)' : 'Check Off Milestone'}
                    </button>

                    {linkedProject && (
                      <button
                        onClick={() => setActiveModule('projects')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-indigo-500 transition-colors cursor-pointer"
                      >
                        <FolderGit2 className="w-3.5 h-3.5" />
                        Project: {linkedProject.title.split('—')[0].trim()}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
