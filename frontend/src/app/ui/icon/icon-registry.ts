import { DOCUMENT, Injectable, PLATFORM_ID, PendingTasks, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AppCore } from '@core/app-context';

interface IconData {
  body: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
  hidden?: boolean;
}
export interface IconCollection {
  prefix: string;
  icons: Record<string, IconData>;
  aliases?: Record<string, { parent: string }>;
  width?: number;
  height?: number;
}

/** Longest first, so that `heroicons-solid` is not read as `heroicons` + `solid-…`. */
const COLLECTIONS = [
  'heroicons-outline', 'heroicons-solid', 'circle-flags', 'ant-design', 'fa6-solid', 'fa-solid', 'heroicons', 'lucide', 'brand', 'unjs', 'mdi',
];
const STYLE_ID = 'ui-icons';

/** `i-lucide-shopping-cart` or `lucide:shopping-cart` as its collection and name. */
export function parseIconName(name: string): { collection: string; icon: string } | undefined {
  const bare = name.replace(/^i-/, '');
  const separator = bare.indexOf(':');
  if (separator > 0) return { collection: bare.slice(0, separator), icon: bare.slice(separator + 1) };
  const collection = COLLECTIONS.find(prefix => bare.startsWith(`${prefix}-`));
  return collection ? { collection, icon: bare.slice(collection.length + 1) } : undefined;
}

/**
 * Draws icons as CSS masks, one rule per icon, written to one stylesheet in the head as an icon is first used.
 * The server sends the rules of every icon it drew with the page. The icons the application itself draws are bundled.
 * A store's own choice comes with the data of its page, under the icon's name (`utils/icon-drawings.ts`); any other is
 * read from `/api/icons`.
 */
@Injectable({ providedIn: 'root' })
export class IconRegistry {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly tasks = inject(PendingTasks);
  private readonly payload = inject(AppCore).payload;
  private readonly known = new Set<string>();
  private readonly wanted = new Map<string, Set<string>>();
  private bundle: Promise<Map<string, IconCollection>> | undefined;
  private sheet: HTMLStyleElement | undefined;

  constructor() {
    for (const [, name] of this.styleElement().textContent?.matchAll(/\.i-([\w-]+\\:[\w-]+)\)/g) ?? []) this.known.add(name!.replace('\\', ''));
  }

  /** The class that draws the icon, whose rule is added if this is the first use. */
  use(name: string): string {
    const parsed = parseIconName(name);
    if (!parsed) return '';
    const id = `${parsed.collection}:${parsed.icon}`;
    if (!this.known.has(id)) {
      this.known.add(id);
      void this.load(parsed.collection, parsed.icon);
    }
    return `iconify i-${id}`;
  }

  /** The markup of a bundled icon, for artwork that a browser does not paint as a background. The server waits for it. */
  async markup(name: string): Promise<string | undefined> {
    const parsed = parseIconName(name);
    if (!parsed) return undefined;
    const done = this.tasks.add();
    try {
      const collection = (await this.bundled()).get(parsed.collection);
      return collection && this.svg(collection, parsed.icon, '100%', '100%');
    }
    finally { done(); }
  }

  /** Adds icons that came with a page's data. */
  add(collection: IconCollection): void {
    for (const icon of Object.keys(collection.icons)) this.write(collection, icon);
  }

  private bundled(): Promise<Map<string, IconCollection>> {
    return this.bundle ??= import('./icon-bundle').then(module => new Map(module.ICON_BUNDLE.map(entry => [entry.prefix, entry])));
  }

  private async load(collection: string, icon: string): Promise<void> {
    const sent = this.payload.data[`${collection}:${icon}`] as IconData | undefined;
    if (sent && this.write({ prefix: collection, icons: { [icon]: sent } }, icon)) return;
    const bundled = (await this.bundled()).get(collection);
    if (bundled && this.write(bundled, icon)) return;
    const batch = this.wanted.get(collection);
    if (batch) {
      batch.add(icon);
      return;
    }
    this.wanted.set(collection, new Set([icon]));
    await Promise.resolve();
    const names = [...this.wanted.get(collection)!].sort();
    this.wanted.delete(collection);
    if (!this.isBrowser) return;
    const response = await fetch(`/api/icons/${collection}.json?icons=${names.join(',')}`).catch(() => undefined);
    if (response?.ok) this.add(await response.json() as IconCollection);
  }

  private find(collection: IconCollection, icon: string): IconData | undefined {
    return collection.icons[icon] ?? collection.icons[collection.aliases?.[icon]?.parent ?? ''];
  }

  private svg(collection: IconCollection, icon: string, drawnWidth?: string, drawnHeight?: string): string | undefined {
    const data = this.find(collection, icon);
    if (!data) return undefined;
    const width = data.width ?? collection.width ?? 16;
    const height = data.height ?? collection.height ?? 16;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${data.left ?? 0} ${data.top ?? 0} ${width} ${height}" width="${drawnWidth ?? width}" height="${drawnHeight ?? height}">${data.body}</svg>`;
  }

  private write(collection: IconCollection, icon: string): boolean {
    const data = this.find(collection, icon);
    const svg = this.svg(collection, icon);
    if (!data || !svg) return false;
    const width = data.width ?? collection.width ?? 16;
    const height = data.height ?? collection.height ?? 16;
    const url = `url("data:image/svg+xml,${svg.replace(/"/g, '\'').replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E').replace(/\s+/g, ' ')}")`;
    const box = `display:inline-block;width:${width === height ? '1em' : `${Math.round((width / height) * 100) / 100}em`};height:1em`;
    const paint = data.body.includes('currentColor')
      ? `background-color:currentColor;-webkit-mask-image:var(--svg);mask-image:var(--svg);-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;--svg:${url}`
      : `background-repeat:no-repeat;background-size:100% 100%;background-image:${url}`;
    this.styleElement().appendChild(this.document.createTextNode(`@layer base{:where(.i-${collection.prefix}\\:${icon}){${box};${paint}}}`));
    return true;
  }

  private styleElement(): HTMLStyleElement {
    if (this.sheet) return this.sheet;
    this.sheet = (this.document.getElementById(STYLE_ID) as HTMLStyleElement | null) ?? undefined;
    if (!this.sheet) {
      this.sheet = this.document.createElement('style');
      this.sheet.id = STYLE_ID;
      this.document.head.appendChild(this.sheet);
    }
    return this.sheet;
  }
}
