import { defu } from 'defu';
import { hasProtocol, withLeadingSlash } from 'ufo';
import { ipx, mediaStream, none } from './providers';
import type { ImageModifiers, ImageProvider } from './providers';
import { IMAGE_SCREENS, imageSizes, parseSize } from './sizes';
import type { ImageSizes, ImageSizesInput } from './sizes';
import { useRuntimeConfig } from '../runtime-config';

export type ImageProviderName = 'ipx' | 'mediaStream' | 'none';

export interface ImageOptions {
  /** Who serves the picture: the storefront's own server (`ipx`) unless said otherwise. */
  provider?: ImageProviderName;
  modifiers?: ImageModifiers;
}

/** The address of a picture, as wide and in the format that is asked for. */
export interface ImageService {
  (src: string, modifiers?: ImageModifiers, options?: ImageOptions): string;
  /** `sizes`, `srcset` and `src` for an `<img>` that is not equally wide on every screen. */
  getSizes: (src: string, options: ImageOptions & Omit<ImageSizesInput, 'modifiers'>) => ImageSizes;
  readonly options: { readonly screens: typeof IMAGE_SCREENS };
}

export function createImageService(mediaStreamUrl: string | undefined): ImageService {
  const providers: Readonly<Record<ImageProviderName, ImageProvider>> = { ipx, mediaStream: mediaStream(mediaStreamUrl), none };

  const address = (src: string, modifiers: ImageModifiers = {}, options: ImageOptions = {}): string => {
    if (!src || src.startsWith('data:')) return src;
    const provider = providers[options.provider ?? 'ipx'];
    if (!provider) throw new Error(`Unknown provider: ${options.provider}`);
    // `defu` leaves out what is `undefined`, so a modifier not given falls back to the options'.
    const merged: ImageModifiers = defu(modifiers, options.modifiers);
    // A size that is no number (`auto`) comes out of `getSizes` as NaN and counts as not given.
    return provider(hasProtocol(src) ? src : withLeadingSlash(src), {
      ...merged,
      width: parseSize(merged.width || undefined),
      height: parseSize(merged.height || undefined),
    });
  };

  return Object.assign(address, {
    getSizes: (src: string, { sizes, densities, ...options }: ImageOptions & Omit<ImageSizesInput, 'modifiers'>) =>
      imageSizes({ modifiers: options.modifiers ?? {}, sizes, densities }, size => address(src, size, options)),
    options: { screens: IMAGE_SCREENS },
  });
}

/** Builds the addresses of resized pictures: `useImage()('/img/logo.png', { width: 320 })`. */
export function useImage(): ImageService {
  return createImageService(useRuntimeConfig().public.mediaStreamPath);
}
