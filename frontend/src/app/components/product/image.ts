import { booleanAttribute, Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import type { ProductImage as ProductImageType } from '@shared/openapi/types.gen';
import type { ImageLoading } from '@shared/types/utility/index';
import { ImgWithFallback } from '@app/components/img-with-fallback';

/**
 * One product photograph, cropped to fill its frame on the sunken tile
 * the gallery, the zoom viewer and the sticky bar draw it on.
 *
 * `x1 x2` densities: the frames are fixed sizes, so a 2x screen gets a
 * photograph twice the frame's width instead of an upscaled one.
 */
@Component({
  selector: 'app-product-image',
  imports: [ImgWithFallback],
  host: { 'data-host': '' },
  templateUrl: './image.html',
})
export class ProductImage {
  readonly image = input<ProductImageType>();

  /** The photograph's alt text, from `useProductImageAlt`. */
  readonly alt = input.required<string>();

  readonly width = input<number | string, number | string | undefined>(680, {
    transform: orDefault<number | string>(680),
  });
  readonly height = input<number | string, number | string | undefined>(680, {
    transform: orDefault<number | string>(680),
  });
  readonly imgLoading = input<ImageLoading>();
  readonly sizes = input<string>();

  /** Has the browser fetch it as the page's head arrives: for the picture the page is judged by. */
  readonly preload = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
}
