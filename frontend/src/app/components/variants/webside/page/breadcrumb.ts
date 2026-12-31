import { Component, computed, input } from '@angular/core';
import { useApp } from '@core/app-context';
import { useI18n, useLocalePath } from '@core/i18n';
import { useRoute } from '@core/routing/router';
import { useRuntimeConfig } from '@core/runtime-config';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useTenantStore } from '@app/stores/tenant';

/**
 * The page breadcrumb: Home → current page.
 *
 * Labels come from the shared `breadcrumb.items` messages, keyed by route
 * base name, so a page only has to say `<app-webside-page-breadcrumb />`,
 * and a section of its own carries none.
 *
 * Renders nothing when the route has no catalogue entry: a missing key
 * must not paint a raw `breadcrumb.items.foo.label` string on the page.
 * Padding is deliberately absent — the page frame (`app-page-wrapper`) owns
 * the gutters, and adding them here again would double-indent the crumb.
 */
@Component({
  selector: 'app-webside-page-breadcrumb',
  imports: [UiBreadcrumb],
  host: { 'data-host': '' },
  template: `
    @if (items().length) {
      <ui-breadcrumb
        [items]="items()"
        [ui]="{ item: 'text-primary-950 dark:text-primary-50', root: 'text-xs md:text-base' }"
        [rootClass]="cx('relative mb-5 min-w-0', rootClass())"
        [rootAttrs]="rootAttrs()"
      />
    }
  `,
})
export class WebsidePageBreadcrumb {
  /** Override the route base name used to look the label up. */
  readonly routeName = input<string>();

  /** The current page's name, for a page the catalogue cannot know: one the store made. */
  readonly label = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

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

  private readonly key = computed(() => `breadcrumb.items.${this.name()}`);

  private readonly resolvedLabel = computed(
    () =>
      this.label() ??
      (this.name() && this.i18n.te(`${this.key()}.label`)
        ? this.i18n.t(`${this.key()}.label`, { storeName: this.storeName() })
        : undefined),
  );

  protected readonly items = computed(() => {
    if (this.resolvedLabel() === undefined) return [];
    return [
      {
        to: this.localePath('index'),
        label: this.i18n.t('breadcrumb.items.index.label'),
        icon: this.i18n.t('breadcrumb.items.index.icon'),
      },
      {
        to: this.route.path,
        label: this.resolvedLabel()!,
        icon: this.i18n.te(`${this.key()}.icon`) ? this.i18n.t(`${this.key()}.icon`) : undefined,
        current: true,
      },
    ];
  });
}
