import React, {useMemo, useState} from 'react';

export type MuscleZoneId =
  | 'neck'
  | 'traps'
  | 'shoulders'
  | 'chest'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'lats'
  | 'lower_back'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves';

interface MuscleMeta {
  id: MuscleZoneId;
  uz: string;
  en: string;
  keywords: string[];
}

const MUSCLE_ZONES: MuscleMeta[] = [
  {id: 'neck', uz: 'Boʻyin', en: 'Neck', keywords: ['neck', 'boʻyin', 'boyin', 'cervical']},
  {id: 'traps', uz: 'Trapetsiya / Yuqori orqa', en: 'Traps / Upper Back', keywords: ['trap', 'upper back', 'yuqori orqa', 'rhomboid']},
  {id: 'shoulders', uz: 'Yelka', en: 'Shoulders', keywords: ['shoulder', 'delt', 'yelka']},
  {id: 'chest', uz: 'Koʻkrak', en: 'Chest', keywords: ['chest', 'pec', 'koʻkrak', 'kokrak']},
  {id: 'biceps', uz: 'Bitseps', en: 'Biceps', keywords: ['bicep', 'bitseps']},
  {id: 'triceps', uz: 'Tritseps', en: 'Triceps', keywords: ['tricep', 'tritseps']},
  {id: 'forearms', uz: 'Bilak', en: 'Forearms', keywords: ['forearm', 'grip', 'wrist', 'bilak']},
  {id: 'abs', uz: 'Qorin / Press', en: 'Abs / Core', keywords: ['abs', 'core', 'press', 'qorin']},
  {id: 'obliques', uz: 'Yon mushaklar', en: 'Obliques', keywords: ['oblique', 'side', 'yon']},
  {id: 'lats', uz: 'Orqa (Keng)', en: 'Lats / Back', keywords: ['lat', 'back', 'orqa']},
  {id: 'lower_back', uz: 'Bel', en: 'Lower Back', keywords: ['lower back', 'erector', 'spine', 'bel']},
  {id: 'glutes', uz: 'Dumba', en: 'Glutes', keywords: ['glute', 'hip', 'dumba']},
  {id: 'quads', uz: 'Son oldi', en: 'Quads', keywords: ['quad', 'thigh', 'leg', 'oyoq', 'son']},
  {id: 'hamstrings', uz: 'Son orqasi', en: 'Hamstrings', keywords: ['hamstring', 'posterior', 'son orqa']},
  {id: 'calves', uz: 'Boldir', en: 'Calves', keywords: ['calf', 'calves', 'boldir']},
];

export function resolveMuscleZones(labels: string[]): Set<MuscleZoneId> {
  const matched = new Set<MuscleZoneId>();
  const normalized = labels.map((l) => l.toLowerCase().trim());

  for (const label of normalized) {
    if (!label) continue;
    if (label === 'arms' || label === 'qoʻl') {
      matched.add('biceps');
      matched.add('triceps');
      matched.add('forearms');
      continue;
    }
    if (label === 'full_body' || label === 'full body' || label === 'butun tana') {
      MUSCLE_ZONES.forEach((z) => matched.add(z.id));
      return matched;
    }
    if (label === 'legs' || label === 'oyoqlar') {
      matched.add('quads');
      matched.add('hamstrings');
      matched.add('glutes');
      matched.add('calves');
      continue;
    }
    for (const zone of MUSCLE_ZONES) {
      if (zone.keywords.some((kw) => label.includes(kw))) {
        matched.add(zone.id);
      }
    }
  }
  return matched;
}

interface MuscleAnatomyDiagramProps {
  /** Muscle names or categories (Uzbek or English) from workout plan or exercise item. */
  highlightedGroups?: string[];
  lang: 'uz' | 'en';
  compact?: boolean;
  interactive?: boolean;
  title?: string;
  subtitle?: string;
  onSelectGroup?: (zone: MuscleZoneId) => void;
}

export const MuscleAnatomyDiagram: React.FC<MuscleAnatomyDiagramProps> = ({
  highlightedGroups = [],
  lang,
  compact = false,
  interactive = true,
  title,
  subtitle,
  onSelectGroup,
}) => {
  const [selectedZone, setSelectedZone] = useState<MuscleZoneId | null>(null);

  const activeSet = useMemo(() => {
    const base = resolveMuscleZones(highlightedGroups);
    if (selectedZone) {
      base.add(selectedZone);
    }
    return base;
  }, [highlightedGroups, selectedZone]);

  const handleTap = (zone: MuscleZoneId) => {
    if (!interactive) return;
    setSelectedZone((prev) => (prev === zone ? null : zone));
    onSelectGroup?.(zone);
  };

  const zoneCls = (zone: MuscleZoneId) => {
    const isActive = activeSet.has(zone);
    const isSelected = selectedZone === zone;
    return isActive
      ? isSelected
        ? 'fill-[#34D399] stroke-[#F5F7F5] stroke-[1.1]'
        : 'fill-[#10B981]/85 stroke-[#34D399] stroke-[0.75]'
      : 'fill-slate-400/25 dark:fill-[#1F2D27] stroke-slate-500/40 dark:stroke-white/[0.14] stroke-[0.65] hover:fill-[#10B981]/35';
  };

  const selectedMeta = selectedZone ? MUSCLE_ZONES.find((z) => z.id === selectedZone) : null;
  const activeMetas = MUSCLE_ZONES.filter((z) => activeSet.has(z.id));

  return (
    <div className="glass-surface rounded-[24px] p-4 sm:p-5 space-y-3.5">
      {(title || subtitle) && (
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && (
              <h3 className="text-sm font-semibold text-[var(--lg-text)]">{title}</h3>
            )}
            {subtitle && (
              <p className="text-xs text-[var(--lg-text-secondary)] mt-0.5">{subtitle}</p>
            )}
          </div>
          {selectedMeta && (
            <button
              type="button"
              onClick={() => setSelectedZone(null)}
              className="px-2.5 py-1 rounded-lg bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-[11px] font-semibold text-[var(--lg-accent-text)] cursor-pointer"
            >
              {lang === 'uz' ? selectedMeta.uz : selectedMeta.en} ×
            </button>
          )}
        </div>
      )}

      <div className={`grid ${compact ? 'grid-cols-2 gap-2' : 'grid-cols-2 sm:gap-6 gap-3'} items-center justify-items-center`}>
        {/* FRONT VIEW */}
        <figure className="w-full max-w-[172px] flex flex-col items-center gap-1.5">
          <svg
            viewBox="0 0 140 280"
            role="img"
            aria-label={lang === 'uz' ? 'Old tomondan mushaklar xaritasi' : 'Anterior muscle anatomy diagram'}
            className="w-full h-auto select-none"
          >
            {/* Base silhouette head & neck */}
            <ellipse cx="70" cy="24" rx="13.5" ry="16.5" className="fill-slate-400/20 dark:fill-[#16201B] stroke-slate-500/35 dark:stroke-white/[0.16]" strokeWidth="0.9" />
            <path
              d="M62 39 Q70 43 78 39 L80 51 L60 51 Z"
              onClick={() => handleTap('neck')}
              className={`${zoneCls('neck')} transition-colors cursor-pointer`}
            />
            {/* Traps front */}
            <path
              d="M60 47 L46 57 L60 59 Z M80 47 L94 57 L80 59 Z"
              onClick={() => handleTap('traps')}
              className={`${zoneCls('traps')} transition-colors cursor-pointer`}
            />
            {/* Deltoids */}
            <path
              d="M46 57 C36 58 31 66 31 76 C31 82 36 86 43 85 L47 68 Z M94 57 C104 58 109 66 109 76 C109 82 104 86 97 85 L93 68 Z"
              onClick={() => handleTap('shoulders')}
              className={`${zoneCls('shoulders')} transition-colors cursor-pointer`}
            />
            {/* Chest / Pectorals */}
            <path
              d="M47 59 Q58 56 69 60 L69 83 Q58 87 46 81 Z M93 59 Q82 56 71 60 L71 83 Q82 87 94 81 Z"
              onClick={() => handleTap('chest')}
              className={`${zoneCls('chest')} transition-colors cursor-pointer`}
            />
            {/* Biceps */}
            <path
              d="M32 84 C27 94 27 109 32 119 L40 116 C42 105 42 94 42 86 Z M108 84 C113 94 113 109 108 119 L100 116 C98 105 98 94 98 86 Z"
              onClick={() => handleTap('biceps')}
              className={`${zoneCls('biceps')} transition-colors cursor-pointer`}
            />
            {/* Forearms */}
            <path
              d="M31 121 C25 135 21 151 20 163 L27 164 C31 151 35 136 39 121 Z M109 121 C115 135 119 151 120 163 L113 164 C109 151 105 136 101 121 Z"
              onClick={() => handleTap('forearms')}
              className={`${zoneCls('forearms')} transition-colors cursor-pointer`}
            />
            {/* Hands */}
            <ellipse cx="22.5" cy="171" rx="4.5" ry="7" className="fill-slate-400/18 dark:fill-[#16201B] stroke-slate-500/25 dark:stroke-white/[0.12]" strokeWidth="0.7" />
            <ellipse cx="117.5" cy="171" rx="4.5" ry="7" className="fill-slate-400/18 dark:fill-[#16201B] stroke-slate-500/25 dark:stroke-white/[0.12]" strokeWidth="0.7" />
            {/* Abs (3 paired segments) */}
            <g onClick={() => handleTap('abs')} className="cursor-pointer">
              <rect x="59" y="86" width="10" height="12" rx="3" className={`${zoneCls('abs')} transition-colors`} />
              <rect x="71" y="86" width="10" height="12" rx="3" className={`${zoneCls('abs')} transition-colors`} />
              <rect x="59" y="100" width="10" height="12" rx="3" className={`${zoneCls('abs')} transition-colors`} />
              <rect x="71" y="100" width="10" height="12" rx="3" className={`${zoneCls('abs')} transition-colors`} />
              <rect x="60" y="114" width="9" height="18" rx="3" className={`${zoneCls('abs')} transition-colors`} />
              <rect x="71" y="114" width="9" height="18" rx="3" className={`${zoneCls('abs')} transition-colors`} />
            </g>
            {/* Obliques */}
            <path
              d="M47 85 L57 88 L58 131 L48 124 Z M93 85 L83 88 L82 131 L92 124 Z"
              onClick={() => handleTap('obliques')}
              className={`${zoneCls('obliques')} transition-colors cursor-pointer`}
            />
            {/* Pelvis center */}
            <path d="M51 134 L89 134 L77 154 L63 154 Z" className="fill-slate-400/15 dark:fill-[#16201B] stroke-slate-500/25 dark:stroke-white/[0.12]" strokeWidth="0.6" />
            {/* Quads */}
            <path
              d="M48 137 C43 157 43 183 48 206 L64 205 C67 183 68 162 64 148 Z M92 137 C97 157 97 183 92 206 L76 205 C73 183 72 162 76 148 Z"
              onClick={() => handleTap('quads')}
              className={`${zoneCls('quads')} transition-colors cursor-pointer`}
            />
            {/* Knees */}
            <ellipse cx="56" cy="212" rx="7" ry="6" className="fill-slate-400/18 dark:fill-[#16201B] stroke-slate-500/25 dark:stroke-white/[0.12]" strokeWidth="0.6" />
            <ellipse cx="84" cy="212" rx="7" ry="6" className="fill-slate-400/18 dark:fill-[#16201B] stroke-slate-500/25 dark:stroke-white/[0.12]" strokeWidth="0.6" />
            {/* Calves front */}
            <path
              d="M48 220 C45 235 46 248 51 262 L60 262 C63 248 64 234 62 220 Z M92 220 C95 235 94 248 89 262 L80 262 C77 248 76 234 78 220 Z"
              onClick={() => handleTap('calves')}
              className={`${zoneCls('calves')} transition-colors cursor-pointer`}
            />
            {/* Feet */}
            <path d="M47 265 L62 265 L63 272 L43 272 Z M78 265 L93 265 L97 272 L77 272 Z" className="fill-slate-400/18 dark:fill-[#16201B] stroke-slate-500/25 dark:stroke-white/[0.12]" strokeWidth="0.6" />
          </svg>
          <figcaption className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lg-text-secondary)]">
            {lang === 'uz' ? 'Old tomon' : 'Front'}
          </figcaption>
        </figure>

        {/* BACK VIEW */}
        <figure className="w-full max-w-[172px] flex flex-col items-center gap-1.5">
          <svg
            viewBox="0 0 140 280"
            role="img"
            aria-label={lang === 'uz' ? 'Orqa tomondan mushaklar xaritasi' : 'Posterior muscle anatomy diagram'}
            className="w-full h-auto select-none"
          >
            {/* Head */}
            <ellipse cx="70" cy="24" rx="13.5" ry="16.5" className="fill-slate-400/20 dark:fill-[#16201B] stroke-slate-500/35 dark:stroke-white/[0.16]" strokeWidth="0.9" />
            <path
              d="M62 39 Q70 43 78 39 L80 48 L60 48 Z"
              onClick={() => handleTap('neck')}
              className={`${zoneCls('neck')} transition-colors cursor-pointer`}
            />
            {/* Traps / Upper back */}
            <path
              d="M60 46 L80 46 L94 58 L70 90 L46 58 Z"
              onClick={() => handleTap('traps')}
              className={`${zoneCls('traps')} transition-colors cursor-pointer`}
            />
            {/* Rear delts */}
            <path
              d="M46 58 C36 59 31 66 31 76 C31 82 36 86 43 85 L48 68 Z M94 58 C104 59 109 66 109 76 C109 82 104 86 97 85 L92 68 Z"
              onClick={() => handleTap('shoulders')}
              className={`${zoneCls('shoulders')} transition-colors cursor-pointer`}
            />
            {/* Lats */}
            <path
              d="M46 70 L68 92 L62 118 L48 106 Z M94 70 L72 92 L78 118 L92 106 Z"
              onClick={() => handleTap('lats')}
              className={`${zoneCls('lats')} transition-colors cursor-pointer`}
            />
            {/* Lower back / erectors */}
            <path
              d="M62 96 L78 96 L80 130 L60 130 Z"
              onClick={() => handleTap('lower_back')}
              className={`${zoneCls('lower_back')} transition-colors cursor-pointer`}
            />
            {/* Triceps */}
            <path
              d="M32 85 C27 95 27 110 32 120 L41 117 C43 106 42 95 42 86 Z M108 85 C113 95 113 110 108 120 L99 117 C97 106 98 95 98 86 Z"
              onClick={() => handleTap('triceps')}
              className={`${zoneCls('triceps')} transition-colors cursor-pointer`}
            />
            {/* Forearms */}
            <path
              d="M31 122 C25 135 21 151 20 163 L27 164 C31 151 35 136 39 122 Z M109 122 C115 135 119 151 120 163 L113 164 C109 151 105 136 101 122 Z"
              onClick={() => handleTap('forearms')}
              className={`${zoneCls('forearms')} transition-colors cursor-pointer`}
            />
            <ellipse cx="22.5" cy="171" rx="4.5" ry="7" className="fill-slate-400/18 dark:fill-[#16201B] stroke-slate-500/25 dark:stroke-white/[0.12]" strokeWidth="0.7" />
            <ellipse cx="117.5" cy="171" rx="4.5" ry="7" className="fill-slate-400/18 dark:fill-[#16201B] stroke-slate-500/25 dark:stroke-white/[0.12]" strokeWidth="0.7" />
            {/* Glutes */}
            <path
              d="M47 131 L69 131 L69 158 C57 160 47 156 46 144 Z M93 131 L71 131 L71 158 C83 160 93 156 94 144 Z"
              onClick={() => handleTap('glutes')}
              className={`${zoneCls('glutes')} transition-colors cursor-pointer`}
            />
            {/* Hamstrings */}
            <path
              d="M47 159 C43 175 43 192 48 208 L64 207 C67 190 67 175 64 160 Z M93 159 C97 175 97 192 92 208 L76 207 C73 190 73 175 76 160 Z"
              onClick={() => handleTap('hamstrings')}
              className={`${zoneCls('hamstrings')} transition-colors cursor-pointer`}
            />
            {/* Calves back */}
            <path
              d="M47 215 C43 230 45 247 51 262 L61 262 C64 247 65 230 62 215 Z M93 215 C97 230 95 247 89 262 L79 262 C76 247 75 230 78 215 Z"
              onClick={() => handleTap('calves')}
              className={`${zoneCls('calves')} transition-colors cursor-pointer`}
            />
            {/* Heels */}
            <path d="M47 265 L62 265 L63 272 L43 272 Z M78 265 L93 265 L97 272 L77 272 Z" className="fill-slate-400/18 dark:fill-[#16201B] stroke-slate-500/25 dark:stroke-white/[0.12]" strokeWidth="0.6" />
          </svg>
          <figcaption className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lg-text-secondary)]">
            {lang === 'uz' ? 'Orqa tomon' : 'Back'}
          </figcaption>
        </figure>
      </div>

      {/* Interactive legend of active / tappable muscle groups */}
      {activeMetas.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--lg-border)]">
          {activeMetas.map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => handleTap(z.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                selectedZone === z.id
                  ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                  : 'bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-[var(--lg-accent-text)]'
              }`}
            >
              {lang === 'uz' ? z.uz : z.en}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-[var(--lg-text-muted)] text-center pt-1 border-t border-[var(--lg-border)]">
          {lang === 'uz'
            ? 'Istalgan mushak guruhini bosib koʻring'
            : 'Tap any muscle group to inspect it'}
        </p>
      )}
    </div>
  );
};
