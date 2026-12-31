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
import { useMountOnFirstOpen } from '@app/composables/use-mount-on-first-open';
import { useSearchShortcut } from '@app/composables/use-search-shortcut';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './input.i18n';
import { SearchModal } from './modal';

const KEY_SHORTCUTS = 'Control+K Meta+K /';

/**
 * The search field that opens the search palette.
 *
 * `compact` is the header's form: an icon button on a phone and a pill
 * from `lg` up (300px, giving way to 144px when the header row runs
 * short — the placeholder truncates), switched by CSS rather than by sniffing the user agent,
 * so the cached anonymous render is the same for every device and
 * neither control shifts when the page hydrates. Without it the field
 * fills its container — the search-bar section.
 *
 * The visible field's accessible name is its own text plus the key
 * hint; only the icon-only button needs an `aria-label` (WCAG 2.5.3
 * Label in Name — Lighthouse `label-content-name-mismatch`).
 *
 * The keyboard shortcuts belong to ONE field of the page
 * (`useSearchShortcut`): the header's (`compact`) when there is one, else
 * the first section field. Only that field shows the key hint and states
 * `aria-keyshortcuts`.
 */
@Component({
  selector: 'app-search-input',
  imports: [SearchModal, UiAttrs, UiButton, UiIcon, UiKbd],
  host: { 'data-host': '' },
  templateUrl: './input.html',
})
export class SearchInput {
  readonly compact = input(false, { transform: booleanAttribute });

  /** The field's own wording, in place of "Search the shop" (a hero's question). */
  readonly placeholder = input<string>();

  /**
   * `lg` is a hero's field: 50px tall on a phone and 52px from `sm` up, in
   * body-size type, with a «Search» button beside it from `sm` up that opens
   * the same palette. Not for the header (`compact`).
   */
  readonly size = input<'md' | 'lg', 'md' | 'lg' | undefined>('md', { transform: orDefault<'md' | 'lg'>('md') });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly KEY_SHORTCUTS = KEY_SHORTCUTS;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Search/Input', MESSAGES);
    const route = useRoute();
    const searchQuery = signal(
      Array.isArray(route.query.query) ? (route.query.query[0] ?? '') : (route.query.query ?? ''),
    );
    const isModalOpen = signal(false);
    // The palette (and the search library behind it) loads the first time it opens.
    const modalMounted = useMountOnFirstOpen(isModalOpen);
    function openSearchModal() {
      isModalOpen.set(true);
    }
    const { owner } = useSearchShortcut(this.compact(), openSearchModal);
    const label = computed(() => this.placeholder() || t('search.placeholder'));
    const large = computed(() => !this.compact() && this.size()! === 'lg');
    return { t, searchQuery, isModalOpen, modalMounted, openSearchModal, owner, label, large };
  });
}
