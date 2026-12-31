import { Component, computed, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { UiAccordion } from '@ui/accordion/accordion';
import { UiBadge } from '@ui/badge/badge';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiSeparator } from '@ui/separator/separator';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiSlideover } from '@ui/slideover/slideover';
import type { LoyaltyTier } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { Steps } from '@app/components/steps';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './tier-system.i18n';

@Component({
  selector: 'app-webside-loyalty-tier-system',
  imports: [ImgWithFallback, Steps, UiAccordion, UiBadge, UiCard, UiIcon, UiSeparator, UiSkeleton, UiSlideover, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './tier-system.html',
})
export class WebsideLoyaltyTierSystem {
  private readonly titleButtonRef = viewChild<ElementRef<HTMLButtonElement>>('titleButtonRef');
  private readonly titleButton = computed(() => this.titleButtonRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/variants/webside/Loyalty/TierSystem', MESSAGES);
  private readonly loyalty = useLoyalty();
  protected readonly open = signal(false);
  protected readonly values = this.loyalty.fetchSummary();
  protected readonly valuesState = this.loyalty.fetchTiers();
  private readonly settings = useLoyaltySettings();

  protected readonly loading = computed(
    () => this.values.status() === 'pending' || this.valuesState.status() === 'pending',
  );

  // Unknown settings are an error: the tiers' XP ranges cannot be drawn
  // without the store's XP per level, and none is guessed.
  private readonly error = computed(
    () => this.values.status() === 'error' || this.valuesState.status() === 'error' || this.settings() === null,
  );

  private readonly xpPerLevel = computed(() => this.settings()?.xpPerLevel ?? null);
  protected readonly xpPerLevelText = computed(() => this.xpPerLevel()?.toLocaleString(this.i18n.locale()) ?? '');
  protected readonly xpPerFiveLevelsText = computed(() =>
    this.xpPerLevel() === null ? '' : (this.xpPerLevel()! * 5).toLocaleString(this.i18n.locale()),
  );

  protected readonly tiersWithXpRange = computed(() => {
    const perLevel = this.xpPerLevel();
    if (!this.valuesState.data() || perLevel === null) return [];
    return this.valuesState.data()!.map((lt: LoyaltyTier, index: number) => {
      const nextTier = this.valuesState.data()?.[index + 1];
      const minXp = (lt.requiredLevel - 1) * perLevel;
      const maxXp = nextTier ? (nextTier.requiredLevel - 1) * perLevel - 1 : null;
      return {
        ...lt,
        minXp,
        maxXp,
        minLevel: lt.requiredLevel,
        maxLevel: nextTier ? nextTier.requiredLevel - 1 : null,
      };
    });
  });

  private readonly getTierName = (lt: LoyaltyTier) => extractTranslated(lt, 'name', this.i18n.locale()) || 'Unknown';
  protected readonly getTierDescription = (lt: LoyaltyTier) =>
    extractTranslated(lt, 'description', this.i18n.locale()) || '';
  protected readonly isCurrentTier = (lt: LoyaltyTier) => this.values.data()?.tier?.id === lt.id;
  protected readonly isTierUnlocked = (lt: LoyaltyTier) =>
    this.values.data() ? this.values.data()!.level >= lt.requiredLevel : false;
  protected readonly hasTierImage = (lt: LoyaltyTier) => !!(lt.mainImagePath || lt.icon);

  protected readonly getTierImageUrl = (lt: LoyaltyTier) => {
    return lt.mainImagePath || '';
  };

  // A tier's multiplier benefit, as "+50%": only while the store has tier
  // multipliers on, and only for a tier that adds one (above 1x).
  protected readonly getMultiplierBonus = (multiplier: string | number) => {
    if (!this.settings()?.tierMultiplierEnabled) return null;
    const mult = typeof multiplier === 'string' ? Number.parseFloat(multiplier) : multiplier;
    const bonus = (mult - 1) * 100;
    return bonus > 0 ? `+${bonus.toFixed(0)}%` : null;
  };

  protected readonly currentTierIndex = computed(() => {
    if (!this.values.data()?.tier || !this.valuesState.data()) return 0;
    return this.valuesState.data()!.findIndex((t: LoyaltyTier) => t.id === this.values.data()?.tier?.id);
  });

  protected readonly currentTierName = computed(() => {
    if (!this.values.data()?.tier) return this.i18n.t('no_tier');
    return this.getTierName(this.values.data()!.tier!);
  });

  protected readonly tierStepperItems = computed(() => {
    if (!this.tiersWithXpRange()) return [];
    return this.tiersWithXpRange().map((lt: any) => ({
      value: lt.id.toString(),
      title: this.getTierName(lt),
      description: `${this.i18n.t('level_value', { level: lt.requiredLevel })}+`,
      icon: undefined,
      tier: lt,
    }));
  });

  protected readonly tierAccordionItems = computed(() => {
    if (!this.tiersWithXpRange()) return [];
    return this.tiersWithXpRange().map((lt: any) => ({
      value: lt.id.toString(),
      label: this.getTierName(lt),
      icon: undefined,
      defaultOpen: this.isCurrentTier(lt),
      tier: lt,
    }));
  });

  protected readonly ready = computed(
    () => !this.loading() && !this.error() && this.valuesState.data() && this.tiersWithXpRange().length > 0,
  );

  /** The title opens the slideover through `open`: it has no trigger of its own to give the focus back to. */
  protected readonly focusTitle = (event: Event) => {
    event.preventDefault();
    this.titleButton()?.focus();
  };
}
