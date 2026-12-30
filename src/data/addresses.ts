import type { Faker } from '@faker-js/faker';

/** The store delivers to FR, DE and BE, but not to NL. */
export type Country = 'FR' | 'DE' | 'BE' | 'NL';

export interface Address {
  first_name: string;
  last_name: string;
  company: string;
  address_1: string;
  address_2: string;
  city: string;
  state: string;
  postcode: string;
  country: Country;
  phone: string;
}

/** Locations with valid postcode/state combinations; the store validates both. */
const locations: Record<Country, Pick<Address, 'city' | 'postcode' | 'state'>> = {
  FR: { city: 'Lyon', postcode: '69002', state: '' },
  DE: { city: 'Berlin', postcode: '10115', state: '' },
  BE: { city: 'Brussels', postcode: '1000', state: '' },
  NL: { city: 'Amsterdam', postcode: '1012 AB', state: '' },
};

export const countryNames: Record<Country, string> = {
  FR: 'France',
  DE: 'Germany',
  BE: 'Belgium',
  NL: 'Netherlands',
};

export function buildAddress(faker: Faker, overrides: Partial<Address> = {}): Address {
  const country = overrides.country ?? 'FR';
  return {
    first_name: faker.person.firstName(),
    last_name: faker.person.lastName(),
    company: '',
    address_1: `${faker.number.int({ min: 1, max: 199 })} ${faker.location.street()}`,
    address_2: '',
    country,
    phone: '0102030405',
    ...locations[country],
    ...overrides,
  };
}
