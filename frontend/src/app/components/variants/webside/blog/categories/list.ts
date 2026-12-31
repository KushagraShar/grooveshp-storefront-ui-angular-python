import { Component, input } from '@angular/core';
import { countTo } from '@core/collections';
import { asyncSetup } from '@core/lifecycle';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { styleText } from '@ui/core/style-text';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { PaginationTypeEnum } from '@shared/types/enum/index';
import type { PaginationType } from '@shared/types/pagination';
import { Anchor } from '@app/components/anchor';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { WebsidePagination } from '@app/components/variants/webside/pagination/pagination';
import { useBlogCategoriesPage } from '@app/composables/use-blog-categories-page';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './list.i18n';

@Component({
  selector: 'app-webside-blog-categories-list',
  imports: [Anchor, ImgWithFallback, UiCard, UiIcon, UiSkeleton, UiSlot, WebsidePagination],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class WebsideBlogCategoriesList {
  readonly paginationType = input<PaginationType, PaginationType | undefined>(PaginationTypeEnum.PAGE_NUMBER, {
    transform: orDefault<PaginationType>(PaginationTypeEnum.PAGE_NUMBER),
  });
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
  protected readonly extractTranslated = extractTranslated;
  protected readonly styleText = styleText;
  protected readonly countTo = countTo;

  protected readonly state = asyncSetup(async () => {
    const { isMobileOrTablet } = useDevice();
    const { blogCategoryUrl } = useUrls();
    const coverPosition = useBlogCoverPosition();
    const { locale, t } = useStoreI18n('components/variants/webside/Blog/Categories/List', MESSAGES);
    const { categories, status, pagination } = await useBlogCategoriesPage({
      paginationType: this.paginationType,
      pageSize: 8,
    });
    return { isMobileOrTablet, blogCategoryUrl, coverPosition, locale, t, categories, status, pagination };
  });
}
