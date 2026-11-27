import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { AdminUser, AdminUserList, UserSortColumn } from '@quaxly/shared';
import type { Observable } from 'rxjs';
import type { ListQueryParams } from '../../../shared/list/list-query';
import { queryParams } from '../../../shared/list/http-params';

const API = '/api/users';

/** User management. GET → httpResource, mutations → Observable. */
@Service()
export class UsersApiService {
  private readonly http = inject(HttpClient);

  /** Call from an injection context; refetches whenever `query()` changes. */
  list(query: () => ListQueryParams<UserSortColumn> & { status?: string; roleId?: string }): HttpResourceRef<AdminUserList | undefined> {
    return httpResource<AdminUserList>(() => ({
      url: API,
      params: queryParams({ ...query() }),
    }));
  }

  /** Disabling signs the user out everywhere. 403 CANNOT_MODIFY_*: guard rails. */
  setStatus(id: string, active: boolean): Observable<AdminUser> {
    return this.http.patch<AdminUser>(`${API}/${id}/status`, { active });
  }

  /** Replaces the user's roles. */
  setRoles(id: string, roleIds: string[]): Observable<AdminUser> {
    return this.http.put<AdminUser>(`${API}/${id}/roles`, { roleIds });
  }
}
