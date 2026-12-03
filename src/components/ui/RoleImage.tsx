import React, { useEffect, useState } from 'react';
import { Briefcase, Code2, Layers } from 'lucide-react';
import type { TrackCategory } from '../../types/careeros';

interface RoleImageProps {
  src: string;
  alt: string;
  category: TrackCategory;
  className?: string;
  scrimClassName?: string;
  children?: React.ReactNode;
}

const FALLBACK_GRADIENTS: Record<TrackCategory, string> = {
  Tech: 'from-indigo-600 via-blue-700 to-cyan-700',
  Hybrid: 'from-violet-600 via-purple-700 to-indigo-700',
  'Non-Tech': 'from-teal-600 via-emerald-700 to-slate-800',
};

const FALLBACK_ICONS: Record<TrackCategory, React.ComponentType<{ className?: string }>> = {
  Tech: Code2,
  Hybrid: Layers,
  'Non-Tech': Briefcase,
};

export const RoleImage: React.FC<RoleImageProps> = ({
  src,
  alt,
  category,
  className = 'aspect-[16/9]',
  scrimClassName = 'bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/20',
  children,
}) => {
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
  }, [src]);

  const FallbackIcon = FALLBACK_ICONS[category];

  return (
    <div
      className={`relative w-full overflow-hidden bg-slate-900 ${className}`}
    >
      {!errored && src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setErrored(true)}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className={`absolute inset-0 bg-gradient-to-br ${FALLBACK_GRADIENTS[category]} flex items-center justify-center`}
        >
          <FallbackIcon className="w-12 h-12 text-white/25" />
        </div>
      )}

      {/* Dark gradient scrim for consistent text/badge contrast in light & dark themes */}
      <div className={`absolute inset-0 ${scrimClassName}`} />

      {children && (
        <div className="relative z-10 h-full w-full">{children}</div>
      )}
    </div>
  );
};
