import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { useRouter } from '@core/routing/router';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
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
import theme from '../theme/page-card';

/** A box with an icon, a title and a line about it, and whatever stands under or beside them. All of it is the link when it has one. */
@Component({
  selector: 'ui-page-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './page-card.html',
})
export class UiPageCard {
  private readonly router = useRouter();

  readonly as = input<AsValue>();
  readonly icon = input<string>();
  readonly title = input<string>();
  readonly description = input<string>();
  readonly orientation = input('vertical', { transform: orDefault<'horizontal' | 'vertical'>('vertical') });
  readonly reverse = input<boolean>();
  readonly highlight = input<boolean>();
  readonly highlightColor = input<string>();
  readonly variant = input<string>();
  readonly to = input<RouteLocationRaw | null>();
  readonly target = input<string | null>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the link when there is one, else for the root. */
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly hasLeading = computed(() => !!this.icon() || !!this.slots()['leading']);
  protected readonly hasBody = computed(() => {
    const { body, title, description } = this.slots();
    return !!body || !!this.title() || !!title || !!this.description() || !!description;
  });
  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'div', title: 'div' }));
  protected readonly destination = computed(() => localizedTarget(this.router, this.to()));
  protected readonly outerAttrs = computed(() => ({
    'data-orientation': this.orientation(),
    ...(!this.to() && this.rootAttrs()),
    'data-slot': this.rootAttrs()?.['data-slot'] ?? 'root',
  }));
  protected readonly linkAttrs = computed(() => coverLinkAttrs(this.title() || 'Card link', this.rootAttrs()));
  protected readonly styles = componentTheme('pageCard', theme, () => ({
    orientation: this.orientation(),
    reverse: this.reverse(),
    variant: this.variant(),
    to: !!this.to(),
    title: !!this.title() || !!this.slots()['title'],
    highlight: this.highlight(),
    highlightColor: this.highlightColor(),
  }));
}
