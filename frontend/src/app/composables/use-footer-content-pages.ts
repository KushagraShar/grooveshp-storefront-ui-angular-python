import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import type { FooterLink } from '@shared/utils/footer-links';
import { LEGAL_ROUTE_SLUGS } from '@shared/utils/legal-pages';
import type { LegalRouteName } from '@shared/utils/legal-pages';
import { hasVisibleWord } from '@shared/utils/translations';
import { extractTranslated } from '@app/utils/translate';
import { useApi } from './use-api';

/**
 * The store's published content pages (FAQ, shipping information, the
 * legal documents, …) as footer links.
 *
 * Every entry is a row that exists and is published for THIS tenant,
 * so a link built from it can never 404. A slug with a dedicated route
 * is linked at THAT route, not at `/info/<slug>`: both render the same
 * document and `/info/<slug>` permanently redirects to the canonical
 * one, so linking the redirect would make every footer click a 301.
 *
 * The one reader of the `footer-content-pages` key — both footers
 * (`useFooterLinks` for the webside design, `useFooterNavigation` for the
 * default) and the checkout's legal strip go through here, which keeps
 * their request options identical. `published` is the set of slugs the
 * store has, for a link to a page not every store is seeded (the return
 * policy).
 */
export function useFooterContentPages() {
  const { $i18n } = useApp();
  const localePath = useLocalePath();

  const { data } = useApi('/api/content-pages', {
    key: 'footer-content-pages',
    query: { pageSize: 50, ordering: 'slug' },
  });

  // A page whose title shows no word is linked by no footer (`hasVisibleWord`).
  const links = computed<FooterLink[]>(() =>
    (data()?.results ?? [])
      .map((page) => {
        const canonical = (Object.keys(LEGAL_ROUTE_SLUGS) as LegalRouteName[]).find(
          (name) => LEGAL_ROUTE_SLUGS[name] === page.slug,
        );
        return {
          label: extractTranslated(page, 'title', $i18n.locale()) ?? page.slug,
          to: canonical ? localePath(canonical) : localePath({ name: 'info-slug', params: { slug: page.slug } }),
        };
      })
      .filter(({ label }) => hasVisibleWord(label)),
  );

  const published = computed(() => new Set((data()?.results ?? []).map((page) => page.slug)));

  return { links, published };
}
