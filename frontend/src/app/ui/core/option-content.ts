import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiAvatar } from '../avatar/avatar';
import { UiIcon } from '../icon/icon';
import { UiDynamic } from './dynamic';
import type { DrawnItem } from './select-items';
import type { SlotMap } from './slot';
import type { UiOverrides } from './theme';
import type { SlotClass } from './tv';

type OptionStyles = Record<
  'itemLeadingIcon' | 'itemLeadingAvatar' | 'itemLeadingAvatarSize' | 'itemWrapper' | 'itemLabel' | 'itemDescription' | 'itemTrailing' | 'itemTrailingIcon',
  SlotClass
>;

/** What one line of a select shows: its icon or picture, its words, and a tick when it is the chosen one. */
@Component({
  selector: 'ui-option-content',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiIcon],
  host: { 'data-host': '' },
  template: `
    @let context = this.context();
    @if (slots()['item']; as own) {
      <ng-container [ngTemplateOutlet]="own" [ngTemplateOutletContext]="context" />
    } @else {
      @if (slots()['item-leading']; as leading) {
        <ng-container [ngTemplateOutlet]="leading" [ngTemplateOutletContext]="context" />
      } @else if (option()?.icon; as name) {
        <ui-icon [name]="name" [rootClass]="styles().itemLeadingIcon(classes('itemLeadingIcon'))" [rootAttrs]="{ 'data-slot': 'itemLeadingIcon' }" />
      } @else if (option()?.avatar; as avatar) {
        <ng-container
          [uiDynamic]="Avatar"
          [uiDynamicProps]="{
            size: option()?.ui?.['itemLeadingAvatarSize'] || ui()?.['itemLeadingAvatarSize'] || styles().itemLeadingAvatarSize(),
            ...avatar,
            'data-slot': 'itemLeadingAvatar',
            class: [avatar.class, styles().itemLeadingAvatar(classes('itemLeadingAvatar'))],
          }"
        />
      }
      <span data-slot="itemWrapper" [class]="styles().itemWrapper(classes('itemWrapper'))">
        <span data-slot="itemLabel" [id]="labelId()" [class]="styles().itemLabel(classes('itemLabel'))">
          @if (slots()['item-label']; as own) {
            <ng-container [ngTemplateOutlet]="own" [ngTemplateOutletContext]="context" />
          } @else {
            {{ item().label }}
          }
        </span>
        @if (option() && (item().description || slots()['item-description'])) {
          <span data-slot="itemDescription" [class]="styles().itemDescription(classes('itemDescription'))">
            @if (slots()['item-description']; as own) {
              <ng-container [ngTemplateOutlet]="own" [ngTemplateOutletContext]="context" />
            } @else {
              {{ item().description }}
            }
          </span>
        }
      </span>
      <span data-slot="itemTrailing" [class]="styles().itemTrailing(classes('itemTrailing'))">
        <ng-container [ngTemplateOutlet]="slots()['item-trailing'] ?? null" [ngTemplateOutletContext]="context" />
        @if (selected()) {
          <ui-icon [name]="icons['check']" [rootClass]="styles().itemTrailingIcon(classes('itemTrailingIcon'))" [rootAttrs]="{ 'data-slot': 'itemTrailingIcon' }" />
        }
      </span>
    }
  `,
})
export class UiOptionContent {
  protected readonly icons = useAppConfig().ui.icons;
  protected readonly Avatar = UiAvatar;

  readonly item = input.required<DrawnItem>();
  readonly index = input.required<number>();
  readonly labelId = input.required<string>();
  readonly selected = input.required<boolean>();
  readonly styles = input.required<OptionStyles>();
  readonly ui = input<UiOverrides>();
  readonly slots = input.required<SlotMap>();

  protected readonly option = computed(() => this.item().option);
  protected readonly context = computed(() => ({ item: this.item().item, index: this.index(), ui: this.styles() }));

  protected classes(part: string) {
    return { class: [this.ui()?.[part], this.option()?.ui?.[part]] };
  }
}
