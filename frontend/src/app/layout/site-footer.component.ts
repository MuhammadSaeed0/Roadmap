import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../core/i18n/i18n.service';
import { TranslatePipe } from '../core/i18n/pipes';
import { SITE_OWNER, whatsappUrl } from '../core/site-owner';

/**
 * The footer of every page, public and signed-in (shell.component.ts): the site's own pages, the channel, contact
 * address and WhatsApp number when core/site-owner.ts has them (empty ones are left out), the language toggle and the year. On phones the
 * signed-in pages keep it above the tab bar (skins.css).
 */
@Component({
  selector: 'app-site-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe],
  template: `
    <footer class="site-footer">
      <nav [attr.aria-label]="'footer.label' | t">
        <a routerLink="/">{{ 'footer.home' | t }}</a>
        <a routerLink="/about">{{ 'footer.about' | t }}</a>
        <a routerLink="/faq">{{ 'footer.faq' | t }}</a>
        <a routerLink="/jobs">{{ 'footer.jobs' | t }}</a>
        @if (owner.youtubeUrl) { <a [href]="owner.youtubeUrl" target="_blank" rel="noopener">{{ 'footer.channel' | t }}</a> }
        @if (owner.email) { <a [href]="'mailto:' + owner.email">{{ 'footer.contact' | t }}</a> }
        @if (whatsapp) { <a [href]="whatsapp" target="_blank" rel="noopener noreferrer">{{ 'footer.whatsapp' | t }}</a> }
        <a routerLink="/privacy">{{ 'footer.privacy' | t }}</a>
        <a routerLink="/terms">{{ 'footer.terms' | t }}</a>
      </nav>
      <div class="site-footer-lang" role="group" [attr.aria-label]="'common.language' | t">
        <button type="button" [attr.aria-pressed]="i18n.lang() === 'ar'" (click)="i18n.setLang('ar')" lang="ar">العربية</button>
        <button type="button" [attr.aria-pressed]="i18n.lang() === 'en'" (click)="i18n.setLang('en')" lang="en">English</button>
      </div>
      <p class="site-footer-name">© {{ year }} {{ 'app.name' | t }}</p>
    </footer>
  `,
  styles: `
    :host { display: block; }
    .site-footer { border-top: 1px solid var(--border, rgba(127,127,127,.25)); padding: 1rem 1rem 1.5rem; text-align: center; font-size: .9rem; }
    .site-footer nav, .site-footer-lang { display: flex; flex-wrap: wrap; justify-content: center; gap: .25rem 1rem; }
    .site-footer a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 .25rem; color: inherit; }
    .site-footer-lang { margin-top: .25rem; gap: .5rem; }
    .site-footer-lang button {
      min-height: 44px; min-width: 44px; padding: 0 .9rem; border: 1px solid var(--border); border-radius: 999px;
      background: none; color: inherit; font: inherit; cursor: pointer;
    }
    .site-footer-lang button[lang='ar'] { font-family: 'IBM Plex Sans Arabic', var(--font-sans); }
    .site-footer-lang button[aria-pressed='true'] { background: var(--accent-soft, var(--surface-2)); color: var(--accent-text, inherit); font-weight: 600; border-color: transparent; }
    .site-footer-name { margin: .5rem 0 0; opacity: .7; }
  `,
})
export class SiteFooterComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly owner = SITE_OWNER;
  protected readonly whatsapp = whatsappUrl(SITE_OWNER.whatsapp);
  protected readonly year = new Date().getFullYear();
}
