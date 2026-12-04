import React, { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_STATE } from '../data/initialData';
import { askCareerAgent, tailorSummaryWithGemini } from '../services/geminiService';
import type {
  AgentAction,
  AgentMessage,
  AssessmentAnswers,
  CareerOSState,
  CareerTrack,
  DiscoveryAssessmentSubmission,
  InterestScores,
  ModuleId,
  ProjectItem,
  SkillProficiencyLevel,
  StudentProfile,
} from '../types/careeros';
import {
  calculateReadinessScore,
  scoreTracksFromAssessment,
} from '../utils/calculations';
import {
  isSafeExternalUrl,
  safeJsonParse,
  sanitizeText,
} from '../utils/security';

const DOMAIN_TRACK_MAP: Record<string, string[]> = {
  Software: [
    'frontend-eng',
    'fullstack-ai',
    'product-eng',
    'mobile-dev',
    'cloud-devops',
    'cybersecurity-analyst',
    'embedded-iot',
  ],
  'AI/Data': ['fullstack-ai', 'data-scientist', 'business-analyst'],
  Design: ['uiux-designer', 'frontend-eng'],
  Finance: ['financial-analyst', 'business-analyst'],
  Marketing: ['digital-marketing', 'product-manager', 'uiux-designer'],
  Consulting: ['management-consultant', 'product-manager', 'business-analyst'],
  Operations: ['supply-chain-ops', 'hr-people-analytics', 'healthcare-mgmt', 'cloud-devops'],
  Healthcare: ['healthcare-mgmt', 'data-scientist'],
  Policy: ['legal-tech-policy', 'cybersecurity-analyst', 'hr-people-analytics'],
};

const DEGREE_TRACK_MAP: Record<string, string[]> = {
  'B.Tech CSE': [
    'frontend-eng',
    'fullstack-ai',
    'product-eng',
    'data-scientist',
    'cybersecurity-analyst',
    'cloud-devops',
    'mobile-dev',
    'product-manager',
  ],
  'ECE / Mechanical': ['embedded-iot', 'cloud-devops', 'supply-chain-ops', 'product-eng', 'cybersecurity-analyst'],
  'BBA / B.Com': [
    'digital-marketing',
    'management-consultant',
    'financial-analyst',
    'business-analyst',
    'product-manager',
    'hr-people-analytics',
    'supply-chain-ops',
  ],
  'Economics / Finance': [
    'financial-analyst',
    'management-consultant',
    'business-analyst',
    'data-scientist',
    'legal-tech-policy',
  ],
  'Arts / Design': [
    'uiux-designer',
    'digital-marketing',
    'frontend-eng',
    'legal-tech-policy',
    'hr-people-analytics',
  ],
  Science: ['data-scientist', 'healthcare-mgmt', 'embedded-iot', 'cybersecurity-analyst'],
  'Self-Taught': [
    'frontend-eng',
    'fullstack-ai',
    'mobile-dev',
    'uiux-designer',
    'digital-marketing',
    'business-analyst',
  ],
};

const TRACK_INTEREST_AFFINITY: Record<string, (keyof InterestScores)[]> = {
  'frontend-eng': ['creative', 'technicalBuild'],
  'fullstack-ai': ['technicalBuild', 'analytical', 'creative'],
  'product-eng': ['technicalBuild', 'handsOnSystems', 'analytical'],
  'data-scientist': ['analytical', 'technicalBuild'],
  'cybersecurity-analyst': ['handsOnSystems', 'analytical', 'technicalBuild'],
  'cloud-devops': ['handsOnSystems', 'technicalBuild'],
  'mobile-dev': ['technicalBuild', 'creative'],
  'embedded-iot': ['handsOnSystems', 'technicalBuild'],
  'product-manager': ['leadershipStrategy', 'peopleCommunication', 'analytical'],
  'uiux-designer': ['creative', 'peopleCommunication'],
  'business-analyst': ['analytical', 'leadershipStrategy'],
  'financial-analyst': ['analytical', 'leadershipStrategy'],
  'management-consultant': ['leadershipStrategy', 'analytical', 'peopleCommunication'],
  'digital-marketing': ['creative', 'peopleCommunication', 'analytical'],
  'supply-chain-ops': ['handsOnSystems', 'analytical', 'leadershipStrategy'],
  'hr-people-analytics': ['peopleCommunication', 'analytical'],
  'healthcare-mgmt': ['peopleCommunication', 'handsOnSystems', 'leadershipStrategy'],
  'legal-tech-policy': ['peopleCommunication', 'leadershipStrategy', 'analytical'],
};

const SKILL_LEVEL_TO_SCORE: Record<SkillProficiencyLevel, number> = {
  Beginner: 50,
  Intermediate: 75,
  Advanced: 90,
};

const INTEREST_LABELS: Record<keyof InterestScores, string> = {
  analytical: 'Analytical & Data Modeling',
  creative: 'Creative & Visual Craft',
  technicalBuild: 'Software & Technical Building',
  leadershipStrategy: 'Leadership & Strategy',
  peopleCommunication: 'People & Stakeholder Comms',
  handsOnSystems: 'Systems & Operations',
};

function scoreTracksFromDiscovery(
  submission: DiscoveryAssessmentSubmission,
  tracks: CareerTrack[],
  learnedSkills: Record<string, number>
): CareerTrack[] {
  const activeDomains = submission.preferredDomains.filter((d) => d !== 'Undecided');
  const maxInterest = Math.max(
    1,
    ...Object.values(submission.interestScores)
  );
  const degreeMatches = DEGREE_TRACK_MAP[submission.degree] || [];

  return tracks
    .map((track) => {
      let score = 46;

      // 1. Domain curiosity match (+22)
      if (activeDomains.length === 0) {
        score += 10;
      } else {
        const domainHit = activeDomains.some((dom) =>
          (DOMAIN_TRACK_MAP[dom] || []).includes(track.id)
        );
        if (domainHit) score += 22;
      }

      // 2. Degree / Academic stream fit (+10)
      if (degreeMatches.includes(track.id)) {
        score += 10;
      }

      // 3. Scenario interest scores alignment (up to +24)
      const dims = TRACK_INTEREST_AFFINITY[track.id] || ['analytical'];
      const avgAffinity =
        dims.reduce((sum, key) => sum + submission.interestScores[key] / maxInterest, 0) /
        dims.length;
      score += Math.round(avgAffinity * 24);

      // 4. Skill inventory overlap (up to +12)
      const skillMatches = track.requiredSkills.filter(
        (s) => (learnedSkills[s.name] || 0) >= 50
      ).length;
      score += Math.min(12, skillMatches * 3);

      return {
        ...track,
        matchScore: Math.min(98, Math.max(42, score)),
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

const STORAGE_KEY = 'careeros_state_v1';

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface CareerOSContextValue {
  state: CareerOSState;
  isAgentThinking: boolean;
  setActiveModule: (mod: ModuleId) => void;
  setActiveTrack: (trackId: string) => void;
  toggleTheme: () => void;
  toggleAgentDrawer: () => void;
  setGeminiApiKey: (key: string) => void;
  updateProfile: (patch: Partial<StudentProfile>) => void;
  submitAssessment: (answers: AssessmentAnswers) => void;
  submitDiscoveryAssessment: (submission: DiscoveryAssessmentSubmission) => void;
  toggleMilestone: (nodeId: string) => void;
  markSkillLearned: (skillName: string, targetLevel?: number) => void;
  updateProjectStatus: (
    projectId: string,
    status: ProjectItem['status'],
    links?: { githubUrl?: string; liveUrl?: string }
  ) => void;
  toggleProjectOnResume: (projectId: string) => void;
  addCustomProject: (
    project: Omit<ProjectItem, 'id' | 'roadmapNodeId'>
  ) => void;
  toggleOpportunitySave: (oppId: string) => void;
  toggleOpportunityApply: (oppId: string) => void;
  toggleJobApply: (jobId: string) => void;
  setActiveMockInterviewJobId: (jobId: string | null) => void;
  tailorResumeSummary: () => Promise<void>;
  sendAgentMessage: (prompt: string) => Promise<void>;
  executeAgentAction: (messageId: string, action: AgentAction) => Promise<void>;
  resetDemoData: () => void;
}

const CareerOSContext = createContext<CareerOSContextValue | null>(null);

function isRecord(value: unknown): value is Partial<CareerOSState> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function loadInitialState(): CareerOSState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = safeJsonParse<Partial<CareerOSState> | null>(raw, null, isRecord);
    if (!parsed) return INITIAL_STATE;

    const savedTracksById = new Map(
      (parsed.tracks || []).map((t) => [t.id, t])
    );
    const mergedTracks = INITIAL_STATE.tracks.map((baseTrack) => {
      const saved = savedTracksById.get(baseTrack.id);
      return saved
        ? { ...baseTrack, matchScore: saved.matchScore ?? baseTrack.matchScore }
        : baseTrack;
    });

    const savedNodesById = new Map(
      (parsed.roadmapNodes || []).map((n) => [n.id, n])
    );
    const mergedRoadmapNodes = INITIAL_STATE.roadmapNodes.map((baseNode) => {
      const saved = savedNodesById.get(baseNode.id);
      return saved ? { ...baseNode, status: saved.status } : baseNode;
    });

    const initialProjectIds = new Set(INITIAL_STATE.projects.map((p) => p.id));
    const savedProjectsById = new Map(
      (parsed.projects || []).map((p) => [p.id, p])
    );
    const customProjects = (parsed.projects || []).filter(
      (p) => !initialProjectIds.has(p.id)
    );
    const mergedProjects = [
      ...customProjects,
      ...INITIAL_STATE.projects.map((baseProj) => {
        const saved = savedProjectsById.get(baseProj.id);
        return saved
          ? {
              ...baseProj,
              status: saved.status ?? baseProj.status,
              githubUrl: saved.githubUrl ?? baseProj.githubUrl,
              liveUrl: saved.liveUrl ?? baseProj.liveUrl,
              completedAt: saved.completedAt ?? baseProj.completedAt,
              addedToResume: saved.addedToResume ?? baseProj.addedToResume,
            }
          : baseProj;
      }),
    ];

    const savedOppsById = new Map(
      (parsed.opportunities || []).map((o) => [o.id, o])
    );
    const mergedOpportunities = INITIAL_STATE.opportunities.map((baseOpp) => {
      const saved = savedOppsById.get(baseOpp.id);
      return saved
        ? {
            ...baseOpp,
            saved: saved.saved ?? baseOpp.saved,
            applied: saved.applied ?? baseOpp.applied,
          }
        : baseOpp;
    });

    const savedJobsById = new Map(
      (parsed.jobs || []).map((j) => [j.id, j])
    );
    const mergedJobs = INITIAL_STATE.jobs.map((baseJob) => {
      const saved = savedJobsById.get(baseJob.id);
      return saved
        ? { ...baseJob, applied: saved.applied ?? baseJob.applied }
        : baseJob;
    });

    const validActiveTrackId = mergedTracks.some(
      (t) => t.id === parsed.activeTrackId
    )
      ? (parsed.activeTrackId as string)
      : INITIAL_STATE.activeTrackId;

    return {
      ...INITIAL_STATE,
      ...parsed,
      activeTrackId: validActiveTrackId,
      tracks: mergedTracks,
      roadmapNodes: mergedRoadmapNodes,
      resources: INITIAL_STATE.resources,
      projects: mergedProjects,
      opportunities: mergedOpportunities,
      jobs: mergedJobs,
      profile: {
        ...INITIAL_STATE.profile,
        ...(parsed.profile || {}),
        preferredDomains:
          parsed.profile?.preferredDomains ||
          INITIAL_STATE.profile.preferredDomains,
        currentSkills:
          parsed.profile?.currentSkills || INITIAL_STATE.profile.currentSkills,
        interestScores: {
          ...INITIAL_STATE.profile.interestScores,
          ...(parsed.profile?.interestScores || {}),
        },
      },
      assessment: { ...INITIAL_STATE.assessment, ...(parsed.assessment || {}) },
    };
  } catch {
    return INITIAL_STATE;
  }
}

/**
 * Root state provider managing CareerOS persistence, readiness, discovery, and AI agent actions.
 */
export const CareerOSProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, setState] = useState<CareerOSState>(loadInitialState);
  const [isAgentThinking, setIsAgentThinking] = useState(false);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Sync Tailwind dark class
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  const setActiveModule = (mod: ModuleId) => {
    setState((prev) => ({ ...prev, activeModule: mod }));
  };

  const toggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const toggleAgentDrawer = () => {
    setState((prev) => ({ ...prev, agentOpen: !prev.agentOpen }));
  };

  const setGeminiApiKey = (key: string) => {
    setState((prev) => ({ ...prev, geminiApiKey: sanitizeText(key).trim() }));
  };

  const updateProfile = (patch: Partial<StudentProfile>) => {
    const sanitizedPatch: Partial<StudentProfile> = { ...patch };
    if (typeof sanitizedPatch.name === 'string') {
      sanitizedPatch.name = sanitizeText(sanitizedPatch.name);
    }
    if (typeof sanitizedPatch.headline === 'string') {
      sanitizedPatch.headline = sanitizeText(sanitizedPatch.headline);
    }
    if (typeof sanitizedPatch.customLinkedInBio === 'string') {
      sanitizedPatch.customLinkedInBio = sanitizeText(
        sanitizedPatch.customLinkedInBio
      );
    }
    if (typeof sanitizedPatch.tailoredSummary === 'string') {
      sanitizedPatch.tailoredSummary = sanitizeText(
        sanitizedPatch.tailoredSummary
      );
    }
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...sanitizedPatch },
    }));
  };

  const setActiveTrack = (trackId: string) => {
    setState((prev) => {
      const targetTrack = prev.tracks.find((t) => t.id === trackId);
      if (!targetTrack || prev.activeTrackId === trackId) return prev;
      const proactiveMsg: AgentMessage = {
        id: uid('msg'),
        role: 'assistant',
        timestamp: nowTime(),
        proactive: true,
        content: `Switched your CareerOS target track to **${targetTrack.title}** (${targetTrack.matchScore}% match). Your **Roadmap**, **Skill Gap Engine**, **Project Hub**, **Opportunities**, and **Job Match Scores** have all dynamically re-aligned!`,
        actions: [
          {
            id: uid('act'),
            type: 'NAVIGATE_MODULE',
            label: 'Inspect Updated Roadmap',
            payload: { module: 'roadmap' },
          },
          {
            id: uid('act'),
            type: 'NAVIGATE_MODULE',
            label: 'Check New Skill Gaps',
            payload: { module: 'skills' },
          },
        ],
      };
      const shortYear = prev.profile.year.split(' ')[0];
      const roleFocus =
        targetTrack.category === 'Tech'
          ? Object.keys(prev.learnedSkills).slice(0, 3).join(' / ') || targetTrack.domain
          : targetTrack.domain;
      return {
        ...prev,
        activeTrackId: trackId,
        activeMockInterviewJobId: null,
        profile: {
          ...prev.profile,
          headline: `${shortYear} • Aspiring ${targetTrack.title} • ${roleFocus}`,
        },
        activityLog: [
          {
            id: uid('log'),
            text: `Switched primary career track to ${targetTrack.title}`,
            timestamp: 'Today',
            module: 'discover',
          },
          ...prev.activityLog.slice(0, 14),
        ],
        agentMessages: [...prev.agentMessages, proactiveMsg],
      };
    });
  };

  const submitAssessment = (answers: AssessmentAnswers) => {
    setState((prev) => {
      const updatedTracks = scoreTracksFromAssessment(
        answers,
        prev.tracks,
        prev.learnedSkills
      );
      const topTrack = updatedTracks[0];
      const proactiveMsg: AgentMessage = {
        id: uid('msg'),
        role: 'assistant',
        timestamp: nowTime(),
        proactive: true,
        content: `Assessment updated! Your strongest match is **${topTrack.title}** at **${topTrack.matchScore}% fit** based on your **${answers.codingPreference}** preference and **${answers.favoriteSubject}** focus.`,
        actions: [
          {
            id: uid('act'),
            type: 'SWITCH_TRACK',
            label: `Activate ${topTrack.shortTitle} Track`,
            payload: { trackId: topTrack.id },
          },
          {
            id: uid('act'),
            type: 'NAVIGATE_MODULE',
            label: 'View Roadmap',
            payload: { module: 'roadmap' },
          },
        ],
      };
      return {
        ...prev,
        assessment: { ...answers, completed: true },
        tracks: updatedTracks,
        activeTrackId: topTrack.id,
        activityLog: [
          {
            id: uid('log'),
            text: `Updated Career Assessment — Top match: ${topTrack.title} (${topTrack.matchScore}%)`,
            timestamp: 'Today',
            module: 'discover',
          },
          ...prev.activityLog.slice(0, 14),
        ],
        agentMessages: [...prev.agentMessages, proactiveMsg],
      };
    });
  };

  const submitDiscoveryAssessment = (
    submission: DiscoveryAssessmentSubmission
  ) => {
    setState((prev) => {
      const nextLearnedSkills: Record<string, number> = {};
      for (const sk of submission.currentSkills) {
        nextLearnedSkills[sk.name] = SKILL_LEVEL_TO_SCORE[sk.level];
      }

      const updatedTracks = scoreTracksFromDiscovery(
        submission,
        prev.tracks,
        nextLearnedSkills
      );
      const topTrack = updatedTracks[0];

      const sortedInterests = (
        Object.entries(submission.interestScores) as [
          keyof InterestScores,
          number
        ][]
      ).sort((a, b) => b[1] - a[1]);

      const topTraitLabels = Array.from(
        new Set(submission.workStyleTraits)
      ).slice(0, 4);
      const derivedStrengths =
        topTraitLabels.length >= 2
          ? topTraitLabels
          : sortedInterests.slice(0, 3).map(([k]) => INTEREST_LABELS[k]);

      const activeDomains = submission.preferredDomains.filter(
        (d) => d !== 'Undecided'
      );
      const derivedInterests = [
        ...activeDomains,
        ...sortedInterests.slice(0, 2).map(([k]) => INTEREST_LABELS[k]),
      ].slice(0, 4);

      const topDim = sortedInterests[0]?.[0] || 'technicalBuild';
      const derivedWorkStyle: StudentProfile['workStyle'] =
        topDim === 'creative'
          ? 'Visual & Interactive'
          : topDim === 'handsOnSystems'
          ? 'Systems & Backend'
          : topDim === 'analytical'
          ? 'AI & Data'
          : 'Product & Full-Stack';

      const codingPref: AssessmentAnswers['codingPreference'] =
        topDim === 'creative'
          ? 'UI & Design'
          : topDim === 'analytical'
          ? 'APIs & Data'
          : topDim === 'technicalBuild'
          ? 'AI Models'
          : 'End-to-End Products';

      const problemStyle: AssessmentAnswers['problemStyle'] =
        topDim === 'creative'
          ? 'Visual Crafting'
          : topDim === 'peopleCommunication' || topDim === 'leadershipStrategy'
          ? 'User Empathy'
          : topDim === 'handsOnSystems'
          ? 'System Scale'
          : 'Algorithmic Logic';

      const shortExp = submission.experienceLevel.split(' ')[0];
      const proactiveMsg: AgentMessage = {
        id: uid('msg'),
        role: 'assistant',
        timestamp: nowTime(),
        proactive: true,
        content: `Career Discovery complete! Based on your **${submission.degree}** background, **${submission.currentSkills.length} skills**, and scenario profile, your #1 match is **${topTrack.title}** (**${topTrack.matchScore}% fit**). Your Roadmap, Skill Gaps, Projects, and Jobs are now aligned!`,
        actions: [
          {
            id: uid('act'),
            type: 'NAVIGATE_MODULE',
            label: `Open ${topTrack.shortTitle} Roadmap`,
            payload: { module: 'roadmap' },
          },
          {
            id: uid('act'),
            type: 'NAVIGATE_MODULE',
            label: 'Inspect Skill Gaps',
            payload: { module: 'skills' },
          },
        ],
      };

      return {
        ...prev,
        activeTrackId: topTrack.id,
        activeMockInterviewJobId: null,
        tracks: updatedTracks,
        learnedSkills: nextLearnedSkills,
        profile: {
          ...prev.profile,
          degree: submission.degree,
          major: submission.degree,
          year: submission.experienceLevel,
          experienceLevel: submission.experienceLevel,
          weeklyHours: submission.weeklyHours,
          preferredDomains: submission.preferredDomains,
          currentSkills: submission.currentSkills,
          interestScores: submission.interestScores,
          strengths: derivedStrengths,
          interests: derivedInterests,
          workStyle: derivedWorkStyle,
          headline: `${shortExp} • Aspiring ${topTrack.title} • ${topTrack.domain}`,
        },
        assessment: {
          ...prev.assessment,
          codingPreference: codingPref,
          problemStyle,
          scenarioAnswers: submission.scenarioAnswers,
          workStyleTraits: submission.workStyleTraits,
          completed: true,
        },
        activityLog: [
          {
            id: uid('log'),
            text: `Completed 4-step Career Discovery (${submission.degree}) — Top match: ${topTrack.title} (${topTrack.matchScore}%)`,
            timestamp: 'Today',
            module: 'discover',
          },
          ...prev.activityLog.slice(0, 14),
        ],
        agentMessages: [...prev.agentMessages, proactiveMsg],
      };
    });
  };

  const toggleMilestone = (nodeId: string) => {
    setState((prev) => {
      const target = prev.roadmapNodes.find((n) => n.id === nodeId);
      if (!target) return prev;

      const completing = target.status !== 'completed';
      const nextStatus = completing ? 'completed' : 'in_progress';

      let promotedNext = false;
      const updatedNodes = prev.roadmapNodes.map((node) => {
        if (node.id === nodeId) {
          return { ...node, status: nextStatus } as typeof node;
        }
        if (
          completing &&
          !promotedNext &&
          node.trackId === target.trackId &&
          node.status === 'upcoming'
        ) {
          promotedNext = true;
          return { ...node, status: 'in_progress' } as typeof node;
        }
        return node;
      });

      const updatedSkills = { ...prev.learnedSkills };
      if (completing) {
        for (const sk of target.skillsUnlocked) {
          updatedSkills[sk] = Math.max(updatedSkills[sk] || 0, 82);
        }
      }

      const nextState: CareerOSState = {
        ...prev,
        roadmapNodes: updatedNodes,
        learnedSkills: updatedSkills,
      };
      const newReadiness = calculateReadinessScore(nextState).overall;

      const relatedProj = prev.projects.find((p) => p.roadmapNodeId === nodeId);
      const actions: AgentAction[] = [];
      if (relatedProj && relatedProj.status !== 'completed') {
        actions.push({
          id: uid('act'),
          type: 'NAVIGATE_MODULE',
          label: `Start "${relatedProj.title.split('—')[0].trim()}" Project`,
          payload: { module: 'projects' },
        });
      }
      actions.push({
        id: uid('act'),
        type: 'NAVIGATE_MODULE',
        label: 'Check Unlocked Internships',
        payload: { module: 'jobs' },
      });

      const proactiveMsg: AgentMessage | null = completing
        ? {
            id: uid('msg'),
            role: 'assistant',
            timestamp: nowTime(),
            proactive: true,
            content: `Milestone checked off: **${target.title}**! Your **Career Readiness Score** jumped to **${newReadiness}%**${
              target.skillsUnlocked.length
                ? ` and unlocked **${target.skillsUnlocked.join(', ')}** in your Skill Profile & Resume.`
                : '.'
            }`,
            actions,
          }
        : null;

      return {
        ...nextState,
        activityLog: [
          {
            id: uid('log'),
            text: `${completing ? 'Completed' : 'Reopened'} milestone: ${target.title} (Readiness: ${newReadiness}%)`,
            timestamp: 'Today',
            module: 'roadmap',
          },
          ...prev.activityLog.slice(0, 14),
        ],
        agentMessages: proactiveMsg
          ? [...prev.agentMessages, proactiveMsg]
          : prev.agentMessages,
      };
    });
  };

  const markSkillLearned = (rawSkillName: string, targetLevel = 85) => {
    const skillName = sanitizeText(rawSkillName).trim();
    if (!skillName) return;
    setState((prev) => {
      const existing = prev.learnedSkills[skillName] || 0;
      const nextLevel = existing >= targetLevel ? 0 : targetLevel;
      const updatedSkills = { ...prev.learnedSkills };
      if (nextLevel === 0) {
        delete updatedSkills[skillName];
      } else {
        updatedSkills[skillName] = nextLevel;
      }

      const updatedCurrentSkills =
        nextLevel === 0
          ? prev.profile.currentSkills.filter((s) => s.name !== skillName)
          : prev.profile.currentSkills.some((s) => s.name === skillName)
          ? prev.profile.currentSkills.map((s) =>
              s.name === skillName
                ? {
                    ...s,
                    level:
                      nextLevel >= 85
                        ? ('Advanced' as const)
                        : ('Intermediate' as const),
                  }
                : s
            )
          : [
              ...prev.profile.currentSkills,
              {
                name: skillName,
                level:
                  nextLevel >= 85
                    ? ('Advanced' as const)
                    : ('Intermediate' as const),
              },
            ];

      const nextState: CareerOSState = {
        ...prev,
        learnedSkills: updatedSkills,
        profile: {
          ...prev.profile,
          currentSkills: updatedCurrentSkills,
        },
      };
      const newReadiness = calculateReadinessScore(nextState).overall;

      const proactiveMsg: AgentMessage | null =
        nextLevel > 0
          ? {
              id: uid('msg'),
              role: 'assistant',
              timestamp: nowTime(),
              proactive: true,
              content: `Nice! Marked **${skillName}** (${nextLevel}%) as learned. Your **Career Readiness Score** is now **${newReadiness}%**, your **Live Resume** skills section updated automatically, and matching internships have been recalculated.`,
              actions: [
                {
                  id: uid('act'),
                  type: 'NAVIGATE_MODULE',
                  label: 'See Updated Job Matches',
                  payload: { module: 'jobs' },
                },
                {
                  id: uid('act'),
                  type: 'NAVIGATE_MODULE',
                  label: 'Preview Live Resume',
                  payload: { module: 'identity' },
                },
              ],
            }
          : null;

      return {
        ...nextState,
        activityLog: [
          {
            id: uid('log'),
            text:
              nextLevel > 0
                ? `Mastered skill: ${skillName} (${nextLevel}%)`
                : `Reset skill status: ${skillName}`,
            timestamp: 'Today',
            module: 'skills',
          },
          ...prev.activityLog.slice(0, 14),
        ],
        agentMessages: proactiveMsg
          ? [...prev.agentMessages, proactiveMsg]
          : prev.agentMessages,
      };
    });
  };

  const updateProjectStatus = (
    projectId: string,
    status: ProjectItem['status'],
    links?: { githubUrl?: string; liveUrl?: string }
  ) => {
    setState((prev) => {
      const target = prev.projects.find((p) => p.id === projectId);
      if (!target) return prev;

      const safeGithub =
        links?.githubUrl !== undefined
          ? isSafeExternalUrl(links.githubUrl)
            ? links.githubUrl.trim()
            : undefined
          : undefined;
      const safeLive =
        links?.liveUrl !== undefined
          ? isSafeExternalUrl(links.liveUrl)
            ? links.liveUrl.trim()
            : undefined
          : undefined;

      const updatedProjects = prev.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              status,
              githubUrl: links ? safeGithub : p.githubUrl,
              liveUrl: links ? safeLive : p.liveUrl,
              completedAt:
                status === 'completed'
                  ? p.completedAt || new Date().toISOString().slice(0, 10)
                  : p.completedAt,
            }
          : p
      );

      const updatedSkills = { ...prev.learnedSkills };
      if (status === 'completed') {
        for (const s of target.skills) {
          updatedSkills[s] = Math.max(updatedSkills[s] || 0, 82);
        }
      }

      const nextState: CareerOSState = {
        ...prev,
        projects: updatedProjects,
        learnedSkills: updatedSkills,
      };

      const shortTitle = target.title.split('—')[0].trim();
      const proactiveMsg: AgentMessage | null =
        status === 'completed'
          ? {
              id: uid('msg'),
              role: 'assistant',
              timestamp: nowTime(),
              proactive: true,
              content: `You just finished your **${shortTitle}** project! Want me to add it to your **Live Resume** and inspect newly unlocked **Intermediate internships**?`,
              actions: [
                ...(!target.addedToResume
                  ? [
                      {
                        id: uid('act'),
                        type: 'ADD_PROJECT_TO_RESUME' as const,
                        label: `Add "${shortTitle}" to Live Resume`,
                        payload: { projectId: target.id },
                      },
                    ]
                  : []),
                {
                  id: uid('act'),
                  type: 'NAVIGATE_MODULE',
                  label: 'Check Unlocked Internships',
                  payload: { module: 'jobs' },
                },
              ],
            }
          : null;

      return {
        ...nextState,
        activityLog: [
          {
            id: uid('log'),
            text: `Project "${shortTitle}" marked as ${status.replace('_', ' ')}`,
            timestamp: 'Today',
            module: 'projects',
          },
          ...prev.activityLog.slice(0, 14),
        ],
        agentMessages: proactiveMsg
          ? [...prev.agentMessages, proactiveMsg]
          : prev.agentMessages,
      };
    });
  };

  const toggleProjectOnResume = (projectId: string) => {
    setState((prev) => {
      const target = prev.projects.find((p) => p.id === projectId);
      if (!target) return prev;
      const nextVal = !target.addedToResume;
      return {
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, addedToResume: nextVal } : p
        ),
        activityLog: [
          {
            id: uid('log'),
            text: `${nextVal ? 'Added' : 'Removed'} "${target.title.split('—')[0].trim()}" ${nextVal ? 'to' : 'from'} Live Resume`,
            timestamp: 'Today',
            module: 'identity',
          },
          ...prev.activityLog.slice(0, 14),
        ],
      };
    });
  };

  const addCustomProject = (
    project: Omit<ProjectItem, 'id' | 'roadmapNodeId'>
  ) => {
    setState((prev) => {
      const newProj: ProjectItem = {
        ...project,
        title: sanitizeText(project.title).trim() || 'Custom Project',
        description: sanitizeText(project.description).trim(),
        skills: project.skills.map((s) => sanitizeText(s).trim()).filter(Boolean),
        highlights: project.highlights.map((h) => sanitizeText(h).trim()).filter(Boolean),
        githubUrl:
          project.githubUrl && isSafeExternalUrl(project.githubUrl)
            ? project.githubUrl.trim()
            : undefined,
        liveUrl:
          project.liveUrl && isSafeExternalUrl(project.liveUrl)
            ? project.liveUrl.trim()
            : undefined,
        id: uid('proj'),
        roadmapNodeId: '',
      };
      const updatedSkills = { ...prev.learnedSkills };
      if (newProj.status === 'completed') {
        for (const s of newProj.skills) {
          updatedSkills[s] = Math.max(updatedSkills[s] || 0, 80);
        }
      }
      const proactiveMsg: AgentMessage = {
        id: uid('msg'),
        role: 'assistant',
        timestamp: nowTime(),
        proactive: true,
        content: `Logged your custom project **${newProj.title}**! ${
          newProj.addedToResume
            ? 'It is already synced to your Live Resume (Module 6).'
            : 'Want me to add its highlights directly to your Live Resume?'
        }`,
        actions: newProj.addedToResume
          ? [
              {
                id: uid('act'),
                type: 'NAVIGATE_MODULE',
                label: 'View on Live Resume',
                payload: { module: 'identity' },
              },
            ]
          : [
              {
                id: uid('act'),
                type: 'ADD_PROJECT_TO_RESUME',
                label: 'Sync Project to Resume',
                payload: { projectId: newProj.id },
              },
            ],
      };
      return {
        ...prev,
        projects: [newProj, ...prev.projects],
        learnedSkills: updatedSkills,
        activityLog: [
          {
            id: uid('log'),
            text: `Logged new project: ${newProj.title}`,
            timestamp: 'Today',
            module: 'projects',
          },
          ...prev.activityLog.slice(0, 14),
        ],
        agentMessages: [...prev.agentMessages, proactiveMsg],
      };
    });
  };

  const toggleOpportunitySave = (oppId: string) => {
    setState((prev) => ({
      ...prev,
      opportunities: prev.opportunities.map((o) =>
        o.id === oppId ? { ...o, saved: !o.saved } : o
      ),
    }));
  };

  const toggleOpportunityApply = (oppId: string) => {
    setState((prev) => {
      const target = prev.opportunities.find((o) => o.id === oppId);
      const nextVal = target ? !target.applied : true;
      return {
        ...prev,
        opportunities: prev.opportunities.map((o) =>
          o.id === oppId ? { ...o, applied: nextVal } : o
        ),
        activityLog: target
          ? [
              {
                id: uid('log'),
                text: `${nextVal ? 'Registered for' : 'Withdrew from'} ${target.title}`,
                timestamp: 'Today',
                module: 'opportunities',
              },
              ...prev.activityLog.slice(0, 14),
            ]
          : prev.activityLog,
      };
    });
  };

  const toggleJobApply = (jobId: string) => {
    setState((prev) => {
      const target = prev.jobs.find((j) => j.id === jobId);
      const nextVal = target ? !target.applied : true;
      return {
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === jobId ? { ...j, applied: nextVal } : j
        ),
        activityLog: target
          ? [
              {
                id: uid('log'),
                text: `${nextVal ? 'Submitted mock application to' : 'Withdrew from'} ${target.company} (${target.title})`,
                timestamp: 'Today',
                module: 'jobs',
              },
              ...prev.activityLog.slice(0, 14),
            ]
          : prev.activityLog,
      };
    });
  };

  const setActiveMockInterviewJobId = (jobId: string | null) => {
    setState((prev) => ({ ...prev, activeMockInterviewJobId: jobId }));
  };

  const tailorResumeSummary = async () => {
    const result = await tailorSummaryWithGemini(state);
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        tailoredSummary: result.summary,
      },
      activityLog: [
        {
          id: uid('log'),
          text: `Tailored ATS Resume Summary (${result.usedGemini ? 'Gemini AI' : 'Smart OS Engine'})`,
          timestamp: 'Today',
          module: 'identity',
        },
        ...prev.activityLog.slice(0, 14),
      ],
    }));
  };

  const sendAgentMessage = async (prompt: string) => {
    const clean = sanitizeText(prompt).trim();
    if (!clean) return;

    const userMsg: AgentMessage = {
      id: uid('msg'),
      role: 'user',
      content: clean,
      timestamp: nowTime(),
    };

    setState((prev) => ({
      ...prev,
      agentOpen: true,
      agentMessages: [...prev.agentMessages, userMsg],
    }));
    setIsAgentThinking(true);

    try {
      const reply = await askCareerAgent(clean, {
        ...state,
        agentMessages: [...state.agentMessages, userMsg],
      });

      const assistantMsg: AgentMessage = {
        id: uid('msg'),
        role: 'assistant',
        content: reply.text,
        timestamp: nowTime(),
        actions: reply.actions,
      };

      setState((prev) => ({
        ...prev,
        agentMessages: [...prev.agentMessages, assistantMsg],
      }));
    } finally {
      setIsAgentThinking(false);
    }
  };

  const executeAgentAction = async (messageId: string, action: AgentAction) => {
    // Mark action executed on the message
    setState((prev) => ({
      ...prev,
      agentMessages: prev.agentMessages.map((m) =>
        m.id === messageId
          ? {
              ...m,
              actions: m.actions?.map((a) =>
                a.id === action.id ? { ...a, executed: true } : a
              ),
            }
          : m
      ),
    }));

    switch (action.type) {
      case 'NAVIGATE_MODULE': {
        const mod = action.payload.module as ModuleId | undefined;
        if (mod) setActiveModule(mod);
        break;
      }
      case 'SWITCH_TRACK': {
        if (action.payload.trackId) setActiveTrack(action.payload.trackId);
        break;
      }
      case 'LEARN_SKILL': {
        if (action.payload.skillName) {
          markSkillLearned(action.payload.skillName, 85);
        }
        break;
      }
      case 'COMPLETE_MILESTONE': {
        if (action.payload.nodeId) {
          toggleMilestone(action.payload.nodeId);
        }
        break;
      }
      case 'COMPLETE_PROJECT': {
        const pid = action.payload.projectId;
        if (pid) {
          updateProjectStatus(pid, 'completed');
          setState((prev) => ({
            ...prev,
            projects: prev.projects.map((p) =>
              p.id === pid ? { ...p, addedToResume: true } : p
            ),
          }));
        }
        break;
      }
      case 'ADD_PROJECT_TO_RESUME': {
        const pid = action.payload.projectId;
        if (pid) {
          setState((prev) => ({
            ...prev,
            activeModule: 'identity',
            projects: prev.projects.map((p) =>
              p.id === pid ? { ...p, addedToResume: true } : p
            ),
          }));
        }
        break;
      }
      case 'START_MOCK_INTERVIEW': {
        const jobId = action.payload.jobId;
        if (jobId) {
          setState((prev) => ({
            ...prev,
            activeModule: 'jobs',
            activeMockInterviewJobId: jobId,
          }));
        }
        break;
      }
      case 'TAILOR_RESUME': {
        await tailorResumeSummary();
        setActiveModule('identity');
        break;
      }
      case 'BOOKMARK_OPPORTUNITY': {
        if (action.payload.oppId) {
          toggleOpportunitySave(action.payload.oppId);
        }
        break;
      }
    }
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
  };

  return (
    <CareerOSContext.Provider
      value={{
        state,
        isAgentThinking,
        setActiveModule,
        setActiveTrack,
        toggleTheme,
        toggleAgentDrawer,
        setGeminiApiKey,
        updateProfile,
        submitAssessment,
        submitDiscoveryAssessment,
        toggleMilestone,
        markSkillLearned,
        updateProjectStatus,
        toggleProjectOnResume,
        addCustomProject,
        toggleOpportunitySave,
        toggleOpportunityApply,
        toggleJobApply,
        setActiveMockInterviewJobId,
        tailorResumeSummary,
        sendAgentMessage,
        executeAgentAction,
        resetDemoData,
      }}
    >
      {children}
    </CareerOSContext.Provider>
  );
};

/**
 * Hook for accessing CareerOS state and actions inside CareerOSProvider.
 */
export function useCareerOS(): CareerOSContextValue {
  const ctx = useContext(CareerOSContext);
  if (!ctx) {
    throw new Error('useCareerOS must be used within CareerOSProvider');
  }
  return ctx;
}
