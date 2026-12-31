import { Component, computed, input } from '@angular/core';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import type { ClassValue } from '@ui/core/tv';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './search-trail.i18n';

/** The trail of webside's search page, in the words the store gave it: in the band of its field (`Storefront/Search`), or in a section that holds it. */
@Component({
  selector: 'app-webside-storefront-search-trail',
  imports: [UiBreadcrumb],
  host: { 'data-host': '' },
  template: ` <ui-breadcrumb [items]="items()" [rootClass]="rootClass()" /> `,
})
export class WebsideStorefrontSearchTrail {
  readonly rootClass = input<ClassValue>();

  private readonly i18n = useStoreI18n('components/variants/webside/Storefront/SearchTrail', MESSAGES);
  protected readonly items = computed(() => [
    { label: this.i18n.t('home'), to: '/' },
    { label: this.i18n.t('search') },
  ]);
}
