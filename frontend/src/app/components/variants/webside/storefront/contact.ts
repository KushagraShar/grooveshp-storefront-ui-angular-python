import { Component, computed, input } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { sectionsProvideHours } from '@shared/page-sections';
import { WebsideContactForm } from '@app/components/variants/webside/contact-form';
import { WebsideContactHoursCard } from '@app/components/variants/webside/contact/hours-card';
import { WebsideContactMethodsCard } from '@app/components/variants/webside/contact/methods-card';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useBusinessHours } from '@app/composables/use-business-hours';
import { useContactMethods } from '@app/composables/use-contact-methods';
import { usePageAnchor } from '@app/composables/use-page-anchor';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './contact.i18n';

@Component({
  selector: 'app-webside-storefront-contact',
  imports: [UiAttrs, WebsideContactForm, WebsideContactHoursCard, WebsideContactMethodsCard, WebsidePageTitle],
  host: { 'data-host': '' },
  templateUrl: './contact.html',
})
export class WebsideStorefrontContact {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Contact', MESSAGES);

  // The contact page's anchor (`usePageAnchor`): the form and the ways to reach the store.
  // Asked before the head is written: drawn on another page it fails here, and leaves that page its title.
  protected readonly pageAnchor = usePageAnchor();

  private readonly tenantStore = useTenantStore();

  // The side cards (phone, email, offices, opening hours) are the merchant's
  // own data. With none to show the form keeps the page to itself, centred;
  // with any it shares the row from `lg` up. A layout that already carries the
  // opening hours would show them twice.
  private readonly contactMethods = useContactMethods();

  private readonly businessHours = useBusinessHours();
  protected readonly layoutHasHours = computed(() => sectionsProvideHours(this.pageAnchor.sections()));
  private readonly showHours = computed(() => this.businessHours.hasData() && !this.layoutHasHours());
  protected readonly hasSide = computed(() => this.contactMethods.hasAny() || this.showHours());

  constructor() {
    useSeoMeta({
      title: this.i18n.t('title'),
      description: () => this.i18n.t('description', { storeName: this.tenantStore.storeName() }),
    });
    useHead({
      title: this.i18n.t('title'),
    });
  }
}
