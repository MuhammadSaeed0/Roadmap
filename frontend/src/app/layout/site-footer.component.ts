import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FeaturesService } from '../core/features.service';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../core/i18n/pipes';
import { SITE_OWNER, whatsappUrl } from '../core/site-owner';

/**
 * The footer of every page, public and signed-in (shell.component.ts): the site's own pages, the channel, contact
 * address and WhatsApp number when core/site-owner.ts has them (empty ones are left out) and the year. The language
 * toggle is in the header only (shell.component.ts). On phones the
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
        @if (marketGap) { <a routerLink="/market-gap">{{ 'marketGap.title' | t }}</a> }
        @if (owner.youtubeUrl) { <a [href]="owner.youtubeUrl" target="_blank" rel="noopener">{{ 'footer.channel' | t }}</a> }
        @if (owner.email) { <a [href]="'mailto:' + owner.email">{{ 'footer.contact' | t }}</a> }
        @if (whatsapp) { <a [href]="whatsapp" target="_blank" rel="noopener noreferrer">{{ 'footer.whatsapp' | t }}</a> }
        <a routerLink="/privacy">{{ 'footer.privacy' | t }}</a>
        <a routerLink="/terms">{{ 'footer.terms' | t }}</a>
      </nav>
      <p class="site-footer-name">© {{ year }} {{ 'app.name' | t }}</p>
    </footer>
  `,
  styles: `
    :host { display: block; }
    .site-footer { border-top: 1px solid var(--border, rgba(127,127,127,.25)); padding: 1rem 1rem 1.5rem; text-align: center; font-size: .9rem; }
    .site-footer nav { display: flex; flex-wrap: wrap; justify-content: center; gap: .25rem 1rem; }
    .site-footer a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 .25rem; color: inherit; }
    .site-footer-name { margin: .5rem 0 0; opacity: .7; }
  `,
})
export class SiteFooterComponent {
  protected readonly owner = SITE_OWNER;
  protected readonly marketGap = inject(FeaturesService).flags.marketGap === true;
  protected readonly whatsapp = whatsappUrl(SITE_OWNER.whatsapp);
  protected readonly year = new Date().getFullYear();
}
