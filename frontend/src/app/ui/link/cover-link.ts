import type { RootAttrs } from '../core/attrs';

/** What the link laid over a whole card says and is given: the card's own attributes, but for the name of its slot. */
export function coverLinkAttrs(label: string | undefined, attrs: RootAttrs | undefined): RootAttrs {
  return { 'aria-label': label, ...attrs, 'data-slot': undefined };
}
