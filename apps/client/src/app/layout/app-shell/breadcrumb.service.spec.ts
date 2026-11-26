import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { BreadcrumbService } from './breadcrumb.service';

@Component({
  selector: 'app-test-outlet',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class Outlet {}

@Component({ selector: 'app-test-page', template: '' })
class Page {}

describe('BreadcrumbService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: Outlet,
            children: [
              {
                path: 'dashboard',
                component: Page,
                data: { breadcrumb: 'Dashboard' },
              },
              {
                path: 'invitations',
                component: Outlet,
                data: { breadcrumb: 'Invitations' },
                children: [
                  { path: '', component: Page },
                  {
                    path: ':id',
                    component: Page,
                    data: { breadcrumb: 'Details' },
                  },
                ],
              },
            ],
          },
        ]),
      ],
    });
  });

  async function navigate(url: string) {
    TestBed.createComponent(Outlet);
    await TestBed.inject(Router).navigateByUrl(url);
    return TestBed.inject(BreadcrumbService).breadcrumbs();
  }

  it('collects breadcrumbs from route data', async () => {
    expect(await navigate('/dashboard')).toEqual([
      { label: 'Dashboard', url: '/dashboard' },
    ]);
  });

  it('builds nested trails with each level linking to its own URL', async () => {
    expect(await navigate('/invitations/42')).toEqual([
      { label: 'Invitations', url: '/invitations' },
      { label: 'Details', url: '/invitations/42' },
    ]);
  });

  it('does not repeat a parent breadcrumb on a child without one', async () => {
    expect(await navigate('/invitations')).toEqual([
      { label: 'Invitations', url: '/invitations' },
    ]);
  });
});
