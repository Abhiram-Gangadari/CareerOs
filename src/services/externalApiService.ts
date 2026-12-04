import { INITIAL_JOBS, INITIAL_OPPORTUNITIES } from '../data/initialData';
import type { CareerTrack } from '../types/careeros';

export type DataSourceMode = 'Live API' | 'Cached' | 'Demo Fallback';

export interface ApiResult<T> {
  data: T;
  source: DataSourceMode;
  providerLabel: string;
  fetchedAt: string;
}

export interface EscoOccupationData {
  preferredTitle: string;
  escoCode: string;
  description: string;
  essentialSkills: string[];
  uri: string;
}

export interface LiveJobItem {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  category: string;
  salaryOrStipend: string;
  url: string;
  tags: string[];
  description: string;
  publishedAt: string;
  sourceName: 'Remotive' | 'Arbeitnow' | 'CareerOS Seed';
  matchScore: number;
  matchedSkills: string[];
  trackRelevant: boolean;
}

export interface LiveOpportunityItem {
  id: string;
  title: string;
  organizer: string;
  type: 'Hackathon' | 'Open Source' | 'Competition' | 'Fellowship';
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  deadline: string;
  prizeOrBenefit: string;
  tags: string[];
  trackIds: string[];
  url: string;
  sourceName: 'Brabble.ai' | 'Devpost' | 'CareerOS Catalog';
  matchScore: number;
  matchedUserSkills: string[];
  roleAligned: boolean;
}

const CACHE_TTL_MS = 45 * 60 * 1000; // 45 minutes

interface CacheEntry<T> {
  timestamp: number;
  providerLabel: string;
  data: T;
}

function readCache<T>(key: string): CacheEntry<T> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed.timestamp || !parsed.data) return null;
    if (Date.now() - parsed.timestamp > CACHE_TTL_MS) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, providerLabel: string, data: T): void {
  try {
    const entry: CacheEntry<T> = {
      timestamp: Date.now(),
      providerLabel,
      data,
    };
    localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore localStorage quota issues
  }
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

const TRACK_KEYWORDS: Record<string, string[]> = {
  'frontend-eng': ['frontend', 'react', 'typescript', 'javascript', 'ui', 'css', 'tailwind', 'next.js', 'web'],
  'fullstack-ai': ['ai', 'llm', 'full-stack', 'fullstack', 'python', 'fastapi', 'react', 'typescript', 'rag', 'machine learning'],
  'product-eng': ['backend', 'api', 'distributed', 'postgres', 'postgresql', 'python', 'node', 'system', 'golang', 'java'],
  'data-scientist': ['data scientist', 'data science', 'machine learning', 'python', 'pandas', 'sql', 'statistics', 'analytics', 'pytorch'],
  'cybersecurity-analyst': ['security', 'cybersecurity', 'soc', 'iam', 'owasp', 'network', 'infosec', 'siem', 'vulnerability'],
  'cloud-devops': ['devops', 'cloud', 'kubernetes', 'docker', 'terraform', 'aws', 'gcp', 'sre', 'ci/cd', 'linux'],
  'mobile-dev': ['mobile', 'ios', 'android', 'react native', 'swift', 'kotlin', 'flutter', 'expo'],
  'embedded-iot': ['embedded', 'firmware', 'iot', 'c++', 'rust', 'rtos', 'hardware', 'microcontroller'],
  'product-manager': ['product manager', 'product management', 'roadmap', 'prd', 'apm', 'user research', 'growth'],
  'uiux-designer': ['ui/ux', 'ux', 'ui', 'designer', 'figma', 'design', 'brand', 'prototype', 'usability'],
  'business-analyst': ['business analyst', 'analytics', 'sql', 'tableau', 'power bi', 'bi', 'excel', 'reporting'],
  'financial-analyst': ['financial', 'finance', 'accounting', 'fp&a', 'valuation', 'dcf', 'excel', 'modeling', 'investment'],
  'management-consultant': ['consultant', 'consulting', 'strategy', 'advisory', 'case', 'transformation', 'operations'],
  'digital-marketing': ['marketing', 'growth', 'seo', 'content', 'paid', 'crm', 'brand', 'copywriting', 'analytics'],
  'supply-chain-ops': ['supply chain', 'logistics', 'operations', 'procurement', 'inventory', 'erp', 'sap', 'lean'],
  'hr-people-analytics': ['hr', 'people', 'talent', 'recruiting', 'human resources', 'hris', 'compensation', 'workforce'],
  'healthcare-mgmt': ['healthcare', 'health', 'clinical', 'hospital', 'patient', 'hipaa', 'ehr', 'medical'],
  'legal-tech-policy': ['policy', 'legal', 'privacy', 'gdpr', 'governance', 'compliance', 'trust', 'safety', 'regulatory'],
};

// ===========================================================================
// 1. ESCO REST API — Standardized Occupation Summaries & Essential Skills
// ===========================================================================

const ESCO_SEARCH_TEXT: Record<string, string> = {
  'frontend-eng': 'web developer',
  'fullstack-ai': 'software developer',
  'product-eng': 'software analyst',
  'data-scientist': 'data scientist',
  'cybersecurity-analyst': 'ICT security specialist',
  'cloud-devops': 'cloud engineer',
  'mobile-dev': 'mobile application developer',
  'embedded-iot': 'embedded systems designer',
  'product-manager': 'ICT product manager',
  'uiux-designer': 'user interface designer',
  'business-analyst': 'business analyst',
  'financial-analyst': 'financial analyst',
  'management-consultant': 'management consultant',
  'digital-marketing': 'digital marketing specialist',
  'supply-chain-ops': 'supply chain manager',
  'hr-people-analytics': 'human resources specialist',
  'healthcare-mgmt': 'health services manager',
  'legal-tech-policy': 'policy officer',
};

interface EscoSearchResultItem {
  uri?: string;
  title?: string;
  code?: string;
  description?: {
    en?: { literal?: string };
  };
  _links?: {
    hasEssentialSkill?: Array<{ title?: string }>;
  };
}

interface EscoSearchResponse {
  _embedded?: {
    results?: EscoSearchResultItem[];
  };
}

interface EscoDetailResponse {
  uri?: string;
  title?: string;
  code?: string;
  description?: {
    en?: { literal?: string };
  };
  _links?: {
    hasEssentialSkill?: Array<{ title?: string }>;
  };
}

function escoBaseUrl(): string {
  return import.meta.env.DEV ? '/api/esco' : 'https://ec.europa.eu/esco/api';
}

/**
 * Fetch standardized occupation classification and essential skills from the
 * European Commission ESCO REST API, with 45-minute localStorage caching and fallback.
 */
export async function fetchEscoOccupation(
  track: CareerTrack,
  forceRefresh = false
): Promise<ApiResult<EscoOccupationData>> {
  const cacheKey = `careeros_esco_v1_${track.id}`;
  if (!forceRefresh) {
    const cached = readCache<EscoOccupationData>(cacheKey);
    if (cached) {
      return {
        data: cached.data,
        source: 'Cached',
        providerLabel: cached.providerLabel,
        fetchedAt: formatTime(cached.timestamp),
      };
    }
  }

  const fallbackData: EscoOccupationData = {
    preferredTitle: track.title,
    escoCode: `OS-${track.category.toUpperCase()}`,
    description: track.summary,
    essentialSkills: track.requiredSkills.slice(0, 6).map((s) => s.name),
    uri: '',
  };

  try {
    const base = escoBaseUrl();
    const query = ESCO_SEARCH_TEXT[track.id] || track.title;
    const searchUrl = `${base}/search?text=${encodeURIComponent(query)}&type=occupation&language=en&limit=1&full=true`;
    const searchRes = await fetch(searchUrl, {
      signal: AbortSignal.timeout(12000),
    });
    if (!searchRes.ok) throw new Error(`ESCO search ${searchRes.status}`);

    const searchJson = (await searchRes.json()) as EscoSearchResponse;
    const first = searchJson._embedded?.results?.[0];
    if (!first?.uri) throw new Error('No ESCO occupation match');

    let detail: EscoDetailResponse = first;
    if (!first.description?.en?.literal && !first._links?.hasEssentialSkill?.length) {
      const detailUrl = `${base}/resource/occupation?uri=${encodeURIComponent(first.uri)}&language=en`;
      const detailRes = await fetch(detailUrl, {
        signal: AbortSignal.timeout(12000),
      });
      if (detailRes.ok) {
        detail = (await detailRes.json()) as EscoDetailResponse;
      }
    }

    const escoData: EscoOccupationData = {
      preferredTitle: detail.title || first.title || track.title,
      escoCode: detail.code || 'ESCO',
      description:
        detail.description?.en?.literal?.trim() || track.summary,
      essentialSkills: (detail._links?.hasEssentialSkill || [])
        .map((s) => s.title || '')
        .filter(Boolean)
        .slice(0, 8),
      uri: detail.uri || first.uri,
    };

    if (escoData.essentialSkills.length === 0) {
      escoData.essentialSkills = fallbackData.essentialSkills;
    }

    writeCache(cacheKey, 'ESCO REST API', escoData);
    return {
      data: escoData,
      source: 'Live API',
      providerLabel: 'ESCO REST API',
      fetchedAt: formatTime(Date.now()),
    };
  } catch {
    return {
      data: fallbackData,
      source: 'Demo Fallback',
      providerLabel: 'CareerOS Role Catalog',
      fetchedAt: formatTime(Date.now()),
    };
  }
}

// ===========================================================================
// 2. Live Job Openings — Remotive API + Arbeitnow API
// ===========================================================================

interface RawExternalJob {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  category: string;
  salaryOrStipend: string;
  url: string;
  tags: string[];
  description: string;
  publishedAt: string;
  sourceName: 'Remotive' | 'Arbeitnow' | 'CareerOS Seed';
}

interface RemotiveApiResponse {
  jobs?: Array<{
    id: number;
    url: string;
    title: string;
    company_name: string;
    category: string;
    tags?: string[];
    job_type?: string;
    publication_date?: string;
    candidate_required_location?: string;
    salary?: string;
    description?: string;
  }>;
}

interface ArbeitnowApiResponse {
  data?: Array<{
    slug: string;
    company_name: string;
    title: string;
    description?: string;
    remote?: boolean;
    url: string;
    tags?: string[];
    job_types?: string[];
    location?: string;
    created_at?: number;
  }>;
}

function buildSeedRawJobs(): RawExternalJob[] {
  return INITIAL_JOBS.map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    location: j.location,
    type: j.type,
    category: j.trackIds.join(', '),
    salaryOrStipend: j.stipendOrSalary,
    url: 'https://remotive.com/',
    tags: [...j.requiredSkills, ...j.preferredSkills],
    description: j.description,
    publishedAt: 'Recent',
    sourceName: 'CareerOS Seed',
  }));
}

function scoreLiveJob(
  job: RawExternalJob,
  track: CareerTrack,
  learnedSkills: Record<string, number>
): LiveJobItem {
  const haystack = `${job.title} ${job.category} ${job.tags.join(' ')} ${job.description.slice(0, 500)}`.toLowerCase();
  const trackKeywords = TRACK_KEYWORDS[track.id] || [track.shortTitle.toLowerCase()];
  const userSkillNames = Object.entries(learnedSkills)
    .filter(([, level]) => level >= 45)
    .map(([name]) => name);

  const matchedSkills: string[] = [];
  for (const sk of userSkillNames) {
    const token = sk.toLowerCase().split(/[(&/]/)[0].trim();
    if (token.length >= 2 && haystack.includes(token)) {
      matchedSkills.push(sk);
    }
  }

  let keywordHits = 0;
  for (const kw of trackKeywords) {
    if (haystack.includes(kw)) keywordHits += 1;
  }

  // Also check track required skills overlap
  let reqSkillHits = 0;
  for (const req of track.requiredSkills) {
    const token = req.name.toLowerCase().split(/[(&/]/)[0].trim();
    if (token.length >= 2 && haystack.includes(token)) {
      reqSkillHits += 1;
    }
  }

  const trackRelevant =
    keywordHits >= 1 ||
    reqSkillHits >= 1 ||
    job.category.toLowerCase().includes(track.id);

  const rawScore =
    34 +
    Math.min(30, keywordHits * 11) +
    Math.min(18, reqSkillHits * 7) +
    Math.min(16, matchedSkills.length * 6);

  return {
    ...job,
    matchScore: Math.max(22, Math.min(97, rawScore)),
    matchedSkills: matchedSkills.slice(0, 5),
    trackRelevant,
  };
}

/**
 * Fetch and match live job/internship listings from Remotive and Arbeitnow APIs
 * against the active track and student skill set, falling back cleanly offline.
 */
export async function fetchLiveJobs(
  track: CareerTrack,
  learnedSkills: Record<string, number>,
  forceRefresh = false
): Promise<ApiResult<LiveJobItem[]>> {
  const cacheKey = 'careeros_ext_jobs_pool_v1';
  let pool: RawExternalJob[] | null = null;
  let source: DataSourceMode = 'Demo Fallback';
  let providerLabel = 'CareerOS Seed';
  let ts = Date.now();

  if (!forceRefresh) {
    const cached = readCache<RawExternalJob[]>(cacheKey);
    if (cached && cached.data.length > 0) {
      pool = cached.data;
      source = 'Cached';
      providerLabel = cached.providerLabel;
      ts = cached.timestamp;
    }
  }

  if (!pool) {
    const collected: RawExternalJob[] = [];
    const providers: string[] = [];

    const [remotiveRes, arbeitnowRes] = await Promise.allSettled([
      fetch('https://remotive.com/api/remote-jobs?limit=45', {
        signal: AbortSignal.timeout(12000),
      }),
      fetch('https://www.arbeitnow.com/api/job-board-api', {
        signal: AbortSignal.timeout(12000),
      }),
    ]);

    if (remotiveRes.status === 'fulfilled' && remotiveRes.value.ok) {
      try {
        const json = (await remotiveRes.value.json()) as RemotiveApiResponse;
        const items = (json.jobs || []).slice(0, 45).map((j) => ({
          id: `rem-${j.id}`,
          title: j.title,
          company: j.company_name,
          location: j.candidate_required_location || 'Remote',
          type: (j.job_type || 'Full-Time').replace(/_/g, ' '),
          category: j.category || 'Remote',
          salaryOrStipend: j.salary?.trim() || 'Competitive / Disclosed on Apply',
          url: j.url,
          tags: (j.tags || []).slice(0, 6),
          description: stripHtml(j.description || '').slice(0, 220),
          publishedAt: j.publication_date?.slice(0, 10) || 'Recent',
          sourceName: 'Remotive' as const,
        }));
        if (items.length > 0) {
          collected.push(...items);
          providers.push('Remotive');
        }
      } catch {
        // Ignore parse error
      }
    }

    if (arbeitnowRes.status === 'fulfilled' && arbeitnowRes.value.ok) {
      try {
        const json = (await arbeitnowRes.value.json()) as ArbeitnowApiResponse;
        const items = (json.data || []).slice(0, 40).map((j) => ({
          id: `arb-${j.slug}`,
          title: j.title,
          company: j.company_name,
          location: j.remote ? `${j.location || 'Europe'} (Remote)` : j.location || 'Europe',
          type: (j.job_types && j.job_types[0]) || 'Full-Time',
          category: (j.tags && j.tags[0]) || 'General',
          salaryOrStipend: j.remote ? 'Remote Eligible' : 'On-Site / Hybrid',
          url: j.url,
          tags: (j.tags || []).slice(0, 6),
          description: stripHtml(j.description || '').slice(0, 220),
          publishedAt: j.created_at
            ? new Date(j.created_at * 1000).toISOString().slice(0, 10)
            : 'Recent',
          sourceName: 'Arbeitnow' as const,
        }));
        if (items.length > 0) {
          collected.push(...items);
          providers.push('Arbeitnow');
        }
      } catch {
        // Ignore parse error
      }
    }

    if (collected.length > 0) {
      pool = collected;
      source = 'Live API';
      providerLabel = providers.join(' + ');
      ts = Date.now();
      writeCache(cacheKey, providerLabel, pool);
    } else {
      pool = buildSeedRawJobs();
      source = 'Demo Fallback';
      providerLabel = 'CareerOS Seed';
      ts = Date.now();
    }
  }

  const scored = pool
    .map((item) => scoreLiveJob(item, track, learnedSkills))
    .sort((a, b) => {
      if (a.trackRelevant !== b.trackRelevant) {
        return a.trackRelevant ? -1 : 1;
      }
      return b.matchScore - a.matchScore;
    });

  return {
    data: scored,
    source,
    providerLabel,
    fetchedAt: formatTime(ts),
  };
}

// ===========================================================================
// 3. Skill-Matched Hackathons & Competitions — Brabble.ai + Devpost + Seed
// ===========================================================================

interface RawExternalOpportunity {
  id: string;
  title: string;
  organizer: string;
  type: 'Hackathon' | 'Open Source' | 'Competition' | 'Fellowship';
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  deadline: string;
  prizeOrBenefit: string;
  tags: string[];
  trackIds: string[];
  url: string;
  sourceName: 'Brabble.ai' | 'Devpost' | 'CareerOS Catalog';
}

interface DevpostApiResponse {
  hackathons?: Array<{
    id: number;
    title: string;
    url: string;
    submission_period_dates?: string;
    time_left_to_submission?: string;
    organization_name?: string;
    prize_amount?: string;
    themes?: Array<{ name: string }>;
    displayed_location?: { location?: string };
  }>;
}

interface BrabbleEvent {
  id?: string | number;
  title?: string;
  name?: string;
  organizer?: string;
  platform?: string;
  url?: string;
  link?: string;
  deadline?: string;
  prize?: string;
  tags?: string[];
  category?: string;
}

interface BrabbleApiResponse {
  events?: BrabbleEvent[];
  data?: BrabbleEvent[];
}

function devpostBaseUrl(): string {
  return import.meta.env.DEV ? '/api/devpost' : 'https://devpost.com/api';
}

function buildSeedRawOpportunities(): RawExternalOpportunity[] {
  return INITIAL_OPPORTUNITIES.map((o) => ({
    id: o.id,
    title: o.title,
    organizer: o.organizer,
    type: o.type,
    level: o.level,
    deadline: o.deadline,
    prizeOrBenefit: o.prizeOrBenefit,
    tags: o.requiredSkills,
    trackIds: o.trackIds,
    url: o.url,
    sourceName: 'CareerOS Catalog',
  }));
}

function inferTrackIdsFromTags(title: string, tags: string[]): string[] {
  const hay = `${title} ${tags.join(' ')}`.toLowerCase();
  const matched: string[] = [];
  for (const [trackId, kws] of Object.entries(TRACK_KEYWORDS)) {
    if (kws.some((kw) => hay.includes(kw))) {
      matched.push(trackId);
    }
  }
  return matched.length > 0 ? matched : ['frontend-eng', 'fullstack-ai'];
}

function scoreLiveOpportunity(
  opp: RawExternalOpportunity,
  track: CareerTrack,
  learnedSkills: Record<string, number>
): LiveOpportunityItem {
  const hay = `${opp.title} ${opp.organizer} ${opp.tags.join(' ')}`.toLowerCase();
  const userSkills = Object.entries(learnedSkills)
    .filter(([, lvl]) => lvl >= 45)
    .map(([name]) => name);

  const matchedUserSkills: string[] = [];
  for (const sk of userSkills) {
    const token = sk.toLowerCase().split(/[(&/]/)[0].trim();
    const firstWord = token.split(/\s+/)[0];
    if (
      (token.length >= 2 && hay.includes(token)) ||
      (firstWord.length >= 3 && hay.includes(firstWord))
    ) {
      matchedUserSkills.push(sk);
    }
  }

  // Also check overlap against active track's required skills
  let trackSkillHits = 0;
  for (const req of track.requiredSkills) {
    const token = req.name.toLowerCase().split(/[(&/]/)[0].trim();
    const firstWord = token.split(/\s+/)[0];
    if (
      (token.length >= 2 && hay.includes(token)) ||
      (firstWord.length >= 3 && hay.includes(firstWord))
    ) {
      trackSkillHits += 1;
    }
  }

  const roleAligned =
    opp.trackIds.includes(track.id) ||
    trackSkillHits >= 1 ||
    (TRACK_KEYWORDS[track.id] || []).some((kw) => hay.includes(kw));

  const rawScore =
    35 +
    (roleAligned ? 26 : 0) +
    Math.min(24, matchedUserSkills.length * 10) +
    Math.min(14, trackSkillHits * 6);

  return {
    ...opp,
    matchScore: Math.max(20, Math.min(99, rawScore)),
    matchedUserSkills: matchedUserSkills.slice(0, 4),
    roleAligned,
  };
}

/**
 * Fetch live hackathons and competitions from public feeds and score them
 * for skill-alignment with the student's active track.
 */
export async function fetchLiveOpportunities(
  track: CareerTrack,
  learnedSkills: Record<string, number>,
  forceRefresh = false
): Promise<ApiResult<LiveOpportunityItem[]>> {
  const cacheKey = 'careeros_ext_opps_pool_v1';
  let pool: RawExternalOpportunity[] | null = null;
  let source: DataSourceMode = 'Demo Fallback';
  let providerLabel = 'CareerOS Catalog';
  let ts = Date.now();

  if (!forceRefresh) {
    const cached = readCache<RawExternalOpportunity[]>(cacheKey);
    if (cached && cached.data.length > 0) {
      pool = cached.data;
      source = 'Cached';
      providerLabel = cached.providerLabel;
      ts = cached.timestamp;
    }
  }

  if (!pool) {
    const collected: RawExternalOpportunity[] = [];
    const providers: string[] = [];
    const brabbleKey = import.meta.env.VITE_BRABBLE_API_KEY?.trim();

    if (brabbleKey) {
      try {
        const brabbleRes = await fetch(
          'https://api.brabble.ai/v1/hackathons?limit=20',
          {
            headers: {
              Authorization: `Bearer ${brabbleKey}`,
              'x-api-key': brabbleKey,
            },
            signal: AbortSignal.timeout(7000),
          }
        );
        if (brabbleRes.ok) {
          const json = (await brabbleRes.json()) as BrabbleApiResponse;
          const rawEvents = json.events || json.data || [];
          const mapped = rawEvents
            .filter((e) => e.title || e.name)
            .map((e, i) => {
              const title = e.title || e.name || 'Hackathon Event';
              const tags = e.tags || ['Innovation', 'Coding'];
              return {
                id: `brb-${e.id || i}`,
                title,
                organizer: e.organizer || e.platform || 'Brabble Feed',
                type: 'Hackathon' as const,
                level: 'Intermediate' as const,
                deadline: e.deadline || 'Upcoming',
                prizeOrBenefit: e.prize || 'Prizes & Recognition',
                tags,
                trackIds: inferTrackIdsFromTags(title, tags),
                url: e.url || e.link || 'https://devpost.com/',
                sourceName: 'Brabble.ai' as const,
              };
            });
          if (mapped.length > 0) {
            collected.push(...mapped);
            providers.push('Brabble.ai');
          }
        }
      } catch {
        // Fall through to Devpost + Seed
      }
    }

    try {
      const devpostRes = await fetch(
        `${devpostBaseUrl()}/hackathons?open_to[]=public&order_by=deadline`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (devpostRes.ok) {
        const json = (await devpostRes.json()) as DevpostApiResponse;
        const mapped = (json.hackathons || []).slice(0, 18).map((h) => {
          const themeNames = (h.themes || []).map((t) => t.name);
          const prizeClean = stripHtml(h.prize_amount || '');
          const prizeText =
            prizeClean && prizeClean !== '$0'
              ? `${prizeClean} Prize Pool`
              : 'Prizes & Swag';
          return {
            id: `dp-${h.id}`,
            title: h.title.trim(),
            organizer: h.organization_name?.trim() || 'Devpost Community',
            type: 'Hackathon' as const,
            level: 'Intermediate' as const,
            deadline: h.submission_period_dates || h.time_left_to_submission || 'Open',
            prizeOrBenefit: `${prizeText} · ${h.displayed_location?.location || 'Online'}`,
            tags: themeNames.length > 0 ? themeNames : ['Software', 'Innovation'],
            trackIds: inferTrackIdsFromTags(h.title, themeNames),
            url: h.url,
            sourceName: 'Devpost' as const,
          };
        });
        if (mapped.length > 0) {
          collected.push(...mapped);
          providers.push('Devpost API');
        }
      }
    } catch {
      // Fall back safely to seed catalog
    }

    // Always include curated non-tech case competitions & fellowships alongside live Devpost hackathons
    const seedItems = buildSeedRawOpportunities();
    if (collected.length > 0) {
      pool = [...collected, ...seedItems];
      source = 'Live API';
      providerLabel = `${providers.join(' + ')} + Non-Tech Cases`;
      ts = Date.now();
      writeCache(cacheKey, providerLabel, pool);
    } else {
      pool = seedItems;
      source = 'Demo Fallback';
      providerLabel = 'CareerOS Catalog';
      ts = Date.now();
    }
  }

  const scored = pool
    .map((opp) => scoreLiveOpportunity(opp, track, learnedSkills))
    .sort((a, b) => {
      if (a.roleAligned !== b.roleAligned) {
        return a.roleAligned ? -1 : 1;
      }
      return b.matchScore - a.matchScore;
    });

  return {
    data: scored,
    source,
    providerLabel,
    fetchedAt: formatTime(ts),
  };
}
