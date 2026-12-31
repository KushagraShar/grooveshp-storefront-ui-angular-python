import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { reactiveState } from '@core/reactivity';
import * as z from 'zod';
import { UiAuthForm } from '../../app/ui/auth-form/auth-form';
import { UiButton } from '../../app/ui/button/button';
import { UiCheckboxGroup } from '../../app/ui/checkbox-group/checkbox-group';
import { UiCheckbox } from '../../app/ui/checkbox/checkbox';
import type { FormError } from '../../app/ui/core/form-field';
import { UiSlot } from '../../app/ui/core/slot';
import { UiFormField } from '../../app/ui/form-field/form-field';
import type { FormErrorEvent, FormSubmitEvent } from '../../app/ui/form/form-validation';
import { UiForm } from '../../app/ui/form/form';
import { UiInputNumber } from '../../app/ui/input-number/input-number';
import { UiInput } from '../../app/ui/input/input';
import { UiPinInput } from '../../app/ui/pin-input/pin-input';
import { UiRadioGroup } from '../../app/ui/radio-group/radio-group';
import { UiTextarea } from '../../app/ui/textarea/textarea';
import { showGallery } from './harness';

const schema = z.object({
  email: z.email('Not an address'),
  phone: z.string().optional(),
  amount: z.number('How many?').min(2, 'At least two'),
  note: z.string().trim().min(3, 'Too short'),
  address: z.object({ city: z.string().min(1, 'Which city?') }),
  terms: z.literal(true, 'Agree first'),
  way: z.enum(['post', 'locker'], 'Choose one'),
});
type Order = z.input<typeof schema>;

@Component({
  selector: 'gallery-forms',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    UiAuthForm, UiButton, UiCheckbox, UiCheckboxGroup, UiForm, UiFormField, UiInput, UiInputNumber, UiPinInput, UiRadioGroup, UiSlot, UiTextarea,
  ],
  host: { 'data-host': '' },
  template: `
    <main class="grid gap-10 p-6 md:grid-cols-2">
      <ui-form id="order" class="contents" rootClass="space-y-4" [rootAttrs]="{ novalidate: '' }" [schema]="schema" [state]="order" [validate]="check" [handleSubmit]="save" (errored)="onError($event)">
        <ui-form-field label="Email" name="email" description="Where the receipt goes" hint="Optional" [required]="true">
          <ui-input type="email" autocomplete="email" rootClass="w-full" icon="i-lucide-mail" [(modelValue)]="order.email" />
        </ui-form-field>
        <ui-form-field label="Phone" name="phone" help="Ten digits">
          <ui-input rootClass="w-full" [modelModifiers]="{ trim: true, optional: true }" [(modelValue)]="order.phone" />
        </ui-form-field>
        <ui-form-field label="Amount" name="amount">
          <ui-input-number rootClass="w-full" [modelValue]="order.amount" (modelValueChange)="order.amount = $event!" />
        </ui-form-field>
        <ui-form-field label="Note" name="note">
          <ui-textarea rootClass="w-full" [autoresize]="true" [rows]="2" [maxrows]="5" [(modelValue)]="order.note" />
        </ui-form-field>
        <ui-form-field label="City" name="address.city"><ui-input rootClass="w-full" [(modelValue)]="order.address.city" /></ui-form-field>
        <ui-form-field label="Way" name="way">
          <ui-radio-group legend="Way of sending" [items]="ways" [modelValue]="order.way" (modelValueChange)="setWay($event)" />
        </ui-form-field>
        <ui-form-field name="terms">
          <ui-checkbox label="I agree" description="To all of it" [modelValue]="order.terms" (modelValueChange)="setTerms($event)" />
        </ui-form-field>
        <ui-button type="submit" label="Send" [loadingAuto]="true" [rootAttrs]="{ id: 'send' }" />
        <ui-button label="Server says no" color="neutral" variant="outline" [rootAttrs]="{ id: 'refuse' }" (click)="refuse()" />
        <output id="told" class="block text-sm">{{ told() }}</output>
      </ui-form>

      <div class="space-y-6">
        <ui-auth-form #auth [schema]="authSchema" [fields]="authFields" [loading]="isBusy()" [submit]="{ label: 'Send a code', icon: 'i-heroicons-paper-airplane', size: 'lg', color: 'neutral', variant: 'subtle' }" (submitted)="onAuth($event)">
          <ng-template uiSlot="validation"><p id="between">Between</p></ng-template>
          <ng-template uiSlot="footer">No account?</ng-template>
        </ui-auth-form>
        <output id="auth-told" class="block text-sm">{{ authTold() }}</output>

        <ui-form-field label="Code" [error]="codeError()" [required]="true">
          <ui-pin-input type="number" [otp]="true" [length]="6" size="xl" placeholder="○" [modelValue]="code()" (modelValueChange)="code.set($event)" />
        </ui-form-field>
        <ui-form-field label="Side by side" orientation="horizontal" description="A description" size="xs"><ui-input placeholder="Small" /></ui-form-field>
        <ui-checkbox-group legend="Interests" [items]="interests" [(modelValue)]="chosen" color="secondary" />
        <ui-radio-group variant="card" orientation="horizontal" indicator="hidden" [items]="cards" defaultValue="b" [rootAttrs]="{ id: 'cards' }" />
        <ui-radio-group variant="table" [items]="cards" [rootAttrs]="{ id: 'table' }" />
      </div>
    </main>
  `,
})
class FormsPage {
  protected readonly schema = schema;
  protected readonly order = reactiveState<Order>({
    email: '', phone: undefined, amount: 1, note: '', address: { city: '' }, terms: false as unknown as true, way: '' as Order['way'],
  });
  protected readonly ways = [{ label: 'Post', value: 'post', description: 'In three days' }, { label: 'Locker', value: 'locker' }, { label: 'Pigeon', value: 'pigeon', disabled: true }];
  protected readonly cards = [
    { label: 'First', value: 'a', icon: 'i-lucide-truck', description: 'The first card' }, { label: 'Second', value: 'b', icon: 'i-lucide-store' }, { label: 'Third', value: 'c' },
  ];
  protected readonly interests = ['Shoes', { label: 'Hats', value: 'hats', description: 'All kinds' }, { label: 'Gloves', value: 'gloves', disabled: true }];
  protected readonly chosen = signal<string[]>(['hats']);
  protected readonly told = signal('');
  protected readonly form = viewChild.required<UiForm<typeof schema, Order>>(UiForm);

  protected readonly authSchema = z.object({ email: z.email('Not an address') });
  protected readonly authFields = [{ name: 'email', type: 'email', label: 'Your email', placeholder: 'example@email.com', required: true }];
  protected readonly authTold = signal('');
  protected readonly isBusy = signal(false);
  protected readonly code = signal<(number | undefined)[]>([]);
  protected readonly codeError = signal<string | undefined>(undefined);

  protected readonly check = (state: Order): FormError[] => (state.phone && !/^\d{10}$/.test(state.phone) ? [{ name: 'phone', message: 'Not ten digits' }] : []);

  protected readonly save = async (event: FormSubmitEvent<z.output<typeof schema>>): Promise<void> => {
    this.told.set('saving');
    await new Promise(resolve => setTimeout(resolve, 400));
    this.told.set(`saved ${JSON.stringify(event.data)}`);
  };

  protected onError(event: FormErrorEvent): void {
    this.told.set(`errors ${event.errors.map(error => `${error.name}#${error.id ?? ''}`).join(' ')}`);
  }

  protected setWay(way: string): void {
    this.order.way = way as Order['way'];
  }

  protected setTerms(terms: unknown): void {
    this.order.terms = terms as true;
  }

  protected refuse(): void {
    this.form().setErrors([{ name: 'email', message: 'Taken already' }, { name: 'nowhere', message: 'Unknown' }]);
  }

  protected onAuth(event: FormSubmitEvent<{ email: string }>): void {
    this.authTold.set(`asked for ${event.data.email}`);
  }
}

showGallery(FormsPage);
