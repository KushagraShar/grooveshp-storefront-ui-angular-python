import { createFeatureGate } from '@app/utils/route-gate';

/** 404 unless the store has the `wholesale` feature (`useStoreFeature`). */
export default createFeatureGate('wholesale');
