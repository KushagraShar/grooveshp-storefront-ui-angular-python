import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiButton } from '../../app/ui/button/button';
import { UiSlot } from '../../app/ui/core/slot';
import { UiFieldGroup } from '../../app/ui/field-group/field-group';
import { UiFormField } from '../../app/ui/form-field/form-field';
import { UiInput } from '../../app/ui/input/input';
import { UiModal } from '../../app/ui/modal/modal';
import { UiSelect } from '../../app/ui/select/select';
import { UiSelectMenu } from '../../app/ui/select-menu/select-menu';
import { showGallery } from './harness';

@Component({
  selector: 'gallery-selects',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiFieldGroup, UiFormField, UiInput, UiModal, UiSelect, UiSelectMenu, UiSlot],
  host: { 'data-host': '' },
  template: `
    <main class="min-h-[200vh] space-y-6 p-6">
      <div class="flex flex-wrap items-start gap-2">
        <ui-select [items]="sorts" valueKey="value" [modelValue]="sort()" (modelValueChange)="sort.set($event)" [rootAttrs]="{ id: 'sort' }" rootClass="w-48" />
        <ui-select [items]="kinds" valueKey="value" placeholder="Choose" [rootAttrs]="{ id: 'kinds' }" rootClass="w-48" (modelValueChange)="kind.set($event)" [modelValue]="kind()">
          <ng-template uiSlot="item-trailing" let-item="item"><span class="text-xs">{{ item.value }}</span></ng-template>
        </ui-select>
        <ui-select [items]="many" [modelValue]="number()" (modelValueChange)="number.set($event)" [rootAttrs]="{ id: 'many' }" />
        <ui-select [items]="sorts" placeholder="Not now" [disabled]="true" [rootAttrs]="{ id: 'disabled' }" />
        <ui-select icon="i-lucide-globe" size="xs" variant="ghost" [items]="['One', 'Two']" [rootAttrs]="{ id: 'ghost' }">
          <ng-template uiSlot="default" let-value="modelValue">Own {{ value }}</ng-template>
        </ui-select>
      </div>
      <form id="form" class="flex flex-wrap items-start gap-2" (submit)="$event.preventDefault()">
        <ui-form-field label="Country" name="country" [required]="true">
          <ui-select name="country" [items]="countries" valueKey="code" labelKey="name" [modelValue]="country()" (modelValueChange)="country.set($event)" [required]="true" />
        </ui-form-field>
        <ui-form-field label="Region" name="region">
          <ui-select-menu name="region" [items]="countries" valueKey="code" labelKey="name" [modelValue]="region()" (modelValueChange)="region.set($event)" />
        </ui-form-field>
      </form>
      <div class="flex flex-wrap items-start gap-2">
        <ui-select-menu [items]="countries" labelKey="name" [filterFields]="['name', 'code']" by="code" [clear]="true" placeholder="Search a country" icon="i-lucide-globe"
          [modelValue]="found()" (modelValueChange)="found.set($event)" [rootAttrs]="{ id: 'menu' }" rootClass="w-56" [searchInput]="{ placeholder: 'Name or code', icon: 'i-lucide-search' }">
          <ng-template uiSlot="item-leading" let-item="item"><span class="flag">{{ item.code }}</span></ng-template>
        </ui-select-menu>
        <ui-select-menu [items]="countries" labelKey="name" valueKey="code" [searchInput]="false" [modelValue]="region()" (modelValueChange)="region.set($event)" [rootAttrs]="{ id: 'plain' }" rootClass="w-40" />
        <ui-select-menu [items]="lots" [virtualize]="true" [modelValue]="lot()" (modelValueChange)="lot.set($event)" [rootAttrs]="{ id: 'lots' }" rootClass="w-40" />
        <ui-select-menu [items]="remote()" valueKey="id" [ignoreFilter]="true" [(searchTerm)]="asked" [rootAttrs]="{ id: 'remote' }" rootClass="w-40" placeholder="Remote">
          <ng-template uiSlot="empty" let-term="searchTerm"><span id="none">Nothing for "{{ term }}"</span></ng-template>
        </ui-select-menu>
        <ui-select-menu [items]="grouped" valueKey="value" placeholder="Groups" [rootAttrs]="{ id: 'groups' }" rootClass="w-40" />
        <ui-field-group>
          <ui-select-menu [items]="countries" labelKey="name" valueKey="code" [modelValue]="region()" (modelValueChange)="region.set($event)" [rootAttrs]="{ id: 'joined' }" />
          <ui-input placeholder="Phone" />
        </ui-field-group>
      </div>
      <ui-modal title="In a modal">
        <ui-button label="Modal" [rootAttrs]="{ id: 'modal' }" />
        <ng-template uiSlot="body">
          <div class="flex gap-2">
            <ui-select [items]="sorts" valueKey="value" [modelValue]="sort()" (modelValueChange)="sort.set($event)" [rootAttrs]="{ id: 'inner' }" />
            <ui-select-menu [items]="countries" labelKey="name" valueKey="code" [modelValue]="region()" (modelValueChange)="region.set($event)" [rootAttrs]="{ id: 'inner-menu' }" />
          </div>
        </ng-template>
      </ui-modal>
      <output id="log">{{ log() }}</output>
    </main>
  `,
})
class SelectsPage {
  protected readonly sorts = [{ label: 'Newest', value: 'new' }, { label: 'Price up', value: 'up' }, { label: 'Price down', value: 'down' }, { label: 'Name', value: 'name' }];
  protected readonly sort = signal<unknown>('up');
  protected readonly kinds = [
    { label: 'Fruit', type: 'label' }, { label: 'Apple', value: 'apple', icon: 'i-lucide-apple', description: 'Red' }, { label: 'Banana', value: 'banana', icon: 'i-lucide-banana', disabled: true },
    { type: 'separator' }, { label: 'Carrot', value: 'carrot', icon: 'i-lucide-carrot' },
  ];
  protected readonly kind = signal<unknown>(undefined);
  protected readonly many = Array.from({ length: 80 }, (_, index) => index);
  protected readonly number = signal<unknown>(60);
  protected readonly countries = [
    { name: 'Greece', code: 'GR' }, { name: 'Germany', code: 'DE' }, { name: 'Ελλάδα', code: 'EL' }, { name: 'Österreich', code: 'AT' },
    { name: 'Portugal', code: 'PT' }, { name: 'Montenegro', code: 'ME' }, { name: 'Αγγλία', code: 'EN' },
  ];
  protected readonly country = signal<unknown>(undefined);
  protected readonly region = signal<unknown>('GR');
  protected readonly found = signal<unknown>(undefined);
  protected readonly lots = Array.from({ length: 900 }, (_, index) => `Line ${index + 1}`);
  protected readonly lot = signal<unknown>('Line 500');
  protected readonly asked = signal('');
  protected readonly remote = computed(() => this.asked() === 'none' ? [] : [{ id: 1, label: `First of ${this.asked()}` }, { id: 2, label: `Second of ${this.asked()}` }]);
  protected readonly grouped = [
    [{ label: 'Greek', type: 'label' }, { label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }],
    [{ label: 'Latin', type: 'label' }, { label: 'Aleph', value: 'c' }, { label: 'Gimel', value: 'd', disabled: true }],
  ];
  protected readonly log = computed(() => JSON.stringify({
    sort: this.sort(), kind: this.kind(), number: this.number(), country: this.country(), region: this.region(), found: this.found(), lot: this.lot(), asked: this.asked(),
  }));
}

showGallery(SelectsPage);
