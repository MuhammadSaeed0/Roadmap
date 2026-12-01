import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../../core/api.service';
import { CURRENT_DESIGN, DesignConfig } from '../../../core/design/design.model';
import { I18nService } from '../../../core/i18n/i18n.service';
import DesignStudioPage, { contrast } from './design-studio.page';

/** Reaches the protected members the template uses, for the tests only. */
type Studio = DesignStudioPage & {
  draft: () => DesignConfig; dirty: () => boolean; canUndo: () => boolean; canRedo: () => boolean;
  change(p: Partial<DesignConfig>): void; undo(): void; redo(): void; startFrom(id: string): void;
  setToken(t: string, k: string, v: string): void; moveSection(id: string, by: number): void; toggleSection(id: string): void;
  lowContrast: () => { fg: string; bg: string }[];
};

function setup() {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: ApiService, useValue: { designVersions: () => Promise.resolve([]) } }],
  });
  TestBed.inject(I18nService).lang.set('en');
  const fixture = TestBed.createComponent(DesignStudioPage);
  fixture.detectChanges();
  return fixture.componentInstance as Studio;
}

describe('design studio', () => {
  it('measures contrast like WCAG', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
  });

  it('undoes and redoes every change, and knows when something is unsaved', () => {
    const s = setup();
    expect(s.dirty()).toBe(false);
    s.startFrom('journey');
    s.change({ radius: 4 });
    expect(s.draft().concept).toBe('journey');
    expect(s.draft().radius).toBe(4);
    expect(s.dirty()).toBe(true);
    s.undo();
    expect(s.draft().radius).toBe(14);
    s.undo();
    expect(s.draft()).toEqual(CURRENT_DESIGN);
    expect(s.canUndo()).toBe(false);
    s.redo(); s.redo();
    expect(s.draft().radius).toBe(4);
    expect(s.canRedo()).toBe(false);
    // A new change after an undo drops the redo history.
    s.undo(); s.change({ density: 'airy' });
    expect(s.canRedo()).toBe(false);
  });

  it('reorders and hides front page sections', () => {
    const s = setup();
    s.moveSection('final', -1);
    s.toggleSection('facts');
    const ids = s.draft().sections.map(x => x.id);
    expect(ids.indexOf('final')).toBe(ids.length - 2);
    expect(s.draft().sections.find(x => x.id === 'facts')!.visible).toBe(false);
  });

  it('warns about colours that are hard to read', () => {
    const s = setup();
    expect(s.lowContrast()).toEqual([]);
    s.setToken('light', 'text', '#dddddd');
    expect(s.lowContrast().some(c => c.fg === 'text' && c.bg === 'bg')).toBe(true);
    s.setToken('light', 'accent', 'not-a-colour');
    expect(s.draft().light.accent).toBeUndefined();
  });
});
