import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, computed, contentChildren, inject, input } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { UiAvatar } from '../avatar/avatar';
import { AVATAR_GROUP, AVATAR_GROUP_MEMBER } from '../avatar/avatar-group-context';
import type { AvatarGroupContext } from '../avatar/avatar-group-context';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/avatar-group';

/**
 * Avatars that overlap, the first on top, with how many more there are than `max`. Each is a template, since they are
 * counted and drawn last to first:
 *
 * ```html
 * <ui-avatar-group [max]="3">
 *   @for (user of users(); track user.id) {
 *     <ng-template uiSlot="default"><ui-avatar [src]="user.image" /></ng-template>
 *   }
 * </ui-avatar-group>
 * ```
 */
@Component({
  selector: 'ui-avatar-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAvatar, UiPrimitive],
  providers: [{ provide: AVATAR_GROUP, useExisting: UiAvatarGroup }],
  host: { 'data-host': '' },
  template: `
    <ui-primitive [as]="this.as()" [rootClass]="styles().root({ class: [ui()?.['root'], rootClass()] })" [rootAttrs]="{ 'data-slot': 'root', ...rootAttrs() }">
      @if (hiddenCount() > 0) {
        <ui-avatar [text]="'+' + hiddenCount()" [rootClass]="memberClass()" [rootAttrs]="{ 'data-slot': 'base' }" />
      }
      @for (avatar of visible(); track avatar) {
        <ng-container [ngTemplateOutlet]="avatar" [ngTemplateOutletInjector]="memberInjector()" />
      }
    </ui-primitive>
  `,
})
export class UiAvatarGroup implements AvatarGroupContext {
  private readonly injector = inject(Injector);

  readonly as = input<ElementTag>();
  readonly size = input<string>();
  readonly color = input<string>();
  readonly max = input<number | string>();
  /** The avatars as templates, for a caller that makes them itself. */
  readonly avatars = input<readonly TemplateRef<unknown>[]>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  private readonly slotRefs = contentChildren(UiSlot);

  readonly groupSize = this.size;
  readonly groupColor = this.color;

  protected readonly styles = componentTheme('avatarGroup', theme, () => ({ size: this.size(), color: this.color() }));
  protected readonly memberClass = computed(() => this.styles().base({ class: this.ui()?.['base'] }));
  private readonly members = computed(() => this.avatars() ?? this.slotRefs().map(({ template }) => template));
  private readonly shown = computed(() => {
    const max = Number.parseInt(String(this.max()), 10);
    return max > 0 ? this.members().slice(0, max) : this.members();
  });
  protected readonly hiddenCount = computed(() => this.members().length - this.shown().length);
  protected readonly visible = computed(() => this.shown().toReversed());
  /** What each avatar is told: the classes of a member. */
  protected readonly memberInjector = computed(() => Injector.create({
    parent: this.injector,
    providers: [{ provide: AVATAR_GROUP_MEMBER, useValue: { rootClass: this.memberClass() } }],
  }));
}
