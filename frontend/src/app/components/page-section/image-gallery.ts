import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { ResolvedImage } from '@shared/types/builder-data';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { readyImage } from '@app/utils/builder-image';
import { PageSectionBand } from './band';

// Static class map so Tailwind sees every variant at build time.
const COLUMN_CLASSES: Record<number, string> = {
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'md:grid-cols-4',
};

const MAGAZINE_COLUMN_CLASSES: Record<number, string> = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 md:grid-cols-3',
  4: 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
};

/**
 * Photographs, with captions where the operator wrote one.
 *
 * In the magazine look (`look: 'magazine'`) the band is
 * `PageSection/BandMagazine`, and a phone shows one photograph across.
 */
@Component({
  selector: 'app-page-section-image-gallery',
  imports: [ImgWithFallback, PageSectionBand, UiAttrs, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './image-gallery.html',
})
export class PageSectionImageGallery {
  /** The operator's section title, from the section row itself. */
  readonly title = input<string>();

  readonly items = input<
    Array<{
      image?: ResolvedImage;
      /** The picture is decoration: an explicit choice, so an empty description alone never means it. */
      imageDecorative?: boolean;
      caption?: string;
      nodeId?: string;
    }>
  >();

  readonly columns = input<number, number | undefined>(3, { transform: orDefault<number>(3) });
  readonly surface = input<'default' | 'muted' | 'soft'>();
  readonly look = input<'magazine'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mark = useBuilderMark();

  /** What is drawn: a picture whose image is gone or unreadable has nothing to show, so it is left out. */
  protected readonly tiles = computed(() =>
    (this.items() ?? []).flatMap((item) => {
      const image = readyImage(item.image);
      return image
        ? [{ src: image.path, alt: item.imageDecorative ? '' : image.alt, caption: item.caption, nodeId: item.nodeId }]
        : [];
    }),
  );

  protected readonly magazine = computed(() => this.look() === 'magazine');

  /** A photograph fills a phone's width in the magazine look; the usual two columns take one file size. */
  protected readonly sizes = () => (this.magazine() ? 'xs:100vw sm:50vw md:50vw lg:33vw xl:400px' : undefined);

  protected readonly gridClass = computed(() => {
    const classes = this.magazine() ? MAGAZINE_COLUMN_CLASSES : COLUMN_CLASSES;
    return [this.magazine() ? 'grid-cols-1' : 'grid-cols-2', classes[this.columns()!] ?? classes[3]];
  });
}
