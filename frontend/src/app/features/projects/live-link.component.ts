import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/api-error';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { FormatDatePipe, TranslatePipe } from '../../core/i18n/pipes';
import { ProjectLinks } from '../../core/models';
import { ToastService } from '../../core/ui-services';
import { IconComponent } from '../../shared/icon.component';

/**
 * Under the project's link form: the saved live link (wrapping, never overflowing) with a copy button, the result of
 * its last check as a chip, the "check the link" button, and the opt-in to list the project on /showcase.
 */
@Component({
  selector: 'app-live-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, TranslatePipe, FormatDatePipe],
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; border-top: 1px solid var(--border); padding-top: 12px; margin-top: 12px; }
    .saved { display: flex; flex-direction: column; gap: 6px; }
    .url { overflow-wrap: anywhere; word-break: break-word; font-size: 0.88rem; }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .row .btn { min-height: 44px; }
    .live-chip[data-live='up'] { background: var(--success-soft); color: var(--success); border-color: transparent; }
    .live-chip[data-live='down'] { background: var(--danger-soft, var(--warning-soft)); color: var(--danger, var(--warning)); border-color: transparent; }
    .optin { display: flex; gap: 10px; align-items: flex-start; min-height: 44px; }
    .optin input { inline-size: 20px; block-size: 20px; margin-top: 2px; flex: none; }
    p { margin: 0; }
  `,
  template: `
    @if (links()?.liveUrl; as url) {
      <div class="saved">
        <span class="label">{{ 'projects.live.saved' | t }}</span>
        <a class="url" dir="ltr" [href]="url" target="_blank" rel="noopener noreferrer nofollow">{{ url }}</a>
        <div class="row">
          <span class="chip chip-sm live-chip" role="status" [attr.data-live]="links()!.liveStatus">
            <app-icon [name]="links()!.liveStatus === 'up' ? 'check-circle' : links()!.liveStatus === 'down' ? 'alert' : 'help'" [size]="12" />
            {{ 'projects.live.status.' + links()!.liveStatus | t }}</span>
          @if (links()!.liveCheckedAt; as at) { <span class="tiny muted">{{ 'projects.live.checkedAt' | t: { date: (at | fmtDate: 'short') } }}</span> }
        </div>
        <div class="row">
          <button type="button" class="btn btn-secondary btn-sm" [disabled]="busy()" (click)="check()">
            <app-icon name="refresh" [size]="14" /> {{ (busy() ? 'projects.live.checking' : 'projects.live.check') | t }}</button>
          <button type="button" class="btn btn-ghost btn-sm" (click)="copy(url)">
            <app-icon [name]="copied() ? 'check' : 'copy'" [size]="14" /> {{ (copied() ? 'common.copied' : 'common.copy') | t }}</button>
        </div>
      </div>
    }
    <label class="optin">
      <input type="checkbox" [checked]="links()?.showInShowcase ?? false" [disabled]="busy() || (!links()?.liveUrl && !links()?.showInShowcase)"
             (change)="toggleShowcase($any($event.target).checked)" aria-describedby="showcase-hint" />
      <span><strong>{{ 'projects.live.showcase' | t }}</strong><br />
        <span id="showcase-hint" class="tiny muted">{{ 'projects.live.showcaseHint' | t }}</span>{{ ' ' }}
        <a class="tiny" routerLink="/showcase">{{ 'showcase.title' | t }}</a></span>
    </label>
    <a class="tiny" routerLink="/deploy"><app-icon name="route" [size]="12" /> {{ 'projects.live.guide' | t }}</a>
  `,
})
export class LiveLinkComponent {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);

  readonly projectId = input.required<number>();
  readonly links = input<ProjectLinks | null | undefined>(null);
  /** The new state after a check or an opt-in change. */
  readonly changed = output<ProjectLinks>();

  protected readonly busy = signal(false);
  protected readonly copied = signal(false);

  protected async check(): Promise<void> {
    await this.run(async () => {
      const links = await this.api.checkLiveLink(this.projectId());
      this.changed.emit(links);
    });
  }

  protected async toggleShowcase(show: boolean): Promise<void> {
    await this.run(async () => {
      const links = await this.api.setShowcase(this.projectId(), show);
      this.changed.emit(links);
      this.toast.success(this.i18n.t(show ? 'projects.live.shown' : 'projects.live.hidden'));
    });
  }

  protected async copy(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1500);
    } catch {
      // The clipboard can be unavailable (permissions/insecure context); copying is optional.
    }
  }

  private async run(work: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await work();
    } catch (e) {
      this.toast.error(this.i18n.errorMessage(ApiError.from(e)));
    } finally {
      this.busy.set(false);
    }
  }
}
