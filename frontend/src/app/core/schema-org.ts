import type { ResolvableHead } from 'unhead/types';
import { computed, isSignal } from '@angular/core';
import type { Signal } from '@angular/core';
import * as nodes from '@unhead/schema-org';
import { injectHead, useHead } from './head';
import { useI18n } from './i18n';
import { isServer } from './platform';
import { useRoute } from './routing/router';
import { useSiteConfig } from './runtime-config';

/** A node of the graph, or a part of one. Any value in it may be a signal or a getter. */
type SchemaNode = object;

/** Lets a node be given as a signal, read when the page's head is written. */
const definer = (define: (input?: never) => unknown) => (input: SchemaNode | Signal<SchemaNode> = {}): SchemaNode =>
  (isSignal(input) ? computed(() => define(input() as never)) : define(input as never) as SchemaNode);

export const defineArticle = definer(nodes.defineArticle);
export const defineBreadcrumb = definer(nodes.defineBreadcrumb);
export const defineImage = definer(nodes.defineImage);
export const defineItemList = definer(nodes.defineItemList);
export const defineOrganization = definer(nodes.defineOrganization);
export const definePerson = definer(nodes.definePerson);
export const defineProduct = definer(nodes.defineProduct);
export const defineQuestion = definer(nodes.defineQuestion);
export const defineWebPage = definer(nodes.defineWebPage);
export const defineWebSite = definer(nodes.defineWebSite);

/** A node with its signals and getters read, but for the part that tells the library how to write it. */
function read(value: unknown): unknown {
  if (typeof value === 'function') return read((value as () => unknown)());
  if (Array.isArray(value)) return value.map(read);
  if (typeof value !== 'object' || value === null || value instanceof Date) return value;
  return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, key === '_resolver' ? one : read(one)]));
}

/** The full address of a path of the store. */
export function createSitePathResolver(_options?: { canonical?: boolean; absolute?: boolean; withBase?: boolean }): (path: string) => Signal<string> {
  const { url } = useSiteConfig();
  return path => computed(() => (path === '/' ? `${url}/` : url + path));
}

/** Tells search engines what the page is about, as linked data. Written by the server only: nobody reads it later. */
export function useSchemaOrg(given: SchemaNode | readonly SchemaNode[] | (() => SchemaNode | readonly SchemaNode[])): void {
  if (!isServer) return;
  const script = { type: 'application/ld+json', key: 'schema-org-graph', nodes: () => read(given), tagPriority: 'high' };
  useHead({ script: [script] } as unknown as ResolvableHead);
}

/** Lets the head join the nodes of a page into one graph. */
export function setupSchemaOrg(): void {
  if (!isServer) return;
  const { url, name, description } = useSiteConfig();
  const route = useRoute();
  const i18n = useI18n();
  injectHead().use(nodes.UnheadSchemaOrg({ tagPosition: 'head' }, undefined, { minify: true }));
  useHead({
    templateParams: {
      schemaOrg: () => ({ name, description, host: `${url}/`, path: route.path, inLanguage: i18n.locale() }),
    },
  } as unknown as ResolvableHead);
}
