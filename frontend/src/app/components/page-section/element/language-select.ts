import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useDesignPart } from '@app/composables/use-design-part';
import { useTenantStore } from '@app/stores/tenant';
import type { UiPart } from '@app/utils/ui-element';

/** The `language_select` element: the design's own control for the store's languages (`useDesignPart`), which draws nothing where there is one. */
@Component({
  selector: 'app-page-section-element-language-select',
  imports: [UiAttrs, UiDynamic],
  host: { 'data-host': '' },
  template: `
    @if (part() && tenantStore.availableLocales().length > 1) {
      <div [uiAttrs]="mark(part()!)" class="max-w-full" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
        <ng-container [uiDynamic]="switcher().component" [uiDynamicProps]="switcher().props({})" />
      </div>
    }
  `,
})
export class PageSectionElementLanguageSelect {
  readonly part = input.required<UiPart | undefined>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mark = useBuilderMark();
  protected readonly switcher = useDesignPart('language_switcher');
  protected readonly tenantStore = useTenantStore();
}
