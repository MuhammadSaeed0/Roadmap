import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../core/i18n/pipes';
import { SITE_OWNER } from '../core/site-owner';

/** The footer of the public pages (front page, public roadmap, sign-in, about, privacy, terms…). Empty owner details are left out. */
@Component({
  selector: 'app-site-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe],
  template: `
    <footer class="site-footer">
      <nav [attr.aria-label]="'footer.label' | t">
        <a routerLink="/">{{ 'footer.home' | t }}</a>
        <a routerLink="/about">{{ 'footer.about' | t }}</a>
        @if (owner.youtubeUrl) { <a [href]="owner.youtubeUrl" target="_blank" rel="noopener">{{ 'footer.channel' | t }}</a> }
        @if (owner.email) { <a [href]="'mailto:' + owner.email">{{ 'footer.contact' | t }}</a> }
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
    .site-footer-name { margin: .25rem 0 0; opacity: .7; }
  `,
})
export class SiteFooterComponent {
  protected readonly owner = SITE_OWNER;
  protected readonly year = new Date().getFullYear();
}
