import { computed } from '@angular/core';
import type { ResolvedAsset } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import type { ElementLook } from '@app/utils/element-types';
import { UI_BINDINGS } from '@app/utils/ui-components';
import { settingProps } from '@app/utils/ui-element';
import type { UiPart, UiPropsContext } from '@app/utils/ui-element';
import { uiElementProps } from '@app/utils/ui-element-props';
import type { UiDrawn } from '@app/utils/ui-element-props';
import { useBuilderMark } from './use-builder-mark';
import { useLinkTo } from './use-link-to';
import { useMediaStreamImage } from './use-media-stream-image';

/** An avatar's picture through Media Stream, as every other picture of a page is (`UiAvatar` alone would ask for the file as it is). */
const AVATAR_PICTURE = { img: ImgWithFallback };

/**
 * What a merchant set of an element as the props of its component, over the
 * look its section gives it (`uiElementProps`), and of an item of its lists as
 * the component takes that (`settingProps`).
 */
export function useElementProps(type: () => string, look: () => ElementLook | undefined) {
  const mark = useBuilderMark();
  const linkTo = useLinkTo();
  const image = useMediaStreamImage();
  const pictureUrl = (picture: ResolvedAsset, width: number) =>
    image(picture.path, { width, format: 'webp' }, { provider: 'mediaStream' });

  const context = computed((): UiPropsContext => {
    const { slots = {}, lists = [] } = UI_BINDINGS[type()]!;
    return {
      linkTo,
      pictureUrl,
      avatarPicture: AVATAR_PICTURE,
      slots: new Set([...Object.keys(slots), ...lists.map(({ prop }) => prop)]),
      avatarText: (item) => mark.textOf(item, '/avatar/text'),
    };
  });

  return {
    propsOf: (part: UiPart, drawn: UiDrawn): Record<string, unknown> => ({
      ...look(),
      ...uiElementProps(type(), part, context(), drawn),
    }),
    settingsOf: (item: UiPart): Record<string, unknown> => settingProps(type(), item, context()),
  };
}
