import { Component, computed, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { usePaymentMethod } from '@app/composables/use-payment-method';
import { useShippingPolicy } from '@app/composables/use-shipping-policy';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePayWays } from '@app/composables/use-store-pay-ways';
import { acceptedPayments } from '@app/utils/accepted-payments';
import { deliveryByCountry } from '@app/utils/delivery-limits';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './delivery-and-payment.i18n';

/**
 * Where the store delivers, with any limit, and how it takes payment: said
 * before the order (Directive 2011/83/EU art. 8(3); ν. 2251/1994 art. 3δ(3)),
 * beside the cart page's checkout button and above the checkout's first step,
 * the one place every order passes. One component for every design, painted
 * with tokens. Everything is read, never typed, and its words are locked
 * (`shared/constants/locked-texts.ts`): a reworded one could drop a limit.
 *
 * A shipping policy or a list of pay ways that cannot be read says so in place
 * of its line; the order is never held up by it.
 */
@Component({
  selector: 'app-checkout-delivery-and-payment',
  host: { 'data-host': '' },
  templateUrl: './delivery-and-payment.html',
})
export class CheckoutDeliveryAndPayment {
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  private readonly i18n = useStoreI18n('components/Checkout/DeliveryAndPayment', MESSAGES);
  protected readonly cartEnabled = useStoreFeature('cart');
  private readonly giftCardsEnabled = useStoreFeature('giftCards');
  private readonly paymentMethod = usePaymentMethod();

  // Never awaited: the page does not wait for a sentence.
  private readonly shippingPolicy = useShippingPolicy();

  private readonly storePayWays = useStorePayWays();
  private readonly list = (items: string[]) =>
    new Intl.ListFormat(this.i18n.locale(), { type: 'conjunction' }).format(items);

  private readonly countries = computed(() =>
    deliveryByCountry(
      this.shippingPolicy.data() ?? [],
      (region) => extractTranslated(region, 'name', this.i18n.locale()) ?? undefined,
    ),
  );

  private readonly countryName = computed(() => {
    const names = new Intl.DisplayNames([this.i18n.locale()], { type: 'region' });
    return (code: string) => names.of(code) ?? code;
  });

  protected readonly delivery = computed(() => {
    if (this.shippingPolicy.error()) return this.i18n.t('delivery_unknown');
    if (!this.countries().length) return undefined;
    const kilograms = new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: 3 });
    const kg = (grams: number) => kilograms.format(grams / 1000);

    const limits = this.countries().flatMap((country) => {
      const parts: string[] = [];
      const { home, pickup, homeRegions, excludedRegions, homeMaxWeightGrams, pickupMaxWeightGrams } = country;
      if (!home) parts.push(this.i18n.t('pickup_only'));
      else if (homeRegions.length) {
        parts.push(
          this.i18n.t(pickup ? 'home_regions_else_pickup' : 'regions_only', { regions: this.list(homeRegions) }),
        );
      } else if (excludedRegions.length) {
        parts.push(
          this.i18n.t(pickup ? 'home_except_else_pickup' : 'regions_except', { regions: this.list(excludedRegions) }),
        );
      }
      const weight = (key: string, grams: number | null) => {
        if (grams !== null) parts.push(this.i18n.t(key, { kg: kg(grams) }));
      };
      // One limit for the country where both kinds share it, or where there is
      // one kind; else each kind its own.
      if (home && pickup && homeMaxWeightGrams !== pickupMaxWeightGrams) {
        weight('home_up_to', homeMaxWeightGrams);
        weight('pickup_up_to', pickupMaxWeightGrams);
      } else {
        weight('up_to', home ? homeMaxWeightGrams : pickupMaxWeightGrams);
      }
      for (const { regions, maxWeightGrams } of country.lighterRegions) {
        parts.push(this.i18n.t('regions_up_to', { regions: this.list(regions), kg: kg(maxWeightGrams) }));
      }
      return parts.length
        ? [this.i18n.t('limit', { country: this.countryName()(country.code), limits: parts.join(', ') })]
        : [];
    });

    return [
      this.i18n.t('countries', {
        countries: this.list(this.countries().map((country) => this.countryName()(country.code))),
      }),
      ...limits,
    ].join(' ');
  });

  /** The store's ways to pay that `keys` name, or all of them, and its gift card. */
  private readonly waysFor = (keys?: ReadonlySet<string>) =>
    acceptedPayments(
      (this.storePayWays.data()?.results ?? []).filter((payWay) => !keys || (payWay.key && keys.has(payWay.key))),
      this.paymentMethod.getPaymentMethodName,
      this.giftCardsEnabled() ? this.i18n.t('gift_card') : null,
    );

  // The ways some delivery takes, then each country that takes fewer. Until the
  // policy has answered, nothing: a list that then narrows was a wrong one.
  protected readonly payment = computed(() => {
    if (this.storePayWays.error()) return this.i18n.t('payment_unknown');
    if (!this.shippingPolicy.data() && !this.shippingPolicy.error()) return undefined;
    const taken = this.countries().length
      ? new Set(this.countries().flatMap((country) => country.payWayKeys))
      : undefined;
    const ways = this.waysFor(taken);
    if (!ways.length) return undefined;

    const fewer = this.countries().flatMap((country) => {
      const here = this.waysFor(new Set(country.payWayKeys));
      if (here.length === ways.length) return [];
      const name = this.countryName()(country.code);
      return [
        here.length
          ? this.i18n.t('only_ways', { country: name, ways: here.join(', ') })
          : this.i18n.t('no_way', { country: name }),
      ];
    });

    return [this.i18n.t('payment', { ways: ways.join(', ') }), ...fewer].join(' ');
  });
}
