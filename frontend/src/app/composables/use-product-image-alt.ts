import { useI18n } from '@core/i18n';
import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import type { ProductImage } from '@shared/openapi/types.gen';

/**
 * The alt text of each photograph in a product's gallery: the one the store
 * wrote (`altText`), else "{product name} – photo {number}", numbered by the
 * photograph's place in the gallery as it is drawn. A generic "Product image"
 * told a screen reader and a search engine nothing.
 *
 * Every design's gallery and zoom viewer read it, so a photograph has one alt
 * text wherever it shows the photograph itself.
 */
export function useProductImageAlt(
  images: MaybeSignal<readonly ProductImage[] | null | undefined>,
  productName: MaybeSignal<string>,
) {
  const { t } = useI18n();

  return (image: ProductImage | null | undefined): string => {
    if (!image) return toValue(productName);
    if (image.altText) return image.altText;
    const position = (toValue(images) ?? []).findIndex((other) => other.id === image.id);
    return t('product_image.alt', { name: toValue(productName), number: position + 1 || 1 });
  };
}
