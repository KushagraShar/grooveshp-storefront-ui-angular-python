import { Component, computed, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { isSvgImage } from '@shared/utils/icon-type';
import { ImgWithFallback } from '@app/components/img-with-fallback';

/** The glyph's share of the tile: `size-3/5` below. */
const GLYPH_SHARE = 3 / 5;

/**
 * A category's picture in the header's panels and the phone menu, drawn
 * by what it is. A category's `icon` (a blog topic's) is drawn on the
 * secondary fill the blog's category rail draws its icons on, in the
 * fill's own foreground, so it reads in light and dark. Without one, a
 * photograph fills its tile, cropped (`cover`), and an SVG is an icon:
 * cropping it cut the glyphs (Font Awesome's are not square), and a white
 * glyph on the light tile was nearly invisible, so it is drawn whole
 * (`contain`), inset, on that same fill.
 *
 * The tile's size is the caller's class (`size-24`); `size` is the same
 * box in pixels, for the image request.
 */
@Component({
  selector: 'app-webside-page-menu-picture',
  imports: [ImgWithFallback, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './menu-picture.html',
})
export class WebsidePageMenuPicture {
  readonly src = input.required<string>();

  /** One of the page builder's icons, drawn instead of the picture. */
  readonly icon = input<string>();

  /** The tile's side in CSS pixels. */
  readonly size = input.required<number>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly isIcon = computed(() => isSvgImage(this.src()));
  protected readonly glyphSize = computed(() => Math.round(this.size() * GLYPH_SHARE));
}
