import { Component, computed, input, signal } from '@angular/core';
import { areaY, defineChart, dot, lineY } from '@tanstack/charts';
import { crosshair } from '@tanstack/charts/crosshair';
import { decorative } from '@tanstack/charts/mark/decorative';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { countTo } from '@core/collections';
import { useId } from '@core/id';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiChart } from '@ui/chart/chart';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiTabs } from '@ui/tabs/tabs';
import type { TabsItem } from '@ui/tabs/tabs';
import { useLazyApi } from '@app/composables/use-api';
import { useDateLocale } from '@app/composables/use-date-locale';
import { useDevice } from '@app/composables/use-device';
import { usePriceFormat } from '@app/composables/use-price-format';
import { useShopDate } from '@app/composables/use-shop-date';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { priceTrend, priceTrendRanges } from '@app/utils/price-trend';
import type { PriceTrendPoint, PriceTrendRange } from '@app/utils/price-trend';
import { MESSAGES } from './price-trend.i18n';

/** Shown ticks on the time axis. */
const TIME_TICKS = 6;

/**
 * Width over height: a phone's chart is as wide as the screen, and at
 * the desktop ratio it would be a strip a hundred-odd pixels tall.
 */
const ASPECT_RATIO = { phone: 1.5, wide: 2.2 } as const;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The store's accent: the platform's primary is neutral, which in dark
 * mode is white, while every store sets its own accent.
 */
const TREND_COLOR = 'var(--ui-secondary)';

@Component({
  selector: 'app-product-price-trend',
  imports: [UiBadge, UiButton, UiChart, UiSkeleton, UiSlot, UiTabs],
  host: { 'data-host': '' },
  templateUrl: './price-trend.html',
})
export class ProductPriceTrend {
  readonly productId = input.required<number>();
  readonly productName = input.required<string>();

  protected readonly Math = Math;
  protected readonly countTo = countTo;
  protected readonly cx = cx;
  protected readonly ASPECT_RATIO = ASPECT_RATIO;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Product/PriceTrend', MESSAGES);
    const { formatPrice } = usePriceFormat();
    const { dateLocale } = useDateLocale();
    const { dateFormat } = useShopDate();
    const enabled = useStoreFeature('priceHistory');
    const { isMobile } = useDevice();
    const {
      data: history,
      status,
      refresh,
    } = useLazyApi(`/api/products/${this.productId()}/price-history`, {
      key: `product-price-history-${this.productId()}`,
      enabled,
    });
    const gradientId = `price-trend-${useId()}`;
    // The window ends when the shopper opened the dialog.
    const now = Date.now();
    const ranges = computed(() => (history() ? priceTrendRanges(history()!.spells, now) : []));
    const range = signal<PriceTrendRange>('all');
    watch(
      ranges,
      (available) => {
        if (!available.includes(range())) range.set(available[0] ?? 'all');
      },
      { immediate: true },
    );
    const trend = computed(() => (history() ? priceTrend(history()!.spells, range(), now) : null));
    const rangeItems = computed<TabsItem[]>(() => ranges().map((value) => ({ label: t(`ranges.${value}`), value })));
    const dayFormat = computed(() => dateFormat({ day: 'numeric', month: 'short' }));
    const monthFormat = computed(() => dateFormat({ month: 'short', year: '2-digit' }));
    const fullDateFormat = computed(() => dateFormat({ day: 'numeric', month: 'long', year: 'numeric' }));
    const percentFormat = computed(
      () =>
        new Intl.NumberFormat(dateLocale(), {
          style: 'percent',
          maximumFractionDigits: 1,
          signDisplay: 'exceptZero',
        }),
    );
    const changeColor = computed(() => {
      const change = trend()?.change ?? 0;
      if (change < 0) return 'success' as const;
      if (change > 0) return 'error' as const;
      return 'neutral' as const;
    });
    const stats = computed(() => {
      const value = trend();
      if (!value) return [];
      return [
        { key: 'lowest', label: t('stats.lowest'), value: formatPrice(value.lowest) },
        { key: 'highest', label: t('stats.highest'), value: formatPrice(value.highest) },
      ];
    });
    const definition = computed(() => {
      const value = trend();
      if (!value) return undefined;

      // The axis starts just under the lowest price, not at zero: a 20% drop
      // on a 0-based axis reads as a flat line. The area fills down to that
      // floor, and the domain is set explicitly because the area is
      // decorative and so does not size the scale.
      const spread = value.highest - value.lowest;
      const padding = Math.max(spread * 0.5, value.highest * 0.04);
      const floor = Math.max(0, value.lowest - padding);
      const ceiling = value.highest + padding * 0.5;
      const rows = value.points.map((point) => ({ ...point, floor }));
      const last = rows.at(-1)!;

      // Day-aligned ticks, evenly spread over the window.
      const days = Math.max(1, Math.round((value.end - value.start) / DAY_MS));
      const tickStep = Math.max(1, Math.round(days / (TIME_TICKS - 1)));
      const ticks: number[] = [];
      for (let day = 0; day <= days; day += tickStep) ticks.push(value.start + day * DAY_MS);
      const tickFormat = days > 400 ? monthFormat() : dayFormat();

      return defineChart({
        marks: [
          decorative(
            areaY(rows, {
              x: 'time',
              y1: 'floor',
              y2: 'price',
              fill: `url(#${gradientId})`,
              fillOpacity: 1,
            }),
          ),
          lineY(rows, { x: 'time', y: 'price', stroke: TREND_COLOR, strokeWidth: 2 }),
          decorative(
            dot([last], { x: 'time', y: 'price', r: 4, fill: TREND_COLOR, stroke: 'var(--ui-bg)', strokeWidth: 2 }),
          ),
          crosshair({ x: true, y: false }),
        ],
        scales: {
          x: {
            scale: () => scaleLinear().domain([value.start, value.end]),
            axis: {
              ticks: { values: ticks, format: (time: number) => tickFormat.format(time) },
            },
          },
          y: {
            scale: () => scaleLinear().domain([floor, ceiling]),
            nice: true,
            grid: true,
            axis: { ticks: { count: 4, format: (price: number) => formatPrice(price) } },
          },
        },
        gradients: [
          {
            id: gradientId,
            x1: 0,
            y1: 0,
            x2: 0,
            y2: 1,
            stops: [
              { offset: 0, color: TREND_COLOR, opacity: 0.32 },
              { offset: 1, color: TREND_COLOR, opacity: 0.02 },
            ],
          },
        ],
        focus: 'group-x',
        maxFocusDistance: Number.POSITIVE_INFINITY,
      });
    });
    const ariaDescription = computed(() => {
      const value = trend();
      if (!value) return '';
      return t('aria_description', {
        from: fullDateFormat().format(value.start),
        lowest: formatPrice(value.lowest),
        highest: formatPrice(value.highest),
        current: formatPrice(value.current),
      });
    });
    function pointOf(points: readonly { datum: unknown }[]): PriceTrendPoint | undefined {
      return points[0]?.datum as PriceTrendPoint | undefined;
    }
    return {
      t,
      formatPrice,
      isMobile,
      status,
      refresh,
      range,
      trend,
      rangeItems,
      fullDateFormat,
      percentFormat,
      changeColor,
      stats,
      definition,
      ariaDescription,
      pointOf,
    };
  });
}
