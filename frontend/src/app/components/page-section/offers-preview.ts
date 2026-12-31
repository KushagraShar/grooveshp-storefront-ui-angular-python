import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { useToast } from '@ui/toast/use-toast';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { DataItems, ResolvedQuery } from '@shared/types/builder-data';
import { OffersCoupon } from '@app/components/offers/coupon';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useCopy } from '@app/composables/use-copy';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { bandButtonLook } from '@app/utils/band-button';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { PageSectionBand } from './band';
import { MESSAGES } from './offers-preview.i18n';

/**
 * Live promotions, on a page that is not `/offers`: the ink band, with
 * each offer as a coupon whose code copies in one tap, and a link to
 * the rest that says how many there are.
 *
 * The offers arrive read (`offers`, a data setting the page route
 * resolved: the first few, and how many are running in all). The block is
 * gated on the store's promotions feature, so a store that switched them
 * off does not keep advertising them, and the band draws nothing between
 * campaigns, so an operator can leave it published.
 */
@Component({
  selector: 'app-page-section-offers-preview',
  imports: [OffersCoupon, PageSectionBand, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './offers-preview.html',
})
export class PageSectionOffersPreview {
  readonly eyebrow = input<string>();
  readonly heading = input<string>();
  readonly subheading = input<string>();

  /** The "see all" `button` part (`static`); hidden, none. */
  readonly seeAllButton = input<ButtonElementProps>();

  /** The design sets the offers on ink; a layout may ask for a lighter ground. */
  readonly surface = input<'default' | 'muted' | 'ink', 'default' | 'muted' | 'ink' | undefined>('ink', {
    transform: orDefault<'default' | 'muted' | 'ink'>('ink'),
  });

  /** What the band shows: the first offers, and how many are running in all. */
  readonly offers = input.required<ResolvedQuery<DataItems['promotion'], DataDescriptor<'promotion'>>>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_TEXTS = BAND_TEXTS;

  protected readonly i18n = useStoreI18n('components/PageSection/OffersPreview', MESSAGES);
  private readonly localePath = useLocalePath();
  private readonly buttonElement = useButtonElement();
  protected readonly copy = useCopy();
  private readonly toast = useToast();

  /** The band's ground: the ink band unless a layout asked for a lighter one. */
  protected readonly bandSurface = computed(() => (this.surface()! === 'ink' ? 'inverted' : this.surface()!));

  /** "See all", the `seeAllButton` part: left empty, how many offers there are, on the offers page. */
  protected readonly seeAll = computed(() =>
    this.buttonElement(this.seeAllButton(), bandButtonLook(this.bandSurface()), {
      label: this.i18n.t('all_offers', { count: this.offers().total }, this.offers().total),
      to: this.localePath('offers'),
    }),
  );

  // Same affordance as the /offers page: a code is copied in one tap
  // rather than selected by hand on a phone.
  protected async onCopy(code: string) {
    if (!(await this.copy.copy(code, { reveal: true }))) return;
    this.toast.add({ title: this.i18n.t('copied', { code }), color: 'success' });
  }
}
