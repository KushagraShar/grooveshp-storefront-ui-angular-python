import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, contentChildren, inject, input, signal, viewChild } from '@angular/core';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { useRouter } from '@core/routing/router';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { useComponentIcons } from '../core/component-icons';
import { defaultSlot } from '../core/default-slot';
import { UiDynamic } from '../core/dynamic';
import { useFieldGroup } from '../core/field-group';
import { FORM } from '../core/form-field';
import { UiPrimitive } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import { LinkTo } from '../link/link-to';
import { localizedTarget } from '../link/localized-target';
import theme from '../theme/button';

/** The props of a button as an object, where another component draws one: `actions: [{ label, to }]`. */
export interface ButtonOptions {
  label?: string;
  color?: string;
  variant?: string;
  size?: string;
  icon?: string;
  trailingIcon?: string;
  avatar?: AvatarOptions;
  to?: RouteLocationRaw | null;
  target?: string | null;
  disabled?: boolean;
  loading?: boolean;
  onClick?: (event: MouseEvent) => unknown;
  class?: ClassValue;
  ui?: UiOverrides;
  /** Any other input of the button, and attributes for its element. */
  [prop: string]: unknown;
}

/** A button, or a link drawn as one when it has `to`. */
@Component({
  selector: 'ui-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiDynamic, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './button.html',
})
export class UiButton {
  private readonly router = useRouter();
  private readonly form = inject(FORM, { optional: true });
  private readonly fieldGroup = useFieldGroup();
  protected readonly Avatar = UiAvatar;

  /** The tag of a button that leads nowhere. */
  readonly as = input('button', { transform: orDefault('button') });

  readonly label = input<string>();
  readonly color = input<string>();
  readonly activeColor = input<string>();
  readonly variant = input<string>();
  readonly activeVariant = input<string>();
  readonly size = input<string>();
  readonly square = input<boolean>();
  readonly block = input<boolean>();
  readonly icon = input<string>();
  readonly avatar = input<AvatarOptions>();
  readonly leading = input<boolean>();
  readonly leadingIcon = input<string>();
  readonly trailing = input<boolean>();
  readonly trailingIcon = input<string>();
  readonly loading = input<boolean>();
  readonly loadingIcon = input<string>();
  /** Shows the loading state while the promise that `press` returns is pending; on a submit button, while its form is being sent. */
  readonly loadingAuto = input<boolean>();
  readonly press = input<((event: MouseEvent) => unknown) | undefined>();
  readonly type = input<string>('button');
  readonly disabled = input<boolean | undefined>(false);
  readonly active = input<boolean>();
  readonly to = input<RouteLocationRaw | null>();
  readonly href = input<RouteLocationRaw | null>();
  readonly target = input<string | null>();
  readonly rel = input<string | null>();
  readonly noRel = input<boolean | undefined>(false);
  readonly external = input<boolean>();
  readonly replace = input<boolean | undefined>(false);
  readonly activeClass = input<string>();
  readonly inactiveClass = input<string>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  /** Slot templates handed over as an input, by a caller that forwards its own. */
  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  private readonly pressing = signal(false);
  protected readonly destination = computed(() => localizedTarget(this.router, this.to() ?? this.href(), this.external()));
  private readonly isSubmitting = computed(() => this.type() === 'submit' && !!this.form?.loading());
  protected readonly isLoading = computed(() => this.loading() || (this.loadingAuto() && (this.pressing() || this.isSubmitting())) || false);
  private readonly icons = useComponentIcons(() => ({
    icon: this.icon(),
    leading: this.leading(),
    leadingIcon: this.leadingIcon(),
    trailing: this.trailing(),
    trailingIcon: this.trailingIcon(),
    loading: this.isLoading(),
    loadingIcon: this.loadingIcon(),
  }));
  protected readonly startIcon = this.icons.startIcon;
  protected readonly endIcon = this.icons.endIcon;

  private readonly isActive = computed(() => this.active() ?? this.router.isActive(this.destination()));
  protected readonly styles = componentTheme('button', theme, () => {
    const active = this.isActive();
    return {
      color: (active && this.activeColor()) || this.color(),
      variant: (active && this.activeVariant()) || this.variant(),
      size: this.size() ?? this.fieldGroup.size(),
      fieldGroup: this.fieldGroup.orientation(),
      loading: this.isLoading(),
      block: this.block(),
      square: this.square() || (!this.defaultSlot() && !this.label()),
      leading: this.icons.isLeading(),
      trailing: this.icons.isTrailing(),
      active,
    };
  });
  protected readonly classes = computed(() => this.styles().base({ class: [this.isActive() ? this.activeClass() : this.inactiveClass(), this.ui()?.['base'], this.rootClass()] }));

  protected readonly onPress = async (event: MouseEvent): Promise<void> => {
    const press = this.press();
    if (!press) return;
    this.pressing.set(true);
    try {
      await press(event);
    }
    finally {
      this.pressing.set(false);
    }
  };
}
