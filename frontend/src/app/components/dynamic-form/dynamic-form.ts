import { booleanAttribute, Component, computed, input, output, signal, viewChild } from '@angular/core';
import * as z from 'zod';
import { log } from '@core/log';
import { reactiveState, watchEffect } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiInputRating } from '@ui/input-rating/input-rating';
import { UiInput } from '@ui/input/input';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiSelect } from '@ui/select/select';
import type { StepperItem } from '@ui/stepper/stepper';
import { UiTextarea } from '@ui/textarea/textarea';
import { Steps } from '@app/components/steps';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type {
  DynamicFormChildElement,
  DynamicFormSchema,
  DynamicFormSchemaField,
  InferZodSchemaType,
} from '@app/types/form';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './dynamic-form.i18n';

// Select option interface
interface SelectOption {
  label: string;
  value: string | number | boolean;
  disabled?: boolean;
}

@Component({
  selector: 'app-dynamic-form',
  imports: [
    Steps,
    UiAttrs,
    UiButton,
    UiCheckbox,
    UiForm,
    UiFormField,
    UiInput,
    UiInputRating,
    UiRadioGroup,
    UiSelect,
    UiSlot,
    UiTextarea,
  ],
  host: { 'data-host': '' },
  templateUrl: './dynamic-form.html',
})
export class DynamicForm<T extends DynamicFormSchema> {
  readonly schema = input.required<T>();
  readonly buttonLabel = input<string, string | undefined>('Submit', { transform: orDefault<string>('Submit') });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly resetOnSubmit = input(false, { transform: booleanAttribute });

  readonly submitted = output<InferZodSchemaType<T>>();
  readonly selectMenuChange = output<{ target: string; value: any }>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly stepper = viewChild<Steps<StepperItem>>('stepperRef');
  private readonly form = viewChild<UiForm>('formRef');
  protected readonly i18n = useStoreI18n('components/DynamicForm/index', MESSAGES);

  // Create a combined Zod schema from all steps or fields
  protected readonly combinedSchema = computed(() => {
    if (this.schema().steps) {
      const schemaObject: Record<string, z.ZodType> = {};
      for (const step of this.schema().steps!) {
        for (const field of step.fields) {
          schemaObject[field.name] = field.rules;
        }
      }
      return z.object(schemaObject);
    }

    if (this.schema().fields) {
      const schemaObject: Record<string, z.ZodType> = {};
      for (const field of this.schema().fields!) {
        schemaObject[field.name] = field.rules;
      }
      return z.object(schemaObject);
    }

    return z.object({});
  });

  // Initialize form state with initial values
  readonly formState = reactiveState<Record<string, any>>({});
  private readonly initializedFields = new Set<string>();

  protected readonly currentStepIndex = signal(0);

  // Convert steps to stepper items
  protected readonly stepperItems = computed(() => {
    if (!this.schema().steps) {
      return [];
    }

    return this.schema().steps!.map((step, index: number): StepperItem => ({
      title: step.title,
      description: step.description,
      icon: step.icon,
      value: index,
    }));
  });

  // Get current step fields
  protected readonly currentStepFields = computed(() => {
    if (!this.schema().steps || this.currentStepIndex() >= this.schema().steps!.length) {
      return [];
    }
    return this.schema().steps![this.currentStepIndex()]?.fields;
  });

  constructor() {
    useKeepTypedBeforeHydration(this.formState);
    // Set initial values only once per field. Every field is a key of the state
    // from the start, so that what is typed before hydration is kept.
    watchEffect(() => {
      const allFields = this.schema().steps
        ? this.schema().steps!.flatMap((step) => step.fields)
        : this.schema().fields || [];

      for (const field of allFields) {
        // Only set initial value if field hasn't been initialized yet
        if (!this.initializedFields.has(field.name) && field.initialValue !== undefined && field.initialValue !== null) {
          this.formState[field.name] = field.initialValue;
          this.initializedFields.add(field.name);
        } else if (!(field.name in this.formState)) {
          this.formState[field.name] = undefined;
        }
      }
    });
  }

  // Methods to get/set field values
  getFieldValue(fieldName: string): any {
    return this.formState[fieldName];
  }

  setFieldValue(fieldName: string, value: any): void {
    this.formState[fieldName] = value;
  }

  // Method to reset form - fixed to avoid ESLint error
  resetForm(): void {
    // Get all keys first, then delete them
    const keys = Object.keys(this.formState);
    keys.forEach((key) => {
      this.formState[key] = undefined;
    });
    this.initializedFields.clear();
  }

  // Check if field should be visible based on condition
  protected isFieldVisible(field: DynamicFormSchemaField): boolean {
    if (field.hidden) {
      return false;
    }

    if (typeof field.condition === 'function') {
      return field.condition(this.formState);
    }

    return field.condition !== false;
  }

  // Check if field should be disabled based on disabledCondition
  protected isFieldDisabled(field: DynamicFormSchemaField): boolean {
    if (field.readonly) {
      return true;
    }

    if (typeof field.disabledCondition === 'function') {
      return field.disabledCondition(this.formState);
    }

    return field.disabledCondition === true;
  }

  // Handle step change
  protected handleStepChange(value: string | number | undefined): void {
    if (typeof value === 'number') {
      this.currentStepIndex.set(value);
    }
  }

  // Handle next step
  protected async handleNext(): Promise<void> {
    try {
      // Validate current step fields
      const currentStepFieldNames = this.currentStepFields()?.map((f: DynamicFormSchemaField) => f.name);
      await this.form()?.validate({
        name: currentStepFieldNames,
        silent: false,
      });

      // Move to next step
      if (this.stepper()?.hasNext) {
        this.stepper()!.next();
      }
    } catch (error) {
      // Validation failed, stay on current step
      log.error({ action: 'form:validation', error });
    }
  }

  // Handle previous step
  protected handlePrev(): void {
    if (this.stepper()?.hasPrev) {
      this.stepper()!.prev();
    }
  }

  // Handle form submission
  protected async handleSubmit(event: FormSubmitEvent<any>): Promise<void> {
    this.submitted.emit(event.data as InferZodSchemaType<T>);

    if (this.resetOnSubmit()) {
      this.resetForm();
    }
  }

  // Handle select change
  protected handleSelectChange(fieldName: string, value: any): void {
    this.formState[fieldName] = value;
    this.selectMenuChange.emit({ target: fieldName, value });
  }

  // Render select options for native select
  protected getSelectOptions(field: DynamicFormSchemaField): SelectOption[] {
    if (!field.children) {
      return [];
    }

    return field.children.map((child: DynamicFormChildElement): SelectOption => ({
      label: child.label || child.text,
      value: child.value ?? child.text,
      disabled: child.disabled,
    }));
  }
}
