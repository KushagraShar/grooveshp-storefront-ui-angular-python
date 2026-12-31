import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { PageTrail } from '@app/components/page/trail';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { WebsideBlogContent } from '@app/components/variants/webside/blog/blog-content';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useInfoPage } from '@app/composables/use-info-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './info.i18n';

@Component({
  selector: 'app-webside-storefront-info',
  imports: [
    PageTrail,
    StorefrontAnchoredPage,
    UiAlert,
    UiBreadcrumb,
    UiContainer,
    UiSlot,
    WebsideBlogContent,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './info.html',
})
export class WebsideStorefrontInfo {
  /** The page's slug: its route's, or a preview's. */
  readonly slug = input.required<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Info', MESSAGES);
    const localePath = useLocalePath();
    const [{ contentPage, pageTitle, pageBody, documentLocale, isFallback, fallbackLanguageName }, { page, sections }] =
      await Promise.all([useInfoPage(() => this.slug()), useBuilderSections('content-page')]);
    const items = computed(() => [
      {
        to: localePath('index'),
        label: t('breadcrumb.items.index.label'),
        icon: t('breadcrumb.items.index.icon'),
      },
      {
        to: localePath({
          name: 'info-slug',
          params: { slug: contentPage()?.slug ?? '' },
        }),
        label: pageTitle(),
        current: true,
      },
    ]);
    return {
      t,
      contentPage,
      pageTitle,
      pageBody,
      documentLocale,
      isFallback,
      fallbackLanguageName,
      page,
      sections,
      items,
    };
  });
}
