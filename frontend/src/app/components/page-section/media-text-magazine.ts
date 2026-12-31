import { booleanAttribute, Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementLook, ButtonElementProps } from '@app/composables/use-button-element';
import { useImageElement } from '@app/composables/use-image-element';
import type { ImageElementProps } from '@app/composables/use-image-element';
import { BAND_CARD } from '@app/utils/band-ground';
import type { BandGround } from '@app/utils/band-ground';
import { imagePartAlt, imagePartShown, pictureBox } from '@app/utils/builder-image';
import { emphasisParagraphs } from '@app/utils/emphasis';
import { PageSectionBandMagazine } from './band-magazine';
import { PageSectionButton } from './button';
import { PageSectionEyebrow } from './eyebrow';
import { PageSectionHeadline } from './headline';

const MORE: ButtonElementLook = { color: 'neutral', variant: 'outline', size: 'xl' };

/** The picture in its usual place: beside the text only from about 1040 px, later than in the usual look, so whole or cropped it takes these sizes there. */
const USUAL = { width: 960, height: 720, fit: 'cover', sizes: 'xs:100vw sm:100vw md:100vw lg:100vw xl:640px' };

/**
 * `media_text` in its magazine look (`look: 'magazine'`), every design: the
 * photograph with its caption under it, the heading in large display type, the
 * body as paragraphs and the bullets as rows between dashed rules. A bullet
 * with a title, or written `Label: value`, prints its label beside its value.
 * With the picture under the text the heading keeps its place on the left. One
 * shown whole (`imageFit`) stands on the band's own ground, as in the usual look.
 *
 * The caption is the `note`. Where it is also the picture's description (the
 * picture has none of its own), it is hidden from assistive technology, which
 * would read it twice. `decor` belongs to the usual look and draws nothing here.
 */
@Component({
  selector: 'app-page-section-media-text-magazine',
  imports: [
    PageSectionBandMagazine,
    PageSectionButton,
    PageSectionEyebrow,
    PageSectionHeadline,
    UiAttrs,
    UiDynamic,
    UiIcon,
  ],
  host: { 'data-host': '' },
  templateUrl: './media-text-magazine.html',
})
export class PageSectionMediaTextMagazine {
  readonly eyebrow = input<string>();
  readonly heading = input<string>();
  readonly body = input<string>();
  readonly emphasis = input<string>();
  readonly note = input<string>();
  readonly bullets = input<Array<{ title?: string; text: string; icon?: string; nodeId?: string }>>();

  readonly specs = input<
    Array<{
      nodeId?: string;
      label?: string;
      name: string;
      subtitle?: string;
      rows?: Array<{ label: string; value: string; nodeId?: string }>;
    }>
  >();

  readonly image = input<ImageElementProps>();
  readonly imagePosition = input<'left' | 'right'>();
  readonly imageBelow = input(false, { transform: booleanAttribute });
  readonly imageFit = input<'whole'>();
  readonly primaryButton = input<ButtonElementProps>();
  readonly buttons = input<ButtonElementProps[]>();
  readonly surface = input<BandGround>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly ImgWithFallback = ImgWithFallback;
  protected readonly pictureBox = pictureBox;
  protected readonly BAND_CARD = BAND_CARD;
  protected readonly USUAL = USUAL;

  protected readonly mark = useBuilderMark();
  private readonly imageElement = useImageElement();
  private readonly buttonElement = useButtonElement();
  protected readonly picture = computed(() => this.imageElement(this.image()));
  protected readonly shown = computed(() => imagePartShown(this.picture(), false));

  /** The picture's description, else its caption, else the heading. */
  protected readonly alt = computed(() =>
    imagePartAlt(this.picture(), this.shown(), this.note() || this.heading() || ''),
  );

  protected readonly primary = computed(() =>
    this.buttonElement(this.primaryButton(), { color: 'neutral', variant: 'solid', size: 'xl' }),
  );
  protected readonly more = computed(() =>
    (this.buttons() ?? []).flatMap((part) => this.buttonElement(part, MORE) ?? []),
  );
  protected readonly whole = computed(() => this.imageFit() === 'whole');
  protected readonly paragraphs = computed(() => emphasisParagraphs(this.body() ?? '', this.emphasis()));

  /** A bullet's title and its text, or `Label: value` as its two halves; one with neither is all value. */
  protected readonly rows = computed(() =>
    (this.bullets() ?? []).map(({ title, text, icon, nodeId }) => {
      const at = title ? -1 : text.indexOf(': ');
      return at === -1
        ? { nodeId, icon, label: title ?? '', value: text, split: false }
        : { nodeId, icon, label: text.slice(0, at), value: text.slice(at + 2), split: true };
    }),
  );
}
