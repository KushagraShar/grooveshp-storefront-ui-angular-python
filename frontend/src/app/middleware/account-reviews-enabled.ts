import { createFeatureGate } from '@app/utils/route-gate';

/** 404 unless the store has the `accountReviews` feature (`useStoreFeature`). */
export default createFeatureGate('accountReviews');
