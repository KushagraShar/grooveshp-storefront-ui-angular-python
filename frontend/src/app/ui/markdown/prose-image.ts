import { ChangeDetectionStrategy, Component, ElementRef, input, signal, viewChild } from '@angular/core';
import { nextRender, onDestroy, onMounted } from '@core/lifecycle';
import type { RootAttrs } from '../core/attrs';
import { listen, runAll } from '../core/overlay/dom';
import { UiPortal } from '../core/overlay/portal';
import { componentTheme } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiImage } from '../image/image';
import theme from '../theme/prose/img';

/** How a picture flies between its place in the text and the middle of the screen: a spring that barely overshoots. */
const FLIGHT: KeyframeAnimationOptions = {
  duration: 500,
  easing: 'linear(0, 0.14, 0.41, 0.67, 0.86, 0.96, 1.01, 1.02, 1.02, 1.01, 1)',
};
const FADE: KeyframeAnimationOptions = { duration: 300, easing: 'ease-out', fill: 'forwards' };

/** Moves an element from where another one stood to its own place. */
function fly(element: HTMLElement, from: DOMRect): Animation {
  const to = element.getBoundingClientRect();
  const x = from.x + from.width / 2 - (to.x + to.width / 2);
  const y = from.y + from.height / 2 - (to.y + to.height / 2);
  return element.animate([{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transform: 'none' }], FLIGHT);
}

/** A picture in a text. A click shows it as large as the screen allows; another click, Escape or scrolling puts it back. */
@Component({
  selector: 'ui-prose-image',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiImage, UiPortal],
  host: { 'data-host': '' },
  template: `
    <ui-image
      #inText [src]="src()" [width]="width()" [height]="height()" [rootClass]="styles().base({ class: rootClass() })"
      [rootAttrs]="{ alt: alt(), 'aria-haspopup': 'dialog', 'aria-expanded': isOpen(), 'data-state': isOpen() ? 'open' : 'closed', onClick: open, ...rootAttrs() }"
    />
    @if (isPresent()) {
      <ng-template uiPortal>
        <div #overlay [class]="styles().overlay()"></div>
        @if (isOpen()) {
          <div [class]="styles().content()" (click)="close()">
            <ui-image #zoomed [src]="src()" [rootClass]="styles().zoomedImage()" [rootAttrs]="{ alt: alt(), ...rootAttrs() }" />
          </div>
        }
      </ng-template>
    }
  `,
})
export class ProseImage {
  readonly src = input<string>();
  readonly alt = input<string>();
  readonly width = input<string | number>();
  readonly height = input<string | number>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly isOpen = signal(false);
  /** Open, or fading out. */
  protected readonly isPresent = signal(false);
  protected readonly styles = componentTheme('prose.img', theme, () => ({ zoom: true, open: this.isOpen(), width: !!this.width() }));

  private readonly inText = viewChild.required<UiImage>('inText');
  private readonly zoomed = viewChild<UiImage>('zoomed');
  private readonly overlay = viewChild<ElementRef<HTMLElement>>('overlay');

  constructor() {
    let listeners: (() => void)[] = [];
    onMounted(() => {
      listeners = [
        listen(window, 'scroll', () => void this.close()),
        listen(window, 'keydown', ({ key }) => { if (key === 'Escape') void this.close(); }),
      ];
    });
    onDestroy(() => runAll(listeners));
  }

  protected readonly open = async (): Promise<void> => {
    if (this.isOpen()) return;
    this.isPresent.set(true);
    this.isOpen.set(true);
    await nextRender();
    const picture = this.inText().element();
    const zoomed = this.zoomed()?.element();
    if (!zoomed) return;
    this.overlay()?.nativeElement.animate([{ opacity: 0 }, { opacity: 1 }], FADE);
    picture.style.visibility = 'hidden';
    fly(zoomed, picture.getBoundingClientRect());
  };

  protected async close(): Promise<void> {
    const from = this.zoomed()?.element().getBoundingClientRect();
    if (!this.isOpen() || !from) return;
    this.isOpen.set(false);
    const picture = this.inText().element();
    picture.style.visibility = '';
    fly(picture, from);
    await this.overlay()?.nativeElement.animate([{ opacity: 1 }, { opacity: 0 }], FADE).finished;
    // It may have been opened again while it was fading.
    if (!this.isOpen()) this.isPresent.set(false);
  }
}
