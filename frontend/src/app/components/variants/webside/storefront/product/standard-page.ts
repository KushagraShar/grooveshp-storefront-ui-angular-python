import { Component, forwardRef, input } from '@angular/core';
import { UiContainer } from '@ui/container/container';
import type { BuilderSection } from '@shared/types/builder';
import { PageSectionBoundary } from '@app/components/page-section/boundary';
import type { BreadcrumbTrailItem } from '@app/components/page/breadcrumb';
import { WebsidePageSectionProductReviews } from '@app/components/variants/webside/page-section/product-reviews';
import { WebsidePageSectionProductSuggestions } from '@app/components/variants/webside/page-section/product-suggestions';
import { WebsidePageRecordTrail } from '@app/components/variants/webside/page/record-trail';
import { WebsideStorefrontProductDetail } from '@app/components/variants/webside/storefront/product-detail';

@Component({
  selector: 'app-webside-storefront-product-standard-page',
  imports: [
    PageSectionBoundary,
    UiContainer,
    WebsidePageRecordTrail,
    // The file of that component imports this one.
    forwardRef(() => WebsideStorefrontProductDetail),
  ],
  host: { 'data-host': '' },
  template: `
    <div class="mb-6 md:mb-36 md:pb-6">
      <ui-container>
        <app-webside-page-record-trail [trail]="trail()" />
      </ui-container>
      <app-webside-storefront-product-detail />
      <app-page-section-boundary [component]="WebsidePageSectionProductSuggestions" [section]="suggestions" />
      <app-page-section-boundary [component]="WebsidePageSectionProductReviews" [section]="reviews" />
    </div>
  `,
})
export class WebsideStorefrontProductStandardPage {
  readonly trail = input.required<BreadcrumbTrailItem[]>();

  protected readonly WebsidePageSectionProductSuggestions = WebsidePageSectionProductSuggestions;
  protected readonly WebsidePageSectionProductReviews = WebsidePageSectionProductReviews;

  private readonly section = (componentType: string): BuilderSection => ({
    id: componentType,
    componentType,
    props: {},
    embeddedVideos: [],
  });
  protected readonly reviews = this.section('product_reviews');
  protected readonly suggestions = this.section('product_suggestions');
}
