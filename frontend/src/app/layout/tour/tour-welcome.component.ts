import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/pipes';
import { TourService } from '../../core/tour/tour.service';
import { TrackStore } from '../../core/track.service';
import { IconComponent } from '../../shared/icon.component';

/**
 * Greets an account once, after its first sign-in, and offers the guided tour. Every way of closing it (Skip, Start
 * the tour, the X, Escape, a click outside) is saved on the account, so it never opens on its own again on any page or
 * device. "Take the tour" in the Help menu opens it again.
 */
@Component({
  selector: 'app-tour-welcome',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe],
  template: `
    <dialog #dialog class="dialog tour-welcome" (cancel)="$event.preventDefault(); dismiss()" (click)="backdrop($event)"
            aria-labelledby="tour-welcome-title" aria-describedby="tour-welcome-body">
      @if (tour.content(); as c) {
        <button type="button" class="icon-btn tour-welcome-close" (click)="dismiss()" [attr.aria-label]="c.ui.close" [title]="c.ui.close">
          <app-icon name="x" [size]="18" />
        </button>
        <div class="tour-welcome-art" aria-hidden="true">
          <span class="brand-mark">
            <svg viewBox="0 0 32 32" width="44" height="44"><defs><linearGradient id="tw-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="var(--accent)" /><stop offset="1" stop-color="var(--accent-2)" /></linearGradient></defs>
              <rect width="32" height="32" rx="9" fill="url(#tw-bg)" />
              <path d="M9 21.5 14 16l-5-5.5M16.5 22h7" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
        </div>
        <p class="eyebrow">{{ c.ui.welcomeEyebrow }}</p>
        <h2 id="tour-welcome-title">{{ welcome()!.title }}</h2>
        <p id="tour-welcome-body" class="muted">{{ welcome()!.body }}</p>
        <ul class="tour-welcome-points" role="list">
          @for (point of welcome()!.points; track point) {
            <li><app-icon name="check-circle" [size]="17" /> <span>{{ point }}</span></li>
          }
        </ul>
        <p class="tour-welcome-length small muted"><app-icon name="clock" [size]="14" /> {{ c.ui.tourLength }}</p>
        <div class="dialog-actions">
          <button type="button" class="btn btn-ghost" (click)="skip()">{{ c.ui.skipIntro }}</button>
          <button type="button" class="btn btn-primary" (click)="start()" autofocus>
            <app-icon name="compass" [size]="16" /> {{ c.ui.startTour }}
          </button>
        </div>
        <p class="tour-welcome-placement small">
          <button type="button" class="link-btn" (click)="placement()"><app-icon name="target" [size]="14" /> {{ 'placement.offer' | t }}</button>
        </p>
      }
    </dialog>
  `,
})
export class TourWelcomeComponent {
  protected readonly tour = inject(TourService);
  private readonly router = inject(Router);
  private readonly tracks = inject(TrackStore);
  /** The welcome text for the learner's roadmap; the default text describes the .NET roadmap. */
  protected readonly welcome = computed(() => {
    const c = this.tour.content();
    if (!c) return null;
    const slug = this.tracks.activeSlug();
    return (slug && c.ui.welcomeByTrack[slug]) || { title: c.ui.welcomeTitle, body: c.ui.welcomeBody, points: c.ui.welcomePoints };
  });
  /** Off on the sign-in style pages, where there is nothing to tour. */
  readonly enabled = input(true);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      const open = this.enabled() && this.tour.showWelcome();
      if (open && !el.open) el.showModal();
      if (!open && el.open) el.close();
    });
  }

  protected start(): void {
    // A modal dialog sits above everything, so it must be closed before the tour draws its overlay.
    this.dialog().nativeElement.close();
    void this.tour.startTour();
  }

  protected skip(): void {
    this.dialog().nativeElement.close();
    this.tour.dismissWelcome('skipped');
  }

  /** Opens the optional placement check; the welcome counts as seen, so it isn't shown again. */
  protected placement(): void {
    this.dialog().nativeElement.close();
    this.tour.dismissWelcome('skipped');
    void this.router.navigateByUrl('/placement');
  }

  protected dismiss(): void {
    this.dialog().nativeElement.close();
    this.tour.dismissWelcome('dismissed');
  }

  /** A click on the dimmed area around the window (the dialog's own box, outside its content) closes it. */
  protected backdrop(event: MouseEvent): void {
    const el = this.dialog().nativeElement;
    if (event.target !== el) return;
    const r = el.getBoundingClientRect();
    const inside = event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
    if (!inside) this.dismiss();
  }
}
