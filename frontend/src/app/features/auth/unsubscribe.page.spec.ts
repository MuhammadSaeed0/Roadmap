import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import UnsubscribePage from './unsubscribe.page';

function setup(token: string | null, result: Promise<void>, kind?: string) {
  const calls: string[] = [];
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ ...(token ? { token } : {}), ...(kind ? { kind } : {}) }) } } },
      { provide: AuthService, useValue: { account: signal(null), restore: () => Promise.resolve() } },
      { provide: ApiService, useValue: { unsubscribeDigest: (t: string) => { calls.push(t); return result; } } },
    ],
  });
  TestBed.inject(I18nService).lang.set('en');
  const fixture = TestBed.createComponent(UnsubscribePage);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, calls };
}

describe('Unsubscribe page', () => {
  it('talks about the comeback email when the link says so', async () => {
    const { fixture, el, calls } = setup('abc', Promise.resolve(), 'comeback');
    expect(el.textContent).toContain('after a few days away');
    el.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(calls).toEqual(['abc']);
    expect(el.textContent).toContain('You won’t get that email any more.');
  });

  it('waits for a click before using the link, so mail scanners can’t unsubscribe anyone', async () => {
    const { fixture, el, calls } = setup('abc', Promise.resolve());
    expect(calls).toEqual([]);
    el.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(calls).toEqual(['abc']);
    expect(el.textContent).toContain('You won’t get the weekly email any more.');
  });

  it('explains what to do when the link is missing or refused', async () => {
    expect(setup(null, Promise.resolve()).el.textContent).toContain('This link isn’t valid');
    TestBed.resetTestingModule();
    const { fixture, el } = setup('bad', Promise.reject(new Error('400')));
    el.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('This link isn’t valid');
  });
});
