import { computed } from '@angular/core';
import { useI18n } from '@core/i18n';
import { useRequestHeaders } from '@core/request';
import type { ContentPageResponse } from '@shared/types/content-page';
import { htmlToPlainText } from '@shared/utils/html';
import { LEGAL_ROUTE_SLUGS } from '@shared/utils/legal-pages';
import type { LegalRouteName } from '@shared/utils/legal-pages';
import { buildLegalToc } from '@shared/utils/legal-toc';
import { translatedLocales } from '@shared/utils/translations';
import { useTenantStore } from '@app/stores/tenant';
import { composeMetaDescription } from '@app/utils/seo-head';
import { extractTranslated, resolveTranslated } from '@app/utils/translate';
import { useApi } from './use-api';
import { useDocumentLocales } from './use-document-locales';
import { useHtmlContent } from './use-html-content';

/**
 * The tenant's own legal document, and its table of contents.
 *
 * These pages used to ship the platform's Greek legal text as markup and
 * fall back to it whenever the tenant had published nothing at the
 * matching slug. That made the platform the author of a document that
 * binds the MERCHANT — the shipped terms fixed a governing law and a
 * dispute forum on their behalf — and it meant two render paths of which
 * only one was ever exercised. The unexercised one shipped a duplicate
 * `h1` and a table of contents anchored to ids that existed solely in
 * the boilerplate.
 *
 * So there is one path now. Every tenant is seeded the real documents,
 * published, at provisioning (`page_config.legal_documents` on the API),
 * and these routes render that row. An absent page is therefore a
 * genuine 404 rather than a cue to render something else, which is what
 * the caller does with it.
 *
 * A page that exists but not in the visitor's language is NOT absent.
 * It is rendered in the language it exists in — the tenant's default
 * first, since that is what its content is authored in — marked as such
 * (`documentLocale` for the article's `lang`, `fallbackNotice` for the
 * reader), with the canonical pointed at that locale's URL and the
 * missing locale's hreflang withheld (see `useDocumentLocales`). A 404
 * here told an English-speaking customer the store's terms did not
 * exist, which was false and left them no route to the terms at all.
 */
export async function useLegalPage(routeName: LegalRouteName) {
  const slug = LEGAL_ROUTE_SLUGS[routeName];
  const { locale } = useI18n();
  const tenantStore = useTenantStore();
  const { transformImages, sanitizeArticle } = useHtmlContent();
  const { declare } = useDocumentLocales();

  // AWAITED, and that is load-bearing: the caller reads `hasDocument`
  // synchronously in setup to decide between rendering and a 404. An
  // un-awaited read has not resolved by then, so every legal page would 404 on
  // its own data before the request comes back. Same shape as `await
  // useBuilderPage('about')` in the brand page.
  const { data, error } = await useApi<ContentPageResponse>(`/api/content-pages/${slug}`, {
    key: `legal-page-${slug}`,
    method: 'GET',
    headers: useRequestHeaders(),
    // The server route answers a missing page with `{ page: null }`
    // rather than throwing, so absence is cached like any other
    // response and only a real outage surfaces as `error`.
    default: () => ({ page: null }),
  });

  const page = computed(() => data()?.page ?? null);

  /**
   * The order a missing translation falls back in: the store's default
   * locale (the language its content is authored in), then whatever
   * else it serves. Never a hardcoded language.
   */
  const fallbackLocales = computed(() => [tenantStore.defaultLocale(), ...tenantStore.availableLocales()]);

  /**
   * Body and contents are derived together: `buildLegalToc` guarantees
   * an anchor target for every heading it lists, which it can only do by
   * returning the html it may have added ids to. The BODY decides the
   * locale — a title alone is not a document — and the title follows it
   * so the two never disagree.
   */
  const resolved = computed(() => resolveTranslated(page(), 'body', locale(), fallbackLocales()));
  const documentLocale = computed(() => resolved()?.locale ?? locale());
  const isFallback = computed(() => !!resolved() && resolved()!.locale !== locale());

  const title = computed(
    () => extractTranslated(page(), 'title', documentLocale()) ?? extractTranslated(page(), 'title', locale()) ?? '',
  );

  /**
   * What the store wrote for the search engines, in the language of the
   * document shown. A document shown in another language than the reader's
   * speaks for itself: the page's own line is in the reader's.
   */
  const seoDescription = computed(
    () =>
      extractTranslated(page(), 'seoDescription', documentLocale()) ||
      (isFallback() ? composeMetaDescription([htmlToPlainText(resolved()?.value ?? '')]) : undefined),
  );

  // The store's rich text, sanitised as every article is (its images open
  // large), before the contents give its headings their anchors.
  const document = computed(() =>
    buildLegalToc(sanitizeArticle(transformImages(resolved()?.value ?? ''), page()?.embeddedVideos ?? [])),
  );
  const body = computed(() => document().html);
  const tocLinks = computed(() => document().links);

  /** The merchant's own timestamp — it is their document. */
  const updatedAt = computed(() => page()?.updatedAt ?? null);

  /**
   * True when there is a document to show in SOME language. A row that
   * exists with an empty body everywhere is as unusable as no row at
   * all, and must 404 rather than render a heading with nothing under
   * it.
   */
  const hasDocument = computed(() => !!resolved());

  /**
   * The language name for the notice, in the READER's language: an
   * English visitor is told "available in Greek only", not "Ελληνικά".
   * `Intl.DisplayNames` rather than a hand-kept list, so a new locale
   * needs no translation of its own name.
   */
  const fallbackLanguageName = computed(() => {
    if (!isFallback()) return '';
    try {
      return new Intl.DisplayNames([locale()], { type: 'language' }).of(documentLocale()) ?? documentLocale();
    } catch {
      return documentLocale();
    }
  });

  // Tell the head pipeline which locales this document exists in, so
  // the canonical and the hreflang set say what is true for THIS route.
  if (page()) {
    declare(translatedLocales(page()!.translations, 'body'));
  }

  return {
    page,
    title,
    seoDescription,
    body,
    tocLinks,
    updatedAt,
    hasDocument,
    error,
    documentLocale,
    isFallback,
    fallbackLanguageName,
  };
}
