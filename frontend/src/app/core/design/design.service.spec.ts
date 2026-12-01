import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../auth.service';
import { CURRENT_DESIGN, designCss, isCurrentDesign, normalizeDesign } from './design.model';
import { CONCEPTS } from './design.concepts';
import { DesignService } from './design.service';

function setup(opts: { owner: boolean; search?: string; published?: unknown }) {
  history.replaceState(null, '', '/' + (opts.search ?? ''));
  document.getElementById('site-design-config')?.remove();
  if (opts.published !== undefined) {
    const el = document.createElement('script');
    el.type = 'application/json'; el.id = 'site-design-config'; el.textContent = JSON.stringify(opts.published);
    document.body.appendChild(el);
  }
  const isOwner = signal(opts.owner);
  TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { isOwner } }] });
  const service = TestBed.inject(DesignService);
  TestBed.tick();
  return { service, isOwner };
}

const html = () => document.documentElement;

describe('site design', () => {
  afterEach(() => {
    history.replaceState(null, '', '/');
    document.getElementById('site-design-config')?.remove();
    document.getElementById('site-design')?.remove();
    document.getElementById('site-design-css')?.remove();
    for (const k of Object.keys(html().dataset)) if (!['theme', 'lang'].includes(k)) delete html().dataset[k];
  });

  it('adds nothing to the page with the current design', () => {
    setup({ owner: false });
    expect(html().dataset['design']).toBeUndefined();
    expect(document.getElementById('site-design')).toBeNull();
    expect(document.getElementById('site-design-css')).toBeNull();
  });

  it('draws the published design from index.html for everyone', () => {
    const { service } = setup({ owner: false, published: CONCEPTS.journey });
    expect(service.nav()).toBe('sidebar');
    expect(html().dataset['concept']).toBe('journey');
    expect(document.getElementById('site-design')!.textContent).toContain('--accent:#c2410c;');
    expect((document.getElementById('site-design-css') as HTMLLinkElement).getAttribute('href')).toBe('design-concepts.css');
  });

  it('ignores ?design-preview for anyone but the owner', async () => {
    setup({ owner: false, search: '?design-preview=instrument' });
    await Promise.resolve();
    expect(html().dataset['concept']).toBeUndefined();
  });

  it('shows the owner a concept named in ?design-preview', async () => {
    const { service } = setup({ owner: true, search: '?design-preview=instrument' });
    await vi.waitFor(() => expect(service.previewing()).toBe(true));
    TestBed.tick();
    expect(html().dataset['concept']).toBe('instrument');
    expect(html().dataset['nav']).toBe('rail');
  });

  it('keeps only known keys and safe values', () => {
    const c = normalizeDesign({
      concept: 'evil', nav: 'float', radius: 400, scale: 'big', motion: false,
      light: { accent: 'red;}body{display:none}', bg: '#ABCDEF', unknown: '#000000' },
      dark: { text: '</style><script>alert(1)</script>' },
      sections: [{ id: 'final', visible: false }, { id: 'nope' }, { id: 'final' }],
    });
    expect(c.concept).toBe('current');
    expect(c.nav).toBe('topbar');
    expect(c.radius).toBe(24);
    expect(c.scale).toBe(100);
    expect(c.motion).toBe(false);
    expect(c.light).toEqual({ bg: '#abcdef' });
    expect(c.dark).toEqual({});
    expect(c.sections[0]).toEqual({ id: 'final', visible: false });
    expect(c.sections.map(s => s.id).sort()).toEqual(['audience', 'facts', 'features', 'final', 'steps', 'tracks']);
    expect(designCss(c)).not.toMatch(/[<>{}]\s*body|script|red/);
  });

  it('recognises the current design whatever the order of its keys', () => {
    expect(isCurrentDesign(JSON.parse(JSON.stringify(CURRENT_DESIGN)))).toBe(true);
    expect(isCurrentDesign(CONCEPTS.editorial)).toBe(false);
  });
});
