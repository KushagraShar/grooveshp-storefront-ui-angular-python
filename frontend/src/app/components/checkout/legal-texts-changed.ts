import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiSlot } from '@ui/core/slot';
import { UiLink } from '@ui/link/link';
import type { CheckoutLegalDocumentEnum } from '@shared/openapi/types.gen';
import { legalRouteNameOf } from '@shared/utils/legal-pages';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { PurchaseKind } from '@app/composables/use-withdrawal-information';
import { MESSAGES } from './legal-texts-changed.i18n';

/**
 * The legal texts that changed while the shopper was completing an order or
 * the purchase of a gift card (read again before it was sent, or refused by
 * Django as no longer in force: `useCheckoutLegalTexts`), each linked in a new
 * tab for the shopper to read before trying again. One alert for every design:
 * each design's terms notice draws it above its own text.
 */
@Component({
  selector: 'app-checkout-legal-texts-changed',
  imports: [UiAlert, UiLink, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './legal-texts-changed.html',
})
export class CheckoutLegalTextsChanged {
  /** What the shopper was completing. */
  readonly purchase = input.required<PurchaseKind>();

  /** The legal texts that changed since the shopper was shown them. */
  readonly changed = input.required<readonly CheckoutLegalDocumentEnum[]>();

  protected readonly i18n = useStoreI18n('components/Checkout/LegalTextsChanged', MESSAGES);
  private readonly localePath = useLocalePath();

  // Each checkout legal text's name, typed by Django's list of them, so a text
  // added there fails the type check until it is named here. A name of its
  // own, not the notice's: the notice names them inside its sentence, where
  // Greek puts the terms in another case.
  private readonly documentNames = computed<Record<CheckoutLegalDocumentEnum, string>>(() => ({
    terms: this.i18n.t('terms'),
    privacy: this.i18n.t('privacy'),
  }));

  protected readonly links = computed(() =>
    this.changed().flatMap((slug) => {
      const route = legalRouteNameOf(slug);
      return route ? [{ slug, to: this.localePath(route), name: this.documentNames()[slug] }] : [];
    }),
  );
}
