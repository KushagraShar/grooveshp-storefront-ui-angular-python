import { Component, computed, input } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiAvatar } from '@ui/avatar/avatar';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiSeparator } from '@ui/separator/separator';
import { UiTable } from '@ui/table/table';
import type { TableColumn } from '@ui/table/table';
import type { OrderDetail, OrderItemDetail } from '@shared/openapi/types.gen';
import { CheckoutPayWayNote } from '@app/components/checkout/pay-way-note';
import { CheckoutStillChecking } from '@app/components/checkout/still-checking';
import { CheckoutSuccessAccount } from '@app/components/checkout/success-account';
import { CheckoutSuccessPushOffer } from '@app/components/checkout/success-push-offer';
import { CheckoutSuccessSignIn } from '@app/components/checkout/success-sign-in';
import { OrderParcel } from '@app/components/order/parcel';
import { OrderPayNow } from '@app/components/order/pay-now';
import { WebsideAccountSignupForm } from '@app/components/variants/webside/account/signup/form';
import { WebsideBlogPostsCarousel } from '@app/components/variants/webside/blog/posts/carousel';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { useCheckoutSuccess } from '@app/composables/use-checkout-success';
import { useMediaStreamImage } from '@app/composables/use-media-stream-image';
import { useOrderParcel } from '@app/composables/use-order-parcel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './checkout-success.i18n';

@Component({
  selector: 'app-webside-storefront-checkout-success',
  imports: [
    CheckoutPayWayNote,
    CheckoutStillChecking,
    CheckoutSuccessAccount,
    CheckoutSuccessPushOffer,
    CheckoutSuccessSignIn,
    OrderParcel,
    OrderPayNow,
    UiAlert,
    UiAvatar,
    UiBadge,
    UiButton,
    UiCard,
    UiSeparator,
    UiSlot,
    UiTable,
    WebsideAccountSignupForm,
    WebsideBlogPostsCarousel,
    WebsidePageTitle,
    WebsidePageWrapper,
  ],
  host: { 'data-host': '' },
  templateUrl: './checkout-success.html',
})
export class WebsideStorefrontCheckoutSuccess {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/CheckoutSuccess', MESSAGES);
    const { $i18n } = useApp();
    const localePath = useLocalePath();
    const img = useMediaStreamImage();
    const getImage = (mainImagePath: string) => {
      return img(
        mainImagePath,
        { width: 96, height: 96, fit: 'cover' },
        {
          provider: 'mediaStream',
        },
      );
    };
    const {
      order,
      orderNumber,
      orderItems,
      paymentStatus,
      isPaid,
      isCollectedOnDelivery,
      paymentMethodLabel,
      amountDue,
      shippingPrice,
      fromCheckout,
      sessionVerified,
      verifyingSession,
      offersPayment,
      reloadOrder,
      recommendedPostsList,
      signInRequired,
      stillChecking,
      offersAccount,
      confirmationNote,
    } = await useCheckoutSuccess({ guideCount: 8 });
    const customerName = computed(() => {
      const firstName = order()?.firstName;
      const lastName = order()?.lastName;
      return `${firstName} ${lastName}`;
    });
    const customerEmail = computed(() => order()?.email);
    const totalPriceItems = computed(() => order()?.totalPriceItems || 0);
    const totalPriceExtra = computed(() => order()?.totalPriceExtra || 0);
    const discountAmount = computed(() => order()?.discountAmount || 0);
    const loyaltyDiscountAmount = computed(() => order()?.loyaltyDiscount || 0);
    const giftCardAmount = computed(() => order()?.giftCardAmount || 0);
    const { parcel } = scope(() => useOrderParcel(order));
    const getPaymentStatusColor = (status: OrderDetail['paymentStatus']) => {
      const colors: Record<string, 'success' | 'warning' | 'error' | 'neutral' | 'info'> = {
        pending: 'warning',
        processing: 'warning',
        completed: 'success',
        failed: 'error',
        refunded: 'info',
        partially_refunded: 'info',
        canceled: 'error',
      };
      if (!status) return 'neutral';
      return colors[status.toLowerCase()] || 'neutral';
    };
    const getPaymentStatusLabel = (status: OrderDetail['paymentStatus']) => {
      const labels: Record<string, string> = {
        pending: t('payment.status_label.pending'),
        processing: t('payment.status_label.processing'),
        completed: t('payment.status_label.completed'),
        failed: t('payment.status_label.failed'),
        refunded: t('payment.status_label.refunded'),
        partially_refunded: t('payment.status_label.partially_refunded'),
        canceled: t('payment.status_label.canceled'),
      };
      if (!status) return t('payment.pending');
      return labels[status.toLowerCase()] || status;
    };
    // Drawn by the cells of the template.
    const orderItemColumns: TableColumn<OrderItemDetail>[] = [
      { accessorKey: 'product.mainImagePath', header: t('image') },
      { accessorKey: 'product.name', header: t('product') },
      { accessorKey: 'quantity', header: t('quantity') },
      { accessorKey: 'price', header: t('price.unit') },
      { accessorKey: 'totalPrice', header: t('price.total') },
    ];
    return {
      t,
      $i18n,
      localePath,
      getImage,
      order,
      orderNumber,
      orderItems,
      paymentStatus,
      isPaid,
      isCollectedOnDelivery,
      paymentMethodLabel,
      amountDue,
      shippingPrice,
      fromCheckout,
      sessionVerified,
      verifyingSession,
      offersPayment,
      reloadOrder,
      recommendedPostsList,
      signInRequired,
      stillChecking,
      offersAccount,
      confirmationNote,
      customerName,
      customerEmail,
      totalPriceItems,
      totalPriceExtra,
      discountAmount,
      loyaltyDiscountAmount,
      giftCardAmount,
      parcel,
      getPaymentStatusColor,
      getPaymentStatusLabel,
      orderItemColumns,
    };
  });
}
