import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { navigateTo } from '@core/routing/navigation';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import type { ProductDetail } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useProductVariants } from '@app/composables/use-product-variants';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { extractTranslated } from '@app/utils/translate';
import { ProductPricePerUnit } from './price-per-unit';
import { MESSAGES } from './variant-selector.i18n';

const LEGEND = 'mb-3 text-sm font-bold text-highlighted';

@Component({
  selector: 'app-product-variant-selector',
  imports: [ImgWithFallback, ProductPricePerUnit, UiRadioGroup, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './variant-selector.html',
})
export class ProductVariantSelector {
  readonly product = input.required<ProductDetail>();

  protected readonly cx = cx;
  protected readonly LEGEND = LEGEND;

  protected readonly state = asyncSetup(async () => {
    const { t, locale, n } = useStoreI18n('components/Product/VariantSelector', MESSAGES);
    const localePath = useLocalePath();
    const { productUrl } = useUrls();
    const {
      axes,
      hasVariants,
      currentValueFor,
      isCurrentValue,
      variantForValue,
      resolveTarget,
      minPriceForValue,
      perUnitForValue,
      valueHasPriceRange,
      axisHasDistinctImages,
    } = await useProductVariants(
      () => this.product().id,
      () => this.product().variantGroup,
    );
    const axisGroups = computed(() =>
      axes().map((axis) => {
        const visual = axisHasDistinctImages(axis.id);
        const current = currentValueFor(axis.id);
        return {
          id: axis.id,
          name: axis.name,
          visual,
          currentLabel: axis.values.find((value) => value.id === current)?.value,
          items: axis.values.map((value) => {
            const variant = variantForValue(axis.id, value.id);
            const price = minPriceForValue(axis.id, value.id);
            return {
              value: value.id,
              label: value.value,
              image: visual ? variant?.mainImagePath : undefined,
              alt: variant ? (extractTranslated(variant, 'name', locale()) ?? value.value) : value.value,
              price: valueHasPriceRange(axis.id, value.id)
                ? t('from_price', { price: n(price ?? 0, 'currency') })
                : n(price ?? 0, 'currency'),
              perUnit: perUnitForValue(axis.id, value.id),
              soldOut: (variant?.stock ?? 0) <= 0,
            };
          }),
        };
      }),
    );
    async function onSelect(axisId: number, rawValue: unknown) {
      const valueId = Number(rawValue);
      if (Number.isNaN(valueId) || isCurrentValue(axisId, valueId)) return;
      const target = resolveTarget(axisId, valueId);
      if (target) await navigateTo(localePath({ path: productUrl(target.id, target.slug) }));
    }
    return { t, hasVariants, currentValueFor, axisGroups, onSelect };
  });
}
