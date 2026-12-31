import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import { UiButton } from '../button/button';
import type { ButtonOptions } from '../button/button';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { useLocale } from '../core/locale';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/alert';

/** A tinted notice: a title, a text, buttons, and a way to close it. The caller takes it away when it is closed. */
@Component({
  selector: 'ui-alert',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './alert.html',
})
export class UiAlert {
  private readonly config = useAppConfig();
  private readonly locale = useLocale();
  protected readonly Avatar = UiAvatar;
  protected readonly Button = UiButton;

  readonly as = input<ElementTag>();
  readonly title = input<string>();
  readonly description = input<string>();
  readonly icon = input<string>();
  readonly avatar = input<AvatarOptions>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly orientation = input('vertical', { transform: orDefault<'horizontal' | 'vertical'>('vertical') });
  readonly actions = input<readonly ButtonOptions[]>();
  /** Whether it has a close button, or the props of that button. */
  readonly close = input<boolean | ButtonOptions>();
  readonly closeIcon = input<string>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  /** `false` when the visitor closes it. */
  readonly openChange = output<boolean>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly hasActions = computed(() => !!this.actions()?.length || !!this.slots()['actions']);
  protected readonly attrs = computed(() => ({ 'data-orientation': this.orientation(), 'data-slot': 'root', ...this.rootAttrs() }));
  protected readonly closeButton = computed(() => {
    const close = this.close();
    const own: ButtonOptions = typeof close === 'object' ? close : {};
    return {
      'icon': this.closeIcon() || this.config.ui.icons['close'],
      'color': 'neutral',
      'variant': 'link',
      'aria-label': this.locale.t('alert.close'),
      ...own,
      'data-slot': 'close',
      'class': [own.class, this.styles().close({ class: this.ui()?.['close'] })],
      'onClick': (event: MouseEvent) => {
        this.openChange.emit(false);
        return own.onClick?.(event);
      },
    };
  });

  protected readonly styles = componentTheme('alert', theme, () => ({
    color: this.color(),
    variant: this.variant(),
    orientation: this.orientation(),
    title: !!this.title() || !!this.slots()['title'],
  }));
}
