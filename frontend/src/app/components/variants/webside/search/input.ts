import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { setup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiKbd } from '@ui/kbd/kbd';
import { useDevice } from '@app/composables/use-device';
import { useMountOnFirstOpen } from '@app/composables/use-mount-on-first-open';
import { useSearchShortcut } from '@app/composables/use-search-shortcut';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './input.i18n';
import { WebsideSearchModal } from './modal';

const KEY_SHORTCUTS = 'Control+K Meta+K /';

/**
 * Webside's search field and the palette it opens (`WebsideSearchModal`):
 * the header's, and through the `search_field` part every shared section's
 * (the hero's, the search band's), so the page has one search whichever
 * field a shopper uses.
 *
 * `compact` is the header's form: an icon on a phone and a tablet, the field
 * with its key hint from there up. Without it the field fills its container,
 * a section's: `lg` is a hero's (50px tall on a phone and 52px from `sm` up,
 * body-size type, a «Search» button beside it from `sm` up that opens the
 * same palette). The keyboard shortcuts belong to ONE field of the page
 * (`useSearchShortcut`): the header's when it is there, else the first
 * section field, and only that field shows the key hint.
 */
@Component({
  selector: 'app-webside-search-input',
  imports: [UiAttrs, UiButton, UiIcon, UiKbd, WebsideSearchModal],
  host: { 'data-host': '' },
  templateUrl: './input.html',
})
export class WebsideSearchInput {
  readonly compact = input(false, { transform: booleanAttribute });

  /** The field's own wording, a section's setting, in place of the design's. */
  readonly placeholder = input<string>();

  readonly size = input<'md' | 'lg', 'md' | 'lg' | undefined>('md', { transform: orDefault<'md' | 'lg'>('md') });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly KEY_SHORTCUTS = KEY_SHORTCUTS;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/Search/Input', MESSAGES);
    const route = useRoute();
    const { isMobileOrTablet } = useDevice();
    // The field names what the palette searches: posts too only while the store
    // runs its blog (the palette's Blog tab follows the same switch).
    const blogEnabled = useStoreFeature('blog');
    const searchQuery = signal(
      Array.isArray(route.query.query) ? (route.query.query[0] ?? '') : (route.query.query ?? ''),
    );
    const placeholder = computed(
      () => this.placeholder() || t(blogEnabled() ? 'search.placeholder' : 'search.placeholder_products'),
    );
    const isModalOpen = signal(false);
    // The palette (and the search library behind it) loads the first time it opens.
    const modalMounted = useMountOnFirstOpen(isModalOpen);
    function openSearchModal() {
      isModalOpen.set(true);
    }
    const { owner } = useSearchShortcut(this.compact(), openSearchModal);
    return { t, isMobileOrTablet, searchQuery, placeholder, isModalOpen, modalMounted, openSearchModal, owner };
  });
}
