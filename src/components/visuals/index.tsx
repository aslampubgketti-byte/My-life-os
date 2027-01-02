import React, {useEffect, useState} from 'react';
import {
  BookOpen,
  CalendarCheck,
  CheckSquare,
  Compass,
  Dumbbell,
  FileText,
  Film,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import {
  GOAL_AREA_VISUALS,
  GoalAreaKey,
  VISUAL_ASSETS,
  VisualAssetKey,
  getCachedImageUrl,
} from '../../lib/visualAssets';

/* -------------------------------------------------------------------------- */
/*  SmartImage — lazy loading, shimmer placeholder, zero broken images        */
/* -------------------------------------------------------------------------- */

interface SmartImageProps {
  src?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  objectPosition?: string;
  priority?: boolean;
  cacheExternal?: boolean;
  fallbackLabel?: string;
  fallbackIcon?: React.ReactNode;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  className = '',
  imgClassName = '',
  objectPosition,
  priority = false,
  cacheExternal = false,
  fallbackLabel,
  fallbackIcon,
}) => {
  const [resolvedSrc, setResolvedSrc] = useState<string | undefined>(src);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    setFailed(false);

    if (!src) {
      setResolvedSrc(undefined);
      return;
    }

    if (cacheExternal && /^https?:\/\//i.test(src)) {
      void getCachedImageUrl(src).then((cached) => {
        if (active) setResolvedSrc(cached);
      });
    } else {
      setResolvedSrc(src);
    }

    return () => {
      active = false;
    };
  }, [src, cacheExternal]);

  const showFallback = !resolvedSrc || failed;

  return (
    <div className={`relative overflow-hidden bg-[#101613] ${className}`}>
      {!showFallback ? (
        <>
          {!loaded && (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-[#151D19] via-[#1B2520] to-[#101613] animate-pulse"
            />
          )}
          <img
            src={resolvedSrc}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            style={objectPosition ? {objectPosition} : undefined}
            className={`w-full h-full object-cover transition-opacity duration-500 ease-out ${
              loaded ? 'opacity-100' : 'opacity-0'
            } ${imgClassName}`}
          />
        </>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#064E3B]/70 via-[#151D19] to-[#080B0A] text-[#A7B3AC] p-3 text-center">
          {fallbackIcon ?? <Compass className="w-5 h-5 text-[#34D399]" />}
          {fallbackLabel && (
            <span className="text-[11px] font-medium line-clamp-2 text-[#F5F7F5]/85">
              {fallbackLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  IslamicPatternOverlay — ultra-subtle geometric lattice for Arabic/Quran   */
/* -------------------------------------------------------------------------- */

export const IslamicPatternOverlay: React.FC<{className?: string; opacity?: number}> = ({
  className = '',
  opacity = 0.08,
}) => (
  <svg
    aria-hidden="true"
    className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
    style={{opacity}}
  >
    <defs>
      <pattern
        id="mlo-islamic-lattice"
        width="56"
        height="56"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M28 0 L35 21 L56 28 L35 35 L28 56 L21 35 L0 28 L21 21 Z"
          fill="none"
          stroke="#34D399"
          strokeWidth="0.8"
        />
        <rect
          x="18"
          y="18"
          width="20"
          height="20"
          transform="rotate(45 28 28)"
          fill="none"
          stroke="#F5F7F5"
          strokeWidth="0.55"
        />
        <circle cx="28" cy="28" r="3.2" fill="none" stroke="#34D399" strokeWidth="0.6" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#mlo-islamic-lattice)" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  GlassVisualHero — 5-layer Liquid Glass + Photography banner               */
/* -------------------------------------------------------------------------- */

interface GlassVisualHeroProps {
  asset: VisualAssetKey;
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  headingLevel?: 'h1' | 'h2';
  description?: React.ReactNode;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
  footer?: React.ReactNode;
  lang?: 'uz' | 'en';
  pattern?: boolean;
  compact?: boolean;
  variant?: 'default' | 'command';
  objectPositionClass?: string;
  scrimClassName?: string;
  className?: string;
  children?: React.ReactNode;
  priority?: boolean;
}

export const GlassVisualHero: React.FC<GlassVisualHeroProps> = ({
  asset,
  eyebrow,
  title,
  headingLevel = 'h1',
  description,
  actions,
  aside,
  footer,
  lang = 'uz',
  pattern = false,
  compact = false,
  variant = 'default',
  objectPositionClass,
  scrimClassName,
  className = '',
  children,
  priority = true,
}) => {
  const meta = VISUAL_ASSETS[asset];
  const HeadingTag = headingLevel;
  const isCommand = variant === 'command';

  return (
    <section
      className={`relative overflow-hidden ${
        isCommand
          ? 'rounded-[24px] sm:rounded-[26px] lg:rounded-[28px] border border-black/10 dark:border-white/[0.12] min-h-[210px] sm:min-h-[236px] lg:min-h-[268px] flex flex-col justify-between'
          : 'rounded-[26px] border border-white/[0.12]'
      } bg-[#0B100E] text-[#F5F7F5] shadow-[0_18px_46px_-22px_rgba(0,0,0,0.65)] ${className}`}
    >
      {/* Layer 1: Background photographic layer */}
      <SmartImage
        src={meta.src}
        alt={lang === 'uz' ? meta.altUz : meta.altEn}
        objectPosition={objectPositionClass ? undefined : meta.objectPosition}
        priority={priority}
        className="!absolute inset-0 w-full h-full"
        imgClassName={
          isCommand
            ? `scale-[1.02] saturate-[0.98] contrast-[1.03] ${objectPositionClass ?? 'object-[68%_42%] sm:object-[78%_46%]'}`
            : `scale-[1.03] saturate-[0.95] contrast-[1.04] ${objectPositionClass ?? ''}`
        }
      />

      {/* Layer 2: Measured contrast gradient scrim */}
      {isCommand ? (
        <>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${
              scrimClassName ?? 'from-[#080B0A]/88 via-[#080B0A]/58 to-[#080B0A]/10'
            }`}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080B0A]/72 via-transparent to-transparent"
          />
        </>
      ) : (
        <>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${
              scrimClassName ??
              'from-[#080B0A]/90 via-[#0C1411]/72 to-[#064E3B]/45'
            }`}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080B0A]/85 via-transparent to-[#080B0A]/30"
          />
        </>
      )}

      {/* Optional subtle geometric texture */}
      {pattern && <IslamicPatternOverlay opacity={0.1} />}

      {/* Layer 3: Subtle Liquid Glass specular rim reflection */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r ${
          isCommand
            ? 'from-white/25 via-white/10 to-transparent'
            : 'from-transparent via-white/35 to-transparent'
        }`}
      />
      {!isCommand && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full bg-[#10B981]/18 blur-3xl"
        />
      )}

      {/* Layer 4 & 5: Foreground content & interactive glass controls */}
      <div
        className={`relative z-10 flex-1 flex flex-col justify-between ${
          isCommand
            ? compact
              ? 'p-4 sm:p-6 gap-3.5 sm:gap-4'
              : 'p-4 sm:p-7 lg:p-8 gap-3.5 sm:gap-5'
            : compact
            ? 'p-4 sm:p-5 space-y-3'
            : 'p-5 sm:p-6 space-y-4'
        }`}
      >
        <div
          className={
            isCommand
              ? 'flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 lg:gap-8'
              : 'flex flex-col sm:flex-row sm:items-end justify-between gap-4'
          }
        >
          <div className={isCommand ? 'space-y-2 min-w-0 max-w-xl flex flex-col justify-between h-full' : 'space-y-1.5 min-w-0 max-w-2xl'}>
            <div className={isCommand ? 'space-y-1.5' : 'space-y-1.5'}>
              {eyebrow && (
                <div
                  className={
                    isCommand
                      ? 'text-[13px] font-medium tracking-[0.01em] text-[#C6DAD0] tabular-nums flex items-center gap-1.5'
                      : 'text-[11px] font-semibold uppercase tracking-[0.12em] text-[#34D399] flex items-center gap-1.5'
                  }
                >
                  {eyebrow}
                </div>
              )}
              <HeadingTag
                className={
                  isCommand
                    ? `${
                        compact ? 'text-[clamp(1.65rem,3vw,2.2rem)]' : 'text-[clamp(1.75rem,3.2vw,2.5rem)]'
                      } font-semibold tracking-[-0.03em] leading-[1.08] text-[#F5F7F5] text-balance drop-shadow-[0_1px_12px_rgba(0,0,0,0.4)]`
                    : `${
                        compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-[28px]'
                      } font-bold tracking-tight leading-tight text-[#F5F7F5] text-balance drop-shadow-[0_1px_12px_rgba(0,0,0,0.45)]`
                }
              >
                {title}
              </HeadingTag>
              {description && (
                <p
                  className={
                    isCommand
                      ? 'text-sm text-[#E4ECE7]/92 leading-relaxed max-w-lg'
                      : 'text-xs sm:text-[13px] text-[#DCE5DF]/88 leading-relaxed max-w-xl'
                  }
                >
                  {description}
                </p>
              )}
            </div>
            {isCommand && actions && (
              <div className="flex items-center gap-2.5 pt-1.5 sm:pt-3.5">
                {actions}
              </div>
            )}
          </div>
          {isCommand && aside ? (
            <div className="shrink-0">{aside}</div>
          ) : (
            !isCommand &&
            actions && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {actions}
              </div>
            )
          )}
        </div>
        {children}
        {footer}
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/*  GoalCategoryVisual — cohesive photographic strip header for goal cards    */
/* -------------------------------------------------------------------------- */

interface GoalCategoryVisualProps {
  area: GoalAreaKey;
  percent: number;
  deadline?: string;
  lang: 'uz' | 'en';
}

export const GoalCategoryVisual: React.FC<GoalCategoryVisualProps> = ({
  area,
  percent,
  deadline,
  lang,
}) => {
  const cfg = GOAL_AREA_VISUALS[area] ?? GOAL_AREA_VISUALS.personal;
  const asset = VISUAL_ASSETS[cfg.asset];

  return (
    <div className="relative h-20 overflow-hidden bg-[#0B100E] border-b border-white/[0.08]">
      <SmartImage
        src={asset.src}
        alt={lang === 'uz' ? asset.altUz : asset.altEn}
        objectPosition={asset.objectPosition}
        className="!absolute inset-0 w-full h-full"
        imgClassName="scale-[1.04]"
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${cfg.scrimClass}`}
      />
      <div className="relative z-10 h-full px-4 py-3 flex items-end justify-between gap-3">
        <div className="space-y-0.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/[0.12] backdrop-blur-md border border-white/[0.16] text-[10px] font-semibold uppercase tracking-wider text-[#F5F7F5]">
            {lang === 'uz' ? cfg.badgeUz : cfg.badgeEn}
          </span>
          {deadline && (
            <p className="text-[11px] text-[#DCE5DF]/80 tabular-nums">{deadline}</p>
          )}
        </div>
        <span className="text-lg font-bold tabular-nums text-[#34D399] drop-shadow-[0_1px_10px_rgba(0,0,0,0.6)]">
          {percent}%
        </span>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  EmptyStateIllustration — clean minimalist SVG illustrations               */
/* -------------------------------------------------------------------------- */

export type IllustrationKind =
  | 'tasks'
  | 'habits'
  | 'books'
  | 'goals'
  | 'finance'
  | 'notes'
  | 'fitness'
  | 'ai'
  | 'quran'
  | 'media';

const ILLUSTRATION_ICON: Record<IllustrationKind, React.ComponentType<{className?: string}>> = {
  tasks: CheckSquare,
  habits: CalendarCheck,
  books: BookOpen,
  goals: Target,
  finance: Wallet,
  notes: FileText,
  fitness: Dumbbell,
  ai: Sparkles,
  quran: BookOpen,
  media: Film,
};

export const EmptyStateIllustration: React.FC<{
  kind: IllustrationKind;
  size?: 'xs' | 'sm' | 'md';
}> = ({kind, size = 'md'}) => {
  const Icon = ILLUSTRATION_ICON[kind] ?? Compass;
  const dim = size === 'xs' ? 'w-12 h-12' : size === 'sm' ? 'w-16 h-16' : 'w-20 h-20';
  const iconCls = size === 'xs' ? 'w-5 h-5' : size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';

  return (
    <div
      aria-hidden="true"
      className={`relative mx-auto ${dim} flex items-center justify-center shrink-0`}
    >
      <svg viewBox="0 0 96 96" className="w-full h-full">
        <defs>
          <radialGradient id={`mlo-ill-glow-${kind}`} cx="50%" cy="45%" r="50%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="48" cy="48" r="44" fill={`url(#mlo-ill-glow-${kind})`} />
        <circle
          cx="48"
          cy="48"
          r="34"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.16"
          strokeDasharray="4 4"
        />
        <rect
          x="22"
          y="22"
          width="52"
          height="52"
          rx="18"
          className="fill-[var(--lg-surface-elevated)] stroke-[var(--lg-accent-border)]"
          strokeWidth="1.25"
        />
        <circle cx="67" cy="29" r="3" fill="#34D399" fillOpacity="0.7" />
        <circle cx="29" cy="67" r="2" fill="#10B981" fillOpacity="0.45" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-[var(--lg-accent-text)]">
        <Icon className={iconCls} />
      </div>
    </div>
  );
};
