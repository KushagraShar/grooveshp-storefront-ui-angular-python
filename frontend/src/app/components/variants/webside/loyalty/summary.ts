import { Component, computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { navigateTo } from '@core/routing/navigation';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiProgress } from '@ui/progress/progress';
import { UiSeparator } from '@ui/separator/separator';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiTooltip } from '@ui/tooltip/tooltip';
import type { LoyaltyTier } from '@shared/openapi/types.gen';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './summary.i18n';

// A tier's colour by its rank on the ladder — bronze, silver, gold and
// platinum as Django seeds them, then a fifth — never by its name:
// merchants rename tiers and every locale names them differently
// (matching names missed the seeded "Ασημένιο" and "Πλατινένιο"
// outright). A ladder taller than the palette takes the brand colour.
const TIER_COLORS = ['warning', 'neutral', 'warning', 'info', 'secondary'] as const;

@Component({
  selector: 'app-webside-loyalty-summary',
  imports: [UiAlert, UiBadge, UiButton, UiCard, UiIcon, UiProgress, UiSeparator, UiSkeleton, UiSlot, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './summary.html',
})
export class WebsideLoyaltySummary {
  protected readonly navigateTo = navigateTo;

  protected readonly i18n = useStoreI18n('components/variants/webside/Loyalty/Summary', MESSAGES);
  private readonly nuxtApp = useApp();
  protected readonly localePath = useLocalePath();

  private readonly loyalty = useLoyalty();

  protected readonly values = this.loyalty.fetchSummary();
  private readonly valuesState = this.loyalty.fetchTiers();
  private readonly settings = useLoyaltySettings();

  // Computed for loading state (compatible with existing template)
  protected readonly loading = computed(() => this.values.status() === 'pending');

  // Get translated tier name and description
  protected readonly tierName = computed(
    () =>
      (this.values.data()?.tier && extractTranslated(this.values.data()!.tier!, 'name', this.i18n.locale())) || null,
  );

  protected readonly tierDescription = computed(
    () =>
      (this.values.data()?.tier && extractTranslated(this.values.data()!.tier!, 'description', this.i18n.locale())) ||
      null,
  );

  // The tiers in the order a shopper climbs them — the backend returns them
  // ordered by required_level, but we guard with a sort in case that changes.
  private readonly orderedTiers = computed(() =>
    (this.valuesState.data() ?? []).toSorted((a, b) => a.requiredLevel - b.requiredLevel),
  );

  // The current tier's rank on that ladder, -1 without one (or before the
  // tiers arrive).
  private readonly currentTierRank = computed(() => {
    const currentId = this.values.data()?.tier?.id;
    return currentId ? this.orderedTiers().findIndex((tier) => tier.id === currentId) : -1;
  });

  // The next tier relative to the user's current one. Drives the "Unlock
  // next" hint below the XP progress bar so users can see what they're
  // working toward.
  protected readonly nextTier = computed<LoyaltyTier | null>(() => {
    if (!this.valuesState.data() || !this.values.data()) return null;
    // No current tier yet → the first tier is the next unlock. A current
    // tier missing from the list leaves no ladder to read the next one off.
    if (this.values.data()!.tier && this.currentTierRank() === -1) return null;
    return this.orderedTiers()[this.currentTierRank() + 1] ?? null;
  });

  protected readonly nextTierName = computed(() => {
    if (!this.nextTier()) return null;
    return extractTranslated(this.nextTier()!, 'name', this.i18n.locale());
  });

  // Quoted only while the store has tier multipliers on: a store without them
  // must not advertise one.
  protected readonly nextTierMultiplierBonus = computed(() => {
    if (!this.nextTier() || !this.settings()?.tierMultiplierEnabled) return null;
    const multiplier = Number.parseFloat(String(this.nextTier()!.pointsMultiplier ?? '1'));
    if (!Number.isFinite(multiplier) || multiplier <= 1) return null;
    return `+${Math.round((multiplier - 1) * 100)}%`;
  });

  // The store's own redemption ratio (points per 1 EUR,
  // `LOYALTY_REDEMPTION_RATIO_EUR`): undefined until the settings arrive,
  // and for a ratio that redeems no points at all.
  protected readonly redemptionRatio = computed(() => {
    const ratio = this.settings()?.redemptionRatioEur;
    return ratio && ratio > 0 ? ratio : undefined;
  });

  // What the balance is worth at that ratio.
  protected readonly formattedEur = computed(() => {
    if (!this.values.data() || !this.redemptionRatio()) return null;
    return this.nuxtApp.$i18n.n(this.values.data()!.pointsBalance / this.redemptionRatio()!, 'currency');
  });

  // Calculate XP progress percentage
  protected readonly xpProgressPercentage = computed(() => {
    if (!this.values.data()) return 0;
    if (this.values.data()!.pointsToNextTier === null) return 100;

    // Estimate total XP needed for next tier (this is approximate)
    const totalNeeded = this.values.data()!.totalXp + this.values.data()!.pointsToNextTier!;
    return Math.round((this.values.data()!.totalXp / totalNeeded) * 100);
  });

  protected readonly tierColor = computed(() => TIER_COLORS[this.currentTierRank()] ?? 'primary');

  protected readonly handleRetry = () => {
    this.values.refresh();
  };
}
