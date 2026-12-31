import { Component, computed } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiCard } from '@ui/card/card';
import { UiIcon } from '@ui/icon/icon';
import { UiProgress } from '@ui/progress/progress';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { LoyaltyTier } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './progress-hero.i18n';

@Component({
  selector: 'app-webside-account-area-loyalty-progress-hero',
  imports: [ImgWithFallback, UiBadge, UiCard, UiIcon, UiProgress, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './progress-hero.html',
})
export class WebsideAccountAreaLoyaltyProgressHero {
  protected readonly String = String;

  protected readonly i18n = useStoreI18n('components/variants/webside/AccountArea/Loyalty/ProgressHero', MESSAGES);
  private readonly loyalty = useLoyalty();
  protected readonly values = this.loyalty.fetchSummary();
  private readonly valuesState = this.loyalty.fetchTiers();
  private readonly settings = useLoyaltySettings();

  protected readonly loading = computed(
    () => this.values.status() === 'pending' || this.valuesState.status() === 'pending',
  );

  // Unknown settings are an error: the tier progress cannot be drawn
  // without the store's XP per level, and none is guessed.
  private readonly error = computed(
    () => this.values.status() === 'error' || this.valuesState.status() === 'error' || this.settings() === null,
  );

  private readonly xpPerLevel = computed(() => this.settings()?.xpPerLevel ?? null);

  private readonly currentTierIndex = computed(() => {
    if (!this.values.data()?.tier || !this.valuesState.data()) return 0;
    return this.valuesState.data()!.findIndex((t: LoyaltyTier) => t.id === this.values.data()?.tier?.id);
  });

  protected readonly currentTierName = computed(() => {
    if (!this.values.data()?.tier) return this.i18n.t('no_tier');
    return extractTranslated(this.values.data()!.tier!, 'name', this.i18n.locale()) || this.i18n.t('no_tier');
  });

  protected readonly xpProgress = computed(() => {
    const perLevel = this.xpPerLevel();
    if (!this.values.data() || !this.valuesState.data() || this.currentTierIndex() === -1 || perLevel === null)
      return 0;
    const currentTier = this.valuesState.data()![this.currentTierIndex()];
    const nextTier = this.valuesState.data()![this.currentTierIndex() + 1];
    if (!currentTier || !nextTier) return 100;
    const currentTierMinXp = (currentTier.requiredLevel - 1) * perLevel;
    const nextTierMinXp = (nextTier.requiredLevel - 1) * perLevel;
    const xpInCurrentTier = this.values.data()!.totalXp - currentTierMinXp;
    const xpNeededForNextTier = nextTierMinXp - currentTierMinXp;
    return Math.min(100, Math.max(0, (xpInCurrentTier / xpNeededForNextTier) * 100));
  });

  protected readonly nextTierXp = computed(() => {
    const perLevel = this.xpPerLevel();
    if (!this.valuesState.data() || this.currentTierIndex() === -1 || perLevel === null) return 0;
    const nextTier = this.valuesState.data()![this.currentTierIndex() + 1];
    if (!nextTier) return this.values.data()?.totalXp || 0;
    return (nextTier.requiredLevel - 1) * perLevel;
  });

  /**
   * Ready means the fields the template DEREFERENCES are there, not
   * merely that an object arrived.
   *
   * The template asserts with `!` — `summary!.totalXp.toLocaleString()` —
   * so a successful-but-empty response (an absent-state envelope, a
   * partial payload, a mocked `{}`) would satisfy such a check and then
   * throw `Cannot read properties of undefined (reading
   * 'toLocaleString')` inside the render, which surfaces as an unhandled
   * rejection and takes the band down rather than showing the skeleton.
   */
  protected readonly ready = computed(
    () =>
      !this.loading() &&
      !this.error() &&
      typeof this.values.data()?.totalXp === 'number' &&
      typeof this.values.data()?.level === 'number' &&
      typeof this.values.data()?.pointsBalance === 'number',
  );
}
