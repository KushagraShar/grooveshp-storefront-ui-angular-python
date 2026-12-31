import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import { UiButton } from '../button/button';
import type { ButtonOptions } from '../button/button';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { UiPrimitive, resolveAs } from '../core/primitive';
import type { AsValue } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/empty';

/** What a list says when there is nothing in it, or while it is loading. */
@Component({
  selector: 'ui-empty',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './empty.html',
})
export class UiEmpty {
  private readonly config = useAppConfig();
  protected readonly Avatar = UiAvatar;
  protected readonly Button = UiButton;

  readonly as = input<AsValue>();
  readonly icon = input<string>();
  readonly avatar = input<AvatarOptions>();
  readonly loading = input<boolean>();
  readonly loadingIcon = input<string>();
  readonly title = input<string>();
  readonly description = input<string>();
  readonly actions = input<readonly ButtonOptions[]>();
  readonly variant = input<string>();
  readonly size = input<string>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'div', title: 'h2' }));
  protected readonly iconName = computed(() => (this.loading() ? this.loadingIcon() || this.config.ui.icons['loading'] : this.icon()));
  protected readonly attrs = computed(() => ({ 'aria-busy': this.loading() ? 'true' : undefined, 'data-slot': 'root', ...this.rootAttrs() }));
  protected readonly styles = componentTheme('empty', theme, () => ({ variant: this.variant(), size: this.size(), loading: this.loading() }));
}
