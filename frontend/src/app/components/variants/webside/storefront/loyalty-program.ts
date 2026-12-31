import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiAccordion } from '@ui/accordion/accordion';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSeparator } from '@ui/separator/separator';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { PageTrail } from '@app/components/page/trail';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './loyalty-program.i18n';

@Component({
  selector: 'app-webside-storefront-loyalty-program',
  imports: [
    PageTrail,
    StorefrontAnchoredPage,
    UiAccordion,
    UiBreadcrumb,
    UiButton,
    UiCard,
    UiContainer,
    UiIcon,
    UiSeparator,
    UiSkeleton,
    UiSlot,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './loyalty-program.html',
})
export class WebsideStorefrontLoyaltyProgram {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly countTo = countTo;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/LoyaltyProgram', MESSAGES);
    const localePath = useLocalePath();
    const settings = useLoyaltySettings();
    // Every figure here is the store's own: until the settings are known the
    // page shows its skeletons rather than a guessed number.
    const loading = computed(() => settings() === null);
    // Computed values for dynamic content
    // The store's redemption ratio (points per 1 EUR), or null for a store
    // that redeems no points: a ratio of 0 printed "0 points = 1€".
    const redemptionRate = computed(() => {
      const ratio = settings()?.redemptionRatioEur;
      return ratio && ratio > 0 ? { points: ratio, euros: 1 } : null;
    });
    const redemptionExample = computed(
      () =>
        redemptionRate() && {
          examplePoints: redemptionRate()!.points * 5, // 5x the ratio
          exampleEuros: 5,
        },
    );
    const earningRate = computed(
      () =>
        settings() && {
          euros: 1,
          points: settings()!.pointsFactor,
        },
    );
    // The days points last, or null when they never expire.
    const expirationDays = computed(() => {
      const days = settings()?.pointsExpirationDays;
      return days && days > 0 ? days : null;
    });
    const showNewCustomerBonus = computed(() => settings()?.newCustomerBonusEnabled === true);
    const newCustomerBonusPoints = computed(() => settings()?.newCustomerBonusPoints);
    const showTierBenefits = computed(() => settings()?.tierMultiplierEnabled === true);
    const items = computed(() => [
      {
        to: localePath('index'),
        label: t('breadcrumb.items.index.label'),
        icon: t('breadcrumb.items.index.icon'),
      },
      {
        to: localePath('loyalty-program'),
        label: t('breadcrumb.items.loyalty_program.label'),
        icon: t('breadcrumb.items.loyalty_program.icon'),
        current: true,
      },
    ]);
    // FAQ items with dynamic expiration answer
    const faqItems = computed(() => [
      {
        label: t('faq.q1.question'),
        content:
          expirationDays() !== null
            ? t('faq.q1.answer_with_expiration', { days: expirationDays()! })
            : t('faq.q1.answer_no_expiration'),
        defaultOpen: false,
      },
      {
        label: t('faq.q2.question'),
        content: t('faq.q2.answer'),
        defaultOpen: false,
      },
      {
        label: t('faq.q3.question'),
        content: t('faq.q3.answer'),
        defaultOpen: false,
      },
      {
        label: t('faq.q4.question'),
        content: t('faq.q4.answer'),
        defaultOpen: false,
      },
      {
        label: t('faq.q5.question'),
        content: t('faq.q5.answer'),
        defaultOpen: false,
      },
    ]);
    useSeoMeta({
      titleTemplate: '%s',
      title: t('title'),
      description: t('meta_description'),
    });
    useHead({
      titleTemplate: '%s',
      title: t('title'),
    });
    const { page, sections } = await useBuilderPage('loyalty-program');
    return {
      t,
      localePath,
      loading,
      redemptionRate,
      redemptionExample,
      earningRate,
      showNewCustomerBonus,
      newCustomerBonusPoints,
      showTierBenefits,
      items,
      faqItems,
      page,
      sections,
    };
  });
}
