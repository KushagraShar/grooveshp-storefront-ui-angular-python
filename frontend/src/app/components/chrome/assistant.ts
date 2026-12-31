import { Component, input } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiDrawer } from '@ui/drawer/drawer';
import { UiModal } from '@ui/modal/modal';
import { useDevice } from '@app/composables/use-device';
import { useMountOnFirstOpen } from '@app/composables/use-mount-on-first-open';
import { useShopChat } from '@app/composables/use-shop-chat';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ChromeAssistantPanel } from './assistant-panel';
import { MESSAGES } from './assistant.i18n';

/**
 * The shopping assistant's frame: an ink launcher, and on opening a
 * 420 x 640 panel over a scrim on a wide screen or a bottom drawer on
 * a phone. The conversation itself is `ChromeAssistantPanel`; its
 * state, and whether it is open, is `useShopChat`.
 */
@Component({
  selector: 'app-chrome-assistant',
  imports: [ChromeAssistantPanel, UiAttrs, UiButton, UiDrawer, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './assistant.html',
})
export class ChromeAssistant {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Chrome/Assistant', MESSAGES);
  protected readonly device = useDevice();
  protected readonly shopChat = useShopChat();

  // The drawer's and the modal's runtime load the first time it opens.
  protected readonly overlayMounted = useMountOnFirstOpen(this.shopChat.open);

  // Django's effective state for the store (agent commerce on AND the
  // widget switched on). It rides the tenant payload, so it is known on
  // the server too; the assistant itself is drawn in the browser alone.
  protected readonly chatEnabled = useStoreFeature('chatWidget');
}
