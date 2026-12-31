import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { PageSectionElements } from '@app/components/page-section/elements';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { heldSlot, useElementItems } from '@app/composables/use-element-items';
import type { DrawnItem } from '@app/composables/use-element-items';
import { useElementProps } from '@app/composables/use-element-props';
import { useFoundBeforeHydration } from '@app/composables/use-found-before-hydration';
import type { ElementLook } from '@app/utils/element-types';
import { UI_COMPONENTS, UI_LOADERS } from '@app/utils/ui-components';
import { elementsGap } from '@app/utils/ui-element';
import type { UiPart } from '@app/utils/ui-element';
import { PageSectionElementEmptyNote } from './empty-note';
import { Findable } from './findable';

/**
 * An element that opens one of its items (tabs, an accordion, steps) or shows
 * them along a line (a timeline): the component its type names, with what each
 * item holds in its slots.
 */
@Component({
  selector: 'app-page-section-element-items',
  imports: [Findable, NgTemplateOutlet, PageSectionElementEmptyNote, PageSectionElements, UiAttrs, UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './items.html',
})
export class PageSectionElementItems {
  readonly type = input.required<string>();
  readonly part = input.required<UiPart>();
  readonly look = input<ElementLook>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mark = useBuilderMark();
  protected readonly onCanvas = useBuilderSurface() === 'canvas';
  private readonly element = useElementProps(this.type, this.look);

  protected readonly vm = setup(() => {
    if (this.type() === 'accordion') useFoundBeforeHydration(UI_LOADERS.accordion);
    return useElementItems(this.type, this.part, this.element.settingsOf);
  });

  protected readonly component = computed(() => UI_COMPONENTS[this.type()]);
  protected readonly gap = computed(() => elementsGap(this.type(), this.vm().main(), this.part().style));
  protected readonly numberOf = ({ value }: DrawnItem) =>
    this.vm()
      .items()
      .findIndex((item) => item.value === value) + 1;

  protected readonly props = computed(() => ({
    ...this.mark(this.part()),
    ...this.element.propsOf(this.part(), { filled: [], count: this.vm().count() }),
    ...this.vm().props(),
  }));

  private readonly heldTemplate = viewChild<TemplateRef<unknown>>('heldTemplate');
  private readonly labelTemplate = viewChild<TemplateRef<unknown>>('labelTemplate');
  private readonly nameTemplate = viewChild<TemplateRef<unknown>>('nameTemplate');
  private readonly stepNameTemplate = viewChild<TemplateRef<unknown>>('stepNameTemplate');
  private readonly stepDescriptionTemplate = viewChild<TemplateRef<unknown>>('stepDescriptionTemplate');
  private readonly titleTemplate = viewChild<TemplateRef<unknown>>('titleTemplate');
  private readonly dateTemplate = viewChild<TemplateRef<unknown>>('dateTemplate');
  private readonly descriptionTemplate = viewChild<TemplateRef<unknown>>('descriptionTemplate');

  /** The slots of the component that are drawn here; it draws the rest itself. */
  protected readonly slots = computed((): SlotMap => {
    const { main, any, saidBy } = this.vm();
    const { onCanvas } = this.mark;
    return {
      ...(any() && { [heldSlot(main() === 'content' ? undefined : main())]: this.heldTemplate() }),
      ...this.namesOf(this.type(), onCanvas),
      ...(this.type() === 'timeline' && {
        ...((onCanvas || saidBy() === 'title') && { [heldSlot('title')]: this.titleTemplate() }),
        ...((onCanvas || saidBy() === 'date') && { [heldSlot('date')]: this.dateTemplate() }),
        ...(onCanvas && !any() && { [heldSlot('description')]: this.descriptionTemplate() }),
      }),
    };
  });

  private namesOf(type: string, onCanvas: boolean): SlotMap {
    switch (type) {
      case 'accordion':
        return onCanvas ? { default: this.labelTemplate() } : {};
      case 'tabs':
        return this.onCanvas ? { default: this.nameTemplate() } : {};
      case 'stepper':
        return {
          [heldSlot('title')]: this.stepNameTemplate(),
          ...(onCanvas && { [heldSlot('description')]: this.stepDescriptionTemplate() }),
        };
      default:
        return {};
    }
  }
}
