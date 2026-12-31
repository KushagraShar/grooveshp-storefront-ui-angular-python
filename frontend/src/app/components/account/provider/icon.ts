import { Component, computed, inject, input, signal } from '@angular/core';
import { watch } from '@core/reactivity';
import { trustedHtml } from '@core/trusted-html';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { IconRegistry } from '@ui/icon/icon-registry';
import { socialProviderIcon } from '@app/utils/social-providers';

/**
 * A social provider's brand mark. Drawn as inline SVG rather than a CSS
 * background: Google's "G" is multicolour artwork with a conic gradient in a
 * `foreignObject`, which WebKit does not paint in a background image. Until
 * the markup is there it is an icon like every other, of the same size.
 */
@Component({
  selector: 'app-account-provider-icon',
  host: { 'data-host': '' },
  template: `
    <span
      aria-hidden="true"
      [class]="classes()"
      [style.background]="artwork() && 'none'"
      [style.mask]="artwork() && 'none'"
      [innerHTML]="trustedHtml(artwork())"
    ></span>
  `,
})
export class AccountProviderIcon {
  readonly providerId = input.required<string>();
  readonly rootClass = input<ClassValue>();

  protected readonly trustedHtml = trustedHtml;

  private readonly icons = inject(IconRegistry);
  private readonly name = computed(() => socialProviderIcon(this.providerId()));
  protected readonly classes = computed(() => cx(this.icons.use(this.name()), this.rootClass()));
  protected readonly artwork = signal<string | undefined>(undefined);

  constructor() {
    watch(
      this.name,
      async (name) => {
        const markup = await this.icons.markup(name);
        if (this.name() === name) this.artwork.set(markup);
      },
      { immediate: true },
    );
  }
}
