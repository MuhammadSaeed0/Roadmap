import { SiteFooterComponent } from './site-footer.component';
import { GuestSignupBarComponent } from './guest-signup-bar.component';
import { Location, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationCancel, NavigationEnd, NavigationError, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ApiService } from '../core/api.service';
import { I18nService } from '../core/i18n/i18n.service';
import { TranslatePipe } from '../core/i18n/pipes';
import { AuthService } from '../core/auth.service';
import { DesignService } from '../core/design/design.service';
import { isHelpId } from '../core/tour/tour.config';
import { TourService } from '../core/tour/tour.service';
import { ThemeService, ToastService } from '../core/ui-services';
import { IconComponent } from '../shared/icon.component';
import { ConfirmDialogComponent, ToastHostComponent } from '../shared/ui.components';
import { FeaturesService, SiteFeatures } from '../core/features.service';
import { GlobalSearchComponent } from './global-search.component';
import { SideNavComponent } from './side-nav.component';
import { SessionDialogComponent } from './session-dialog.component';
import { HelpMenuComponent } from './tour/help-menu.component';
import { NotificationBellComponent } from '../shared/notification-bell.component';
import { TourOverlayComponent } from './tour/tour-overlay.component';
import { TourWelcomeComponent } from './tour/tour-welcome.component';
import { SourceTracker } from '../core/source-tracker.service';
import { UsageTracker } from '../core/usage-tracker.service';

/** A page in the menus. `tab` is the short name in the bar; `feature` hides it until that switch is on. */
interface NavItem { path: string; key: string; icon: string; tab?: string; feature?: keyof SiteFeatures; }
interface NavGroup { key: string; items: NavItem[]; }
/** A switch is on when it is true; a list (the group links) when it has something in it. */
const featureOn = (value: boolean | readonly string[] | undefined) => Array.isArray(value) ? value.length > 0 : value === true;

/** Up to this width the sidebar is a drawer and the tab bar replaces the top menu (keep in step with the max-width: 960px rules in styles.css and skins.css). */
const NARROW_MAX = 960;

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterOutlet, RouterLink, RouterLinkActive, IconComponent, TranslatePipe, GlobalSearchComponent, SideNavComponent,
    ToastHostComponent, ConfirmDialogComponent, SessionDialogComponent, HelpMenuComponent, NotificationBellComponent, TourOverlayComponent, TourWelcomeComponent, SiteFooterComponent, GuestSignupBarComponent],
  template: `
    <a class="skip-link" href="#main">{{ 'common.skipToContent' | t }}</a>

    <!--
      One router outlet that is never re-created: while the router decides whether "/" is the landing page or the
      dashboard, only the bars are hidden. (A second outlet for that moment made the dashboard load everything twice.)
    -->
    <div class="shell" [class.auth-layout]="authLayout()">
      @if (design.nav() !== 'topbar' && !authLayout() && !deciding() && auth.account()) {
        <!-- Designs with a side menu (core/design); loaded only when a design asks for one. -->
        @defer (on immediate) { <app-side-nav class="side-nav" [groups]="groups()" [mode]="design.nav()" /> }
        @placeholder { <div class="side-nav" [attr.data-mode]="design.nav()"></div> }
      }
      <div class="main-col">
        @if (!deciding()) {
        @if (authLayout()) {
          <header class="topbar auth-topbar">
            <a class="brand auth-brand" routerLink="/" [attr.aria-label]="'app.name' | t">
              <!-- Phones show the mark (the name is in the tab title); wide screens keep the name as before. -->
              <span class="auth-brand-mark" aria-hidden="true">
                <svg viewBox="0 0 32 32" width="32" height="32">
                  <rect width="32" height="32" rx="9" fill="var(--bar-mark, var(--accent))" />
                  <path d="M9 21.5 14 16l-5-5.5M16.5 22h7" fill="none" stroke="var(--bar-mark-ink, #fff)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </span>
              <span class="brand-text"><strong>{{ 'app.name' | t }}</strong></span>
            </a>
            <div class="topbar-actions">
              @if (guest()) {
                <!-- Phones only (styles.css): a visitor can sign in or start from the top of every public page. -->
                <nav class="guest-cta" [attr.aria-label]="'guestBar.accountLabel' | t">
                  @if (pagePath() !== '/sign-in') {
                    <a class="guest-signin" routerLink="/sign-in" [queryParams]="guestReturn()">{{ 'guestBar.signIn' | t }}</a>
                  }
                  @if (pagePath() !== '/sign-up') {
                    <a class="btn btn-primary btn-sm guest-start" routerLink="/sign-up" [queryParams]="guestReturn()">{{ 'guestBar.start' | t }}</a>
                  }
                </nav>
              }
              <ng-container *ngTemplateOutlet="prefs" />
            </div>
          </header>
        } @else {
        <header class="topbar">
          <a class="brand-link" routerLink="/" (click)="closeNav()" [attr.aria-label]="'nav.dashboard' | t" [title]="'nav.dashboard' | t">
            <span class="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 32 32" width="30" height="30">
                <rect width="32" height="32" rx="9" fill="var(--bar-mark)" />
                <path d="M9 21.5 14 16l-5-5.5M16.5 22h7" fill="none" stroke="var(--bar-mark-ink)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
            <strong class="brand-name">{{ 'app.name' | t }}</strong>
          </a>
          <!-- Wide screens: the five main pages, then "More" with the rest in groups. Phones use the tab bar below. -->
          <nav class="nav topnav" id="topnav" data-tour="nav" [attr.aria-label]="'common.menu' | t">
            @for (item of primary; track item.path) {
              <a class="nav-trigger nav-link" [class.current]="isActive(item)" [routerLink]="item.path" (click)="closeNav()"
                 [attr.aria-current]="isActive(item) ? 'page' : null">
                <app-icon [name]="item.icon" [size]="18" />
                <span>{{ item.tab! | t }}</span>
              </a>
            }
            <div class="menu-wrap nav-menu more-menu" [class.current]="moreActive()">
              <button type="button" class="nav-trigger" (click)="toggleGroup('more')" aria-haspopup="true" aria-controls="more-panel"
                      [attr.aria-expanded]="openGroup() === 'more'">
                {{ 'nav.more' | t }} <app-icon name="chevron-down" [size]="14" />
              </button>
              <div class="menu nav-panel more-panel" id="more-panel" [class.show]="openGroup() === 'more'">
                <div class="more-cols"><ng-container *ngTemplateOutlet="moreGroups" /></div>
              </div>
            </div>
          </nav>

          <app-global-search class="topbar-search" data-tour="search" />

          <div class="topbar-actions">
            <ng-container *ngTemplateOutlet="prefs" />

            <app-help-menu class="help-in-topbar" />

            <app-notification-bell />

            <div class="menu-wrap account-wrap" data-tour="account">
              <button type="button" class="avatar-btn" (click)="accountOpen.set(!accountOpen())" aria-haspopup="menu"
                      [attr.aria-expanded]="accountOpen()" [attr.aria-label]="'auth.account' | t" [title]="auth.displayName()">
                <span class="avatar" aria-hidden="true">{{ initials() }}</span>
              </button>
              @if (accountOpen()) {
                <div class="menu account-menu" role="menu">
                  <div class="account-id">
                    <strong>{{ auth.displayName() }}</strong>
                    <span class="muted small">{{ auth.account()?.email }}</span>
                  </div>
                  @if (auth.isAdmin()) {
                    <button type="button" role="menuitem" (click)="go('/admin')"><app-icon name="shield" [size]="16" /> {{ 'nav.admin' | t }}</button>
                    <button type="button" role="menuitem" (click)="go('/marketing')"><app-icon name="share" [size]="16" /> {{ 'nav.marketing' | t }}</button>
                  }
                  <button type="button" role="menuitem" (click)="go('/settings')"><app-icon name="settings" [size]="16" /> {{ 'nav.settings' | t }}</button>
                  <button type="button" role="menuitem" (click)="signOut()"><app-icon name="log-out" [size]="16" /> {{ 'auth.signOut' | t }}</button>
                </div>
              }
            </div>
          </div>
        </header>
        }

        <ng-template #prefs>
          <div class="topbar-prefs" data-tour="prefs">
          <div class="lang-switch" role="group" [attr.aria-label]="'common.language' | t">
            <button type="button" [class.active]="i18n.lang() === 'en'" [attr.aria-pressed]="i18n.lang() === 'en'"
                    (click)="i18n.setLang('en')" lang="en">EN</button>
            <button type="button" [class.active]="i18n.lang() === 'ar'" [attr.aria-pressed]="i18n.lang() === 'ar'"
                    (click)="i18n.setLang('ar')" lang="ar">العربية</button>
          </div>

          <button type="button" class="icon-btn" (click)="theme.toggle()"
                  [attr.aria-label]="(theme.resolved() === 'dark' ? 'common.light' : 'common.dark') | t"
                  [title]="(theme.resolved() === 'dark' ? 'common.light' : 'common.dark') | t">
            <app-icon [name]="theme.resolved() === 'dark' ? 'sun' : 'moon'" />
          </button>
          </div>
        </ng-template>
        } @else {
          <!-- Holds the top bar's height while "/" decides between the landing page and the dashboard, so the page doesn't jump down. -->
          <div class="topbar-placeholder" aria-hidden="true"></div>
        }

        @if (apiOffline()) {
          <div class="offline-banner" role="alert">
            <app-icon name="wifi" />
            <div><strong>{{ 'apiBanner.title' | t }}</strong> <span>{{ 'apiBanner.body' | t }}</span></div>
            <button type="button" class="btn btn-secondary btn-sm" (click)="checkHealth()">{{ 'apiBanner.retry' | t }}</button>
          </div>
        }

        <main id="main" class="content" tabindex="-1">
          <router-outlet />
        </main>
        <!-- Every page has the footer (About, Privacy, Terms, the language): signed-in pages keep it clear of the tab bar (skins.css). -->
        @if (!deciding()) { <app-site-footer /> }
        @if (signupBar() && guest() && !deciding()) {
          <!-- Re-made for each page, so it watches that page's hero. -->
          @for (page of [pagePath()]; track page) { <app-guest-signup-bar [returnUrl]="page" /> }
        }

        @if (!authLayout() && !deciding() && auth.account()) {
          <!-- Phones and tablets: the same five pages as a tab bar, and "More" opens every other page in a sheet. -->
          <nav class="tabbar" data-tour="menu" [attr.aria-label]="'common.menu' | t">
            @for (item of primary; track item.path) {
              <a class="tab" [class.current]="isActive(item)" [routerLink]="item.path" (click)="closeNav()"
                 [attr.aria-current]="isActive(item) ? 'page' : null">
                <app-icon [name]="item.icon" [size]="20" />
                <span class="tab-label">{{ item.tab! | t }}</span>
              </a>
            }
            <button type="button" class="tab tab-more" [class.current]="moreActive() || navOpen()" (click)="navOpen.set(!navOpen())"
                    aria-haspopup="dialog" aria-controls="more-sheet" [attr.aria-expanded]="navOpen()">
              <app-icon name="menu" [size]="20" />
              <span class="tab-label">{{ 'nav.more' | t }}</span>
            </button>
          </nav>
          @if (navOpen()) {
            <div class="sheet-backdrop" (click)="closeNav()" aria-hidden="true"></div>
            <section class="more-sheet" id="more-sheet" role="dialog" aria-modal="true" aria-labelledby="more-sheet-title">
              <div class="more-sheet-head">
                <h2 id="more-sheet-title">{{ 'nav.allPages' | t }}</h2>
                <button type="button" class="icon-btn" (click)="closeNav()" [attr.aria-label]="'common.close' | t" [title]="'common.close' | t">
                  <app-icon name="x" />
                </button>
              </div>
              <ng-container *ngTemplateOutlet="moreGroups" />
            </section>
          }
        }

        <ng-template #moreGroups>
          @for (group of moreGroupList(); track group.key) {
            <div class="more-group" [attr.data-group]="group.key">
              <p class="more-label">{{ group.key | t }}</p>
              <ul role="list">
                @for (item of group.items; track item.path) {
                  <li>
                    <a [routerLink]="item.path" routerLinkActive="active" (click)="closeNav()"
                       #rla="routerLinkActive" [attr.aria-current]="rla.isActive ? 'page' : null">
                      <app-icon [name]="item.icon" [size]="18" />
                      <span>{{ item.key | t }}</span>
                      @if (item.path === '/reviews' && openReviews() > 0) {
                        <span class="nav-count" [attr.aria-label]="'reviews.openCount' | t: { n: openReviews() }">{{ openReviews() }}</span>
                      }
                    </a>
                  </li>
                }
              </ul>
            </div>
          }
        </ng-template>
      </div>
    </div>

    <app-toast-host />
    <app-confirm-dialog />
    <app-session-dialog />
    @if (!authLayout()) { <app-help-menu [floating]="true" /> }
    <!-- The tour's overlay and welcome load on first use, so they don't add to the app's first download. -->
    @defer (when tour.run() || tour.picking()) { <app-tour-overlay /> }
    @defer (when tour.showWelcome()) { <app-tour-welcome [enabled]="!authLayout()" /> }
  `,
})
export class ShellComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly theme = inject(ThemeService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(AuthService);
  /** The site design: menu layout and whether page skins apply (core/design). */
  protected readonly design = inject(DesignService);
  private readonly toast = inject(ToastService);
  protected readonly tour = inject(TourService);

  protected readonly navOpen = signal(false);
  private readonly narrowQuery = typeof matchMedia === 'function' ? matchMedia(`(max-width: ${NARROW_MAX}px)`) : null;
  protected readonly narrow = signal(this.narrowQuery?.matches ?? false);
  protected readonly accountOpen = signal(false);
  /** Account pages (sign-in, sign-up…) hide the sidebar and the app's top bar. */
  // Set from the URL before the first navigation finishes, so neither layout flashes on load.
  /**
   * True on a first load of a page that has a public and a signed-in version ("/" is the landing page or the
   * dashboard, /pre-roadmap the public or the app page) until the first navigation settles, so no layout flashes.
   */
  protected readonly deciding = signal(['', '/', '/pre-roadmap'].includes(inject(Location).path().split(/[?#]/)[0]));
  /** The route asks for the public layout (route data `layout: 'auth'`); the first guess, before routing, is by address. */
  private readonly authRoute = signal(/^\/(sign-in|sign-up|forgot-password|reset-password|verify-email|account-status|change-password)\b/.test(inject(Location).path()));
  /** The route is for everyone and takes the app's layout for a signed-in learner (route data `appLayoutWhenSignedIn`). */
  private readonly appWhenSignedIn = signal(false);
  /** Read again when the account arrives, which can be after the first page has opened. */
  protected readonly authLayout = computed(() => this.authRoute() && !(this.appWhenSignedIn() && !!this.auth.account()));
  protected readonly initials = computed(() => {
    const words = this.auth.displayName().split(/[\s@._-]+/).filter(Boolean);
    return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[1][0] : '')).toUpperCase() || '?';
  });
  protected readonly apiOffline = signal(false);
  protected readonly titleKey = signal('nav.dashboard');
  /** Open peer-review requests this learner can take, shown next to "Peer reviews" so requests don't wait unseen. */
  protected readonly openReviews = signal(0);
  /** Set when the user signs out on purpose (until the next sign-in), so the "session ended" redirect to sign-in stays out of the way. */
  private reviewsCheckedAt = 0;

  private readonly features = inject(FeaturesService).flags;

  /** A visitor without an account, once the session check has answered (so a signed-in learner never sees a flash of it). */
  protected readonly guest = computed(() => this.auth.ready() && !this.auth.account());
  /** The page asks for the sign-up bar at the bottom (route data `signupBar`: the front page, /pre-roadmap, /roadmap). */
  protected readonly signupBar = signal(false);
  /** The address without its query, e.g. "/roadmap". */
  protected readonly pagePath = computed(() => this.url().split(/[?#]/)[0] || '/');
  /** Sign-in and sign-up come back to the public page the visitor was reading (not to the account pages themselves). */
  protected readonly guestReturn = computed(() => {
    const path = this.pagePath();
    return path === '/' || /^\/(sign-in|sign-up|forgot-password|reset-password)/.test(path) ? {} : { returnUrl: path };
  });

  /** The five pages a beginner uses most: in the top bar on wide screens and the tab bar on phones. */
  protected readonly primary: readonly NavItem[] = [
    { path: '/', key: 'nav.dashboard', tab: 'nav.tab.dashboard', icon: 'dashboard' },
    { path: '/roadmap', key: 'nav.roadmap', tab: 'nav.tab.roadmap', icon: 'map' },
    { path: '/practice', key: 'nav.practice', tab: 'nav.tab.practice', icon: 'code' },
    { path: '/videos', key: 'nav.videos', tab: 'nav.tab.videos', icon: 'video' },
    { path: '/interviews', key: 'nav.interviews', tab: 'nav.tab.interviews', icon: 'chat' },
  ];

  /** Every other page, under "More". Pages with a feature switch appear when it is on; an empty group is left out. */
  private readonly allMoreGroups: readonly NavGroup[] = [
    { key: 'nav.learn', items: [
      { path: '/pre-roadmap', key: 'nav.preRoadmap', icon: 'compass' },
      { path: '/paths', key: 'nav.paths', icon: 'route' },
      { path: '/glossary', key: 'nav.glossary', icon: 'book' },
      { path: '/resources', key: 'nav.resources', icon: 'link' },
      { path: '/notes', key: 'nav.notes', icon: 'note' },
    ] },
    { key: 'nav.build', items: [
      { path: '/projects', key: 'nav.projects', icon: 'folder' },
      { path: '/project-library', key: 'nav.guides', icon: 'layers' },
      { path: '/playground', key: 'nav.playground', icon: 'terminal' },
      { path: '/deploy', key: 'nav.deploy', icon: 'globe' },
    ] },
    { key: 'nav.careerGroup', items: [
      { path: '/skills', key: 'nav.skills', icon: 'award' },
      { path: '/cv', key: 'nav.cv', icon: 'file' },
      { path: '/jobs', key: 'footer.jobs', icon: 'briefcase' },
      { path: '/market-gap', key: 'marketGap.title', icon: 'chart', feature: 'marketGap' },
      { path: '/showcase', key: 'nav.showcase', icon: 'app-window' },
    ] },
    { key: 'nav.community', items: [
      { path: '/reviews', key: 'nav.reviews', icon: 'check-circle', feature: 'reviews' },
      // While discussions are off, the same address invites learners to the group (features/community), and the entry
      // shows only once Community:Links has a group to join.
      this.features.discussions
        ? { path: '/discussions', key: 'nav.discussions', icon: 'message-square' }
        : { path: '/discussions', key: 'nav.joinGroup', icon: 'message-square', feature: 'communityLinks' },
    ] },
    // The site's own pages, so a signed-in learner reaches them from every page, lessons included (also in the footer).
    { key: 'nav.siteGroup', items: [
      { path: '/faq', key: 'footer.faq', icon: 'help' },
      { path: '/about', key: 'footer.about', icon: 'info' },
      { path: '/privacy', key: 'footer.privacy', icon: 'shield' },
      { path: '/terms', key: 'footer.terms', icon: 'file' },
    ] },
  ];
  protected readonly moreGroupList = computed<NavGroup[]>(() => this.allMoreGroups
    .map(g => ({ ...g, items: g.items.filter(i => !i.feature || featureOn(this.features[i.feature])) }))
    .filter(g => g.items.length > 0));
  /** For designs with a side menu: the main pages first, then the same groups as "More". */
  protected readonly groups = computed<NavGroup[]>(() => [{ key: 'nav.main', items: [...this.primary] }, ...this.moreGroupList()]);

  /** Refreshed on page changes, at most once a minute (and right away on the Peer reviews page, where claims change it). */
  private async refreshOpenReviews(): Promise<void> {
    const now = Date.now();
    if (now - this.reviewsCheckedAt < 60_000 && !this.router.url.startsWith('/reviews')) return;
    this.reviewsCheckedAt = now;
    try { this.openReviews.set((await this.api.openReviewCount()).count); } catch { /* the badge is optional */ }
  }
  /** The menu that is open (wide screens open one at a time). */
  protected readonly openGroup = signal<string | null>(null);
  private readonly url = signal('/');
  /** The page being shown, for marking its menu entry. Topic pages belong to the roadmap. */
  private readonly path = computed(() => this.url().split(/[?#]/)[0].replace(/^\/topics\b/, '/roadmap'));
  protected isActive(item: NavItem): boolean {
    const path = this.path();
    return item.path === '/' ? path === '/' : path === item.path || path.startsWith(item.path + '/');
  }
  /** The page is one of the "More" pages, so "More" is marked. */
  protected readonly moreActive = computed(() => this.moreGroupList().some(g => g.items.some(i => this.isActive(i))));

  /** The skin the current route names; a design may turn skins off (one look across the site). */
  private readonly routeSkin = signal<string | null>(null);

  constructor() {
    effect(() => {
      const skin = this.design.skins() ? this.routeSkin() : null;
      if (skin) document.documentElement.dataset['skin'] = skin; else delete document.documentElement.dataset['skin'];
    });
    inject(UsageTracker).start();
    inject(SourceTracker).start();
    const onWidth = (e: MediaQueryListEvent) => { this.narrow.set(e.matches); if (!e.matches) this.navOpen.set(false); };
    this.narrowQuery?.addEventListener('change', onWidth);
    inject(DestroyRef).onDestroy(() => this.narrowQuery?.removeEventListener('change', onWidth));

    this.router.events.pipe(filter(e => e instanceof NavigationCancel || e instanceof NavigationError), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.deciding.set(false));
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed(inject(DestroyRef))).subscribe(() => {
      let r = this.route;
      while (r.firstChild) r = r.firstChild;
      this.titleKey.set((r.snapshot.data['titleKey'] as string) ?? 'app.name');
      this.i18n.pageKey.set((r.snapshot.data['titleKey'] as string) ?? null);
      this.i18n.pageName.set(null);
      this.i18n.descriptionKey.set((r.snapshot.data['descriptionKey'] as string) ?? null);
      // Pages for everyone (About, Privacy, Terms…) use the public layout for a visitor and the app's, with its menus,
      // for a signed-in learner (route data `appLayoutWhenSignedIn`).
      this.authRoute.set(r.snapshot.data['layout'] === 'auth');
      this.appWhenSignedIn.set(r.snapshot.data['appLayoutWhenSignedIn'] === true);
      this.signupBar.set(r.snapshot.data['signupBar'] === true);
      this.deciding.set(false);
      // Each page borrows the look of a familiar app; styles in skins.css key off <html data-skin>.
      const skin = r.snapshot.data['skin'] as string | undefined;
      this.routeSkin.set(skin ?? null);
      // The help menu explains the page the route names; a page guide ends when the page changes.
      const helpId = r.snapshot.data['helpId'];
      if (this.tour.helpId() !== (isHelpId(helpId) ? helpId : null)) this.tour.endIfNotTour();
      this.tour.helpId.set(isHelpId(helpId) ? helpId : null);
      this.accountOpen.set(false);
      this.url.set(this.router.url);
      this.closeNav();
      if (!this.authLayout() && this.features.reviews) void this.refreshOpenReviews();
    });

    void this.checkHealth();
    // Pages without a guard (About, Privacy, Terms…) still need to know who is signed in, for the menus and the header.
    // It runs once: the guards share the same answer.
    void this.auth.restore();

    // While the menu panel is open, the page behind it doesn't scroll (see html.nav-locked in skins.css).
    effect(() => document.documentElement.classList.toggle('nav-locked', this.navOpen()));
    inject(DestroyRef).onDestroy(() => document.documentElement.classList.remove('nav-locked'));

    // The session ended while an app page was open (the cookie expired, or the password was
    // changed or reset on another device): go to sign-in, and come back afterwards.
    effect(() => {
      if (this.auth.account()) { this.auth.signedOutByUser = false; return; }
      if (!this.auth.ready()) return;
      untracked(() => {
        // A deliberate sign-out goes to the front page instead (see signOut); the flag clears at the next sign-in.
        if (this.auth.signedOutByUser || this.authLayout() || !this.router.navigated) return;
        const url = this.router.url;
        void this.router.navigate(['/sign-in'], { queryParams: url !== '/' ? { returnUrl: url } : {} });
      });
    });

    // The account was suspended (or otherwise blocked) while an app page was open: show its status page.
    effect(() => {
      const account = this.auth.account();
      if (!account || this.auth.approved()) return;
      untracked(() => {
        if (this.authLayout() || !this.router.navigated) return;
        void this.router.navigateByUrl('/account-status');
      });
    });
  }

  protected toggleGroup(key: string): void { this.openGroup.update(open => (open === key ? null : key)); }

  protected closeNav(): void {
    this.openGroup.set(null);
    this.navOpen.set(false);
  }

  protected go(path: string): void {
    this.accountOpen.set(false);
    void this.router.navigateByUrl(path);
  }

  /** Signing out leads to the public front page (signed out, "/" is the landing page), not to the sign-in form. */
  protected async signOut(): Promise<void> {
    this.accountOpen.set(false);
    try {
      await this.auth.signOut();
      this.apiOffline.set(false);
      // From the dashboard the URL is already "/": 'reload' makes the router match it again, now as the landing page.
      await this.router.navigateByUrl('/', { onSameUrlNavigation: 'reload' });
      this.toast.info(this.i18n.t('auth.signedOut'));
    } catch {
      this.auth.signedOutByUser = false;
      this.toast.error(this.i18n.t('auth.errors.generic'));
    }
  }

  protected async checkHealth(): Promise<void> {
    try {
      await this.api.health();
      this.apiOffline.set(false);
    } catch {
      this.apiOffline.set(true);
    }
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest?.('.account-wrap')) this.accountOpen.set(false);
    if (!target.closest?.('.nav-menu')) this.openGroup.set(null);
    if (!target.closest?.('.more-sheet, .tab-more')) this.navOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeNav();
    this.accountOpen.set(false);
    this.navOpen.set(false);
  }
}
