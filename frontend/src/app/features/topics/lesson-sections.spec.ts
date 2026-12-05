import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ScreenSize } from '../../core/screen';
import { LessonSections } from './lesson-sections';

describe('LessonSections', () => {
  const compact = signal(true);
  let sections: LessonSections;

  beforeEach(() => {
    compact.set(true);
    TestBed.configureTestingModule({ providers: [LessonSections, { provide: ScreenSize, useValue: { compact } }] });
    sections = TestBed.inject(LessonSections);
  });

  it('on a phone opens only the first section', () => {
    expect(sections.isOpen('tutorial')).toBe(true);
    for (const id of ['videos', 'quiz', 'practice', 'resources'] as const) expect(sections.isOpen(id)).toBe(false);
  });

  it('opens and closes a section when its heading is tapped', () => {
    sections.toggle('quiz');
    expect(sections.isOpen('quiz')).toBe(true);
    sections.toggle('tutorial');
    expect(sections.isOpen('tutorial')).toBe(false);
  });

  it('starts with the videos when the topic has no written lesson, and resets for the next topic', () => {
    sections.noTutorial();
    expect(sections.isOpen('videos')).toBe(true);
    expect(sections.isOpen('tutorial')).toBe(false);
    sections.open('resources');
    sections.reset();
    expect(sections.isOpen('tutorial')).toBe(true);
    expect(sections.isOpen('resources')).toBe(false);
  });

  it('shows every section on a wide screen', () => {
    compact.set(false);
    for (const id of ['tutorial', 'videos', 'quiz', 'practice', 'resources'] as const) expect(sections.isOpen(id)).toBe(true);
  });
});
