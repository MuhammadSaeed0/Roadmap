import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../core/i18n/pipes';

/** The page part the bar waits for: the visitor has scrolled past it once it has left the top of the screen. */
export const SIGNUP_HERO_SELECTOR = '[data-signup-hero]';

/**
 * A bar fixed to the bottom of the screen on the public front page, /pre-roadmap and /roadmap, for a visitor without an
 * account (the shell shows it only then, see shell.component.ts and the routes' `signupBar` data). It appears once the
 * page's hero ([data-signup-hero]) has scrolled out of view, with one line and one button to /sign-up.
 *
 * While it shows, <html> gets the class has-signup-bar and --signup-bar-h its height, so the page and its footer keep
 * that much room at the bottom (styles.css) and the last line is never under the bar. Signed-in learners never get it,
 * so it never meets their tab bar.
 */
@Component({
  selector: 'app-guest-signup-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe],
  host: { '[class.show]': 'visible()', '[attr.aria-hidden]': '!visible()', '[attr.inert]': 'visible() ? null : ""' },
  template: `
    <aside class="signup-bar" [attr.aria-label]="'guestBar.label' | t">
      <p>{{ 'guestBar.text' | t }}</p>
      <a class="btn btn-primary" routerLink="/sign-up" [queryParams]="{ returnUrl: returnUrl() }">{{ 'guestBar.start' | t }}</a>
    </aside>
  `,
  styles: `
    :host {
      position: fixed; inset-inline: 0; bottom: 0; z-index: 45; pointer-events: none;
      transform: translateY(110%); transition: transform 0.2s ease;
    }
    :host(.show) { transform: none; pointer-events: auto; }
    .signup-bar {
      display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap;
      padding: 10px 16px calc(10px + env(safe-area-inset-bottom)); background: var(--surface);
      border-top: 1px solid var(--border); box-shadow: 0 -8px 24px -12px rgba(0, 0, 0, 0.25);
    }
    p { margin: 0; font-weight: 600; flex: 1 1 180px; max-width: 520px; }
    .btn { flex: none; min-height: 44px; }
    @media (prefers-reduced-motion: reduce) { :host { transition: none; } }
  `,
})
export class GuestSignupBarComponent {
  /** The page to come back to after signing up. */
  readonly returnUrl = input('/');
  protected readonly visible = signal(false);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const destroyRef = inject(DestroyRef);
    const root = document.documentElement;
    let observer: IntersectionObserver | undefined;
    let watched: Element | null = null;
    let poll: ReturnType<typeof setInterval> | undefined;

    const show = (on: boolean) => {
      this.visible.set(on);
      root.classList.toggle('has-signup-bar', on);
      if (on) root.style.setProperty('--signup-bar-h', `${this.el.nativeElement.firstElementChild?.getBoundingClientRect().height ?? 64}px`);
    };
    // Past the hero: it is out of view above the top of the screen (not below it, while the page is still loading).
    const watch = (hero: Element) => {
      watched = hero;
      observer = new IntersectionObserver(([entry]) => show(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0));
      observer.observe(hero);
    };
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      // The page's hero may come a moment after the bar (pages load lazily): look for it for a few seconds.
      let tries = 0;
      const find = () => {
        const hero = document.querySelector(SIGNUP_HERO_SELECTOR);
        if (hero && hero !== watched) { observer?.disconnect(); watch(hero); }
        if (hero || ++tries > 40) clearInterval(poll);
      };
      find();
      if (!watched) poll = setInterval(find, 150);
    });
    destroyRef.onDestroy(() => {
      clearInterval(poll);
      observer?.disconnect();
      root.classList.remove('has-signup-bar');
      root.style.removeProperty('--signup-bar-h');
    });
  }
}
