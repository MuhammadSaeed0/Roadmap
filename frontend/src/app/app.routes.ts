import { inject } from '@angular/core';
import { FeaturesService } from './core/features.service';
import { Router, Routes } from '@angular/router';
import { progressRedirect } from './features/progress/progress-redirect';
import { trackChoiceGuard } from './core/track.guard';
import { accountStatusGuard, adminGuard, authGuard, guestGuard, guestMatch, ownerGuard } from './core/auth.guard';
import { demoAuthGuard } from './features/demo-login/demo-auth';

const appRoutes: Routes = [
  { path: '', loadComponent: () => import('./features/dashboard/dashboard.page'), canActivate: [trackChoiceGuard], data: { titleKey: 'nav.dashboard', helpId: 'dashboard', skin: 'snap' } },
  { path: 'pre-roadmap', loadComponent: () => import('./features/pre-roadmap/pre-roadmap.page'), data: { titleKey: 'nav.preRoadmap', helpId: 'pre-roadmap', skin: 'threads' } },
  { path: 'placement', loadComponent: () => import('./features/placement/placement.page'), data: { titleKey: 'placement.title', helpId: 'placement', skin: 'threads' } },
  { path: 'tracks', loadComponent: () => import('./features/tracks/tracks.page'), data: { titleKey: 'nav.tracks', helpId: 'tracks', skin: 'threads' } },
  { path: 'roadmap', loadComponent: () => import('./features/roadmap/roadmap.page'), canActivate: [trackChoiceGuard], data: { titleKey: 'nav.roadmap', helpId: 'roadmap', skin: 'threads' } },
  { path: 'glossary', loadComponent: () => import('./features/glossary/glossary.page'), data: { titleKey: 'nav.glossary', helpId: 'glossary', skin: 'threads' } },
  // The library is the roadmap's list view now; old links keep their filters.
  { path: 'library', redirectTo: ({ queryParams }) => inject(Router).createUrlTree(['/roadmap'], { queryParams: { ...queryParams, view: 'list' } }) },
  { path: 'topics/:id', loadComponent: () => import('./features/topics/topic-detail.page'), data: { titleKey: 'nav.roadmap', helpId: 'topic', skin: 'threads' } },
  { path: 'projects', loadComponent: () => import('./features/projects/projects.page'), data: { titleKey: 'nav.projects', helpId: 'projects', skin: 'gram' } },
  { path: 'projects/:id', loadComponent: () => import('./features/projects/project-detail.page'), data: { titleKey: 'nav.projects', helpId: 'project', skin: 'gram' } },
  // The challenges live in the Practice Lab now; old links open that tab.
  { path: 'project-library', loadComponent: () => import('./features/guides/guides.page'), data: { titleKey: 'nav.guides', helpId: 'guides', skin: 'gram' } },
  { path: 'project-library/:id', loadComponent: () => import('./features/guides/guide-detail.page'), data: { titleKey: 'nav.guides', helpId: 'guide', skin: 'gram' } },
  { path: 'challenges', redirectTo: () => inject(Router).createUrlTree(['/practice'], { queryParams: { tab: 'challenges' } }) },
  { path: 'practice', loadComponent: () => import('./features/practice/practice.page'), data: { titleKey: 'nav.practice', helpId: 'practice', skin: 'gram' } },
  { path: 'practice/:id', loadComponent: () => import('./features/practice/exercise-detail.page'), data: { titleKey: 'nav.practice', helpId: 'exercise', skin: 'gram' } },
  { path: 'playground', loadComponent: () => import('./features/playground/playground.page'), data: { titleKey: 'nav.playground', helpId: 'playground', skin: 'gram' } },
  { path: 'playground/new/:template', loadComponent: () => import('./features/playground/workspace.page'), data: { titleKey: 'nav.playground', helpId: 'workspace', skin: 'gram' } },
  { path: 'playground/:id', loadComponent: () => import('./features/playground/workspace.page'), data: { titleKey: 'nav.playground', helpId: 'workspace', skin: 'gram' } },
  // /media (videos and resources on one page for a short while) opens the matching page; other filters are kept.
  { path: 'media', redirectTo: ({ queryParams: { section, ...rest } }) => inject(Router).createUrlTree([section === 'resources' ? '/resources' : '/videos'], { queryParams: rest }) },
  { path: 'videos', loadComponent: () => import('./features/videos/video-library.page'), data: { titleKey: 'nav.videos', helpId: 'videos', skin: 'tube' } },
  { path: 'interviews', loadComponent: () => import('./features/interviews/interviews.page'), data: { titleKey: 'nav.interviews', helpId: 'interviews', skin: 'chatgreen' } },
  { path: 'resources', loadComponent: () => import('./features/resources/resources.page'), data: { titleKey: 'nav.resources', helpId: 'resources', skin: 'tube' } },
  { path: 'notes', loadComponent: () => import('./features/notes/notes.page'), data: { titleKey: 'nav.notes', helpId: 'notes', skin: 'chatgreen' } },
  // Reviews and study sessions are a tab of the Developer Level page now (approved 2026-12-01); old links keep their view.
  { path: 'progress', redirectTo: ({ queryParams }) => progressRedirect(queryParams) },
  { path: 'cv', loadComponent: () => import('./features/cv/cv-dashboard.page'), data: { titleKey: 'nav.cv', helpId: 'cv', skin: 'snap' } },
  { path: 'cv/:id', loadComponent: () => import('./features/cv/cv-editor.page'), data: { titleKey: 'nav.cv', helpId: 'cv-editor', skin: 'snap' } },
  // Job readiness is a tab of the Developer Level page now; old links open that tab.
  { path: 'career', redirectTo: () => inject(Router).createUrlTree(['/skills'], { queryParams: { tab: 'career' } }) },
  { path: 'skills', loadComponent: () => import('./features/skills/skill-level.page'), data: { titleKey: 'nav.skills', helpId: 'skills', skin: 'snap' } },
  { path: 'settings', loadComponent: () => import('./features/settings/settings.page'), data: { titleKey: 'nav.settings', helpId: 'settings', skin: 'bird' } },
  { path: 'search', loadComponent: () => import('./features/search/search.page'), data: { titleKey: 'nav.search', helpId: 'search', skin: 'bird' } },
  // Discussions come back when Features:Discussions is on; until then the address shows the learners' group and common questions.
  { path: 'discussions', canMatch: [() => inject(FeaturesService).flags.discussions], loadComponent: () => import('./features/discussions/discussions.page'), data: { titleKey: 'nav.discussions', helpId: 'discussions', skin: 'chatgreen' } },
  { path: 'discussions', loadComponent: () => import('./features/community/community.page'), data: { titleKey: 'nav.joinGroup', helpId: 'community', skin: 'chatgreen' } },
  { path: 'discussions/:id', loadComponent: () => import('./features/discussions/discussion-detail.page'), data: { titleKey: 'nav.discussions', helpId: 'discussion', skin: 'chatgreen' } },
  { path: 'reviews', loadComponent: () => import('./features/reviews/reviews.page'), data: { titleKey: 'nav.reviews', helpId: 'reviews', skin: 'gram' } },
  { path: 'paths', loadComponent: () => import('./features/paths/paths.page'), data: { titleKey: 'nav.paths', helpId: 'paths', skin: 'threads' } },
  { path: 'paths/new', loadComponent: () => import('./features/paths/path-create.page'), data: { titleKey: 'nav.paths', helpId: 'path-create', skin: 'threads' } },
  { path: 'paths/:id/edit', loadComponent: () => import('./features/paths/path-create.page'), data: { titleKey: 'nav.paths', helpId: 'path-create', skin: 'threads' } },
  { path: 'paths/:id', loadComponent: () => import('./features/paths/path-detail.page'), data: { titleKey: 'nav.paths', helpId: 'path', skin: 'threads' } },
  { path: 'marketing', loadComponent: () => import('./features/marketing/marketing.page'), data: { titleKey: 'nav.invite', helpId: 'marketing', skin: 'bird' } },
  // Admins manage every code review request from the "All requests" tab of /reviews.
  { path: 'admin/reviews', redirectTo: () => inject(Router).createUrlTree(['/reviews'], { queryParams: { tab: 'all' } }) },
  { path: 'admin/experiences', loadComponent: () => import('./features/interview-experiences/admin-experiences.page'), canActivate: [adminGuard], data: { titleKey: 'experiences.admin.title', helpId: 'admin', skin: 'bird' } },
  { path: 'admin', loadComponent: () => import('./features/admin/admin.page'), canActivate: [adminGuard], data: { titleKey: 'nav.admin', helpId: 'admin', skin: 'bird' } },
  // Site design previews: the main administrator only. The front page is mounted here so it can be previewed signed in.
  { path: 'admin/design', loadComponent: () => import('./features/admin/design/design-preview.page'), canActivate: [ownerGuard], data: { titleKey: 'admin.designStudio', helpId: 'admin', skin: 'bird' } },
  { path: 'admin/design/studio', loadComponent: () => import('./features/admin/design/design-studio.page'), canActivate: [ownerGuard], data: { titleKey: 'admin.designStudio', helpId: 'admin', skin: 'bird' } },
  { path: 'admin/design/report', loadComponent: () => import('./features/admin/design/design-report.page'), canActivate: [ownerGuard], data: { titleKey: 'admin.designStudio', helpId: 'admin', skin: 'bird' } },
  { path: 'admin/design/landing', loadComponent: () => import('./features/landing/landing.page'), canActivate: [ownerGuard], data: { titleKey: 'landing.tabTitle', layout: 'auth', skin: 'bird' } },
  { path: '**', loadComponent: () => import('./features/not-found.page'), data: { titleKey: 'notFound.title', skin: 'bird' } },
];

// Account pages use the minimal `auth` layout (no sidebar). guestGuard sends signed-in users to the app.
const authRoutes: Routes = [
  { path: 'sign-in', loadComponent: () => import('./features/auth/sign-in.page'), data: { titleKey: 'auth.signInTitle' } },
  { path: 'sign-up', loadComponent: () => import('./features/auth/sign-up.page'), data: { titleKey: 'auth.signUpTitle', descriptionKey: 'landing.metaDescription' } },
  { path: 'forgot-password', loadComponent: () => import('./features/auth/forgot-password.page'), data: { titleKey: 'auth.forgotTitle' } },
  // Opened from the reset link (it carries a one-time token).
  { path: 'reset-password', loadComponent: () => import('./features/auth/reset-password.page'), data: { titleKey: 'auth.resetTitle' } },
];

// Every other page needs a signed-in account; the API enforces the same rule on every request.
// Every feature page is lazy-loaded, so the initial bundle stays small.
// `titleKey` is the translation key shown in the top bar breadcrumb; `helpId` names the page's guide in the Help menu (core/tour).
export const routes: Routes = [
  // The public front page: "/" for a visitor without an account (signed-in learners fall through to the dashboard).
  { path: '', pathMatch: 'full', canMatch: [guestMatch], loadComponent: () => import('./features/landing/landing.page'),
    data: { titleKey: 'landing.tabTitle', descriptionKey: 'landing.metaDescription', layout: 'auth', skin: 'bird', signupBar: true } },
  // The Pre-Roadmap guide is readable without an account (public layout); signed-in learners get the app route below.
  { path: 'pre-roadmap', canMatch: [guestMatch], loadComponent: () => import('./features/pre-roadmap/pre-roadmap.page'),
    data: { titleKey: 'preRoadmap.tabTitle', descriptionKey: 'preRoadmap.metaDescription', layout: 'auth', skin: 'threads', signupBar: true } },
  // The roadmap is readable without an account too: phases, topic titles, hours and tools, read-only (no progress,
  // lessons or videos). Signed-in learners get the full roadmap page below.
  { path: 'roadmap', canMatch: [guestMatch], loadComponent: () => import('./features/roadmap/public-roadmap.page'),
    data: { titleKey: 'publicRoadmap.tabTitle', descriptionKey: 'publicRoadmap.metaDescription', layout: 'auth', skin: 'threads', signupBar: true } },
  ...authRoutes.map((route) => ({ ...route, canActivate: [guestGuard], data: { ...route.data, layout: 'auth', skin: 'bird' } })),
  // About, privacy policy and terms: readable by anyone, signed in or not (words in features/legal/legal.content.ts).
  { path: 'about', loadComponent: () => import('./features/legal/legal.page'), data: { doc: 'about', titleKey: 'legal.aboutTitle', descriptionKey: 'legal.aboutDescription', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  { path: 'privacy', loadComponent: () => import('./features/legal/legal.page'), data: { doc: 'privacy', titleKey: 'legal.privacyTitle', descriptionKey: 'legal.privacyDescription', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  { path: 'terms', loadComponent: () => import('./features/legal/legal.page'), data: { doc: 'terms', titleKey: 'legal.termsTitle', descriptionKey: 'legal.termsDescription', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  // FAQ and the first-job guide: public pages too, with the app's layout for a signed-in learner.
  { path: 'faq', loadComponent: () => import('./features/faq/faq.page'), data: { titleKey: 'faq.tabTitle', descriptionKey: 'faq.metaDescription', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  { path: 'jobs', loadComponent: () => import('./features/jobs/jobs.page'), data: { titleKey: 'jobs.tabTitle', descriptionKey: 'jobs.metaDescription', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  { path: 'deploy', loadComponent: () => import('./features/deploy/deploy.page'), data: { titleKey: 'deploy.tabTitle', descriptionKey: 'deploy.metaDescription', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  // The login demo of the Angular lessons: its own demo account and token, open to everyone, signed in to the site or not.
  // Its guard is the lesson's guard: a signed-out visitor goes to its login page and comes back (returnUrl).
  { path: 'demo/login-flow', pathMatch: 'full', redirectTo: 'demo/login-flow/projects' },
  { path: 'demo/login-flow/login', loadComponent: () => import('./features/demo-login/demo-login.pages').then(m => m.DemoLoginPage), data: { titleKey: 'demoLogin.tabTitle', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  { path: 'demo/login-flow/projects', canActivate: [demoAuthGuard], loadComponent: () => import('./features/demo-login/demo-login.pages').then(m => m.DemoProjectsPage), data: { titleKey: 'demoLogin.tabTitle', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  { path: 'demo/login-flow/reports', canActivate: [demoAuthGuard], loadComponent: () => import('./features/demo-login/demo-login.pages').then(m => m.DemoReportsPage), data: { titleKey: 'demoLogin.tabTitle', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  { path: 'showcase', loadComponent: () => import('./features/deploy/showcase.page'), data: { titleKey: 'showcase.tabTitle', descriptionKey: 'showcase.metaDescription', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  // Anonymous interview experiences: the approved list is public; telling one needs a sign-in (never stored with it).
  { path: 'interview-experiences', loadComponent: () => import('./features/interview-experiences/experiences.page'), data: { titleKey: 'experiences.tabTitle', descriptionKey: 'experiences.metaDescription', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'chatgreen' } },
  { path: 'interview-experiences/new', loadComponent: () => import('./features/interview-experiences/experience-form.page'), canActivate: [authGuard], data: { titleKey: 'experiences.newTitle', helpId: 'interviews', skin: 'chatgreen' } },
  { path: 'market-gap', canMatch: [() => inject(FeaturesService).flags.marketGap === true], loadComponent: () => import('./features/market-gap/market-gap.page'), data: { titleKey: 'marketGap.tabTitle', descriptionKey: 'marketGap.metaDescription', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' } },
  // A public profile: readable by anyone, signed in or not.
  { path: 'u/:handle', loadComponent: () => import('./features/profile/public-profile.page'), data: { titleKey: 'profile.title', layout: 'auth', skin: 'bird' } },
  // A phase certificate: verifiable by anyone with the link, signed in or not; printable to PDF.
  { path: 'c/:code', loadComponent: () => import('./features/certificate/certificate.page'), data: { titleKey: 'certificate.title', layout: 'auth', skin: 'bird' } },
  // Opened from the verification email; works whether or not this browser is signed in.
  { path: 'verify-email', loadComponent: () => import('./features/auth/verify-email.page'), data: { titleKey: 'verify.title', layout: 'auth', skin: 'bird' } },
  // Opened from the weekly email's unsubscribe link; works whether or not this browser is signed in.
  { path: 'unsubscribe', loadComponent: () => import('./features/auth/unsubscribe.page'), data: { titleKey: 'unsubscribe.title', layout: 'auth', skin: 'bird' } },
  // Where signed-in accounts wait for verification or approval, or learn that they were rejected or suspended.
  { path: 'account-status', loadComponent: () => import('./features/auth/account-status.page'), canActivate: [accountStatusGuard], data: { titleKey: 'status.title', layout: 'auth', skin: 'bird' } },
  { path: 'change-password', loadComponent: () => import('./features/auth/change-password.page'), canActivate: [authGuard], data: { titleKey: 'auth.changePassword', layout: 'auth', skin: 'bird' } },
  // A redirect cannot have guards (NG04014); the page it leads to is guarded.
  ...appRoutes.map((route) => route.redirectTo ? route : ({ ...route, canActivate: [authGuard, ...(route.canActivate ?? [])] })),
];
