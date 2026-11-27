import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideEllipsis,
  lucideMail,
  lucideMailX,
  lucideUserPlus,
} from '@ng-icons/lucide';
import {
  type Invitation,
  INVITATION_SORT_COLUMNS,
  type InvitationStatus,
} from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { AuthService } from '../../../core/services/auth.service';
import {
  ConfirmDialog,
  type ConfirmDialogContext,
} from '../../../shared/components/confirm-dialog/confirm-dialog';
import { injectOpenDialog } from '../../../shared/components/open-dialog';
import { Can } from '../../../shared/directives/can.directive';
import { ListPagination } from '../../../shared/list/list-pagination/list-pagination';
import { injectListQuery } from '../../../shared/list/list-query';
import { SearchInput } from '../../../shared/list/search-input/search-input';
import { SortHeader } from '../../../shared/list/sort-header/sort-header';
import { InviteDialog } from '../dialogs/invite-dialog/invite-dialog';
import { InvitationsApiService } from '../services/invitations-api.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';

const STATUSES: readonly InvitationStatus[] = [
  'pending',
  'accepted',
  'declined',
  'revoked',
  'expired',
];

const STATUS_BADGE: Record<
  InvitationStatus,
  'default' | 'secondary' | 'outline' | 'destructive'
> = {
  pending: 'default',
  accepted: 'outline',
  declined: 'secondary',
  revoked: 'destructive',
  expired: 'secondary',
};

/** Why an invitation can't be revoked, by status (pending ones can). */
const REVOKE_BLOCKER: Record<InvitationStatus, string | null> = {
  pending: null,
  accepted: 'Already accepted',
  declined: 'Declined by the invitee',
  revoked: 'Already revoked',
  expired: 'Expired, the link no longer works',
};

/**
 * Sent invitations: search, filter by status, sort; send new ones and revoke
 * pending ones. Superadmins see everyone's invitations; other users see (and can
 * revoke) only the ones they sent. The API enforces the same.
 */
@Component({
  selector: 'app-invitations',
  imports: [
    PageHeader,
    DatePipe,
    NgIcon,
    Can,
    SearchInput,
    SortHeader,
    ListPagination,
    HlmBadgeImports,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmEmptyImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HlmTableImports,
  ],
  providers: [
    provideIcons({ lucideEllipsis, lucideMail, lucideMailX, lucideUserPlus }),
  ],
  templateUrl: './invitations.html',
  styleUrl: './invitations.css',
})
export class Invitations {
  private readonly auth = inject(AuthService);
  private readonly api = inject(InvitationsApiService);
  private readonly openDialog = injectOpenDialog();

  protected readonly statuses = STATUSES;
  protected readonly badge = STATUS_BADGE;

  protected readonly list = injectListQuery({
    sortColumns: INVITATION_SORT_COLUMNS,
    defaultSort: 'createdAt',
    defaultOrder: 'desc',
    filters: { status: STATUSES },
  });
  protected readonly invitations = this.api.list(() => this.list.params());

  protected readonly canManage = computed(() =>
    this.auth.can('invitations.manage'),
  );
  /** Only superadmins see other people's invitations, so only they need "Invited by". */
  protected readonly seesEveryone = computed(
    () => !!this.auth.user()?.isSuperadmin,
  );
  protected readonly description = computed(
    () =>
      'People join by accepting an invitation. They get the roles chosen when they were invited.' +
      (this.seesEveryone() ? '' : ' You see the invitations you sent.'),
  );
  protected readonly revokeBlocker = REVOKE_BLOCKER;
  protected readonly skeletonRows = [1, 2, 3, 4];

  protected invite(): void {
    this.openDialog<Invitation, object>(
      InviteDialog,
      {},
      { contentClass: 'sm:max-w-lg' },
    ).subscribe((sent) => {
      if (!sent) return;
      toast.success(`Invitation sent to ${sent.email}.`);
      this.invitations.reload();
    });
  }

  protected revoke(invitation: Invitation): void {
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: 'Revoke invitation?',
      description: `The link sent to ${invitation.email} will stop working. You can send a new invitation later.`,
      confirmLabel: 'Revoke invitation',
      destructive: true,
      action: () => this.api.revoke(invitation.id),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(`Invitation to ${invitation.email} was revoked.`);
      this.invitations.reload();
    });
  }
}
