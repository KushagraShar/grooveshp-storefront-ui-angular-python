import { Component, forwardRef, input } from '@angular/core';
import type { BuilderSection } from '@shared/types/builder';
import { PageSectionBoundary } from '@app/components/page-section/boundary';
import { PageSectionProductReviews } from '@app/components/page-section/product-reviews';
import { PageSectionProductSuggestions } from '@app/components/page-section/product-suggestions';
import type { BreadcrumbTrailItem } from '@app/components/page/breadcrumb';
import { PageRecordTrail } from '@app/components/page/record-trail';
import { StorefrontProductMain } from './main';

/**
 * The product page as a store that never saved it has it, or whose page
 * cannot be read: the sections `standardPageTypes` names, in its order, drawn
 * straight from the page's own file. The machinery that draws a saved page
 * (`StorefrontSavedPage`) is 8 kB of script this one needs none of.
 */
@Component({
  selector: 'app-storefront-product-standard-page',
  imports: [PageRecordTrail, PageSectionBoundary, forwardRef(() => StorefrontProductMain)],
  host: { 'data-host': '' },
  template: `
    <div>
      <app-page-record-trail [trail]="trail()" />
      <app-storefront-product-main />
      <app-page-section-boundary [component]="PageSectionProductReviews" [section]="reviews" />
      <app-page-section-boundary [component]="PageSectionProductSuggestions" [section]="suggestions" />
    </div>
  `,
})
export class StorefrontProductStandardPage {
  readonly trail = input.required<BreadcrumbTrailItem[]>();

  protected readonly PageSectionProductReviews = PageSectionProductReviews;
  protected readonly PageSectionProductSuggestions = PageSectionProductSuggestions;

  private readonly section = (componentType: string): BuilderSection => ({
    id: componentType,
    componentType,
    props: {},
    embeddedVideos: [],
  });
  protected readonly reviews = this.section('product_reviews');
  protected readonly suggestions = this.section('product_suggestions');
}
