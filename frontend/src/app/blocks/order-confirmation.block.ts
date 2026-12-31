import * as z from 'zod';
import { defineBlock } from '@shared/builder/define-block';
import { BUILDER_DEFAULT_PRESET } from '@shared/constants/builder-editor';

/**
 * The outlet of the order confirmation: each design's `storefront/checkout-success.ts`, drawn as it is
 * (`components/storefront/confirmation-page.ts`), which also reports the purchase.
 */
export default defineBlock({
  type: 'order_confirmation',
  purpose:
    "The working part of the page a customer sees once they have ordered: the order's number, its products and amounts, the state of the payment, what happens next and the offer of an account. The page always draws it once and first; other sections go below it.",
  version: 1,
  kinds: ['section'],
  anchorOf: ['checkout-success'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
});
