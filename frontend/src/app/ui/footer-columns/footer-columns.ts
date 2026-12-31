import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, contentChildren, input, viewChild } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useRouter } from '@core/routing/router';
import type { RootAttrs } from '../core/attrs';
import { defaultSlot } from '../core/default-slot';
import { UiPrimitive, resolveAs } from '../core/primitive';
import type { AsValue } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import { UiLink } from '../link/link';
import { isLinkActive, linkItemAttrs } from '../link/link-item';
import type { LinkItem } from '../link/link-item';
import theme from '../theme/footer-columns';

export interface FooterColumnLink extends LinkItem {
  label?: string;
  icon?: string;
  class?: ClassValue;
  ui?: UiOverrides;
}

export interface FooterColumn {
  label: string;
  children?: readonly FooterColumnLink[];
}

/** Columns of links, each under its heading, with a place before and after them. */
@Component({
  selector: 'ui-footer-columns',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiIcon, UiLink, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './footer-columns.html',
})
export class UiFooterColumns {
  private readonly router = useRouter();
  protected readonly externalIcon = useAppConfig().ui.icons.external;

  /** The tags of the root and of the headings (`label`). */
  readonly as = input<AsValue>();
  readonly columns = input<readonly FooterColumn[]>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'nav', label: 'h3' }));
  protected readonly styles = componentTheme('footerColumns', theme);
  protected readonly isActive = (link: FooterColumnLink) => isLinkActive(this.router, link);
  protected readonly attrsOf = (link: FooterColumnLink): RootAttrs => ({ ...linkItemAttrs(link), 'data-slot': 'link' });
}
