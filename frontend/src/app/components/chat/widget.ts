import { Component, input } from '@angular/core';
import { UiTransition } from '@core/transition';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiDrawer } from '@ui/drawer/drawer';
import { useDevice } from '@app/composables/use-device';
import { useMountOnFirstOpen } from '@app/composables/use-mount-on-first-open';
import { useShopChat } from '@app/composables/use-shop-chat';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ChatPanel } from './panel';
import { MESSAGES } from './widget.i18n';

@Component({
  selector: 'app-chat-widget',
  imports: [ChatPanel, UiAttrs, UiButton, UiDrawer, UiSlot, UiTransition],
  host: { 'data-host': '' },
  templateUrl: './widget.html',
})
export class ChatWidget {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Chat/Widget', MESSAGES);
  protected readonly device = useDevice();

  // Whether the assistant is on screen: shared with the conversation, so it
  // survives a route change and anything that opens the assistant opens this
  // one too.
  protected readonly shopChat = useShopChat();

  // The drawer's runtime loads the first time the assistant opens.
  protected readonly drawerMounted = useMountOnFirstOpen(this.shopChat.open);

  // Django's effective state for the store (agent commerce on AND the
  // widget switched on). It rides the tenant payload, so it is known on
  // the server too; the widget itself is drawn in the browser alone.
  protected readonly chatEnabled = useStoreFeature('chatWidget');
}
