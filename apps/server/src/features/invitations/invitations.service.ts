import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  type AnyColumn,
  and,
  asc,
  count,
  eq,
  gt,
  ilike,
  isNull,
  lte,
  or,
  SQL,
  sql,
} from 'drizzle-orm';
import { generateToken, hashPassword, hashToken } from '../../core/crypto';
import { AppConfigService } from '../../core/config';
import {
  Database,
  InjectDb,
  likePattern,
  orderBy,
  pageOffset,
} from '../../core/database';
import {
  invitationRoles,
  invitations,
  User,
  userRoles,
  users,
} from '../../core/database/schema';
import { MailService } from '../../core/mail';
import {
  type CreatedNotification,
  NotificationsService,
} from '../notifications';
import { RolesService } from '../roles';
import { InvitationMail } from './invitation.mail';
import type { ListInvitationsQueryDto } from './invitations.dto';
import type {
  Invitation,
  InvitationList,
  InvitationPreview,
  InvitationSortColumn,
  InvitationStatus,
  RoleRef,
  UserRef,
} from '@quaxly/shared';

const INVALID_INVITATION = 'This invitation is invalid or has expired';
const userRef = { columns: { id: true, name: true, email: true } } as const;
const withRelations = {
  invitedBy: userRef,
  acceptedBy: userRef,
  revokedBy: userRef,
  roles: { with: { role: { columns: { id: true, name: true } } } },
} as const;

@Injectable()
export class InvitationsService {
  private readonly logger = new Logger(InvitationsService.name);

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly config: AppConfigService,
    private readonly mail: MailService,
    private readonly notifications: NotificationsService,
    private readonly roles: RolesService,
  ) {}

  async create(
    inviterId: string,
    input: { email: string; name?: string; roleIds?: string[] },
    reqId?: string,
  ): Promise<Invitation> {
    const email = input.email.toLowerCase();
    const roleIds = [...new Set(input.roleIds ?? [])];
    await this.roles.assertRolesExist(this.db, roleIds);

    const existingUser = await this.db.query.users.findFirst({
      columns: { id: true },
      where: sql`lower(${users.email}) = ${email}`,
    });
    if (existingUser) {
      throw new ConflictException('A user with this email already exists');
    }

    const { token, tokenHash } = generateToken();
    const expiresAt = new Date(
      Date.now() + this.config.get('INVITE_TTL_HOURS') * 3_600_000,
    );

    let id: string;
    try {
      id = await this.db.transaction(async (tx) => {
        // A new invitation supersedes any open one for the same email.
        const now = new Date();
        await tx
          .update(invitations)
          .set({ revokedAt: now, revokedById: inviterId })
          .where(and(sameEmail(email), isOpen()));

        const [row] = await tx
          .insert(invitations)
          .values({
            email,
            name: input.name ?? null,
            tokenHash,
            expiresAt,
            invitedById: inviterId,
          })
          .returning({ id: invitations.id });
        if (roleIds.length) {
          await tx
            .insert(invitationRoles)
            .values(
              roleIds.map((roleId) => ({ invitationId: row.id, roleId })),
            );
        }
        return row.id;
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException(
          'An invitation for this email is being created concurrently',
        );
      }
      throw err;
    }

    const invitation = await this.getById(id);
    const acceptUrl = new URL('/accept-invite', this.config.get('APP_URL'));
    acceptUrl.searchParams.set('token', token);

    await this.mail.enqueue(
      InvitationMail,
      email,
      {
        inviterName: invitation.invitedBy.name,
        inviteeName: invitation.name,
        acceptUrl: acceptUrl.toString(),
        expiresAt: invitation.expiresAt,
      },
      { reqId },
    );
    this.logger.log(
      { invitationId: id, invitedById: inviterId },
      'Invitation created',
    );
    return invitation;
  }

  /** Superadmins see every invitation; everyone else only the ones they sent. */
  async list(
    query: ListInvitationsQueryDto,
    viewer: Viewer,
  ): Promise<InvitationList> {
    const where = and(
      visibleTo(viewer),
      query.status ? statusFilter(query.status) : undefined,
      query.q
        ? or(
            ilike(invitations.email, likePattern(query.q)),
            ilike(invitations.name, likePattern(query.q)),
          )
        : undefined,
    );
    const sortColumns: Record<InvitationSortColumn, AnyColumn | SQL> = {
      email: invitations.email,
      createdAt: invitations.createdAt,
      expiresAt: invitations.expiresAt,
    };
    const [rows, [{ total }]] = await Promise.all([
      this.db.query.invitations.findMany({
        where,
        orderBy: [
          orderBy(sortColumns[query.sort], query.order),
          asc(invitations.id),
        ],
        limit: query.pageSize,
        offset: pageOffset(query.page, query.pageSize),
        with: withRelations,
      }),
      this.db.select({ total: count() }).from(invitations).where(where),
    ]);
    return {
      items: rows.map(toInvitation),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async getById(id: string): Promise<Invitation> {
    const row = await this.db.query.invitations.findFirst({
      where: eq(invitations.id, id),
      with: withRelations,
    });
    if (!row) throw new NotFoundException('Invitation not found');
    return toInvitation(row);
  }

  /** For the accept page: shows who the invitation is for, without consuming it. */
  async preview(token: string): Promise<InvitationPreview> {
    const row = await this.db.query.invitations.findFirst({
      where: and(
        eq(invitations.tokenHash, hashToken(token)),
        statusFilter('pending'),
      ),
      with: { invitedBy: userRef },
    });
    if (!row) throw new NotFoundException(INVALID_INVITATION);
    return {
      email: row.email,
      name: row.name,
      invitedBy: row.invitedBy.name,
      expiresAt: row.expiresAt.toISOString(),
    };
  }

  /**
   * Creates the invitee's account with the password *they* chose, records who accepted,
   * and notifies the inviter.
   */
  async accept(input: {
    token: string;
    name: string;
    password: string;
  }): Promise<User> {
    const passwordHash = await hashPassword(input.password);
    const tokenHash = hashToken(input.token);

    let result: {
      user: User;
      invitationId: string;
      notification: CreatedNotification;
    };
    try {
      result = await this.db.transaction(async (tx) => {
        // Lock the row so the same token can't be accepted twice concurrently.
        const [invitation] = await tx
          .select()
          .from(invitations)
          .where(eq(invitations.tokenHash, tokenHash))
          .for('update');
        if (
          !invitation ||
          invitation.acceptedAt ||
          invitation.declinedAt ||
          invitation.revokedAt ||
          invitation.expiresAt <= new Date()
        ) {
          throw new NotFoundException(INVALID_INVITATION);
        }

        const [user] = await tx
          .insert(users)
          .values({
            email: invitation.email,
            name: input.name,
            passwordHash,
          })
          .returning();

        await tx
          .update(invitations)
          .set({ acceptedAt: new Date(), acceptedById: user.id })
          .where(eq(invitations.id, invitation.id));

        // The roles chosen when inviting become the new user's roles.
        const granted = await tx
          .select({ roleId: invitationRoles.roleId })
          .from(invitationRoles)
          .where(eq(invitationRoles.invitationId, invitation.id));
        if (granted.length) {
          await tx.insert(userRoles).values(
            granted.map((g) => ({
              userId: user.id,
              roleId: g.roleId,
              grantedById: invitation.invitedById,
            })),
          );
        }

        // Same transaction: the notification exists if and only if the accept committed.
        const notification = await this.notifications.create(tx, {
          recipientId: invitation.invitedById,
          type: 'invitation.accepted',
          data: {
            invitationId: invitation.id,
            email: invitation.email,
            name: user.name,
          },
        });
        return { user, invitationId: invitation.id, notification };
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException('A user with this email already exists');
      }
      throw err;
    }

    // Push only after commit.
    this.notifications.publish(result.notification);
    this.logger.log(
      { invitationId: result.invitationId, userId: result.user.id },
      'Invitation accepted',
    );
    return result.user;
  }

  /**
   * The invitee turns the invitation down (no account involved) and the inviter is
   * notified. A single conditional UPDATE makes this race-safe against a concurrent
   * accept, decline or revoke of the same invitation, on any instance: only one of
   * them changes the row, the others find it no longer open.
   */
  async decline(token: string): Promise<void> {
    const { invitationId, notification } = await this.db.transaction(
      async (tx) => {
        const [invitation] = await tx
          .update(invitations)
          .set({ declinedAt: new Date() })
          .where(
            and(
              eq(invitations.tokenHash, hashToken(token)),
              statusFilter('pending'),
            ),
          )
          .returning({
            id: invitations.id,
            email: invitations.email,
            name: invitations.name,
            invitedById: invitations.invitedById,
          });
        if (!invitation) throw new NotFoundException(INVALID_INVITATION);

        const notification = await this.notifications.create(tx, {
          recipientId: invitation.invitedById,
          type: 'invitation.declined',
          data: {
            invitationId: invitation.id,
            email: invitation.email,
            name: invitation.name,
          },
        });
        return { invitationId: invitation.id, notification };
      },
    );

    this.notifications.publish(notification);
    this.logger.log({ invitationId }, 'Invitation declined');
  }

  /**
   * Superadmins can revoke any open invitation; everyone else only their own.
   * Someone else's invitation is reported as not found, so its existence isn't revealed.
   */
  async revoke(id: string, revoker: Viewer): Promise<void> {
    const revokedById = revoker.id;
    const [row] = await this.db
      .update(invitations)
      .set({ revokedAt: new Date(), revokedById })
      .where(and(eq(invitations.id, id), visibleTo(revoker), isOpen()))
      .returning({ id: invitations.id });
    if (!row) {
      const exists = await this.db.query.invitations.findFirst({
        columns: { id: true },
        where: and(eq(invitations.id, id), visibleTo(revoker)),
      });
      if (!exists) throw new NotFoundException('Invitation not found');
      throw new ConflictException(
        'Invitation has already been accepted, declined or revoked',
      );
    }
    this.logger.log({ invitationId: id, revokedById }, 'Invitation revoked');
  }
}

/** Who's asking (`AuthUser` satisfies it). */
interface Viewer {
  id: string;
  isSuperadmin: boolean;
}

/** Invitations the viewer may see and act on. */
const visibleTo = (viewer: Viewer) =>
  viewer.isSuperadmin ? undefined : eq(invitations.invitedById, viewer.id);

const sameEmail = (email: string) =>
  sql`lower(${invitations.email}) = ${email}`;

/** Not accepted, declined or revoked (may be expired). */
const isOpen = () =>
  and(
    isNull(invitations.acceptedAt),
    isNull(invitations.declinedAt),
    isNull(invitations.revokedAt),
  );

function statusFilter(status: InvitationStatus): SQL | undefined {
  const now = new Date();
  switch (status) {
    case 'pending':
      return and(isOpen(), gt(invitations.expiresAt, now));
    case 'expired':
      return and(isOpen(), lte(invitations.expiresAt, now));
    case 'accepted':
      return sql`${invitations.acceptedAt} is not null`;
    case 'declined':
      return sql`${invitations.declinedAt} is not null`;
    case 'revoked':
      return sql`${invitations.revokedAt} is not null`;
  }
}

function statusOf(row: {
  acceptedAt: Date | null;
  declinedAt: Date | null;
  revokedAt: Date | null;
  expiresAt: Date;
}): InvitationStatus {
  if (row.acceptedAt) return 'accepted';
  if (row.declinedAt) return 'declined';
  if (row.revokedAt) return 'revoked';
  return row.expiresAt <= new Date() ? 'expired' : 'pending';
}

function toInvitation(row: {
  id: string;
  email: string;
  name: string | null;
  expiresAt: Date;
  createdAt: Date;
  acceptedAt: Date | null;
  declinedAt: Date | null;
  revokedAt: Date | null;
  invitedBy: UserRef;
  acceptedBy: UserRef | null;
  revokedBy: UserRef | null;
  roles: { role: RoleRef }[];
}): Invitation {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    status: statusOf(row),
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    invitedBy: row.invitedBy,
    acceptedBy: row.acceptedBy,
    acceptedAt: row.acceptedAt?.toISOString() ?? null,
    declinedAt: row.declinedAt?.toISOString() ?? null,
    revokedBy: row.revokedBy,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    roles: row.roles
      .map((r) => r.role)
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

function isUniqueViolation(err: unknown): boolean {
  const cause = (err as { cause?: { code?: string } })?.cause ?? err;
  return (cause as { code?: string })?.code === '23505';
}
