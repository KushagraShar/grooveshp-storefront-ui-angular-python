import type { RouteLocationRaw } from '@core/routing/route-location';
import type { AppRouter } from '@core/routing/router';
import type { RootAttrs } from '../core/attrs';
import { localizedTarget } from './localized-target';

/** What an item of a component may say of the link it is: where it leads and how. */
export interface LinkItem {
  to?: RouteLocationRaw | null;
  href?: RouteLocationRaw | null;
  target?: string | null;
  rel?: string | null;
  noRel?: boolean;
  external?: boolean;
  replace?: boolean;
  disabled?: boolean;
  /** Whether it is the page on screen, where the address does not say it. */
  active?: boolean;
  onClick?: (event: MouseEvent) => unknown;
  /** `data-*` and `aria-*` for its element, and whatever its slots read. */
  [key: string]: unknown;
}

/** Where an item leads, if anywhere. */
export const linkTarget = (router: AppRouter, item: LinkItem): RouteLocationRaw | null | undefined => localizedTarget(router, item.to ?? item.href, item.external);

/** Whether the page on screen is the one an item leads to. */
export const isLinkActive = (router: AppRouter, item: LinkItem): boolean => item.active ?? (!item.external && router.isActive(linkTarget(router, item)));

/** What an item puts on the element of its link: `data-*`, `aria-*` and what a press does. */
export function linkItemAttrs(item: LinkItem): RootAttrs {
  return Object.fromEntries(Object.entries(item).filter(([name]) => name.startsWith('data-') || name.startsWith('aria-') || name === 'onClick'));
}
