import { Component, computed } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiDynamic } from '@ui/core/dynamic';
import { useTenantStore } from '@app/stores/tenant';
import { resolveOptionalChrome } from '@app/utils/variant-registry';

/**
 * What the keyboard meets first on a page, in every layout and on the error
 * page: the link past the header to the content (`#main-content`), then the
 * button of the accessibility toolbar, in a design that has one
 * (`optionalChrome` in utils/variant-registry.ts), so who needs it does not
 * have to pass the whole page. The toolbar brings its stylesheet and its
 * script before the first paint with it: a layout without this has neither.
 */
@Component({
  selector: 'app-chrome-skip-link',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: `
    <a
      href="#main-content"
      class="sr-only z-50 rounded-md bg-secondary px-4 py-2 text-sm font-medium text-(--ui-on-secondary) focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >{{ i18n.t('a11y.skip_to_content') }}</a
    >
    @if (accessibilityToolbar()) {
      <ng-container [uiDynamic]="accessibilityToolbar()!" />
    }
  `,
})
export class ChromeSkipLink {
  protected readonly i18n = useI18n();
  private readonly tenantStore = useTenantStore();

  protected readonly accessibilityToolbar = computed(() =>
    resolveOptionalChrome('accessibility_toolbar', this.tenantStore.schemaName()),
  );
}
