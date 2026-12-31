/**
 * Whether an image source is served by the Media Stream service rather than by
 * `/_ipx`: a tenant's uploaded media (`media/<schema>/uploads/...`, the path Django's
 * `image_to_media_path` produces) or its static images. `/_ipx` serves the app's own
 * pictures only, so these 404 through it. `ImgWithFallback` picks the
 * provider by this.
 */
export function isMediaStreamSrc(src: string): boolean {
  return (
    /^\/?media\/[^/]+\/uploads(\/|$)/.test(src) || src.startsWith('static/images') || src.startsWith('/static/images')
  );
}
