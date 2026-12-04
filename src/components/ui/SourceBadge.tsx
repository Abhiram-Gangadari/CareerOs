import React from 'react';
import { Database, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import type { DataSourceMode } from '../../services/externalApiService';

interface SourceBadgeProps {
  source: DataSourceMode;
  providerLabel: string;
  fetchedAt?: string;
  loading?: boolean;
  onRefresh?: () => void;
}

const MODE_STYLES: Record<DataSourceMode, string> = {
  'Live API':
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  Cached:
    'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  'Demo Fallback':
    'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
};

export const SourceBadge: React.FC<SourceBadgeProps> = ({
  source,
  providerLabel,
  fetchedAt,
  loading = false,
  onRefresh,
}) => {
  const Icon =
    source === 'Live API'
      ? Wifi
      : source === 'Cached'
      ? Database
      : WifiOff;

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${MODE_STYLES[source]}`}
        title={fetchedAt ? `Updated at ${fetchedAt}` : undefined}
      >
        <Icon className="w-3 h-3 shrink-0" />
        <span>{source}</span>
        <span className="opacity-75 font-normal">· {providerLabel}</span>
      </span>
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh live data"
          title="Refresh live data"
          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-500 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      )}
    </div>
  );
};
