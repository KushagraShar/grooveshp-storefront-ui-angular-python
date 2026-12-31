import { Component, computed, input } from '@angular/core';
import type { Type } from '@angular/core';
import { ContextNode } from '@core/context';
import { setup } from '@core/lifecycle';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { videosAsLinks } from '@shared/page-sections';
import type { BuilderSection } from '@shared/types/builder';
import { PageSectionAnchorMark } from '@app/components/page-section/anchor-mark';
import { useSectionsAroundAnchor } from '@app/composables/use-page-anchor';
import type { ElementGroupProps } from '@app/utils/element-types';
import { StorefrontSectionBands } from './section-bands';
import { StorefrontSectionsBelow } from './sections-below';

/**
 * A cart its store saved: the design's own (the anchor, always first), and
 * below it the store's sections (`Storefront/SectionsBelow`). A video in a text
 * stays a link, so no other site is on the page.
 */
@Component({
  selector: 'app-storefront-saved-cart',
  imports: [PageSectionAnchorMark, StorefrontSectionBands, StorefrontSectionsBelow, UiAttrs, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './saved-cart.html',
})
export class StorefrontSavedCart {
  readonly body = input.required<Type<unknown>>();
  readonly sections = input.required<BuilderSection[]>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const { anchor, below } = useSectionsAroundAnchor(() => this.sections(), 'cart');
    const drawn = computed(() => videosAsLinks(below()));
    /** The open slot under the lines (`cart_main`'s `static`): the elements a merchant added. */
    const extras = computed(() => anchor().props.extras as ElementGroupProps | undefined);
    return { anchor, drawn, extras };
  });
}
