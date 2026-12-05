/**
 * What the onboarding tour and the help menu cover. Everything is keyed by the `data-tour`
 * attribute on the element being explained, so the texts (tour-content.en/ar.ts) and the
 * templates only have to agree on these ids. To explain a new part of the app:
 * add its id to SECTION_IDS, put `data-tour="<id>"` on the element, list it under its page
 * in PAGE_HELP (and in MAIN_TOUR if the first-run tour should show it), then write its text
 * in both language files (the TypeScript types make a missing translation a build error).
 */

/** Every explainable element. The value is the element's `data-tour` attribute. */
export const SECTION_IDS = [
  // App shell
  'nav', 'menu', 'search', 'quick-add', 'prefs', 'account', 'help',
  // Dashboard
  'dashboard-hero', 'dashboard-today', 'dashboard-continue', 'dashboard-plan', 'dashboard-skills',
  'dashboard-projects', 'dashboard-library', 'dashboard-activity', 'dashboard-actions',
  // Roadmap and library
  'roadmap-header', 'roadmap-phases', 'roadmap-certificate', 'library-filters', 'library-list',
  // Topic page
  // Pre-Roadmap
  'pre-journey', 'pre-intro', 'pre-fields', 'pre-fundamentals', 'pre-next',
  // Glossary
  'glossary-search', 'glossary-list',
  // Placement check
  'placement-intro', 'placement-questions', 'placement-result',
  'topic-header', 'topic-content', 'topic-videos', 'topic-quiz', 'topic-progress', 'topic-notes', 'topic-related', 'topic-guided',
  // Projects
  'projects-list', 'project-hero', 'project-milestones', 'project-changes', 'project-portfolio', 'project-repo',
  // Practice
  'practice-types', 'practice-filters', 'practice-list', 'exercise-problem', 'exercise-workspace', 'exercise-attempt', 'exercise-hints', 'exercise-solution',
  // Code Playground and video library
  'playground-security', 'playground-environments', 'playground-projects', 'workspace-title', 'workspace-save', 'workspace-ide',
  'videos-stats', 'videos-filters', 'videos-phase',
  // Interviews, resources, notes
  'interviews-modes', 'interviews-categories', 'interviews-filters', 'interviews-list',
  'resources-verify', 'resources-filters', 'resources-list', 'notes-new', 'notes-list', 'notes-editor',
  // Progress, career, settings, search, admin
  'progress-tabs', 'progress-panel', 'progress-quick-review', 'career-gaps', 'career-areas', 'career-portfolio',
  // Developer level (and the project review card on the project page)
  'challenges-list', 'topic-tutorial',
  'skills-level', 'skills-progress', 'skills-next', 'skills-categories', 'skills-weak', 'skills-checks', 'skills-profile', 'skills-history', 'skills-certificates', 'project-review',
  // CV builder
  'cv-new', 'cv-list', 'cv-templates', 'cv-download', 'cv-editor', 'cv-suggestions', 'cv-tools', 'cv-preview',
  'settings-appearance', 'settings-learning', 'settings-account', 'settings-about', 'search-results',
  'admin-stats', 'admin-tabs', 'admin-users', 'admin-usage',
  'marketing-post', 'marketing-kit', 'marketing-gallery',
  'tracks-intro', 'tracks-list', 'tracks-switch', 'roadmap-track',
  // Discussions and learning paths
  'discussions-ask', 'discussions-filters', 'discussions-list', 'discussion-post', 'discussion-reply',
  'paths-builtin', 'paths-mine', 'path-hero', 'path-topics', 'path-details', 'path-pick',
  'reviews-tabs', 'reviews-list',
  // Project library
  'guides-filters', 'guides-list', 'guide-overview', 'guide-steps', 'guide-progress', 'guide-repo',
] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/** Pages with a guide. Routes name theirs in `data.helpId` (see app.routes.ts), so /topics/:id etc. work. */
export const HELP_IDS = [
  'dashboard', 'roadmap', 'topic', 'projects', 'project', 'practice', 'exercise', 'interviews',
  'resources', 'notes', 'skills', 'settings', 'search', 'admin', 'marketing', 'tracks', 'playground', 'workspace', 'videos', 'cv', 'cv-editor',
  'discussions', 'discussion', 'community', 'paths', 'path', 'path-create', 'reviews', 'guides', 'guide', 'pre-roadmap', 'glossary', 'placement',
] as const;
export type HelpId = (typeof HELP_IDS)[number];

/** The sections each page guide walks through, in reading order. */
export const PAGE_HELP: Record<HelpId, readonly SectionId[]> = {
  dashboard: ['dashboard-hero', 'dashboard-today', 'dashboard-continue', 'dashboard-plan', 'dashboard-skills',
    'dashboard-projects', 'dashboard-library', 'dashboard-activity', 'dashboard-actions'],
  roadmap: ['roadmap-header', 'roadmap-track', 'roadmap-phases', 'roadmap-certificate', 'library-filters', 'library-list'],
  topic: ['topic-header', 'topic-content', 'topic-tutorial', 'topic-videos', 'topic-quiz', 'topic-progress', 'topic-guided', 'topic-notes', 'topic-related'],
  projects: ['projects-list'],
  project: ['project-hero', 'project-milestones', 'project-changes', 'project-portfolio', 'project-repo', 'project-review'],
  practice: ['practice-types', 'practice-filters', 'practice-list', 'challenges-list'],
  exercise: ['exercise-problem', 'exercise-workspace', 'exercise-attempt', 'exercise-hints', 'exercise-solution'],
  playground: ['playground-security', 'playground-environments', 'playground-projects'],
  workspace: ['workspace-title', 'workspace-save', 'workspace-ide'],
  videos: ['videos-stats', 'videos-filters', 'videos-phase'],
  interviews: ['interviews-modes', 'interviews-categories', 'interviews-filters', 'interviews-list'],
  resources: ['resources-verify', 'resources-filters', 'resources-list'],
  notes: ['notes-new', 'notes-list', 'notes-editor'],
  skills: ['skills-level', 'skills-progress', 'progress-tabs', 'progress-panel', 'progress-quick-review', 'skills-next', 'skills-categories', 'skills-weak', 'skills-checks', 'skills-profile', 'skills-history', 'career-gaps', 'career-areas', 'career-portfolio', 'skills-certificates'],
  cv: ['cv-new', 'cv-list', 'cv-templates'],
  'cv-editor': ['cv-download', 'cv-editor', 'cv-suggestions', 'cv-tools', 'cv-preview'],
  settings: ['settings-appearance', 'settings-learning', 'settings-account', 'settings-about'],
  search: ['search-results'],
  admin: ['admin-stats', 'admin-tabs', 'admin-users', 'admin-usage'],
  marketing: ['marketing-post', 'marketing-kit', 'marketing-gallery'],
  tracks: ['tracks-intro', 'tracks-list', 'tracks-switch'],
  discussions: ['discussions-ask', 'discussions-filters', 'discussions-list'],
  community: [],
  discussion: ['discussion-post', 'discussion-reply'],
  paths: ['paths-builtin', 'paths-mine'],
  path: ['path-hero', 'path-topics'],
  'path-create': ['path-details', 'path-pick'],
  reviews: ['reviews-tabs', 'reviews-list'],
  guides: ['guides-filters', 'guides-list'],
  'pre-roadmap': ['pre-journey', 'pre-intro', 'pre-fields', 'pre-fundamentals', 'pre-next'],
  glossary: ['glossary-search', 'glossary-list'],
  placement: ['placement-intro', 'placement-questions', 'placement-result'],
  guide: ['guide-overview', 'guide-steps', 'guide-progress', 'guide-repo'],
};

export interface TourContext { isAdmin: boolean; }

/** One step of the first-run tour. `targets` are tried in order; the first one on screen is highlighted. */
export interface MainStep {
  id: SectionId | 'welcome' | 'finish';
  route?: string;
  targets?: readonly SectionId[];
  when?: (ctx: TourContext) => boolean;
}

/** The first-run tour: the shell, then one stop per main page, then where to find help later. */
export const MAIN_TOUR: readonly MainStep[] = [
  { id: 'welcome', route: '/' },
  { id: 'nav', route: '/', targets: ['nav', 'menu'] },
  { id: 'search', route: '/', targets: ['search'] },
  { id: 'prefs', route: '/', targets: ['prefs'] },
  { id: 'dashboard-hero', route: '/', targets: ['dashboard-hero'] },
  { id: 'dashboard-continue', route: '/', targets: ['dashboard-continue'] },
  { id: 'dashboard-plan', route: '/', targets: ['dashboard-plan'] },
  { id: 'pre-fields', route: '/pre-roadmap', targets: ['pre-fields'] },
  { id: 'roadmap-phases', route: '/roadmap', targets: ['roadmap-phases', 'roadmap-header'] },
  { id: 'library-filters', route: '/roadmap?view=list', targets: ['library-filters'] },
  { id: 'videos-filters', route: '/videos', targets: ['videos-filters'] },
  { id: 'projects-list', route: '/projects', targets: ['projects-list'] },
  { id: 'practice-types', route: '/practice', targets: ['practice-types'] },
  { id: 'playground-environments', route: '/playground', targets: ['playground-environments'] },
  { id: 'interviews-modes', route: '/interviews', targets: ['interviews-modes'] },
  { id: 'resources-filters', route: '/resources', targets: ['resources-filters'] },
  { id: 'notes-list', route: '/notes', targets: ['notes-list'] },
  { id: 'progress-tabs', route: '/skills?tab=reviews', targets: ['progress-tabs'] },
  { id: 'skills-level', route: '/skills', targets: ['skills-level'] },
  { id: 'career-gaps', route: '/skills?tab=career', targets: ['career-gaps'] },
  { id: 'cv-templates', route: '/cv', targets: ['cv-templates', 'cv-new'] },
  { id: 'settings-learning', route: '/settings', targets: ['settings-learning'] },
  { id: 'admin-stats', route: '/admin', targets: ['admin-stats'], when: ctx => ctx.isAdmin },
  { id: 'help', targets: ['help'] },
  { id: 'finish' },
];

export const isSectionId = (value: string | null | undefined): value is SectionId =>
  !!value && (SECTION_IDS as readonly string[]).includes(value);

export const isHelpId = (value: unknown): value is HelpId =>
  typeof value === 'string' && (HELP_IDS as readonly string[]).includes(value);

export const tourSelector = (id: SectionId): string => `[data-tour="${id}"]`;
