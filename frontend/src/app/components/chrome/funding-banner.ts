import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, ElementRef, input, viewChild } from '@angular/core';
import { useResizeObserver } from '@core/browser';
import { UiPrimitive } from '@ui/core/primitive';
import { styleText } from '@ui/core/style-text';
import { cx } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import { localizedFundingBanner } from '@shared/utils/funding-banner';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useFundingBannerVisibility } from '@app/composables/use-funding-banner-visibility';
import { useLinkTo } from '@app/composables/use-link-to';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStoreSettings } from '@app/composables/use-store-settings';
import { MESSAGES } from './funding-banner.i18n';

// The floating twin's: at most 420px on a phone, 340px in a desk corner.
const FLOATING_WIDTH = 420;

/**
 * The EU / ΕΣΠΑ co-funding strip: the operation's official artwork, one
 * link to its description, and an optional line of text beside it.
 *
 * Rendered from the ``FUNDING_BANNER`` setting on the SERVER and
 * identically for every visitor, so it stays compatible with the cached
 * anonymous render. Fails silent like the announcement bar: no setting,
 * a disabled one, malformed JSON or a shape the guard rejects render
 * nothing.
 *
 * The ground is WHITE in both colour modes, deliberately: the official
 * artwork is drawn on white, so a dark page does not get a dark strip.
 * The link colour is a fixed AA blue for the same reason. That is why
 * this component takes no tenant colours and imports no tenant CSS.
 *
 * The strip is an ``aside`` named for what it is, so it sits inside a
 * landmark instead of loose between the skip link and the header. The
 * ``framed`` copy lives inside the footer's own landmark, where a
 * complementary region would nest, so it stays a plain box.
 *
 * ``framed`` is the same banner as a white rounded box, for a footer.
 *
 * The strip also keeps the logos on screen while the visitor reads: its
 * FLOATING twin, a bar along the bottom of a phone and a card in the
 * corner of a desk, shows exactly while no in-page copy (this strip or a
 * footer's box) is on screen (``useFundingBannerVisibility``), so the
 * logos are always in view and never twice. The twin is a visual
 * duplicate: hidden from assistive technology and out of the tab order,
 * since the strip and the box already carry the same link for them. It is
 * rendered by the strip rather than the layout so that a store with no
 * banner renders exactly what it did before.
 */
@Component({
  selector: 'app-chrome-funding-banner',
  imports: [ImgWithFallback, LinkTo, NgTemplateOutlet, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './funding-banner.html',
})
export class ChromeFundingBanner {
  readonly framed = input(false, { transform: booleanAttribute });

  protected readonly cx = cx;
  protected readonly styleText = styleText;
  protected readonly FLOATING_WIDTH = FLOATING_WIDTH;

  protected readonly i18n = useStoreI18n('components/Chrome/FundingBanner', MESSAGES);
  private readonly linkTo = useLinkTo();
  protected readonly fundingBannerVisibility = useFundingBannerVisibility();
  private readonly storeSettings = useStoreSettings();

  protected readonly banner = computed(() => {
    // The locale's own artwork and words: the programme publishes the
    // strip per language.
    const localized = localizedFundingBanner(this.storeSettings.fundingBanner(), this.i18n.locale());
    // A strip with neither artwork nor words is a blank band.
    if (!localized.enabled || (!localized.image && !localized.label)) return null;
    return localized;
  });

  // An absolute URL is not ours to resize: IPX only proxies the origins it
  // is configured for, so the artwork is passed through as it is.
  protected readonly provider = computed(() => (this.banner()?.image?.startsWith('https://') ? 'none' : undefined));

  // A strip without a link is plain markup; with one it is ONE link around
  // the artwork and the label (a second link to the same page is noise).
  // A path is the operation's page in the visitor's language, so it gets
  // the locale prefix; an https URL is someone else's and is left alone.
  protected readonly to = computed(() => {
    const link = this.banner()?.link;
    return link ? this.linkTo(link) : undefined;
  });

  // Both images request WebP (`format`), not the artwork's own JPEG: 22 KB
  // instead of 32.5 KB at 1120px. Not AVIF, which
  // came out larger for this flat artwork (25.8 KB).
  // The artwork's rendered width, the figure the EU emblem sizing rule in
  // the design is measured against: 560px in the strip, 760px in a footer.
  protected readonly width = computed(() => (this.framed() ? 760 : 560));

  // The artwork's own proportions, so its box is drawn at the final size
  // before the image arrives: the strip is the first thing on the page, and
  // without it every byte of the artwork pushed the page down (CLS).
  protected readonly aspectRatio = computed(() =>
    this.banner()?.image ? `${this.banner()!.width} / ${this.banner()!.height}` : undefined,
  );

  private readonly copy = viewChild('copyRef', { read: ElementRef<HTMLElement> });
  private readonly floatingStrip = viewChild<ElementRef<HTMLElement>>('floatingStripRef');

  constructor() {
    this.fundingBannerVisibility.track(this.copy);
    // On a phone the floating twin is the bottom edge of the screen. Its
    // height depends on the artwork, so it is measured and handed to the
    // bottom dock (`--dock-edge` in main.css), which stacks the corner
    // buttons above it; so the accessibility button does not cover the logos.
    // The variable only counts while the strip is on screen (`:has`).
    useResizeObserver(this.floatingStrip, ([entry]) => {
      if (!entry) return;
      document.documentElement.style.setProperty(
        '--funding-strip-height',
        `${entry.borderBoxSize[0]?.blockSize ?? entry.target.getBoundingClientRect().height}px`,
      );
    });
  }
}
