import { Component, computed, input } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import type { LoyaltyTier } from '@shared/openapi/types.gen';
import { LoyaltyProgressHero } from '@app/components/loyalty/progress-hero';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useSessionAfterHydration } from '@app/composables/use-session-after-hydration';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { BAND_MUTED } from '@app/utils/band-ground';
import { PAGE_CONTENT } from '@app/utils/place-in-page';
import { extractTranslated } from '@app/utils/translate';
import { PageSectionBand } from './band';
import { PageSectionButton } from './button';
import { MESSAGES } from './loyalty-hero.i18n';

/**
 * The store's rewards programme on a page.
 *
 * A guest sees what joining is worth — what a euro earns, what the
 * points are worth, the welcome bonus, the tier ladder — on the volt
 * card the design draws, with the way in. A signed-in member sees their
 * own points and tier (`LoyaltyProgressHero`) instead: selling the
 * programme to someone already in it is noise.
 *
 * The guest card is the server render, the same for every anonymous
 * visitor and so safe in a cached page. Whether the visitor is a member
 * is not something that cached render can know, so the member's band
 * replaces it only once the page has mounted — rendering it during
 * hydration would differ from the HTML the server sent.
 *
 * Every number comes from the store: the earn and redeem rates and the
 * bonus from its loyalty settings, the ladder from its tiers; the tier
 * multipliers print only where the store turns them on. Nothing renders
 * where the programme is off, and nothing is requested there either; a
 * guest card whose figures cannot be read (`useLoyaltySettings` is
 * `null`) is left out rather than printed with guessed ones.
 *
 * The guest card's wording and its two routes are the programme's own
 * unless the operator sets them: `eyebrow`, and the `primaryButton` (the
 * way in) and `secondaryButton` (how it works) parts (`useButtonElement`),
 * whose label and link each replace the programme's only where set. A
 * hidden part draws no button. The volt card's ink buttons are the look
 * while the merchant chooses neither colour nor style.
 */
@Component({
  selector: 'app-page-section-loyalty-hero',
  imports: [LoyaltyProgressHero, PageSectionBand, PageSectionButton, UiAttrs, UiContainer, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './loyalty-hero.html',
})
export class PageSectionLoyaltyHero {
  /** The operator's section title, from the section row itself. */
  readonly title = input<string>();

  readonly surface = input<'default' | 'muted'>();
  readonly eyebrow = input<string>();
  readonly primaryButton = input<ButtonElementProps>();
  readonly secondaryButton = input<ButtonElementProps>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_MUTED = BAND_MUTED;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t, locale } = useStoreI18n('components/PageSection/LoyaltyHero', MESSAGES);
    const { $i18n } = useApp();
    const mark = useBuilderMark();
    const localePath = useLocalePath();
    // Links between auth pages keep the destination the shopper came with.
    const { authLink } = useAuthLinks();
    const buttonElement = useButtonElement();
    const tenantStore = useTenantStore();
    const { loggedIn: member } = useSessionAfterHydration();
    const loyalty = useLoyalty();
    const offered = useStoreFeature('loyalty');
    const settings = useLoyaltySettings();
    const { data: tiers } = await loyalty.fetchTiers();
    const ladder = computed(() => tiers() ?? []);
    const joinButton = computed(() =>
      buttonElement(
        this.primaryButton(),
        { color: 'neutral', variant: 'solid', size: 'md' },
        {
          label: t('cta_join'),
          to: localePath(authLink('account-signup', { hash: PAGE_CONTENT })),
        },
      ),
    );
    const howButton = computed(() =>
      buttonElement(
        this.secondaryButton(),
        { color: 'neutral', variant: 'outline', size: 'md' },
        {
          label: t('cta_how'),
          to: localePath('loyalty-program'),
        },
      ),
    );
    const number = (value: number) => $i18n.n(value, { maximumFractionDigits: 2 });
    const headline = computed(() => {
      if (!settings()) return '';
      const { pointsFactor, redemptionRatioEur } = settings()!;
      return `${t('earn', { n: number(pointsFactor) }, pointsFactor === 1 ? 1 : 2)} ${t('redeem', {
        ratio: number(redemptionRatioEur),
        amount: $i18n.n(1, { key: 'currency', minimumFractionDigits: 0 }),
      })}`;
    });
    const pitch = computed(() => {
      const lines = [t('join')];
      if (settings()?.newCustomerBonusEnabled && settings()!.newCustomerBonusPoints > 0) {
        lines.push(t('bonus', { points: number(settings()!.newCustomerBonusPoints) }));
      }
      if (settings()?.tierMultiplierEnabled) lines.push(t('climb'));
      return lines.join(' ');
    });
    const tierName = (tier: LoyaltyTier) => extractTranslated(tier, 'name', locale()) ?? '';
    /** What a tier gives: its multiplier where the store runs them, else where it starts. */
    const tierTerms = (tier: LoyaltyTier) =>
      settings()?.tierMultiplierEnabled
        ? t('multiplier', { n: number(Number(tier.pointsMultiplier)) })
        : t('from_level', { level: tier.requiredLevel });
    return {
      t,
      mark,
      tenantStore,
      member,
      offered,
      settings,
      ladder,
      joinButton,
      howButton,
      headline,
      pitch,
      tierName,
      tierTerms,
    };
  });
}
