import { booleanAttribute, Component, computed, input } from '@angular/core';
import { UiDynamic } from '@ui/core/dynamic';
import { styleText } from '@ui/core/style-text';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import { UiImage } from '@ui/image/image';
import { useTenantAssetSrc } from '@app/composables/use-tenant-asset-src';
import { useTenantBranding } from '@app/composables/use-tenant-branding';
import { useTenantStore } from '@app/stores/tenant';

/**
 * Color-mode-aware tenant logo.
 *
 * Renders TWO images — light with `dark:hidden`, dark with
 * `hidden dark:block` — so the switch is pure CSS: SSR-safe, no
 * `useColorMode()` read, no hydration mismatch, no flash. When a tenant
 * has no dark logo both images resolve to the same asset (see
 * `useTenantBranding`), which is exactly today's platform behavior.
 *
 * The dark image only exists in the DOM when it differs from the light
 * one, so un-themed tenants pay nothing.
 */
@Component({
  selector: 'app-tenant-logo',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './logo.html',
})
export class TenantLogo {
  readonly width = input<number, number | undefined>(145, { transform: orDefault<number>(145) });
  readonly height = input<number, number | undefined>(30, { transform: orDefault<number>(30) });

  /** Prioritize for LCP (navbar/checkout header): preload + high fetch priority. */
  readonly priority = input(false, { transform: booleanAttribute });

  /** Tailwind object-position classes: where the logo sits inside
   *  the fixed fit box. Parent-centered boxes need `object-center`,
   *  header rows `object-left`; responsive contexts combine them
   *  (e.g. `object-center lg:object-left`). */
  readonly imgClass = input<string, string | undefined>('object-left', { transform: orDefault<string>('object-left') });

  /**
   * Drawn on the inverted surface (the ink panel in the light scheme,
   * the light one in the dark): the logo meant for the opposite
   * ground, and the wordmark in the inverted text colour.
   */
  readonly inverted = input(false, { transform: booleanAttribute });

  protected readonly cx = cx;
  protected readonly UiImage = UiImage;
  protected readonly styleText = styleText;

  // ``width``/``height`` are a FIT BOX the img occupies at FIXED size.
  // Tailwind's preflight sets ``img { height: auto }``, which discards
  // the height ATTRIBUTE — a square logo (tenant #2's round seal)
  // rendered at its natural aspect ratio, 145px wide and 144px TALL,
  // quadrupling the header. An earlier auto-sized variant
  // (max-width/max-height + width/height auto) contained the aspect
  // ratio but reserved NO space before the image decoded — the img was
  // 0×0 until then, so the header collapsed and popped on every
  // uncached load. Fixed box + object-fit keeps layout stable at all
  // times for any logo shape.
  protected readonly fitBox = computed(() => ({
    objectFit: 'contain' as const,
    width: `${this.width()!}px`,
    height: `${this.height()!}px`,
  }));

  protected readonly tenantBranding = useTenantBranding();
  protected readonly tenantStore = useTenantStore();

  // Same-origin absolute URLs (Django URLField) bypass IPX; relativized
  // they get WebP/AVIF + responsive variants (see useTenantAssetSrc).
  private readonly tenantAssetSrc = useTenantAssetSrc();

  protected readonly lightSrc = computed(() => this.tenantAssetSrc.relativize(this.tenantBranding.logoLightUrl()));
  protected readonly darkSrc = computed(() => this.tenantAssetSrc.relativize(this.tenantBranding.logoDarkUrl()));

  protected readonly hasDistinctDark = computed(() => this.darkSrc() !== this.lightSrc());

  protected readonly priorityAttrs = computed(() =>
    this.priority() ? { 'fetch-priority': 'high' as const, preload: true } : {},
  );
}
