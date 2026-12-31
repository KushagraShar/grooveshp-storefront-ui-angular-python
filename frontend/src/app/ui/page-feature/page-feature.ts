import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, contentChildren, input, viewChild } from '@angular/core';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { useRouter } from '@core/routing/router';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { defaultSlot } from '../core/default-slot';
import { UiPrimitive, resolveAs } from '../core/primitive';
import type { AsValue } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import { coverLinkAttrs } from '../link/cover-link';
import { LinkTo } from '../link/link-to';
import { localizedTarget } from '../link/localized-target';
import theme from '../theme/page-feature';

/** One thing the store offers: an icon, a title and a line about it. The whole of it is the link when it has one. */
@Component({
  selector: 'ui-page-feature',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './page-feature.html',
})
export class UiPageFeature {
  private readonly router = useRouter();

  readonly as = input<AsValue>();
  readonly icon = input<string>();
  readonly title = input<string>();
  readonly description = input<string>();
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

  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'div', title: 'div' }));
  protected readonly destination = computed(() => localizedTarget(this.router, this.to()));
  protected readonly outerAttrs = computed(() => ({
    'data-orientation': this.orientation(),
    ...(!this.to() && this.rootAttrs()),
    'data-slot': this.rootAttrs()?.['data-slot'] ?? 'root',
  }));
  protected readonly linkAttrs = computed(() => coverLinkAttrs(this.title() || 'Feature link', this.rootAttrs()));
  protected readonly styles = componentTheme('pageFeature', theme, () => ({
    orientation: this.orientation(),
    title: !!this.title() || !!this.slots()['title'],
    to: !!this.to(),
  }));
}
