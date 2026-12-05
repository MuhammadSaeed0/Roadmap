import { ChangeDetectionStrategy, Component, Directive, Injectable, computed, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ScreenSize } from '../../core/screen';
import { IconComponent } from '../../shared/icon.component';

/** The lesson's long sections, in page order. On a phone the first is open and the others start closed. */
export const FOLDING_SECTIONS = ['tutorial', 'videos', 'quiz', 'practice', 'resources'] as const;
export type FoldingSection = (typeof FOLDING_SECTIONS)[number];

/**
 * Which of the lesson's long sections are open (topic-detail.page.ts provides one per page). On a phone or small
 * tablet the page is about 9,000px tall when everything is open, so the sections fold: the first one is open, the
 * others show only their heading until tapped. Wider screens always show everything.
 */
@Injectable()
export class LessonSections {
  /** True where sections fold (phones and small tablets). */
  readonly folding = inject(ScreenSize).compact;
  private readonly first = signal<FoldingSection>('tutorial');
  private readonly toggled = signal<ReadonlyMap<FoldingSection, boolean>>(new Map());
  /** Open sections; on a wide screen every section is open. */
  readonly openIds = computed(() => new Set(FOLDING_SECTIONS.filter((id) => this.toggled().get(id) ?? id === this.first())));

  isOpen(id: FoldingSection): boolean {
    return !this.folding() || this.openIds().has(id);
  }

  toggle(id: FoldingSection): void {
    this.toggled.update((m) => new Map(m).set(id, !this.isOpen(id)));
  }

  /** Opens a section, for example before scrolling to it from the "On this page" list. */
  open(id: string): void {
    if ((FOLDING_SECTIONS as readonly string[]).includes(id)) this.toggled.update((m) => new Map(m).set(id as FoldingSection, true));
  }

  /** A topic without a written lesson starts with its videos open instead. */
  noTutorial(): void {
    this.first.set('videos');
  }

  /** Back to the starting state, for the next topic. */
  reset(): void {
    this.first.set('tutorial');
    this.toggled.set(new Map());
  }
}

/**
 * The heading of a lesson section. On a phone it is a button that opens and closes the section (aria-expanded,
 * aria-controls point at the section's body, see FoldBodyDirective); on wider screens a plain heading.
 * Usage: <h2 class="section-title" [appFoldHead]="'videos'"><app-icon name="video" /> Videos</h2>
 */
@Component({
  selector: '[appFoldHead]',
  imports: [NgTemplateOutlet, IconComponent],
  host: { class: 'fold-head' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #label><ng-content /></ng-template>
    @if (sections && sections.folding()) {
      <button type="button" class="fold-toggle" [attr.aria-expanded]="sections.isOpen(appFoldHead())"
              [attr.aria-controls]="appFoldHead() + '-body'" (click)="sections.toggle(appFoldHead())">
        <ng-container [ngTemplateOutlet]="label" />
        <app-icon name="chevron-down" [size]="18" class="fold-chev" />
      </button>
    } @else {
      <ng-container [ngTemplateOutlet]="label" />
    }
  `,
})
export class FoldHeadComponent {
  readonly appFoldHead = input.required<FoldingSection>();
  protected readonly sections = inject(LessonSections, { optional: true });
}

/** The body of a lesson section: hidden while folded (kept in the page, so answers and a playing video survive). */
@Directive({
  selector: '[appFoldBody]',
  host: { '[id]': "sections ? appFoldBody() + '-body' : null", '[hidden]': '!open()' },
})
export class FoldBodyDirective {
  readonly appFoldBody = input.required<FoldingSection>();
  protected readonly sections = inject(LessonSections, { optional: true });
  protected readonly open = computed(() => !this.sections || this.sections.isOpen(this.appFoldBody()));
}
