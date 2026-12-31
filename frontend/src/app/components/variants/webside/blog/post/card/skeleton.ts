import { Component } from '@angular/core';
import { styleText } from '@ui/core/style-text';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useDevice } from '@app/composables/use-device';
import { WEBSIDE_DESKTOP_CARD_PICTURE, WEBSIDE_PHONE_CARD_PICTURE } from '@app/utils/blog-card';

/**
 * What a list shows while its posts load: a block the size of the card that
 * will take its place. Webside draws two cards (`Mobile` on a phone or tablet,
 * `Desktop` otherwise, chosen by the same `useDevice()` check as the lists
 * make), so the block is two shapes too, and each is the card's own: its
 * picture's ratio, and for the desktop card the rows below the picture
 * (`desktop.html`: the title's `h-20`, the row of buttons' `pt-5` and
 * `min-h-13`, the gaps and the padding), so no list needs a height of its own.
 */
@Component({
  selector: 'app-webside-blog-post-card-skeleton',
  imports: [UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './skeleton.html',
})
export class WebsideBlogPostCardSkeleton {
  protected readonly styleText = styleText;
  protected readonly WEBSIDE_PHONE_CARD_PICTURE = WEBSIDE_PHONE_CARD_PICTURE;
  protected readonly WEBSIDE_DESKTOP_CARD_PICTURE = WEBSIDE_DESKTOP_CARD_PICTURE;

  protected readonly device = useDevice();
  protected readonly ratio = ({ width, height }: { width: number; height: number }) => `${width} / ${height}`;
}
