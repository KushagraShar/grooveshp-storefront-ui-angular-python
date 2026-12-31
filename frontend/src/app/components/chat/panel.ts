import { booleanAttribute, Component, computed, input, output, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiChatMessages } from '@ui/chat-messages/chat-messages';
import { UiChatPalette } from '@ui/chat-palette/chat-palette';
import { UiChatPromptSubmit } from '@ui/chat-prompt-submit/chat-prompt-submit';
import { UiChatPrompt } from '@ui/chat-prompt/chat-prompt';
import { UiChatShimmer } from '@ui/chat-shimmer/chat-shimmer';
import { UiChatTool } from '@ui/chat-tool/chat-tool';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiMarkdown } from '@ui/markdown/markdown';
import { ChromeAssistantProducts } from '@app/components/chrome/assistant-products';
import { useShopChat } from '@app/composables/use-shop-chat';
import type { ShopChatTool } from '@app/composables/use-shop-chat';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { chatSegments } from '@app/utils/chat';
import { MESSAGES } from './panel.i18n';

// Shopper-readable labels for the gateway's tool activity events;
// anything unmapped falls back to the generic entry.
const TOOL_META: Record<string, { icon: string; key: string }> = {
  search_products: { icon: 'i-lucide-search', key: 'searchProducts' },
  get_product: { icon: 'i-lucide-package', key: 'getProduct' },
  list_categories: { icon: 'i-lucide-layout-grid', key: 'listCategories' },
  get_trending_searches: { icon: 'i-lucide-flame', key: 'trending' },
  get_product_reviews: { icon: 'i-lucide-star', key: 'reviews' },
  get_shipping_options: { icon: 'i-lucide-truck', key: 'shipping' },
  find_pickup_points: { icon: 'i-lucide-map-pin', key: 'pickupPoints' },
  get_payment_methods: { icon: 'i-lucide-credit-card', key: 'payment' },
  create_cart: { icon: 'i-lucide-shopping-cart', key: 'cart' },
  get_cart: { icon: 'i-lucide-shopping-cart', key: 'cart' },
  add_to_cart: { icon: 'i-lucide-shopping-cart', key: 'cart' },
  update_cart_item: { icon: 'i-lucide-shopping-cart', key: 'cart' },
  remove_cart_item: { icon: 'i-lucide-shopping-cart', key: 'cart' },
  get_checkout_link: { icon: 'i-lucide-external-link', key: 'checkoutLink' },
  track_order: { icon: 'i-lucide-package-search', key: 'trackOrder' },
  subscribe_product_alert: { icon: 'i-lucide-bell', key: 'alert' },
  create_checkout: { icon: 'i-lucide-shopping-bag', key: 'checkout' },
  update_checkout: { icon: 'i-lucide-shopping-bag', key: 'checkout' },
  complete_checkout: { icon: 'i-lucide-shopping-bag', key: 'checkout' },
};

/** The header's own buttons: the accent's text on the accent, washed with it under the pointer. */
const ON_ACCENT_BUTTON = `
  text-(--ui-on-secondary)
  hover:bg-(--ui-on-secondary)/15
  active:bg-(--ui-on-secondary)/15
`;

@Component({
  selector: 'app-chat-panel',
  imports: [
    ChromeAssistantProducts,
    UiAlert,
    UiButton,
    UiChatMessages,
    UiChatPalette,
    UiChatPrompt,
    UiChatPromptSubmit,
    UiChatShimmer,
    UiChatTool,
    UiIcon,
    UiMarkdown,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './panel.html',
})
export class ChatPanel {
  readonly autofocusPrompt = input(false, { transform: booleanAttribute });

  readonly closed = output<void>();

  protected readonly ON_ACCENT_BUTTON = ON_ACCENT_BUTTON;

  protected readonly i18n = useStoreI18n('components/Chat/Panel', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly shopChat = useShopChat();
  protected readonly input = signal('');

  // The suggestion labels double as the prompts they send — what the
  // shopper reads is exactly what the assistant receives.
  protected readonly suggestions = computed(() => [
    { icon: 'i-lucide-flame', label: this.i18n.t('chat.suggestions.trending') },
    { icon: 'i-lucide-gift', label: this.i18n.t('chat.suggestions.gift') },
    { icon: 'i-lucide-truck', label: this.i18n.t('chat.suggestions.shipping') },
    { icon: 'i-lucide-package-search', label: this.i18n.t('chat.suggestions.track') },
  ]);

  // The last assistant bubble is empty while the model thinks — until the
  // first tool event or text delta arrives there is nothing to render, so
  // that phase is presented as `submitted` and `ui-chat-messages` shows its
  // indicator (the empty message is filtered out below).
  private readonly isThinking = computed(() => {
    if (this.shopChat.status() !== 'streaming') return false;
    const last = this.shopChat.messages()[this.shopChat.messages().length - 1];
    return last?.role === 'assistant' && last.text === '' && !(last.tools && last.tools.length > 0);
  });

  // `ui-chat-messages` consumes the Vercel-AI UIMessage shape ({id, role,
  // parts}); our transport-agnostic ShopChatMessage maps onto text parts.
  // What a UIMessage cannot carry (tool activity, the text and product lists
  // in the order they happened) is looked up by id in the `content` slot — a
  // message with only tool chips or cards (text still streaming) is worth
  // showing.
  private readonly shownMessages = computed(() =>
    this.shopChat
      .messages()
      .filter((m) => m.text !== '' || (m.tools && m.tools.length > 0) || (m.products && m.products.length > 0))
      .map((m) => ({
        ...m,
        segments: chatSegments(m.text, m.products),
      })),
  );

  protected readonly uiMessages = computed(() =>
    this.shownMessages().map((m) => ({
      id: m.id,
      role: m.role,
      parts: [{ type: 'text' as const, text: m.text }],
    })),
  );

  protected readonly shownMessage = (id: string) => this.shownMessages().find((m) => m.id === id);

  protected readonly streamingMessageId = computed(() => {
    if (this.shopChat.status() !== 'streaming') return '';
    const last = this.shopChat.messages()[this.shopChat.messages().length - 1];
    return last?.role === 'assistant' ? last.id : '';
  });

  // After a failure the shopper can send the same message again, unless the
  // conversation itself is over; a new conversation is always on offer.
  protected readonly errorActions = computed(() => [
    ...(this.shopChat.canRetry()
      ? [
          {
            label: this.i18n.t('chat.retry'),
            color: 'neutral' as const,
            variant: 'solid' as const,
            size: 'xs' as const,
            onClick: () => this.shopChat.retry(),
          },
        ]
      : []),
    {
      label: this.i18n.t('chat.new'),
      color: 'neutral' as const,
      variant: 'outline' as const,
      size: 'xs' as const,
      onClick: () => this.shopChat.reset(),
    },
  ]);

  protected readonly uiStatus = computed(() => {
    if (this.shopChat.status() === 'streaming') {
      return this.isThinking() ? 'submitted' : 'streaming';
    }
    return this.shopChat.status();
  });

  protected toolMeta(name: string) {
    return TOOL_META[name] ?? { icon: 'i-lucide-cog', key: 'generic' };
  }

  // A failed step says so; the model explains why in its reply.
  protected toolIcon(tool: ShopChatTool) {
    return tool.status === 'error' ? 'i-lucide-circle-alert' : this.toolMeta(tool.name).icon;
  }

  protected onSubmit() {
    const text = this.input().trim();
    if (!text || this.shopChat.status() === 'streaming') return;
    this.input.set('');
    this.shopChat.send(text);
  }
}
