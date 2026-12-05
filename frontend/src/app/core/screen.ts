import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/** The width where the phone layout starts: the tab bar shows, controls are 44px tall (styles.css, Touch sizes). */
export const COMPACT_MAX = 960;

/** Whether the screen is a phone or a small tablet (up to COMPACT_MAX px wide); follows rotation and resizing. */
@Injectable({ providedIn: 'root' })
export class ScreenSize {
  private readonly query = typeof matchMedia === 'function' ? matchMedia(`(max-width: ${COMPACT_MAX}px)`) : null;
  readonly compact = signal(this.query?.matches ?? false);

  constructor() {
    const query = this.query;
    if (!query) return;
    const update = (e: MediaQueryListEvent) => this.compact.set(e.matches);
    query.addEventListener?.('change', update);
    inject(DestroyRef).onDestroy(() => query.removeEventListener?.('change', update));
  }
}
