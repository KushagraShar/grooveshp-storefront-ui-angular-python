import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, contentChildren, input, viewChild } from '@angular/core';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { useRouter } from '@core/routing/router';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions, ChipOptions } from '../avatar/avatar';
import { UiChip } from '../chip/chip';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { defaultSlot } from '../core/default-slot';
import { UiDynamic } from '../core/dynamic';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { LinkTo } from '../link/link-to';
import { coverLinkAttrs } from '../link/cover-link';
import { localizedTarget } from '../link/localized-target';
import theme from '../theme/user';

/** A person: their picture, their name and a line about them. The whole of it is the link when it has one. */
@Component({
  selector: 'ui-user',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiChip, UiDynamic, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './user.html',
})
export class UiUser {
  private readonly router = useRouter();
  protected readonly Avatar = UiAvatar;

  readonly as = input<ElementTag>();
  readonly name = input<string>();
  readonly description = input<string>();
  readonly avatar = input<AvatarOptions>();
  readonly chip = input<boolean | ChipOptions>();
  readonly size = input<string>();
  readonly orientation = input('horizontal', { transform: orDefault<'horizontal' | 'vertical'>('horizontal') });
  readonly to = input<RouteLocationRaw | null>();
  readonly target = input<string | null>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the link when there is one, else for the root. */
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly destination = computed(() => localizedTarget(this.router, this.to()));
  protected readonly chipOptions = computed((): ChipOptions => {
    const chip = this.chip();
    return typeof chip === 'object' ? chip : {};
  });
  protected readonly avatarProps = computed(() => ({
    'alt': this.name(),
    ...this.avatar(),
    'size': this.size(),
    'data-slot': 'avatar',
    'class': [this.avatar()?.class, this.styles().avatar({ class: this.ui()?.['avatar'] })],
  }));
  protected readonly outerAttrs = computed(() => ({
    'data-orientation': this.orientation(),
    ...(!this.to() && this.rootAttrs()),
    'data-slot': this.rootAttrs()?.['data-slot'] ?? 'root',
  }));
  protected readonly linkAttrs = computed(() => coverLinkAttrs(this.name(), this.rootAttrs()));
  protected readonly styles = componentTheme('user', theme, () => ({
    size: this.size(),
    orientation: this.orientation(),
    to: !!this.to(),
  }));
}
