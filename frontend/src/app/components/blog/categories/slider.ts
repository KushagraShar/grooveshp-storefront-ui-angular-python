import { booleanAttribute, Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiCarousel } from '@ui/carousel/carousel';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import type { BlogCategory } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useText } from '@app/composables/use-text';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './slider.i18n';

/**
 * The categories rail. It renders the categories it is handed: the
 * `blog_categories` band fetches them, because the band decides whether
 * to draw at all.
 */
@Component({
  selector: 'app-blog-categories-slider',
  imports: [ImgWithFallback, UiAttrs, UiButton, UiCarousel, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './slider.html',
})
export class BlogCategoriesSlider {
  readonly categories = input.required<BlogCategory[]>();
  readonly showAllButton = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly extractTranslated = extractTranslated;

  protected readonly i18n = useStoreI18n('components/Blog/Categories/Slider', MESSAGES);
  protected readonly text = useText();
  protected readonly device = useDevice();
  protected readonly localePath = useLocalePath();
}
