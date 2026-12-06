import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { ProjectLinks } from '../../core/models';
import { LiveLinkComponent } from './live-link.component';

const links = (over: Partial<ProjectLinks> = {}): ProjectLinks => ({
  repositoryUrl: 'https://github.com/me/app', liveUrl: 'https://my-app.pages.dev', liveStatus: 'down',
  liveCheckedAt: '2026-12-06T10:00:00Z', showInShowcase: false, ...over,
});

async function settle(fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) {
  fixture.detectChanges();
  await new Promise(r => setTimeout(r));
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('LiveLinkComponent', () => {
  function setup(initial: ProjectLinks | null) {
    const api = {
      checkLiveLink: vi.fn(() => Promise.resolve(links({ liveStatus: 'up' }))),
      setShowcase: vi.fn((_: number, show: boolean) => Promise.resolve(links({ showInShowcase: show }))),
    };
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ApiService, useValue: api }] });
    TestBed.inject(I18nService).lang.set('ar');
    const fixture = TestBed.createComponent(LiveLinkComponent);
    fixture.componentRef.setInput('projectId', 1);
    fixture.componentRef.setInput('links', initial);
    const emitted: ProjectLinks[] = [];
    fixture.componentInstance.changed.subscribe(l => { emitted.push(l); fixture.componentRef.setInput('links', l); });
    return { api, fixture, emitted };
  }

  it('shows a down link with its chip and checks it again on demand', async () => {
    const { api, fixture, emitted } = setup(links());
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.live-chip')!.getAttribute('data-live')).toBe('down');
    expect(el.querySelector('.live-chip')!.textContent).toContain('مش بيفتح');
    expect(el.querySelector('a.url')!.textContent).toContain('https://my-app.pages.dev');
    el.querySelector<HTMLButtonElement>('.btn-secondary')!.click();
    await settle(fixture);
    expect(api.checkLiveLink).toHaveBeenCalledWith(1);
    expect(emitted.at(-1)!.liveStatus).toBe('up');
    expect(el.querySelector('.live-chip')!.textContent).toContain('شغال');
  });

  it('turns the showcase opt-in on and off, and keeps it disabled without a live link', async () => {
    const { api, fixture } = setup(null);
    await settle(fixture);
    const box = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.optin input')!;
    expect(box().disabled).toBe(true);

    fixture.componentRef.setInput('links', links());
    await settle(fixture);
    expect(box().disabled).toBe(false);
    box().click();
    await settle(fixture);
    expect(api.setShowcase).toHaveBeenLastCalledWith(1, true);
    expect(box().checked).toBe(true);
    box().click();
    await settle(fixture);
    expect(api.setShowcase).toHaveBeenLastCalledWith(1, false);
  });
});
