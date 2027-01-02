#!/usr/bin/env node
/**
 * MY LIFE OS — Read-Only Color & Design-Debt Migration Scanner
 * Version: 2.0.0-stage0 (MLO-DS-STAGE-00 — Cinematic Executive Liquid Glass)
 *
 * Guarantees:
 * - Strictly read-only (never writes, formats, or replaces source files)
 * - Zero npm dependencies (Node.js built-ins only: fs, path, crypto)
 * - Context-aware classification across 9 semantic/governance buckets + NEUTRAL_STRUCTURAL
 * - Full CSS color parsing (hex 3/6/8, rgb/rgba, hsl/hsla, oklch, color-mix)
 * - Deterministic sorting, syntax-kind separation, SHA-256 rule/manifest digest
 * - Strict reconciliation guarantee: unreconciledDelta === 0
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SCANNER_VERSION = '2.0.0-stage0';
const ROOT = process.cwd();
const INCLUDED_EXTENSIONS = new Set(['.ts', '.tsx', '.css']);
const EXPLICIT_ROOT_FILES = ['index.html'];
const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  'dev-dist',
  'docs',
  'tests',
  '.git',
  '.github',
  '.aistudio',
  'android-integration',
]);

const STATIC_SVG_ASSETS = ['public/icon.svg'];
const STATIC_RASTER_ASSETS = [
  'public/pwa-192x192.png',
  'public/pwa-512x512.png',
  'public/pwa-maskable-512x512.png',
  'public/apple-touch-icon.png',
];

const RULES = {
  version: SCANNER_VERSION,
  includedExtensions: [...INCLUDED_EXTENSIONS].sort(),
  explicitRootFiles: [...EXPLICIT_ROOT_FILES].sort(),
  excludedDirs: [...EXCLUDED_DIRS].sort(),
  // Legacy emerald brand hues flagged when outside semantic/domain contexts
  legacyEmeraldHex: [
    '#10b981', '#059669', '#047857', '#065f46', '#064e3b',
    '#34d399', '#6ee7b7', '#a7f3d0', '#d1fae5', '#ecfdf5',
    '#22c55e', '#16a34a', '#15803d', '#166534', '#4ade80',
    '#14b8a6', '#0d9488', '#0f766e', '#115e59', '#2dd4bf',
  ],
  // Current Electric Blue dominant brand hues prohibited as primary identity
  legacyElectricBlueHex: [
    '#0a6cff', '#005ae6', '#0049bd', '#0054d1', '#1272f5',
    '#2f8fff', '#3b9aff', '#4ba6ff', '#38bdf8', '#7dd3fc',
    '#dfeeff', '#e0eeff',
  ],
  legacyMintNeutralHex: [
    '#080b0a', '#041a12', '#0a1712', '#0c1511', '#101613',
    '#151d19', '#1b2520', '#142019', '#526158', '#647269',
    '#748078', '#849188', '#a7b3ac', '#dce5df', '#e6eee9',
    '#eaf0ec', '#f4f7f5', '#f5f7f5', '#f8fbf9',
  ],
  approvedNeutralHex: [
    '#171a20', '#1c2027', '#12151a', '#1f242c', '#262c36',
    '#aab4c3', '#8a96a8', '#5e6570', '#6d788a', '#f3f4f6',
    '#e9ecf1', '#e2e6ee', '#ffffff', '#000000', '#fff', '#000',
    '#495262', '#596375', '#636d7e', '#8e97a6', '#d9dee7',
    '#bfc7d5', '#757f90', '#e8f1ff', '#dce8ff', '#070b14',
    '#0d1528', '#101b33', '#172542', '#142a4d', '#0b1220',
    '#28354a', '#42526b', '#50617c', '#7d8da6', '#f8fbff',
    '#d4e2f7', '#abc0de', '#96adc9',
  ],
  semanticSuccessHex: ['#266a52', '#e6f0ec', '#6ea88f', '#1f302c', '#0f7655'],
  semanticWarningHex: ['#8f5b12', '#f6eee0', '#d9b166', '#302a1e', '#9a5b08', '#f59e0b'],
  semanticDangerHex: ['#a63038', '#f6e7e8', '#d9777b', '#322126', '#8e272e', '#9e3239', '#872a30', '#c62839', '#d92d44', '#be1e34', '#fb5a70', '#ef4444'],
  domainCoverPaths: ['src/lib/libraryUtils.ts', 'src/components/books/BookCover.tsx'],
  domainQuranIslamicPaths: [
    'src/components/media/QuranPlayerView.tsx',
    'src/components/media/QuranDownloadsPanel.tsx',
    'src/components/media/QuranProgressPanel.tsx',
    'src/components/IslamicSection.tsx',
    'src/components/QazaTrackerView.tsx',
  ],
  domainNutritionPaths: [
    'src/components/NutritionView.tsx',
    'src/components/fitness/FitnessNutrition.tsx',
  ],
  domainAnatomyPaths: ['src/components/visuals/MuscleAnatomyDiagram.tsx'],
  chartPaths: [
    'src/components/StatsView.tsx',
    'src/components/TimeAuditView.tsx',
    'src/components/FinanceView.tsx',
    'src/components/books/BooksStatsPanel.tsx',
    'src/components/ilm/IlmAnalytics.tsx',
  ],
  moduleIdentityPaths: ['src/lib/visualAssets.ts'],
};

const LEGACY_EMERALD_HEX_SET = new Set(RULES.legacyEmeraldHex);
const LEGACY_ELECTRIC_BLUE_HEX_SET = new Set(RULES.legacyElectricBlueHex);
const LEGACY_MINT_HEX_SET = new Set(RULES.legacyMintNeutralHex);
const APPROVED_NEUTRAL_HEX_SET = new Set(RULES.approvedNeutralHex);
const SEMANTIC_SUCCESS_HEX_SET = new Set(RULES.semanticSuccessHex);
const SEMANTIC_WARNING_HEX_SET = new Set(RULES.semanticWarningHex);
const SEMANTIC_DANGER_HEX_SET = new Set(RULES.semanticDangerHex);
const DOMAIN_COVER_PATHS = new Set(RULES.domainCoverPaths);
const DOMAIN_QURAN_PATHS = new Set(RULES.domainQuranIslamicPaths);
const DOMAIN_NUTRITION_PATHS = new Set(RULES.domainNutritionPaths);
const DOMAIN_ANATOMY_PATHS = new Set(RULES.domainAnatomyPaths);
const CHART_PATHS = new Set(RULES.chartPaths);
const MODULE_IDENTITY_PATHS = new Set(RULES.moduleIdentityPaths);

const RX_SUCCESS_CTX = /\b(positive|income|completed?|success(?:ful)?|paid|saved|streak|done|earned|healthy|unlocked|passed|correct|online|synced|verified|active|approved|mastered|goal[-_\s]?met)\b/i;
const RX_WARNING_CTX = /\b(warn(?:ing)?|caution|pending|paused|late|due|stale|offline|draft|review|medium|moderate|conflict|limit|expir|partial)\b/i;
const RX_DANGER_CTX = /\b(danger|error|fail(?:ed|ure)?|delete|remove|destructive|overdue|expense|missed|blocked|critical|invalid|rejected|alert|risk|reset|cancel|wrong|incorrect|unsafe|violation|urgent|high[-_\s]?priority)\b/i;
const RX_CHART_CTX = /\b(chart|series|axis|grid|bar|slice|legend|rechart|strokeDash|dataset|metric|plot|sparkline|graph|barFill)\b|--lg-chart/i;
const RX_DECOR_CTX = /\b(--lg-ambient|--lg-specular|--lg-lens|--lg-droplet|--lg-wallpaper-veil|--lg-shadow|--lg-border|glow|shimmer|sheen|aurora|prism|backdrop|radial-gradient|linear-gradient|conic-gradient)\b/i;
const RX_BRAND_CTA_CTX = /\b(--lg-accent|primary|hero-cta|brand|active\s*tab|sub\s*===|selected)\b/i;

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function collectFiles(dirAbs, out) {
  if (!fs.existsSync(dirAbs)) return;
  const entries = fs.readdirSync(dirAbs, {withFileTypes: true});
  for (const entry of entries) {
    const abs = path.join(dirAbs, entry.name);
    const rel = toPosix(path.relative(ROOT, abs));
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      collectFiles(abs, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (INCLUDED_EXTENSIONS.has(ext)) {
        out.push(rel);
      }
    }
  }
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return {h: 0, s: 0, l};
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  switch (max) {
    case rn: h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6; break;
    case gn: h = ((bn - rn) / d + 2) / 6; break;
    default: h = ((rn - gn) / d + 4) / 6; break;
  }
  return {h: Math.round(h * 360), s, l};
}

function isNearElectricBlueRgb(r, g, b) {
  // Matches #0a6cff (10,108,255), #2f8fff (47,143,255), #3b9aff (59,154,255), #4ba6ff (75,166,255), #38bdf8 (56,189,248), #0e74f4 (14,116,244), #7dd3fc (125,211,252)
  return b >= 220 && g >= 90 && r <= 130 && b - r >= 110;
}

function isNearNeutralRgb(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const spread = max - min;
  if (spread <= 18) return true;
  // Cool neutral slate / ice-white glass tints (very common in Liquid Glass shadows/veils)
  const {h, s, l} = rgbToHsl(r, g, b);
  if (h >= 200 && h <= 235 && (s <= 0.45 || l <= 0.16 || l >= 0.90)) return true;
  return false;
}

function classifyCssVar(varName, relPath) {
  if (varName.startsWith('--lg-chart')) return {bucket: 'CHART_COLOR', rule: 'chart-token'};
  if (varName.startsWith('--lg-success')) return {bucket: 'SEMANTIC_SUCCESS', rule: 'semantic-success-token'};
  if (varName.startsWith('--lg-warning')) return {bucket: 'SEMANTIC_WARNING', rule: 'semantic-warning-token'};
  if (varName.startsWith('--lg-danger')) return {bucket: 'SEMANTIC_DANGER', rule: 'semantic-danger-token'};
  if (/^--lg-(ambient|specular|lens|droplet|wallpaper-veil)/.test(varName)) {
    return {bucket: 'DECORATIVE', rule: 'atmospheric-or-specular-token'};
  }
  if (/^--(lg-accent|color-os-accent)/.test(varName)) {
    return {bucket: 'LEGACY_BRAND', rule: 'legacy-electric-blue-accent-token'};
  }
  if (MODULE_IDENTITY_PATHS.has(relPath)) {
    return {bucket: 'MODULE_IDENTITY', rule: 'module-identity-token'};
  }
  return {bucket: 'NEUTRAL_STRUCTURAL', rule: 'structural-token'};
}

function classifyHex(raw, relPath, lineText) {
  const lower = raw.toLowerCase();

  if (RX_CHART_CTX.test(lineText)) {
    return {bucket: 'CHART_COLOR', confidence: 'high', allowlistRuleId: 'chart-context-hex'};
  }
  if (SEMANTIC_SUCCESS_HEX_SET.has(lower)) {
    return {bucket: 'SEMANTIC_SUCCESS', confidence: 'high', allowlistRuleId: 'approved-semantic-success-hex'};
  }
  if (SEMANTIC_WARNING_HEX_SET.has(lower)) {
    return {bucket: 'SEMANTIC_WARNING', confidence: 'high', allowlistRuleId: 'approved-semantic-warning-hex'};
  }
  if (SEMANTIC_DANGER_HEX_SET.has(lower)) {
    return {bucket: 'SEMANTIC_DANGER', confidence: 'high', allowlistRuleId: 'approved-semantic-danger-hex'};
  }
  if (DOMAIN_COVER_PATHS.has(relPath)) {
    return {bucket: 'DOMAIN_SPECIFIC', confidence: 'high', allowlistRuleId: 'domain-library-cover-swatch'};
  }
  if (DOMAIN_ANATOMY_PATHS.has(relPath)) {
    return {bucket: 'DOMAIN_SPECIFIC', confidence: 'high', allowlistRuleId: 'domain-muscle-anatomy-svg'};
  }
  if (LEGACY_ELECTRIC_BLUE_HEX_SET.has(lower)) {
    return {bucket: 'LEGACY_BRAND', confidence: 'high', allowlistRuleId: 'legacy-electric-blue-hex'};
  }
  if (APPROVED_NEUTRAL_HEX_SET.has(lower)) {
    return {bucket: 'NEUTRAL_STRUCTURAL', confidence: 'high', allowlistRuleId: 'approved-neutral-hex'};
  }
  if (MODULE_IDENTITY_PATHS.has(relPath)) {
    return {bucket: 'MODULE_IDENTITY', confidence: 'review', allowlistRuleId: 'visual-assets-hero-scrim'};
  }
  if (LEGACY_MINT_HEX_SET.has(lower)) {
    return {bucket: 'NEUTRAL_STRUCTURAL', confidence: 'high', allowlistRuleId: 'legacy-mint-neutral-residue'};
  }
  if (LEGACY_EMERALD_HEX_SET.has(lower)) {
    if (DOMAIN_QURAN_PATHS.has(relPath) && !RX_BRAND_CTA_CTX.test(lineText)) {
      return {bucket: 'DOMAIN_SPECIFIC', confidence: 'review', allowlistRuleId: 'domain-quran-islamic-hex'};
    }
    if (DOMAIN_NUTRITION_PATHS.has(relPath) && !/bg-emerald-600|button/i.test(lineText)) {
      return {bucket: 'DOMAIN_SPECIFIC', confidence: 'review', allowlistRuleId: 'domain-nutrition-hex'};
    }
    if (RX_SUCCESS_CTX.test(lineText) && !RX_BRAND_CTA_CTX.test(lineText)) {
      return {bucket: 'SEMANTIC_SUCCESS', confidence: 'review', allowlistRuleId: 'semantic-success-emerald-hex'};
    }
    return {bucket: 'LEGACY_BRAND', confidence: 'high', allowlistRuleId: 'legacy-emerald-hex'};
  }
  return {bucket: 'UNKNOWN_OR_SUSPICIOUS', confidence: 'review', allowlistRuleId: 'unclassified-hex'};
}

function classifyColorFunction(raw, relPath, lineText) {
  const lower = raw.toLowerCase();

  // Check CSS var-driven declarations on the same line first
  if (RX_CHART_CTX.test(lineText)) {
    return {bucket: 'CHART_COLOR', confidence: 'high', allowlistRuleId: 'chart-color-fn'};
  }
  if (/--lg-success/.test(lineText)) {
    return {bucket: 'SEMANTIC_SUCCESS', confidence: 'high', allowlistRuleId: 'semantic-success-fn'};
  }
  if (/--lg-warning/.test(lineText)) {
    return {bucket: 'SEMANTIC_WARNING', confidence: 'high', allowlistRuleId: 'semantic-warning-fn'};
  }
  if (/--lg-danger/.test(lineText)) {
    return {bucket: 'SEMANTIC_DANGER', confidence: 'high', allowlistRuleId: 'semantic-danger-fn'};
  }

  // Parse rgb/rgba literals directly
  const rgbMatch = lower.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);

    if (isNearNeutralRgb(r, g, b)) {
      if (/--lg-(specular|lens|droplet|wallpaper-veil)/.test(lineText)) {
        return {bucket: 'DECORATIVE', confidence: 'high', allowlistRuleId: 'glass-sheen-or-veil-rgba'};
      }
      return {bucket: 'NEUTRAL_STRUCTURAL', confidence: 'high', allowlistRuleId: 'neutral-glass-or-shadow-rgba'};
    }
    if (isNearElectricBlueRgb(r, g, b)) {
      if (/--lg-ambient/.test(lineText)) {
        return {bucket: 'DECORATIVE', confidence: 'high', allowlistRuleId: 'ambient-blue-glow-rgba'};
      }
      return {bucket: 'LEGACY_BRAND', confidence: 'high', allowlistRuleId: 'legacy-electric-blue-rgba'};
    }
    const {h, s} = rgbToHsl(r, g, b);
    if (s >= 0.25) {
      if (h >= 120 && h <= 178) {
        if (DOMAIN_QURAN_PATHS.has(relPath)) {
          return {bucket: 'DOMAIN_SPECIFIC', confidence: 'review', allowlistRuleId: 'domain-quran-green-rgba'};
        }
        if (RX_SUCCESS_CTX.test(lineText)) {
          return {bucket: 'SEMANTIC_SUCCESS', confidence: 'review', allowlistRuleId: 'semantic-success-rgba'};
        }
        return {bucket: 'LEGACY_BRAND', confidence: 'review', allowlistRuleId: 'legacy-emerald-rgba'};
      }
      if (h >= 25 && h <= 58 && RX_WARNING_CTX.test(lineText)) {
        return {bucket: 'SEMANTIC_WARNING', confidence: 'review', allowlistRuleId: 'semantic-warning-rgba'};
      }
      if ((h >= 340 || h <= 15) && RX_DANGER_CTX.test(lineText)) {
        return {bucket: 'SEMANTIC_DANGER', confidence: 'review', allowlistRuleId: 'semantic-danger-rgba'};
      }
      if (RX_DECOR_CTX.test(lineText) || /hero-ambient/.test(lineText)) {
        return {bucket: 'DECORATIVE', confidence: 'review', allowlistRuleId: 'decorative-gradient-rgba'};
      }
    }
    return {bucket: 'UNKNOWN_OR_SUSPICIOUS', confidence: 'review', allowlistRuleId: 'unclassified-rgba'};
  }

  // oklch() / color-mix() / hsla() require manual/computed verification
  if (/^(oklch|color-mix|hsla?)\(/.test(lower)) {
    return {bucket: 'UNKNOWN_OR_SUSPICIOUS', confidence: 'review', allowlistRuleId: 'modern-color-fn-review'};
  }
  return {bucket: 'UNKNOWN_OR_SUSPICIOUS', confidence: 'review', allowlistRuleId: 'unparsed-color-fn'};
}

function classifyTailwind(raw, relPath, lineText) {
  // Neutrals first
  if (/-(slate|gray|zinc|neutral|stone)-/.test(raw)) {
    return {bucket: 'NEUTRAL_STRUCTURAL', confidence: 'high', allowlistRuleId: 'neutral-tailwind'};
  }

  // Chart context
  if (CHART_PATHS.has(relPath) && RX_CHART_CTX.test(lineText)) {
    return {bucket: 'CHART_COLOR', confidence: 'review', allowlistRuleId: 'chart-series-tailwind'};
  }

  // Domain-specific paths
  if (DOMAIN_COVER_PATHS.has(relPath)) {
    return {bucket: 'DOMAIN_SPECIFIC', confidence: 'high', allowlistRuleId: 'domain-library-cover-tw'};
  }
  if (DOMAIN_ANATOMY_PATHS.has(relPath)) {
    return {bucket: 'DOMAIN_SPECIFIC', confidence: 'high', allowlistRuleId: 'domain-anatomy-tw'};
  }

  // Greens / Emerald / Teal
  if (/-(emerald|green|teal)-\d{2,3}/.test(raw)) {
    // Explicit active-tab/button brand clash in NutritionView stays flagged as LEGACY_BRAND
    if (relPath === 'src/components/NutritionView.tsx' && /bg-emerald-600/.test(raw)) {
      return {bucket: 'LEGACY_BRAND', confidence: 'high', allowlistRuleId: 'legacy-emerald-active-tab-clash'};
    }
    if (DOMAIN_QURAN_PATHS.has(relPath) && !RX_BRAND_CTA_CTX.test(lineText)) {
      return {bucket: 'DOMAIN_SPECIFIC', confidence: 'review', allowlistRuleId: 'domain-quran-islamic-tw'};
    }
    if (DOMAIN_NUTRITION_PATHS.has(relPath) && !/bg-emerald-600/.test(raw)) {
      return {bucket: 'DOMAIN_SPECIFIC', confidence: 'review', allowlistRuleId: 'domain-nutrition-botanical-tw'};
    }
    if (RX_SUCCESS_CTX.test(lineText) && !RX_BRAND_CTA_CTX.test(lineText)) {
      return {bucket: 'SEMANTIC_SUCCESS', confidence: 'review', allowlistRuleId: 'semantic-success-context-tw'};
    }
    if (RX_BRAND_CTA_CTX.test(lineText) && /emerald|green/.test(raw)) {
      return {bucket: 'LEGACY_BRAND', confidence: 'high', allowlistRuleId: 'legacy-emerald-brand-or-cta-tw'};
    }
    return {bucket: 'LEGACY_BRAND', confidence: 'high', allowlistRuleId: 'legacy-emerald-tw'};
  }

  // Warning hues (amber/yellow/orange)
  if (/-(amber|yellow|orange)-\d{2,3}/.test(raw)) {
    if (RX_WARNING_CTX.test(lineText)) {
      return {bucket: 'SEMANTIC_WARNING', confidence: 'high', allowlistRuleId: 'semantic-warning-tw'};
    }
    if (RX_DECOR_CTX.test(lineText)) {
      return {bucket: 'DECORATIVE', confidence: 'review', allowlistRuleId: 'decorative-warm-tw'};
    }
    return {bucket: 'MODULE_IDENTITY', confidence: 'review', allowlistRuleId: 'accent-warm-review-tw'};
  }

  // Danger hues (rose/red)
  if (/-(rose|red)-\d{2,3}/.test(raw)) {
    if (RX_DANGER_CTX.test(lineText)) {
      return {bucket: 'SEMANTIC_DANGER', confidence: 'high', allowlistRuleId: 'semantic-danger-tw'};
    }
    return {bucket: 'MODULE_IDENTITY', confidence: 'review', allowlistRuleId: 'accent-rose-review-tw'};
  }

  // Blue / Sky / Cyan
  if (/-(blue|sky|cyan)-\d{2,3}/.test(raw)) {
    if (/-(blue|sky)-(400|500|600)\b/.test(raw) && RX_BRAND_CTA_CTX.test(lineText)) {
      return {bucket: 'LEGACY_BRAND', confidence: 'high', allowlistRuleId: 'legacy-electric-blue-tw'};
    }
    if (/hydration|water/i.test(lineText)) {
      return {bucket: 'DOMAIN_SPECIFIC', confidence: 'review', allowlistRuleId: 'domain-hydration-tw'};
    }
    return {bucket: 'MODULE_IDENTITY', confidence: 'review', allowlistRuleId: 'cool-accent-review-tw'};
  }

  // Indigo / Violet / Purple / Fuchsia / Pink
  if (/-(indigo|violet|purple|fuchsia|pink)-\d{2,3}/.test(raw)) {
    if (RX_DECOR_CTX.test(lineText)) {
      return {bucket: 'DECORATIVE', confidence: 'review', allowlistRuleId: 'decorative-prism-tw'};
    }
    return {bucket: 'MODULE_IDENTITY', confidence: 'review', allowlistRuleId: 'module-accent-family-tw'};
  }

  return {bucket: 'UNKNOWN_OR_SUSPICIOUS', confidence: 'review', allowlistRuleId: 'unclassified-tw'};
}

const RX_CSS_VAR_DECL = /(--(?:lg|color-os|os)-[a-z0-9-]+)\s*:/gi;
const RX_CSS_VAR_REF = /var\((--(?:lg|color-os|os)-[a-z0-9-]+)\)/gi;
const RX_HEX = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;
const RX_COLOR_FN = /\b(?:rgba?|hsla?|oklch|color-mix)\([^)]+\)/gi;
const RX_TW_COLOR = /\b(?:bg|text|border|ring|from|via|to|stroke|fill|shadow|accent|decoration|outline)-(?:emerald|green|teal|blue|sky|cyan|indigo|violet|purple|fuchsia|pink|amber|yellow|orange|rose|red|slate|gray|zinc|neutral|stone)-\d{2,3}(?:\/\d+)?\b/g;
const RX_DYNAMIC_TW = /`[^`]*\$\{[^}]+\}[^`]*(?:bg-|text-|border-|ring-|emerald|green|teal|blue|amber|rose|violet)[^`]*`/g;
const RX_INLINE_STYLE = /style=\{\{([^}]+)\}\}/g;
const RX_MICRO_TEXT = /\btext-\[(?:[0-9]|10)(?:\.\d+)?px\]/g;
const RX_RAW_IMG = /<img\b/g;
const RX_LEGACY_HELPERS = /\b(inputCls|primaryBtnCls|secondaryBtnCls)\b/g;
const RX_RAW_CONTROLS = /<(button|input|select)\b/g;
const RX_LEGACY_CARD = /<Card\b/g;
const RX_DEAD_CSS = /\b(glass-panel|ilm-hero-ambient|mb-safe|pt-safe|lg-refract-lens)\b/g;

function scanFile(relPath, hits, syntaxCounts, bucketCounts, legacyCounts, legacyBrandBreakdown) {
  const abs = path.join(ROOT, relPath);
  const content = fs.readFileSync(abs, 'utf8');
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;
    const snippet = line.trim().slice(0, 140);

    // 1. CSS custom property declarations
    for (const m of line.matchAll(RX_CSS_VAR_DECL)) {
      syntaxCounts.cssVarDeclaration++;
      const cls = classifyCssVar(m[1], relPath);
      bucketCounts[cls.bucket]++;
      if (cls.bucket === 'LEGACY_BRAND') legacyBrandBreakdown.electricBlue++;
      hits.push({
        file: relPath,
        line: lineNum,
        column: (m.index ?? 0) + 1,
        syntaxKind: 'cssVarDeclaration',
        rawMatch: m[1],
        bucket: cls.bucket,
        confidence: 'high',
        allowlistRuleId: cls.rule,
        lineSnippet: snippet,
      });
    }

    // 2. CSS custom property references
    for (const m of line.matchAll(RX_CSS_VAR_REF)) {
      syntaxCounts.cssVarReference++;
      const cls = classifyCssVar(m[1], relPath);
      bucketCounts[cls.bucket]++;
      if (cls.bucket === 'LEGACY_BRAND') legacyBrandBreakdown.electricBlue++;
    }

    // 3. Tailwind color utilities
    for (const m of line.matchAll(RX_TW_COLOR)) {
      syntaxCounts.tailwindClass++;
      const cls = classifyTailwind(m[0], relPath, line);
      bucketCounts[cls.bucket]++;
      if (cls.bucket === 'LEGACY_BRAND') {
        if (cls.allowlistRuleId.includes('blue')) legacyBrandBreakdown.electricBlue++;
        else legacyBrandBreakdown.emerald++;
      }
      hits.push({
        file: relPath,
        line: lineNum,
        column: (m.index ?? 0) + 1,
        syntaxKind: 'tailwindClass',
        rawMatch: m[0],
        bucket: cls.bucket,
        confidence: cls.confidence,
        allowlistRuleId: cls.allowlistRuleId,
        lineSnippet: snippet,
      });
    }

    // 4. Raw HEX literals
    for (const m of line.matchAll(RX_HEX)) {
      const raw = m[0];
      syntaxCounts.hexLiteral++;
      const cls = classifyHex(raw, relPath, line);
      bucketCounts[cls.bucket]++;
      if (cls.bucket === 'LEGACY_BRAND') {
        if (cls.allowlistRuleId.includes('blue')) legacyBrandBreakdown.electricBlue++;
        else legacyBrandBreakdown.emerald++;
      }
      hits.push({
        file: relPath,
        line: lineNum,
        column: (m.index ?? 0) + 1,
        syntaxKind: 'hexLiteral',
        rawMatch: raw,
        bucket: cls.bucket,
        confidence: cls.confidence,
        allowlistRuleId: cls.allowlistRuleId,
        lineSnippet: snippet,
      });
    }

    // 5. RGB / HSL / oklch / color-mix literals
    for (const m of line.matchAll(RX_COLOR_FN)) {
      syntaxCounts.colorFunction++;
      const cls = classifyColorFunction(m[0], relPath, line);
      bucketCounts[cls.bucket]++;
      if (cls.bucket === 'LEGACY_BRAND') {
        if (cls.allowlistRuleId.includes('blue')) legacyBrandBreakdown.electricBlue++;
        else legacyBrandBreakdown.emerald++;
      }
      hits.push({
        file: relPath,
        line: lineNum,
        column: (m.index ?? 0) + 1,
        syntaxKind: 'colorFunction',
        rawMatch: m[0],
        bucket: cls.bucket,
        confidence: cls.confidence,
        allowlistRuleId: cls.allowlistRuleId,
        lineSnippet: snippet,
      });
    }

    // 6. Dynamic template-string Tailwind classes (review queue)
    for (const m of line.matchAll(RX_DYNAMIC_TW)) {
      syntaxCounts.dynamicTailwindTemplate++;
      bucketCounts.UNKNOWN_OR_SUSPICIOUS++;
      hits.push({
        file: relPath,
        line: lineNum,
        column: (m.index ?? 0) + 1,
        syntaxKind: 'dynamicTailwindTemplate',
        rawMatch: m[0],
        bucket: 'UNKNOWN_OR_SUSPICIOUS',
        confidence: 'review',
        allowlistRuleId: 'dynamic-template-string',
        lineSnippet: snippet,
      });
    }

    // 7. Inline style objects
    for (const m of line.matchAll(RX_INLINE_STYLE)) {
      syntaxCounts.inlineStyleObject++;
      if (/#[0-9a-fA-F]{3,8}|rgb|hsl|oklch|color-mix|emerald|green|teal|var\(--|\b(?:background(?:Color)?|borderColor|fill|stroke|color)\s*:/i.test(m[1])) {
        hits.push({
          file: relPath,
          line: lineNum,
          column: (m.index ?? 0) + 1,
          syntaxKind: 'inlineStyleObject',
          rawMatch: m[0].slice(0, 80),
          bucket: 'UNKNOWN_OR_SUSPICIOUS',
          confidence: 'review',
          allowlistRuleId: 'inline-style-color-review',
          lineSnippet: snippet,
        });
        bucketCounts.UNKNOWN_OR_SUSPICIOUS++;
      } else {
        legacyCounts.nonColorInlineStyleExcluded++;
      }
    }

    // Legacy component & hygiene counts
    for (const _ of line.matchAll(RX_MICRO_TEXT)) legacyCounts.microTextUnder11px++;
    for (const _ of line.matchAll(RX_RAW_IMG)) legacyCounts.rawImgTags++;
    for (const m of line.matchAll(RX_LEGACY_HELPERS)) legacyCounts[m[1]]++;
    for (const m of line.matchAll(RX_RAW_CONTROLS)) {
      if (m[1] === 'button') legacyCounts.rawButton++;
      else if (m[1] === 'input') legacyCounts.rawInput++;
      else if (m[1] === 'select') legacyCounts.rawSelect++;
    }
    for (const _ of line.matchAll(RX_LEGACY_CARD)) legacyCounts.legacyCard++;
    for (const m of line.matchAll(RX_DEAD_CSS)) legacyCounts.candidateDeadCss[m[1]] = (legacyCounts.candidateDeadCss[m[1]] || 0) + 1;
  }
}

function scanStaticAssets() {
  const svgReport = [];
  for (const rel of STATIC_SVG_ASSETS) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      svgReport.push({file: rel, exists: false, hexMatches: []});
      continue;
    }
    const text = fs.readFileSync(abs, 'utf8');
    const hexMatches = [...text.matchAll(RX_HEX)].map((m) => m[0].toLowerCase());
    svgReport.push({
      file: rel,
      exists: true,
      hexMatches,
      hasLegacyEmerald: hexMatches.some((h) => LEGACY_EMERALD_HEX_SET.has(h) || LEGACY_MINT_HEX_SET.has(h)),
      note: 'Separate static asset check — not counted in src/ totals.',
    });
  }
  const rasterReport = STATIC_RASTER_ASSETS.map((rel) => ({
    file: rel,
    exists: fs.existsSync(path.join(ROOT, rel)),
    status: 'MANUAL_VISUAL_REVIEW_REQUIRED',
  }));
  return {svgAssets: svgReport, rasterAssets: rasterReport};
}

function main() {
  const files = [];
  collectFiles(path.join(ROOT, 'src'), files);
  for (const f of EXPLICIT_ROOT_FILES) {
    if (fs.existsSync(path.join(ROOT, f))) files.push(f);
  }
  files.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const digestPayload = JSON.stringify({rules: RULES, files});
  const ruleAndManifestSha256 = crypto.createHash('sha256').update(digestPayload).digest('hex');

  const hits = [];
  const syntaxCounts = {
    cssVarDeclaration: 0,
    cssVarReference: 0,
    tailwindClass: 0,
    hexLiteral: 0,
    colorFunction: 0,
    dynamicTailwindTemplate: 0,
    inlineStyleObject: 0,
  };
  const bucketCounts = {
    LEGACY_BRAND: 0,
    SEMANTIC_SUCCESS: 0,
    SEMANTIC_WARNING: 0,
    SEMANTIC_DANGER: 0,
    MODULE_IDENTITY: 0,
    DOMAIN_SPECIFIC: 0,
    CHART_COLOR: 0,
    DECORATIVE: 0,
    NEUTRAL_STRUCTURAL: 0,
    UNKNOWN_OR_SUSPICIOUS: 0,
  };
  const legacyBrandBreakdown = {
    emerald: 0,
    electricBlue: 0,
  };
  const legacyCounts = {
    microTextUnder11px: 0,
    rawImgTags: 0,
    inputCls: 0,
    primaryBtnCls: 0,
    secondaryBtnCls: 0,
    rawButton: 0,
    rawInput: 0,
    rawSelect: 0,
    legacyCard: 0,
    nonColorInlineStyleExcluded: 0,
    candidateDeadCss: {},
  };

  for (const rel of files) {
    scanFile(rel, hits, syntaxCounts, bucketCounts, legacyCounts, legacyBrandBreakdown);
  }

  const perFileLegacy = new Map();
  for (const h of hits) {
    if (h.bucket === 'LEGACY_BRAND') {
      perFileLegacy.set(h.file, (perFileLegacy.get(h.file) || 0) + 1);
    }
  }
  const topLegacyBrandFiles = [...perFileLegacy.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([file, count]) => ({file, count}));

  const syntaxCountsTotal = Object.values(syntaxCounts).reduce((a, b) => a + b, 0);
  const bucketCountsTotal = Object.values(bucketCounts).reduce((a, b) => a + b, 0);
  const excludedNonColorInline = legacyCounts.nonColorInlineStyleExcluded;
  const unreconciledDelta = syntaxCountsTotal - (bucketCountsTotal + excludedNonColorInline);

  const report = {
    scannerVersion: SCANNER_VERSION,
    nodeVersion: process.version,
    readOnly: true,
    fileCount: files.length,
    ruleAndManifestSha256,
    syntaxCounts,
    bucketCounts,
    legacyBrandBreakdown,
    reconciliation: {
      syntaxCountsTotal,
      bucketCountsTotal,
      excludedNonColorInline,
      unreconciledDelta,
      note: 'cssVarReference entries are classified in bucketCounts without duplicating full hit records.',
    },
    legacyCounts,
    topLegacyBrandFiles,
    staticAssets: scanStaticAssets(),
    limitations: [
      'Static regex scans cannot resolve dynamic Tailwind template concatenation (routed to UNKNOWN_OR_SUSPICIOUS).',
      'cssVarReference matches inside dynamicTailwindTemplate strings are counted in both syntax kinds (overlap).',
      'Context regexes inspect the current source line only; multi-line JSX semantic contexts may require manual review.',
      'oklch(), color-mix(), and hsla() literals remain routed to UNKNOWN_OR_SUSPICIOUS until visually verified.',
      'Expanded Tailwind palette (amber/yellow/orange/rose/red/violet/purple/fuchsia/pink) increases total syntax counts relative to v1.0.0-phase1.',
      'Zero scanner violations is necessary but NOT sufficient for WCAG 2.2 AA or visual sign-off.',
    ],
  };

  const jsonMode = process.argv.includes('--json');
  const includeHits = process.argv.includes('--hits');
  if (jsonMode) {
    console.log(JSON.stringify(includeHits ? {...report, hits} : report, null, 2));
    return;
  }

  console.log(`MY LIFE OS Color Migration Scanner v${SCANNER_VERSION} (Node ${process.version})`);
  console.log(`Files scanned: ${report.fileCount} (src/**/*.{ts,tsx,css} + index.html)`);
  console.log(`SHA-256 (rules+manifest): ${ruleAndManifestSha256}`);
  console.log('\nSyntax-kind counts (separated):');
  for (const [k, v] of Object.entries(syntaxCounts)) {
    console.log(`  ${k}: ${v}`);
  }
  console.log('\nClassification buckets (9 governance categories + NEUTRAL_STRUCTURAL):');
  for (const [k, v] of Object.entries(bucketCounts)) {
    console.log(`  ${k}: ${v}`);
  }
  console.log('\nLEGACY_BRAND breakdown (hits only + cssVarReference):');
  console.log(`  emerald: ${legacyBrandBreakdown.emerald}`);
  console.log(`  electricBlue: ${legacyBrandBreakdown.electricBlue}`);
  console.log('\nReconciliation:');
  console.log(`  syntaxCountsTotal: ${syntaxCountsTotal}`);
  console.log(`  bucketCountsTotal: ${bucketCountsTotal}`);
  console.log(`  excludedNonColorInline: ${excludedNonColorInline}`);
  console.log(`  unreconciledDelta: ${unreconciledDelta}`);
  console.log('\nLegacy component & hygiene counts:');
  for (const [k, v] of Object.entries(legacyCounts)) {
    console.log(`  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`);
  }
  console.log('\nTop LEGACY_BRAND files (excluding cssVarReference counts):');
  for (const row of topLegacyBrandFiles) {
    console.log(`  ${String(row.count).padStart(3)}  ${row.file}`);
  }
  console.log('\nStatic PWA assets (separate sub-report):');
  for (const a of report.staticAssets.svgAssets) {
    console.log(`  SVG ${a.file}: hex=${a.hexMatches.join(', ')} legacyEmerald=${a.hasLegacyEmerald}`);
  }
  for (const r of report.staticAssets.rasterAssets) {
    console.log(`  PNG ${r.file}: exists=${r.exists} status=${r.status}`);
  }
}

main();
