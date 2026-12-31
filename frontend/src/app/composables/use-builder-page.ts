import { computed } from '@angular/core';
import { useHead, useSeoMeta } from '@core/head';
import { sectionsText } from '@shared/page-sections';
import type { BuilderPage } from '@shared/types/builder';
import { htmlToPlainText } from '@shared/utils/html';
import { composeMetaDescription } from '@app/utils/seo-head';
import { useBuilderSections } from './use-builder-sections';
import { useSetupScope } from './use-setup-scope';

/** A page setting that is text, or `''`: the page's SEO copy, in the page's language. */
function settingText(page: BuilderPage | null, key: string): string {
  const value = page?.settings?.[key];
  return typeof value === 'string' ? value : '';
}

/**
 * A page of the store as its published release has it, for the page that LEADS
 * its route and speaks for it: its sections (`useBuilderSections`, which says
 * why it is awaited), and its own SEO copy as the route's title and description.
 * A page whose store wrote no description is described by its sections' text.
 */
export async function useBuilderPage(pageKey: string) {
  const inPageScope = useSetupScope();
  const { page, sections, trail, status, error } = await useBuilderSections(pageKey);

  // The operator's own <title> and meta description. Django resolves them for
  // the page's language by laying that language's translations over the
  // default language's settings (`src/builder/published.py`, `localised`), so a
  // field not translated is the default language's text, and "empty" means
  // "not set in the default language either". An unset field emits NO tag at all, not a tag
  // with an empty value (which would still win the dedupe and then be
  // dropped, taking the page's own default with it). When set, the value must
  // beat those defaults even though this entry registers FIRST (every page
  // awaits this at the start of its setup, the page's and its sections'
  // `useSeoMeta` come later): unhead's dedupe keeps the entry with the LOWER
  // weight and only falls back to "later wins" at equal weight, so
  // `tagPriority: 'high'` is what makes the operator's value win. Keywords
  // are not emitted: search engines ignore them.
  const seoTitle = computed(() => settingText(page(), 'seoTitle'));
  const seoDescription = computed(() => settingText(page(), 'seoDescription'));
  inPageScope(() => {
    useHead(
      () => ({
        ...(seoTitle() ? { title: seoTitle() } : {}),
        meta: [
          ...(seoTitle() ? [{ property: 'og:title', content: seoTitle() }] : []),
          ...(seoDescription()
            ? [
                { name: 'description', content: seoDescription() },
                { property: 'og:description', content: seoDescription() },
              ]
            : []),
        ],
      }),
      { tagPriority: 'high' },
    );

    // What the page itself says, when nobody described it: without this a page
    // of sections sent the store's general description, the same on every one
    // (Google: that is for the home page, a page's own text for the others).
    // `low`, as the store's general one, which it follows and so replaces: a
    // description the page's body or a section writes wins whenever it registers.
    useSeoMeta(
      {
        description: () => composeMetaDescription(sectionsText(sections(), htmlToPlainText)),
      },
      { tagPriority: 'low' },
    );
  });

  // The page's h1 text where its body would otherwise draw the store's name
  // (`BUILDER_HEADING_DOCUMENTS`); empty when the page sets none.
  const heading = computed(() => settingText(page(), 'heading'));

  return { page, sections, trail, seoTitle, heading, status, error };
}
