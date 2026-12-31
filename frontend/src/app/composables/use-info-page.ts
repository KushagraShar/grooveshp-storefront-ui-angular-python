import { computed } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { useI18n, useLocalePath } from '@core/i18n';
import { useRequestHeaders } from '@core/request';
import { useSiteConfig } from '@core/runtime-config';
import type { ContentPageResponse } from '@shared/types/content-page';
import { htmlToPlainText } from '@shared/utils/html';
import { translatedLocales } from '@shared/utils/translations';
import { SUPPORTED_LOCALES } from '@app/i18n/locales';
import type { SupportedLocale } from '@app/i18n/locales';
import { useTenantStore } from '@app/stores/tenant';
import { missingPageError } from '@app/utils/page-error';
import { composeMetaDescription } from '@app/utils/seo-head';
import { extractTranslated, resolveTranslated } from '@app/utils/translate';
import { useApi } from './use-api';
import { useDocumentLocales } from './use-document-locales';
import { useHtmlContent } from './use-html-content';
import { useSetupScope } from './use-setup-scope';

/**
 * Everything a CMS page (`/info/[slug]`) needs that is not its drawing:
 * the page itself, the 404/503 a missing or failing one becomes, the
 * document in the language it exists in, and the head (title, description,
 * canonical, Open Graph).
 *
 * Shared by every drawing of the page (`components/storefront/info.ts` and the
 * tenants' own), which hands it the page's `slug`. Call it from a body's
 * `asyncSetup`, before the first `await`.
 */
export async function useInfoPage(pageSlug: () => string) {
  const { t, locale } = useI18n();
  const siteConfig = useSiteConfig();
  const localePath = useLocalePath();
  // Every store and composable is read before the first await (see
  // useBlogPostPage).
  const { transformImages } = useHtmlContent();
  const tenantStore = useTenantStore();
  const { declare } = useDocumentLocales();
  const inPageScope = useSetupScope();

  const slug = computed(pageSlug);

  // ``page: null`` is how the route reports "no published page at this
  // slug" — an absent resource, cached and quiet, rather than a thrown
  // 404 that cost a round-trip and a stack trace per render. Here it
  // still becomes a real 404 for the visitor; only a 5xx means an outage.
  const { data: contentPageResponse, error: contentPageError } = await useApi<ContentPageResponse>(
    `/api/content-pages/${slug()}`,
    {
      key: `contentPage${slug()}`,
      method: 'GET',
      headers: useRequestHeaders(),
    },
  );

  const contentPage = computed(() => contentPageResponse()?.page ?? null);

  if (contentPageError() || !contentPage()) {
    // Normalize upstream 5xx to 503 (see pages/products/id/slug.ts):
    // temporary for crawlers + retryable by error.ts's one-shot reload.
    throw missingPageError(t, contentPageError());
  }

  // The document in the visitor's language, or the language it EXISTS
  // in — the store's default first, then whatever else it serves. A row
  // with no body in this locale used to render an empty article at 200
  // (a soft-404 the legal routes were specifically fixed to stop); now it
  // renders the document it has, marked as such, and only a row with no
  // usable body in ANY language is a 404.
  const resolvedBody = computed(() =>
    resolveTranslated(contentPage(), 'body', locale(), [
      tenantStore.defaultLocale(),
      ...tenantStore.availableLocales(),
    ]),
  );
  if (!resolvedBody()) {
    throw missingPageError(t);
  }
  const documentLocale = computed(() => resolvedBody()?.locale ?? locale());
  const isFallback = computed(() => documentLocale() !== locale());
  const fallbackLanguageName = computed(() => {
    if (!isFallback()) return '';
    try {
      return new Intl.DisplayNames([locale()], { type: 'language' }).of(documentLocale()) ?? documentLocale();
    } catch {
      return documentLocale();
    }
  });
  declare(translatedLocales(contentPage()!.translations, 'body'));

  const pageTitle = computed(
    () =>
      extractTranslated(contentPage(), 'title', documentLocale()) ??
      extractTranslated(contentPage(), 'title', locale()) ??
      '',
  );

  const pageBody = computed(() => transformImages(resolvedBody()?.value ?? ''));

  // SEO in the language of the document actually shown, like its title.
  const pageSeoTitle = computed(() => extractTranslated(contentPage(), 'seoTitle', documentLocale()) || pageTitle());
  // `undefined`, never '': an empty value still emits
  // `<meta name="description" content>`, which is strictly worse than no
  // tag at all (see use-blog-category-page.ts).
  //
  // The BODY is the fallback, the way a blog post uses its own: without it a
  // CMS page with no operator's meta description would get no tag at all, and
  // lose the snippet on result listings.
  const pageSeoDescription = computed(
    () =>
      extractTranslated(contentPage(), 'seoDescription', documentLocale()) ||
      composeMetaDescription([htmlToPlainText(pageBody())]),
  );

  // Canonical is built from the entity's own slug, not route.path, matching
  // blog/post and products/category — keeps a single indexable URL per page.
  // In the locale the document EXISTS in: a fallback render is a
  // non-canonical copy and must say so, or it is indexed twice. Only a
  // locale the storefront can route is a URL; a document that exists
  // solely in one it cannot keeps the current path.
  const canonicalLocale = computed(() =>
    (SUPPORTED_LOCALES as readonly string[]).includes(documentLocale())
      ? (documentLocale() as SupportedLocale)
      : undefined,
  );
  const canonicalUrl = computed(
    () =>
      `${siteConfig.url}${localePath(
        { name: 'info-slug', params: { slug: contentPage()?.slug ?? '' } },
        canonicalLocale(),
      )}`,
  );

  inPageScope(() => {
    useSeoMeta({
      title: () => pageSeoTitle(),
      description: () => pageSeoDescription(),
      ogTitle: () => pageSeoTitle(),
      ogDescription: () => pageSeoDescription(),
      ogUrl: () => canonicalUrl(),
      ogType: 'website',
    });

    useHead({
      link: [{ rel: 'canonical', href: () => canonicalUrl() }],
    });
  });

  return { contentPage, pageTitle, pageBody, documentLocale, isFallback, fallbackLanguageName };
}
