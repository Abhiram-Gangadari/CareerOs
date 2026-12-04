import React, { useEffect, useState } from 'react';
import { ExternalLink, Play, Youtube } from 'lucide-react';
import {
  getDefaultRoleYouTubeVideos,
  getRoleYouTubeVideos,
} from '../../services/youtubeService';
import type { CareerTrack, RoleVideoGuide } from '../../types/careeros';
import { toSafeExternalUrl } from '../../utils/security';

interface RoleYouTubeSectionProps {
  track: CareerTrack;
  layout?: 'stacked' | 'grid';
}

export const RoleYouTubeSection: React.FC<RoleYouTubeSectionProps> = ({
  track,
  layout = 'stacked',
}) => {
  const [resolvedState, setResolvedState] = useState<{
    trackId: string;
    videos: RoleVideoGuide[];
  } | null>(null);

  const videos =
    resolvedState?.trackId === track.id
      ? resolvedState.videos
      : getDefaultRoleYouTubeVideos(track);

  useEffect(() => {
    let active = true;

    getRoleYouTubeVideos(track).then((resolved) => {
      if (active) {
        setResolvedState({ trackId: track.id, videos: resolved });
      }
    });

    return () => {
      active = false;
    };
  }, [track]);

  const isLive = videos.some((v) => v.isLiveResult);

  return (
    <div
      className={
        layout === 'grid'
          ? 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5'
          : 'rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-3 mb-4'
      }
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
          <span className="w-5 h-5 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Youtube className="w-3.5 h-3.5" />
          </span>
          New to this role? Watch on YouTube
        </span>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 shrink-0">
          {isLive ? 'Live API' : '3 Guides'}
        </span>
      </div>

      <div
        className={
          layout === 'grid'
            ? 'grid grid-cols-1 md:grid-cols-3 gap-3'
            : 'space-y-1.5'
        }
      >
        {videos.map((video) => (
          <a
            key={video.id}
            href={toSafeExternalUrl(video.url)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2.5 p-2 rounded-lg bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 hover:border-rose-500/45 transition-colors group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {video.thumbnailUrl ? (
                <img
                  src={video.thumbnailUrl}
                  alt={video.title}
                  loading="lazy"
                  className="w-14 h-9 rounded-md object-cover shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 group-hover:bg-rose-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                  <Play className="w-3 h-3 fill-current" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 group-hover:text-rose-600 dark:group-hover:text-rose-400 leading-snug line-clamp-2">
                  {video.title}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {video.channelName || video.subtitle}
                </p>
              </div>
            </div>
            <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-rose-500 shrink-0" />
          </a>
        ))}
      </div>
    </div>
  );
};
