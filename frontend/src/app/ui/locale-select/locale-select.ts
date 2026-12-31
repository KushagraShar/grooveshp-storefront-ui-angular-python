import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { UiSlot } from '../core/slot';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiSelectMenu } from '../select-menu/select-menu';

export interface Locale {
  code: string;
  name?: string;
}

/** The country whose flag stands for a language that is not called after one. */
const COUNTRIES: Readonly<Record<string, string>> = { el: 'gr', en: 'us' };
/** From a letter to the "regional indicator" two of which make a flag. */
const TO_INDICATOR = 0x1F1E6 - 'A'.charCodeAt(0);

function flagOf(code: string): string {
  const { language, region } = new Intl.Locale(code);
  const country = region ?? COUNTRIES[language] ?? language;
  return [...country.toUpperCase()].map(letter => String.fromCodePoint(TO_INDICATOR + letter.charCodeAt(0))).join('');
}

/** Lets the visitor choose the language of the page. */
@Component({
  selector: 'ui-locale-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiSelectMenu, UiSlot],
  host: { 'data-host': '' },
  template: `
    <ui-select-menu
      valueKey="code"
      labelKey="name"
      [items]="locales()"
      [modelValue]="modelValue()"
      [searchInput]="false"
      [color]="color()"
      [variant]="variant()"
      [size]="size()"
      [rootClass]="rootClass()"
      [rootAttrs]="rootAttrs()"
      [ui]="ui()"
      (modelValueChange)="modelValueChange.emit($event)"
    >
      <ng-template uiSlot="leading"><span class="size-5 text-center">{{ flagOf(modelValue()) }}</span></ng-template>
      <ng-template uiSlot="item-leading" let-item="item"><span class="size-5 text-center">{{ flagOf(item.code) }}</span></ng-template>
    </ui-select-menu>
  `,
})
export class UiLocaleSelect {
  readonly modelValue = input.required<string>();
  readonly modelValueChange = output<string>();
  readonly locales = input<readonly Locale[]>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly ui = input<UiOverrides>();

  protected readonly flagOf = flagOf;
}
