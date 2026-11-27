import type { Category } from '@quaxly/shared';
import { categoryTree, subtreeIds } from './category-tree';

function category(id: string, name: string, parentId: string | null = null): Category {
  return {
    id,
    name,
    parentId,
    parent: null,
    description: null,
    childCount: 0,
    productCount: 0,
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deactivatedAt: null,
  };
}

describe('categoryTree', () => {
  const list = [
    category('b', 'Bulbs', 'l'),
    category('t', 'Tools'),
    category('l', 'Lighting'),
    category('s', 'Smart bulbs', 'b'),
    category('o', 'Orphan', 'missing'),
  ];

  it('orders parents before children, siblings by name, with depth and path', () => {
    expect(categoryTree(list).map((n) => [n.path, n.depth])).toEqual([
      ['Lighting', 0],
      ['Lighting › Bulbs', 1],
      ['Lighting › Bulbs › Smart bulbs', 2],
      ['Orphan', 0],
      ['Tools', 0],
    ]);
  });

  it('collects a category and all its descendants', () => {
    expect([...subtreeIds(list, 'l')].sort()).toEqual(['b', 'l', 's']);
    expect([...subtreeIds(list, 't')]).toEqual(['t']);
  });
});
