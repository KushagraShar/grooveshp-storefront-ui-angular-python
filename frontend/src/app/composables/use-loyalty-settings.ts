import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import type { LoyaltySettings } from '@shared/types/loyalty-settings';
import { useStoreSettings } from './use-store-settings';

/**
 * The loyalty programme's figures (redemption ratio, points factor, tier
 * multiplier, expiry, welcome bonus, quiz points, reading streak, XP per level), typed, from the
 * store's one public settings payload (`useStoreSettings`): no request
 * and no route of its own.
 *
 * `null` means the figures cannot be known: the settings lookup failed.
 * Nothing is guessed in its place; each reader renders nothing for the
 * figure it needs. There is no pending state: the payload
 * is fetched with the page on the server (`useStoreSettings`' fetch
 * registers `onServerPrefetch`) and arrives in the page payload, so a
 * render that reaches a loyalty component already has it.
 *
 * Whether the programme is on is `useStoreFeature('loyalty')`, never a
 * field of this.
 */
export function useLoyaltySettings(): Signal<LoyaltySettings | null> {
  const { values } = useStoreSettings();
  return computed<LoyaltySettings | null>(
    () =>
      values() && {
        redemptionRatioEur: values()!.loyaltyRedemptionRatioEur,
        pointsFactor: values()!.loyaltyPointsFactor,
        tierMultiplierEnabled: values()!.loyaltyTierMultiplierEnabled,
        pointsExpirationDays: values()!.loyaltyPointsExpirationDays,
        newCustomerBonusEnabled: values()!.loyaltyNewCustomerBonusEnabled,
        newCustomerBonusPoints: values()!.loyaltyNewCustomerBonusPoints,
        quizPoints: values()!.loyaltyQuizPoints,
        quizDailyLimit: values()!.loyaltyQuizDailyLimit,
        streakPoints: values()!.loyaltyStreakPoints,
        streakDays: values()!.loyaltyStreakDays,
        streakGraceDays: values()!.loyaltyStreakGraceDays,
        xpPerLevel: values()!.loyaltyXpPerLevel,
      },
  );
}
