import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FolderGit2,
  Github,
  Globe,
  Hammer,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { useCareerOS } from '../../context/CareerOSContext';
import type { ProjectItem } from '../../types/careeros';
import { getActiveTrack } from '../../utils/calculations';
import { sanitizeText, toSafeExternalUrl } from '../../utils/security';

export const ProjectsModule: React.FC = () => {
  const {
    state,
    updateProjectStatus,
    toggleProjectOnResume,
    addCustomProject,
    setActiveModule,
    sendAgentMessage,
  } = useCareerOS();

  const [filter, setFilter] = useState<'all' | 'track' | 'completed'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingLinksId, setEditingLinksId] = useState<string | null>(null);
  const [githubDraft, setGithubDraft] = useState('');
  const [liveDraft, setLiveDraft] = useState('');

  // Custom project form
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDifficulty, setNewDifficulty] = useState<ProjectItem['difficulty']>('Intermediate');
  const [newSkills, setNewSkills] = useState('React & Hooks, TypeScript');
  const [newGithub, setNewGithub] = useState('https://github.com/alexchen-dev/');
  const [newLive, setNewLive] = useState('');

  useEffect(() => {
    if (!showAddModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAddModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddModal]);

  const track = getActiveTrack(state);

  const filteredProjects = state.projects.filter((p) => {
    if (filter === 'completed') return p.status === 'completed';
    if (filter === 'track') return p.trackIds.includes(track.id);
    return true;
  });

  const completedCount = state.projects.filter((p) => p.status === 'completed').length;
  const resumeSyncedCount = state.projects.filter((p) => p.addedToResume).length;

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizeText(newTitle).trim();
    if (!cleanTitle) return;
    const cleanDesc = sanitizeText(newDesc).trim();
    const skillsArr = sanitizeText(newSkills)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    addCustomProject({
      title: cleanTitle,
      description:
        cleanDesc ||
        'Portfolio-grade engineering project built and deployed with clean architecture.',
      difficulty: newDifficulty,
      trackIds: [track.id],
      skills: skillsArr.length ? skillsArr : ['TypeScript', 'React & Hooks'],
      highlights: [
        `Engineered ${cleanTitle} with ${skillsArr.slice(0, 3).join(', ') || 'modern TypeScript stack'}`,
        'Shipped end-to-end with responsive UI, automated checks, and live deployment',
      ],
      status: 'completed',
      githubUrl: newGithub.trim() || undefined,
      liveUrl: newLive.trim() || undefined,
      completedAt: new Date().toISOString().slice(0, 10),
      addedToResume: true,
    });
    setNewTitle('');
    setNewDesc('');
    setNewLive('');
    setShowAddModal(false);
  };

  const openLinkEditor = (proj: ProjectItem) => {
    setEditingLinksId(proj.id);
    setGithubDraft(proj.githubUrl || '');
    setLiveDraft(proj.liveUrl || '');
  };

  const saveLinks = (proj: ProjectItem) => {
    updateProjectStatus(proj.id, proj.status, {
      githubUrl: githubDraft.trim() || undefined,
      liveUrl: liveDraft.trim() || undefined,
    });
    setEditingLinksId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold mb-2">
              <FolderGit2 className="w-3.5 h-3.5" />
              Module 04 · Build & Showcase (Project Hub)
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Portfolio Project Hub
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Build projects aligned to your {track.shortTitle} roadmap. Completed projects auto-sync to your Live Resume (Module 6) and raise Job Match Scores.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <span className="text-slate-400">Built:</span>{' '}
              <strong className="font-mono text-slate-900 dark:text-white">
                {completedCount}
              </strong>{' '}
              · <span className="text-slate-400">On Resume:</span>{' '}
              <strong className="font-mono text-emerald-500">
                {resumeSyncedCount}
              </strong>
            </div>

            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Log Custom Project
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex gap-2">
            {(
              [
                ['all', 'All Projects'],
                ['track', `For ${track.shortTitle}`],
                ['completed', `Completed Showcase (${completedCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={() =>
              sendAgentMessage(
                `Which project should I complete next to maximize my ${track.title} internship readiness?`
              )
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Ask AI which project to build next
          </button>
        </div>
      </div>

      {/* Project Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filteredProjects.map((proj) => {
          const isCompleted = proj.status === 'completed';
          const isInProgress = proj.status === 'in_progress';
          const isEditing = editingLinksId === proj.id;

          return (
            <div
              key={proj.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                isCompleted
                  ? 'border-emerald-500/35 bg-white dark:bg-[#111827]'
                  : isInProgress
                  ? 'border-indigo-500/45 bg-white dark:bg-[#111827] ring-1 ring-indigo-500/20'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]'
              }`}
            >
              <div className="space-y-3">
                {/* Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                        isCompleted
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : isInProgress
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isCompleted
                        ? 'Completed'
                        : isInProgress
                        ? 'In Progress'
                        : 'Suggested Build'}
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {proj.difficulty}
                    </span>
                  </div>

                  {proj.addedToResume && (
                    <button
                      onClick={() => setActiveModule('identity')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md cursor-pointer"
                    >
                      <FileCheck2 className="w-3 h-3" />
                      Synced to Resume
                    </button>
                  )}
                </div>

                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    {proj.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {proj.description}
                  </p>
                </div>

                {/* Skills Tags */}
                <div className="flex flex-wrap gap-1.5">
                  {proj.skills.map((sk) => (
                    <span
                      key={sk}
                      className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20"
                    >
                      {sk}
                    </span>
                  ))}
                </div>

                {/* Auto-generated Resume Bullets */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Portfolio & ATS Resume Highlights
                  </span>
                  {proj.highlights.map((h) => (
                    <p
                      key={h}
                      className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed"
                    >
                      • {h}
                    </p>
                  ))}
                </div>

                {/* Links Editor / Display */}
                {isEditing ? (
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-indigo-500/30 space-y-2">
                    <input
                      type="url"
                      aria-label="GitHub repository URL"
                      value={githubDraft}
                      onChange={(e) => setGithubDraft(e.target.value)}
                      placeholder="https://github.com/..."
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                    <input
                      type="url"
                      aria-label="Live demo URL"
                      value={liveDraft}
                      onChange={(e) => setLiveDraft(e.target.value)}
                      placeholder="https://live-demo.vercel.app"
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingLinksId(null)}
                        className="px-2.5 py-1 text-xs text-slate-500 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveLinks(proj)}
                        className="px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-600 text-white cursor-pointer"
                      >
                        Save Links
                      </button>
                    </div>
                  </div>
                ) : (
                  (proj.githubUrl || proj.liveUrl) && (
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      {proj.githubUrl && (
                        <a
                          href={toSafeExternalUrl(proj.githubUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-indigo-500"
                        >
                          <Github className="w-3.5 h-3.5" aria-hidden="true" />
                          Repo
                          <ExternalLink className="w-3 h-3 opacity-60" aria-hidden="true" />
                        </a>
                      )}
                      {proj.liveUrl && (
                        <a
                          href={toSafeExternalUrl(proj.liveUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-indigo-500"
                        >
                          <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                          Live Demo
                          <ExternalLink className="w-3 h-3 opacity-60" aria-hidden="true" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openLinkEditor(proj)}
                        className="text-[11px] text-indigo-500 hover:underline cursor-pointer"
                      >
                        Edit links
                      </button>
                    </div>
                  )
                )}
              </div>

              {/* Action Footer */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {proj.status === 'suggested' && (
                    <button
                      onClick={() => updateProjectStatus(proj.id, 'in_progress')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-800 hover:bg-indigo-600 text-white transition-colors cursor-pointer"
                    >
                      <Hammer className="w-3.5 h-3.5" />
                      Start Building
                    </button>
                  )}

                  {proj.status !== 'completed' ? (
                    <button
                      onClick={() => updateProjectStatus(proj.id, 'completed')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Completed
                    </button>
                  ) : (
                    <button
                      onClick={() => openLinkEditor(proj)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-500 cursor-pointer"
                    >
                      Add / Edit Links
                    </button>
                  )}
                </div>

                <button
                  onClick={() => toggleProjectOnResume(proj.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    proj.addedToResume
                      ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                      : 'bg-transparent text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  }`}
                >
                  {proj.addedToResume ? 'On Resume ✓' : '+ Add to Resume'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Custom Project Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-project-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3
                id="add-project-modal-title"
                className="font-display font-bold text-lg text-slate-900 dark:text-white"
              >
                Log Portfolio Project
              </h3>
              <button
                type="button"
                aria-label="Close add project modal"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCustom} className="space-y-3">
              <div>
                <label
                  htmlFor="new-proj-title"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Project Name *
                </label>
                <input
                  id="new-proj-title"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., StudySync — Real-Time Flashcard Arena"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="new-proj-desc"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Description
                </label>
                <textarea
                  id="new-proj-desc"
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="What problem does it solve and what did you architect?"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-proj-diff"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Difficulty
                  </label>
                  <select
                    id="new-proj-diff"
                    value={newDifficulty}
                    onChange={(e) =>
                      setNewDifficulty(
                        e.target.value as ProjectItem['difficulty']
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="new-proj-skills"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Skills (comma-separated)
                  </label>
                  <input
                    id="new-proj-skills"
                    value={newSkills}
                    onChange={(e) => setNewSkills(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-proj-github"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    GitHub URL
                  </label>
                  <input
                    id="new-proj-github"
                    value={newGithub}
                    onChange={(e) => setNewGithub(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-proj-live"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Live Demo URL
                  </label>
                  <input
                    id="new-proj-live"
                    value={newLive}
                    onChange={(e) => setNewLive(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-500 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                >
                  Log & Sync to Resume
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
