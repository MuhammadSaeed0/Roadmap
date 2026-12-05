import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { I18nService } from './i18n.service';

describe('page name in the browser tab', () => {
  it('shows a page’s own name (a lesson) in the current language, then the route’s name again once cleared', () => {
    const i18n = TestBed.inject(I18nService);
    const title = TestBed.inject(Title);
    i18n.lang.set('en');
    i18n.pageKey.set('nav.roadmap');
    TestBed.tick();
    const roadmap = title.getTitle();

    i18n.pageName.set({ en: 'Operators and expressions', ar: 'العوامل والتعابير' });
    TestBed.tick();
    expect(title.getTitle()).toMatch(/^Operators and expressions · /);
    i18n.lang.set('ar');
    TestBed.tick();
    expect(title.getTitle()).toMatch(/^العوامل والتعابير · /);

    i18n.lang.set('en');
    i18n.pageName.set(null);
    TestBed.tick();
    expect(title.getTitle()).toBe(roadmap);
  });
});
