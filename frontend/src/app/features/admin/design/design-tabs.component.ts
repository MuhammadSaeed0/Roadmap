import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/pipes';
import { IconComponent } from '../../../shared/icon.component';

/** Links between the site design pages: concepts, the studio and the health report. */
@Component({
  selector: 'app-design-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent, TranslatePipe],
  styles: `
    :host { display: block; margin-bottom: 20px; }
    nav { display: flex; flex-wrap: wrap; gap: 4px; border-bottom: 1px solid var(--border); }
    a { display: inline-flex; align-items: center; gap: 6px; padding: 10px 14px; color: var(--text-2); text-decoration: none;
        border-bottom: 2px solid transparent; margin-bottom: -1px; font-size: 0.94rem; }
    a:hover { color: var(--text); }
    a.active { color: var(--text); border-bottom-color: var(--accent); font-weight: 500; }
  `,
  template: `
    <nav [attr.aria-label]="'design.title' | t">
      <a routerLink="/admin/design" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">
        <app-icon name="layers" [size]="16" /> {{ 'design.tabs.concepts' | t }}</a>
      <a routerLink="/admin/design/studio" routerLinkActive="active" ariaCurrentWhenActive="page">
        <app-icon name="edit" [size]="16" /> {{ 'design.tabs.studio' | t }}</a>
      <a routerLink="/admin/design/report" routerLinkActive="active" ariaCurrentWhenActive="page">
        <app-icon name="chart" [size]="16" /> {{ 'design.tabs.report' | t }}</a>
    </nav>
  `,
})
export class DesignTabsComponent {}
