import { Component, input, ViewEncapsulation } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { LinkTo } from '@ui/link/link-to';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './breadcrumb.i18n';

@Component({
  selector: 'app-variants-ekfyseosfyteias-blog-breadcrumb',
  imports: [LinkTo],
  host: { 'data-host': '' },
  // The colours of this design, for as long as one of its components is on the page.
  styleUrl: '../../../../../styles/tenants/ekfyseosfyteias.css',
  encapsulation: ViewEncapsulation.None,
  templateUrl: './breadcrumb.html',
})
export class VariantsEkfyseosfyteiasBlogBreadcrumb {
  readonly items = input.required<{ label: string; to?: RouteLocationRaw }[]>();

  protected readonly localePath = useLocalePath();
  protected readonly i18n = useStoreI18n('components/variants/ekfyseosfyteias/Blog/Breadcrumb', MESSAGES);
}
