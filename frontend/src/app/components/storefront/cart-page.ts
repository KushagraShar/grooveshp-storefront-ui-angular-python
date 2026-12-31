import { Component, computed, input, signal } from '@angular/core';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import { isClient } from '@core/platform';
import { watch } from '@core/reactivity';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { ClassValue } from '@ui/core/tv';
import { PRIVATE_SECTIONS_WITHIN_MS } from '@shared/constants/builder';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useTenantStore } from '@app/stores/tenant';
import { preloadComponent } from '@app/utils/async-component';
import { resolvePage } from '@app/utils/variant-registry';
import { StorefrontSavedCart } from './saved-cart';

/**
 * The cart, in every design: the design's own (`resolvePage('cart')`), the
 * page's anchor (`PAGE_ANCHORS`), always there.
 *
 * A document is never needed. A cart no store saved, or whose document could
 * not be read or has not come in a second, is the design's own, with nothing
 * around it, for as long as it is open: one that came later would mount the
 * cart anew under whoever is using it.
 */
@Component({
  selector: 'app-storefront-cart-page',
  imports: [StorefrontSavedCart, UiDynamic],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './cart-page.html',
})
export class StorefrontCartPage {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async (scope) => {
    const tenantStore = useTenantStore();
    const body = computed(() => resolvePage('cart', tenantStore.schemaName()));
    // On a navigation in the browser the cart's file is asked for together with its document, not after it.
    if (isClient) preloadComponent(body());
    const { page, sections } = await useBuilderSections('cart', { within: PRIVATE_SECTIONS_WITHIN_MS });
    /** What the store saved. A later read that fails (`useStoreForm` asks again) leaves it as it is. */
    const saved = page() ? signal(sections()) : null;
    if (saved) {
      scope(() =>
        watch(sections, (now) => {
          if (page()) saved.set(now);
        }),
      );
    }
    return { body, saved };
  });
}
