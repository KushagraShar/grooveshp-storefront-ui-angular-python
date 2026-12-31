import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, contentChildren, input, viewChild } from '@angular/core';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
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
import { UiIcon } from '../icon/icon';
import theme from '../theme/separator';

/** A line between two parts of a page, with a word, an icon or an avatar on it when given one. */
@Component({
  selector: 'ui-separator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './separator.html',
})
export class UiSeparator {
  protected readonly Avatar = UiAvatar;

  readonly as = input<ElementTag>();
  readonly label = input<string>();
  readonly icon = input<string>();
  readonly avatar = input<AvatarOptions>();
  readonly color = input<string>();
  readonly size = input<string>();
  readonly type = input<string>();
  readonly orientation = input('horizontal', { transform: orDefault<'horizontal' | 'vertical'>('horizontal') });
  readonly position = input('center', { transform: orDefault<'start' | 'center' | 'end'>('center') });
  /** Only for the eye: said to no one who listens to the page. */
  readonly decorative = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  private readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly hasContent = computed(() => !!(this.label() || this.icon() || this.avatar() || this.defaultSlot()));
  protected readonly attrs = computed(() => ({
    'data-slot': 'root',
    'data-orientation': this.orientation(),
    ...(this.decorative()
      ? { role: 'none' }
      : { 'role': 'separator', 'aria-orientation': this.orientation() === 'vertical' ? 'vertical' : undefined }),
    ...this.rootAttrs(),
  }));
  protected readonly styles = componentTheme('separator', theme, () => ({
    color: this.color(),
    orientation: this.orientation(),
    size: this.size(),
    position: this.position(),
    type: this.type(),
  }));
}
