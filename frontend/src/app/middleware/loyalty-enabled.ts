import { createFeatureGate } from '@app/utils/route-gate';

/** 404 unless the store has the `loyalty` feature (`useStoreFeature`). */
export default createFeatureGate('loyalty');
