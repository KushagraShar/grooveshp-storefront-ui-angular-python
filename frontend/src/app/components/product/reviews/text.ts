import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { useId } from '@core/id';
import { UiButton } from '@ui/button/button';
import { cx } from '@ui/core/tv';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './text.i18n';

/** A text longer than this, or of more lines, is cut to that many lines (`line-clamp-4`). */
const PREVIEW_CHARS = 280;

const PREVIEW_LINES = 4;

/**
 * What somebody wrote under a product, the customer or the store: a longer
 * text is cut to a few lines with a "Read more", and one written in another
 * language than the page's is marked with its own.
 */
@Component({
  selector: 'app-product-reviews-text',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './text.html',
})
export class ProductReviewsText {
  readonly text = input.required<string>();

  /** The language it is written in. */
  readonly language = input.required<string>();

  /** Shows the line breaks it was typed with. */
  readonly keepLines = input(false, { transform: booleanAttribute });

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Product/Reviews/Text', MESSAGES);
  protected readonly expanded = signal(false);

  protected readonly collapsible = computed(
    () => this.text().length > PREVIEW_CHARS || (this.keepLines() && this.text().split('\n').length > PREVIEW_LINES),
  );

  protected readonly textId = useId();
}
