import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiSlideover } from '@ui/slideover/slideover';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { tierStartXp } from '@app/utils/loyalty';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './tier-system.i18n';

const STATUS_BADGES = {
  current: { color: 'neutral', variant: 'solid' },
  unlocked: { color: 'success', variant: 'soft' },
  locked: { color: 'neutral', variant: 'soft' },
} as const;

/**
 * Every tier the store has, in a slideover opened from the tier card:
 * where each starts (lifetime points, `tierStartXp`), where the shopper
 * stands on the ladder, and what the merchant wrote for the tier.
 *
 * The benefits are the tier's own `description` and nothing else; a
 * multiplier is listed only while the store has tier multipliers on.
 * Shows nothing until the ladder and the store's XP per level are known,
 * and nothing for an empty ladder.
 */
@Component({
  selector: 'app-loyalty-tier-system',
  imports: [UiBadge, UiButton, UiSlideover, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './tier-system.html',
})
export class LoyaltyTierSystem {
  protected readonly STATUS_BADGES = STATUS_BADGES;

  protected readonly i18n = useStoreI18n('components/Loyalty/TierSystem', MESSAGES);
  protected readonly localePath = useLocalePath();
  private readonly loyalty = useLoyalty();
  private readonly values = this.loyalty.fetchSummary();
  private readonly valuesState = this.loyalty.fetchTiers();
  private readonly settings = useLoyaltySettings();
  private readonly xpPerLevel = computed(() => this.settings()?.xpPerLevel ?? null);
  private readonly ladder = computed(() =>
    (this.valuesState.data() ?? []).toSorted((a, b) => a.requiredLevel - b.requiredLevel),
  );

  private readonly currentRank = computed(() => {
    const currentId = this.values.data()?.tier?.id;
    return currentId ? this.ladder().findIndex((tier) => tier.id === currentId) : -1;
  });

  protected readonly rows = computed(() => {
    const perLevel = this.xpPerLevel();
    if (perLevel === null) return [];
    return this.ladder().map((tier, index) => {
      const multiplier = Number(tier.pointsMultiplier);
      return {
        id: tier.id,
        name: extractTranslated(tier, 'name', this.i18n.locale()) ?? '',
        description: extractTranslated(tier, 'description', this.i18n.locale()) ?? '',
        from: this.i18n.n(tierStartXp(tier, perLevel)),
        multiplier:
          this.settings()?.tierMultiplierEnabled && Number.isFinite(multiplier) && multiplier > 1
            ? this.i18n.n(multiplier)
            : null,
        status: index === this.currentRank() ? 'current' : index < this.currentRank() ? 'unlocked' : 'locked',
      } as const;
    });
  });
}
