import React, { useState } from 'react';
import {
  Check,
  Copy,
  FileBadge2,
  Linkedin,
  Printer,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useCareerOS } from '../../context/CareerOSContext';
import { generateLinkedInBio, getActiveTrack } from '../../utils/calculations';

export const IdentityModule: React.FC = () => {
  const {
    state,
    updateProfile,
    tailorResumeSummary,
    setActiveModule,
    toggleProjectOnResume,
  } = useCareerOS();

  const [isTailoring, setIsTailoring] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'resume' | 'bio' | null>(null);

  const track = getActiveTrack(state);
  const syncedProjects = state.projects.filter((p) => p.addedToResume);
  const completedUnadded = state.projects.filter(
    (p) => p.status === 'completed' && !p.addedToResume
  );
  const learnedSkillList = Object.entries(state.learnedSkills)
    .filter(([, level]) => level >= 60)
    .sort((a, b) => b[1] - a[1]);

  const completedMilestones = state.roadmapNodes.filter(
    (n) => n.trackId === track.id && n.status === 'completed'
  );

  const linkedInBio = generateLinkedInBio(state);
  const resumeSummary =
    state.profile.tailoredSummary ||
    `${state.profile.year} ${state.profile.major} student at ${state.profile.university} (${state.profile.gpa}) focused on ${track.title}. Experienced in ${learnedSkillList
      .slice(0, 4)
      .map(([s]) => s)
      .join(', ')}, with ${syncedProjects.length} shipped software project${
      syncedProjects.length === 1 ? '' : 's'
    }.`;

  const handleTailor = async () => {
    setIsTailoring(true);
    try {
      await tailorResumeSummary();
    } finally {
      setIsTailoring(false);
    }
  };

  const copyText = async (type: 'resume' | 'bio', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(type);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const plainResumeText = `${state.profile.name}
${state.profile.location} | ${state.profile.email} | github.com/${state.profile.githubHandle} | linkedin.com/${state.profile.linkedinHandle}

SUMMARY
${resumeSummary}

EDUCATION
${state.profile.university} — ${state.profile.major} (${state.profile.year}) | GPA: ${state.profile.gpa}

TECHNICAL SKILLS
${learnedSkillList.map(([name]) => name).join(' • ')}

PROJECTS
${syncedProjects
  .map(
    (p) =>
      `${p.title} (${p.skills.join(', ')})\n${p.highlights.map((h) => `- ${h}`).join('\n')}`
  )
  .join('\n\n')}`;

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-semibold mb-2">
              <FileBadge2 className="w-3.5 h-3.5" />
              Module 06 · Professional Identity (Live Resume & Bio)
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Live ATS Resume & LinkedIn Identity
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Auto-synced with <strong className="text-slate-800 dark:text-slate-200">{learnedSkillList.length} verified skills</strong> from Module 3 and <strong className="text-slate-800 dark:text-slate-200">{syncedProjects.length} projects</strong> from Module 4.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleTailor}
              disabled={isTailoring}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white cursor-pointer disabled:opacity-60"
            >
              <Wand2 className="w-3.5 h-3.5" />
              {isTailoring ? 'Tailoring...' : `Tailor for ${track.shortTitle}`}
            </button>

            <button
              onClick={() => copyText('resume', plainResumeText)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              {copiedKey === 'resume' ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedKey === 'resume' ? 'Copied' : 'Copy ATS Text'}
            </button>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        {/* Unsynced completed projects alert */}
        {completedUnadded.length > 0 && (
          <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-amber-700 dark:text-amber-300">
              You completed <strong>{completedUnadded[0].title}</strong> in Module 4, and it isn&apos;t on your resume yet.
            </span>
            <button
              onClick={() => toggleProjectOnResume(completedUnadded[0].id)}
              className="px-3 py-1 rounded-lg text-xs font-semibold bg-amber-500 text-white hover:bg-amber-400 cursor-pointer"
            >
              + Add to Resume Now
            </button>
          </div>
        )}
      </div>

      {/* Main Split: Live ATS Resume Sheet + LinkedIn Bio Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Live ATS Resume Sheet (2 cols) */}
        <div className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white text-slate-900 p-8 shadow-sm">
          {/* Header */}
          <div className="border-b-2 border-slate-900 pb-4 mb-5">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              {state.profile.name}
            </h2>
            <p className="text-xs font-medium text-indigo-700 mt-0.5">
              Target Role: {track.title}
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 mt-2 font-mono">
              <span>{state.profile.location}</span>
              <span>•</span>
              <span>{state.profile.email}</span>
              <span>•</span>
              <span>github.com/{state.profile.githubHandle}</span>
              <span>•</span>
              <span>linkedin.com/{state.profile.linkedinHandle}</span>
            </div>
          </div>

          {/* Summary */}
          <div className="mb-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 border-b border-slate-200 pb-1 mb-2">
              Professional Summary
            </h3>
            <p className="text-xs text-slate-800 leading-relaxed">
              {resumeSummary}
            </p>
          </div>

          {/* Education */}
          <div className="mb-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 border-b border-slate-200 pb-1 mb-2">
              Education
            </h3>
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {state.profile.university}
                </p>
                <p className="text-xs text-slate-700">
                  {state.profile.major} · {state.profile.year}
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-slate-700">
                GPA: {state.profile.gpa}
              </span>
            </div>
          </div>

          {/* Technical Skills (Synced from Module 3) */}
          <div className="mb-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-1 mb-2">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                Technical Skills
              </h3>
              <button
                onClick={() => setActiveModule('skills')}
                className="no-print text-[10px] font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Edit via Module 3 →
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {learnedSkillList.map(([name, level]) => (
                <span
                  key={name}
                  className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-800"
                >
                  {name} <span className="text-slate-400 font-mono">({level}%)</span>
                </span>
              ))}
            </div>
          </div>

          {/* Projects (Synced from Module 4) */}
          <div className="mb-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-1 mb-2">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                Engineering Projects
              </h3>
              <button
                onClick={() => setActiveModule('projects')}
                className="no-print text-[10px] font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Manage in Module 4 →
              </button>
            </div>

            {syncedProjects.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No projects synced yet. Complete or toggle a project in Module 4.
              </p>
            ) : (
              <div className="space-y-4">
                {syncedProjects.map((proj) => (
                  <div key={proj.id}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900">
                        {proj.title}
                      </p>
                      <span className="text-[11px] font-mono text-slate-500">
                        {proj.skills.slice(0, 3).join(' · ')}
                      </span>
                    </div>
                    <ul className="mt-1 space-y-1">
                      {proj.highlights.map((h) => (
                        <li
                          key={h}
                          className="text-xs text-slate-700 leading-relaxed pl-3 relative before:content-['•'] before:absolute before:left-0 before:text-slate-400"
                        >
                          {h}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Verified Roadmap Milestones */}
          {completedMilestones.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 border-b border-slate-200 pb-1 mb-2">
                Verified Competencies & Milestones
              </h3>
              <p className="text-xs text-slate-700">
                {completedMilestones.map((m) => m.title).join(' · ')}
              </p>
            </div>
          )}
        </div>

        {/* LinkedIn Bio & Profile Editor (1 col) */}
        <div className="no-print space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-500 flex items-center justify-center">
                  <Linkedin className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Live LinkedIn Headline & Bio
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Auto-updates with your track & skills
                  </p>
                </div>
              </div>
              <button
                onClick={() => copyText('bio', linkedInBio)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {copiedKey === 'bio' ? (
                  <Check className="w-3 h-3 text-emerald-500" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                {copiedKey === 'bio' ? 'Copied' : 'Copy Bio'}
              </button>
            </div>

            <div>
              <label
                htmlFor="identity-headline"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
              >
                Profile Headline
              </label>
              <input
                id="identity-headline"
                value={state.profile.headline}
                onChange={(e) => updateProfile({ headline: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="identity-bio"
                  className="text-[11px] font-semibold uppercase tracking-wider text-slate-400"
                >
                  About / Bio Section
                </label>
                {state.profile.customLinkedInBio && (
                  <button
                    type="button"
                    onClick={() => updateProfile({ customLinkedInBio: undefined })}
                    className="text-[11px] text-indigo-500 hover:underline cursor-pointer"
                  >
                    Reset to Auto-Sync
                  </button>
                )}
              </div>
              <textarea
                id="identity-bio"
                rows={8}
                value={linkedInBio}
                onChange={(e) =>
                  updateProfile({ customLinkedInBio: e.target.value })
                }
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 leading-relaxed"
              />
            </div>

            <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-[11px] text-indigo-700 dark:text-indigo-300 flex items-start gap-2">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Tip: Every time you complete a project in Module 4 or learn a skill in Module 3, this resume & LinkedIn profile refreshes automatically.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
