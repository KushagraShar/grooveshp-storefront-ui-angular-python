import { encodeParam, encodePath, hasProtocol, joinURL } from 'ufo';
import { buildMediaStreamImageUrl } from '@shared/utils/media-stream';

/** What is asked of a picture. A provider may know others than the ones named here. */
export interface ImageModifiers {
  width?: number | string;
  height?: number | string;
  fit?: string;
  format?: string;
  quality?: number | string;
  background?: string;
  /** Of the Media Stream service: the part of the picture a crop keeps. */
  position?: string;
  /** Of the Media Stream service: how much of a flat border it cuts off. */
  trimThreshold?: number | string;
  [name: string]: unknown;
}

/** Gives the address of a picture as `modifiers` ask for it. */
export type ImageProvider = (src: string, modifiers: ImageModifiers) => string;

/** How the ipx service writes a modifier; any other keeps its own name. */
const IPX_KEYS: Readonly<Record<string, string>> = {
  format: 'f',
  width: 'w',
  height: 'h',
  resize: 's',
  quality: 'q',
  background: 'b',
  position: 'pos',
};

/** The storefront's own files, resized by its server: `/_ipx/w_320&f_webp/img/logo.png`. */
export const ipx: ImageProvider = (src, modifiers) => {
  // It serves no other host's pictures.
  if (hasProtocol(src)) return src;
  const { width, height, ...rest } = modifiers;
  const operations = width && height ? { ...rest, resize: `${width}x${height}` } : modifiers;
  const params = Object.entries(operations)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => `${encodeParam(IPX_KEYS[name] ?? name)}_${encodeParam(String(value))}`)
    .join('&');
  return joinURL('/_ipx', params || '_', encodePath(src));
};

/** Leaves the address alone: a vector logo stays crisp instead of becoming a tiny bitmap. */
export const none: ImageProvider = src => src;

const MEDIA_STREAM_POSITIONS: ReadonlySet<string> = new Set([
  'center', 'left', 'right', 'top', 'bottom', 'west', 'east', 'north', 'south', 'northwest', 'northeast', 'southwest', 'southeast',
  'entropy', 'attention',
]);

function mediaStreamPosition(position: string | undefined): string {
  if (position === 'centre') return 'center';
  return position && MEDIA_STREAM_POSITIONS.has(position) ? position : 'entropy';
}

/**
 * The Media Stream service, which serves what merchants upload.
 *
 * `baseUrl` is the platform's address of the service. A caller that wants the store's own (`useMediaStreamImage`,
 * `ImgWithFallback`) hands over a `src` that has it already, and such a one keeps its origin.
 */
export function mediaStream(baseUrl: string | undefined): ImageProvider {
  return (src, modifiers) => {
    const base = hasProtocol(src) ? '' : (baseUrl ?? '');
    if (!base && !hasProtocol(src)) {
      throw new Error('Media Stream base URL is not configured. Set NUXT_PUBLIC_MEDIA_STREAM_PATH in your environment.');
    }
    return buildMediaStreamImageUrl(base, src, {
      width: modifiers.width || 100,
      height: modifiers.height || 100,
      fit: modifiers.fit || 'contain',
      position: mediaStreamPosition(modifiers.position),
      background: modifiers.background ?? 'transparent',
      // No trim unless asked: it makes the service decode the source at full size, and against the default transparent
      // background it never took anything off a photo.
      trimThreshold: modifiers.trimThreshold ?? 0,
      // Of WebP, JPEG and PNG. AVIF's is chosen by the URL builder.
      quality: modifiers.quality || 80,
      format: modifiers.format || 'avif',
    });
  };
}
