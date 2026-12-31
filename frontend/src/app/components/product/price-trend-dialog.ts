import { Component, input, model } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { UiDrawer } from '@ui/drawer/drawer';
import { UiModal } from '@ui/modal/modal';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DIALOG_UI } from '@app/utils/dialog';
import { ProductPriceTrend } from './price-trend';
import { MESSAGES } from './price-trend-dialog.i18n';

const sheetUi = {
  content: 'max-h-[92dvh]',
  container: 'gap-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]',
  title: 'font-display text-xl font-bold',
  description: 'sr-only',
};

/**
 * The product's price trend, opened from the product page: a sheet from
 * the bottom on a phone, a dialog from `sm` up, as the review sheet is
 * (`ProductReview`). The page mounts it on the first open, and the
 * body asks for the history then, so a visitor who never opens it costs
 * no request.
 */
@Component({
  selector: 'app-product-price-trend-dialog',
  imports: [ProductPriceTrend, UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './price-trend-dialog.html',
})
export class ProductPriceTrendDialog {
  readonly productId = input.required<number>();
  readonly productName = input.required<string>();
  readonly open = model.required<boolean>();

  protected readonly sheetUi = sheetUi;

  protected readonly i18n = useStoreI18n('components/Product/PriceTrendDialog', MESSAGES);
  protected readonly device = useDevice();

  protected readonly UiDrawer = UiDrawer;
  protected readonly UiModal = UiModal;

  protected readonly modalUi = {
    ...DIALOG_UI,
    content: `${DIALOG_UI.content} max-w-3xl`,
    description: 'sr-only',
  };
}
