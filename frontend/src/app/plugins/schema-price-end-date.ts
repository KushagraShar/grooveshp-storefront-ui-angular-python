import { definePlugin } from '@core/app-context';
import { injectHead } from '@core/head';
import { dropInventedPriceEndDate } from '@app/utils/seo-head';

/** No structured data states an end date for a price that the store did not set (`dropInventedPriceEndDate`). */
export default definePlugin({
  name: 'schema-price-end-date',
  setup() {
    dropInventedPriceEndDate(injectHead());
  },
});
