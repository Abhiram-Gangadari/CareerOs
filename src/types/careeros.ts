/** Navigation identifier for CareerOS application modules. */
export type ModuleId =
  | 'discover'
  | 'roadmap'
  | 'skills'
  | 'projects'
  | 'opportunities'
  | 'identity'
  | 'jobs';

/** Self-assessed proficiency tier for a skill in the student's inventory. */
export type SkillProficiencyLevel = 'Beginner' | 'Intermediate' | 'Advanced';

/** Single skill entry tracked in the student profile. */
export interface SkillInventoryItem {
  name: string;
  level: SkillProficiencyLevel;
}

/** Multi-dimensional career aptitude vector derived from discovery scenarios. */
export interface InterestScores {
  analytical: number;
  creative: number;
  technicalBuild: number;
  leadershipStrategy: number;
  peopleCommunication: number;
  handsOnSystems: number;
}

/** Student profile, preferences, and discovery baseline stored in CareerOS state. */
export interface StudentProfile {
  name: string;
  year: string;
  major: string;
  degree: string;
  experienceLevel: string;
  university: string;
  gpa: string;
  email: string;
  location: string;
  githubHandle: string;
  linkedinHandle: string;
  headline: string;
  strengths: string[];
  interests: string[];
  preferredDomains: string[];
  currentSkills: SkillInventoryItem[];
  interestScores: InterestScores;
  workStyle: 'Visual & Interactive' | 'Systems & Backend' | 'AI & Data' | 'Product & Full-Stack';
  weeklyHours: number;
  customLinkedInBio?: string;
  tailoredSummary?: string;
}

export type TrackCategory = 'Tech' | 'Non-Tech' | 'Hybrid';

export interface RequiredSkill {
  name: string;
  category:
    | 'Core'
    | 'Framework'
    | 'Tooling'
    | 'CS & Architecture'
    | 'Domain & Strategy'
    | 'Analytics & Ops'
    | 'Communication';
  targetLevel: number; // 1-100
  weight: number;
}

export interface RoleYouTubeQueries {
  dayInLife: string;
  roadmap: string;
  crashCourse: string;
}

export interface RoleVideoGuide {
  id: string;
  intent: 'day-in-life' | 'roadmap' | 'crash-course';
  title: string;
  subtitle: string;
  searchQuery: string;
  url: string;
  channelName?: string;
  thumbnailUrl?: string;
  isLiveResult?: boolean;
}

/** Complete career role track definition across Tech, Hybrid, and Non-Tech domains. */
export interface CareerTrack {
  id: string;
  title: string;
  shortTitle: string;
  category: TrackCategory;
  domain: string;
  relevantDegrees: string[];
  workStyleTraits: string[];
  imageUrl: string;
  imageAlt: string;
  youtubeQueries: RoleYouTubeQueries;
  tagline: string;
  matchScore: number;
  salaryRange: string;
  demandLevel: 'High' | 'Very High' | 'Exploding';
  summary: string;
  whyFit: string[];
  requiredSkills: RequiredSkill[];
}

export interface RoadmapNode {
  id: string;
  trackId: string;
  phase: number;
  phaseTitle: string;
  title: string;
  description: string;
  estimatedWeeks: number;
  status: 'completed' | 'in_progress' | 'upcoming';
  skillsUnlocked: string[];
  deliverable: string;
}

export interface LearningResource {
  id: string;
  skillName: string;
  title: string;
  provider: string;
  duration: string;
  type: 'Course' | 'Docs' | 'Interactive' | 'Project Guide';
  url: string;
  trackIds: string[];
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  trackIds: string[];
  roadmapNodeId: string;
  skills: string[];
  highlights: string[];
  status: 'suggested' | 'in_progress' | 'completed';
  githubUrl?: string;
  liveUrl?: string;
  completedAt?: string;
  addedToResume: boolean;
}

export interface OpportunityItem {
  id: string;
  title: string;
  organizer: string;
  type: 'Hackathon' | 'Open Source' | 'Competition' | 'Fellowship';
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  deadline: string;
  prizeOrBenefit: string;
  trackIds: string[];
  requiredSkills: string[];
  url: string;
  saved: boolean;
  applied: boolean;
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  type: 'Internship' | 'New Grad' | 'Part-Time';
  level: 'Entry' | 'Intermediate' | 'Advanced';
  stipendOrSalary: string;
  trackIds: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  minReadiness: number;
  description: string;
  interviewQuestions: string[];
  applied: boolean;
}

export type AgentActionType =
  | 'COMPLETE_MILESTONE'
  | 'LEARN_SKILL'
  | 'COMPLETE_PROJECT'
  | 'ADD_PROJECT_TO_RESUME'
  | 'SWITCH_TRACK'
  | 'NAVIGATE_MODULE'
  | 'BOOKMARK_OPPORTUNITY'
  | 'START_MOCK_INTERVIEW'
  | 'TAILOR_RESUME';

export interface AgentAction {
  id: string;
  type: AgentActionType;
  label: string;
  description?: string;
  payload: Record<string, string>;
  executed?: boolean;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant' | 'system-event';
  content: string;
  timestamp: string;
  actions?: AgentAction[];
  proactive?: boolean;
}

export interface AssessmentAnswers {
  codingPreference: 'UI & Design' | 'APIs & Data' | 'AI Models' | 'End-to-End Products';
  problemStyle: 'Visual Crafting' | 'Algorithmic Logic' | 'User Empathy' | 'System Scale';
  favoriteSubject: 'Human-Computer Interaction' | 'Machine Learning' | 'Distributed Systems' | 'Software Engineering';
  goalTimeline: 'Summer Internship (3-6 mo)' | 'Full-Time Grad (12 mo)' | 'Startup / Hackathon Builder';
  scenarioAnswers?: Record<string, string>;
  workStyleTraits?: string[];
  completed: boolean;
}

export interface DiscoveryAssessmentSubmission {
  degree: string;
  experienceLevel: string;
  weeklyHours: number;
  preferredDomains: string[];
  currentSkills: SkillInventoryItem[];
  interestScores: InterestScores;
  scenarioAnswers: Record<string, string>;
  workStyleTraits: string[];
}

/** Root persisted state object for the CareerOS workspace. */
export interface CareerOSState {
  profile: StudentProfile;
  activeModule: ModuleId;
  activeTrackId: string;
  tracks: CareerTrack[];
  assessment: AssessmentAnswers;
  learnedSkills: Record<string, number>; // skillName -> proficiency (0..100)
  roadmapNodes: RoadmapNode[];
  resources: LearningResource[];
  projects: ProjectItem[];
  opportunities: OpportunityItem[];
  jobs: JobListing[];
  agentMessages: AgentMessage[];
  activeMockInterviewJobId: string | null;
  theme: 'dark' | 'light';
  agentOpen: boolean;
  geminiApiKey: string;
  activityLog: { id: string; text: string; timestamp: string; module: ModuleId }[];
}
