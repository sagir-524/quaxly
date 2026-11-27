import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { can, type Permission, type StockTransfer } from '@quaxly/shared';
import { AuthService } from '../../../../core/services/auth.service';
import { StockTransferDetail } from './stock-transfer-detail';

const ID = '0b7e2d4c-1f3a-4c5d-9e8f-0000000000ff';
const ADA = { id: '0b7e2d4c-1f3a-4c5d-9e8f-0000000000c0', name: 'Ada' };

function transfer(overrides: Partial<StockTransfer> = {}): StockTransfer {
  return {
    id: ID,
    number: 42,
    status: 'pending',
    fromWarehouse: { id: '0b7e2d4c-1f3a-4c5d-9e8f-0000000000a0', name: 'Gazipur' },
    toWarehouse: { id: '0b7e2d4c-1f3a-4c5d-9e8f-0000000000b0', name: 'Khulna' },
    note: null,
    estimatedDeliveryAt: null,
    requestedBy: ADA,
    items: [
      {
        id: '0b7e2d4c-1f3a-4c5d-9e8f-000000000011',
        productBrand: {
          id: '0b7e2d4c-1f3a-4c5d-9e8f-000000000001',
          productId: '0b7e2d4c-1f3a-4c5d-9e8f-000000000002',
          productName: 'LED bulb',
          brandId: '0b7e2d4c-1f3a-4c5d-9e8f-000000000003',
          brandName: 'Lumora',
          sku: null,
          unit: 'pcs',
        },
        quantity: '4.000',
      },
    ],
    events: [
      {
        id: '0b7e2d4c-1f3a-4c5d-9e8f-000000000021',
        fromStatus: null,
        toStatus: 'pending',
        actor: ADA,
        note: null,
        estimatedDeliveryAt: null,
        createdAt: '2026-11-02T10:00:00.000Z',
      },
    ],
    createdAt: '2026-11-02T10:00:00.000Z',
    updatedAt: '2026-11-02T10:00:00.000Z',
    ...overrides,
  };
}

describe('StockTransferDetail', () => {
  const user = signal<{ id: string; isSuperadmin: boolean; permissions: Permission[] }>({
    id: '1',
    isSuperadmin: false,
    permissions: [],
  });
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(
          [{ path: 'transfers/:id', component: StockTransferDetail }],
          withComponentInputBinding(),
        ),
        {
          provide: AuthService,
          useValue: { user, can: (...p: Permission[]) => can(user(), ...p) },
        },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  async function render(value: StockTransfer, permissions: Permission[], superadmin = false) {
    user.set({ id: '1', isSuperadmin: superadmin, permissions });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/transfers/${ID}`, StockTransferDetail);
    TestBed.tick();
    backend.expectOne(`/api/stock-transfers/${ID}`).flush(value);
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    const root = harness.routeNativeElement as HTMLElement;
    const buttons = [...root.querySelectorAll('app-page-header button')].map((b) =>
      b.textContent?.trim(),
    );
    return { root, buttons };
  }

  it('lets an approver approve or decline a pending request', async () => {
    const { buttons } = await render(transfer(), [
      'stock-transfers.view',
      'stock-transfers.approve',
      'stock-transfers.process',
    ]);
    expect(buttons).toEqual(['Decline', 'Approve']);
  });

  it('lets a requester only cancel a pending request', async () => {
    const { buttons } = await render(transfer(), [
      'stock-transfers.view',
      'stock-transfers.request',
    ]);
    expect(buttons).toEqual(['Cancel transfer']);
  });

  it('offers the next processing step, and cancel before pickup', async () => {
    const approved = await render(transfer({ status: 'approved' }), [], true);
    expect(approved.buttons).toEqual(['Cancel transfer', 'Mark picked up']);
  });

  it('can’t be cancelled once picked up', async () => {
    const { buttons } = await render(transfer({ status: 'picked_up' }), [], true);
    expect(buttons).toEqual(['Mark delivered']);
  });

  it('shows no actions to someone who can only view', async () => {
    const { buttons } = await render(transfer({ status: 'delivered' }), [
      'stock-transfers.view',
    ]);
    expect(buttons).toEqual([]);
  });

  it('shows the status history with who did what and why', async () => {
    const { root } = await render(
      transfer({
        status: 'cancelled',
        events: [
          ...transfer().events,
          {
            id: '0b7e2d4c-1f3a-4c5d-9e8f-000000000022',
            fromStatus: 'pending',
            toStatus: 'cancelled',
            actor: { id: '0b7e2d4c-1f3a-4c5d-9e8f-0000000000c1', name: 'Grace' },
            note: 'Requested by mistake',
            estimatedDeliveryAt: null,
            createdAt: '2026-11-02T11:00:00.000Z',
          },
        ],
      }),
      ['stock-transfers.view'],
    );
    const history = [...root.querySelectorAll('ol li')].map((li) =>
      li.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(history).toHaveLength(2);
    expect(history[0]).toContain('Requested by Ada');
    expect(history[1]).toContain('Cancelled by Grace');
    expect(history[1]).toContain('Reason: Requested by mistake');
  });
});
