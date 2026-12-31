import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { ContextNode } from '@core/context';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { BuilderPage, BuilderSection } from '@shared/types/builder';
import type { AnchoredPageType } from '@shared/utils/static-layout-routes';
import { providePageDrawing } from '@app/composables/use-page-drawing';
import { StorefrontSavedPage } from './saved-page';

/**
 * A page whose working part is a section (`PAGE_ANCHORS`) and which loads what
 * that section shows: a list of products, a search. One the store saved is its
 * sections with the anchor among them (`Storefront/SavedPage`); one it never
 * saved, or whose sections cannot be read, is the trail and the anchor, which
 * the page draws itself in the default slot, with none of the script that draws
 * sections.
 */
@Component({
  selector: 'app-storefront-anchored-page',
  imports: [NgTemplateOutlet, StorefrontSavedPage, UiAttrs, UiContainer, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './anchored-page.html',
})
export class StorefrontAnchoredPage {
  readonly pageType = input.required<AnchoredPageType>();

  /** The page and its sections as the store has them (`useBuilderSections`). */
  readonly page = input.required<BuilderPage | null>();

  readonly sections = input.required<BuilderSection[]>();

  /** The design's frame holds the trail in a container (webside's does), so a page no store saved does too. */
  readonly contained = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly cx = cx;

  constructor() {
    providePageDrawing(this.defaultSlot);
  }
}
