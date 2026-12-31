import type { Signal } from '@angular/core';
import { nextRender } from '@core/lifecycle';
import type { FormError, FormErrorWithId } from '@ui/core/form-field';
import type { FormErrorEvent } from '@ui/form/form-validation';
import { SAVED_ADDRESS_FIELDS } from '@app/utils/checkout-order';
import { scrollToFirstFormError } from '@app/utils/form-errors';

interface SavedAddressForm {
  validate: (opts: { name?: string[]; silent?: boolean }) => Promise<unknown>;
  setErrors: (errors: FormError[]) => void;
  getErrors: () => readonly FormErrorWithId[];
}

/**
 * Checkout step 1's errors on the fields a picked saved address stands for.
 *
 * An error on a field the `saved` mode does not render has nowhere to show:
 * `ui-form` resolves each error to its input, so a missing input leaves a
 * validation error without an id and drops a `setErrors` one. «Continue» would
 * then do nothing on screen. The step
 * opens the picked address's fields first (``openFields`` is its
 * ``edit-address`` event), so every error lands under its input. Shared
 * by the default step and the webside one. The errors themselves
 * come from ``formErrorsOf`` (``useApiFormErrors``), the one mapper from a
 * server failure to `ui-form` errors.
 */
export function useSavedAddressErrors(options: {
  form: Signal<SavedAddressForm | null | undefined>;
  isSavedMode: Signal<boolean>;
  openFields: () => void;
}) {
  const { form, isSavedMode, openFields } = options;

  async function openFieldsFor(errors: FormError[]): Promise<boolean> {
    if (!isSavedMode()) return false;
    if (!errors.some((error) => error.name && SAVED_ADDRESS_FIELDS.includes(error.name))) return false;
    openFields();
    await nextRender();
    return true;
  }

  async function onFormError(event: FormErrorEvent) {
    if (await openFieldsFor(event.errors)) {
      // The same errors again, resolved against the inputs now on screen.
      await form()?.validate({ silent: true });
      scrollToFirstFormError({ errors: form()?.getErrors() ?? [] });
      return;
    }
    scrollToFirstFormError(event);
  }

  async function showServerErrors(errors: FormError[] | undefined) {
    if (!errors?.length) return;
    await openFieldsFor(errors);
    form()?.setErrors(errors);
  }

  return { onFormError, showServerErrors };
}
