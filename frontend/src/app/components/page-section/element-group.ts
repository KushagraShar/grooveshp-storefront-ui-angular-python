import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useElementGroup } from '@app/composables/use-element-group';
import { ELEMENT_GROUP_LOOKS } from '@app/utils/element-types';
import type { ElementGroupProps, ElementLooks } from '@app/utils/element-types';
import { ELEMENTS_FIT } from '@app/utils/ui-element';
import { PageSectionElement } from './element';

/**
 * An open slot: the `element_group` part of a section, drawn as a wrapping row
 * of its elements in the order the merchant gave them, each by
 * `PageSection/Element`. Nothing is drawn while it holds no element that draws
 * something (`useElementGroup`) or while it is hidden (the section then
 * receives no part at all), so a section that offers a slot is the page it was
 * until an element is added and given something to show. Each type is dressed
 * by `looks` (`ELEMENT_GROUP_LOOKS`) where the merchant chose nothing; the section's own
 * markup around the slot, and any class on it, are the section's.
 */
@Component({
  selector: 'app-page-section-element-group',
  imports: [PageSectionElement, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './element-group.html',
})
export class PageSectionElementGroup {
  readonly group = input.required<ElementGroupProps | undefined>();

  /** What dresses each type, for a slot on a ground of its own. */
  readonly looks = input<ElementLooks, ElementLooks | undefined>(ELEMENT_GROUP_LOOKS, {
    transform: orDefault<ElementLooks>(ELEMENT_GROUP_LOOKS),
  });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly ELEMENTS_FIT = ELEMENTS_FIT;
  protected readonly cx = cx;

  private readonly read = useElementGroup();
  protected readonly elements = computed(() => this.read(this.group()));
  protected readonly mark = useBuilderMark();
}
