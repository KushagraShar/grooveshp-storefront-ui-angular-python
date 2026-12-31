import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { videosAsLinks } from '@shared/page-sections';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useTenantStore } from '@app/stores/tenant';
import { resolvePage } from '@app/utils/variant-registry';
import type { MessagePageKey } from '@app/utils/variant-registry';
import { StorefrontAnchoredPage } from './anchored-page';

/**
 * The page a mail's or a payment's own address opens (`message`): the body of
 * that address first, then the store's sections. The body is
 * drawn by the design as a page of its own (`resolvePage`) and knows nothing of
 * them, so they add no step to confirming or to stopping the mail.
 */
@Component({
  selector: 'app-storefront-message-page',
  imports: [StorefrontAnchoredPage, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './message-page.html',
})
export class StorefrontMessagePage {
  readonly message = input.required<MessagePageKey>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async () => {
    const tenantStore = useTenantStore();
    const body = computed(() => resolvePage(this.message(), tenantStore.schemaName()));
    const { page, sections } = await useBuilderSections('message');
    // The address holds a key: a video stays a link, so no other site is on the page.
    const without = computed(() => videosAsLinks(sections()));
    return { body, page, without };
  });
}
