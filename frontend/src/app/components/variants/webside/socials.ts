import { Component, input } from '@angular/core';
import { UiButton } from '@ui/button/button';
import type { ButtonOptions } from '@ui/button/button';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { useStoreSocials } from '@app/composables/use-store-socials';
import type { SocialNetwork } from '@app/composables/use-store-socials';

/**
 * The store's networks in webside's order: LinkedIn last, as the store
 * asked.
 */
const ORDER = [
  'instagram',
  'tiktok',
  'reddit',
  'youtube',
  'pinterest',
  'facebook',
  'twitter',
  'discord',
  'linkedin',
] as const satisfies readonly SocialNetwork[];

/** Tailwind arbitrary-value hex — hover/focus color only. */
const BRAND_COLOR_CLASS: Record<SocialNetwork, string> = {
  instagram: 'hover:text-[#E4405F] focus-visible:text-[#E4405F]',
  tiktok: 'hover:text-[#010101] focus-visible:text-[#010101] dark:hover:text-white dark:focus-visible:text-white',
  reddit: 'hover:text-[#FF4500] focus-visible:text-[#FF4500]',
  youtube: 'hover:text-[#FF0000] focus-visible:text-[#FF0000]',
  pinterest: 'hover:text-[#E60023] focus-visible:text-[#E60023]',
  facebook: 'hover:text-[#1877F2] focus-visible:text-[#1877F2]',
  twitter: 'hover:text-[#010101] focus-visible:text-[#010101] dark:hover:text-white dark:focus-visible:text-white',
  discord: 'hover:text-[#5865F2] focus-visible:text-[#5865F2]',
  linkedin: 'hover:text-[#0A66C2] focus-visible:text-[#0A66C2]',
};

@Component({
  selector: 'app-webside-socials',
  imports: [UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './socials.html',
})
export class WebsideSocials {
  readonly buttonSize = input<ButtonOptions['size'], ButtonOptions['size'] | undefined>('md', {
    transform: orDefault<ButtonOptions['size']>('md'),
  });
  readonly iconClass = input<string, string | undefined>('text-3xl', { transform: orDefault<string>('text-3xl') });

  protected readonly cx = cx;
  protected readonly BRAND_COLOR_CLASS = BRAND_COLOR_CLASS;

  protected readonly storeSocials = useStoreSocials(ORDER);
}
