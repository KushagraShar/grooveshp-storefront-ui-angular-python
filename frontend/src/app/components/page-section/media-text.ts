import { booleanAttribute, Component, computed, input } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiCard } from '@ui/card/card';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementLook, ButtonElementProps } from '@app/composables/use-button-element';
import { useImageElement } from '@app/composables/use-image-element';
import type { ImageElementProps } from '@app/composables/use-image-element';
import { imagePartAlt, imagePartShown, pictureBox } from '@app/utils/builder-image';
import { emphasisParts } from '@app/utils/emphasis';
import { PageSectionBand } from './band';
import { PageSectionButton } from './button';
import { PageSectionMediaTextMagazine } from './media-text-magazine';

const MORE: ButtonElementLook = { color: 'secondary', variant: 'outline', size: 'lg' };

/**
 * A picture on one side, the argument on the other, or under it
 * (`imageBelow`), the argument then centred above it.
 *
 * The picture is cropped to the section's shape, unless `imageFit: 'whole'`
 * keeps all of it, on the section's own ground: a crop cuts the words off a
 * diagram, and one is often a drawing on nothing, which a box behind it frames.
 *
 * `emphasis` is a SUBSTRING of `body` set in the emphasis weight rather
 * than an HTML prop: the body renders as text, so one bold phrase can
 * never become an injection surface.
 *
 * `bullets` and `specs` fill the side that carries no image: a
 * checklist (a bullet with a title and an icon of its own reads as a
 * feature), or the comparison cards a technical page argues with.
 *
 * `look: 'magazine'` draws the same parts as `PageSection/MediaTextMagazine`.
 */
@Component({
  selector: 'app-page-section-media-text',
  imports: [
    PageSectionBand,
    PageSectionButton,
    PageSectionMediaTextMagazine,
    UiAttrs,
    UiBadge,
    UiDynamic,
    UiIcon,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './media-text.html',
})
export class PageSectionMediaText {
  readonly eyebrow = input<string>();
  readonly heading = input<string>();
  readonly body = input<string>();

  /** The phrase inside `body` to set in the emphasis weight. */
  readonly emphasis = input<string>();

  /** A footnote under the body. */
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

  /** The `image` part (`media_text`'s `static`). */
  readonly image = input<ImageElementProps>();

  readonly imagePosition = input<'left' | 'right'>();
  readonly imageBelow = input(false, { transform: booleanAttribute });
  readonly imageFit = input<'whole'>();

  /** The `button` part (`media_text`'s `static`). */
  readonly primaryButton = input<ButtonElementProps>();

  /** More buttons beside it. */
  readonly buttons = input<ButtonElementProps[]>();

  readonly decor = input<'none' | 'orbs' | 'gradient'>();
  readonly surface = input<'default' | 'muted' | 'soft'>();
  readonly look = input<'magazine'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly ImgWithFallback = ImgWithFallback;
  protected readonly pictureBox = pictureBox;
  protected readonly UiCard = UiCard;

  protected readonly mark = useBuilderMark();
  private readonly imageElement = useImageElement();
  private readonly buttonElement = useButtonElement();
  protected readonly imageFirst = computed(() => this.imagePosition() !== 'right');
  protected readonly whole = computed(() => this.imageFit() === 'whole');
  protected readonly picture = computed(() => this.imageElement(this.image()));
  protected readonly shown = computed(() => imagePartShown(this.picture(), false));

  /** The picture's description, else the heading. */
  protected readonly alt = computed(() => imagePartAlt(this.picture(), this.shown(), this.heading() || ''));

  protected readonly primary = computed(() =>
    this.buttonElement(this.primaryButton(), { color: 'secondary', variant: 'solid', size: 'lg' }),
  );
  protected readonly more = computed(() =>
    (this.buttons() ?? []).flatMap((part) => this.buttonElement(part, MORE) ?? []),
  );
  protected readonly bodyParts = computed(() => emphasisParts(this.body() ?? '', this.emphasis()));
}
