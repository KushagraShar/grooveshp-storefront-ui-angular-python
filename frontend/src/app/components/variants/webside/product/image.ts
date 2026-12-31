import { Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import type { ProductImage } from '@shared/openapi/types.gen';
import type { ImageLoading } from '@shared/types/utility/index';
import { ImgWithFallback } from '@app/components/img-with-fallback';

@Component({
  selector: 'app-webside-product-image',
  imports: [ImgWithFallback],
  host: { 'data-host': '' },
  templateUrl: './image.html',
})
export class WebsideProductImage {
  readonly image = input<ProductImage>();

  /** The photograph's alt text, from `useProductImageAlt`. */
  readonly alt = input.required<string>();

  readonly width = input<number | string, number | string | undefined>(680, {
    transform: orDefault<number | string>(680),
  });
  readonly height = input<number | string, number | string | undefined>(680, {
    transform: orDefault<number | string>(680),
  });
  readonly imgLoading = input<ImageLoading>();
  readonly fetchpriority = input<'high' | 'low' | 'auto'>();
  readonly sizes = input<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
}
