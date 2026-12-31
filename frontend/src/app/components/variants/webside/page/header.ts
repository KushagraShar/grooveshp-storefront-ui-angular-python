import { booleanAttribute, Component, input } from '@angular/core';
import { cx } from '@ui/core/tv';

const BAR = 'z-50 h-auto bg-default/75 backdrop-blur-sm';

/** `scrollsAway`: the header goes up with the page, in place of following it. */
@Component({
  selector: 'app-webside-page-header',
  host: { 'data-host': '' },
  templateUrl: './header.html',
})
export class WebsidePageHeader {
  readonly scrollsAway = input(false, { transform: booleanAttribute });

  protected readonly cx = cx;
  protected readonly BAR = BAR;
}
