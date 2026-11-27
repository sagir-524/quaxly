import { saveBrandRequestSchema } from '../brands/brands.schemas';
import { saveWarehouseRequestSchema } from '../warehouses/warehouses.schemas';
import {
  saveSupplierRequestSchema,
  supplierDetailsSchema,
} from './suppliers.schemas';

const address = { line1: '1 Main Road', city: 'Dhaka', country: 'bd' };

describe('inventory record schemas', () => {
  it('requires a warehouse address and normalizes blanks', () => {
    expect(
      saveWarehouseRequestSchema.safeParse({ name: 'Main' }).success,
    ).toBe(false);
    expect(
      saveWarehouseRequestSchema.parse({
        name: '  Main  ',
        description: ' ',
        phone: '',
        address,
      }),
    ).toMatchObject({
      name: 'Main',
      description: null,
      phone: null,
      address: { country: 'BD' },
    });
  });

  it('accepts a supplier without an address and validates contact fields', () => {
    expect(
      saveSupplierRequestSchema.parse({ name: 'Acme', email: '', address: null }),
    ).toMatchObject({ name: 'Acme', email: null, address: null });
    expect(
      saveSupplierRequestSchema.safeParse({ name: 'Acme', email: 'nope' })
        .success,
    ).toBe(false);
  });

  it('ignores the address in the details-only schema', () => {
    expect(
      supplierDetailsSchema.safeParse({
        name: 'Acme',
        address: { line1: '', city: '', country: '' },
      }).success,
    ).toBe(true);
  });

  it('only accepts https brand links', () => {
    expect(
      saveBrandRequestSchema.safeParse({
        name: 'Lumora',
        logoUrl: 'http://example.com/logo.png',
      }).success,
    ).toBe(false);
    expect(
      saveBrandRequestSchema.parse({ name: 'Lumora', logoUrl: '' }).logoUrl,
    ).toBeNull();
  });

  it('rejects an empty name', () => {
    const result = saveBrandRequestSchema.safeParse({ name: '   ' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Enter a brand name.');
  });
});
