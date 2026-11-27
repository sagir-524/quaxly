import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import type { Profile, UpdateProfile } from '@quaxly/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { Database, InjectDb } from '../../core/database';
import { profiles, users } from '../../core/database/schema';
import { deleteAddress, toAddressResponse, upsertAddress } from '../addresses';

/** The signed-in user's own profile: user fields + the optional profile row + its address. */
@Injectable()
export class ProfileService {
  private readonly logger = new Logger(ProfileService.name);

  constructor(@InjectDb() private readonly db: Database) {}

  async get(userId: string): Promise<Profile> {
    const user = await this.db.query.users.findFirst({
      where: and(eq(users.id, userId), isNull(users.deactivatedAt)),
      with: { profile: { with: { address: true } } },
    });
    if (!user) throw new UnauthorizedException();

    const profile = user.profile;
    return {
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      phone: profile?.phone ?? null,
      bio: profile?.bio ?? null,
      facebookUrl: profile?.facebookUrl ?? null,
      linkedinUrl: profile?.linkedinUrl ?? null,
      xUrl: profile?.xUrl ?? null,
      instagramUrl: profile?.instagramUrl ?? null,
      address: profile?.address ? toAddressResponse(profile.address) : null,
    };
  }

  /** Omitted fields stay unchanged; `null` clears; `address: null` deletes the address. */
  async update(userId: string, input: UpdateProfile): Promise<Profile> {
    const { name, avatarUrl, address, ...profileFields } = input;

    await this.db.transaction(async (tx) => {
      if (name !== undefined || avatarUrl !== undefined) {
        await tx
          .update(users)
          .set({ name, avatarUrl })
          .where(eq(users.id, userId));
      }

      // Lock the profile row (if any) so concurrent saves don't create two addresses.
      const [existing] = await tx
        .select({ id: profiles.id, addressId: profiles.addressId })
        .from(profiles)
        .where(eq(profiles.userId, userId))
        .for('update');

      let addressId = existing?.addressId ?? null;
      let orphanedAddressId: string | null = null;
      if (address === null) {
        orphanedAddressId = addressId;
        addressId = null;
      } else if (address !== undefined) {
        addressId = await upsertAddress(tx, addressId, address);
      }

      const hasProfileChanges =
        Object.keys(profileFields).length > 0 || address !== undefined;
      if (hasProfileChanges) {
        await tx
          .insert(profiles)
          .values({ userId, ...profileFields, addressId })
          .onConflictDoUpdate({
            target: profiles.userId,
            set: { ...profileFields, addressId },
          });
      }

      if (orphanedAddressId) {
        await deleteAddress(tx, orphanedAddressId);
      }
    });

    this.logger.log({ userId }, 'Profile updated');
    return this.get(userId);
  }
}
