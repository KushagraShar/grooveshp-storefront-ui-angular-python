import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useRouter } from '@core/routing/router';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import { UiAttrs } from '../core/attrs';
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
import { isLinkActive, linkItemAttrs, linkTarget } from '../link/link-item';
import type { LinkItem } from '../link/link-item';
import { LinkTo } from '../link/link-to';
import theme from '../theme/breadcrumb';

export interface BreadcrumbItem extends LinkItem {
  label?: string;
  icon?: string;
  avatar?: AvatarOptions;
  /** Names the slots that draw this item, in place of `item`. */
  slot?: string;
  class?: ClassValue;
  ui?: UiOverrides;
}

/** Where a page stands in the store: the way back up, and the page itself last. */
@Component({
  selector: 'ui-breadcrumb',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiDynamic, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './breadcrumb.html',
})
export class UiBreadcrumb {
  private readonly config = useAppConfig();
  private readonly locale = useLocale();
  private readonly router = useRouter();
  protected readonly Avatar = UiAvatar;

  readonly as = input('nav', { transform: orDefault<ElementTag>('nav') });
  readonly items = input<readonly BreadcrumbItem[]>();
  readonly separatorIcon = input<string>();
  readonly color = input<string>();
  readonly labelKey = input('label', { transform: orDefault('label') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly separatorIconName = computed(() => this.separatorIcon()
    || this.config.ui.icons[this.locale.dir() === 'rtl' ? 'chevronLeft' : 'chevronRight']);
  protected readonly attrs = computed(() => ({ 'aria-label': this.locale.t('breadcrumb.label'), 'data-slot': 'root', ...this.rootAttrs() }));
  protected readonly styles = componentTheme('breadcrumb', theme, () => ({ color: this.color() }));

  protected readonly entries = computed(() => (this.items() ?? []).map((item, index, { length }) => {
    const last = index === length - 1;
    const active = item.active ?? last;
    return {
      item,
      index,
      active,
      label: item[this.labelKey()] as string | undefined,
      to: linkTarget(this.router, item),
      classes: this.styles().link({ class: [this.ui()?.['link'], item.ui?.['link'], item.class], active, disabled: !!item.disabled, to: !!item.to }),
      attrs: { ...linkItemAttrs(item), 'aria-current': last && isLinkActive(this.router, item) ? 'page' : undefined },
    };
  }));
}
