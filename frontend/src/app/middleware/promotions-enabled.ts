import { createFeatureGate } from '@app/utils/route-gate';

/** 404 unless the store has the `promotions` feature (`useStoreFeature`). */
export default createFeatureGate('promotions');
