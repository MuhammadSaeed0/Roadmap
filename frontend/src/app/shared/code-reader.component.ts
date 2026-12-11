import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input } from '@angular/core';
import { highlight } from './highlight';

/**
 * Splits highlighted HTML into one string per source line. highlight() wraps tokens in <span class="…">, and a token
 * such as a template string or a block comment can cross a line break: the span is closed at the end of the line and
 * opened again at the start of the next one, so every line is valid HTML on its own.
 */
export function splitHighlighted(html: string): string[] {
  const lines: string[] = [];
  let open: string | null = null;
  for (const raw of html.split('\n')) {
    let line = (open ?? '') + raw;
    const tags = raw.match(/<span class="[^"]*">|<\/span>/g) ?? [];
    for (const tag of tags) open = tag === '</span>' ? null : tag;
    if (open) line += '</span>';
    lines.push(line);
  }
  return lines;
}

/**
 * A read-only file viewer with line numbers, for code-reading drills. It never edits or runs code (the Practice Lab
 * editor is a different component). Lines listed in `highlighted` are marked, and scrollToLine() brings one into view.
 */
@Component({
  selector: 'app-code-reader',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="code-reader" dir="ltr">
      <figcaption class="code-reader-head">
        <span class="code-reader-name">{{ fileName() }}</span>
        <span class="code-reader-count">{{ lineLabel() }}</span>
      </figcaption>
      <div class="code-reader-body" tabindex="0" role="region" [attr.aria-label]="fileName()">
        <ol class="code-reader-lines">
          @for (line of lines(); track $index) {
            <li class="code-reader-line" [class.is-marked]="marked().has($index + 1)" [attr.data-line]="$index + 1">
              <span class="code-reader-no" aria-hidden="true">{{ $index + 1 }}</span>
              <code [innerHTML]="line || ' '"></code>
            </li>
          }
        </ol>
      </div>
    </figure>
  `,
})
export class CodeReaderComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly code = input.required<string>();
  readonly language = input<string | null>(null);
  readonly fileName = input('');
  /** Already translated, e.g. "64 lines". */
  readonly lineLabel = input('');
  readonly highlighted = input<readonly number[]>([]);

  protected readonly lines = computed(() => splitHighlighted(highlight(this.code(), this.language())));
  protected readonly marked = computed(() => new Set(this.highlighted()));

  /** Scrolls the line into view inside the viewer (and the page, when the viewer is off screen). */
  scrollToLine(line: number): void {
    const row = this.host.nativeElement.querySelector<HTMLElement>(`[data-line="${line}"]`);
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    row?.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }
}
