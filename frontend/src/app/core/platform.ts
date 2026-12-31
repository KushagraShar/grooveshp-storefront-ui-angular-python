/** Where the code runs. Angular's server has no `window`. */
export const isClient = typeof window !== 'undefined';
export const isServer = !isClient;
