import { computed } from '@angular/core';
import { refAutoReset, useMounted } from '@core/browser';
import { useI18n } from '@core/i18n';
import { log } from '@core/log';
import { useToast } from '@ui/toast/use-toast';

/**
 * Copies a text to the shopper's clipboard, the one way every copy button of
 * the app does it.
 *
 * `copy` answers whether the browser did it, so a caller says "copied" only
 * then. A browser may refuse (a page in
 * another app's window, a permission turned off): the shopper is then told so
 * here, once for every caller: pointed at the page, or given the text itself
 * (`reveal`: a code, a link, a password the page masks).
 *
 * `copied` is true for a moment after a copy, for a button that shows a tick.
 * `isSupported` is false until mount: the server has no browser to ask, and
 * the first render has to match its HTML.
 */
export function useCopy({ copiedFor = 1500 }: { copiedFor?: number } = {}) {
  const { t } = useI18n();
  const toast = useToast();
  const mounted = useMounted();
  const isSupported = computed(() => mounted() && 'clipboard' in navigator);
  const copied = refAutoReset(false, copiedFor);

  async function copy(text: string, { reveal = false }: { reveal?: boolean } = {}): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      log.warn({ action: 'clipboard:refused', error });
      copied.set(false);
      toast.add({
        title: t('clipboard.refused'),
        description: reveal ? text : t('clipboard.by_hand'),
        color: 'warning',
        icon: 'i-lucide-circle-alert',
      });
      return false;
    }
    copied.set(true);
    return true;
  }

  return { copy, copied, isSupported };
}
