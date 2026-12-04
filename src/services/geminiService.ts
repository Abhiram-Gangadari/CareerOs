import { GoogleGenAI } from '@google/genai';
import type {
  AgentAction,
  CareerOSState,
  CareerTrack,
  JobListing,
  OpportunityItem,
} from '../types/careeros';
import {
  calculateJobMatch,
  calculateReadinessScore,
  getActiveTrack,
} from '../utils/calculations';
import {
  buildYouTubeSearchUrl,
  getDefaultRoleYouTubeVideos,
} from './youtubeService';

interface AgentReply {
  text: string;
  actions: AgentAction[];
  usedGemini: boolean;
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

const ROLE_ALIASES: Record<string, string[]> = {
  'frontend-eng': ['frontend', 'design engineer', 'react engineer', 'ui engineer'],
  'fullstack-ai': ['full-stack ai', 'fullstack ai', 'ai engineer', 'llm engineer', 'rag'],
  'product-eng': ['backend', 'systems engineer', 'product & backend', 'api engineer'],
  'data-scientist': ['data scientist', 'data science', 'ml scientist'],
  'cybersecurity-analyst': ['cybersecurity', 'security analyst', 'soc analyst', 'infosec'],
  'cloud-devops': ['cloud', 'devops', 'sre', 'kubernetes', 'site reliability'],
  'mobile-dev': ['mobile', 'ios developer', 'android developer', 'react native'],
  'embedded-iot': ['embedded', 'iot', 'firmware', 'microcontroller'],
  'product-manager': ['product manager', 'product management', 'apm', 'pm role'],
  'uiux-designer': ['ui/ux', 'ux designer', 'ui designer', 'brand designer', 'product designer'],
  'business-analyst': ['business analyst', 'bi analyst', 'business & data analyst'],
  'financial-analyst': ['financial analyst', 'finance', 'fp&a', 'valuation', 'investment analyst'],
  'management-consultant': ['management consultant', 'consulting', 'consultant', 'strategy consulting'],
  'digital-marketing': ['digital marketing', 'growth strategist', 'growth marketing', 'marketing'],
  'supply-chain-ops': ['supply chain', 'operations manager', 'logistics', 'procurement'],
  'hr-people-analytics': ['people analytics', 'hr ', 'human resources', 'talent analytics', 'hrbp'],
  'healthcare-mgmt': ['healthcare', 'health management', 'hospital admin', 'clinical ops'],
  'legal-tech-policy': ['tech policy', 'legal', 'ai governance', 'privacy analyst', 'trust and safety'],
};

function findMentionedTracks(prompt: string, tracks: CareerTrack[]): CareerTrack[] {
  const q = prompt.toLowerCase();
  const hits: { track: CareerTrack; pos: number }[] = [];

  for (const track of tracks) {
    const candidates = [
      track.title.toLowerCase(),
      track.shortTitle.toLowerCase(),
      track.id.toLowerCase(),
      ...(ROLE_ALIASES[track.id] || []),
    ];

    let earliest = -1;
    for (const term of candidates) {
      const idx = q.indexOf(term);
      if (idx !== -1 && (earliest === -1 || idx < earliest)) {
        earliest = idx;
      }
    }

    if (earliest !== -1) {
      hits.push({ track, pos: earliest });
    }
  }

  return hits.sort((a, b) => a.pos - b.pos).map((h) => h.track);
}

function extractCustomRoleName(prompt: string): string | null {
  const cleaned = prompt.trim();
  const patterns = [
    /(?:roadmap|skills|skillset|salary|explain|guide|career|do|for|about|become a|become an|into)\s+(?:a |an )?([A-Za-z][A-Za-z0-9\s/&+-]{2,36}?)(?:\s+(?:role|career|job|does|do|for my profile|\?|$))/i,
    /what does (?:a |an )?([A-Za-z][A-Za-z0-9\s/&+-]{2,36}?)\s+do/i,
  ];

  for (const re of patterns) {
    const m = cleaned.match(re);
    if (m && m[1]) {
      const candidate = m[1]
        .replace(/\b(complete|required|and|my|profile|with|links|youtube|does)\b/gi, '')
        .trim();
      if (candidate.length >= 4 && !/^(this|that|it|role|job|skills|roadmap)$/i.test(candidate)) {
        return candidate.replace(/\b\w/g, (c) => c.toUpperCase());
      }
    }
  }
  return null;
}

function getOpportunityMatchInfo(
  opp: OpportunityItem,
  state: CareerOSState
): { score: number; matchedSkills: string[] } {
  const activeTrack = getActiveTrack(state);
  const hay = `${opp.title} ${opp.organizer} ${opp.requiredSkills.join(' ')}`.toLowerCase();
  const matchedSkills = Object.entries(state.learnedSkills)
    .filter(([, level]) => level >= 45)
    .map(([name]) => name)
    .filter((name) => {
      const token = name.toLowerCase().split(/[(&/]/)[0].trim();
      const firstWord = token.split(/\s+/)[0];
      return (
        (token.length >= 2 && hay.includes(token)) ||
        (firstWord.length >= 3 && hay.includes(firstWord))
      );
    });

  const trackBonus = opp.trackIds.includes(activeTrack.id) ? 30 : 0;
  const score = Math.min(99, 35 + trackBonus + matchedSkills.length * 14);
  return { score, matchedSkills };
}

function buildContextSnapshot(state: CareerOSState): string {
  const track = getActiveTrack(state);
  const readiness = calculateReadinessScore(state);
  const trackNodes = state.roadmapNodes.filter((n) => n.trackId === track.id);
  const missingSkills = track.requiredSkills
    .filter((s) => (state.learnedSkills[s.name] || 0) < s.targetLevel)
    .map(
      (s) =>
        `${s.name} (current: ${state.learnedSkills[s.name] || 0}%, target: ${s.targetLevel}%, weight: ${s.weight})`
    );

  const learnedList = Object.entries(state.learnedSkills)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k}: ${v}%`)
    .join(', ');

  const rankedTracks = [...state.tracks]
    .sort((a, b) => b.matchScore - a.matchScore)
    .map(
      (t) =>
        `${t.id} | ${t.title} [${t.category} · ${t.domain}] | ${t.matchScore}% match | ${t.salaryRange}`
    );

  const completedProjects = state.projects.filter((p) => p.status === 'completed');
  const inProgressProjects = state.projects.filter((p) => p.status === 'in_progress');

  const topJobs = state.jobs
    .map((j) => ({ j, m: calculateJobMatch(j, state) }))
    .sort((a, b) => b.m.matchScore - a.m.matchScore)
    .slice(0, 6)
    .map(
      ({ j, m }) =>
        `id=${j.id} | ${j.title} @ ${j.company} (${m.matchScore}% match, ${j.stipendOrSalary}, missing: ${m.missingRequired.join(', ') || 'none'})`
    );

  const topOpps = state.opportunities
    .map((o) => ({ o, info: getOpportunityMatchInfo(o, state) }))
    .sort((a, b) => b.info.score - a.info.score)
    .slice(0, 6)
    .map(
      ({ o, info }) =>
        `id=${o.id} | ${o.title} (${o.type}, deadline ${o.deadline}, matched skills: ${info.matchedSkills.join(', ') || 'track alignment'})`
    );

  const scores = state.profile.interestScores;

  return `
STUDENT PROFILE:
Name: ${state.profile.name} (${state.profile.experienceLevel}, Degree/Stream: ${state.profile.degree} @ ${state.profile.university})
Preferred Domains: ${state.profile.preferredDomains.join(', ')}
Weekly Pace: ${state.profile.weeklyHours} hrs/wk
Strengths: ${state.profile.strengths.join(', ')}
Interests: ${state.profile.interests.join(', ')}
Aptitude Scores (0-100): Analytical=${scores.analytical}, Creative=${scores.creative}, TechnicalBuild=${scores.technicalBuild}, StrategyLead=${scores.leadershipStrategy}, PeopleComms=${scores.peopleCommunication}, SystemsOps=${scores.handsOnSystems}

ACTIVE TARGET ROLE:
${track.title} (${track.id}, ${track.category} · ${track.domain}, ${track.matchScore}% match, ${track.salaryRange}, Demand: ${track.demandLevel})
Career Readiness Score: ${readiness.overall}% (Skills: ${readiness.skillScore}%, Roadmap: ${readiness.roadmapScore}%, Projects: ${readiness.projectScore}%)
Active Milestone: ${readiness.activeMilestoneTitle}

USER CURRENT SKILLS & PROFICIENCY:
${learnedList || 'None logged yet'}

SKILL GAPS FOR ACTIVE TRACK:
${missingSkills.join('\n') || 'All track skills met!'}

ALL 18 CAREER TRACKS (RANKED BY MATCH):
${rankedTracks.join('\n')}

ROADMAP NODES FOR ACTIVE TRACK:
${trackNodes.map((n) => `- [${n.status.toUpperCase()}] id=${n.id} | Phase ${n.phase}: "${n.title}" | unlocks: ${n.skillsUnlocked.join(', ') || 'Career Launch'}`).join('\n')}

PROJECTS:
Completed: ${completedProjects.map((p) => `id=${p.id} "${p.title}" (onResume=${p.addedToResume})`).join('; ') || 'None'}
In Progress: ${inProgressProjects.map((p) => `id=${p.id} "${p.title}"`).join('; ') || 'None'}

TOP MATCHED JOBS:
${topJobs.join('\n')}

RELEVANT HACKATHONS & COMPETITIONS:
${topOpps.join('\n')}
`.trim();
}

function buildSystemInstruction(state: CareerOSState): string {
  const validTrackIds = state.tracks.map((t) => t.id).join(' | ');
  return `You are "CareerOS Agent", an embedded AI Career Operating System advisor supporting EVERY Tech, Hybrid, and Non-Tech career path—as well as any custom role the user asks about (e.g., Quant Researcher, Brand Manager, Investment Banker).

${buildContextSnapshot(state)}

INSTRUCTIONS:
- Be warm, tactical, and deeply personalized to ${state.profile.name}'s degree (${state.profile.degree}), current skills, aptitude scores, and active Target Role.
- Answer open-ended questions about ANY job role (both the 18 CareerOS tracks and any custom role outside the catalog) covering opportunities, required skillsets, step-by-step roadmaps, salaries, comparisons, and YouTube guides.
- When explaining a role, roadmap, or skill plan, structure your markdown cleanly with scannable sections:
  - **Overview & Opportunities**
  - **Required Skillset (Core vs. Nice-to-Have)**
  - **Step-by-Step Roadmap**
  - **Explore on YouTube** (include clickable markdown search links like \`[Watch Day in the Life](https://www.youtube.com/results?search_query=...)\`, never invent random \`watch?v=\` video IDs).
- Always connect advice across CareerOS modules (Discover, Roadmap, Skills, Projects, Opportunities, Live Resume, Internships).
- ALWAYS return valid JSON:
{
  "reply": "Markdown formatted concise response",
  "actions": [
    {
      "type": "LEARN_SKILL | COMPLETE_MILESTONE | COMPLETE_PROJECT | ADD_PROJECT_TO_RESUME | SWITCH_TRACK | NAVIGATE_MODULE | BOOKMARK_OPPORTUNITY | START_MOCK_INTERVIEW | TAILOR_RESUME",
      "label": "Short button label",
      "payload": { ... }
    }
  ]
}
Allowed payloads:
- LEARN_SKILL: {"skillName": "<exact skill name>"}
- COMPLETE_MILESTONE: {"nodeId": "<roadmap node id>"}
- COMPLETE_PROJECT: {"projectId": "<project id>"}
- ADD_PROJECT_TO_RESUME: {"projectId": "<project id>"}
- SWITCH_TRACK: {"trackId": "${validTrackIds}"}
- NAVIGATE_MODULE: {"module": "discover | roadmap | skills | projects | opportunities | identity | jobs"}
- BOOKMARK_OPPORTUNITY: {"oppId": "<opportunity id>"}
- START_MOCK_INTERVIEW: {"jobId": "<job id>"}
- TAILOR_RESUME: {}
Only include 1-3 highly relevant actions. Never invent IDs not present in the context snapshot.`;
}

function buildRoleDeepDiveReply(
  targetTrack: CareerTrack,
  state: CareerOSState,
  emphasizeYouTube = false
): AgentReply {
  const activeTrack = getActiveTrack(state);
  const trackNodes = state.roadmapNodes.filter((n) => n.trackId === targetTrack.id);
  const trackJobs = state.jobs.filter((j) => j.trackIds.includes(targetTrack.id));
  const trackOpps = state.opportunities.filter((o) =>
    o.trackIds.includes(targetTrack.id)
  );

  const coreSkills = targetTrack.requiredSkills.filter((s) => s.weight >= 1.3);
  const niceToHave = targetTrack.requiredSkills.filter((s) => s.weight < 1.3);

  const formatSkillTag = (name: string, target: number) => {
    const cur = state.learnedSkills[name] || 0;
    return cur >= target
      ? `**${name}** (✓ ${cur}%/${target}%)`
      : `**${name}** (${cur}%/${target}%)`;
  };

  const ytGuides = getDefaultRoleYouTubeVideos(targetTrack);
  const ytLines = ytGuides
    .map((v) => `- [${v.title}](${v.url})`)
    .join('\n');

  const roadmapLines = trackNodes
    .map(
      (n) =>
        `- **Phase ${n.phase} (${n.phaseTitle}) — ${n.title}** (~${n.estimatedWeeks}w): ${n.deliverable}`
    )
    .join('\n');

  const oppSummary = [
    trackJobs.length > 0
      ? `${trackJobs.length} curated role listing(s) such as **${trackJobs[0].title}** @ ${trackJobs[0].company} (${trackJobs[0].stipendOrSalary})`
      : null,
    trackOpps.length > 0
      ? `${trackOpps.length} aligned competition/fellowship(s) like **${trackOpps[0].title}**`
      : null,
  ]
    .filter(Boolean)
    .join(' and ');

  const text = `### ${targetTrack.title} (${targetTrack.category} · ${targetTrack.domain})

**Overview & Opportunities**
${targetTrack.summary}
- **Your Fit:** **${targetTrack.matchScore}% match** (Profile: ${state.profile.degree}) · **Demand:** ${targetTrack.demandLevel} · **Comp:** ${targetTrack.salaryRange}
${oppSummary ? `- **CareerOS Openings:** ${oppSummary}` : ''}

**Required Skillset (Core vs. Nice-to-Have)**
- **Core Skills:** ${coreSkills.map((s) => formatSkillTag(s.name, s.targetLevel)).join(', ')}
- **Nice-to-Have / Supporting:** ${niceToHave.map((s) => formatSkillTag(s.name, s.targetLevel)).join(', ') || 'Portfolio case studies & domain communication'}

**Step-by-Step Roadmap (${trackNodes.reduce((s, n) => s + n.estimatedWeeks, 0)} weeks total)**
${roadmapLines}

${emphasizeYouTube ? '**Watch on YouTube (Recommended Role Guides)**' : '**Explore on YouTube**'}
${ytLines}`;

  const actions: AgentAction[] = [];
  if (targetTrack.id !== activeTrack.id) {
    actions.push({
      id: uid('act'),
      type: 'SWITCH_TRACK',
      label: `Switch Target Role to ${targetTrack.shortTitle}`,
      payload: { trackId: targetTrack.id },
    });
  } else {
    const nextNode =
      trackNodes.find((n) => n.status === 'in_progress') ||
      trackNodes.find((n) => n.status === 'upcoming');
    if (nextNode) {
      actions.push({
        id: uid('act'),
        type: 'COMPLETE_MILESTONE',
        label: `Complete "${nextNode.title.slice(0, 24)}..."`,
        payload: { nodeId: nextNode.id },
      });
    }
  }
  actions.push({
    id: uid('act'),
    type: 'NAVIGATE_MODULE',
    label: 'View Skill Gaps (Module 3)',
    payload: { module: 'skills' },
  });
  if (trackJobs[0]) {
    actions.push({
      id: uid('act'),
      type: 'START_MOCK_INTERVIEW',
      label: `Mock Interview: ${trackJobs[0].company}`,
      payload: { jobId: trackJobs[0].id },
    });
  }

  return {
    usedGemini: false,
    text,
    actions: actions.slice(0, 3),
  };
}

function buildCustomRoleReply(roleName: string, state: CareerOSState): AgentReply {
  const userSkills = Object.entries(state.learnedSkills)
    .filter(([, v]) => v >= 50)
    .map(([k]) => k)
    .slice(0, 4);

  const dayUrl = buildYouTubeSearchUrl(`day in the life of a ${roleName} what do they do`);
  const roadmapUrl = buildYouTubeSearchUrl(`${roleName} complete roadmap beginner to job ready`);
  const crashUrl = buildYouTubeSearchUrl(`${roleName} core skills crash course tutorial`);

  const text = `### Custom Career Blueprint: ${roleName}

**Overview & Opportunities**
**${roleName}** is a specialized path outside the 18 built-in CareerOS presets, and your **${state.profile.degree}** background (${state.profile.weeklyHours} hrs/wk pace) gives you a solid starting launchpad${userSkills.length ? ` alongside your existing skills (**${userSkills.join(', ')}**)` : ''}. Target internships, rotational programs, boutique firms, and project portfolios that prove applied domain output.

**Required Skillset (Core vs. Nice-to-Have)**
- **Core Skills:** Domain fundamentals & problem framing, analytical/quantitative decision-making, industry tooling, and structured written/verbal communication.
- **Nice-to-Have:** Cross-functional stakeholder alignment, automation/SQL/AI productivity workflows, and published portfolio case studies.

**Step-by-Step Roadmap**
- **Phase 1 (Foundations, ~3w):** Learn core ${roleName} terminology, daily deliverables, and industry KPIs.
- **Phase 2 (Core Tooling, ~4w):** Practice the primary analytical or technical tools used by entry-level ${roleName} professionals.
- **Phase 3 (Portfolio Proof, ~4w):** Ship 2 public case studies or applied projects demonstrating measurable ${roleName} outcomes.
- **Phase 4 (Recruiting Launch, ~3w):** Tailor your ATS summary in Module 6 and run targeted informational interviews & case prep.

**Explore on YouTube**
- [What Does a ${roleName} Actually Do? (Day in the Life)](${dayUrl})
- [Complete ${roleName} Roadmap (Beginner to Job-Ready)](${roadmapUrl})
- [${roleName} Crash Course & Core Skills](${crashUrl})`;

  return {
    usedGemini: false,
    text,
    actions: [
      {
        id: uid('act'),
        type: 'NAVIGATE_MODULE',
        label: 'Explore Closest Roles (Module 1)',
        payload: { module: 'discover' },
      },
      {
        id: uid('act'),
        type: 'NAVIGATE_MODULE',
        label: 'Log Custom Project (Module 4)',
        payload: { module: 'projects' },
      },
    ],
  };
}

function generateSmartFallbackReply(
  prompt: string,
  state: CareerOSState
): AgentReply {
  const q = prompt.toLowerCase();
  const track = getActiveTrack(state);
  const readiness = calculateReadinessScore(state);
  const mentionedTracks = findMentionedTracks(prompt, state.tracks);
  const rankedTracks = [...state.tracks].sort(
    (a, b) => b.matchScore - a.matchScore
  );

  // 1. Compare intent (2 roles or explicit compare/vs)
  if (q.includes('compare') || q.includes(' vs ') || mentionedTracks.length >= 2) {
    const first = mentionedTracks[0] || rankedTracks[0];
    const second =
      mentionedTracks.find((t) => t.id !== first.id) ||
      rankedTracks.find((t) => t.id !== first.id) ||
      rankedTracks[1];

    const summarizeTrack = (t: CareerTrack) => {
      const met = t.requiredSkills.filter(
        (s) => (state.learnedSkills[s.name] || 0) >= 65
      );
      const gaps = t.requiredSkills.filter(
        (s) => (state.learnedSkills[s.name] || 0) < s.targetLevel
      );
      return {
        metCount: met.length,
        gapNames: gaps.slice(0, 3).map((g) => g.name),
        yt: getDefaultRoleYouTubeVideos(t)[0],
      };
    };

    const a = summarizeTrack(first);
    const b = summarizeTrack(second);
    const recommended = first.matchScore >= second.matchScore ? first : second;

    return {
      usedGemini: false,
      text: `### Role Comparison for ${state.profile.name} (${state.profile.degree})

**1. ${first.title}** (${first.category} · ${first.domain})
- **Profile Match:** **${first.matchScore}%** · **Comp:** ${first.salaryRange} · **Demand:** ${first.demandLevel}
- **Skills Met:** ${a.metCount}/${first.requiredSkills.length} · **Top Gaps:** ${a.gapNames.join(', ') || 'None'}
- [Watch ${first.shortTitle} Overview on YouTube](${a.yt.url})

**2. ${second.title}** (${second.category} · ${second.domain})
- **Profile Match:** **${second.matchScore}%** · **Comp:** ${second.salaryRange} · **Demand:** ${second.demandLevel}
- **Skills Met:** ${b.metCount}/${second.requiredSkills.length} · **Top Gaps:** ${b.gapNames.join(', ') || 'None'}
- [Watch ${second.shortTitle} Overview on YouTube](${b.yt.url})

**Recommendation:** **${recommended.title}** currently edges ahead for your profile at **${recommended.matchScore}% fit**. You can switch tracks in one click below to test its full Roadmap and Skill Gaps.`,
      actions: [
        {
          id: uid('act'),
          type: 'SWITCH_TRACK',
          label: `Switch to ${first.shortTitle}`,
          payload: { trackId: first.id },
        },
        {
          id: uid('act'),
          type: 'SWITCH_TRACK',
          label: `Switch to ${second.shortTitle}`,
          payload: { trackId: second.id },
        },
        {
          id: uid('act'),
          type: 'NAVIGATE_MODULE',
          label: 'Compare All Roles (Module 1)',
          payload: { module: 'discover' },
        },
      ],
    };
  }

  // 2. Hackathons / Competitions / Opportunities intent
  if (
    q.includes('hackathon') ||
    q.includes('competition') ||
    q.includes('case comp') ||
    q.includes('fellowship') ||
    q.includes('opportunit') ||
    q.includes('event')
  ) {
    const scoredOpps = state.opportunities
      .map((opp) => ({ opp, ...getOpportunityMatchInfo(opp, state) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    const oppLines = scoredOpps
      .map(
        ({ opp, score, matchedSkills }) =>
          `- **${opp.title}** (${opp.type} · ${opp.organizer} · **${score}% match**, deadline \`${opp.deadline}\`)\n  - Prize/Benefit: ${opp.prizeOrBenefit}\n  - ${matchedSkills.length > 0 ? `Matches your skills: **${matchedSkills.join(', ')}**` : `Skills to highlight: ${opp.requiredSkills.join(', ')}`}`
      )
      .join('\n');

    const topOpp = scoredOpps[0]?.opp;
    return {
      usedGemini: false,
      text: `### Skill-Matched Hackathons & Competitions for ${track.title}

Based on your current skills and **${track.shortTitle}** focus, these events give you the strongest shot right now:

${oppLines}

Head to **Module 05 (Opportunities)** to view live Devpost hackathons and non-tech case competitions ranked by your exact skill overlap.`,
      actions: [
        {
          id: uid('act'),
          type: 'NAVIGATE_MODULE',
          label: 'Open Opportunities (Module 5)',
          payload: { module: 'opportunities' },
        },
        ...(topOpp
          ? [
              {
                id: uid('act'),
                type: 'BOOKMARK_OPPORTUNITY' as const,
                label: `Bookmark "${topOpp.title.slice(0, 24)}..."`,
                payload: { oppId: topOpp.id },
              },
            ]
          : []),
      ],
    };
  }

  // 3. Explicit role / roadmap / skills / YouTube / salary / "what does X do"
  const wantsRoleGuide =
    mentionedTracks.length > 0 ||
    q.includes('youtube') ||
    q.includes('watch') ||
    q.includes('video') ||
    q.includes('what does') ||
    q.includes('explain') ||
    q.includes('salary') ||
    q.includes('compensation') ||
    q.includes('roadmap') ||
    q.includes('skill');

  if (wantsRoleGuide) {
    if (mentionedTracks.length > 0) {
      return buildRoleDeepDiveReply(
        mentionedTracks[0],
        state,
        q.includes('youtube') || q.includes('what does') || q.includes('explain')
      );
    }

    const customRole = extractCustomRoleName(prompt);
    if (
      customRole &&
      (q.includes('roadmap') ||
        q.includes('skill') ||
        q.includes('what does') ||
        q.includes('explain') ||
        q.includes('become') ||
        q.includes('career'))
    ) {
      return buildCustomRoleReply(customRole, state);
    }
  }

  // 4. Resume / LinkedIn / Tailor
  if (
    q.includes('resume') ||
    q.includes('linkedin') ||
    q.includes('bio') ||
    q.includes('tailor')
  ) {
    const inProgressProject = state.projects.find((p) => p.status === 'in_progress');
    const completedUnadded = state.projects.find(
      (p) => p.status === 'completed' && !p.addedToResume
    );
    const actions: AgentAction[] = [
      {
        id: uid('act'),
        type: 'TAILOR_RESUME',
        label: `Tailor Summary for ${track.shortTitle}`,
        payload: {},
      },
      {
        id: uid('act'),
        type: 'NAVIGATE_MODULE',
        label: 'Open Live Resume (Module 6)',
        payload: { module: 'identity' },
      },
    ];
    if (completedUnadded) {
      actions.unshift({
        id: uid('act'),
        type: 'ADD_PROJECT_TO_RESUME',
        label: `Sync "${completedUnadded.title.split('—')[0].trim()}" to Resume`,
        payload: { projectId: completedUnadded.id },
      });
    } else if (inProgressProject) {
      actions.unshift({
        id: uid('act'),
        type: 'COMPLETE_PROJECT',
        label: `Finish "${inProgressProject.title.split('—')[0].trim()}" & Sync`,
        payload: { projectId: inProgressProject.id },
      });
    }
    return {
      usedGemini: false,
      text: `Your **Live Resume** is synced to **${track.title}** (${readiness.overall}% Readiness).\n\nI can tailor your ATS summary around **${track.requiredSkills.slice(0, 3).map((s) => s.name).join(', ')}** and ensure your completed projects are highlighted.`,
      actions,
    };
  }

  // 5. Project intent
  if (q.includes('project') || q.includes('portfolio') || q.includes('build')) {
    const trackProj =
      state.projects.find(
        (p) => p.trackIds.includes(track.id) && p.status !== 'completed'
      ) || state.projects.find((p) => p.status === 'in_progress');
    const actions: AgentAction[] = [];
    if (trackProj) {
      actions.push({
        id: uid('act'),
        type: 'COMPLETE_PROJECT',
        label: `Mark "${trackProj.title.split('—')[0].trim()}" Complete`,
        payload: { projectId: trackProj.id },
      });
    }
    actions.push({
      id: uid('act'),
      type: 'NAVIGATE_MODULE',
      label: 'Open Project Hub (Module 4)',
      payload: { module: 'projects' },
    });
    return {
      usedGemini: false,
      text: trackProj
        ? `Your highest-leverage project for **${track.title}** right now is **${trackProj.title}**. Completing it raises your Project Score and syncs ATS highlights directly to Module 6.`
        : `You have **${state.projects.filter((p) => p.status === 'completed').length} completed projects**. Head to Module 4 to pick your next ${track.shortTitle} build!`,
      actions,
    };
  }

  // 6. Jobs / Internships / Mock Interviews
  if (q.includes('job') || q.includes('intern') || q.includes('interview') || q.includes('prep')) {
    const trackJobs = state.jobs.filter((j) => j.trackIds.includes(track.id));
    const pool = trackJobs.length > 0 ? trackJobs : state.jobs;
    const bestJob = [...pool].sort(
      (a, b) => calculateJobMatch(b, state).matchScore - calculateJobMatch(a, state).matchScore
    )[0];
    const bestMatch = calculateJobMatch(bestJob, state);
    return {
      usedGemini: false,
      text: `Your top **${track.shortTitle}** match right now is **${bestJob.title}** at **${bestJob.company}** (**${bestMatch.matchScore}% match**, ${bestJob.stipendOrSalary}). ${
        bestMatch.missingRequired.length > 0
          ? `Missing required skill(s): **${bestMatch.missingRequired.join(', ')}**.`
          : 'You meet all required skills!'
      }\n\nWant to practice a tailored Mock Interview for this role?`,
      actions: [
        {
          id: uid('act'),
          type: 'START_MOCK_INTERVIEW',
          label: `Start Mock Interview: ${bestJob.company}`,
          payload: { jobId: bestJob.id },
        },
        {
          id: uid('act'),
          type: 'NAVIGATE_MODULE',
          label: 'Explore All Openings (Module 7)',
          payload: { module: 'jobs' },
        },
      ],
    };
  }

  // 7. Skill gaps or Roadmap for active track
  if (wantsRoleGuide) {
    return buildRoleDeepDiveReply(track, state, false);
  }

  // 8. Switch track
  if (q.includes('switch') || q.includes('track') || q.includes('pivot')) {
    const altTrack =
      rankedTracks.find((t) => t.id !== track.id) || state.tracks[1];
    return {
      usedGemini: false,
      text: `You're currently targeting **${track.title}** (${readiness.overall}% Readiness). Your next-best match is **${altTrack.title}** (**${altTrack.matchScore}% fit** · ${altTrack.category}). Switching dynamically updates your Roadmap, Skill Gaps, Projects, Opportunities, and Live Job Matches.`,
      actions: [
        {
          id: uid('act'),
          type: 'SWITCH_TRACK',
          label: `Switch to ${altTrack.shortTitle}`,
          payload: { trackId: altTrack.id },
        },
        {
          id: uid('act'),
          type: 'NAVIGATE_MODULE',
          label: 'Retake Discovery Test (Module 1)',
          payload: { module: 'discover' },
        },
      ],
    };
  }

  // 9. Default comprehensive OS pulse check-in
  const trackNodes = state.roadmapNodes.filter((n) => n.trackId === track.id);
  const nextMilestone =
    trackNodes.find((n) => n.status === 'in_progress') ||
    trackNodes.find((n) => n.status === 'upcoming');
  const missingSkills = track.requiredSkills.filter(
    (s) => (state.learnedSkills[s.name] || 0) < s.targetLevel
  );
  const actions: AgentAction[] = [];

  if (missingSkills[0]) {
    actions.push({
      id: uid('act'),
      type: 'LEARN_SKILL',
      label: `Upskill: ${missingSkills[0].name}`,
      payload: { skillName: missingSkills[0].name },
    });
  }
  if (nextMilestone) {
    actions.push({
      id: uid('act'),
      type: 'COMPLETE_MILESTONE',
      label: `Check off "${nextMilestone.title.slice(0, 24)}..."`,
      payload: { nodeId: nextMilestone.id },
    });
  }
  actions.push({
    id: uid('act'),
    type: 'NAVIGATE_MODULE',
    label: 'Explore Live Openings (Module 7)',
    payload: { module: 'jobs' },
  });

  return {
    usedGemini: false,
    text: `Here is your live **CareerOS Pulse** for **${track.title}** (${track.category}):\n- **Readiness Score:** ${readiness.overall}% (Skills ${readiness.skillScore}% · Roadmap ${readiness.roadmapScore}% · Projects ${readiness.projectScore}%)\n- **Active Milestone:** ${readiness.activeMilestoneTitle}\n- **Top Skill Gap:** ${missingSkills[0]?.name || 'None — ready to apply!'}\n\nAsk me for a roadmap, skill breakdown, salary outlook, comparison, or YouTube links for **any** Tech or Non-Tech role.`,
    actions: actions.slice(0, 3),
  };
}

function getEffectiveGeminiKey(state: CareerOSState): string {
  const envKey = (import.meta.env as Record<string, string | undefined>)
    .VITE_GEMINI_API_KEY;
  return state.geminiApiKey.trim() || envKey?.trim() || '';
}

/**
 * Query the AI Career Agent using Gemini API when configured, or the deterministic
 * local CareerOS engine in demo/offline mode.
 */
export async function askCareerAgent(
  prompt: string,
  state: CareerOSState
): Promise<AgentReply> {
  const apiKey = getEffectiveGeminiKey(state);
  if (!apiKey) {
    return generateSmartFallbackReply(prompt, state);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: buildSystemInstruction(state),
        responseMimeType: 'application/json',
      },
    });

    const raw = response.text || '';
    const parsed = JSON.parse(raw) as {
      reply?: string;
      actions?: Array<{
        type: AgentAction['type'];
        label: string;
        payload?: Record<string, string>;
      }>;
    };

    const actions: AgentAction[] = (parsed.actions || []).map((a) => ({
      id: uid('act'),
      type: a.type,
      label: a.label,
      payload: a.payload || {},
    }));

    return {
      usedGemini: true,
      text: parsed.reply || 'Updated your CareerOS recommendations.',
      actions,
    };
  } catch (err) {
    const fallback = generateSmartFallbackReply(prompt, state);
    const reason = err instanceof Error ? err.message : 'API error';
    return {
      ...fallback,
      text: `${fallback.text}\n\n_(Demo AI fallback used — Gemini API returned: ${reason.slice(0, 80)})_`,
    };
  }
}

/**
 * Score and provide constructive feedback on a student's mock interview response
 * for a given job listing.
 */
export async function evaluateMockInterviewAnswer(
  job: JobListing,
  question: string,
  answer: string,
  state: CareerOSState
): Promise<{ feedback: string; score: number; nextTip: string; usedGemini: boolean }> {
  const apiKey = getEffectiveGeminiKey(state);
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Role: ${job.title} at ${job.company}
Question: ${question}
Candidate (${state.profile.name}, ${state.profile.degree}, ${state.profile.experienceLevel}) Answer: ${answer}

Return JSON: { "score": <number 1-100>, "feedback": "<2-3 crisp sentences evaluating technical/domain accuracy and structure>", "nextTip": "<1 concrete improvement tip>" }`,
        config: {
          responseMimeType: 'application/json',
        },
      });
      const parsed = JSON.parse(response.text || '{}') as {
        score?: number;
        feedback?: string;
        nextTip?: string;
      };
      if (parsed.feedback && typeof parsed.score === 'number') {
        return {
          score: parsed.score,
          feedback: parsed.feedback,
          nextTip: parsed.nextTip || 'Tie your explanation to a concrete project or case metric.',
          usedGemini: true,
        };
      }
    } catch {
      // fall through to local evaluator
    }
  }

  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const keywords = [
    ...job.requiredSkills,
    'metric',
    'tradeoff',
    'impact',
    'framework',
    'stakeholder',
    'analysis',
    'architecture',
    'process',
  ];
  const hits = keywords.filter((k) =>
    answer.toLowerCase().includes(k.toLowerCase().split(' ')[0])
  ).length;

  const score = Math.min(96, Math.max(48, 48 + Math.min(28, words * 0.6) + hits * 6));
  const roundedScore = Math.round(score);

  const feedback =
    words < 20
      ? `Good start, though your answer (${words} words) is brief for a ${job.level}-level ${job.company} screen. Walk through concrete frameworks, trade-offs, and measurable results.`
      : `Solid explanation covering ${hits > 0 ? 'relevant role concepts' : 'the core workflow'}. Adding a specific metric or project example from your portfolio will make your answer stand out.`;

  const nextTip =
    hits < 2
      ? `Explicitly mention ${job.requiredSkills.slice(0, 2).join(' and ')} trade-offs and measurable impact.`
      : `Use the STAR + Tradeoff format: Context → Approach → Why not alternatives → Measurable Result.`;

  return {
    score: roundedScore,
    feedback,
    nextTip,
    usedGemini: false,
  };
}

/**
 * Generate a tailored executive resume/LinkedIn summary from the student's active track,
 * completed projects, and mastered skills.
 */
export async function tailorSummaryWithGemini(
  state: CareerOSState
): Promise<{ summary: string; usedGemini: boolean }> {
  const track = getActiveTrack(state);
  const completedProjects = state.projects.filter((p) => p.status === 'completed');
  const topSkills = Object.entries(state.learnedSkills)
    .filter(([, v]) => v >= 60)
    .map(([k]) => k);

  const apiKey = getEffectiveGeminiKey(state);
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const res = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Write a crisp 3-line ATS-optimized resume summary for ${state.profile.name}, ${state.profile.experienceLevel} ${state.profile.degree} at ${state.profile.university}, targeting ${track.title}. Skills: ${topSkills.join(', ')}. Projects: ${completedProjects.map((p) => p.title).join(', ')}. Return plain text only.`,
      });
      if (res.text?.trim()) {
        return { summary: res.text.trim(), usedGemini: true };
      }
    } catch {
      // fall through
    }
  }

  return {
    usedGemini: false,
    summary: `${state.profile.experienceLevel} ${state.profile.degree} student at ${state.profile.university} (${state.profile.gpa}) targeting ${track.title} roles. Equipped with ${topSkills.slice(0, 5).join(', ') || track.domain} and ${completedProjects.length} completed portfolio project(s), focused on structured execution and measurable impact.`,
  };
}
