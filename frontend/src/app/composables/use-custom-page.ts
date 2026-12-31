import { computed } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { useI18n } from '@core/i18n';
import { useRoute } from '@core/routing/router';
import { sectionsProvideHeading, sectionsTitle } from '@shared/page-sections';
import { useTenantStore } from '@app/stores/tenant';
import { missingPageError } from '@app/utils/page-error';
import { useBuilderPage } from './use-builder-page';
import type { TrailDrawing } from './use-page-trail';
import { useSetupScope } from './use-setup-scope';

/**
 * A page the store made (`/[slug]`), for the body of every design: its
 * sections, the h1 it takes where no section draws one, and its trail. It is
 * the page of the route, or `slug` on a share link, which draws the page it names.
 *
 * Its trail is home and then the page, as `drawTrail` draws it in the design,
 * in the section the store put its `page_trail` in: with none the page has no
 * trail (`pageHasTrail`), so a landing page opens with its first section.
 */
export async function useCustomPage(slugOf: string | undefined, drawTrail: (label: string) => TrailDrawing) {
  const { t } = useI18n();
  const route = useRoute();
  const tenantStore = useTenantStore();
  const inPageScope = useSetupScope();

  const slug = slugOf ?? ('slug' in route.params ? route.params.slug : '');
  if (!slug) throw missingPageError(t);

  // The `await` is what makes the checks below meaningful: without it data and
  // error are still empty here on every server render, and the 404 branch would
  // fire unconditionally.
  const { page, sections, trail, seoTitle, error } = await useBuilderPage(slug);

  // Distinguish "page really absent" (404) from "backend unavailable"
  // (5xx / timeout), the same normalization as pages/products/id/slug.ts and
  // pages/blog/post/id/slug.ts.
  if (error() || !page()) throw missingPageError(t, error());

  // What a reader sees at the top of the page, and a title that is LOCALISED. The
  // page's own `seoTitle`, when the operator set one, beats it (`useBuilderPage`
  // emits it at high priority); a page with neither keeps the store's default title.
  const title = computed(() => sectionsTitle(sections()));
  inPageScope(() => {
    useSeoMeta({ title: () => title() });
    useHead({ title: () => title() });
  });

  trail.crumbs.set(() => drawTrail(title() || seoTitle() || tenantStore.storeName()));

  return {
    sections,
    /** The page's h1 where no section draws one: the title the store gave the page, or its first heading, or, for a page without a word, the store's name. */
    heading: computed(() =>
      sectionsProvideHeading(sections()) ? undefined : seoTitle() || title() || tenantStore.storeName(),
    ),
  };
}
