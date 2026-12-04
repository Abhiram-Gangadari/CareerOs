import type { CareerTrack, RoleVideoGuide } from '../types/careeros';

const YT_CACHE_PREFIX = 'careeros_yt_v1_';
const YT_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CachedRoleVideos {
  timestamp: number;
  videos: RoleVideoGuide[];
}

interface YouTubeSearchItem {
  id?: { videoId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    thumbnails?: {
      medium?: { url?: string };
      default?: { url?: string };
    };
  };
}

interface YouTubeSearchResponse {
  items?: YouTubeSearchItem[];
}

/** Build a sanitized YouTube search URL for role exploration without requiring an API key. */
export function buildYouTubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query.trim())}`;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/** Generate the 3 structured zero-key YouTube exploration cards for a career track. */
export function getDefaultRoleYouTubeVideos(track: CareerTrack): RoleVideoGuide[] {
  const queries = track.youtubeQueries;
  return [
    {
      id: `${track.id}-yt-day`,
      intent: 'day-in-life',
      title: `What Does a ${track.title} Actually Do? (Day in the Life)`,
      subtitle: 'Role overview & daily workflow on YouTube',
      searchQuery: queries.dayInLife,
      url: buildYouTubeSearchUrl(queries.dayInLife),
      isLiveResult: false,
    },
    {
      id: `${track.id}-yt-roadmap`,
      intent: 'roadmap',
      title: `Complete ${track.title} Roadmap (Beginner to Job-Ready)`,
      subtitle: 'Step-by-step career & skill breakdown',
      searchQuery: queries.roadmap,
      url: buildYouTubeSearchUrl(queries.roadmap),
      isLiveResult: false,
    },
    {
      id: `${track.id}-yt-crash`,
      intent: 'crash-course',
      title: `${track.title} Crash Course & Core Skills`,
      subtitle: 'Hands-on beginner tutorial & fundamentals',
      searchQuery: queries.crashCourse,
      url: buildYouTubeSearchUrl(queries.crashCourse),
      isLiveResult: false,
    },
  ];
}

function readCachedVideos(trackId: string): RoleVideoGuide[] | null {
  try {
    const raw = localStorage.getItem(`${YT_CACHE_PREFIX}${trackId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRoleVideos;
    if (!parsed.timestamp || !Array.isArray(parsed.videos)) return null;
    if (Date.now() - parsed.timestamp > YT_CACHE_TTL_MS) {
      localStorage.removeItem(`${YT_CACHE_PREFIX}${trackId}`);
      return null;
    }
    return parsed.videos;
  } catch {
    return null;
  }
}

function writeCachedVideos(trackId: string, videos: RoleVideoGuide[]): void {
  try {
    const payload: CachedRoleVideos = {
      timestamp: Date.now(),
      videos,
    };
    localStorage.setItem(`${YT_CACHE_PREFIX}${trackId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchSingleYouTubeVideo(
  guide: RoleVideoGuide,
  apiKey: string
): Promise<RoleVideoGuide> {
  try {
    const endpoint =
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1` +
      `&q=${encodeURIComponent(guide.searchQuery)}&key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint);
    if (!res.ok) return guide;

    const data = (await res.json()) as YouTubeSearchResponse;
    const item = data.items?.[0];
    const videoId = item?.id?.videoId;
    if (!videoId) return guide;

    const snippet = item.snippet;
    return {
      ...guide,
      title: snippet?.title ? decodeHtmlEntities(snippet.title) : guide.title,
      channelName: snippet?.channelTitle,
      thumbnailUrl:
        snippet?.thumbnails?.medium?.url || snippet?.thumbnails?.default?.url,
      url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      isLiveResult: true,
    };
  } catch {
    return guide;
  }
}

/**
 * 2-tier YouTube discovery strategy:
 * - Tier 1: If VITE_YOUTUBE_API_KEY is configured, fetch live YouTube Data API v3 results (24h localStorage cache).
 * - Tier 2: Reliable zero-key default returning role-tailored YouTube search URLs.
 */
export async function getRoleYouTubeVideos(
  track: CareerTrack
): Promise<RoleVideoGuide[]> {
  const defaults = getDefaultRoleYouTubeVideos(track);
  const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return defaults;
  }

  const cached = readCachedVideos(track.id);
  if (cached && cached.length > 0) {
    return cached;
  }

  const resolved = await Promise.all(
    defaults.map((guide) => fetchSingleYouTubeVideo(guide, apiKey))
  );

  if (resolved.some((v) => v.isLiveResult)) {
    writeCachedVideos(track.id, resolved);
  }

  return resolved;
}
