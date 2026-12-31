import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { UiPrimitive, resolveAs } from '../core/primitive';
import type { AsValue } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiMarquee } from '../marquee/marquee';
import theme from '../theme/page-logos';

/**
 * A row of logos under a title, that moves when `marquee` is on. The logos are the `default` template, since a moving row
 * draws them once for each of its copies (`index`).
 */
@Component({
  selector: 'ui-page-logos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiPrimitive],
  host: { 'data-host': '' },
  template: `
    <ui-primitive [as]="tags().root" [rootClass]="styles().root({ class: [ui()?.['root'], rootClass()] })" [rootAttrs]="{ 'data-slot': 'root', ...rootAttrs() }">
      @if (title()) {
        <ui-primitive [as]="tags().title" [rootClass]="styles().title({ class: ui()?.['title'] })" [rootAttrs]="{ 'data-slot': 'title' }">{{ title() }}</ui-primitive>
      }
      @if (marquee(); as options) {
        <ng-container
          [uiDynamic]="Marquee"
          [uiDynamicProps]="{ ...(options === true ? {} : options), 'data-slot': 'logos', class: styles().logos({ class: ui()?.['logos'], marquee: true }) }"
          [uiDynamicSlots]="slots()"
        />
      } @else {
        <div data-slot="logos" [class]="styles().logos({ class: ui()?.['logos'] })">
          <ng-container [ngTemplateOutlet]="slots()['default'] ?? null" [ngTemplateOutletContext]="{ index: 0 }" />
        </div>
      }
    </ui-primitive>
  `,
})
export class UiPageLogos {
  protected readonly Marquee = UiMarquee;

  readonly as = input<AsValue>();
  readonly title = input<string>();
  /** Whether the row moves, or the props of the moving row. */
  readonly marquee = input<boolean | Readonly<Record<string, unknown>>>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'div', title: 'h2' }));
  protected readonly styles = componentTheme('pageLogos', theme);
}
