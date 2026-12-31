import type { Signal } from '@angular/core';
import { useState } from '@core/app-context';
import { useI18n, useLocalePath } from '@core/i18n';
import { useToast } from '@ui/toast/use-toast';
import type { CardProduct } from '@app/types/product';
import { CART_ADD_TOAST_ID, showOrUpdateToast } from '@app/utils/toast';
import { useCartDrawer } from './use-cart-drawer';
import { useMediaStreamImage } from './use-media-stream-image';

/**
 * How every design announces a line just added to the cart: the cart drawer
 * opens with it, a slideover on a desktop and a bottom sheet on a phone
 * (`useCartDrawer`). Where no drawer can open (`ready` is false: a layout
 * without one, such as checkout, reached while the add was in flight) a
 * toast says so instead, with the product's photograph and "View", which
 * leads to the cart page. Each design's add-to-cart button calls `announce`
 * as `useAddToCart`'s `onAdded`, so the two never disagree on what an add
 * does.
 *
 * One toast, updated in place: a new toast per tap stacked up to five over
 * half a phone screen. Updating it restarts its timer, so it closes a few
 * seconds after the LAST add, and counts the adds while it is open.
 *
 * The toast words (`toast.added_title`, `toast.added_many`, `toast.view`)
 * are the drawing's, passed as its `t`, like `useAddToCart`'s.
 */
export function useCartAddedAnnouncement(options: {
  t: ReturnType<typeof useI18n>['t'];
  product: Signal<CardProduct>;
  /** The product's name: the drawer's "Added: …" and the toast's line. */
  name: Signal<string | undefined>;
}) {
  const { t, product, name } = options;
  const toast = useToast();
  const drawer = useCartDrawer();
  const img = useMediaStreamImage();
  const localePath = useLocalePath();

  // Adds since the toast last opened, across every add-to-cart button.
  const addedWhileOpen = useState('cart-added-toast-count', () => 0);

  function announce(opener: EventTarget | null) {
    const added = name() ?? '';
    if (drawer.ready()) {
      // The drawer is the confirmation: the "Adding…" toast has done its part.
      toast.remove(CART_ADD_TOAST_ID);
      drawer.show(opener, added);
      return;
    }
    addedWhileOpen.update((current) => current + 1);
    const { mainImagePath: imagePath } = product();
    showOrUpdateToast(toast, CART_ADD_TOAST_ID, {
      title: addedWhileOpen() > 1 ? t('toast.added_many', { count: addedWhileOpen() }) : t('toast.added_title'),
      description: added,
      icon: imagePath ? undefined : 'i-lucide-circle-check',
      avatar: imagePath
        ? { src: img(imagePath, { width: 96, height: 96, fit: 'cover' }, { provider: 'mediaStream' }), alt: added }
        : undefined,
      color: 'success' as const,
      actions: [
        {
          label: t('toast.view'),
          color: 'neutral' as const,
          variant: 'solid' as const,
          to: localePath('cart'),
        },
      ],
      'onUpdate:open': (open: boolean) => {
        if (!open) addedWhileOpen.set(0);
      },
    });
  }

  return { announce };
}
