import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { isolateLatin } from '../../shared/bidi';
import { CodeBlockComponent } from '../../shared/code-block.component';
import { IconComponent } from '../../shared/icon.component';
import { DEPLOY_AR, DEPLOY_EN } from './deploy.content';

/**
 * /deploy ("دليل النشر"): put the API, the database and the Angular app online for free, step by step, with copyable
 * commands and a troubleshooting block. Public, like /jobs. Code blocks stay left-to-right; English runs inside the
 * Arabic prose are isolated so they keep their order.
 */
@Component({
  selector: 'app-deploy-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, CodeBlockComponent],
  template: `
    <article class="deploy" [attr.lang]="i18n.lang()">
      <h1>{{ 'deploy.title' | t }}</h1>
      <p class="lead" [innerHTML]="iso(c().lead)"></p>

      <nav class="card toc" [attr.aria-label]="'deploy.contents' | t">
        <ol>
          @for (s of c().sections; track s.id) { <li><a [href]="'#' + s.id" (click)="jump($event, s.id)">{{ s.title }}</a></li> }
          <li><a href="#troubleshooting" (click)="jump($event, 'troubleshooting')">{{ 'deploy.troubleshooting' | t }}</a></li>
        </ol>
      </nav>

      <section class="card" aria-labelledby="before-h">
        <h2 id="before-h"><app-icon name="check-circle" /> {{ 'deploy.before' | t }}</h2>
        <ul>@for (b of c().before; track $index) { <li [innerHTML]="iso(b)"></li> }</ul>
      </section>

      @for (s of c().sections; track s.id) {
        <section class="part" [id]="s.id" [attr.aria-labelledby]="s.id + '-h'">
          <h2 [id]="s.id + '-h'">{{ s.title }}</h2>
          <p class="muted" [innerHTML]="iso(s.lead)"></p>
          @for (o of s.options; track o.title; let oi = $index) {
            <div class="card option">
              <h3>{{ s.options.length > 1 ? (('deploy.option' | t: { n: oi + 1 }) + ': ') : '' }}<span [innerHTML]="iso(o.title)"></span></h3>
              <p class="small muted" [innerHTML]="iso(o.when)"></p>
              <ol class="steps">
                @for (st of o.steps; track st.title) {
                  <li>
                    <strong [innerHTML]="iso(st.title)"></strong>
                    <p [innerHTML]="iso(st.body)"></p>
                    @if (st.code) { <app-code-block [code]="st.code" [language]="st.lang ?? 'text'" /> }
                  </li>
                }
              </ol>
            </div>
          }
        </section>
      }

      <section class="part" id="troubleshooting" aria-labelledby="trouble-h">
        <h2 id="trouble-h"><app-icon name="bug" /> {{ 'deploy.troubleshooting' | t }}</h2>
        @for (t of c().troubleshooting; track t.title) {
          <details class="card issue">
            <summary><strong [innerHTML]="iso(t.title)"></strong></summary>
            <p [innerHTML]="iso(t.body)"></p>
            @if (t.code) { <app-code-block [code]="t.code" [language]="t.lang ?? 'text'" /> }
          </details>
        }
      </section>

      <p class="callout callout-info"><app-icon name="info" /> <span [innerHTML]="iso(c().finish)"></span></p>
      <div class="actions">
        <a class="btn btn-primary" routerLink="/projects">{{ 'deploy.toProjects' | t }}</a>
        <a class="btn btn-ghost" routerLink="/showcase">{{ 'showcase.title' | t }}</a>
      </div>
    </article>
  `,
  styles: `
    .deploy { width: 100%; max-width: 52rem; margin: 0 auto; padding: 1.5rem 1rem 2.5rem; display: grid; gap: 16px; min-width: 0; }
    .deploy h1 { font-size: 1.75rem; margin: 0; }
    .deploy h2 { font-size: 1.25rem; margin: 0 0 6px; display: flex; gap: 8px; align-items: center; }
    .deploy h3 { font-size: 1.05rem; margin: 0 0 4px; }
    .deploy p { margin: 0; overflow-wrap: anywhere; }
    .lead { font-size: 1.05rem; }
    .toc ol, .card ul { margin: 0; padding-inline-start: 1.25rem; display: grid; gap: 6px; }
    .toc a { display: inline-block; min-height: 32px; padding-block: 4px; }
    .part { display: grid; gap: 10px; min-width: 0; }
    .option { display: grid; gap: 8px; min-width: 0; }
    .steps { margin: 0; padding-inline-start: 1.25rem; display: grid; gap: 14px; min-width: 0; }
    .steps li { display: grid; gap: 6px; min-width: 0; }
    .issue summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; }
    .issue[open] summary { margin-bottom: 8px; }
    .issue p { margin-bottom: 8px; }
    .callout { display: flex; gap: 8px; align-items: flex-start; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .actions .btn { min-height: 44px; }
    /* Long commands scroll inside their own block; the page never scrolls sideways. */
    .deploy, .part, .option, .steps, .steps li { grid-template-columns: minmax(0, 1fr); }
    app-code-block { display: block; min-width: 0; max-width: 100%; }
    :host ::ng-deep .code-block { max-width: 100%; min-width: 0; }
    :host ::ng-deep .code-block pre { white-space: pre; overflow-x: auto; max-width: 100%; }
  `,
})
export default class DeployPage {
  protected readonly i18n = inject(I18nService);
  protected readonly c = computed(() => (this.i18n.lang() === 'ar' ? DEPLOY_AR : DEPLOY_EN));

  protected iso(text: string): string { return isolateLatin(text, this.i18n.lang()); }

  protected jump(event: Event, id: string): void {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
