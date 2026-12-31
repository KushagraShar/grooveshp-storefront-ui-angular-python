import * as z from 'zod';
import { defineBlock } from '@shared/builder/define-block';
import { BUILDER_DEFAULT_PRESET } from '@shared/constants/builder-editor';

/** The search page's working part. The page runs the search (`useSearchPage`). */
export default defineBlock({
  type: 'search_results',
  purpose:
    'The working part of the search page: the search field, the products and the blog posts found, the links to the other pages of the results, and what the page says when nothing is found. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['search'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'products' },
});
