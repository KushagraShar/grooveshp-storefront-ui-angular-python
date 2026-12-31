import { Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import type { ResolvedImage } from '@shared/types/builder-data';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { usePictureLoading } from '@app/composables/use-page-section-placement';
import { readyImage } from '@app/utils/builder-image';
import type { UiPart } from '@app/utils/ui-element';
import { PageSectionElementEmptyNote } from './empty-note';

/**
 * The logos of a `page_logos` element, each at the same height and its own
 * width: the UI library draws one as an avatar, a circle that cuts a wide logo. One
 * with no picture yet is a note on the editor's preview.
 */
@Component({
  selector: 'app-page-section-element-logos',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './logos.html',
})
export class PageSectionElementLogos {
  readonly logos = input.required<readonly UiPart[]>();
  readonly logoClass = input<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly ImgWithFallback = ImgWithFallback;
  protected readonly cx = cx;
  protected readonly UiIcon = UiIcon;
  protected readonly PageSectionElementEmptyNote = PageSectionElementEmptyNote;

  protected readonly mark = useBuilderMark();
  protected readonly loading = usePictureLoading();
  protected readonly onCanvas = useBuilderSurface() === 'canvas';
  protected readonly pictureOf = (logo: UiPart) => readyImage(logo.src as ResolvedImage | undefined);
}
