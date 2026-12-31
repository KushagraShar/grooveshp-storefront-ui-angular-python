import { Component, input } from '@angular/core';
import { countTo } from '@core/collections';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { PaginationTypeEnum } from '@shared/types/enum/index';
import type { PaginationType } from '@shared/types/pagination';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { Pagination } from '@app/components/pagination/pagination';
import { useBlogCategoriesPage } from '@app/composables/use-blog-categories-page';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './list.i18n';

@Component({
  selector: 'app-blog-categories-list',
  imports: [ImgWithFallback, LinkTo, Pagination, UiIcon, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class BlogCategoriesList {
  readonly paginationType = input<PaginationType, PaginationType | undefined>(PaginationTypeEnum.PAGE_NUMBER, {
    transform: orDefault<PaginationType>(PaginationTypeEnum.PAGE_NUMBER),
  });
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
  protected readonly extractTranslated = extractTranslated;
  protected readonly countTo = countTo;

  protected readonly state = asyncSetup(async () => {
    const { blogCategoryUrl } = useUrls();
    const { locale, t } = useStoreI18n('components/Blog/Categories/List', MESSAGES);
    const localePath = useLocalePath();
    const coverPosition = useBlogCoverPosition();
    const { categories, status, pagination } = await useBlogCategoriesPage({
      paginationType: this.paginationType,
      pageSize: 9,
    });
    return { blogCategoryUrl, locale, t, localePath, coverPosition, categories, status, pagination };
  });
}
