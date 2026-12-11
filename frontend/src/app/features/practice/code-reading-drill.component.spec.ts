import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CodeReading } from '../../core/models';
import { CodeReaderComponent, splitHighlighted } from '../../shared/code-reader.component';
import { CodeReadingDrillComponent } from './code-reading-drill.component';

const KINDS = ['what', 'breaks', 'where', 'change', 'test'] as const;

function reading(unlocked: boolean, myAnswers: string[] | null = null): CodeReading {
  return {
    fileName: 'Report.cs',
    lineCount: 4,
    source: { topicId: 42, topicTitleEn: 'N+1', topicTitleAr: 'N+1', phaseId: 5, phaseTitleEn: 'EF Core', phaseTitleAr: 'EF Core' },
    questions: KINDS.map(kind => ({
      kind,
      questionEn: `Question ${kind}?`,
      questionAr: `سؤال ${kind}؟`,
      answerEn: unlocked ? `Answer ${kind}, line 3.` : null,
      answerAr: unlocked ? `إجابة ${kind}، السطر 3.` : null,
      lines: unlocked ? [3] : null,
    })),
    answersUnlocked: unlocked,
    myAnswers,
  };
}

describe('splitHighlighted()', () => {
  it('gives one entry per line and keeps a token that crosses lines valid on both', () => {
    const lines = splitHighlighted('a\n<span class="tok-comment">/* one\ntwo */</span> b');
    expect(lines).toEqual(['a', '<span class="tok-comment">/* one</span>', '<span class="tok-comment">two */</span> b']);
  });
});

describe('CodeReaderComponent', () => {
  it('numbers every line and marks the highlighted ones', async () => {
    const fixture = TestBed.createComponent(CodeReaderComponent);
    fixture.componentRef.setInput('code', 'int a = 1;\nint b = 2;\nint c = a + b;');
    fixture.componentRef.setInput('language', 'csharp');
    fixture.componentRef.setInput('highlighted', [2]);
    await fixture.whenStable();
    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('.code-reader-line');
    expect(rows.length).toBe(3);
    expect(rows[2].querySelector('.code-reader-no')?.textContent?.trim()).toBe('3');
    expect(rows[1].classList.contains('is-marked')).toBe(true);
    expect(rows[0].classList.contains('is-marked')).toBe(false);
    expect((fixture.nativeElement as HTMLElement).querySelector('textarea')).toBeNull();
  });
});

describe('CodeReadingDrillComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  async function create(r: CodeReading) {
    const fixture = TestBed.createComponent(CodeReadingDrillComponent);
    fixture.componentRef.setInput('reading', r);
    fixture.componentRef.setInput('code', 'line1\nline2\nline3\nline4');
    fixture.componentRef.setInput('language', 'csharp');
    await fixture.whenStable();
    return fixture;
  }

  it('hides the answers until they are unlocked and saves only when all five are filled', async () => {
    const fixture = await create(reading(false));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.reading-question').length).toBe(5);
    expect(el.querySelector('.reading-answer')).toBeNull();

    const saved: string[][] = [];
    fixture.componentInstance.save.subscribe(a => saved.push(a));
    const button = el.querySelector<HTMLButtonElement>('.btn-primary')!;
    button.click();
    await fixture.whenStable();
    expect(saved.length).toBe(0);
    expect(el.querySelector('.field-error')).not.toBeNull();

    el.querySelectorAll('textarea').forEach((t, i) => {
      t.value = `  answer ${i}  `;
      t.dispatchEvent(new Event('input'));
    });
    button.click();
    expect(saved).toEqual([['answer 0', 'answer 1', 'answer 2', 'answer 3', 'answer 4']]);
  });

  it('shows the explained answers with line chips that mark the lines', async () => {
    const fixture = await create(reading(true, ['a', 'b', 'c', 'd', 'e']));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.reading-answer').length).toBe(5);
    expect(el.querySelectorAll('textarea')[2].value).toBe('c');
    el.querySelector<HTMLButtonElement>('.reading-line-chips button')!.click();
    await fixture.whenStable();
    expect(el.querySelector('.code-reader-line[data-line="3"]')?.classList.contains('is-marked')).toBe(true);
    expect(el.querySelector('a[href*="phaseId=5"]')).not.toBeNull();
  });
});
