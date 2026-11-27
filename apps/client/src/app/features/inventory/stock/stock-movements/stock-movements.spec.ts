import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { StockMovement, StockMovementList } from '@quaxly/shared';
import { StockMovements } from './stock-movements';

const ITEM = {
  id: '0b7e2d4c-1f3a-4c5d-9e8f-000000000001',
  productId: '0b7e2d4c-1f3a-4c5d-9e8f-000000000002',
  productName: 'LED bulb',
  brandId: '0b7e2d4c-1f3a-4c5d-9e8f-000000000003',
  brandName: 'Lumora',
  sku: 'LUM-9W',
  unit: 'pcs',
};

const TRANSFER_OUT: StockMovement = {
  id: '0b7e2d4c-1f3a-4c5d-9e8f-000000000010',
  type: 'transfer_out',
  reason: null,
  quantity: '-4.000',
  balanceAfter: '6.000',
  warehouse: { id: '0b7e2d4c-1f3a-4c5d-9e8f-0000000000a0', name: 'Gazipur' },
  productBrand: ITEM,
  transfer: { id: '0b7e2d4c-1f3a-4c5d-9e8f-0000000000ff', number: 7 },
  counterpartWarehouse: { id: '0b7e2d4c-1f3a-4c5d-9e8f-0000000000b0', name: 'Khulna' },
  note: 'Rebalance',
  createdBy: { id: '0b7e2d4c-1f3a-4c5d-9e8f-0000000000c0', name: 'Ada' },
  createdAt: '2026-11-02T10:00:00.000Z',
};

describe('StockMovements', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'movements', component: StockMovements }]),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  async function render(url: string) {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, StockMovements);
    TestBed.tick();
    backend
      .expectOne((r) => r.url === '/api/warehouses')
      .flush({ items: [], total: 0, page: 1, pageSize: 100 });
    const request = backend.expectOne((r) => r.url === '/api/stock-movements');
    return { harness, request };
  }

  it('asks for whole local days, newest first, with the URL filters', async () => {
    const { request } = await render(
      '/movements?from=2026-11-01&to=2026-11-02&type=transfer_out',
    );
    const params = request.request.params;
    expect(params.get('from')).toBe(new Date(2026, 10, 1).toISOString());
    // The end day is inclusive: up to the start of the next day.
    expect(params.get('to')).toBe(new Date(2026, 10, 3).toISOString());
    expect(params.get('type')).toBe('transfer_out');
    expect(params.get('sort')).toBe('createdAt');
    expect(params.get('order')).toBe('desc');
    request.flush({ items: [], total: 0, page: 1, pageSize: 20 });
  });

  it('ignores invalid dates in the URL', async () => {
    const { request } = await render('/movements?from=yesterday&to=2026-13-45');
    expect(request.request.params.has('from')).toBe(false);
    expect(request.request.params.has('to')).toBe(false);
    request.flush({ items: [], total: 0, page: 1, pageSize: 20 });
  });

  it('shows a transfer leg with its direction, signed change and counterpart', async () => {
    const { harness, request } = await render('/movements');
    const page: StockMovementList = {
      items: [TRANSFER_OUT],
      total: 1,
      page: 1,
      pageSize: 20,
    };
    request.flush(page);
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();

    const row = (harness.routeNativeElement as HTMLElement).querySelector('tbody tr');
    const text = row?.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(text).toContain('Transfer out');
    expect(text).toContain('Lumora LED bulb');
    expect(text).toContain('Gazipur');
    expect(text).toContain('to Khulna');
    expect(text).toContain('−4 pcs');
    expect(text).toContain('TR-00007');
    expect(text).toContain('Rebalance');
    expect(text).toContain('Ada');
  });
});
