import type { Plugin } from '@core/app-context';
import { isClient } from '@core/platform';
import api from './api';
import articleImage from './article-image';
import attribution from './attribution';
import auth from './auth';
import b2bPricing from './b2b-pricing';
import builderCanvas from './builder-canvas';
import builderShareHead from './builder-share-head';
import builderSurface from './builder-surface';
import cartNotice from './cart-notice';
import chunkReload from './chunk-reload';
import cookieControl from './cookie-control';
import design from './design';
import embedFacade from './embed-facade';
import errorReporting from './error-reporting';
import personalizationStorage from './personalization-storage';
import schemaPriceEndDate from './schema-price-end-date';
import setup from './setup';
import startupComplete from './startup-complete';
import startupGuard from './startup-guard';
import tenant from './tenant';
import textOverrides from './text-overrides';
import webVitals from './web-vitals';
import webmcp from './webmcp';
import websocket from './websocket';
import zodMessages from './zod-messages';

const EVERYWHERE: Plugin[] = [
  cookieControl, api, auth, builderShareHead, builderSurface, design, schemaPriceEndDate, setup, tenant, textOverrides,
];
const IN_THE_BROWSER: Plugin[] = [
  articleImage, attribution, b2bPricing, builderCanvas, cartNotice, chunkReload, embedFacade, errorReporting, personalizationStorage,
  startupComplete, startupGuard, webVitals, webmcp, websocket, zodMessages,
];

/** What runs as the application starts. Plugins of the same `order` run by name. */
export const PLUGINS: readonly Plugin[] = isClient ? [...EVERYWHERE, ...IN_THE_BROWSER] : EVERYWHERE;
