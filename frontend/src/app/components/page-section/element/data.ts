import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useElementData } from '@app/composables/use-element-data';
import { useElementProps } from '@app/composables/use-element-props';
import type { ElementLook } from '@app/utils/element-types';
import { UI_COMPONENTS } from '@app/utils/ui-components';
import { hasContent } from '@app/utils/ui-element';
import type { UiPart } from '@app/utils/ui-element';
import { Findable } from './findable';
import { PageSectionElementNumbers } from './numbers';
import { PageSectionElementPlan } from './plan';
import { PageSectionElementScroll } from './scroll';

/** The elements that have no box around them: what a caller gives the root goes on the component itself. */
const BARE: ReadonlySet<string> = new Set(['tree', 'progress_group']);

/**
 * An element drawn from data (a table, a chart, a tree, plans, the two bars):
 * the component its type names, with what stands around it.
 */
@Component({
  selector: 'app-page-section-element-data',
  imports: [
    Findable,
    LinkTo,
    NgTemplateOutlet,
    PageSectionElementNumbers,
    PageSectionElementPlan,
    PageSectionElementScroll,
    UiAttrs,
    UiDynamic,
    UiIcon,
  ],
  host: { 'data-host': '' },
  templateUrl: './data.html',
})
export class PageSectionElementData {
  readonly type = input.required<string>();
  readonly part = input.required<UiPart>();
  readonly look = input<ElementLook>();

  /** The level of the headings in it (`useElementHeading`). */
  readonly level = input.required<number>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly i18n = useI18n();
  protected readonly mark = useBuilderMark();
  private readonly element = useElementProps(this.type, this.look);
  protected readonly data = useElementData(this.type, this.part, this.element.settingsOf);

  protected readonly component = computed(() => UI_COMPONENTS[this.type()]);
  protected readonly tableLabel = computed(
    () => (this.part().caption as string | undefined) || this.i18n.t('elements.table'),
  );

  protected readonly props = computed(() => ({
    ...this.mark(this.part()),
    ...this.element.propsOf(this.part(), { filled: [], count: this.data.count() }),
    ...this.data.props(),
    ...(BARE.has(this.type()) && { class: this.rootClass(), ...this.rootAttrs() }),
  }));

  private readonly headerTemplate = viewChild<TemplateRef<unknown>>('headerTemplate');
  private readonly cellTemplate = viewChild<TemplateRef<unknown>>('cellTemplate');
  private readonly captionTemplate = viewChild<TemplateRef<unknown>>('captionTemplate');
  private readonly barLabelTemplate = viewChild<TemplateRef<unknown>>('barLabelTemplate');
  private readonly plansTemplate = viewChild<TemplateRef<unknown>>('plansTemplate');
  private readonly treeItemTemplate = viewChild<TemplateRef<unknown>>('treeItemTemplate');

  /** The slots of the component that are drawn here; it draws the rest itself. */
  protected readonly slots = computed((): SlotMap => {
    switch (this.type()) {
      case 'table':
        return this.mark.onCanvas
          ? {
              ...(hasContent(this.part().caption) && { caption: this.captionTemplate() }),
              ...Object.fromEntries(
                this.data.columns().flatMap(({ id }) => [
                  [`${id}-header`, this.headerTemplate()],
                  [`${id}-cell`, this.cellTemplate()],
                ]),
              ),
            }
          : {};
      case 'tree':
        return { 'item-wrapper': this.treeItemTemplate() };
      case 'pricing_plans':
        return { default: this.plansTemplate() };
      case 'progress_group':
        return this.mark.onCanvas ? { 'item-label': this.barLabelTemplate() } : {};
      default:
        return {};
    }
  });
}
