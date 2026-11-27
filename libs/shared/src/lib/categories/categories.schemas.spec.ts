import {
  listCategoriesQuerySchema,
  saveCategoryRequestSchema,
} from './categories.schemas';

describe('category schemas', () => {
  it('allows a top-level category and a root filter', () => {
    expect(
      saveCategoryRequestSchema.parse({ name: 'Lighting', parentId: null }),
    ).toMatchObject({ name: 'Lighting', parentId: null });
    expect(
      listCategoriesQuerySchema.parse({ parentId: 'root' }).parentId,
    ).toBe('root');
    expect(
      listCategoriesQuerySchema.safeParse({ parentId: 'nope' }).success,
    ).toBe(false);
  });
});
