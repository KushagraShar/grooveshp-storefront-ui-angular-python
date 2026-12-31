import { booleanAttribute, Component, input, ViewEncapsulation } from '@angular/core';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';

const LOOKS = {
  ink: `
    min-h-[54px] rounded-full bg-(--fy-text) px-[26px] text-[16.5px]
    font-semibold text-(--fy-ground)
  `,
  text: `
    min-h-11 text-base font-bold text-(--fy-text) underline
    underline-offset-4
    hover:text-(--fy-eyebrow)
  `,
} as const;

@Component({
  selector: 'app-variants-ekfyseosfyteias-blog-link',
  imports: [LinkTo, UiIcon],
  host: { 'data-host': '' },
  // The colours of this design, for as long as one of its components is on the page.
  styleUrl: '../../../../../styles/tenants/ekfyseosfyteias.css',
  encapsulation: ViewEncapsulation.None,
  templateUrl: './link.html',
})
export class VariantsEkfyseosfyteiasBlogLink {
  /** Where it goes, already resolved in the page's language. */
  readonly to = input.required<string>();

  readonly look = input<'ink' | 'text', 'ink' | 'text' | undefined>('text', {
    transform: orDefault<'ink' | 'text'>('text'),
  });
  readonly arrow = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
  protected readonly LOOKS = LOOKS;
}
