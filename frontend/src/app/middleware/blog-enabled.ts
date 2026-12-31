import { createFeatureGate } from '@app/utils/route-gate';

/** 404 unless the store has the `blog` feature (`useStoreFeature`). */
export default createFeatureGate('blog');
