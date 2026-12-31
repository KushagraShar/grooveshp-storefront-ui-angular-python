import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { CalendarDate, CalendarDateTime } from '@internationalized/date';
import { UiButton } from '../../app/ui/button/button';
import { UiCalendar } from '../../app/ui/calendar/calendar';
import { UiColorPicker } from '../../app/ui/color-picker/color-picker';
import { UiSlot } from '../../app/ui/core/slot';
import { UiFieldGroup } from '../../app/ui/field-group/field-group';
import { UiFileUpload } from '../../app/ui/file-upload/file-upload';
import { UiFormField } from '../../app/ui/form-field/form-field';
import { UiInputDate } from '../../app/ui/input-date/input-date';
import { UiInputNumber } from '../../app/ui/input-number/input-number';
import { UiInputRating } from '../../app/ui/input-rating/input-rating';
import { UiInputTags } from '../../app/ui/input-tags/input-tags';
import { UiInput } from '../../app/ui/input/input';
import { UiPinInput } from '../../app/ui/pin-input/pin-input';
import { UiSlider } from '../../app/ui/slider/slider';
import { UiSwitch } from '../../app/ui/switch/switch';
import { showGallery } from './harness';

@Component({
  selector: 'gallery-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    UiButton, UiCalendar, UiColorPicker, UiFieldGroup, UiFileUpload, UiFormField, UiInput, UiInputDate, UiInputNumber, UiInputRating, UiInputTags, UiPinInput,
    UiSlider, UiSlot, UiSwitch,
  ],
  host: { 'data-host': '' },
  template: `
    <main class="grid items-start gap-8 p-6 md:grid-cols-3">
      <section class="space-y-4">
        <ui-switch label="Switch" description="On or off" [(modelValue)]="on" [id]="'switch'" />
        <ui-switch label="Off" [disabled]="true" size="xs" />
        <!-- Its caller refuses every change. -->
        <ui-switch label="Refused" [id]="'refused'" [modelValue]="false" />
        <ui-slider [min]="0" [max]="10" [step]="0.5" [modelValue]="level()" (modelValueChange)="level.set($event)" (changed)="settled.set(level())" [rootAttrs]="{ 'id': 'level', 'aria-label': 'Level' }" />
        <ui-slider [min]="0" [max]="200" [step]="10" color="secondary" [modelValue]="range()" (modelValueChange)="range.set($event)" [rootAttrs]="{ id: 'range' }" />
        <ui-slider [disabled]="true" [modelValue]="30" />
        <ui-input-number [min]="0" [max]="1500" [modelValue]="count()" (modelValueChange)="count.set($event)" [rootAttrs]="{ 'id': 'count', 'aria-label': 'Count' }" />
        <ui-input-number [min]="0" [step]="0.01" [formatOptions]="{ minimumFractionDigits: 2 }" [modelValue]="price()" (modelValueChange)="price.set($event)" [rootAttrs]="{ id: 'price' }" size="sm" />
        <ui-pin-input [modelValue]="pin()" (modelValueChange)="pin.set($event)" [rootAttrs]="{ id: 'pin' }" />
        <ui-pin-input type="number" [otp]="true" [length]="4" [modelValue]="otp()" (modelValueChange)="otp.set($event)" [rootAttrs]="{ id: 'otp' }" size="xl" placeholder="○" />
        <ui-field-group>
          <ui-input placeholder="Joined" /><ui-button label="Go" color="neutral" variant="outline" />
        </ui-field-group>
        <ui-input [modelValue]="lazy()" (modelValueChange)="lazy.set($event)" [modelModifiers]="{ lazy: true, trim: true, nullable: true }" [rootAttrs]="{ id: 'lazy' }" [loading]="true" />
      </section>
      <section class="space-y-4">
        <ui-input-rating [modelValue]="stars()" (modelValueChange)="stars.set($event)" [hoverable]="true" [clearable]="true" size="xl" color="warning" [rootAttrs]="{ 'id': 'stars', 'aria-label': 'Stars' }" />
        <ui-input-rating [step]="0.5" [modelValue]="halves()" (modelValueChange)="halves.set($event)" [hoverable]="true" color="warning" icon="i-heroicons-star-solid" size="xl" [rootAttrs]="{ id: 'halves' }" />
        <ui-input-rating [modelValue]="4" [readonly]="true" size="xs" icon="i-heroicons-star-solid" [rootAttrs]="{ id: 'read' }" />
        <ui-input-tags [modelValue]="tags()" (modelValueChange)="tags.set($event)" [max]="5" [maxLength]="12" [addOnPaste]="true" placeholder="Add one" rootClass="w-full" [rootAttrs]="{ id: 'tags' }" />
        <ui-file-upload accept="image/*,.txt" label="Drop a picture" description="PNG or JPG" [modelValue]="null" [reset]="true" (modelValueChange)="files.set($event?.name ?? 'none')" (reject)="rejected.set($event.length)" />
        <ui-file-upload [multiple]="true" icon="i-lucide-images" label="Several" [modelValue]="several()" (modelValueChange)="several.set($event)" />
        <ui-file-upload accept="image/png" [interactive]="false" [(modelValue)]="avatar">
          <ng-template uiSlot="default" let-open="open"><ui-button label="Choose" (click)="open()" [rootAttrs]="{ id: 'choose' }" /></ng-template>
        </ui-file-upload>
        <ui-color-picker [modelValue]="color()" (modelValueChange)="color.set($event)" rootClass="p-2" />
      </section>
      <section class="space-y-4">
        <ui-form-field label="Birthday" name="birthday">
          <ui-input-date icon="i-lucide-calendar" rootClass="w-full" [modelValue]="day()" (modelValueChange)="day.set($event)" [rootAttrs]="{ id: 'day' }" />
        </ui-form-field>
        <ui-input-date granularity="minute" locale="el" [minValue]="earliest" rootClass="w-full" [modelValue]="at()" (modelValueChange)="at.set($event)" [rootAttrs]="{ id: 'at' }" />
        <ui-input-date [readonly]="true" [modelValue]="day()" locale="en" />
        <ui-calendar color="secondary" rootClass="p-2" [modelValue]="day()" (modelValueChange)="day.set($event)" />
      </section>
      <pre id="state" class="break-all whitespace-pre-wrap md:col-span-3">{{ state() }}</pre>
    </main>
  `,
})
class ControlsPage {
  protected readonly on = signal(false);
  protected readonly level = signal(4);
  protected readonly settled = signal<number | undefined>(undefined);
  protected readonly range = signal<readonly number[]>([20, 120]);
  protected readonly count = signal<number | undefined>(5);
  protected readonly price = signal<number | undefined>(1.5);
  protected readonly pin = signal<(string | undefined)[]>([]);
  protected readonly otp = signal<(number | undefined)[]>([]);
  protected readonly lazy = signal<string | null>('');
  protected readonly stars = signal(3);
  protected readonly halves = signal(2.5);
  protected readonly tags = signal<readonly string[] | null>(['one', 'two']);
  protected readonly files = signal('');
  protected readonly several = signal<File[]>([]);
  protected readonly rejected = signal(0);
  protected readonly avatar = signal<File | null>(null);
  protected readonly color = signal('#3366CC');
  protected readonly day = signal<CalendarDate | undefined>(new CalendarDate(2024, 2, 29));
  protected readonly at = signal<CalendarDateTime | undefined>(undefined);
  protected readonly earliest = new CalendarDateTime(2026, 1, 1, 12);

  protected readonly state = computed(() => JSON.stringify({
    on: this.on(), level: this.level(), settled: this.settled(), range: this.range(), count: this.count(), price: this.price(), pin: this.pin(), otp: this.otp(),
    lazy: this.lazy(), stars: this.stars(), halves: this.halves(), tags: this.tags(), files: this.files(), several: this.several().map(file => file.name),
    rejected: this.rejected(), avatar: this.avatar()?.name, color: this.color(), day: this.day()?.toString(), at: this.at()?.toString(),
  }));
}

showGallery(ControlsPage);
