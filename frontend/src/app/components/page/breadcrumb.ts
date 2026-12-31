import { Component, computed, input } from '@angular/core';
import { useApp } from '@core/app-context';
import { useI18n, useLocalePath } from '@core/i18n';
import { useRoute } from '@core/routing/router';
import { useRuntimeConfig } from '@core/runtime-config';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { useTenantStore } from '@app/stores/tenant';
import { pathLocation } from '@app/utils/route';

/**
 * The page breadcrumb: Home → … → current page.
 *
 * A page names its own trail with `items` (a category page walks its
 * ancestors). Without it the crumb is Home → this route, labelled from
 * the shared `breadcrumb.items` messages by route base name, so
 * a page only has to say `<app-page-breadcrumb />` — and renders nothing for
 * a route with no catalogue entry: a missing key must not paint a raw
 * `breadcrumb.items.foo.label` string on the page.
 *
 * The look is the theme's (`breadcrumb` in `utils/volt-theme.ts`), and
 * spacing is the page's: the crumb carries no margin of its own.
 */
export interface BreadcrumbTrailItem {
  label: string;
  /** Unprefixed path; the last item is the current page and takes none. */
  to?: string;
}

@Component({
  selector: 'app-page-breadcrumb',
  imports: [UiBreadcrumb],
  host: { 'data-host': '' },
  template: `
    @if (crumbs().length) {
      <ui-breadcrumb [items]="crumbs()" [rootClass]="rootClass()" [rootAttrs]="rootAttrs()" />
    }
  `,
})
export class PageBreadcrumb {
  /** The crumbs after Home, the current page last. */
  readonly items = input<BreadcrumbTrailItem[]>();

  /** The word for Home, of a page that has its own (a store may have edited it). */
  readonly home = input<string>();

  /** Override the route base name used to look the label up. */
  readonly routeName = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly i18n = useI18n();
  private readonly localePath = useLocalePath();
  private readonly route = useRoute();
  private readonly nuxtApp = useApp();
  private readonly tenantStore = useTenantStore();
  private readonly config = useRuntimeConfig();

  // Some labels interpolate the store name; passing it unconditionally
  // is harmless for the ones that don't.
  private readonly storeName = computed(() => this.tenantStore.storeName() || (this.config.public.appTitle as string));

  private readonly name = computed(
    () => this.routeName() ?? (this.nuxtApp.$routeBaseName(this.route) as string | undefined) ?? '',
  );

  private readonly trail = computed<BreadcrumbTrailItem[]>(() => {
    if (this.items()) return this.items()!;
    const key = `breadcrumb.items.${this.name()}.label`;
    return this.name() && this.i18n.te(key) ? [{ label: this.i18n.t(key, { storeName: this.storeName() }) }] : [];
  });

  protected readonly crumbs = computed(() => {
    if (!this.trail().length) return [];
    const last = this.trail().length - 1;
    return [
      { label: this.home() ?? this.i18n.t('breadcrumb.items.index.label'), to: this.localePath('index') },
      ...this.trail().map((item, index) =>
        index === last
          ? { label: item.label, to: this.route.path, current: true }
          : { label: item.label, to: item.to ? this.localePath(pathLocation(item.to)) : undefined },
      ),
    ];
  });
}
