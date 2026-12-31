import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { onDestroy } from '@core/lifecycle';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { controlValue } from '../core/control-value';
import { clamp } from '../core/numbers';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/color-picker';
import { toHex, toHsv } from './hsv';
import type { Hsv } from './hsv';

/** While a thumb is dragged the model gets a colour at most this often, in ms. */
const TELL_INTERVAL = 50;

/** A field of the shades of a colour, and a track of all hues. The model is a hex colour, `#RRGGBB`. */
@Component({
  selector: 'ui-color-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: `
    <div data-slot="root" [class]="styles().root({ class: [ui()?.['root'], rootClass()] })" [uiAttrs]="rootAttrs()">
      <div data-slot="picker" [class]="styles().picker({ class: ui()?.['picker'] })">
        <div
          data-slot="selector"
          [class]="styles().selector({ class: ui()?.['selector'] })"
          [style.background-color]="hue()"
          (pointerdown)="grab($event)"
          (pointermove)="moveShade($event)"
          (pointerup)="release()"
          (pointercancel)="release()"
        >
          <div data-slot="selectorBackground" class="shades" [class]="styles().selectorBackground({ class: ui()?.['selectorBackground'] })">
            <div
              data-slot="selectorThumb"
              [class]="styles().selectorThumb({ class: ui()?.['selectorThumb'] })"
              [style.background-color]="color()"
              [style.left.%]="hsv().s"
              [style.top.%]="100 - hsv().v"
            ></div>
          </div>
        </div>
        <div
          data-slot="track"
          class="hues"
          [class]="styles().track({ class: ui()?.['track'] })"
          (pointerdown)="grab($event)"
          (pointermove)="moveHue($event)"
          (pointerup)="release()"
          (pointercancel)="release()"
        >
          <div
            data-slot="trackThumb"
            [class]="styles().trackThumb({ class: ui()?.['trackThumb'] })"
            [style.background-color]="hue()"
            [style.top.%]="hsv().h / 3.6"
          ></div>
        </div>
      </div>
    </div>
  `,
  styles: `
    .shades {
      background-image: linear-gradient(0deg, #000 0, transparent), linear-gradient(90deg, #fff 0, hsla(0, 0%, 100%, 0));
    }

    .hues {
      background-image: linear-gradient(0deg, red, #f0f 17%, #00f 33%, #0ff 50%, #0f0 67%, #ff0 83%, red);
    }
  `,
})
export class UiColorPicker {
  readonly size = input<string>();
  readonly modelValue = input<string>();
  readonly modelValueChange = output<string>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly model = controlValue<string | undefined>(this.modelValue, this.modelValueChange, () => undefined);
  protected readonly color = computed(() => this.model() || '#FFFFFF');
  private readonly isHeld = signal(false);
  /**
   * Where the thumbs stand. They stay when the model has their very colour: grey has no hue and black no shade, so a
   * thumb would jump. While they are held they go before the model, which may come later.
   */
  protected readonly hsv = linkedSignal<string, Hsv>({
    source: this.color,
    computation: (color, before) => (before && (this.isHeld() || toHex(before.value) === color.toUpperCase()) ? before.value : toHsv(color)),
  });
  protected readonly hue = computed(() => toHex({ h: this.hsv().h, s: 100, v: 100 }));

  protected readonly styles = componentTheme('colorPicker', theme, () => ({ size: this.size() }));

  private lastTold = 0;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    onDestroy(() => clearTimeout(this.timer));
  }

  protected grab(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.isHeld.set(true);
    if ((event.currentTarget as HTMLElement).dataset['slot'] === 'track') this.moveHue(event);
    else this.moveShade(event);
  }

  protected moveShade(event: PointerEvent): void {
    const { x, y } = percentOf(event);
    this.move({ s: x, v: 100 - y });
  }

  protected moveHue(event: PointerEvent): void {
    this.move({ h: percentOf(event).y * 3.6 });
  }

  protected release(): void {
    if (!this.isHeld()) return;
    this.tell();
    this.isHeld.set(false);
  }

  private move(change: Partial<Hsv>): void {
    if (!this.isHeld()) return;
    this.hsv.update(held => ({ ...held, ...change }));
    clearTimeout(this.timer);
    const wait = this.lastTold + TELL_INTERVAL - performance.now();
    if (wait <= 0) this.tell();
    else this.timer = setTimeout(() => this.tell(), wait);
  }

  private tell(): void {
    clearTimeout(this.timer);
    this.lastTold = performance.now();
    this.model.set(toHex(this.hsv()));
  }
}

/** Where a pointer is in the element it was pressed on, in percent of its size. */
function percentOf({ currentTarget, clientX, clientY }: PointerEvent): { x: number; y: number } {
  const { left, top, width, height } = (currentTarget as HTMLElement).getBoundingClientRect();
  return { x: clamp(((clientX - left) / width) * 100, 0, 100), y: clamp(((clientY - top) / height) * 100, 0, 100) };
}
