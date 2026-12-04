import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Play,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCareerOS } from '../../context/CareerOSContext';
import { buildYouTubeSearchUrl } from '../../services/youtubeService';
import { calculateReadinessScore, getActiveTrack } from '../../utils/calculations';
import { toSafeExternalUrl } from '../../utils/security';
import { RoleYouTubeSection } from '../ui/RoleYouTubeSection';

export const SkillsModule: React.FC = () => {
  const { state, markSkillLearned, sendAgentMessage } = useCareerOS();
  const track = getActiveTrack(state);
  const readiness = calculateReadinessScore(state);

  const skillRows = track.requiredSkills.map((req) => {
    const current = state.learnedSkills[req.name] || 0;
    const met = current >= req.targetLevel;
    const gap = Math.max(0, req.targetLevel - current);
    const resources = state.resources.filter((r) => r.skillName === req.name);
    return {
      ...req,
      current,
      met,
      gap,
      resources,
    };
  });

  const missingRows = skillRows.filter((s) => !s.met);
  const masteredRows = skillRows.filter((s) => s.met);

  const chartData = skillRows.map((s) => ({
    skill: s.name.length > 11 ? s.name.slice(0, 10) + '…' : s.name,
    fullName: s.name,
    Current: s.current,
    Target: s.targetLevel,
  }));

  return (
    <div className="space-y-6">
      {/* Header + Readiness Metrics */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 text-xs font-semibold mb-2">
              <GraduationCap className="w-3.5 h-3.5" />
              Module 03 · Learn & Upskill (Skill Gap Engine)
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Skill Gap Analysis: {track.title}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Marking a skill as learned updates your Career Readiness Score ({readiness.overall}%), Live Resume, and Internship Match Scores.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center">
              <span className="block text-[10px] font-semibold uppercase text-amber-600 dark:text-amber-400">
                Open Gaps
              </span>
              <span className="font-mono font-bold text-lg text-amber-600 dark:text-amber-400">
                {missingRows.length}
              </span>
            </div>
            <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center">
              <span className="block text-[10px] font-semibold uppercase text-emerald-600 dark:text-emerald-400">
                Target Met
              </span>
              <span className="font-mono font-bold text-lg text-emerald-600 dark:text-emerald-400">
                {masteredRows.length}/{skillRows.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Recharts Visualizations */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-sm text-slate-900 dark:text-white">
              Competency Radar (Current vs. Role Target)
            </h2>
            <span className="text-[11px] font-mono text-indigo-500">
              Skill Score: {readiness.skillScore}%
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart
                data={chartData}
                outerRadius="52%"
                margin={{ top: 10, right: 32, bottom: 10, left: 32 }}
              >
                <PolarGrid stroke="#334155" strokeOpacity={0.35} />
                <PolarAngleAxis
                  dataKey="skill"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={{ fill: '#64748b', fontSize: 10 }}
                />
                <Radar
                  name="Target Level"
                  dataKey="Target"
                  stroke="#94a3b8"
                  fill="#94a3b8"
                  fillOpacity={0.18}
                />
                <Radar
                  name="Your Proficiency"
                  dataKey="Current"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.45}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-sm text-slate-900 dark:text-white">
              Skill Gap Breakdown
            </h2>
            <button
              onClick={() =>
                sendAgentMessage(
                  `Create a 2-week study sprint for my missing ${track.shortTitle} skills.`
                )
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-500 hover:underline cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Generate Study Plan
            </button>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" strokeOpacity={0.25} />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis
                  dataKey="skill"
                  type="category"
                  width={105}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="Current" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={10} />
                <Bar dataKey="Target" fill="#334155" radius={[0, 4, 4, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Missing Skills & Curated Learning Resources */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-amber-500" />
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            Priority Skill Gaps & Curated Resources
          </h2>
        </div>

        <RoleYouTubeSection track={track} layout="grid" />

        {missingRows.length === 0 ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <p className="font-display font-bold text-base text-slate-900 dark:text-white">
              Zero Skill Gaps Remaining for {track.title}!
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Every required skill is at or above target proficiency. Head to Projects or Internships to put them to work.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {missingRows.map((skill) => (
              <div
                key={skill.name}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {skill.category}
                      </span>
                      <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mt-1.5">
                        {skill.name}
                      </h3>
                    </div>
                    <button
                      onClick={() =>
                        markSkillLearned(skill.name, Math.max(85, skill.targetLevel))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/20 shrink-0 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark as Learned
                    </button>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-500 dark:text-slate-400">
                        Current: <strong className="text-slate-900 dark:text-white">{skill.current}%</strong>
                      </span>
                      <span className="font-mono text-amber-600 dark:text-amber-400">
                        Target: {skill.targetLevel}% (-{skill.gap}%)
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={skill.current}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${skill.name} proficiency`}
                      className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative"
                    >
                      <div
                        className="h-full bg-amber-500 rounded-full transition-all duration-500"
                        style={{ width: `${skill.current}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Curated Resources */}
                <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" /> Recommended Resources
                  </span>
                  {skill.resources.map((res) => (
                    <a
                      key={res.id}
                      href={toSafeExternalUrl(res.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 hover:border-indigo-500/40 transition-colors group"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate group-hover:text-indigo-500">
                          {res.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {res.provider} · {res.type} · {res.duration}
                        </p>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-500 shrink-0" />
                    </a>
                  ))}
                  <a
                    href={buildYouTubeSearchUrl(
                      `${skill.name} ${track.shortTitle} crash course tutorial`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/5 border border-rose-500/20 hover:border-rose-500/50 transition-colors group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <Play className="w-3 h-3 fill-current" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate group-hover:text-rose-500">
                          Watch {skill.name} Tutorial on YouTube
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          YouTube Search · Beginner to Job-Ready
                        </p>
                      </div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-500 shrink-0" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mastered Skills */}
      {masteredRows.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-3">
            Verified & Resume-Synced Skills ({masteredRows.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {masteredRows.map((skill) => (
              <div
                key={skill.name}
                className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/25 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {skill.name}
                  </p>
                  <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                    {skill.current}% / {skill.targetLevel}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => markSkillLearned(skill.name, skill.targetLevel)}
                  aria-label={`Toggle ${skill.name} learned status`}
                  title="Toggle skill status"
                  className="text-emerald-500 hover:text-rose-500 transition-colors cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
