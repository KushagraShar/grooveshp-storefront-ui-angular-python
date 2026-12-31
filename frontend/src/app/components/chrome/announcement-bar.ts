import { Component } from '@angular/core';
import { UiBanner } from '@ui/banner/banner';
import { UiSlot } from '@ui/core/slot';
import { useAnnouncementBar } from '@app/composables/use-announcement-bar';

/**
 * The operator's strip above the header — "Free shipping over 39€",
 * "Orders placed today ship tomorrow".
 *
 * Rendered on the SERVER and identically for every visitor, which is
 * what keeps it compatible with the cached anonymous render: dismissal
 * is per-visitor, and `ui-banner` handles it without a per-visitor render
 * by writing the id to localStorage and hiding the bar through a class
 * on `<html>` before paint. Nothing here reads a cookie or the session.
 *
 * Fails silent: no bar, or a disabled one, renders nothing. A bar is
 * chrome, not content.
 */
@Component({
  selector: 'app-chrome-announcement-bar',
  imports: [UiBanner, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './announcement-bar.html',
})
export class ChromeAnnouncementBar {
  protected readonly announcementBar = useAnnouncementBar();
}
