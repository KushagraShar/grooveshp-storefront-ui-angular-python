import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useDesignPart } from '@app/composables/use-design-part';
import { useSearchElement } from '@app/composables/use-search-element';
import type { SearchElementProps } from '@app/composables/use-search-element';
import { useStoreFeature } from '@app/composables/use-store-feature';
import type { UiPart } from '@app/utils/ui-element';

/** The `search` element: the design's own search field, which opens the palette its header does (`useDesignPart`). */
@Component({
  selector: 'app-page-section-element-search',
  imports: [UiAttrs, UiDynamic],
  host: { 'data-host': '' },
  template: `
    @if (catalogue() && drawn()) {
      <div [uiAttrs]="drawn()!.mark" class="w-full max-w-2xl" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
        <ng-container
          [uiDynamic]="field().component"
          [uiDynamicProps]="field().props({ placeholder: drawn()!.placeholder })"
        />
      </div>
    }
  `,
})
export class PageSectionElementSearch {
  readonly part = input.required<UiPart | undefined>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly field = useDesignPart('search_field');
  private readonly search = useSearchElement();
  protected readonly drawn = computed(() => this.search(this.part() as SearchElementProps | undefined));
  protected readonly catalogue = useStoreFeature('catalogue');
}
