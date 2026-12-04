import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { FILTER_SKILLS, ProjectSummary, SKILLS } from '../../core/models';
import GuidesPage from '../guides/guides.page';
import ResourcesPage from '../resources/resources.page';
import ProjectsPage from './projects.page';

async function render(page: Type<unknown>, api: Partial<ApiService>): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: ApiService, useValue: api }],
  });
  TestBed.inject(I18nService).lang.set('en');
  const fixture = TestBed.createComponent(page);
  fixture.detectChanges();
  for (let i = 0; i < 2; i++) {
    await new Promise(r => setTimeout(r, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }
  return fixture.nativeElement as HTMLElement;
}

const options = (el: HTMLElement, id: string) => [...el.querySelectorAll(`#${id} option`)].map(o => o.getAttribute('value'));

const project = (id: number, status: ProjectSummary['status']): ProjectSummary => ({
  id, slug: 'p' + id, order: id, titleEn: 'Project ' + id, titleAr: 'مشروع ' + id, summaryEn: '', summaryAr: '', techStack: 'ASP.NET Core',
  startAfterPhase: { id: 1, slug: 'p1', order: 1, titleEn: 'Phase 1', titleAr: 'مرحلة 1' },
  totalTasks: 10, completedTasks: status === 'notStarted' ? 0 : 3, inProgressTasks: 0, blockedTasks: 0, percent: 0, status,
  currentMilestoneEn: null, currentMilestoneAr: null, changeRequestsUnlocked: 0, changeRequestsDone: 0, portfolioDone: 0, portfolioTotal: 4,
});

describe('Content that does not match the site', () => {
  it('leaves AI, Kotlin and Android out of the skill filters only', () => {
    expect(FILTER_SKILLS).not.toContain('AI');
    expect(FILTER_SKILLS).not.toContain('Kotlin');
    expect(FILTER_SKILLS).not.toContain('Android');
    expect(FILTER_SKILLS.length).toBe(SKILLS.length - 3);
    // The full list is untouched, so stored data keeps its skills.
    expect(SKILLS).toContain('Kotlin');
  });

  it('offers no AI, Kotlin or Android filter on the project library', async () => {
    const el = await render(GuidesPage, { guidedProjects: () => Promise.resolve([]) });
    const skills = options(el, 'guide-skill');
    expect(skills).toContain('CSharp');
    expect(skills).not.toContain('AI');
    expect(skills).not.toContain('Kotlin');
    expect(skills).not.toContain('Android');
  });

  it('offers no AI, Kotlin or Android filter on the resources page', async () => {
    const el = await render(ResourcesPage, { resources: () => Promise.resolve([]) });
    const skills = options(el, 'res-skill');
    expect(skills).toContain('Angular');
    expect(skills).not.toContain('AI');
    expect(skills).not.toContain('Kotlin');
    expect(skills).not.toContain('Android');
  });

  it('shows the change requests line only on a started project', async () => {
    const el = await render(ProjectsPage, { projects: () => Promise.resolve([project(1, 'active'), project(2, 'notStarted')]) });
    const [started, fresh] = [...el.querySelectorAll('.project-card')];
    expect(started.textContent).toContain('Change requests');
    expect(fresh.textContent).not.toContain('Change requests');
  });
});
