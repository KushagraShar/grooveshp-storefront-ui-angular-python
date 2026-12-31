import { Component, input } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WebsideFeedbackForm } from '@app/components/variants/webside/feedback-form';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { usePageAnchor } from '@app/composables/use-page-anchor';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './feedback.i18n';

@Component({
  selector: 'app-webside-storefront-feedback',
  imports: [UiAttrs, WebsideFeedbackForm, WebsidePageTitle],
  host: { 'data-host': '' },
  templateUrl: './feedback.html',
})
export class WebsideStorefrontFeedback {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Feedback', MESSAGES);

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
