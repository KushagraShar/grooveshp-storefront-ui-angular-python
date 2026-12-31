import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, contentChildren, input, viewChild } from '@angular/core';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import type { RootAttrs } from '../core/attrs';
import { useComponentIcons } from '../core/component-icons';
import { defaultSlot } from '../core/default-slot';
import { UiDynamic } from '../core/dynamic';
import { useFieldGroup } from '../core/field-group';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/badge';

/** The props of a badge as an object, where another component draws one. */
export interface BadgeOptions {
  label?: string | number;
  color?: string;
  variant?: string;
  size?: string;
  icon?: string;
  class?: ClassValue;
  ui?: UiOverrides;
  [prop: string]: unknown;
}

/** A short label in a colour: a state, a count, a reduction. */
@Component({
  selector: 'ui-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './badge.html',
})
export class UiBadge {
  private readonly fieldGroup = useFieldGroup();
  protected readonly Avatar = UiAvatar;

  readonly as = input('span', { transform: orDefault<ElementTag>('span') });
  readonly label = input<string | number | null>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  readonly square = input<boolean>();
  readonly icon = input<string>();
  readonly avatar = input<AvatarOptions>();
  readonly leading = input<boolean>();
  readonly leadingIcon = input<string>();
  readonly trailing = input<boolean>();
  readonly trailingIcon = input<string>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  private readonly icons = useComponentIcons(() => ({
    icon: this.icon(),
    leading: this.leading(),
    leadingIcon: this.leadingIcon(),
    trailing: this.trailing(),
    trailingIcon: this.trailingIcon(),
  }));
  protected readonly startIcon = this.icons.startIcon;
  protected readonly endIcon = this.icons.endIcon;

  protected readonly styles = componentTheme('badge', theme, () => ({
    color: this.color(),
    variant: this.variant(),
    size: this.size() ?? this.fieldGroup.size(),
    fieldGroup: this.fieldGroup.orientation(),
    square: this.square() || (!this.defaultSlot() && !this.label()),
  }));
}
