import { Component, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageSectionsShell } from '@app/components/page/sections-shell';
import { PageTitle } from '@app/components/page/title';
import { useCustomPage } from '@app/composables/use-custom-page';

@Component({
  selector: 'app-storefront-custom-page',
  imports: [PageSectionsShell, PageTitle, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './custom-page.html',
})
export class StorefrontCustomPage {
  /** The page's slug, when it is not the route's: a share-preview link draws the page it names. */
  readonly slug = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async () => {
    const { sections, heading } = await useCustomPage(this.slug(), (label) => ({
      component: PageBreadcrumb,
      props: { items: [{ label }] },
    }));
    return { sections, heading };
  });
}
