import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeaturesService } from '../../core/features.service';
import { I18nService } from '../../core/i18n/i18n.service';
import CommunityPage, { groupKind } from './community.page';
import { beginnerFaqs } from './community.content';

async function render(communityLinks: string[]) {
  TestBed.configureTestingModule({
    imports: [CommunityPage],
    providers: [provideRouter([]), { provide: FeaturesService, useValue: { flags: { discussions: false, reviews: false, communityLinks } } }],
  });
  TestBed.inject(I18nService).lang.set('ar');
  const fixture = TestBed.createComponent(CommunityPage);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('community page', () => {
  it('names the app the group link opens', () => {
    expect(groupKind('https://t.me/+AbC123')).toBe('telegram');
    expect(groupKind('https://chat.whatsapp.com/AbC123')).toBe('whatsapp');
    expect(groupKind('https://example.com/group')).toBe('group');
    expect(groupKind('not a link')).toBe('group');
  });

  it('has the same five beginner questions in both languages, with the same links', () => {
    const ar = beginnerFaqs('ar');
    const en = beginnerFaqs('en');
    expect(ar.length).toBe(5);
    expect(en.length).toBe(5);
    expect(ar.map(f => f.link?.path)).toEqual(en.map(f => f.link?.path));
  });

  it('gives one button per group link', async () => {
    const el = await render(['https://chat.whatsapp.com/AbC123', 'https://t.me/+AbC123']);
    expect([...el.querySelectorAll('.join-links a')].map(a => a.getAttribute('href')))
      .toEqual(['https://chat.whatsapp.com/AbC123', 'https://t.me/+AbC123']);
    expect(el.querySelector('.soon')).toBeNull();
  });

  it('says the group is not open yet and points to the roadmap while there are no links', async () => {
    const el = await render([]);
    expect(el.querySelector('.join-links')).toBeNull();
    expect(el.querySelector('.soon')?.textContent).toContain('الجروب لسه ما فتحش');
    expect(el.querySelector('.soon a')?.getAttribute('href')).toBe('/roadmap');
  });
});
