import { Component, computed, input, signal } from '@angular/core';
import { ContextNode } from '@core/context';
import { useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiEmpty } from '@ui/empty/empty';
import { UiFieldGroup } from '@ui/field-group/field-group';
import { UiPageGrid } from '@ui/page-grid/page-grid';
import { useToast } from '@ui/toast/use-toast';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { WebsideOffersCard } from '@app/components/variants/webside/offers/card';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useCopy } from '@app/composables/use-copy';
import { usePublicPromotions } from '@app/composables/use-public-promotions';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './offers.i18n';

/**
 * One axis only. "Do I need a code?" is the question a shopper can act
 * on — a filter by benefit type would slice the same short list into
 * pieces nobody asked for.
 */
type Filter = 'all' | 'code' | 'automatic';

// Below this the filter is furniture: it costs a row of chrome to split
// a list the shopper can already see in full.
const FILTER_THRESHOLD = 4;

/**
 * Public offers page.
 *
 * The discovery half of the store's promotion engine: an automatic
 * promotion reveals itself only once the cart already qualifies, so
 * without this page a shopper could not learn that spending 80€ earns a
 * gift, or that a 2+1 is running, before building the cart.
 *
 * Gated by the `promotions-enabled` middleware (tenant plan flag AND
 * merchant runtime setting, both fail-closed). Django applies the same
 * two tiers to the endpoint, so an ungated request still gets nothing.
 *
 * The offer VOCABULARY (headline, conditions, expiry, colour, icon)
 * lives in `usePromotionOffer` because the product page's offer panel
 * and the checkout coupon picker render the same Django shape. This
 * page owns only its layout and its filter.
 */
@Component({
  selector: 'app-webside-storefront-offers',
  imports: [
    StorefrontAnchoredPage,
    UiBadge,
    UiButton,
    UiContainer,
    UiEmpty,
    UiFieldGroup,
    UiPageGrid,
    UiSlot,
    WebsideOffersCard,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './offers.html',
})
export class WebsideStorefrontOffers {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Offers', MESSAGES);
    const localePath = useLocalePath();
    const toast = useToast();
    const { copy, isSupported: clipboardSupported } = useCopy();
    useSeoMeta({
      title: () => t('title'),
      description: () => t('description'),
    });
    const [{ data: offers }, { page, sections }] = await Promise.all([usePublicPromotions(), useBuilderPage('offers')]);
    const all = computed(() => offers() ?? []);
    const filter = signal<Filter>('all');
    const counts = computed(() => ({
      all: all().length,
      code: all().filter((offer) => offer.trigger === 'CODE').length,
      automatic: all().filter((offer) => offer.trigger === 'AUTOMATIC').length,
    }));
    const showFilter = computed(() => all().length > FILTER_THRESHOLD && counts().code > 0 && counts().automatic > 0);
    const filters = computed(() => [
      { value: 'all' as const, label: t('filter.all'), count: counts().all },
      { value: 'code' as const, label: t('filter.code'), count: counts().code },
      {
        value: 'automatic' as const,
        label: t('filter.automatic'),
        count: counts().automatic,
      },
    ]);
    const rows = computed(() => {
      if (!showFilter() || filter() === 'all') return all();
      const trigger = filter() === 'code' ? 'CODE' : 'AUTOMATIC';
      return all().filter((offer) => offer.trigger === trigger);
    });
    async function copyCode(code: string) {
      if (!(await copy(code, { reveal: true }))) return;
      toast.add({
        title: t('promotion.code_copied'),
        description: code,
        color: 'success',
        icon: 'i-heroicons-clipboard-document-check',
      });
    }
    return { t, localePath, clipboardSupported, page, sections, all, filter, showFilter, filters, rows, copyCode };
  });
}
