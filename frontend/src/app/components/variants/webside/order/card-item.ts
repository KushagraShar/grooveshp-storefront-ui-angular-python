import { Component, input } from '@angular/core';
import { styleText } from '@ui/core/style-text';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { OrderItemDetail } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';

@Component({
  selector: 'app-webside-order-card-item',
  imports: [ImgWithFallback],
  host: { 'data-host': '' },
  templateUrl: './card-item.html',
})
export class WebsideOrderCardItem {
  readonly item = input.required<OrderItemDetail>();
  readonly rootClass = input<ClassValue>();

  protected readonly styleText = styleText;
  protected readonly cx = cx;
}
