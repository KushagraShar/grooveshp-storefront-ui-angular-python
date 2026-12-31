import { createFeatureGate } from '@app/utils/route-gate';

/** 404 unless the store has the `feedback` feature (`useStoreFeature`). */
export default createFeatureGate('feedback');
