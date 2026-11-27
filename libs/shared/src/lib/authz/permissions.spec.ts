import {
  can,
  expandPermissions,
  PERMISSION_KEYS,
  PERMISSIONS,
  type PermissionDef,
  requiredBy,
} from './permissions';

describe('permission catalogue', () => {
  it('only requires known permissions', () => {
    for (const [key, def] of Object.entries(PERMISSIONS)) {
      for (const dep of (def as PermissionDef).requires) {
        expect({ key, dep, known: PERMISSION_KEYS.includes(dep as never) }).toEqual({
          key,
          dep,
          known: true,
        });
      }
    }
  });

  it('has no dependency cycles', () => {
    const visiting = new Set<string>();
    const done = new Set<string>();
    const visit = (key: string, path: string[]) => {
      if (done.has(key)) return;
      if (visiting.has(key)) {
        throw new Error(`Cycle: ${[...path, key].join(' → ')}`);
      }
      visiting.add(key);
      for (const dep of (PERMISSIONS[key as keyof typeof PERMISSIONS] as PermissionDef)
        .requires) {
        visit(dep, [...path, key]);
      }
      visiting.delete(key);
      done.add(key);
    };
    for (const key of PERMISSION_KEYS) visit(key, []);
  });
});

describe('expandPermissions', () => {
  it('adds required permissions transitively, in catalogue order', () => {
    expect(expandPermissions(['users.manage'])).toEqual([
      'users.view',
      'users.manage',
      'roles.view',
    ]);
  });

  it('drops unknown keys and duplicates', () => {
    expect(expandPermissions(['nope', 'roles.view', 'roles.view'])).toEqual([
      'roles.view',
    ]);
  });
});

describe('requiredBy', () => {
  it('lists the selected permissions that depend on one', () => {
    expect(
      requiredBy('roles.view', ['roles.view', 'roles.manage', 'users.manage']),
    ).toEqual(['roles.manage', 'users.manage']);
    expect(requiredBy('roles.manage', ['roles.view', 'roles.manage'])).toEqual(
      [],
    );
  });
});

describe('can', () => {
  it('lets superadmins do everything', () => {
    expect(can({ isSuperadmin: true, permissions: [] }, 'roles.manage')).toBe(
      true,
    );
  });

  it('requires every listed permission otherwise', () => {
    const user = { isSuperadmin: false, permissions: ['roles.view'] as const };
    expect(can(user, 'roles.view')).toBe(true);
    expect(can(user, 'roles.manage')).toBe(false);
    expect(can(user, 'roles.view', 'users.view')).toBe(false);
  });
});
