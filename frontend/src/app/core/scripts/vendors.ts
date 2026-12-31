/**
 * The vendors' scripts, each with the few lines its own snippet runs before the script is there: they set up the queue in
 * which calls wait. The scripts come from the vendors, since each store has an id of its own.
 */
import type { StripeConstructor } from '@stripe/stripe-js';
import { withQuery } from 'ufo';
import { isServer } from '../platform';
import { useScript } from './script';
import type { Script, ScriptInput, ScriptOptions } from './script';

type Call = (...args: unknown[]) => void;

export interface VendorScriptOptions {
  id: string;
  scriptOptions?: Pick<ScriptOptions<object>, 'trigger' | 'warmupStrategy'>;
}

declare global {
  /** What the vendors' snippets put there. */
  interface Window {
    dataLayer?: unknown[];
    gtag?: Call;
    fbq?: MetaQueue;
    _fbq?: MetaQueue;
    /** From the first call of `useScriptTikTokPixel` on. */
    ttq: TikTokQueue;
    TiktokAnalyticsObject?: string;
    clarity?: Call & { q?: unknown[][] };
    Stripe?: StripeConstructor;
  }
}

function useVendorScript<Api extends object>(
  key: string, input: ScriptInput, use: () => Api, init?: () => void, options?: VendorScriptOptions['scriptOptions'],
): Script<Api> {
  return useScript<Api>({ ...input, key }, { ...options, use, beforeInit: isServer ? undefined : init });
}

/** Google's consent mode: each kind of storage `granted` or `denied`. */
export type GoogleConsent = Readonly<Record<string, unknown>>;

export interface GoogleAnalyticsScript extends Script<{ dataLayer: unknown[]; gtag: Call }> {
  consent: { default: (consent: GoogleConsent) => void; update: (consent: GoogleConsent) => void };
}

/** Google's tag. `defaultConsent` is in force until the visitor decides. */
export function useScriptGoogleAnalytics(options: VendorScriptOptions & { defaultConsent?: GoogleConsent }): GoogleAnalyticsScript {
  const script = useVendorScript(
    'googleAnalytics',
    { src: withQuery('https://www.googletagmanager.com/gtag/js', { id: options.id }) },
    () => ({ dataLayer: window.dataLayer!, gtag: window.gtag! }),
    () => {
      const queue = window.dataLayer ??= [];
      // The tag reads the `arguments` object itself: an array in its place is ignored.
      const gtag: Call = window.gtag = function () {
        // eslint-disable-next-line prefer-rest-params
        queue.push(arguments);
      };
      if (options.defaultConsent) gtag('consent', 'default', options.defaultConsent);
      gtag('js', new Date());
      gtag('config', options.id);
    },
    options.scriptOptions,
  );
  return Object.assign(script, {
    consent: {
      default: (consent: GoogleConsent) => script.proxy.gtag('consent', 'default', consent),
      update: (consent: GoogleConsent) => script.proxy.gtag('consent', 'update', consent),
    },
  });
}

interface MetaQueue extends Call {
  callMethod?: Call;
  queue: unknown[][];
  push: Call;
  loaded: boolean;
  version: string;
}

/** Meta's pixel. */
export function useScriptMetaPixel(options: VendorScriptOptions): Script<{ fbq: Call }> {
  return useVendorScript(
    'metaPixel',
    { src: 'https://connect.facebook.net/en_US/fbevents.js', crossorigin: false },
    () => ({ fbq: window.fbq! }),
    () => {
      const fbq = ((...args) => {
        if (fbq.callMethod) fbq.callMethod(...args);
        else fbq.queue.push(args);
      }) as MetaQueue;
      window._fbq ??= fbq;
      window.fbq = Object.assign(fbq, { push: fbq, loaded: true, version: '2.0', queue: [] });
      fbq('init', options.id);
      fbq('track', 'PageView');
    },
    options.scriptOptions,
  );
}

const TIKTOK_METHODS = [
  'page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie',
  'holdConsent', 'revokeConsent', 'grantConsent',
] as const;
type TikTokMethods = Record<(typeof TIKTOK_METHODS)[number], Call>;

/** TikTok's queue is an array of `[method, ...args]` which its script drains. It does not know the `fbq` form. */
interface TikTokQueue extends Array<unknown>, TikTokMethods {
  methods: readonly string[];
  setAndDefer: (target: unknown[], method: string) => void;
  instance: (id: string) => unknown[];
  _i?: Record<string, unknown[] & { _u?: string }>;
  _t?: Record<string, number>;
  _o?: Record<string, object>;
}

/** TikTok's pixel. */
export function useScriptTikTokPixel(options: VendorScriptOptions): Script<{ ttq: TikTokMethods }> {
  const src = 'https://analytics.tiktok.com/i18n/pixel/events.js';
  return useVendorScript(
    'tiktokPixel',
    { src: withQuery(src, { sdkid: options.id, lib: 'ttq' }), crossorigin: false },
    // The script replaces the queue as it loads, so every call looks it up again.
    () => ({
      ttq: Object.fromEntries(TIKTOK_METHODS.map(method => [method, (...args: unknown[]) => window.ttq[method]?.(...args)])) as TikTokMethods,
    }),
    () => {
      window.TiktokAnalyticsObject = 'ttq';
      const ttq = window.ttq ??= [] as unknown[] as TikTokQueue;
      ttq.methods = TIKTOK_METHODS;
      ttq.setAndDefer = (target, method) => {
        Object.assign(target, { [method]: (...args: unknown[]) => { target.push([method, ...args]); } });
      };
      ttq.methods.forEach(method => ttq.setAndDefer(ttq, method));
      ttq.instance = (id) => {
        const bag = ttq._i?.[id] ?? [];
        ttq.methods.forEach(method => ttq.setAndDefer(bag, method));
        return bag;
      };
      const { id } = options;
      ttq._i = { ...ttq._i, [id]: Object.assign(ttq._i?.[id] ?? [], { _u: src }) };
      ttq._t = { ...ttq._t, [id]: Date.now() };
      ttq._o = { ...ttq._o, [id]: {} };
      ttq.page();
    },
    options.scriptOptions,
  );
}

/** Microsoft Clarity. */
export function useScriptClarity(options: VendorScriptOptions): Script<{ clarity: Call }> {
  return useVendorScript(
    'clarity',
    { src: `https://www.clarity.ms/tag/${options.id}` },
    // The script replaces the queue as it loads, so every call looks it up again.
    () => ({ clarity: (...args) => window.clarity?.(...args) }),
    () => {
      const queue: Call & { q?: unknown[][] } = (...args) => { (queue.q ??= []).push(args); };
      window.clarity ??= queue;
    },
    options.scriptOptions,
  );
}

/** Stripe's payment fields. Stripe allows its script from its own address only. */
export function useScriptStripe(): Script<{ Stripe: StripeConstructor }> {
  return useVendorScript(
    'stripe',
    { src: 'https://js.stripe.com/basil/stripe.js', crossorigin: false, referrerpolicy: false },
    () => ({ Stripe: window.Stripe! }),
  );
}
