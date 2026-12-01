/**
 * A site design: colour tokens on top of styles.css, a few global dials, and the structural choices the pages
 * know how to draw. The server validates the same shape (Services/DesignConfigValidator.cs) before it is saved or
 * written into index.html, so every value here ends up as plain CSS from a closed list.
 */

export type ConceptId = 'current' | 'editorial' | 'instrument' | 'journey';
export type NavLayout = 'topbar' | 'sidebar' | 'rail';
export type HeroLayout = 'art' | 'editorial' | 'code' | 'map';
export type DashboardLayout = 'standard' | 'focus' | 'grid' | 'timeline';
export type TopicLayout = 'standard' | 'reading' | 'split';
export type Density = 'compact' | 'regular' | 'airy';
export type ShadowLevel = 'none' | 'soft' | 'raised';
export type FontChoice = 'default' | 'serif-headings' | 'mono-figures';
export type LandingSectionId = 'facts' | 'steps' | 'features' | 'tracks' | 'audience' | 'final';

/** The tokens of styles.css a design may change. Everything else stays as styles.css defines it. */
export const TOKEN_KEYS = [
  'bg', 'surface', 'surface-2', 'surface-3', 'border', 'border-strong', 'text', 'text-2', 'muted',
  'accent', 'accent-hover', 'accent-soft', 'accent-text', 'on-accent',
] as const;
export type TokenKey = typeof TOKEN_KEYS[number];
export type TokenSet = Partial<Record<TokenKey, string>>;

export const LANDING_SECTIONS: readonly LandingSectionId[] = ['facts', 'steps', 'features', 'tracks', 'audience', 'final'];

export interface LandingSection { id: LandingSectionId; visible: boolean }

export interface DesignConfig {
  /** The concept the design starts from; it names the extra stylesheet rules that apply. */
  concept: ConceptId;
  light: TokenSet;
  dark: TokenSet;
  font: FontChoice;
  /** Root font size in percent of the browser default (90–115). */
  scale: number;
  /** Card radius in px (0–24); smaller radii follow it. */
  radius: number;
  density: Density;
  shadow: ShadowLevel;
  motion: boolean;
  /** Page skins (a colour per page group) on or off. */
  skins: boolean;
  nav: NavLayout;
  hero: HeroLayout;
  sections: LandingSection[];
  dashboard: DashboardLayout;
  topic: TopicLayout;
}

/** The site as it is today: applying it changes nothing. */
export const CURRENT_DESIGN: DesignConfig = {
  concept: 'current', light: {}, dark: {}, font: 'default', scale: 100, radius: 16, density: 'regular', shadow: 'soft',
  motion: true, skins: true, nav: 'topbar', hero: 'art',
  sections: LANDING_SECTIONS.map(id => ({ id, visible: true })), dashboard: 'standard', topic: 'standard',
};

export const CONCEPT_IDS: readonly ConceptId[] = ['current', 'editorial', 'instrument', 'journey'];

const HEX = /^#[0-9a-f]{6}$/i;
const one = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? value as T : fallback;
const num = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;

function tokens(value: unknown): TokenSet {
  const out: TokenSet = {};
  if (value && typeof value === 'object')
    for (const key of TOKEN_KEYS) {
      const v = (value as Record<string, unknown>)[key];
      if (typeof v === 'string' && HEX.test(v)) out[key] = v.toLowerCase();
    }
  return out;
}

/** Keeps only known keys and allowed values, so anything that reaches CSS is safe whatever produced it. */
export function normalizeDesign(raw: unknown): DesignConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = CURRENT_DESIGN;
  const seen = new Set<LandingSectionId>();
  const sections: LandingSection[] = [];
  if (Array.isArray(r['sections']))
    for (const s of r['sections'] as unknown[]) {
      const id = (s as LandingSection | null)?.id as LandingSectionId;
      if (LANDING_SECTIONS.includes(id) && !seen.has(id)) { seen.add(id); sections.push({ id, visible: (s as LandingSection).visible !== false }); }
    }
  for (const id of LANDING_SECTIONS) if (!seen.has(id)) sections.push({ id, visible: true });
  return {
    concept: one(r['concept'], CONCEPT_IDS, d.concept),
    light: tokens(r['light']), dark: tokens(r['dark']),
    font: one(r['font'], ['default', 'serif-headings', 'mono-figures'], d.font),
    scale: num(r['scale'], 90, 115, d.scale), radius: num(r['radius'], 0, 24, d.radius),
    density: one(r['density'], ['compact', 'regular', 'airy'], d.density),
    shadow: one(r['shadow'], ['none', 'soft', 'raised'], d.shadow),
    motion: r['motion'] !== false, skins: r['skins'] !== false,
    nav: one(r['nav'], ['topbar', 'sidebar', 'rail'], d.nav),
    hero: one(r['hero'], ['art', 'editorial', 'code', 'map'], d.hero),
    sections,
    dashboard: one(r['dashboard'], ['standard', 'focus', 'grid', 'timeline'], d.dashboard),
    topic: one(r['topic'], ['standard', 'reading', 'split'], d.topic),
  };
}

/** True when the design draws the site exactly as styles.css does, so no extra stylesheet or attribute is needed. */
export function isCurrentDesign(c: DesignConfig): boolean {
  return JSON.stringify(normalizeDesign(c)) === JSON.stringify(CURRENT_DESIGN);
}

/** The CSS variables a design sets, for the light and the dark theme. Values come from normalizeDesign only. */
export function designCss(c: DesignConfig): string {
  const vars = (set: TokenSet) => Object.entries(set).map(([k, v]) => `--${k}:${v};`).join('');
  const r = c.radius;
  const shape = `--radius:${r}px;--radius-sm:${Math.max(0, Math.round(r * 0.62))}px;--radius-xs:${Math.max(0, Math.round(r * 0.44))}px;`;
  // [data-design] lifts these above the page skins' :root[data-skin] rules; each theme only gets its own colours.
  return `:root[data-design]{font-size:${c.scale}%;${shape}}` +
    `:root[data-design]:not([data-theme='dark']){${vars(c.light)}}:root[data-design][data-theme='dark']{${vars(c.dark)}}`;
}

/** A saved design version (GET /api/design/versions, main administrator only). */
export interface SiteDesignVersion {
  id: number; name: string; config: DesignConfig; status: 'Draft' | 'Published' | 'Archived';
  createdAt: string; updatedAt: string; publishedAt: string | null;
}
