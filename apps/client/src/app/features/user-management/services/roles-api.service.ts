import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type {
  RoleSortColumn,
  Role,
  RoleList,
  SaveRoleRequest,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';
import type { ListQueryParams } from '../../../shared/list/list-query';
import { queryParams } from '../../../shared/list/http-params';

const API = '/api/roles';

/** Roles. GET → httpResource, mutations → Observable (angular-data-access.md). */
@Service()
export class RolesApiService {
  private readonly http = inject(HttpClient);

  /** Call from an injection context; refetches whenever `query()` changes. */
  list(query: () => ListQueryParams<RoleSortColumn> & { status?: string }): HttpResourceRef<RoleList | undefined> {
    return httpResource<RoleList>(() => ({
      url: API,
      params: queryParams({ ...query() }),
    }));
  }

  /**
   * Every role (first 100, by name), for pickers and filters. Doesn't fetch while
   * `enabled()` is false (e.g. the user lacks `roles.view`).
   */
  allRoles(
    enabled: () => boolean = () => true,
  ): HttpResourceRef<RoleList | undefined> {
    return httpResource<RoleList>(() =>
      enabled()
        ? { url: API, params: { sort: 'name', pageSize: 100 } }
        : undefined,
    );
  }

  /** 409: name taken. */
  create(body: SaveRoleRequest): Observable<Role> {
    return this.http.post<Role>(API, body);
  }

  /** 404: gone; 409: name taken. */
  update(id: string, body: SaveRoleRequest): Observable<Role> {
    return this.http.patch<Role>(`${API}/${id}`, body);
  }

  setStatus(id: string, active: boolean): Observable<Role> {
    return this.http.patch<Role>(`${API}/${id}/status`, { active });
  }

  /** 409: system role, or still assigned. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
