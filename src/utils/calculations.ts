import type {
  AssessmentAnswers,
  CareerOSState,
  CareerTrack,
  JobListing,
} from '../types/careeros';

export function getActiveTrack(state: CareerOSState): CareerTrack {
  return (
    state.tracks.find((t) => t.id === state.activeTrackId) || state.tracks[0]
  );
}

/**
 * Computes overall Career Readiness Score (0-100%) from:
 * - Track skill coverage & proficiency (45%)
 * - Active track roadmap milestones completed (30%)
 * - Portfolio projects completed & resume-synced (25%)
 */
export function calculateReadinessScore(state: CareerOSState): {
  overall: number;
  skillScore: number;
  roadmapScore: number;
  projectScore: number;
  activeMilestoneTitle: string;
} {
  const track = getActiveTrack(state);

  // 1. Skills score (weighted against required skills for active track)
  let totalWeight = 0;
  let earnedWeight = 0;
  for (const req of track.requiredSkills) {
    totalWeight += req.weight;
    const current = state.learnedSkills[req.name] || 0;
    const ratio = Math.min(1, current / req.targetLevel);
    earnedWeight += ratio * req.weight;
  }
  const skillScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

  // 2. Roadmap score
  const trackNodes = state.roadmapNodes.filter((n) => n.trackId === track.id);
  const completedNodes = trackNodes.filter((n) => n.status === 'completed').length;
  const inProgressNodes = trackNodes.filter((n) => n.status === 'in_progress').length;
  const roadmapScore =
    trackNodes.length > 0
      ? Math.round(((completedNodes + inProgressNodes * 0.35) / trackNodes.length) * 100)
      : 0;

  const activeNode =
    trackNodes.find((n) => n.status === 'in_progress') ||
    trackNodes.find((n) => n.status === 'upcoming') ||
    trackNodes[trackNodes.length - 1];

  // 3. Project score (target: 2+ completed projects relevant to track or overall)
  const relevantCompleted = state.projects.filter(
    (p) => p.status === 'completed' && (p.trackIds.includes(track.id) || p.addedToResume)
  ).length;
  const relevantInProgress = state.projects.filter(
    (p) => p.status === 'in_progress' && p.trackIds.includes(track.id)
  ).length;
  const projectScore = Math.min(100, Math.round(relevantCompleted * 42 + relevantInProgress * 16));

  const overall = Math.min(
    100,
    Math.round(skillScore * 0.45 + roadmapScore * 0.3 + projectScore * 0.25)
  );

  return {
    overall,
    skillScore,
    roadmapScore,
    projectScore,
    activeMilestoneTitle: activeNode ? activeNode.title : 'All Milestones Complete!',
  };
}

/**
 * Calculates live Match Score (0-100%) for a specific job listing
 * based on student's current learned skills, projects, and overall readiness.
 */
export function calculateJobMatch(
  job: JobListing,
  state: CareerOSState
): {
  matchScore: number;
  matchedRequired: string[];
  missingRequired: string[];
  matchedPreferred: string[];
  unlocked: boolean;
} {
  const matchedRequired: string[] = [];
  const missingRequired: string[] = [];

  for (const skill of job.requiredSkills) {
    const level = state.learnedSkills[skill] || 0;
    if (level >= 65) {
      matchedRequired.push(skill);
    } else {
      missingRequired.push(skill);
    }
  }

  const matchedPreferred = job.preferredSkills.filter(
    (skill) => (state.learnedSkills[skill] || 0) >= 60
  );

  const reqRatio =
    job.requiredSkills.length > 0
      ? matchedRequired.length / job.requiredSkills.length
      : 1;
  const prefRatio =
    job.preferredSkills.length > 0
      ? matchedPreferred.length / job.preferredSkills.length
      : 0;

  const trackBonus = job.trackIds.includes(state.activeTrackId) ? 8 : 0;
  const completedProjectsCount = state.projects.filter((p) => p.status === 'completed').length;
  const projectBonus = Math.min(12, completedProjectsCount * 5);

  const raw = Math.round(reqRatio * 68 + prefRatio * 12 + trackBonus + projectBonus);
  const matchScore = Math.max(18, Math.min(99, raw));
  const readiness = calculateReadinessScore(state).overall;

  return {
    matchScore,
    matchedRequired,
    missingRequired,
    matchedPreferred,
    unlocked: readiness >= job.minReadiness || missingRequired.length <= 1,
  };
}

/**
 * Re-scores the 3 career tracks based on assessment answers and current skills.
 */
export function scoreTracksFromAssessment(
  answers: AssessmentAnswers,
  tracks: CareerTrack[],
  learnedSkills: Record<string, number>
): CareerTrack[] {
  return tracks
    .map((track) => {
      let score = 62;

      if (track.id === 'frontend-eng') {
        if (answers.codingPreference === 'UI & Design') score += 18;
        if (answers.codingPreference === 'End-to-End Products') score += 10;
        if (answers.problemStyle === 'Visual Crafting') score += 10;
        if (answers.problemStyle === 'User Empathy') score += 8;
        if (answers.favoriteSubject === 'Human-Computer Interaction') score += 8;
      } else if (track.id === 'fullstack-ai') {
        if (answers.codingPreference === 'AI Models') score += 16;
        if (answers.codingPreference === 'End-to-End Products') score += 16;
        if (answers.problemStyle === 'User Empathy') score += 6;
        if (answers.favoriteSubject === 'Machine Learning') score += 10;
        if (answers.goalTimeline === 'Startup / Hackathon Builder') score += 8;
      } else if (track.id === 'product-eng') {
        if (answers.codingPreference === 'APIs & Data') score += 18;
        if (answers.problemStyle === 'Algorithmic Logic' || answers.problemStyle === 'System Scale')
          score += 12;
        if (answers.favoriteSubject === 'Distributed Systems' || answers.favoriteSubject === 'Software Engineering')
          score += 10;
      }

      // Add skill affinity bonus
      const skillMatches = track.requiredSkills.filter(
        (s) => (learnedSkills[s.name] || 0) >= 65
      ).length;
      score += Math.min(8, skillMatches * 2);

      return {
        ...track,
        matchScore: Math.min(98, Math.max(55, score)),
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

/**
 * Generates an ATS-ready LinkedIn bio synced with Module 2, 3, and 4.
 */
export function generateLinkedInBio(state: CareerOSState): string {
  if (state.profile.customLinkedInBio) return state.profile.customLinkedInBio;
  const track = getActiveTrack(state);
  const topSkills = Object.entries(state.learnedSkills)
    .filter(([, level]) => level >= 65)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name]) => name);

  const completedProjects = state.projects.filter(
    (p) => p.status === 'completed' && p.addedToResume
  );

  return `${state.profile.year} ${state.profile.major} student at ${state.profile.university} targeting ${track.title} roles (${state.assessment.goalTimeline}).

I build user-centric, production-grade software with ${topSkills.slice(0, 4).join(', ') || 'modern web technologies'}. Recently shipped ${completedProjects.length > 0 ? completedProjects.map((p) => p.title.split('—')[0].trim()).join(' and ') : 'interactive campus software projects'}, focusing on clean architecture, accessibility, and measurable performance.

Core Stack: ${topSkills.join(' • ') || 'TypeScript • React • Git'}
Open to Summer 2027 internships, hackathon collaborations, and open-source engineering.`;
}
