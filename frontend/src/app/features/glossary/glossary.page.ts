import { RoadmapScopeComponent } from '../../shared/roadmap-scope.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { GlossaryTerm } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { EmptyStateComponent, ErrorStateComponent, PageHeaderComponent, SkeletonComponent } from '../../shared/ui.components';

type Order = 'en' | 'ar';
interface Group { letter: string; id: string; terms: GlossaryTerm[]; }

/** Arabic sort key: the article «ال» is ignored and hamza forms of alif count as alif, as in printed dictionaries. */
export function arabicKey(value: string): string {
  return value.trim().replace(/^ال/, '').replace(/[أإآ]/g, 'ا');
}

/** Search across both languages, ignoring case and Arabic hamza differences. */
export function matches(term: GlossaryTerm, query: string): boolean {
  const q = arabicKey(query.trim().toLowerCase());
  if (!q) return true;
  return [term.term, term.arabic, term.shortEn, term.shortAr].some(text => arabicKey(text.toLowerCase()).includes(q));
}

/**
 * The bilingual glossary: every term the lessons use, in English and Arabic, with a one-line definition and the
 * topic that explains it. Listed A-Z or in Arabic alphabetical order, one letter at a time: a sticky letter bar
 * switches letters (all 185 terms on one page was about 17,700px on a phone). The search looks in every letter and
 * shows all the matches. ?q=, ?order= and ?letter= keep the view.
 */
@Component({
  selector: 'app-glossary-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RoadmapScopeComponent, RouterLink, IconComponent, TranslatePipe, PageHeaderComponent, SkeletonComponent, ErrorStateComponent, EmptyStateComponent],
  template: `
    <app-page-header [title]="'glossary.title' | t" [subtitle]="'glossary.subtitle' | t" />
    <app-roadmap-scope [(all)]="everyRoadmap" (changed)="data.reload()" />

    <div class="toolbar gl-toolbar" data-tour="glossary-search">
      <div class="field grow">
        <label for="gl-q" class="sr-only">{{ 'glossary.search' | t }}</label>
        <div class="input-icon">
          <app-icon name="search" [size]="16" />
          <input id="gl-q" type="search" class="input input-sm" [value]="query()" [placeholder]="'glossary.search' | t"
                 (input)="setQuery($any($event.target).value)" />
        </div>
      </div>
      <div class="segmented" role="radiogroup" [attr.aria-label]="'glossary.order' | t">
        <button type="button" role="radio" [attr.aria-checked]="order() === 'en'" [class.active]="order() === 'en'" (click)="setOrder('en')">{{ 'glossary.orderEn' | t }}</button>
        <button type="button" role="radio" [attr.aria-checked]="order() === 'ar'" [class.active]="order() === 'ar'" (click)="setOrder('ar')">{{ 'glossary.orderAr' | t }}</button>
      </div>
    </div>

    @if (data.initialLoading()) {
      <div class="card"><app-skeleton [rows]="8" /></div>
    } @else if (data.error()) {
      <app-error-state [error]="data.error()" (retry)="data.reload()" />
    } @else {
      @if (groups().length === 0) {
        <p class="small muted" aria-live="polite">{{ 'glossary.count' | t: { n: 0 } }}</p>
        <app-empty-state icon="search" [title]="'glossary.empty' | t" />
      } @else {
        <!-- Sticky under the top bar; one scrolling row on phones, with large tap targets. -->
        <nav class="gl-letters" [attr.aria-label]="'glossary.letters' | t">
          @for (g of groups(); track g.letter) {
            <a [href]="'#gl-' + g.id" [class.active]="!searching() && g.letter === current()?.letter"
               [attr.aria-current]="!searching() && g.letter === current()?.letter ? 'true' : null"
               (click)="pick($event, g)">{{ g.letter }}</a>
          }
        </nav>
        <p class="small muted" aria-live="polite">
          @if (searching()) { {{ 'glossary.results' | t: { n: visible().length } }} }
          @else { {{ 'glossary.inLetter' | t: { n: current()!.terms.length, letter: current()!.letter, total: visible().length } }} }
        </p>
        <div class="gl-groups" data-tour="glossary-list">
          @for (g of shownGroups(); track g.letter) {
            <section class="card gl-group" [id]="'gl-' + g.id" [attr.aria-labelledby]="'gl-h-' + g.id">
              <h2 class="gl-letter" [id]="'gl-h-' + g.id">{{ g.letter }}</h2>
              <dl class="gl-list">
                @for (t of g.terms; track t.term) {
                  <div class="gl-item">
                    <dt>
                      <bdi dir="ltr" class="gl-term">{{ t.term }}</bdi>
                      <span class="gl-arabic" lang="ar" dir="rtl">{{ t.arabic }}</span>
                    </dt>
                    <dd>
                      <p>{{ i18n.pick(t.shortEn, t.shortAr) }}</p>
                      <a class="gl-topic small" [routerLink]="['/topics', t.topicId]">
                        <app-icon name="book" [size]="13" /> {{ 'glossary.learnIt' | t }}: {{ i18n.pick(t.topicTitleEn, t.topicTitleAr) }}
                      </a>
                    </dd>
                  </div>
                }
              </dl>
            </section>
          }
        </div>
        @if (!searching()) {
          <div class="gl-steps">
            @if (neighbour(-1); as prev) {
              <button type="button" class="btn btn-secondary btn-sm" (click)="go(prev)">{{ 'glossary.prevLetter' | t: { letter: prev.letter } }}</button>
            }
            @if (neighbour(1); as next) {
              <button type="button" class="btn btn-secondary btn-sm push-end" (click)="go(next)">{{ 'glossary.nextLetter' | t: { letter: next.letter } }}</button>
            }
          </div>
        }
      }
    }
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    .gl-toolbar { align-items: center; }
    .gl-letters {
      position: sticky; top: var(--topbar-h); z-index: 5; display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 12px;
      padding: 8px 0; background: var(--bg);
    }
    .gl-letters a {
      min-width: 40px; height: 40px; display: inline-grid; place-items: center; padding: 0 8px; flex: none;
      border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); font-weight: 600;
    }
    .gl-letters a:hover { border-color: var(--accent); text-decoration: none; }
    .gl-letters a.active { background: var(--accent); border-color: var(--accent); color: var(--on-accent, #fff); }
    .gl-steps { display: flex; gap: 8px; margin-top: 16px; flex-wrap: wrap; }
    /* Phones: one row that scrolls sideways, so the bar stays short while it sticks; 44px targets. */
    @container (max-width: 640px) {
      .gl-letters { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-inline: -4px; padding-inline: 4px; }
      .gl-letters::-webkit-scrollbar { display: none; }
      .gl-letters a { min-width: 44px; height: 44px; }
    }
    .gl-groups { display: grid; gap: 16px; }
    .gl-group { margin: 0; scroll-margin-top: 88px; }
    .gl-letter { font-size: 1.4rem; margin: 0 0 8px; color: var(--accent); }
    .gl-list { margin: 0; display: grid; gap: 0; }
    .gl-item { padding: 12px 0; border-top: 1px solid var(--border); display: grid; grid-template-columns: minmax(180px, 1fr) 2fr; gap: 4px 16px; }
    .gl-item:first-child { border-top: 0; }
    .gl-item dt { display: flex; flex-direction: column; gap: 2px; }
    .gl-term { font-weight: 600; font-family: var(--font-mono, inherit); }
    .gl-arabic { color: var(--text-2); }
    .gl-item dd { margin: 0; }
    .gl-item dd p { margin: 0 0 4px; line-height: 1.7; }
    .gl-topic { display: inline-flex; align-items: center; gap: 4px; }
    @media (max-width: 960px) { .gl-topic { min-height: 44px; } }
    @container (max-width: 640px) { .gl-item { grid-template-columns: minmax(0, 1fr); } }
    .gl-group, .gl-groups { scroll-margin-top: calc(var(--topbar-h) + 72px); }
  `,
})
export default class GlossaryPage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18nService);
  private readonly params = inject(ActivatedRoute).snapshot.queryParamMap;

  /** Show every roadmap's content instead of the learner's roadmap only. */
  protected readonly everyRoadmap = signal(false);
  protected readonly data = createLoader(() => this.api.glossary(this.everyRoadmap()));
  protected readonly query = signal(this.params.get('q') ?? '');
  /** Arabic order by default for Arabic readers; the choice is kept in ?order=. */
  protected readonly order = signal<Order>((this.params.get('order') as Order | null) ?? (this.i18n.lang() === 'ar' ? 'ar' : 'en'));

  protected readonly visible = computed(() => (this.data.value() ?? []).filter(t => matches(t, this.query())));
  /** A search is typed: the matches of every letter are shown together. */
  protected readonly searching = computed(() => this.query().trim().length > 0);
  /** The letter shown when not searching (?letter=); the first letter when none is chosen or it has no terms. */
  protected readonly letter = signal(this.params.get('letter') ?? '');

  /** Terms grouped by first letter, in the chosen alphabet. */
  protected readonly groups = computed(() => {
    const byArabic = this.order() === 'ar';
    const key = (t: GlossaryTerm) => (byArabic ? arabicKey(t.arabic) : t.term.toLowerCase());
    const sorted = [...this.visible()].sort((a, b) => key(a).localeCompare(key(b), byArabic ? 'ar' : 'en'));
    const groups: Group[] = [];
    for (const t of sorted) {
      const first = key(t).charAt(0);
      const letter = byArabic ? first : /[a-z]/.test(first) ? first.toUpperCase() : '#';
      const last = groups[groups.length - 1];
      if (last?.letter === letter) last.terms.push(t);
      else groups.push({ letter, id: `${byArabic ? 'ar' : 'en'}-${groups.length}`, terms: [t] });
    }
    return groups;
  });

  protected readonly current = computed(() => this.groups().find(g => g.letter === this.letter()) ?? this.groups()[0]);
  /** One letter at a time; every matching letter while searching. */
  protected readonly shownGroups = computed(() => (this.searching() ? this.groups() : this.current() ? [this.current()!] : []));

  /** The letter before (-1) or after (1) the one shown. */
  protected neighbour(step: -1 | 1): Group | undefined {
    const groups = this.groups();
    const at = groups.indexOf(this.current()!);
    return at < 0 ? undefined : groups[at + step];
  }

  /** From the letter bar: show that letter, or while searching, scroll to its matches. */
  protected pick(event: Event, group: Group): void {
    event.preventDefault();
    if (this.searching()) {
      document.getElementById('gl-' + group.id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      return;
    }
    this.go(group);
  }

  /** Shows a letter and brings the top of the list into view. */
  protected go(group: Group): void {
    this.letter.set(group.letter);
    this.syncUrl();
    setTimeout(() => {
      // Back to the top of the list if it was scrolled past, and keep the chosen letter visible in the bar.
      const list = document.querySelector<HTMLElement>('.gl-groups');
      if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView?.({ block: 'start' });
      document.querySelector('.gl-letters a.active')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }, 0);
  }

  protected setQuery(value: string): void {
    this.query.set(value);
    this.syncUrl();
  }

  protected setOrder(order: Order): void {
    this.order.set(order);
    // The other alphabet: start from its first letter.
    this.letter.set('');
    this.syncUrl();
  }

  private syncUrl(): void {
    void this.router.navigate([], {
      queryParams: { q: this.query() || null, order: this.order(), letter: this.searching() ? null : this.current()?.letter ?? null },
      replaceUrl: true,
    });
  }
}
