import '../../core/i18n/design-strings';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { HeroLayout } from '../../core/design/design.model';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { IconComponent } from '../../shared/icon.component';

/**
 * The landing hero's visual in the redesign concepts. Only loaded (with @defer) when a design other than the
 * current one asks for it, so the default landing page doesn't carry this code.
 *
 * Everything shown is real: the lesson excerpt is the first lesson of "Variables and types"
 * (SeedData/tutorials/01-csharp-fundamentals.json), the exercise is algo-fizzbuzz with its four tests
 * (SeedData/practice-files/algo-fizzbuzz), and the map lists the published phases from GET /api/catalog.
 */
@Component({
  selector: 'app-landing-visual',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe],
  template: `
    @switch (kind()) {
      @case ('editorial') {
        <figure class="lv-page" [attr.aria-label]="'design.visual.lessonLabel' | t">
          <p class="lv-page-kicker">{{ 'design.visual.lessonKicker' | t }}</p>
          <h2 class="lv-page-title">{{ i18n.pick(lesson.titleEn, lesson.titleAr) }}</h2>
          <p class="lv-page-body">{{ i18n.pick(lesson.bodyEn, lesson.bodyAr) }}</p>
          <pre class="lv-code" dir="ltr"><code>{{ lesson.code }}</code></pre>
          <figcaption class="lv-out" dir="ltr"><span>Output</span> {{ lesson.output }}</figcaption>
        </figure>
      }
      @case ('code') {
        <figure class="lv-ide" dir="ltr" [attr.aria-label]="'design.visual.exerciseLabel' | t">
          <div class="lv-ide-bar"><span class="lv-dot"></span><span class="lv-dot"></span><span class="lv-dot"></span>
            <span class="lv-file">Algo.cs</span><kbd class="lv-key">Ctrl</kbd><kbd class="lv-key">Enter</kbd></div>
          <pre class="lv-code lv-ide-code"><code>{{ exercise }}</code></pre>
          <ul class="lv-tests" role="list">
            @for (t of tests; track t) { <li><app-icon name="check" [size]="14" /> {{ t }}</li> }
          </ul>
          <figcaption class="lv-ide-status"><span class="lv-pass"></span> 4/4 tests passed</figcaption>
        </figure>
      }
      @case ('map') {
        <figure class="lv-map" [attr.aria-label]="'design.visual.mapLabel' | t">
          <ol class="lv-stops" role="list">
            @for (p of phases(); track p.id; let i = $index) {
              <li class="lv-stop" [class.lv-stop-done]="i < 2">
                <span class="lv-stop-num"><bdi dir="ltr">{{ i + 1 }}</bdi></span>
                <span class="lv-stop-name">{{ i18n.pick(p.titleEn, p.titleAr) }}</span>
              </li>
            } @empty {
              @for (n of placeholders; track n) { <li class="lv-stop lv-stop-wait"><span class="lv-stop-num"></span><span class="lv-stop-name"></span></li> }
            }
            <li class="lv-stop lv-stop-goal"><span class="lv-stop-num"><app-icon name="briefcase" [size]="14" /></span>
              <span class="lv-stop-name">{{ 'landing.artGoal' | t }}</span></li>
          </ol>
        </figure>
      }
    }
  `,
})
export class LandingVisualComponent {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  readonly kind = input.required<HeroLayout>();

  protected readonly lesson = {
    titleEn: 'Declaring variables', titleAr: 'تعريف المتغيرات',
    bodyEn: 'A variable is a named place that holds a value. In C# every variable has a type, and the type cannot change later.',
    bodyAr: 'المتغير مكان له اسم يحفظ قيمة. في C# لكل متغير نوع، ولا يتغير النوع لاحقًا.',
    code: 'int age = 30;\nstring name = "Sara";\nbool isActive = true;\n\nConsole.WriteLine(name);\nConsole.WriteLine(age);',
    output: 'Sara · 30',
  };

  protected readonly exercise = [
    'public static List<string> FizzBuzz(int n)',
    '{',
    '    var result = new List<string>();',
    '    for (var i = 1; i <= n; i++)',
    '        result.Add(i % 15 == 0 ? "FizzBuzz"',
    '                 : i % 3 == 0 ? "Fizz"',
    '                 : i % 5 == 0 ? "Buzz" : i.ToString());',
    '    return result;',
    '}',
  ].join('\n');
  protected readonly tests = ['First five values', '15 is FizzBuzz', 'Returns n items', 'Zero gives an empty list'];

  protected readonly placeholders = Array.from({ length: 14 }, (_, i) => i);
  private readonly catalog = createLoader(() => this.api.catalog());
  protected readonly phases = computed(() => [...(this.catalog.value()?.phases ?? [])].sort((a, b) => a.order - b.order));
}
