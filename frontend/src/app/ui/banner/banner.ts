import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output, signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useHead } from '@core/head';
import { onMounted } from '@core/lifecycle';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { useRouter } from '@core/routing/router';
import { UiButton } from '../button/button';
import { UiContainer } from '../container/container';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { uniqueId } from '../core/overlay/dom';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import { LinkTo } from '../link/link-to';
import { localizedTarget } from '../link/localized-target';
import theme from '../theme/banner';

/**
 * A strip across the top of the page. Once closed it stays closed for this visitor, who is remembered by the browser alone:
 * the server draws the same page for everyone, and a script in the head hides the strip before anything is painted.
 */
@Component({
  selector: 'ui-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiButton, UiContainer, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './banner.html',
})
export class UiBanner {
  private readonly router = useRouter();
  protected readonly t = useLocale().t;
  protected readonly closeIcon = useAppConfig().ui.icons['close'];

  /** What a closed banner is remembered by: another text needs another id. One without is back with the next page load. */
  readonly id = input<string>();
  readonly icon = input<string>();
  readonly title = input<string>();
  /** Makes the whole strip a link. */
  readonly to = input<RouteLocationRaw | null>();
  readonly color = input<string>();
  /** Whether it can be closed. */
  readonly close = input<boolean>();
  readonly closed = output();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly ui = input<UiOverrides>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly ownId = uniqueId('strip');
  protected readonly key = computed(() => `banner-${(this.id() || this.ownId).replace(/[^\w-]/g, '-')}`);
  protected readonly isVisible = signal(true);
  protected readonly target = computed(() => localizedTarget(this.router, this.to()));
  protected readonly styles = componentTheme('banner', theme, () => ({ color: this.color(), to: !!this.to() }));

  constructor() {
    onMounted(() => {
      if (this.id()) this.isVisible.set(localStorage.getItem(this.key()) !== 'true');
    });
    useHead(() => (this.id() ? {
      script: [{
        key: `prehydrate-${this.key()}`,
        innerHTML: `(function(){try{if(localStorage.getItem('${this.key()}')==='true')document.documentElement.style.setProperty('--${this.key()}-display','none')}catch(e){}})();`,
        tagPosition: 'head',
      }],
      style: [{
        key: `style-${this.key()}`,
        innerHTML: `.banner[data-banner-id="${this.key()}"]{display:var(--${this.key()}-display,block)}`,
        tagPosition: 'head',
      }],
    } : {}));
  }

  protected onClose(): void {
    if (this.id()) {
      localStorage.setItem(this.key(), 'true');
      document.documentElement.style.setProperty(`--${this.key()}-display`, 'none');
    }
    this.isVisible.set(false);
    this.closed.emit();
  }
}
