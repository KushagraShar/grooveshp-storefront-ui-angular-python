import { Component, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { WebsidePageBreadcrumb } from '@app/components/variants/webside/page/breadcrumb';
import { WebsidePageSectionsShell } from '@app/components/variants/webside/page/sections-shell';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useCustomPage } from '@app/composables/use-custom-page';

@Component({
  selector: 'app-webside-storefront-custom-page',
  imports: [UiSlot, WebsidePageSectionsShell, WebsidePageTitle],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './custom-page.html',
})
export class WebsideStorefrontCustomPage {
  /** The page's slug, when it is not the route's: a share-preview link draws the page it names. */
  readonly slug = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async () => {
    const { sections, heading } = await useCustomPage(this.slug(), (label) => ({
      component: WebsidePageBreadcrumb,
      props: { label },
    }));
    return { sections, heading };
  });
}
