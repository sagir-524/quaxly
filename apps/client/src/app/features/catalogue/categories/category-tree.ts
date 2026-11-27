import type { Category } from '@quaxly/shared';

export interface CategoryNode {
  readonly category: Category;
  /** 0 for a top-level category. */
  readonly depth: number;
  /** "Lighting › Bulbs" */
  readonly path: string;
}

/**
 * Categories in tree order (each parent followed by its children, siblings by
 * name). A category whose parent isn't in the list is treated as top level.
 */
export function categoryTree(categories: readonly Category[]): CategoryNode[] {
  const ids = new Set(categories.map((c) => c.id));
  const children = new Map<string | null, Category[]>();
  for (const category of categories) {
    const parent =
      category.parentId && ids.has(category.parentId) ? category.parentId : null;
    const siblings = children.get(parent) ?? [];
    siblings.push(category);
    children.set(parent, siblings);
  }

  const nodes: CategoryNode[] = [];
  const visit = (parent: string | null, depth: number, prefix: string) => {
    const siblings = [...(children.get(parent) ?? [])].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const category of siblings) {
      const path = prefix ? `${prefix} › ${category.name}` : category.name;
      nodes.push({ category, depth, path });
      visit(category.id, depth + 1, path);
    }
  };
  visit(null, 0, '');
  return nodes;
}

/** Ids of `id` and everything below it (it can't be moved under any of these). */
export function subtreeIds(
  categories: readonly Category[],
  id: string,
): Set<string> {
  const result = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const category of categories) {
      if (
        category.parentId &&
        result.has(category.parentId) &&
        !result.has(category.id)
      ) {
        result.add(category.id);
        grew = true;
      }
    }
  }
  return result;
}
