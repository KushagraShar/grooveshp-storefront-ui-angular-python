import type { EmblaPluginType } from 'embla-carousel';
import type { AutoHeightOptionsType } from 'embla-carousel-auto-height';
import type { AutoScrollOptionsType } from 'embla-carousel-auto-scroll';
import type { AutoplayOptionsType } from 'embla-carousel-autoplay';
import type { ClassNamesOptionsType } from 'embla-carousel-class-names';
import type { FadeOptionsType } from 'embla-carousel-fade';
import type { WheelGesturesPluginOptions } from 'embla-carousel-wheel-gestures';

/** What a carousel does besides scrolling. `true` takes the plugin's own defaults. */
export interface CarouselPlugins {
  autoplay?: boolean | Partial<AutoplayOptionsType>;
  autoScroll?: boolean | Partial<AutoScrollOptionsType>;
  autoHeight?: boolean | Partial<AutoHeightOptionsType>;
  classNames?: boolean | Partial<ClassNamesOptionsType>;
  fade?: boolean | Partial<FadeOptionsType>;
  wheelGestures?: boolean | WheelGesturesPluginOptions;
}

const optionsOf = <T extends object>(wanted: true | T): T | undefined => (wanted === true ? undefined : wanted);

/** Fetches only the plugins that are wanted: a carousel without any costs the page nothing more. */
export async function loadEmblaPlugins(wanted: CarouselPlugins): Promise<EmblaPluginType[]> {
  const { autoplay, autoScroll, autoHeight, classNames, fade, wheelGestures } = wanted;
  const plugins = await Promise.all([
    autoplay && import('embla-carousel-autoplay').then(plugin => plugin.default(optionsOf(autoplay))),
    autoScroll && import('embla-carousel-auto-scroll').then(plugin => plugin.default(optionsOf(autoScroll))),
    autoHeight && import('embla-carousel-auto-height').then(plugin => plugin.default(optionsOf(autoHeight))),
    classNames && import('embla-carousel-class-names').then(plugin => plugin.default(optionsOf(classNames))),
    fade && import('embla-carousel-fade').then(plugin => plugin.default(optionsOf(fade))),
    wheelGestures && import('embla-carousel-wheel-gestures').then(plugin => plugin.WheelGesturesPlugin(optionsOf(wheelGestures))),
  ]);
  return plugins.filter(plugin => typeof plugin === 'object');
}
