import { booleanAttribute, Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiCarousel } from '@ui/carousel/carousel';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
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

@Component({
  selector: 'app-webside-blog-categories-slider',
  imports: [ImgWithFallback, UiAttrs, UiButton, UiCarousel, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './slider.html',
})
export class WebsideBlogCategoriesSlider {
  /** The categories to draw: the blog's, read by the page route. */
  readonly categories = input.required<BlogCategory[]>();

  /** Most of them the slider shows: its own width, not the band's setting. */
  readonly max = input<number, number | undefined>(8, { transform: orDefault<number>(8) });

  readonly showAllButton = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly extractTranslated = extractTranslated;

  protected readonly i18n = useStoreI18n('components/variants/webside/Blog/Categories/Slider', MESSAGES);
  protected readonly text = useText();
  protected readonly device = useDevice();
  protected readonly localePath = useLocalePath();
  protected readonly categoryResults = computed(() => this.categories().slice(0, this.max()));
}
