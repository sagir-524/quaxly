import type { AddressInput, AddressResponse } from '@quaxly/shared';

/** Address form model: every field is a string; the API turns blanks into null. */
export interface AddressModel {
  label: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export function toAddressModel(a: AddressResponse | null | undefined): AddressModel {
  return {
    label: a?.label ?? '',
    line1: a?.line1 ?? '',
    line2: a?.line2 ?? '',
    city: a?.city ?? '',
    state: a?.state ?? '',
    postalCode: a?.postalCode ?? '',
    country: a?.country ?? '',
  };
}

/** True when any part of the address is filled in. */
export function hasAddress(a: AddressModel): boolean {
  return Object.values(a).some((v) => v.trim() !== '');
}

export function toAddressInput(a: AddressModel): AddressInput {
  return { ...a };
}
