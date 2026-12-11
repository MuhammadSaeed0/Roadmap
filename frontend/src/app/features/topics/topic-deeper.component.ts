import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/pipes';
import { DeepLayer } from '../../core/models';
import { CodeBlockComponent } from '../../shared/code-block.component';
import { IconComponent } from '../../shared/icon.component';

/**
 * «طبقة أعمق»: the optional second layer of a topic, under its lessons. It starts closed on every screen and shows only
 * its heading, so the page is no longer than before. The content is loaded while the page is idle, so opening it is
 * instant and nothing jumps after the first paint of the open section.
 */
@Component({
  selector: 'app-topic-deeper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe, LocalizePipe, CodeBlockComponent],
  styles: `
    .deeper-toggle {
      display: flex; align-items: center; gap: 10px; width: 100%; padding: 0; border: 0; background: none; color: inherit;
      font: inherit; text-align: start; cursor: pointer;
    }
    .deeper-toggle .chev { margin-inline-start: auto; flex: none; transition: transform 0.15s; }
    .deeper-toggle[aria-expanded='true'] .chev { transform: rotate(180deg); }
    .deeper-hint { margin: 6px 0 0; color: var(--text-2); font-size: 0.88rem; }
    .deeper-body { display: flex; flex-direction: column; gap: 28px; margin-top: 18px; min-width: 0; }
    .deeper-body h3 { display: flex; align-items: center; gap: 8px; font-size: 1.05rem; margin: 0 0 10px; }
    .deeper-body p, .deeper-body li { line-height: 1.7; }
    .deeper-part { min-width: 0; }
    .snip-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 12px; padding: 0; list-style: none; }
    .snip-tabs button {
      min-width: 36px; height: 36px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface);
      color: var(--text-2); font-variant-numeric: tabular-nums; cursor: pointer;
    }
    .snip-tabs button.active { background: var(--accent-soft); color: var(--accent-text); border-color: var(--accent); font-weight: 600; }
    .snip-title { font-weight: 600; margin: 0 0 8px; }
    .deeper-label { margin: 12px 0 6px; font-size: 0.82rem; font-weight: 600; color: var(--text-2); }
    .deeper-output {
      margin: 0; padding: 12px 16px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface-2);
      font-family: var(--font-mono, monospace); font-size: 0.85rem; white-space: pre-wrap; overflow-wrap: anywhere; direction: ltr; text-align: left;
    }
    .snip-note { margin: 10px 0 0; color: var(--text-2); }
    .mistake { padding: 14px 0; border-top: 1px solid var(--border); }
    .mistake:first-of-type { border-top: 0; padding-top: 0; }
    .mistake h4 { margin: 0 0 8px; font-size: 0.98rem; }
    .wrong-right { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .wrong-right > div { min-width: 0; }
    .tag { display: inline-flex; align-items: center; gap: 4px; margin-bottom: 6px; font-size: 0.8rem; font-weight: 600; }
    .tag.wrong { color: var(--danger); }
    .tag.right { color: var(--success); }
    .lab-meta { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
    .lab-steps { margin: 0 0 10px; padding-inline-start: 22px; }
    .qa details { border-top: 1px solid var(--border); padding: 10px 0; }
    .qa details:first-child { border-top: 0; }
    .qa summary { cursor: pointer; font-weight: 600; line-height: 1.6; }
    .qa details p { margin: 8px 0 0; color: var(--text-2); }
    .spoken { margin: 0; padding: 14px 16px; border-inline-start: 4px solid var(--accent); border-radius: var(--radius-sm); background: var(--surface-2); line-height: 1.8; }
    @media (max-width: 720px) {
      .wrong-right { grid-template-columns: minmax(0, 1fr); }
      .deeper-output { padding: 10px 12px; font-size: 0.8rem; }
    }
  `,
  template: `
    <section class="card content-section deeper" id="deeper" aria-labelledby="deeper-h">
      <h2 id="deeper-h" class="section-title">
        <button type="button" class="deeper-toggle" [attr.aria-expanded]="open()" aria-controls="deeper-body" (click)="toggle()">
          <app-icon name="layers" /> <span>{{ 'deeper.title' | t }}</span>
          <app-icon name="chevron-down" [size]="18" class="chev" />
        </button>
      </h2>
      <p class="deeper-hint">{{ 'deeper.hint' | t }}</p>

      @if (open()) {
        <div class="deeper-body" id="deeper-body">
          @if (layer(); as d) {
            <div class="deeper-part">
              <h3><app-icon name="briefcase" [size]="18" /> {{ 'deeper.scenario' | t }}</h3>
              <p>{{ d | loc: 'scenario' }}</p>
            </div>

            <div class="deeper-part">
              <h3><app-icon name="code" [size]="18" /> {{ 'deeper.snippets' | t: { n: d.snippets.length } }}</h3>
              <ol class="snip-tabs" [attr.aria-label]="'deeper.snippetsNav' | t">
                @for (s of d.snippets; track $index) {
                  <li><button type="button" [class.active]="$index === snippet()" [attr.aria-current]="$index === snippet() ? 'step' : null"
                              [attr.aria-label]="(s | loc: 'title')" (click)="snippet.set($index)">{{ $index + 1 }}</button></li>
                }
              </ol>
              @if (d.snippets[snippet()]; as s) {
                <p class="snip-title">{{ s | loc: 'title' }}</p>
                <app-code-block [code]="s.code" [language]="s.language || 'csharp'" />
                <p class="deeper-label">{{ 'tutorial.output' | t }}</p>
                <pre class="deeper-output">{{ s.output }}</pre>
                <p class="snip-note">{{ s | loc: 'note' }}</p>
              }
            </div>

            <div class="deeper-part">
              <h3><app-icon name="alert" [size]="18" /> {{ 'deeper.mistakes' | t }}</h3>
              @for (m of d.mistakes; track $index) {
                <div class="mistake">
                  <h4>{{ $index + 1 }}. {{ m | loc: 'title' }}</h4>
                  <div class="wrong-right">
                    <div>
                      <span class="tag wrong"><app-icon name="x" [size]="14" /> {{ 'deeper.wrong' | t }}</span>
                      <app-code-block [code]="m.wrong" [language]="m.language || 'csharp'" />
                    </div>
                    <div>
                      <span class="tag right"><app-icon name="check" [size]="14" /> {{ 'deeper.right' | t }}</span>
                      <app-code-block [code]="m.right" [language]="m.language || 'csharp'" />
                    </div>
                  </div>
                  <p class="snip-note">{{ m | loc: 'why' }}</p>
                </div>
              }
            </div>

            <div class="deeper-part">
              <h3><app-icon name="flask" [size]="18" /> {{ 'deeper.lab' | t }}</h3>
              <div class="lab-meta">
                <span class="chip chip-sm"><app-icon name="clock" [size]="12" /> {{ 'common.minutes' | t: { n: d.lab.minutes } }}</span>
              </div>
              <p class="snip-title">{{ d.lab | loc: 'title' }}</p>
              <p>{{ d.lab | loc: 'goal' }}</p>
              <ol class="lab-steps">
                @for (step of steps(d); track $index) { <li>{{ step }}</li> }
              </ol>
              <p><strong>{{ 'deeper.doneWhen' | t }}</strong> {{ d.lab | loc: 'doneWhen' }}</p>
            </div>

            <div class="deeper-part qa">
              <h3><app-icon name="message-square" [size]="18" /> {{ 'deeper.questions' | t }}</h3>
              @for (q of d.questions; track $index) {
                <details>
                  <summary>{{ q | loc: 'question' }}</summary>
                  <p>{{ q | loc: 'answer' }}</p>
                </details>
              }
            </div>

            <div class="deeper-part">
              <h3><app-icon name="play" [size]="18" /> {{ 'deeper.spoken' | t }}</h3>
              <p class="deeper-hint">{{ 'deeper.spokenHint' | t }}</p>
              <blockquote class="spoken">{{ d | loc: 'spoken' }}</blockquote>
            </div>
          } @else if (failed()) {
            <p class="muted">{{ 'deeper.failed' | t }} <button type="button" class="btn btn-ghost btn-sm" (click)="load()">{{ 'common.retry' | t }}</button></p>
          } @else {
            <p class="muted" role="status">{{ 'common.loading' | t }}</p>
          }
        </div>
      }
    </section>
  `,
})
export class TopicDeeperComponent {
  private readonly api = inject(ApiService);
  private readonly i18n = inject(I18nService);
  readonly topicId = input.required<number>();

  protected readonly open = signal(false);
  protected readonly layer = signal<DeepLayer | null>(null);
  protected readonly failed = signal(false);
  protected readonly snippet = signal(0);
  private loading = 0;

  constructor() {
    // A new topic: closed again, and its layer is fetched once the page has settled.
    effect(() => {
      const id = this.topicId();
      untracked(() => {
        this.open.set(false);
        this.layer.set(null);
        this.snippet.set(0);
        const idle = (globalThis as { requestIdleCallback?: (cb: () => void, o?: object) => void }).requestIdleCallback;
        if (idle) idle(() => this.load(id), { timeout: 2000 });
        else setTimeout(() => this.load(id), 300);
      });
    });
  }

  protected toggle(): void {
    this.open.update(v => !v);
    if (this.open() && !this.layer()) void this.load();
  }

  /** Opens the section, for the "On this page" list. */
  expand(): void {
    if (!this.open()) this.toggle();
  }

  protected async load(id = this.topicId()): Promise<void> {
    if (this.layer() || this.loading === id) return;
    this.loading = id;
    this.failed.set(false);
    try {
      const layer = await this.api.deepLayer(id);
      if (id === this.topicId()) this.layer.set(layer);
    } catch {
      if (id === this.topicId()) this.failed.set(true);
    } finally {
      if (this.loading === id) this.loading = 0;
    }
  }

  protected steps(d: DeepLayer): string[] {
    return d.lab.stepsEn.map((en, i) => this.i18n.pick(en, d.lab.stepsAr[i]));
  }
}
