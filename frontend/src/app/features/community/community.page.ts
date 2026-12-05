import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FeaturesService } from '../../core/features.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/ui.components';
import { beginnerFaqs } from './community.content';

/** Which app the group link opens, for the button's words; "group" when the address is neither. */
export function groupKind(url: string): 'telegram' | 'whatsapp' | 'group' {
  let host = '';
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    // not an address: the plain "Join the group" words
  }
  if (host === 't.me' || host === 'telegram.me') return 'telegram';
  if (host === 'chat.whatsapp.com' || host === 'wa.me' || host === 'whatsapp.com') return 'whatsapp';
  return 'group';
}

/**
 * /discussions while Features:Discussions is off (app.routes.ts): too few learners for discussions yet, so the page
 * invites them to the WhatsApp and Telegram groups (Community:Links in appsettings.json, one button each, in that
 * order) and answers the five questions beginners ask most. With no links yet it says the group isn't open and points
 * to the roadmap; the More menu leaves the page out until then (shell.component.ts). The discussions pages stay in features/discussions and come back when the switch is on.
 */
@Component({
  selector: 'app-community-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, TranslatePipe, PageHeaderComponent],
  styles: `
    .join { display: grid; gap: 12px; }
    .join h2 { margin: 0; font-size: 1.15rem; }
    .join p { margin: 0; }
    .join-points { margin: 0; padding-inline-start: 20px; display: grid; gap: 4px; }
    .join-links { display: grid; gap: 10px; }
    .soon { display: grid; gap: 10px; justify-items: start; }
    .soon .btn { min-height: 44px; }
    .faq-list { display: grid; gap: 10px; }
    .faq { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); }
    .faq summary {
      display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px;
      padding: 10px 14px; cursor: pointer; font-weight: 600; list-style: none;
    }
    .faq summary::-webkit-details-marker { display: none; }
    .faq summary .icon { flex: none; transition: transform 0.15s; }
    .faq[open] summary .icon { transform: rotate(180deg); }
    .faq-answer { padding: 0 14px 14px; display: grid; gap: 10px; }
    .faq-answer p { margin: 0; line-height: 1.75; }
    .faq-answer a { align-self: start; }
    @media (prefers-reduced-motion: reduce) { .faq summary .icon { transition: none; } }
  `,
  template: `
    <app-page-header [title]="'community.title' | t" [subtitle]="'community.subtitle' | t" />

    <section class="card join" aria-labelledby="join-h">
      <h2 id="join-h">{{ 'community.joinTitle' | t }}</h2>
      <p>{{ 'community.joinBody' | t }}</p>
      <ul class="join-points">
        <li>{{ 'community.point1' | t }}</li>
        <li>{{ 'community.point2' | t }}</li>
        <li>{{ 'community.point3' | t }}</li>
      </ul>
      @if (links.length) {
        <div class="join-links">
          @for (link of links; track link.url; let first = $first) {
            <a class="btn btn-block" [class.btn-primary]="first" [class.btn-secondary]="!first" [href]="link.url"
               target="_blank" rel="noopener noreferrer">
              <app-icon name="message-square" [size]="18" /> {{ 'community.join.' + link.kind | t }}
            </a>
          }
        </div>
        <p class="muted small">{{ 'community.rules' | t }}</p>
      } @else {
        <div class="callout callout-info" role="status">
          <app-icon name="info" />
          <div class="soon">
            <p>{{ 'community.soon' | t }}</p>
            <a class="btn btn-primary" routerLink="/roadmap">{{ 'community.soonAction' | t }}</a>
          </div>
        </div>
      }
    </section>

    <section class="card" aria-labelledby="faq-h">
      <h2 id="faq-h" class="section-title"><app-icon name="help" /> {{ 'community.faqTitle' | t }}</h2>
      <div class="faq-list">
        @for (faq of faqs(); track faq.question; let first = $first) {
          <details class="faq" [open]="first">
            <summary>{{ faq.question }} <app-icon name="chevron-down" [size]="18" /></summary>
            <div class="faq-answer">
              <p>{{ faq.answer }}</p>
              @if (faq.link; as l) {
                <a class="btn btn-secondary btn-sm" [routerLink]="l.path">{{ l.label }} <app-icon name="chevron-right" [size]="15" /></a>
              }
            </div>
          </details>
        }
      </div>
    </section>
  `,
})
export default class CommunityPage {
  private readonly i18n = inject(I18nService);
  protected readonly links = inject(FeaturesService).flags.communityLinks.map((url) => ({ url, kind: groupKind(url) }));
  protected readonly faqs = computed(() => beginnerFaqs(this.i18n.lang()));
}
