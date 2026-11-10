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

/** Validates Hungarian landline and mobile numbers in 06... or +36... format. */
export const hungarianPhoneNumberValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();

  if (!value) return null;

  const digits = value.replace(/\D/g, '');
  const hasValidCharacters = PHONE_ALLOWED_CHARACTERS.test(value);
  const nationalNumber = digits.startsWith('36')
    ? digits.slice(2)
    : digits.startsWith('06')
      ? digits.slice(2)
      : '';
  const hasValidLength = nationalNumber.length === 8 || nationalNumber.length === 9;
  const hasValidNationalPrefix = /^[1-9]/.test(nationalNumber);

  return hasValidCharacters && hasValidLength && hasValidNationalPrefix
    ? null
    : { hungarianPhoneNumber: true };
};
