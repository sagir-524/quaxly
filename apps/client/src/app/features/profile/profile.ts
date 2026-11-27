import {
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  validateStandardSchema,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircleAlert,
  lucideCircleCheck,
  lucideIdCard,
  lucideMapPin,
  lucideShare2,
} from '@ng-icons/lucide';
import type {
  Profile as ProfileData,
  UpdateProfileRequest,
} from '@quaxly/shared';
import {
  addressSchema,
  bioSchema,
  optionalHttpsUrlSchema,
  optionalPhoneSchema,
  personNameSchema,
} from '@quaxly/shared';
import { BIO_MAX_LENGTH } from '@quaxly/shared/constants';
import { firstValueFrom } from 'rxjs';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { ProfileService } from '../../core/services/profile.service';
import { apiErrorMessage, httpStatus } from '../../core/utils/http-error';
import { initialsOf } from '../../layout/app-shell/components/user-menu/user-menu';
import { SchemaErrorPipe } from '../../shared/forms/schema-error.pipe';
import { PageHeader } from '../../shared/components/page-header/page-header';

/** Form model: every field is a string; blanks are sent as null. */
interface ProfileModel {
  name: string;
  email: string;
  avatarUrl: string;
  phone: string;
  bio: string;
  facebookUrl: string;
  linkedinUrl: string;
  xUrl: string;
  instagramUrl: string;
  address: AddressModel;
}

interface AddressModel {
  label: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

const EMPTY_ADDRESS: AddressModel = {
  label: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
};

/** The signed-in user's own profile: personal details, social links and address. */
@Component({
  selector: 'app-profile',
  imports: [
    PageHeader,
    FormRoot,
    FormField,
    NgIcon,
    SchemaErrorPipe,
    HlmAlertImports,
    HlmAvatarImports,
    HlmButtonImports,
    HlmCardImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSkeletonImports,
    HlmSpinnerImports,
  ],
  providers: [
    provideIcons({
      lucideCircleAlert,
      lucideCircleCheck,
      lucideIdCard,
      lucideMapPin,
      lucideShare2,
    }),
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile {
  private readonly profiles = inject(ProfileService);

  protected readonly bioMaxLength = BIO_MAX_LENGTH;
  /** GET /api/profile; `set()` with the saved profile after a PATCH. */
  protected readonly profile = this.profiles.getProfile();
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal(false);

  /** The form model, reset from the server data whenever the profile resource changes. */
  private readonly model = linkedSignal<ProfileModel>(() =>
    toModel(this.profile.hasValue() ? this.profile.value() : null),
  );

  protected readonly profileForm = form(
    this.model,
    (path) => {
      // Field rules come from the shared schemas the API validates with.
      // required() only marks the input as required; its message comes from the schema.
      required(path.name);
      validateStandardSchema(path.name, personNameSchema);
      validateStandardSchema(path.avatarUrl, optionalHttpsUrlSchema);
      validateStandardSchema(path.phone, optionalPhoneSchema);
      validateStandardSchema(path.bio, bioSchema);
      validateStandardSchema(path.facebookUrl, optionalHttpsUrlSchema);
      validateStandardSchema(path.linkedinUrl, optionalHttpsUrlSchema);
      validateStandardSchema(path.xUrl, optionalHttpsUrlSchema);
      validateStandardSchema(path.instagramUrl, optionalHttpsUrlSchema);

      // The address is optional: it's only checked once any part is filled in
      // (an all-blank address is sent as null).
      validateStandardSchema(path.address, ({ value }) =>
        hasAddress(value()) ? addressSchema : undefined,
      );
    },
    { submission: { action: () => this.save() } },
  );

  protected readonly initials = computed(() => initialsOf(this.model().name));
  protected readonly avatarPreview = computed(() => {
    const result = optionalHttpsUrlSchema.safeParse(this.model().avatarUrl);
    return result.success ? result.data : null;
  });
  protected readonly bioLength = computed(() => this.model().bio.length);
  protected readonly hasAddress = computed(() =>
    hasAddress(this.model().address),
  );

  protected reload(): void {
    this.profile.reload();
  }

  protected clearAddress(): void {
    this.model.update((m) => ({ ...m, address: { ...EMPTY_ADDRESS } }));
    this.saved.set(false);
  }

  private async save(): Promise<undefined> {
    this.error.set(null);
    this.saved.set(false);
    try {
      const profile = await firstValueFrom(
        this.profiles.updateProfile(toRequest(this.model())),
      );
      this.profile.set(profile);
      this.saved.set(true);
    } catch (err) {
      this.error.set(
        httpStatus(err) === 400
          ? (apiErrorMessage(err) ?? 'Some fields are invalid.') +
              ' Check the highlighted fields and try again.'
          : 'Something went wrong. Please try again.',
      );
    }
    return undefined;
  }
}

function hasAddress(a: AddressModel): boolean {
  return Object.values(a).some((v) => v.trim() !== '');
}

function toModel(p: ProfileData | null): ProfileModel {
  const a = p?.address;
  return {
    name: p?.name ?? '',
    email: p?.email ?? '',
    avatarUrl: p?.avatarUrl ?? '',
    phone: p?.phone ?? '',
    bio: p?.bio ?? '',
    facebookUrl: p?.facebookUrl ?? '',
    linkedinUrl: p?.linkedinUrl ?? '',
    xUrl: p?.xUrl ?? '',
    instagramUrl: p?.instagramUrl ?? '',
    address: {
      label: a?.label ?? '',
      line1: a?.line1 ?? '',
      line2: a?.line2 ?? '',
      city: a?.city ?? '',
      state: a?.state ?? '',
      postalCode: a?.postalCode ?? '',
      country: a?.country ?? '',
    },
  };
}

/** Blank strings are sent as-is; the API turns them into null. */
function toRequest(m: ProfileModel): UpdateProfileRequest {
  return {
    name: m.name.trim(),
    avatarUrl: m.avatarUrl,
    phone: m.phone,
    bio: m.bio,
    facebookUrl: m.facebookUrl,
    linkedinUrl: m.linkedinUrl,
    xUrl: m.xUrl,
    instagramUrl: m.instagramUrl,
    address: hasAddress(m.address) ? m.address : null,
  };
}
