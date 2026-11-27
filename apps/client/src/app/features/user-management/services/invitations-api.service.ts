import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type {
  CreateInvitationRequest,
  Invitation,
  InvitationList,
  InvitationSortColumn,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';
import type { ListQueryParams } from '../../../shared/list/list-query';
import { queryParams } from '../../../shared/list/http-params';

const API = '/api/invitations';

/** Sent invitations. GET → httpResource, mutations → Observable. */
@Service()
export class InvitationsApiService {
  private readonly http = inject(HttpClient);

  /** Call from an injection context; refetches whenever `query()` changes. */
  list(
    query: () => ListQueryParams<InvitationSortColumn> & { status?: string },
  ): HttpResourceRef<InvitationList | undefined> {
    return httpResource<InvitationList>(() => ({
      url: API,
      params: queryParams({ ...query() }),
    }));
  }

  /** Emails the invitation. 409: a user with this email exists. */
  create(body: CreateInvitationRequest): Observable<Invitation> {
    return this.http.post<Invitation>(API, body);
  }

  /** 409: already accepted, declined or revoked. */
  revoke(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
