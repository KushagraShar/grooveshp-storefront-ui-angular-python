import { Component, computed } from '@angular/core';
import { UiBanner } from '@ui/banner/banner';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import { useAnnouncementBar } from '@app/composables/use-announcement-bar';
import { useLinkTo } from '@app/composables/use-link-to';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './announcement-bar.i18n';

/**
 * The operator's strip above webside's header, in webside's own look: the
 * accent's pale tint with the heading colour on it, the phone's copy set in
 * bold as the sentence's lead (on a phone it is all the bar says), and the
 * link as a visible «Details» after the sentence rather than the whole bar.
 * An operator who picks a colour in the setting gets that colour as a solid
 * fill instead. It scrolls away with the page; the sticky header stays.
 *
 * Reads the same `announcementBar` setting as the platform's strip
 * (`useAnnouncementBar`), so the wording, phone copy, link, icon, promo
 * code and dismissal behave identically. Rendered on the SERVER and the
 * same for every visitor; `ui-banner` remembers a dismissal in localStorage
 * and hides the bar before paint, so it needs no per-visitor render.
 */
@Component({
  selector: 'app-webside-chrome-announcement-bar',
  imports: [LinkTo, UiBanner, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './announcement-bar.html',
})
export class WebsideChromeAnnouncementBar {
  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Chrome/AnnouncementBar', MESSAGES);
  protected readonly announcementBar = useAnnouncementBar();
  private readonly linkTo = useLinkTo();

  /**
   * The tint unless the operator picked a colour: then that colour, solid, with the inverted text the UI library pairs
   * it with.
   */
  protected readonly tinted = computed(() => !this.announcementBar.bar()?.color);

  protected readonly link = computed(() => {
    const link = this.announcementBar.bar()?.link;
    return link ? this.linkTo(link) : undefined;
  });
}
