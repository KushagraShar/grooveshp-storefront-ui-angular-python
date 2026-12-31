import { Component, input } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { FeedbackForm } from '@app/components/feedback-form';
import { usePageAnchor } from '@app/composables/use-page-anchor';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './feedback.i18n';

@Component({
  selector: 'app-storefront-feedback',
  imports: [FeedbackForm, UiContainer, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './feedback.html',
})
export class StorefrontFeedback {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/Feedback', MESSAGES);

  // The feedback page's anchor (`usePageAnchor`): its heading and the form.
  // Asked before the head is written: drawn on another page it fails here, and leaves that page its title.
  protected readonly pageAnchor = usePageAnchor();

  constructor() {
    useSeoMeta({
      title: this.i18n.t('title'),
    });
    useHead({
      title: this.i18n.t('title'),
    });
  }
}
