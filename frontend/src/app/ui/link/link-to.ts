import { Directive, computed, inject, input } from '@angular/core';
import { AppRouter } from '@core/routing/router';
import { isExternalUrl } from '@core/routing/route-location';
import type { RouteLocationRaw } from '@core/routing/route-location';

/** The caller says nothing of its own about `aria-current`. */
const UNDECIDED = Symbol('undecided');

/**
 * A real link that navigates inside the application: `<a [uiLinkTo]="{ name: 'cart' }">`.
 * A modified click, another target, a download and another site are left to the browser.
 */
@Directive({
  selector: 'a[uiLinkTo]',
  exportAs: 'uiLinkTo',
  host: {
    '[attr.href]': 'href()',
    '[attr.target]': 'target() ?? null',
    '[attr.rel]': 'relation()',
    '[attr.aria-current]': 'mark()',
    '(click)': 'follow($event)',
  },
})
export class LinkTo {
  private readonly router = inject(AppRouter);

  readonly to = input<RouteLocationRaw | null | undefined>(undefined, { alias: 'uiLinkTo' });
  readonly target = input<string | null>();
  readonly rel = input<string | null>();
  readonly noRel = input<boolean | undefined>(false);
  readonly external = input<boolean>();
  readonly replace = input<boolean | undefined>(false);
  readonly linkDisabled = input<boolean | undefined>(false);
  /**
   * What `aria-current` says on a link to the page on screen; `null` for a link that does not say it (the UI library's
   * own links).
   */
  readonly ariaCurrentValue = input<string | null>('page');
  /** `aria-current` as the caller decides it, whatever page is on screen. */
  readonly current = input<string | null | undefined | typeof UNDECIDED>(UNDECIDED);

  readonly href = computed(() => {
    const to = this.to();
    return to === null || to === undefined || this.linkDisabled() ? null : this.router.href(to);
  });

  readonly isExternal = computed(() => this.external() || isExternalUrl(this.href() ?? '') || (this.target() !== undefined && this.target() !== null && this.target() !== '_self'));

  /** Whether the page on screen is the one this leads to. */
  readonly active = computed(() => !this.isExternal() && this.router.isActive(this.to()));

  protected readonly mark = computed(() => {
    const current = this.current();
    if (typeof current !== 'symbol') return current ?? null;
    return this.active() ? this.ariaCurrentValue() : null;
  });

  protected readonly relation = computed(() => {
    if (this.noRel()) return null;
    return this.rel() ?? (isExternalUrl(this.href() ?? '') || this.target() === '_blank' ? 'noopener noreferrer' : null);
  });

  protected follow(event: MouseEvent): void {
    const href = this.href();
    if (this.linkDisabled()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const leftToBrowser = event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (href === null || leftToBrowser || this.isExternal()) return;
    event.preventDefault();
    void this.router.push(href, { replace: this.replace() ?? false });
  }
}
