import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Filter,
  Loader2,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useCareerOS } from '../../context/CareerOSContext';
import {
  fetchLiveOpportunities,
  type ApiResult,
  type LiveOpportunityItem,
} from '../../services/externalApiService';
import { getActiveTrack } from '../../utils/calculations';
import { toSafeExternalUrl } from '../../utils/security';
import { SourceBadge } from '../ui/SourceBadge';

export const OpportunitiesModule: React.FC = () => {
  const {
    state,
    toggleOpportunitySave,
    toggleOpportunityApply,
    sendAgentMessage,
  } = useCareerOS();

  const [trackFilter, setTrackFilter] = useState<'track' | 'all' | 'saved'>('track');
  const [levelFilter, setLevelFilter] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All');

  const [liveState, setLiveState] = useState<{
    key: string;
    result: ApiResult<LiveOpportunityItem[]>;
  } | null>(null);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [localSaved, setLocalSaved] = useState<Record<string, boolean>>({});
  const [localApplied, setLocalApplied] = useState<Record<string, boolean>>({});

  const track = getActiveTrack(state);
  const liveFetchKey = `${track.id}:${JSON.stringify(state.learnedSkills)}`;
  const liveResult = liveState?.key === liveFetchKey ? liveState.result : null;
  const loading = manualRefreshing || !liveResult;

  useEffect(() => {
    let active = true;
    fetchLiveOpportunities(track, state.learnedSkills).then((res) => {
      if (active) {
        setLiveState({ key: liveFetchKey, result: res });
      }
    });
    return () => {
      active = false;
    };
  }, [track, state.learnedSkills, liveFetchKey]);

  const handleRefresh = () => {
    setManualRefreshing(true);
    fetchLiveOpportunities(track, state.learnedSkills, true).then((res) => {
      setLiveState({ key: liveFetchKey, result: res });
      setManualRefreshing(false);
    });
  };

  const seedStateMap = useMemo(
    () => new Map(state.opportunities.map((o) => [o.id, o])),
    [state.opportunities]
  );

  const enrichedItems = useMemo(() => {
    const base = liveResult?.data || [];
    return base.map((item) => {
      const seed = seedStateMap.get(item.id);
      const saved = seed ? seed.saved : Boolean(localSaved[item.id]);
      const applied = seed ? seed.applied : Boolean(localApplied[item.id]);
      return { ...item, saved, applied, isSeed: Boolean(seed) };
    });
  }, [liveResult, seedStateMap, localSaved, localApplied]);

  const savedCount = enrichedItems.filter((o) => o.saved).length;

  const items = enrichedItems.filter((opp) => {
    if (trackFilter === 'track' && !opp.roleAligned && !opp.trackIds.includes(track.id)) {
      return false;
    }
    if (trackFilter === 'saved' && !opp.saved) return false;
    if (levelFilter !== 'All' && opp.level !== levelFilter) return false;
    return true;
  });

  const handleToggleSave = (oppId: string, isSeed: boolean) => {
    if (isSeed) {
      toggleOpportunitySave(oppId);
    } else {
      setLocalSaved((prev) => ({ ...prev, [oppId]: !prev[oppId] }));
    }
  };

  const handleToggleApply = (oppId: string, isSeed: boolean) => {
    if (isSeed) {
      toggleOpportunityApply(oppId);
    } else {
      setLocalApplied((prev) => ({ ...prev, [oppId]: !prev[oppId] }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-semibold">
                <Trophy className="w-3.5 h-3.5" />
                Module 05 · Opportunities (Events &amp; Hackathons)
              </div>
              {liveResult && (
                <SourceBadge
                  source={liveResult.source}
                  providerLabel={liveResult.providerLabel}
                  fetchedAt={liveResult.fetchedAt}
                  loading={loading}
                  onRefresh={handleRefresh}
                />
              )}
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Skill-Matched Hackathons, Case Comps &amp; Fellowships
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Ranked by overlap with your <strong className="text-slate-800 dark:text-slate-200">{track.title}</strong> track and current skills.
            </p>
          </div>

          <button
            onClick={() =>
              sendAgentMessage(
                `Pitch me a winning project or case idea for "${items[0]?.title || 'upcoming competition'}" using my current skills.`
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Brainstorm Winning Pitch
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['track', `Matched to ${track.shortTitle}`],
                ['all', `All Events (${enrichedItems.length})`],
                ['saved', `Saved (${savedCount})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTrackFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  trackFilter === k
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map(
              (lvl) => (
                <button
                  key={lvl}
                  onClick={() => setLevelFilter(lvl)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                    levelFilter === lvl
                      ? 'bg-slate-900 dark:bg-slate-700 text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {lvl}
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && !liveResult ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
          Loading skill-matched hackathons &amp; competitions...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No events match this filter yet.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Switch to &ldquo;All Events&rdquo; or adjust your difficulty filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map((opp) => (
            <div
              key={opp.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4 hover:border-indigo-500/40 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      {opp.type}
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {opp.sourceName}
                    </span>
                    <span
                      className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md ${
                        opp.matchScore >= 70
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {opp.matchScore}% Match
                    </span>
                  </div>

                  <button
                    onClick={() => handleToggleSave(opp.id, opp.isSeed)}
                    aria-label="Bookmark opportunity"
                    className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                      opp.saved
                        ? 'bg-amber-500/15 border-amber-500/30 text-amber-500'
                        : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-500'
                    }`}
                  >
                    <Bookmark className="w-4 h-4 fill-current" />
                  </button>
                </div>

                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    {opp.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Hosted by {opp.organizer}
                  </p>
                </div>

                {opp.matchedUserSkills.length > 0 && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                    Matches your skills: {opp.matchedUserSkills.join(', ')}
                  </div>
                )}

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1">
                  <p className="text-slate-700 dark:text-slate-200 font-medium">
                    {opp.prizeOrBenefit}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Deadline: <span className="font-mono">{opp.deadline}</span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {opp.tags.map((sk) => {
                    const has = (state.learnedSkills[sk] || 0) >= 45;
                    return (
                      <span
                        key={sk}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                          has
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {has ? '✓ ' : ''}
                        {sk}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <a
                  href={toSafeExternalUrl(opp.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-500"
                >
                  Official Page
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  onClick={() => handleToggleApply(opp.id, opp.isSeed)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    opp.applied
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {opp.applied ? 'Registered ✓' : 'Mark Registered'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
