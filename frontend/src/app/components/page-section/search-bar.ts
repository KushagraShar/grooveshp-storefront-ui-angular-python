import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { useDesignPart } from '@app/composables/use-design-part';
import { useSearchElement } from '@app/composables/use-search-element';
import type { SearchElementProps } from '@app/composables/use-search-element';
import { PageSectionBand } from './band';

/**
 * A search field as a band — for a page whose job is to send the
 * visitor into the catalogue. The field is the `search` part
 * (`useSearchElement`): its own placeholder over the design's, and hidden,
 * the band keeps its title alone.
 */
@Component({
  selector: 'app-page-section-search-bar',
  imports: [PageSectionBand, UiAttrs, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './search-bar.html',
})
export class PageSectionSearchBar {
  /** The operator's section title, from the section row itself. */
  readonly title = input<string>();

  /** The `search` part (`search_bar`'s `static`). */
  readonly search = input<SearchElementProps>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  /** The store's own search field: the header's search, in every design. */
  protected readonly searchField = useDesignPart('search_field');

  private readonly searchElement = useSearchElement();
  protected readonly field = computed(() => this.searchElement(this.search()));
}
