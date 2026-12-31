import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiInputRating } from '@ui/input-rating/input-rating';
import { UiUser } from '@ui/user/user';
import type { ResolvedImage } from '@shared/types/builder-data';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useMediaStreamImage } from '@app/composables/use-media-stream-image';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { readyImage } from '@app/utils/builder-image';
import { PageSectionBand } from './band';
import { MESSAGES } from './testimonials.i18n';

/**
 * What customers said, as quotation cards.
 *
 * Each is a `<figure>` — the stars, the words in a `<blockquote>`, the
 * person in its `<figcaption>` — which is the structure HTML gives a
 * quotation and its attribution, so a screen reader hears who said what
 * without extra labelling. The person sits at the foot of the card
 * whatever the quote's length, so a row of cards ends on one line.
 *
 * `rating` is the five-point scale a reader expects, not
 * `ProductReview`'s internal 1..10 — the merchant types what the stars
 * should show. `role` is who the quote is from ("Verified buyer",
 * "Χονδρική"), which is what gives it weight.
 */
@Component({
  selector: 'app-page-section-testimonials',
  imports: [PageSectionBand, UiAttrs, UiInputRating, UiSlot, UiUser],
  host: { 'data-host': '' },
  templateUrl: './testimonials.html',
})
export class PageSectionTestimonials {
  readonly heading = input<string>();

  readonly items = input<
    Array<{
      name: string;
      text: string;
      avatarImage?: ResolvedImage;
      role?: string;
      rating?: number;
      nodeId?: string;
    }>
  >();

  readonly surface = input<'default' | 'muted'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_TEXTS = BAND_TEXTS;

  protected readonly i18n = useStoreI18n('components/PageSection/Testimonials', MESSAGES);
  protected readonly mark = useBuilderMark();
  private readonly img = useMediaStreamImage();

  /**
   * Each quote with its photograph, described by the asset's own text, else the
   * person's name. `ui-avatar` draws through IPX, which serves `public/` and not
   * the store's uploaded media, so a library image is handed over as the media
   * service's own URL (at twice the 40px it is drawn at, for dense screens),
   * as `User/Avatar` does.
   */
  protected readonly cards = computed(() =>
    (this.items() ?? []).map((item) => {
      const photo = readyImage(item.avatarImage);
      return {
        ...item,
        avatar: photo
          ? {
              src: this.img(photo.path, { width: 80, height: 80, fit: 'cover' }, { provider: 'mediaStream' }),
              alt: photo.alt || item.name,
            }
          : undefined,
      };
    }),
  );
}
