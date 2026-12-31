import { Component, computed, input } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { sectionsProvideHours } from '@shared/page-sections';
import { ContactForm } from '@app/components/contact-form';
import { ContactHoursCard } from '@app/components/contact/hours-card';
import { ContactMethodsCard } from '@app/components/contact/methods-card';
import { PageSectionBand } from '@app/components/page-section/band';
import { usePageAnchor } from '@app/composables/use-page-anchor';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './contact.i18n';

@Component({
  selector: 'app-storefront-contact',
  imports: [ContactForm, ContactHoursCard, ContactMethodsCard, PageSectionBand, UiPrimitive, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './contact.html',
})
export class StorefrontContact {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Storefront/Contact', MESSAGES);

  // The contact page's anchor (`usePageAnchor`): the form and the ways to reach the store.
  // Asked before the head is written: drawn on another page it fails here, and leaves that page its title.
  protected readonly pageAnchor = usePageAnchor();

  private readonly tenantStore = useTenantStore();

  /**
   * A BAND like every section beside it, so it paints the surface opposite the
   * one it follows rather than floating in the page's gutter. First, or alone,
   * it takes the ground.
   */
  protected readonly surface = computed<'default' | 'muted'>(() =>
    this.pageAnchor.position() % 2 === 0 ? 'default' : 'muted',
  );

  // A layout that already carries the opening hours would show them twice.
  protected readonly layoutHasHours = computed(() => sectionsProvideHours(this.pageAnchor.sections()));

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
