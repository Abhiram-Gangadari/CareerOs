import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Info,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { useCareerOS } from '../../context/CareerOSContext';
import {
  fetchEscoOccupation,
  type ApiResult,
  type EscoOccupationData,
} from '../../services/externalApiService';
import type {
  InterestScores,
  SkillInventoryItem,
  SkillProficiencyLevel,
  TrackCategory,
} from '../../types/careeros';
import { calculateReadinessScore, getActiveTrack } from '../../utils/calculations';
import { ProgressRing } from '../ui/ProgressRing';
import { RoleImage } from '../ui/RoleImage';
import { RoleYouTubeSection } from '../ui/RoleYouTubeSection';
import { SourceBadge } from '../ui/SourceBadge';
import { sanitizeText } from '../../utils/security';

const CATEGORY_FILTERS: ('All' | TrackCategory)[] = [
  'All',
  'Tech',
  'Non-Tech',
  'Hybrid',
];

const CATEGORY_OVERLAY_STYLES: Record<TrackCategory, string> = {
  Tech: 'bg-indigo-600/85 text-white border-indigo-400/40',
  Hybrid: 'bg-violet-600/85 text-white border-violet-400/40',
  'Non-Tech': 'bg-teal-600/85 text-white border-teal-400/40',
};

const DEGREE_OPTIONS = [
  'B.Tech CSE',
  'ECE / Mechanical',
  'BBA / B.Com',
  'Economics / Finance',
  'Arts / Design',
  'Science',
  'Self-Taught',
];

const EXPERIENCE_OPTIONS = [
  '1st-Year / Fresher',
  '2nd-Year / Sophomore',
  '3rd-Year / Junior',
  'Final-Year / Senior',
  'Recent Grad / Switcher',
];

const DOMAIN_OPTIONS: { id: string; label: string; hint: string }[] = [
  { id: 'Software', label: 'Software', hint: 'Web, Mobile, Cloud, Security' },
  { id: 'AI/Data', label: 'AI / Data', hint: 'LLMs, ML, Data Science' },
  { id: 'Design', label: 'Design', hint: 'UI/UX, Brand, Prototyping' },
  { id: 'Finance', label: 'Finance', hint: 'Valuation, FP&A, Markets' },
  { id: 'Marketing', label: 'Marketing', hint: 'Growth, SEO, Brand' },
  { id: 'Consulting', label: 'Consulting', hint: 'Strategy, Cases, Advisory' },
  { id: 'Operations', label: 'Operations', hint: 'Supply Chain, People Ops' },
  { id: 'Healthcare', label: 'Healthcare', hint: 'Health Systems, Clinical Ops' },
  { id: 'Policy', label: 'Policy', hint: 'AI Governance, Law, Privacy' },
];

const SKILL_LEVELS: SkillProficiencyLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

interface ScenarioOption {
  id: string;
  label: string;
  weights: Partial<InterestScores>;
  trait: string;
}

interface ScenarioQuestion {
  id: string;
  prompt: string;
  options: ScenarioOption[];
}

const SCENARIO_QUESTIONS: ScenarioQuestion[] = [
  {
    id: 'q1',
    prompt: "1. Given a failing product or service, what's your first instinct?",
    options: [
      {
        id: 'q1-tech',
        label: 'Inspect logs, source code, or system bottlenecks',
        weights: { technicalBuild: 20, handsOnSystems: 15 },
        trait: 'Root-Cause Debugging',
      },
      {
        id: 'q1-data',
        label: 'Analyze funnel drop-offs, revenue metrics, and A/B data',
        weights: { analytical: 22, leadershipStrategy: 8 },
        trait: 'Data-Driven Rigor',
      },
      {
        id: 'q1-design',
        label: 'Interview users and redesign the end-to-end experience',
        weights: { creative: 18, peopleCommunication: 16 },
        trait: 'User Empathy',
      },
      {
        id: 'q1-lead',
        label: 'Realign positioning, team priorities, and GTM roadmap',
        weights: { leadershipStrategy: 22, peopleCommunication: 12 },
        trait: 'Strategic Leadership',
      },
    ],
  },
  {
    id: 'q2',
    prompt: '2. What kind of finished output excites you most?',
    options: [
      {
        id: 'q2-build',
        label: 'A live interactive app, API, or connected hardware prototype',
        weights: { technicalBuild: 22, handsOnSystems: 12 },
        trait: 'Builder Mindset',
      },
      {
        id: 'q2-fin',
        label: 'A crisp valuation model, forecast, or executive strategy deck',
        weights: { analytical: 18, leadershipStrategy: 16 },
        trait: 'Structured Rigor',
      },
      {
        id: 'q2-brand',
        label: 'A high-converting campaign, brand system, or Figma prototype',
        weights: { creative: 24, peopleCommunication: 8 },
        trait: 'Visual & Brand Craft',
      },
      {
        id: 'q2-ops',
        label: 'A smoother workflow helping teams, supply chains, or patients thrive',
        weights: { peopleCommunication: 20, handsOnSystems: 12 },
        trait: 'Operational Impact',
      },
    ],
  },
  {
    id: 'q3',
    prompt: '3. On a 4-person team project, which role do you naturally claim?',
    options: [
      {
        id: 'q3-eng',
        label: 'Core builder — architecting and shipping the technical engine',
        weights: { technicalBuild: 20, handsOnSystems: 12 },
        trait: 'Deep Execution',
      },
      {
        id: 'q3-analyst',
        label: 'Analyst — modeling numbers, metrics, and edge cases',
        weights: { analytical: 22, technicalBuild: 6 },
        trait: 'Quantitative Precision',
      },
      {
        id: 'q3-lead',
        label: 'Strategist — scoping milestones, pitching, and aligning people',
        weights: { leadershipStrategy: 22, peopleCommunication: 12 },
        trait: 'Cross-Functional Lead',
      },
      {
        id: 'q3-story',
        label: 'Storyteller & UX lead — shaping clarity and audience resonance',
        weights: { creative: 18, peopleCommunication: 18 },
        trait: 'Audience Empathy',
      },
    ],
  },
  {
    id: 'q4',
    prompt: '4. Which headline would make you click for a 20-minute deep dive?',
    options: [
      {
        id: 'q4-scale',
        label: '"How we cut latency by 65% and scaled infrastructure to 1M users"',
        weights: { technicalBuild: 18, handsOnSystems: 18 },
        trait: 'Systems Scale',
      },
      {
        id: 'q4-mkt',
        label: '"Inside a $2B pricing & market-entry turnaround strategy"',
        weights: { leadershipStrategy: 20, analytical: 14 },
        trait: 'Market Strategy',
      },
      {
        id: 'q4-ux',
        label: '"Designing interfaces & growth loops that doubled retention"',
        weights: { creative: 20, peopleCommunication: 12 },
        trait: 'Growth & Craft',
      },
      {
        id: 'q4-pol',
        label: '"Governing AI risk, healthcare access, and privacy policy at scale"',
        weights: { peopleCommunication: 16, analytical: 14 },
        trait: 'Policy & Ethics',
      },
    ],
  },
  {
    id: 'q5',
    prompt: '5. How do you prefer to tackle an ambiguous problem?',
    options: [
      {
        id: 'q5-proto',
        label: 'Build a quick working prototype or script to test assumptions',
        weights: { technicalBuild: 18, creative: 10 },
        trait: 'Rapid Prototyping',
      },
      {
        id: 'q5-mece',
        label: 'Break it into a MECE tree and quantify each branch',
        weights: { analytical: 18, leadershipStrategy: 16 },
        trait: 'MECE Structuring',
      },
      {
        id: 'q5-talk',
        label: 'Talk to stakeholders and domain experts to uncover real pain',
        weights: { peopleCommunication: 22, leadershipStrategy: 8 },
        trait: 'Discovery Mindset',
      },
      {
        id: 'q5-proc',
        label: 'Map the end-to-end process and eliminate operational bottlenecks',
        weights: { handsOnSystems: 20, analytical: 10 },
        trait: 'Process Optimization',
      },
    ],
  },
  {
    id: 'q6',
    prompt: '6. Which daily work environment sounds most energizing?',
    options: [
      {
        id: 'q6-ide',
        label: 'Deep focus in an IDE, terminal, or hardware bench',
        weights: { technicalBuild: 20, handsOnSystems: 16 },
        trait: 'Deep Focus Builder',
      },
      {
        id: 'q6-exec',
        label: 'Client workshops, strategy reviews, and executive memos',
        weights: { leadershipStrategy: 20, peopleCommunication: 16 },
        trait: 'Executive Presence',
      },
      {
        id: 'q6-studio',
        label: 'Design critiques, campaign brainstorms, and creative iteration',
        weights: { creative: 22, peopleCommunication: 12 },
        trait: 'Creative Iteration',
      },
      {
        id: 'q6-quant',
        label: 'Financial models, SQL warehouses, dashboards, and experiments',
        weights: { analytical: 24, technicalBuild: 6 },
        trait: 'Analytical Inquiry',
      },
    ],
  },
];

const INTEREST_AXIS_META: {
  key: keyof InterestScores;
  label: string;
  color: string;
}[] = [
  { key: 'technicalBuild', label: 'Technical Build', color: 'bg-indigo-500' },
  { key: 'creative', label: 'Creative Craft', color: 'bg-pink-500' },
  { key: 'analytical', label: 'Analytical', color: 'bg-cyan-500' },
  { key: 'leadershipStrategy', label: 'Strategy & Lead', color: 'bg-amber-500' },
  { key: 'peopleCommunication', label: 'People & Comms', color: 'bg-emerald-500' },
  { key: 'handsOnSystems', label: 'Systems & Ops', color: 'bg-violet-500' },
];

const STEP_LABELS = [
  'Background',
  'Domains',
  'Skills',
  'Quiz',
];

function computeInterestScoresFromAnswers(
  scenarioAnswers: Record<string, string>
): { scores: InterestScores; traits: string[] } {
  const scores: InterestScores = {
    analytical: 22,
    creative: 22,
    technicalBuild: 22,
    leadershipStrategy: 22,
    peopleCommunication: 22,
    handsOnSystems: 22,
  };
  const traits: string[] = [];

  for (const q of SCENARIO_QUESTIONS) {
    const pickedId = scenarioAnswers[q.id];
    const opt = q.options.find((o) => o.id === pickedId);
    if (!opt) continue;
    traits.push(opt.trait);
    for (const [k, delta] of Object.entries(opt.weights) as [
      keyof InterestScores,
      number
    ][]) {
      scores[k] = Math.min(100, scores[k] + delta);
    }
  }

  return { scores, traits };
}

export const DiscoverModule: React.FC = () => {
  const {
    state,
    submitDiscoveryAssessment,
    setActiveTrack,
    setActiveModule,
    updateProfile,
    sendAgentMessage,
  } = useCareerOS();

  const [categoryFilter, setCategoryFilter] = useState<'All' | TrackCategory>('All');
  const [showAllRoles, setShowAllRoles] = useState(false);

  // 4-Step Discovery Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [degreeDraft, setDegreeDraft] = useState(state.profile.degree);
  const [expDraft, setExpDraft] = useState(state.profile.experienceLevel);
  const [hoursDraft, setHoursDraft] = useState(state.profile.weeklyHours);
  const [domainsDraft, setDomainsDraft] = useState<string[]>(
    state.profile.preferredDomains
  );
  const [skillsDraft, setSkillsDraft] = useState<SkillInventoryItem[]>(
    state.profile.currentSkills
  );
  const [skillSearch, setSkillSearch] = useState('');
  const [skillCatFilter, setSkillCatFilter] = useState<'All' | TrackCategory>('All');
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [scenarioDraft, setScenarioDraft] = useState<Record<string, string>>(
    state.assessment.scenarioAnswers || {}
  );

  // ESCO Role Detail Drawer State
  const [detailTrackId, setDetailTrackId] = useState<string | null>(null);
  const [escoState, setEscoState] = useState<{
    trackId: string;
    result: ApiResult<EscoOccupationData>;
  } | null>(null);
  const [escoRefreshing, setEscoRefreshing] = useState(false);

  const detailTrack = useMemo(
    () => state.tracks.find((t) => t.id === detailTrackId) || null,
    [state.tracks, detailTrackId]
  );

  const escoResult =
    detailTrack && escoState?.trackId === detailTrack.id
      ? escoState.result
      : null;
  const escoLoading =
    Boolean(detailTrack) &&
    (escoRefreshing || !escoState || escoState.trackId !== detailTrack?.id);

  useEffect(() => {
    if (!detailTrack) {
      return;
    }
    let active = true;
    fetchEscoOccupation(detailTrack).then((res) => {
      if (active) {
        setEscoState({ trackId: detailTrack.id, result: res });
      }
    });
    return () => {
      active = false;
    };
  }, [detailTrack]);

  useEffect(() => {
    if (!modalOpen && !detailTrackId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (detailTrackId) {
          setDetailTrackId(null);
        } else if (modalOpen) {
          setModalOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, detailTrackId]);

  const handleRefreshEsco = () => {
    if (!detailTrack) return;
    setEscoRefreshing(true);
    fetchEscoOccupation(detailTrack, true).then((res) => {
      setEscoState({ trackId: detailTrack.id, result: res });
      setEscoRefreshing(false);
    });
  };

  const openAssessmentModal = () => {
    setDegreeDraft(state.profile.degree);
    setExpDraft(state.profile.experienceLevel);
    setHoursDraft(state.profile.weeklyHours);
    setDomainsDraft(state.profile.preferredDomains);
    setSkillsDraft(state.profile.currentSkills);
    setScenarioDraft(state.assessment.scenarioAnswers || {});
    setSkillSearch('');
    setSkillCatFilter('All');
    setCustomSkillInput('');
    setStep(1);
    setModalOpen(true);
  };

  const catalogSkills = useMemo(() => {
    const map = new Map<string, TrackCategory>();
    for (const track of state.tracks) {
      for (const req of track.requiredSkills) {
        if (!map.has(req.name)) {
          map.set(req.name, track.category);
        }
      }
    }
    return Array.from(map.entries()).map(([name, category]) => ({
      name,
      category,
    }));
  }, [state.tracks]);

  const filteredCatalogSkills = useMemo(() => {
    const q = skillSearch.trim().toLowerCase();
    return catalogSkills.filter((sk) => {
      if (skillCatFilter !== 'All' && sk.category !== skillCatFilter) {
        return false;
      }
      if (q && !sk.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [catalogSkills, skillCatFilter, skillSearch]);

  const toggleDomain = (domainId: string) => {
    if (domainId === 'Undecided') {
      setDomainsDraft(['Undecided']);
      return;
    }
    setDomainsDraft((prev) => {
      const cleaned = prev.filter((d) => d !== 'Undecided');
      if (cleaned.includes(domainId)) {
        const next = cleaned.filter((d) => d !== domainId);
        return next.length > 0 ? next : ['Undecided'];
      }
      return [...cleaned, domainId];
    });
  };

  const toggleCatalogSkill = (name: string) => {
    setSkillsDraft((prev) => {
      if (prev.some((s) => s.name === name)) {
        return prev.filter((s) => s.name !== name);
      }
      return [...prev, { name, level: 'Intermediate' }];
    });
  };

  const setSkillLevel = (name: string, level: SkillProficiencyLevel) => {
    setSkillsDraft((prev) =>
      prev.map((s) => (s.name === name ? { ...s, level } : s))
    );
  };

  const handleAddCustomSkill = () => {
    const clean = sanitizeText(customSkillInput).trim();
    if (!clean) return;
    setSkillsDraft((prev) => {
      if (prev.some((s) => s.name.toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      return [...prev, { name: clean, level: 'Intermediate' }];
    });
    setCustomSkillInput('');
  };

  const answeredQuizCount = SCENARIO_QUESTIONS.filter(
    (q) => Boolean(scenarioDraft[q.id])
  ).length;

  const handleCompleteDiscovery = (e: React.FormEvent) => {
    e.preventDefault();
    if (answeredQuizCount < SCENARIO_QUESTIONS.length) return;
    const { scores, traits } = computeInterestScoresFromAnswers(scenarioDraft);
    submitDiscoveryAssessment({
      degree: degreeDraft,
      experienceLevel: expDraft,
      weeklyHours: hoursDraft,
      preferredDomains: domainsDraft,
      currentSkills: skillsDraft,
      interestScores: scores,
      scenarioAnswers: scenarioDraft,
      workStyleTraits: traits,
    });
    setModalOpen(false);
  };

  const activeTrack = getActiveTrack(state);
  const readiness = calculateReadinessScore(state);

  const sortedTracks = [...state.tracks].sort(
    (a, b) => b.matchScore - a.matchScore
  );
  const categoryCounts: Record<'All' | TrackCategory, number> = {
    All: state.tracks.length,
    Tech: state.tracks.filter((t) => t.category === 'Tech').length,
    'Non-Tech': state.tracks.filter((t) => t.category === 'Non-Tech').length,
    Hybrid: state.tracks.filter((t) => t.category === 'Hybrid').length,
  };
  const filteredTracks =
    categoryFilter === 'All'
      ? sortedTracks
      : sortedTracks.filter((t) => t.category === categoryFilter);
  const visibleTracks =
    showAllRoles || categoryFilter !== 'All'
      ? filteredTracks
      : filteredTracks.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-indigo-500/10 via-white to-cyan-500/10 dark:from-indigo-500/15 dark:via-[#111827] dark:to-cyan-500/10 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-semibold">
              <Compass className="w-3.5 h-3.5" />
              Module 01 · Discover & Career Clarity Engine
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              From career confusion to a unified path, {state.profile.name.split(' ')[0]}.
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Your assessment maps strengths, interests, and skills across {state.tracks.length} Tech, Hybrid, and Non-Tech roles, surfacing your top tailored paths. Selecting a track dynamically updates your{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                Roadmap, Skill Gaps, Projects, Resume, and Internship Matches
              </span>.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shrink-0">
            <ProgressRing value={readiness.overall} size={68} strokeWidth={6} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Active Readiness
              </p>
              <p className="font-display font-bold text-base text-slate-900 dark:text-white">
                {activeTrack.shortTitle}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Skills {readiness.skillScore}% · Road {readiness.roadmapScore}% · Proj {readiness.projectScore}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Interest & Strength Mapper */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Interactive Interest & Strength Mapper
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {state.profile.degree} · {state.profile.experienceLevel} · Domains:{' '}
                {state.profile.preferredDomains.join(', ')} · {state.profile.currentSkills.length} skills inventoried
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openAssessmentModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Retake / Tune Assessment
          </button>
        </div>

        {/* Strength & Interest Pills + Weekly Pace */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Top Strengths
            </span>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {state.profile.strengths.map((s) => (
                <span
                  key={s}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Core Interests & Domains
            </span>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {state.profile.interests.map((i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20"
                >
                  {i}
                </span>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Weekly Build Pace
              </span>
              <span className="text-xs font-mono font-bold text-indigo-500">
                {state.profile.weeklyHours} hrs/wk
              </span>
            </div>
            <input
              type="range"
              aria-label="Weekly build pace in hours per week"
              min={5}
              max={35}
              value={state.profile.weeklyHours}
              onChange={(e) =>
                updateProfile({ weeklyHours: Number(e.target.value) })
              }
              className="w-full mt-3 accent-indigo-500 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Est. ~{Math.max(4, Math.round(140 / state.profile.weeklyHours))} weeks to reach 85% readiness
            </p>
          </div>
        </div>

        {/* 6-Axis Interest Aptitude Profile */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
            Aptitude & Interest Profile
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {INTEREST_AXIS_META.map((axis) => {
              const val = state.profile.interestScores[axis.key] || 0;
              return (
                <div
                  key={axis.key}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between text-[11px] mb-1.5">
                    <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                      {axis.label}
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white ml-1">
                      {val}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={Math.min(100, val)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${axis.label} aptitude score`}
                    className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full ${axis.color} transition-all duration-500`}
                      style={{ width: `${Math.min(100, val)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4-Step Interactive Career Discovery Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discovery-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header + Progress */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="flex items-center justify-between gap-4 mb-3">
                <div>
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Step {step} of 4 · Career Discovery Test
                  </span>
                  <h3
                    id="discovery-modal-title"
                    className="font-display font-bold text-lg text-slate-900 dark:text-white"
                  >
                    {step === 1 && 'Academic Background & Pace'}
                    {step === 2 && 'Domain Curiosity Explorer'}
                    {step === 3 && 'Current Skills Inventory'}
                    {step === 4 && 'Interest & Aptitude Scenarios'}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close assessment modal"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Stepper Progress Bar */}
              <div className="grid grid-cols-4 gap-2">
                {STEP_LABELS.map((label, idx) => {
                  const sNum = (idx + 1) as 1 | 2 | 3 | 4;
                  const done = step > sNum;
                  const current = step === sNum;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setStep(sNum)}
                      className="text-left group cursor-pointer"
                    >
                      <div
                        className={`h-1.5 rounded-full transition-colors mb-1.5 ${
                          done
                            ? 'bg-emerald-500'
                            : current
                            ? 'bg-indigo-600'
                            : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      />
                      <span
                        className={`text-[11px] font-semibold flex items-center gap-1 ${
                          current
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : done
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {done && <Check className="w-3 h-3" />}
                        {sNum}. {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Modal Body */}
            <form
              id="discovery-stepper-form"
              onSubmit={handleCompleteDiscovery}
              className="flex-1 overflow-y-auto p-6 space-y-5"
            >
              {/* STEP 1: BACKGROUND */}
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <span className="block text-xs font-semibold text-slate-900 dark:text-white mb-2">
                      Degree / Academic Stream
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {DEGREE_OPTIONS.map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          onClick={() => setDegreeDraft(deg)}
                          className={`px-3 py-2.5 rounded-xl text-xs font-semibold text-left border transition-all cursor-pointer ${
                            degreeDraft === deg
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                          }`}
                        >
                          {deg}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-900 dark:text-white mb-2">
                      Year / Experience Level
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {EXPERIENCE_OPTIONS.map((exp) => (
                        <button
                          key={exp}
                          type="button"
                          onClick={() => setExpDraft(exp)}
                          className={`px-3 py-2.5 rounded-xl text-xs font-semibold text-left border transition-all cursor-pointer ${
                            expDraft === exp
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                          }`}
                        >
                          {exp}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        Weekly Study & Build Pace
                      </span>
                      <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {hoursDraft} hrs / week
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={35}
                      value={hoursDraft}
                      onChange={(e) => setHoursDraft(Number(e.target.value))}
                      aria-label="Weekly study and build pace in hours per week"
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      At {hoursDraft} hrs/wk, you can finish a core track in ~{Math.max(4, Math.round(140 / hoursDraft))} weeks.
                    </p>
                  </div>
                </div>
              )}

              {/* STEP 2: DOMAIN CURIOSITY */}
              {step === 2 && (
                <div className="space-y-4">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Select one or more career domains you&apos;re curious to explore—or let our scenario quiz guide you.
                  </p>

                  <button
                    type="button"
                    onClick={() => toggleDomain('Undecided')}
                    className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                      domainsDraft.includes('Undecided')
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    <div>
                      <span className="block text-xs font-bold">
                        I&apos;m not sure yet — help me discover
                      </span>
                      <span
                        className={`text-[11px] ${
                          domainsDraft.includes('Undecided')
                            ? 'text-indigo-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Score all 18 Tech, Hybrid, and Non-Tech paths objectively from your skills & scenarios.
                      </span>
                    </div>
                    {domainsDraft.includes('Undecided') && (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    )}
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {DOMAIN_OPTIONS.map((dom) => {
                      const active = domainsDraft.includes(dom.id);
                      return (
                        <button
                          key={dom.id}
                          type="button"
                          onClick={() => toggleDomain(dom.id)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold">{dom.label}</span>
                            {active && <Check className="w-3.5 h-3.5" />}
                          </div>
                          <span
                            className={`block text-[11px] mt-0.5 ${
                              active
                                ? 'text-indigo-100'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {dom.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 3: SKILLS INVENTORY */}
              {step === 3 && (
                <div className="space-y-4">
                  {/* Search + Category Filter + Custom Skill Input */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        type="text"
                        aria-label="Search Tech and Non-Tech skills"
                        value={skillSearch}
                        onChange={(e) => setSkillSearch(e.target.value)}
                        placeholder="Search Tech & Non-Tech skills (e.g. React, Excel, SEO, SQL)..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex gap-1.5">
                      {CATEGORY_FILTERS.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSkillCatFilter(cat)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                            skillCatFilter === cat
                              ? 'bg-indigo-600 text-white border-indigo-500'
                              : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Skill Input */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      aria-label="Add custom skill"
                      value={customSkillInput}
                      onChange={(e) => setCustomSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomSkill();
                        }
                      }}
                      placeholder="Add a custom skill not listed below..."
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomSkill}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-800 hover:bg-indigo-600 text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Skill
                    </button>
                  </div>

                  {/* Searchable Catalog Chips */}
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Tap skills you already have ({filteredCatalogSkills.length} shown)
                    </span>
                    <div className="max-h-40 overflow-y-auto p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
                      {filteredCatalogSkills.map((sk) => {
                        const selected = skillsDraft.some(
                          (s) => s.name === sk.name
                        );
                        return (
                          <button
                            key={sk.name}
                            type="button"
                            onClick={() => toggleCatalogSkill(sk.name)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-indigo-600 text-white border-indigo-500'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                            }`}
                          >
                            {selected ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Plus className="w-3 h-3 opacity-60" />
                            )}
                            {sk.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Selected Skills & Proficiency Toggles */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Your Selected Skills ({skillsDraft.length})
                      </span>
                      {skillsDraft.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSkillsDraft([])}
                          className="text-[11px] font-semibold text-rose-500 hover:underline cursor-pointer"
                        >
                          Clear All
                        </button>
                      )}
                    </div>
                    {skillsDraft.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 italic p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-dashed border-slate-200 dark:border-slate-800">
                        No skills selected yet — pick from the chips above or add your own.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                        {skillsDraft.map((sk) => (
                          <div
                            key={sk.name}
                            className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                          >
                            <span className="text-xs font-semibold text-slate-900 dark:text-white">
                              {sk.name}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {SKILL_LEVELS.map((lvl) => (
                                <button
                                  key={lvl}
                                  type="button"
                                  onClick={() => setSkillLevel(sk.name, lvl)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                                    sk.level === lvl
                                      ? 'bg-indigo-600 text-white border-indigo-500'
                                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  {lvl}
                                </button>
                              ))}
                              <button
                                type="button"
                                aria-label={`Remove ${sk.name}`}
                                onClick={() => toggleCatalogSkill(sk.name)}
                                className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 4: 6-SCENARIO INTEREST & APTITUDE QUIZ */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Answer these 6 real-world scenarios to calibrate your aptitude profile and role matches.
                    </p>
                    <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                      {answeredQuizCount}/{SCENARIO_QUESTIONS.length} answered
                    </span>
                  </div>

                  <div className="space-y-3.5">
                    {SCENARIO_QUESTIONS.map((q) => (
                      <div
                        key={q.id}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800"
                      >
                        <p className="text-xs font-bold text-slate-900 dark:text-white mb-2.5">
                          {q.prompt}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt) => {
                            const selected = scenarioDraft[q.id] === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setScenarioDraft((prev) => ({
                                    ...prev,
                                    [q.id]: opt.id,
                                  }))
                                }
                                className={`px-3 py-2.5 rounded-lg text-xs font-medium text-left border transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() =>
                  step === 1
                    ? setModalOpen(false)
                    : setStep((s) => (s - 1) as 1 | 2 | 3 | 4)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 cursor-pointer"
              >
                {step > 1 && <ArrowLeft className="w-3.5 h-3.5" />}
                {step === 1 ? 'Cancel' : 'Back'}
              </button>

              {step < 4 ? (
                <button
                  key="next-step-btn"
                  type="button"
                  onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/20 cursor-pointer"
                >
                  Next Step
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  key="submit-discovery-btn"
                  type="submit"
                  form="discovery-stepper-form"
                  disabled={answeredQuizCount < SCENARIO_QUESTIONS.length}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-md shadow-indigo-500/20 disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Calculate Career Matches
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Recommended & Filterable Career Tracks */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              {categoryFilter !== 'All'
                ? `${categoryFilter} Career Roles (${filteredTracks.length})`
                : showAllRoles
                ? `All Career Roles (${filteredTracks.length})`
                : 'Your 3 Tailored Career Paths'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Filter by domain category or toggle all {state.tracks.length} Tech, Hybrid, and Non-Tech paths.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (categoryFilter !== 'All') {
                  setCategoryFilter('All');
                  setShowAllRoles(true);
                } else {
                  setShowAllRoles((v) => !v);
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                showAllRoles && categoryFilter === 'All'
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
              }`}
            >
              {showAllRoles && categoryFilter === 'All'
                ? 'Show Top 3 Paths'
                : `View All Roles (${state.tracks.length})`}
            </button>

            <button
              onClick={() =>
                sendAgentMessage(
                  'Compare my top career paths and tell me which gives the fastest internship ROI.'
                )
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ask AI Agent to compare tracks
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {CATEGORY_FILTERS.map((cat) => {
            const isSelected = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat);
                  if (cat === 'All') {
                    setShowAllRoles(false);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                    : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                }`}
              >
                <span>{cat}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {categoryCounts[cat]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          {visibleTracks.map((track) => {
            const isActive = track.id === state.activeTrackId;
            const overallRank =
              sortedTracks.findIndex((t) => t.id === track.id) + 1;
            return (
              <div
                key={track.id}
                className={`group rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${
                  isActive
                    ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-500/10 ring-1 ring-indigo-500/30 shadow-lg shadow-indigo-500/5'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  <RoleImage
                    src={track.imageUrl}
                    alt={track.imageAlt}
                    category={track.category}
                    className="aspect-[16/9]"
                  >
                    <div className="h-full p-4 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md bg-slate-950/75 text-white border border-white/15 backdrop-blur-xs">
                            #{overallRank} Match
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border backdrop-blur-xs ${
                              CATEGORY_OVERLAY_STYLES[track.category]
                            }`}
                          >
                            {track.category}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border backdrop-blur-xs ${
                              track.demandLevel === 'Exploding'
                                ? 'bg-rose-600/85 text-white border-rose-400/40'
                                : 'bg-emerald-600/85 text-white border-emerald-400/40'
                            }`}
                          >
                            <TrendingUp className="w-3 h-3 inline mr-1" />
                            {track.demandLevel} Demand
                          </span>
                        </div>

                        <div className="rounded-full bg-white/95 dark:bg-slate-900/95 p-0.5 shadow-md ring-1 ring-black/10 dark:ring-white/15 shrink-0">
                          <ProgressRing
                            value={track.matchScore}
                            size={44}
                            strokeWidth={4}
                            colorClass={
                              isActive ? 'text-indigo-500' : 'text-emerald-500'
                            }
                          />
                        </div>
                      </div>

                      <div>
                        <h3 className="font-display font-bold text-base text-white leading-snug drop-shadow-xs">
                          {track.title}
                        </h3>
                        <p className="text-[11px] font-medium text-slate-200 mt-0.5">
                          {track.domain}
                        </p>
                      </div>
                    </div>
                  </RoleImage>

                  <div className="p-5 pb-0">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                      {track.summary}
                    </p>

                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100/80 dark:bg-slate-900/80 px-2.5 py-1.5 rounded-lg mb-3">
                      {track.salaryRange}
                    </div>

                    <div className="flex flex-wrap gap-1 mb-3">
                      {track.workStyleTraits.slice(0, 3).map((trait) => (
                        <span
                          key={trait}
                          className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300"
                        >
                          {trait}
                        </span>
                      ))}
                    </div>

                    <div className="space-y-1.5 mb-4">
                      {track.whyFit.map((reason) => (
                        <div
                          key={reason}
                          className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300"
                        >
                          <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                          <span>{reason}</span>
                        </div>
                      ))}
                    </div>

                    <RoleYouTubeSection track={track} layout="stacked" />
                  </div>
                </div>

                <div className="mx-5 mb-5 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                  {isActive ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setDetailTrackId(track.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-indigo-500 cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                        Role & ESCO
                      </button>
                      <button
                        onClick={() => setActiveModule('roadmap')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                      >
                        Open Roadmap
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setDetailTrackId(track.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400 border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
                      >
                        <Info className="w-3.5 h-3.5" />
                        ESCO
                      </button>
                      <button
                        onClick={() => setActiveTrack(track.id)}
                        className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-800 hover:bg-indigo-600 dark:hover:bg-indigo-600 text-white transition-colors cursor-pointer truncate"
                      >
                        Activate {track.shortTitle}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Role Detail & ESCO Occupation Drawer */}
      {detailTrack && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="role-detail-title"
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
        >
          <div className="w-full max-w-xl h-full bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="relative shrink-0">
              <RoleImage
                src={detailTrack.imageUrl}
                alt={detailTrack.imageAlt}
                category={detailTrack.category}
                className="h-44"
              >
                <div className="h-full p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-md border backdrop-blur-xs ${
                        CATEGORY_OVERLAY_STYLES[detailTrack.category]
                      }`}
                    >
                      {detailTrack.category} · {detailTrack.domain}
                    </span>
                    <button
                      type="button"
                      aria-label="Close role details"
                      onClick={() => setDetailTrackId(null)}
                      className="p-1.5 rounded-lg bg-slate-950/70 text-white hover:bg-slate-900 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div>
                    <h3
                      id="role-detail-title"
                      className="font-display font-bold text-xl text-white drop-shadow-xs"
                    >
                      {detailTrack.title}
                    </h3>
                    <p className="text-xs text-slate-200 mt-0.5">
                      {detailTrack.salaryRange}
                    </p>
                  </div>
                </div>
              </RoleImage>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* ESCO Taxonomy Card */}
              <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                    <BookOpen className="w-3.5 h-3.5" />
                    Standardized Occupation Taxonomy (ESCO)
                  </span>
                  {escoResult && (
                    <SourceBadge
                      source={escoResult.source}
                      providerLabel={escoResult.providerLabel}
                      fetchedAt={escoResult.fetchedAt}
                      loading={escoLoading}
                      onRefresh={handleRefreshEsco}
                    />
                  )}
                </div>

                {escoLoading && !escoResult ? (
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-2">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                    Fetching ESCO occupation summary & essential skills...
                  </div>
                ) : (
                  escoResult && (
                    <>
                      <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 capitalize">
                          {escoResult.data.preferredTitle}
                        </span>
                        <span>Code: {escoResult.data.escoCode}</span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {escoResult.data.description}
                      </p>
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                          ESCO Essential Competencies
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {escoResult.data.essentialSkills.map((sk) => (
                            <span
                              key={sk}
                              className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 capitalize"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      </div>
                    </>
                  )
                )}
              </div>

              {/* Relevant Degrees */}
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Common Academic Backgrounds
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {detailTrack.relevantDegrees.map((deg) => (
                    <span
                      key={deg}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    >
                      {deg}
                    </span>
                  ))}
                </div>
              </div>

              {/* CareerOS Core Required Skills */}
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  CareerOS Core Skill Targets ({detailTrack.requiredSkills.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {detailTrack.requiredSkills.map((req) => (
                    <span
                      key={req.name}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20"
                    >
                      {req.name} ({req.targetLevel}%)
                    </span>
                  ))}
                </div>
              </div>

              <RoleYouTubeSection track={detailTrack} layout="stacked" />
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-50 dark:bg-slate-900/70">
              <button
                type="button"
                onClick={() => setDetailTrackId(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
              {detailTrack.id === state.activeTrackId ? (
                <button
                  type="button"
                  onClick={() => {
                    setDetailTrackId(null);
                    setActiveModule('roadmap');
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                >
                  Open {detailTrack.shortTitle} Roadmap
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTrack(detailTrack.id);
                    setDetailTrackId(null);
                  }}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                >
                  Activate {detailTrack.shortTitle} Track
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Live Cross-Module Activity Feed */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
        <div className="flex items-center gap-2 mb-3">
          <Activity className="w-4 h-4 text-cyan-500" />
          <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
            OS State Sync Log
          </h3>
        </div>
        <div className="space-y-2">
          {state.activityLog.slice(0, 5).map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-3 text-xs py-1.5 border-b last:border-b-0 border-slate-100 dark:border-slate-800/70"
            >
              <span className="text-slate-700 dark:text-slate-300">
                {entry.text}
              </span>
              <span className="font-mono text-[11px] text-slate-400 shrink-0">
                {entry.timestamp}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
