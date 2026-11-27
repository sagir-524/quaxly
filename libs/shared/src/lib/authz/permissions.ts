/**
 * The permission catalogue: the single source of truth for which permissions exist.
 *
 * - The server mirrors it into the `permissions` table on startup (rows whose key is
 *   no longer listed here are deleted, and the FK cascade removes them from roles).
 * - `requires` lists the permissions a permission can't work without. Selecting a
 *   permission in a role also selects everything it requires (transitively), and the
 *   server expands a role's permissions the same way on save.
 *
 * ⚠️ Renaming a key counts as removing the old one and adding a new one, so every role
 * would lose it. Ship a rename together with a data migration that updates
 * `permissions.key` in place (`update permissions set key = 'new' where key = 'old'`).
 */
export interface PermissionDef {
  /** Heading the permission is listed under in the role editor. */
  readonly group: string;
  readonly label: string;
  readonly description: string;
  /** Keys of the permissions this one depends on. Validated by the catalogue spec. */
  readonly requires: readonly string[];
}

export const PERMISSIONS = {
  'users.view': {
    group: 'Users',
    label: 'View users',
    description: 'See the list of users, their status and roles.',
    requires: [],
  },
  'users.manage': {
    group: 'Users',
    label: 'Manage users',
    description: 'Enable and disable users and change their roles.',
    requires: ['users.view', 'roles.view'],
  },
  'invitations.view': {
    group: 'Invitations',
    label: 'View invitations',
    description: 'See sent invitations and their status.',
    requires: [],
  },
  'invitations.manage': {
    group: 'Invitations',
    label: 'Manage invitations',
    description: 'Send invitations (with roles) and revoke pending ones.',
    requires: ['invitations.view', 'roles.view'],
  },
  'roles.view': {
    group: 'Roles',
    label: 'View roles',
    description: 'See roles and the permissions they grant.',
    requires: [],
  },
  'roles.manage': {
    group: 'Roles',
    label: 'Manage roles',
    description: 'Create, edit, deactivate and delete roles.',
    requires: ['roles.view'],
  },
  'warehouses.view': {
    group: 'Warehouses',
    label: 'View warehouses',
    description: 'See warehouses and their addresses.',
    requires: [],
  },
  'warehouses.manage': {
    group: 'Warehouses',
    label: 'Manage warehouses',
    description: 'Create, edit, deactivate and delete warehouses.',
    requires: ['warehouses.view'],
  },
  'brands.view': {
    group: 'Brands',
    label: 'View brands',
    description: 'See brands and their details.',
    requires: [],
  },
  'brands.manage': {
    group: 'Brands',
    label: 'Manage brands',
    description: 'Create, edit, deactivate and delete brands.',
    requires: ['brands.view'],
  },
  'suppliers.view': {
    group: 'Suppliers',
    label: 'View suppliers',
    description: 'See suppliers and their contact details.',
    requires: [],
  },
  'suppliers.manage': {
    group: 'Suppliers',
    label: 'Manage suppliers',
    description: 'Create, edit, deactivate and delete suppliers.',
    requires: ['suppliers.view'],
  },
  'products.view': {
    group: 'Products',
    label: 'View products',
    description: 'See product categories, products, brand items and sell prices.',
    requires: [],
  },
  'products.manage': {
    group: 'Products',
    label: 'Manage products',
    description:
      'Create, edit, deactivate and delete product categories, products and brand items, and set sell prices.',
    requires: ['products.view', 'brands.view'],
  },
  'supplier-prices.view': {
    group: 'Supplier prices',
    label: 'View supplier prices',
    description: 'See what each supplier charges for products (cost prices).',
    requires: ['products.view', 'suppliers.view'],
  },
  'supplier-prices.manage': {
    group: 'Supplier prices',
    label: 'Manage supplier prices',
    description: 'Add, edit and remove supplier cost prices.',
    requires: ['supplier-prices.view'],
  },
  'stock.view': {
    group: 'Stock',
    label: 'View stock',
    description: 'See stock levels per warehouse and the history of stock movements.',
    requires: ['warehouses.view', 'products.view'],
  },
  'stock.manage': {
    group: 'Stock',
    label: 'Manage stock',
    description: 'Adjust stock and set reorder levels.',
    requires: ['stock.view'],
  },
  'stock-transfers.view': {
    group: 'Stock transfers',
    label: 'View stock transfers',
    description: 'See transfer requests between warehouses and their history.',
    requires: ['stock.view'],
  },
  'stock-transfers.request': {
    group: 'Stock transfers',
    label: 'Request stock transfers',
    description: 'Request transfers between warehouses and cancel them before pickup.',
    requires: ['stock-transfers.view'],
  },
  'stock-transfers.approve': {
    group: 'Stock transfers',
    label: 'Approve stock transfers',
    description:
      'Approve transfer requests (reserving the stock) or decline them before pickup.',
    requires: ['stock-transfers.view'],
  },
  'stock-transfers.process': {
    group: 'Stock transfers',
    label: 'Process stock transfers',
    description:
      'Mark approved transfers as picked up, delivered and received (which moves the stock).',
    requires: ['stock-transfers.view'],
  },
} as const satisfies Record<string, PermissionDef>;

export type Permission = keyof typeof PERMISSIONS;

/** Every permission key, in catalogue order. */
export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as Permission[];

export function isPermission(value: string): value is Permission {
  return Object.hasOwn(PERMISSIONS, value);
}

function requiresOf(permission: Permission): readonly Permission[] {
  return (PERMISSIONS[permission] as PermissionDef).requires as Permission[];
}

/**
 * The permissions plus everything they require, transitively, in catalogue order.
 * Unknown keys are dropped.
 */
export function expandPermissions(
  permissions: Iterable<string>,
): Permission[] {
  const result = new Set<Permission>();
  const visit = (p: Permission) => {
    if (result.has(p)) return;
    result.add(p);
    requiresOf(p).forEach(visit);
  };
  for (const p of permissions) if (isPermission(p)) visit(p);
  return PERMISSION_KEYS.filter((p) => result.has(p));
}

/**
 * The permissions in `selected` (other than `permission` itself) that need
 * `permission`, directly or transitively. Non-empty means it can't be unselected.
 */
export function requiredBy(
  permission: Permission,
  selected: Iterable<Permission>,
): Permission[] {
  const result: Permission[] = [];
  for (const p of selected) {
    if (p !== permission && expandPermissions([p]).includes(permission)) {
      result.push(p);
    }
  }
  return result;
}

/** What a user may do: superadmins may do everything. */
export interface EffectivePermissions {
  readonly isSuperadmin: boolean;
  readonly permissions: readonly Permission[];
}

/** True when the user holds every one of the given permissions. */
export function can(
  effective: EffectivePermissions,
  ...permissions: Permission[]
): boolean {
  if (effective.isSuperadmin) return true;
  return permissions.every((p) => effective.permissions.includes(p));
}

/** `code` of 403 responses, so the client can tell the reasons apart. */
export const AuthzErrorCode = {
  /** The user lacks a permission the action needs. */
  PermissionDenied: 'PERMISSION_DENIED',
  /** The action targets the acting user (e.g. disabling yourself). */
  CannotModifySelf: 'CANNOT_MODIFY_SELF',
  /** Superadmins can't be changed through the API. */
  CannotModifySuperadmin: 'CANNOT_MODIFY_SUPERADMIN',
} as const;
export type AuthzErrorCode = (typeof AuthzErrorCode)[keyof typeof AuthzErrorCode];
