import { Component, input } from '@angular/core';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { styleText } from '@ui/core/style-text';
import { orDefault } from '@ui/core/theme';
import type { BlogPost } from '@shared/openapi/types.gen';
import { Anchor } from '@app/components/anchor';
import { BlogLevel } from '@app/components/blog/level';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { contentShorten } from '@app/utils/str';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './list.i18n';

@Component({
  selector: 'app-webside-blog-post-favourites-list',
  imports: [Anchor, BlogLevel, ImgWithFallback, UiCard, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class WebsideBlogPostFavouritesList {
  readonly favourites = input.required<BlogPost[] | null>();
  readonly favouritesCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly displayTotal = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  protected readonly styleText = styleText;
  protected readonly extractTranslated = extractTranslated;
  protected readonly contentShorten = contentShorten;

  protected readonly urls = useUrls();
  protected readonly coverPosition = useBlogCoverPosition();
  protected readonly i18n = useStoreI18n('components/variants/webside/Blog/Post/Favourites/List', MESSAGES);
}
