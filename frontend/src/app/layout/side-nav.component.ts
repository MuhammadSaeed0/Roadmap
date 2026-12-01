import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NavLayout } from '../core/design/design.model';
import { TranslatePipe } from '../core/i18n/pipes';
import { IconComponent } from '../shared/icon.component';

export interface SideNavGroup { key: string; items: { path: string; key: string; icon: string }[] }

/**
 * The app's menu as a column beside the page, for designs that ask for it: "sidebar" shows the names,
 * "rail" only the icons (the name is the tooltip and the accessible label). Loaded with @defer, so the default
 * top-bar menu doesn't carry this code. On narrow screens it is hidden and the top bar's menu button is used.
 */
@Component({
  selector: 'app-side-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent, TranslatePipe],
  host: { '[attr.data-mode]': 'mode()' },
  template: `
    <nav class="sn" [attr.aria-label]="'common.menu' | t">
      @for (group of groups(); track group.key) {
        <div class="sn-group">
          @if (mode() === 'sidebar' && group.items.length > 1) { <p class="sn-label">{{ group.key | t }}</p> }
          <ul role="list">
            @for (item of group.items; track item.path) {
              <li>
                <a class="sn-link" [routerLink]="item.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: item.path === '/' }"
                   #rla="routerLinkActive" [attr.aria-current]="rla.isActive ? 'page' : null"
                   [attr.title]="mode() === 'rail' ? (item.key | t) : null" [attr.aria-label]="mode() === 'rail' ? (item.key | t) : null">
                  <app-icon [name]="item.icon" [size]="18" />
                  @if (mode() === 'sidebar') { <span>{{ item.key | t }}</span> }
                </a>
              </li>
            }
          </ul>
        </div>
      }
    </nav>
  `,
})
export class SideNavComponent {
  readonly groups = input.required<readonly SideNavGroup[]>();
  readonly mode = input.required<NavLayout>();
}
