import { booleanAttribute, Component, computed, input } from '@angular/core';
import { UiIcon } from '@ui/icon/icon';
import type { LoyaltyTier } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { tierStartXp } from '@app/utils/loyalty';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './tier-card.i18n';

/**
 * One tier of the programme's ladder, as the public page draws it: where
 * it starts in lifetime points, its name, what it multiplies (only where
 * the store turns multipliers on) and what the merchant wrote for it.
 *
 * The perks are the tier's own `description`, one per line, and nothing
 * else: a tier without a description has no list rather than an invented
 * one. The top tier is `featured` — in ink, the one to aim for.
 */
@Component({
  selector: 'app-loyalty-tier-card',
  imports: [UiIcon],
  host: { 'data-host': '' },
  templateUrl: './tier-card.html',
})
export class LoyaltyTierCard {
  readonly tier = input.required<LoyaltyTier>();

  /** Lifetime points per level, from the store's settings. */
  readonly xpPerLevel = input.required<number>();

  /** Whether the store runs tier multipliers. */
  readonly showMultiplier = input.required<boolean>();

  readonly featured = input(false, { transform: booleanAttribute });

  protected readonly i18n = useStoreI18n('components/Loyalty/TierCard', MESSAGES);
  protected readonly name = computed(() => extractTranslated(this.tier(), 'name', this.i18n.locale()) ?? '');
  protected readonly threshold = computed(() => tierStartXp(this.tier(), this.xpPerLevel()));

  protected readonly perks = computed(() =>
    (extractTranslated(this.tier(), 'description', this.i18n.locale()) ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
  );

  protected readonly multiplier = computed(() => {
    const value = Number(this.tier().pointsMultiplier);
    return this.showMultiplier() && Number.isFinite(value) ? this.i18n.n(value) : null;
  });
}
