import { booleanAttribute, Component, computed, input } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { ResolvedImage } from '@shared/types/builder-data';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { readyImage } from '@app/utils/builder-image';

/** The widest a page's container gets: what a card alone in its row takes there. */
const WIDEST = 1376;

/**
 * A card's picture, above its title in both looks of `features_grid`: cropped
 * to one shape, so the cards of a row line up, or whole (`whole`) where each
 * card is as tall as what it holds. A picture that is gone draws nothing.
 */
@Component({
  selector: 'app-page-section-card-picture',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './card-picture.html',
})
export class PageSectionCardPicture {
  readonly image = input<ResolvedImage>();
  readonly decorative = input(false, { transform: booleanAttribute });
  readonly whole = input(false, { transform: booleanAttribute });

  /** How many cards the grid puts in a row, from each breakpoint up. */
  readonly columns = input.required<{ sm: number; lg: number; xl: number }>();

  /** On a phone the cards run in a row to swipe (`PHONE_ROW_ITEM`), narrower than the screen. */
  readonly row = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();

  protected readonly ImgWithFallback = ImgWithFallback;
  protected readonly cx = cx;

  protected readonly picture = computed(() => readyImage(this.image()));

  /** The file's own size, or the shape it is cropped to. */
  protected readonly size = computed(() =>
    this.whole()
      ? { width: this.picture()?.width, height: this.picture()?.height }
      : { width: 640, height: 480, fit: 'cover' },
  );

  private readonly share = (columns: number) => Math.ceil(100 / columns);

  protected sizes(): string {
    const { sm, lg, xl } = this.columns();
    return `xs:${this.row() ? 80 : 100}vw sm:${this.share(sm)}vw lg:${this.share(lg)}vw xl:${this.share(xl)}vw xxl:${Math.ceil(WIDEST / xl)}px`;
  }
}
