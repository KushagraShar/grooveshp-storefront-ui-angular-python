import { Component, computed } from '@angular/core';
import { useId } from '@core/id';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { LoyaltyTier } from '@shared/openapi/types.gen';
import { AccountLoadError } from '@app/components/account/load-error';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { tierStartXp } from '@app/utils/loyalty';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './summary.i18n';
import { LoyaltyTierSystem } from './tier-system';

/**
 * The account's rewards at a glance, as the board draws them: the
 * spendable balance on a volt card, beside the tier ladder with the
 * shopper's place on it and what is left to the next tier.
 *
 * Tiers are whatever the API returns, in any number, with the
 * thresholds `tierStartXp` derives from the store's XP per level — lifetime
 * points, never a rolling window. Where the shopper stands is said only
 * when the ladder establishes it: an empty ladder, or one without their
 * tier, shows no ladder rather than a "top tier" it cannot know. A
 * multiplier is quoted only while the store has tier multipliers on, and
 * the balance's worth only while the programme is on. A figure the
 * settings cannot give (the XP per level, the ratio) is left out, never
 * replaced by a default.
 */
@Component({
  selector: 'app-loyalty-summary',
  imports: [AccountLoadError, LoyaltyTierSystem, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './summary.html',
})
export class LoyaltySummary {
  protected readonly tierStartXp = tierStartXp;

  protected readonly i18n = useStoreI18n('components/Loyalty/Summary', MESSAGES);
  private readonly loyalty = useLoyalty();
  protected readonly values = this.loyalty.fetchSummary();
  private readonly valuesState = this.loyalty.fetchTiers();
  private readonly settings = useLoyaltySettings();
  private readonly loyaltyOn = useStoreFeature('loyalty');
  protected readonly loading = computed(() => this.values.status() === 'pending');
  protected readonly headingId = useId();
  protected readonly xpPerLevel = computed(() => this.settings()?.xpPerLevel ?? null);

  // The tiers in the order a shopper climbs them.
  protected readonly ladder = computed(() =>
    (this.valuesState.data() ?? []).toSorted((a, b) => a.requiredLevel - b.requiredLevel),
  );

  // The shopper's rung on that ladder, -1 without a tier (or one the
  // ladder does not hold).
  protected readonly currentRank = computed(() => {
    const currentId = this.values.data()?.tier?.id;
    return currentId ? this.ladder().findIndex((tier) => tier.id === currentId) : -1;
  });

  /** The tier after the shopper's; `null` at the top; `undefined` when the ladder, or the XP per level it is measured in, cannot say. */
  protected readonly nextTier = computed<LoyaltyTier | null | undefined>(() => {
    if (!this.ladder().length || this.xpPerLevel() === null) return undefined;
    if (this.values.data()?.tier && this.currentRank() === -1) return undefined;
    return this.ladder()[this.currentRank() + 1] ?? null;
  });

  protected readonly toNext = computed(() => {
    const value = this.values.data();
    const next = this.nextTier();
    const perLevel = this.xpPerLevel();
    if (!value || !next || perLevel === null) return 0;
    return Math.max(0, tierStartXp(next, perLevel) - value.totalXp);
  });

  protected readonly nextMultiplier = computed(() => {
    const multiplier = Number(this.nextTier()?.pointsMultiplier);
    return this.settings()?.tierMultiplierEnabled && Number.isFinite(multiplier) && multiplier > 1 ? multiplier : null;
  });

  protected readonly worth = computed(() => {
    const ratio = this.loyaltyOn() ? this.settings()?.redemptionRatioEur : undefined;
    const value = this.values.data();
    return value && ratio && ratio > 0 ? this.i18n.n(value.pointsBalance / ratio, 'currency') : null;
  });

  protected readonly tierName = (tier: LoyaltyTier) => extractTranslated(tier, 'name', this.i18n.locale()) ?? '';
}
