import React from 'react';
import {
  Briefcase,
  Compass,
  FileBadge2,
  FolderGit2,
  GitBranch,
  GraduationCap,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useCareerOS } from '../../context/CareerOSContext';
import type { ModuleId } from '../../types/careeros';
import { calculateJobMatch, getActiveTrack } from '../../utils/calculations';

interface NavItem {
  id: ModuleId;
  num: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'discover',
    num: '01',
    label: 'Discover',
    subtitle: 'Career Assessment',
    icon: Compass,
  },
  {
    id: 'roadmap',
    num: '02',
    label: 'Roadmap',
    subtitle: 'Dynamic Path',
    icon: GitBranch,
  },
  {
    id: 'skills',
    num: '03',
    label: 'Learn & Upskill',
    subtitle: 'Skill Gap Engine',
    icon: GraduationCap,
  },
  {
    id: 'projects',
    num: '04',
    label: 'Build & Showcase',
    subtitle: 'Project Hub',
    icon: FolderGit2,
  },
  {
    id: 'opportunities',
    num: '05',
    label: 'Opportunities',
    subtitle: 'Events & Hackathons',
    icon: Trophy,
  },
  {
    id: 'identity',
    num: '06',
    label: 'Identity',
    subtitle: 'Live Resume & Bio',
    icon: FileBadge2,
  },
  {
    id: 'jobs',
    num: '07',
    label: 'Internships',
    subtitle: 'Matching & Prep',
    icon: Briefcase,
  },
];

export const Sidebar: React.FC = () => {
  const { state, setActiveModule, resetDemoData } = useCareerOS();
  const track = getActiveTrack(state);

  // Live module badges so interconnection is visible at a glance
  const trackNodes = state.roadmapNodes.filter((n) => n.trackId === track.id);
  const completedMilestones = trackNodes.filter((n) => n.status === 'completed').length;
  const skillGapsCount = track.requiredSkills.filter(
    (s) => (state.learnedSkills[s.name] || 0) < s.targetLevel
  ).length;
  const completedProjectsCount = state.projects.filter((p) => p.status === 'completed').length;
  const highMatchJobs = state.jobs.filter(
    (j) => calculateJobMatch(j, state).matchScore >= 75
  ).length;

  const badgeFor = (id: ModuleId): string | null => {
    switch (id) {
      case 'roadmap':
        return `${completedMilestones}/${trackNodes.length}`;
      case 'skills':
        return skillGapsCount > 0 ? `${skillGapsCount} gap${skillGapsCount > 1 ? 's' : ''}` : 'All met';
      case 'projects':
        return `${completedProjectsCount} built`;
      case 'jobs':
        return `${highMatchJobs} top`;
      default:
        return null;
    }
  };

  return (
    <aside
      aria-label="CareerOS Navigation Sidebar"
      className="no-print w-56 2xl:w-64 shrink-0 border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0C111D] flex flex-col justify-between h-full select-none"
    >
      <div>
        {/* OS Brand */}
        <div className="h-16 px-4 flex items-center gap-3 border-b border-slate-200 dark:border-slate-800/90">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <Sparkles className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white">
                CareerOS
              </span>
              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                v2.6
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Clarity Operating System
            </p>
          </div>
        </div>

        {/* Navigation Modules */}
        <nav aria-label="Core Modules" className="p-3 space-y-1">
          <div className="px-2.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Core Modules (1–7)
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = state.activeModule === item.id;
            const badge = badgeFor(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                aria-current={active ? 'page' : undefined}
                aria-label={`${item.num} ${item.label}: ${item.subtitle}`}
                className={`w-full group flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 shadow-xs ring-1 ring-indigo-500/25'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[13px] font-semibold truncate">
                      {item.label}
                    </span>
                    {badge && (
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                          active
                            ? 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                    {item.num} · {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Student Profile Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800/90 space-y-2.5">
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-white font-bold text-xs shrink-0">
              {state.profile.name
                .split(' ')
                .map((n) => n[0])
                .join('')}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {state.profile.name}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {state.profile.experienceLevel} · {state.profile.degree}
              </p>
            </div>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">
              {state.profile.weeklyHours}h/wk pace
            </span>
            <button
              onClick={resetDemoData}
              title="Reset sample Alex demo data"
              className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-500 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Demo
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
