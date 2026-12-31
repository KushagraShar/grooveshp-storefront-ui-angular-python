import { inject } from '@angular/core';
import type { Signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import type { ElementNode, Node } from 'comark';
import { getChildKeys } from 'comark/effects';
import { resolveAttributes, textContent } from 'comark/utils';
import { componentTheme } from '../core/theme';
import type { ClassValue, SlotClass } from '../core/tv';
import { IconRegistry } from '../icon/icon-registry';
import kbdTheme from '../theme/kbd';
import a from '../theme/prose/a';
import blockquote from '../theme/prose/blockquote';
import callout from '../theme/prose/callout';
import code from '../theme/prose/code';
import em from '../theme/prose/em';
import h1 from '../theme/prose/h1';
import h2 from '../theme/prose/h2';
import h3 from '../theme/prose/h3';
import h4 from '../theme/prose/h4';
import hr from '../theme/prose/hr';
import kbd from '../theme/prose/kbd';
import li from '../theme/prose/li';
import ol from '../theme/prose/ol';
import p from '../theme/prose/p';
import pre from '../theme/prose/pre';
import strong from '../theme/prose/strong';
import table from '../theme/prose/table';
import tbody from '../theme/prose/tbody';
import td from '../theme/prose/td';
import th from '../theme/prose/th';
import thead from '../theme/prose/thead';
import tr from '../theme/prose/tr';
import ul from '../theme/prose/ul';
import { ProseCopy } from './prose-copy';
import type { ProseNode } from './prose-element';
import { ProseImage } from './prose-image';

/** The elements that take our classes and are otherwise drawn as they come. */
const THEMES = { a, blockquote, code, em, h1, h2, h3, h4, hr, li, ol, p, strong, tbody, td, th, thead, tr, ul };

/** `> [!NOTE]` and the like. `important` has no look of its own and stays a quote. */
const CALLOUTS = {
  note: { color: 'info', icon: 'info' },
  tip: { color: 'success', icon: 'tip' },
  warning: { color: 'warning', icon: 'warning' },
  caution: { color: 'error', icon: 'caution' },
} as const;

/** Markdown may take values from the page around it (`{{ data.x }}`). Ours has none to give. */
const NO_DATA = { frontmatter: {}, meta: {}, data: {}, props: {} };

type Attributes = Record<string, unknown> & { class?: ClassValue };

/** Turns the parser's nodes into what is drawn, in the look of the store's texts. Call it where a component is set up. */
export function useProse(): (nodes: readonly Node[]) => ProseNode[] {
  const { icons } = useAppConfig().ui;
  const registry = inject(IconRegistry);
  const looks = Object.fromEntries(Object.entries(THEMES).map(([tag, theme]) => [tag, componentTheme(`prose.${tag}`, theme as { base: string })])) as
    Partial<Record<string, Signal<{ base: SlotClass }>>>;
  const styles = {
    callout: componentTheme('prose.callout', callout),
    kbd: componentTheme('kbd', kbdTheme),
    proseKbd: componentTheme('prose.kbd', kbd),
    pre: componentTheme('prose.pre', pre),
    table: componentTheme('prose.table', table),
  };

  const drawAll = (nodes: readonly Node[], parent?: string): ProseNode[] => {
    const keys = getChildKeys(nodes);
    return nodes.map((node, index) => draw(node, keys[index]!, parent)).filter(node => node !== undefined);
  };

  function draw(node: Node, key: string, parent?: string): ProseNode | undefined {
    if (typeof node === 'string') return { key, text: node };
    // A comment, or a script: that one a browser would run.
    if (node[0] === null || node[0].toLowerCase() === 'script') return undefined;

    const [tag, given, ...content] = node as ElementNode;
    const attrs = resolveAttributes(given, NO_DATA, { parseJson: true, tag }) as Attributes;
    const children = drawAll(content, tag);
    const kind = CALLOUTS[given['as'] as keyof typeof CALLOUTS];
    if (parent === 'pre') return { key, tag, attrs, children };
    if (tag === 'blockquote' && kind) return calloutNode(key, attrs, children, kind);

    const { class: ownClass, ...rest } = attrs;
    switch (tag) {
      case 'img': return { key, component: ProseImage, props: attrs };
      case 'kbd': return { key, tag, attrs: { ...rest, class: styles.kbd().base({ class: styles.proseKbd().base({ class: ownClass }) }) }, children };
      case 'pre': return codeBlock(key, node as ElementNode, attrs, children);
      case 'table': return {
        key,
        tag: 'div',
        attrs: { ...rest, class: styles.table().root({ class: ownClass }) },
        children: [{ key, tag, attrs: { class: styles.table().base() }, children }],
      };
      case 'th': rest['scope'] = 'col';
    }
    const look = looks[tag]?.();
    return { key, tag, attrs: look ? { ...rest, class: look.base({ class: ownClass }) } : attrs, children };
  }

  function calloutNode(key: string, { class: ownClass, ...attrs }: Attributes, children: ProseNode[], { color, icon }: { color: string; icon: string }): ProseNode {
    const look = styles.callout();
    const iconClass = `${registry.use(icons[icon]!)} ${look.icon({ color })}`;
    return {
      key,
      tag: 'div',
      attrs: { ...attrs, class: look.base({ color, class: ownClass }) },
      children: [{ key: 'icon', tag: 'span', attrs: { 'aria-hidden': 'true', 'data-slot': 'icon', 'class': iconClass } }, ...children],
    };
  }

  function codeBlock(key: string, node: ElementNode, attrs: Attributes, children: ProseNode[]): ProseNode {
    const { filename, language: _language, highlights: _highlights, meta: _meta, class: ownClass, ...rest } = attrs;
    const look = styles.pre();
    const header: ProseNode = {
      key: 'header',
      tag: 'div',
      attrs: { class: look.header() },
      children: [{ key: 'filename', tag: 'span', attrs: { class: look.filename() }, children: [{ key: 'name', text: String(filename) }] }],
    };
    return {
      key,
      tag: 'div',
      attrs: { class: look.root({ filename: !!filename }) },
      children: [
        ...(filename ? [header] : []),
        { key: 'copy', component: ProseCopy, props: { code: textContent(node), class: look.copy() } },
        { key: 'pre', tag: 'pre', attrs: { ...rest, class: look.base({ class: ownClass }) }, children },
      ],
    };
  }

  return drawAll;
}
