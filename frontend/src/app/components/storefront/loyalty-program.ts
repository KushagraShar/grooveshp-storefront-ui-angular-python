import { Component, computed, input, signal } from '@angular/core';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup, onMounted } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import { UiAccordion } from '@ui/accordion/accordion';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import type { LoyaltyTier } from '@shared/openapi/types.gen';
import { LoyaltyTierCard } from '@app/components/loyalty/tier-card';
import { PageSectionBand } from '@app/components/page-section/band';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { tierStartXp } from '@app/utils/loyalty';
import { PAGE_CONTENT } from '@app/utils/place-in-page';
import { extractTranslated } from '@app/utils/translate';
import { StorefrontAnchoredPage } from './anchored-page';
import { MESSAGES } from './loyalty-program.i18n';

const EXAMPLE_ORDER_EUR = 100;

// The hero is volt in both colour schemes, so its breadcrumb is ink too.
const BREADCRUMB_UI = { link: 'text-on-volt', linkLabel: 'text-on-volt', separatorIcon: 'text-on-volt' };

/**
 * The store's rewards programme, as the design draws it: a volt hero
 * with a worked example, four short steps, the tier ladder and the
 * questions people ask.
 *
 * Every number is the store's own: the earn and redeem rates and the
 * welcome bonus from its loyalty settings, the ladder from its tiers — in
 * any number, with the thresholds `tierStartXp` derives (lifetime points,
 * never a rolling window). A multiplier prints only where the store turns
 * multipliers on, a perk only where the merchant wrote the tier a
 * description, and a step the store cannot back (no redemption, no
 * ladder) is left out rather than invented.
 *
 * The page is cached for everyone, so it renders the guest's way in; a
 * signed-in member's own buttons replace it once the page has mounted.
 */
@Component({
  selector: 'app-storefront-loyalty-program',
  imports: [
    LoyaltyTierCard,
    PageSectionBand,
    PageTrail,
    StorefrontAnchoredPage,
    UiAccordion,
    UiBreadcrumb,
    UiButton,
    UiContainer,
    UiIcon,
    UiPrimitive,
    UiSlot,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './loyalty-program.html',
})
export class StorefrontLoyaltyProgram {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly PAGE_CONTENT = PAGE_CONTENT;
  protected readonly String = String;
  protected readonly BREADCRUMB_UI = BREADCRUMB_UI;

  protected readonly state = asyncSetup(async (scope) => {
    const { t, n, locale } = useStoreI18n('components/Storefront/LoyaltyProgram', MESSAGES);
    const localePath = useLocalePath();
    // Links between auth pages keep the destination the shopper came with.
    const { authLink } = useAuthLinks();
    const { loggedIn } = useUserSession();
    const loyalty = useLoyalty();
    const settings = useLoyaltySettings();
    const [{ data: tiers }, { page, sections, trail }] = await Promise.all([
      loyalty.fetchTiers(),
      useBuilderPage('loyalty-program'),
    ]);
    const mounted = signal(false);
    scope(() =>
      onMounted(() => {
        mounted.set(true);
      }),
    );
    const member = computed(() => mounted() && loggedIn());
    const ladder = computed(() => (tiers() ?? []).toSorted((a, b) => a.requiredLevel - b.requiredLevel));
    const xpPerLevel = computed(() => settings()?.xpPerLevel ?? null);
    const multipliers = computed(() => !!settings()?.tierMultiplierEnabled && ladder().length > 1);
    // A ratio of 0 redeems nothing: the page then says nothing about spending.
    const ratio = computed(() => {
      const value = settings()?.redemptionRatioEur;
      return value && value > 0 ? value : null;
    });
    // What an order earns per euro; `null` when the store's figure cannot be read.
    const factor = computed(() => settings()?.pointsFactor ?? null);
    const bonus = computed(() => {
      const points = settings()?.newCustomerBonusPoints;
      return settings()?.newCustomerBonusEnabled && points && points > 0 ? points : null;
    });
    const euro = (value: number) => n(value, { key: 'currency', minimumFractionDigits: 0 });
    const tierName = (tier: LoyaltyTier) => extractTranslated(tier, 'name', locale()) ?? '';
    const lead = computed(() =>
      [
        factor() !== null && factor()! > 0
          ? t('lead.earn', { n: n(factor()!, { maximumFractionDigits: 2 }) }, factor()! === 1 ? 1 : 2)
          : '',
        multipliers() ? t('lead.climb') : '',
        ratio() ? t('lead.spend', { ratio: n(ratio()!), amount: euro(1) }) : '',
      ]
        .filter(Boolean)
        .join(' '),
    );
    // What a 100 € order earns at the base rate, and what that is worth.
    const example = computed(() => {
      if (factor() === null || factor()! <= 0) return null;
      const points = EXAMPLE_ORDER_EUR * factor()!;
      const topTier = ladder().at(-1);
      const top = multipliers() && topTier ? Number(topTier.pointsMultiplier) : 0;
      return {
        order: euro(EXAMPLE_ORDER_EUR),
        points: n(points, { maximumFractionDigits: 0 }),
        worth: ratio() ? n(points / ratio()!, 'currency') : null,
        top: top > 1 ? { tier: tierName(topTier!), multiplier: n(top) } : null,
      };
    });
    const steps = computed(() => {
      const list = [
        {
          key: 'join',
          icon: 'i-lucide-user',
          text: bonus() ? t('steps.join.text_bonus', { points: n(bonus()!) }) : t('steps.join.text'),
        },
      ];
      if (factor() !== null) {
        list.push({
          key: 'earn',
          icon: 'i-lucide-shopping-bag',
          text: [
            t('steps.earn.text', { n: n(factor()!, { maximumFractionDigits: 2 }) }, factor()! === 1 ? 1 : 2),
            multipliers() ? t('steps.earn.tier') : '',
          ]
            .filter(Boolean)
            .join(' '),
        });
      }
      const perLevel = xpPerLevel();
      if (ladder().length > 1 && perLevel !== null) {
        const rungs = ladder()
          .slice(1)
          .map((tier) => t('steps.climb.rung', { name: tierName(tier), points: n(tierStartXp(tier, perLevel)) }));
        list.push({
          key: 'climb',
          icon: 'i-lucide-trophy',
          text: t('steps.climb.text', { rungs: new Intl.ListFormat(locale(), { type: 'conjunction' }).format(rungs) }),
        });
      }
      if (ratio()) {
        list.push({
          key: 'spend',
          icon: 'i-lucide-tag',
          text: t('steps.spend.text', { ratio: n(ratio()!), amount: euro(1) }),
        });
      }
      return list;
    });
    const faq = computed(() => {
      const days = settings()?.pointsExpirationDays;
      return [
        ...(days === undefined
          ? []
          : [
              {
                label: t('faq.expire.question'),
                content: days > 0 ? t('faq.expire.answer_days', { days }) : t('faq.expire.answer_never'),
              },
            ]),
        { label: t('faq.combine.question'), content: t('faq.combine.answer') },
        { label: t('faq.balance.question'), content: t('faq.balance.answer') },
        { label: t('faq.return.question'), content: t('faq.return.answer') },
        { label: t('faq.signup.question'), content: t('faq.signup.answer') },
      ];
    });
    const breadcrumb = computed(() => [
      { label: t('breadcrumb.home'), to: localePath('index') },
      { label: t('title'), to: localePath('loyalty-program') },
    ]);
    // It stands on the hero, in its ink and inside its drawing: a section that holds it has the platform's.
    trail.crumbs.set(() => ({
      component: PageBreadcrumb,
      props: { home: t('breadcrumb.home'), items: [{ label: t('title') }] },
    }));
    scope(() =>
      useSeoMeta({
        titleTemplate: '%s',
        title: t('title'),
        description: t('meta_description'),
      }),
    );
    scope(() =>
      useHead({
        titleTemplate: '%s',
        title: t('title'),
      }),
    );
    return {
      t,
      localePath,
      authLink,
      settings,
      page,
      sections,
      member,
      ladder,
      xpPerLevel,
      lead,
      example,
      steps,
      faq,
      breadcrumb,
    };
  });
}
