import { createFeatureGate } from '@app/utils/route-gate';

/** 404 unless the store has the `favourites` feature (`useStoreFeature`). */
export default createFeatureGate('favourites');
