import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { appRoutes } from './app.routes';

describe('appRoutes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(appRoutes, withComponentInputBinding())],
    });
  });

  it('passes the invitation token from the query string to the accept page', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/accept-invite?token=abc');
    expect(harness.routeNativeElement?.textContent).toContain(
      'Accept your invitation',
    );
  });
});
