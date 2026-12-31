import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useDevice } from '@app/composables/use-device';
import { useImageElement } from '@app/composables/use-image-element';
import type { ImageElementProps } from '@app/composables/use-image-element';
import { usePictureLoading } from '@app/composables/use-page-section-placement';
import { imagePartAlt, imagePartShown } from '@app/utils/builder-image';

/**
 * The `image` element: the picture of its part as it is shown on this device
 * (`imagePartShown`), at the size the media asset carries so its box is
 * reserved before it loads, and as wide as the room it is given. A picture
 * with a link is a link only when it has a description to name it (a link
 * with no name is no link: WCAG 2.4.4), the rule of the hero's picture.
 */
@Component({
  selector: 'app-page-section-element-image',
  imports: [ImgWithFallback, LinkTo, NgTemplateOutlet, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './image.html',
})
export class PageSectionElementImage {
  readonly part = input.required<ImageElementProps | undefined>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly read = useImageElement();
  protected readonly loading = usePictureLoading();
  private readonly device = useDevice();
  protected readonly picture = computed(() => this.read(this.part()));
  protected readonly shown = computed(() => imagePartShown(this.picture(), this.device.isMobileOrTablet()));
  protected readonly alt = computed(() => imagePartAlt(this.picture(), this.shown(), ''));
  protected readonly linkName = computed(() => this.shown()?.alt || this.picture()?.image?.alt);
  protected readonly link = computed(() =>
    this.picture()?.link && this.linkName() ? this.picture()!.link! : undefined,
  );
}
