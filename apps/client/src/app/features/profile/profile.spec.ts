import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Profile as ProfileData } from '@quaxly/shared';
import { AuthService } from '../../core/services/auth.service';
import { Profile } from './profile';

const PROFILE: ProfileData = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  avatarUrl: null,
  phone: '+8801712345678',
  bio: null,
  facebookUrl: null,
  linkedinUrl: null,
  xUrl: null,
  instagramUrl: null,
  address: {
    label: null,
    line1: 'Road 1',
    line2: null,
    city: 'Dhaka',
    state: null,
    postalCode: null,
    country: 'BD',
  },
};

describe('Profile', () => {
  let backend: HttpTestingController;
  let patchUser: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    patchUser = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { patchUser } },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  async function render() {
    const fixture = TestBed.createComponent(Profile);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    // Not whenStable(): it would wait for the open request we're about to flush.
    const stable = async () => {
      TestBed.tick();
      await new Promise((r) => setTimeout(r));
      fixture.detectChanges();
    };
    const input = (id: string) =>
      host.querySelector<HTMLInputElement>(`#${id}`) as HTMLInputElement;
    const type = async (id: string, value: string) => {
      input(id).value = value;
      input(id).dispatchEvent(new Event('input'));
      await stable();
    };
    const submit = async () => {
      host
        .querySelector('form')
        ?.dispatchEvent(new Event('submit', { cancelable: true }));
      await stable();
    };
    return { fixture, host, stable, input, type, submit };
  }

  it('loads the profile into the form', async () => {
    const { host, stable, input } = await render();
    expect(host.querySelector('[aria-busy="true"]')).not.toBeNull();

    backend.expectOne('/api/profile').flush(PROFILE);
    await stable();
    expect(input('profile-name').value).toBe('Ada Lovelace');
    expect(input('profile-phone').value).toBe('+8801712345678');
    expect(input('address-city').value).toBe('Dhaka');
  });

  it('shows a retry alert when loading fails', async () => {
    const { host, stable } = await render();
    backend
      .expectOne('/api/profile')
      .flush(null, { status: 500, statusText: 'Server Error' });
    await stable();
    expect(host.textContent).toContain("Couldn't load your profile");

    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Retry'))
      ?.click();
    await stable();
    backend.expectOne('/api/profile').flush(PROFILE);
    await stable();
    expect(host.querySelector('form')).not.toBeNull();
  });

  it('blocks non-https social links', async () => {
    const { host, stable, type, submit } = await render();
    backend.expectOne('/api/profile').flush(PROFILE);
    await stable();
    await type('profile-x', 'http://x.com/ada');
    await submit();
    expect(host.textContent).toContain('Enter an https:// link.');
    backend.expectNone({ method: 'PATCH' });
  });

  it('saves, shows the saved values and updates the header user', async () => {
    const { host, stable, input, type, submit } = await render();
    backend.expectOne('/api/profile').flush(PROFILE);
    await stable();

    await type('profile-bio', 'Mathematician');
    await submit();
    const req = backend.expectOne({ method: 'PATCH', url: '/api/profile' });
    expect(req.request.body).toMatchObject({
      name: 'Ada Lovelace',
      bio: 'Mathematician',
      address: expect.objectContaining({ city: 'Dhaka' }),
    });
    req.flush({ ...PROFILE, name: 'Ada', bio: 'Mathematician' });
    await stable();

    expect(input('profile-name').value).toBe('Ada');
    expect(host.textContent).toContain('Profile saved.');
    expect(patchUser).toHaveBeenCalledWith({ name: 'Ada', avatarUrl: null });
  });

  it('sends address: null after clearing the address', async () => {
    const { host, stable, submit } = await render();
    backend.expectOne('/api/profile').flush(PROFILE);
    await stable();

    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Clear address'))
      ?.click();
    await stable();
    await submit();
    const req = backend.expectOne({ method: 'PATCH', url: '/api/profile' });
    expect(req.request.body.address).toBeNull();
    req.flush({ ...PROFILE, address: null });
    await stable();
  });

  it('checks the address with the shared schema once any part is filled in', async () => {
    const { host, stable, type, submit } = await render();
    backend
      .expectOne('/api/profile')
      .flush({ ...PROFILE, phone: null, address: null });
    await stable();
    const visibleErrors = () =>
      Array.from(host.querySelectorAll('hlm-field-error:not([hidden])')).map(
        (el) => el.textContent?.trim(),
      );

    await submit(); // all blank: no address, nothing to complain about
    backend.expectOne({ method: 'PATCH', url: '/api/profile' }).flush(PROFILE);
    await stable();

    await type('address-line1', '');
    await type('address-city', '');
    await type('address-country', '');
    await type('profile-phone', '017');
    await type('address-city', 'Dhaka');
    await submit();
    expect(visibleErrors()).toEqual([
      'Use international format, e.g. +8801712345678.',
      'Enter the street address.',
      'Enter the country code.',
    ]);
    backend.expectNone({ method: 'PATCH' });
  });
});
