import { Component, signal, viewChild } from '@angular/core';
import { ProductsSidebar } from '@app/components/products/sidebar/sidebar';
import { useListingScope } from '@app/composables/use-listing-scope';
import { ProductsList } from './list';

/**
 * A listing's body: the filter column beside the results on a wide
 * screen; on a narrow one the filters move into a drawer the toolbar
 * opens. The store-wide listing and every category page share it, in
 * the scope their page provides (`provideListingScope`). The column is
 * sticky, so it `self-start`s: stretched to the grid row it would have no
 * room to follow the page.
 */
@Component({
  selector: 'app-products-browse',
  imports: [ProductsList, ProductsSidebar],
  host: { 'data-host': '' },
  template: `
    <div class="grid gap-x-12 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <app-products-sidebar #sidebarRef [totalResults]="totalResults()" rootClass="lg:self-start" />
      <app-products-list
        [categoryId]="listingScope.categoryId"
        [rootAttrs]="{ id: 'product-results' }"
        (toggleFilters)="sidebar()?.toggleDrawer()"
        (totalResultsChange)="totalResults.set($event)"
      />
    </div>
  `,
})
export class ProductsBrowse {
  protected readonly sidebar = viewChild<ProductsSidebar>('sidebarRef');
  protected readonly listingScope = useListingScope();
  protected readonly totalResults = signal(0);
}
