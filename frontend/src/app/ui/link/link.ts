import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { useRouter } from '@core/routing/router';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/link';
import { LinkTo } from './link-to';
import { localizedTarget } from './localized-target';

/** A link, or a button when it leads nowhere. `raw` leaves out the theme's own classes. */
@Component({
  selector: 'ui-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <ng-template #content><ng-content /></ng-template>
    @if (destination(); as to) {
      <a
        [uiLinkTo]="to" [target]="target()" [rel]="rel()" [noRel]="noRel()" [external]="external()" [replace]="replace()"
        [linkDisabled]="disabled()" [ariaCurrentValue]="null" [class]="classes()" [attr.aria-disabled]="disabled() || null" [attr.role]="disabled() ? 'link' : null"
        [attr.tabindex]="disabled() ? -1 : null"
        [uiAttrs]="rootAttrs()"
      ><ng-container [ngTemplateOutlet]="slotTemplates()?.['default'] ?? content" /></a>
    } @else if (this.as() === 'button') {
      <button [attr.type]="type()" [disabled]="disabled()" [class]="classes()" [uiAttrs]="rootAttrs()"><ng-container [ngTemplateOutlet]="slotTemplates()?.['default'] ?? content" /></button>
    } @else {
      <span [class]="classes()" [uiAttrs]="rootAttrs()"><ng-container [ngTemplateOutlet]="slotTemplates()?.['default'] ?? content" /></span>
    }
  `,
})
export class UiLink {
  private readonly router = useRouter();

  readonly to = input<RouteLocationRaw | null>();
  readonly href = input<RouteLocationRaw | null>();
  readonly target = input<string | null>();
  readonly rel = input<string | null>();
  readonly noRel = input<boolean | undefined>(false);
  readonly external = input<boolean>();
  readonly replace = input<boolean | undefined>(false);
  readonly as = input<string>('button');
  readonly type = input<string>('button');
  readonly disabled = input<boolean | undefined>(false);
  readonly active = input<boolean>();
  readonly raw = input(false);
  readonly activeClass = input<string>('');
  readonly inactiveClass = input<string>('');
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  /** The content of a link drawn from code (`UiDynamic`), which has no tags to put it between. */
  readonly slotTemplates = input<SlotMap>();

  protected readonly destination = computed(() => localizedTarget(this.router, this.to() ?? this.href(), this.external()));
  private readonly isActive = computed(() => this.active() ?? this.router.isActive(this.destination()));
  private readonly styles = componentTheme('link', theme, () => ({ active: this.isActive(), disabled: this.disabled() }));

  protected readonly classes = computed(() => (this.raw()
    ? [this.rootClass(), this.isActive() ? this.activeClass() : this.inactiveClass()].flat().filter(Boolean).join(' ')
    : this.styles().base({ class: [this.rootClass(), this.isActive() ? this.activeClass() : this.inactiveClass()] })));
}
