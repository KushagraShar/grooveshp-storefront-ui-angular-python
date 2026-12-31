import { createFeatureGate } from '@app/utils/route-gate';

/** 404 unless the store has the `newsletter` feature (`useStoreFeature`). */
export default createFeatureGate('newsletter');
