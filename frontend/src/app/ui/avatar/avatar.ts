import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, TemplateRef, computed, contentChildren, inject, input, linkedSignal, viewChild,
} from '@angular/core';
import type { Type } from '@angular/core';
import { UiChip } from '../chip/chip';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { defaultSlot } from '../core/default-slot';
import { UiDynamic } from '../core/dynamic';
import { UiPrimitive, resolveAs } from '../core/primitive';
import type { AsValue } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import { UiImage } from '../image/image';
import theme from '../theme/avatar';
import { AVATAR_GROUP, AVATAR_GROUP_MEMBER } from './avatar-group-context';
import type { AvatarGroupContext } from './avatar-group-context';

export interface ChipOptions {
  text?: string | number;
  color?: string;
  size?: string;
  position?: string;
  inset?: boolean;
  standalone?: boolean;
  show?: boolean;
  ui?: UiOverrides;
}

/** The props of an avatar as an object, where another component draws one: `avatar: { src, alt }`. */
export interface AvatarOptions {
  as?: AsValue;
  src?: string;
  alt?: string;
  icon?: string;
  text?: string;
  size?: string;
  color?: string;
  chip?: boolean | ChipOptions;
  class?: ClassValue;
  ui?: UiOverrides;
  [attribute: `data-${string}`]: unknown;
  [attribute: `aria-${string}`]: unknown;
}

/** A picture of a person or a brand; without one, or when it does not load, an icon or initials. */
@Component({
  selector: 'ui-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiChip, UiDynamic, UiIcon, UiImage, UiPrimitive],
  providers: [
    { provide: AVATAR_GROUP, useExisting: UiAvatar },
    { provide: AVATAR_GROUP_MEMBER, useValue: null },
  ],
  host: { 'data-host': '' },
  templateUrl: './avatar.html',
})
export class UiAvatar implements AvatarGroupContext {
  private readonly group = inject(AVATAR_GROUP, { optional: true, skipSelf: true });
  private readonly member = inject(AVATAR_GROUP_MEMBER, { optional: true, skipSelf: true });

  /** `img` is the component that draws the picture, in place of `UiImage`. */
  readonly as = input<AsValue>();
  readonly src = input<string>();
  readonly alt = input<string>();
  readonly icon = input<string>();
  readonly text = input<string>();
  readonly size = input<string>();
  readonly color = input<string>();
  readonly chip = input<boolean | ChipOptions>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the picture, or what stands in for it. Only `data-slot` goes on the root. */
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  private readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  readonly groupSize = computed(() => this.size() ?? this.group?.groupSize());
  readonly groupColor = computed(() => this.color() ?? this.group?.groupColor?.());

  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'span' }));
  protected readonly imageComponent = computed(() => {
    const as = this.as();
    const img = typeof as === 'object' ? (as as Record<string, unknown>)['img'] : undefined;
    return typeof img === 'function' ? img as Type<unknown> : undefined;
  });

  protected readonly styles = componentTheme('avatar', theme, () => ({ size: this.groupSize(), color: this.groupColor() }));
  protected readonly rootClasses = computed(() => this.styles().root({ class: [this.ui()?.['root'], this.rootClass(), this.member?.rootClass] }));
  protected readonly imageClasses = computed(() => this.styles().image({ class: this.ui()?.['image'] }));

  protected readonly fallback = computed(() => this.text() || (this.alt() || '').split(' ').map(word => word.charAt(0)).join('').substring(0, 2));
  /** The side of the picture in CSS pixels, read off the size class of the root. */
  protected readonly pixels = computed(() => {
    const steps = /(?:^| )size-(\d+)(?: |$)/.exec(this.rootClasses())?.[1];
    return steps === undefined ? undefined : Number(steps) * 4;
  });

  protected readonly outerAttrs = computed(() => ({ 'data-slot': this.rootAttrs()?.['data-slot'] ?? (this.member ? 'base' : 'root') }));
  protected readonly innerAttrs = computed(() => {
    const { 'data-slot': _, ...attrs } = this.rootAttrs() ?? {};
    return attrs;
  });
  protected readonly chipOptions = computed((): ChipOptions | undefined => {
    const chip = this.chip();
    return chip === true ? {} : chip || undefined;
  });

  /** Another address is another try. */
  protected readonly failed = linkedSignal({ source: this.src, computation: () => false });
  protected readonly onError = () => this.failed.set(true);
}
