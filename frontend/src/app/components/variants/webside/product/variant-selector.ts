import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { navigateTo } from '@core/routing/navigation';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import type { ProductDetail } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { useProductVariants } from '@app/composables/use-product-variants';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './variant-selector.i18n';

@Component({
  selector: 'app-webside-product-variant-selector',
  imports: [ImgWithFallback, ProductPricePerUnit, UiIcon, UiRadioGroup, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './variant-selector.html',
})
export class WebsideProductVariantSelector {
  readonly product = input.required<ProductDetail>();

  protected readonly Number = Number;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t, locale, n } = useStoreI18n('components/variants/webside/Product/VariantSelector', MESSAGES);
    const { productUrl } = useUrls();
    const localePath = useLocalePath();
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
    const formatPrice = (value?: number): string => n(value ?? 0, 'currency');
    // Pre-build the per-axis display data so the template stays declarative. Each
    // axis becomes a `ui-radio-group`; each value an image-or-text card.
    const axisGroups = computed(() =>
      axes().map((axis) => {
        const visual = axisHasDistinctImages(axis.id);
        return {
          id: axis.id,
          name: axis.name,
          visual,
          items: axis.values.map((value) => {
            const variant = variantForValue(axis.id, value.id);
            return {
              value: value.id,
              label: value.value,
              image: visual ? variant?.mainImagePath : undefined,
              alt: variant ? (extractTranslated(variant, 'name', locale()) ?? value.value) : value.value,
              price: minPriceForValue(axis.id, value.id),
              perUnit: perUnitForValue(axis.id, value.id),
              showFrom: valueHasPriceRange(axis.id, value.id),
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
    return { t, hasVariants, currentValueFor, isCurrentValue, formatPrice, axisGroups, onSelect };
  });
}
