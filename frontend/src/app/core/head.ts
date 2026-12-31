import { DestroyRef, Injectable, InjectionToken, effect, inject } from '@angular/core';
import { createHead } from 'unhead/client';
import { FlatMetaPlugin, InferSeoMetaPlugin, TemplateParamsPlugin } from 'unhead/plugins';
import type { ActiveHeadEntry, HeadEntryOptions, ResolvableHead, Unhead, UseSeoMetaInput } from 'unhead/types';
import { hasOwn, walkResolver } from 'unhead/utils';
import { useApp } from './app-context';
import { AppFailure } from './error';
import { appInjector, injectApp, isInInjectionContext } from './injector';
import { isServer } from './platform';
import { useRequestEvent } from './request';
import { useSiteConfig } from './runtime-config';
import { STOREFRONT_CONTEXT } from './storefront-context';

export type { ResolvableHead } from 'unhead/types';
export type HeadInstance = Unhead;

/** unhead, which joins what every part of the page says about the document's head. The server has its own (`app.config.server.ts`). */
export const HEAD = new InjectionToken<HeadInstance>('HEAD', { providedIn: 'root', factory: () => createHead() as unknown as HeadInstance });

/** Holds the head of the page on screen while the next page is still being made. */
@Injectable({ providedIn: 'root' })
export class HeadTiming {
  private paused = false;
  private readonly head = injectApp(HEAD);

  constructor() {
    this.head.hooks?.hook('dom:beforeRender' as never, ((context: { shouldRender: boolean }) => {
      if (this.paused) context.shouldRender = false;
    }) as never);
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.head.invalidate?.();
  }
}

export const injectHead = (): HeadInstance => injectApp(HEAD);

/**
 * Adds to the document's head until the component goes away. Any value may be a function or a signal: the browser follows its
 * changes, the server reads it once the page is complete.
 */
export function useHead(input: ResolvableHead | (() => ResolvableHead), options: HeadEntryOptions = {}): void {
  const head = injectHead();
  const inContext = isInInjectionContext();
  if (isServer) {
    // It calls a function itself, which its types do not say.
    const said = head.push(input as ResolvableHead, options);
    // The page that failed says nothing more once the page of the failure takes its place.
    if (inContext) inject(DestroyRef).onDestroy(() => said.dispose());
    return;
  }
  let entry: ActiveHeadEntry<ResolvableHead> | undefined;
  effect(() => {
    const read = walkResolver(input) as ResolvableHead;
    if (entry) entry.patch(read);
    else entry = head.push(read, options);
  }, { injector: inContext ? undefined : appInjector() });
  if (inContext) inject(DestroyRef).onDestroy(() => entry?.dispose());
}

/** {@link useHead} for the `<meta>` tags, by name: `ogImage`, `twitterCard`, `description`. */
export function useSeoMeta(input: UseSeoMetaInput, options?: HeadEntryOptions): void {
  injectHead().use(FlatMetaPlugin);
  const { title, titleTemplate } = input;
  const meta = Object.fromEntries(Object.entries(input).filter(([key]) => hasOwn(input, key) && key !== 'title' && key !== 'titleTemplate'));
  useHead({ title, titleTemplate, _flatMeta: meta } as ResolvableHead, options);
}

/** Tells search engines whether they may list the page, instead of what its address says. */
export function useRobotsRule(indexable: boolean): void {
  if (!isServer) return;
  const rule = indexable ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1' : 'noindex, nofollow';
  const failure = injectApp(AppFailure);
  useRequestEvent()?.setHeader('X-Robots-Tag', rule);
  useHead({ meta: () => (failure.error() ? [] : [{ name: 'robots', content: rule }]) } as ResolvableHead);
}

const ABSOLUTE_ADDRESSES = new Set(['og:image', 'og:image:url', 'og:image:secure_url', 'og:video', 'og:audio', 'twitter:image', 'twitter:image:src']);
/** Whatever a page says of the same goes first. */
const AS_DEFAULT: HeadEntryOptions = { tagPriority: 'low' };

/** What the head of every page says when the page itself does not. */
export function setupHeadDefaults(): void {
  const head = injectHead();
  const site = useSiteConfig();
  const { robots } = injectApp(STOREFRONT_CONTEXT);
  const failure = injectApp(AppFailure);
  const app = useApp();
  head.use(TemplateParamsPlugin);

  useHead({ link: [{ rel: 'manifest', href: '/manifest.webmanifest' }] });
  useHead({
    htmlAttrs: { lang: () => app.$i18n.localeProperties().language },
    templateParams: { site, siteName: site.name },
    titleTemplate: () => (failure.error() ? '%s' : '%s %separator %siteName'),
  } as unknown as ResolvableHead, AS_DEFAULT);
  if (!isServer) return;

  useHead({ meta: [{ name: 'referrer', content: 'strict-origin', tagPriority: 0 }] } as ResolvableHead);
  // A page that failed is kept off by FastAPI, which knows the status it answers with.
  useHead({ meta: () => (failure.error() ? [] : [{ name: 'robots', content: robots }]) } as ResolvableHead);
  head.use(InferSeoMetaPlugin());
  useSeoMeta({ ogType: 'website', ogSiteName: site.name, ...(site.description ? { description: site.description } : {}) }, AS_DEFAULT);
  // Whoever previews a link follows only full addresses.
  head.use({
    key: 'absolute-addresses',
    hooks: {
      'tags:resolve': ({ tags }) => {
        for (const { tag, props } of tags) {
          const { property, name, content } = props as Record<string, unknown>;
          if (tag !== 'meta' || typeof content !== 'string' || !ABSOLUTE_ADDRESSES.has(String(property ?? name))) continue;
          if (content.trim() && !/^(http|\/\/)/.test(content)) props['content'] = new URL(content, site.url).href;
        }
      },
    },
  });
}
