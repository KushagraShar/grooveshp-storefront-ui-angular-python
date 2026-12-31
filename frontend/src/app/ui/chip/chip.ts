import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, computed, contentChildren, inject, input, model } from '@angular/core';
import { AVATAR_GROUP, AVATAR_GROUP_MEMBER } from '../avatar/avatar-group-context';
import type { AvatarGroupContext } from '../avatar/avatar-group-context';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/chip';

/** A dot, with or without a text in it, on the corner of what it holds. */
@Component({
  selector: 'ui-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiPrimitive],
  providers: [
    { provide: AVATAR_GROUP, useExisting: UiChip },
    { provide: AVATAR_GROUP_MEMBER, useValue: null },
  ],
  host: { 'data-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <ui-primitive [as]="this.as()" [rootClass]="rootClasses()" [rootAttrs]="{ 'data-slot': 'root', ...rootAttrs() }">
      @if (slotTemplates()?.['default']; as own) {
        <ng-container [ngTemplateOutlet]="own" [ngTemplateOutletInjector]="injector" />
      } @else {
        <ng-content />
      }
      @if (show()) {
        <span data-slot="base" [class]="styles().base({ class: ui()?.['base'] })">
          @if (slots()['content']; as content) {
            <ng-container [ngTemplateOutlet]="content" />
          } @else {
            {{ text() }}
          }
        </span>
      }
    </ui-primitive>
  `,
})
export class UiChip implements AvatarGroupContext {
  private readonly group = inject(AVATAR_GROUP, { optional: true, skipSelf: true });
  private readonly member = inject(AVATAR_GROUP_MEMBER, { optional: true, skipSelf: true });

  readonly as = input<ElementTag>();
  readonly text = input<string | number>();
  readonly color = input<string>();
  readonly size = input<string>();
  readonly position = input<string>();
  readonly inset = input<boolean | undefined>(false);
  readonly standalone = input<boolean | undefined>(false);
  readonly show = model<boolean | undefined>(true);
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  /** Its content too, by the name `default`, where code draws it (`UiDynamic`) and there are no tags to put it between. */
  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  /** A template finds what is provided where it was written: an avatar of one handed over is to find this. */
  protected readonly injector = inject(Injector);
  readonly groupSize = computed(() => this.size() ?? this.group?.groupSize());
  readonly groupColor = computed(() => this.color() ?? this.group?.groupColor?.());

  protected readonly styles = componentTheme('chip', theme, () => ({
    color: this.color(),
    size: this.groupSize(),
    position: this.position(),
    inset: this.inset() ?? false,
    standalone: this.standalone() ?? false,
  }));
  protected readonly rootClasses = computed(() => this.styles().root({ class: [this.ui()?.['root'], this.rootClass(), this.member?.rootClass] }));
}
