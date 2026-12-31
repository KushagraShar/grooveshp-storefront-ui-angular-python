import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiLink } from '@ui/link/link';
import type { LoyaltyTier } from '@shared/openapi/types.gen';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { tierProgress, tierStartXp } from '@app/utils/loyalty';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './rewards-card.i18n';

/**
 * The shopper's rewards at a glance, the account overview's volt card:
 * the spendable balance, what it is worth at checkout, and how far they
 * are from the next tier.
 *
 * Tiers are XP levels (`tierStartXp`): progress and the distance left
 * are in XP, which is what earns a tier, not in spendable points. Where
 * the shopper stands is said only when the ladder establishes it: an
 * empty ladder, or one without their tier, shows no progress rather than
 * a "top tier" it cannot know. The value at checkout is quoted only while
 * the programme is on and the store's ratio is known; the XP figures
 * need the store's XP per level and are left out without it.
 */
@Component({
  selector: 'app-loyalty-rewards-card',
  imports: [UiBadge, UiLink],
  host: { 'data-host': '' },
  templateUrl: './rewards-card.html',
})
export class LoyaltyRewardsCard {
  protected readonly Math = Math;

  protected readonly state = asyncSetup(async (scope) => {
    const { t, n, locale } = useStoreI18n('components/Loyalty/RewardsCard', MESSAGES);
    const localePath = useLocalePath();
    const loyalty = useLoyalty();
    const { data: summary } = await loyalty.fetchSummary();
    const { data: tiers } = await loyalty.fetchTiers();
    const settings = scope(() => useLoyaltySettings());
    const loyaltyOn = scope(() => useStoreFeature('loyalty'));
    const xpPerLevel = computed(() => settings()?.xpPerLevel ?? null);
    const ladder = computed(() => (tiers() ?? []).toSorted((a, b) => a.requiredLevel - b.requiredLevel));
    const currentTier = computed(() => summary()?.tier ?? null);
    /** The tier after the shopper's; `null` at the top; `undefined` when the ladder, or the XP per level it is measured in, cannot say. */
    const nextTier = computed<LoyaltyTier | null | undefined>(() => {
      if (!ladder().length || xpPerLevel() === null) return undefined;
      const current = currentTier();
      if (!current) return ladder()[0];
      const index = ladder().findIndex((tier) => tier.id === current.id);
      if (index === -1) return undefined;
      return ladder()[index + 1] ?? null;
    });
    const progress = computed(() => {
      const value = summary();
      const next = nextTier();
      const perLevel = xpPerLevel();
      if (!value || !next || perLevel === null) return 100;
      const from = currentTier() ? tierStartXp(currentTier()!, perLevel) : 0;
      return tierProgress(value.totalXp, from, tierStartXp(next, perLevel));
    });
    const xpToNext = computed(() => {
      const value = summary();
      const next = nextTier();
      const perLevel = xpPerLevel();
      if (!value || !next || perLevel === null) return 0;
      return Math.max(0, tierStartXp(next, perLevel) - value.totalXp);
    });
    const worth = computed(() => {
      const ratio = loyaltyOn() ? settings()?.redemptionRatioEur : undefined;
      const value = summary();
      return value && ratio && ratio > 0 ? n(value.pointsBalance / ratio, 'currency') : null;
    });
    const tierName = (tier: LoyaltyTier) => extractTranslated(tier, 'name', locale()) ?? '';
    return { t, n, localePath, summary, currentTier, nextTier, progress, xpToNext, worth, tierName };
  });
}
