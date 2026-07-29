import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const PHONE_ALLOWED_CHARACTERS = /^\+?[0-9][0-9\s\-()/]*$/;

export const phoneNumberValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();

  if (!value) return null;

  const digits = value.replace(/\D/g, '');
  const hasValidCharacters = PHONE_ALLOWED_CHARACTERS.test(value);
  const hasValidLength = digits.length >= 7 && digits.length <= 15;

  return hasValidCharacters && hasValidLength ? null : { phoneNumber: true };
};
