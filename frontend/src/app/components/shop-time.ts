import { Component, input } from '@angular/core';
import { TimeText } from '@core/time-text';
import { UiAttrs } from '@ui/core/attrs';
import { SHOP_TIME_ZONE } from '@shared/constants/shop-time';

/**
 * A `<time>` in the shop's time zone, wherever the visitor is: {@link TimeText}, which without a zone writes it in the
 * visitor's own. Takes what that takes. `useShopDate` is the same for a script.
 */
@Component({
  selector: 'app-shop-time',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: '<time [attr.datetime]="iso()" [attr.title]="titleText()" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">{{ text() }}</time>',
})
export class ShopTime extends TimeText {
  override readonly timeZone = input<string | undefined>(SHOP_TIME_ZONE);
}
