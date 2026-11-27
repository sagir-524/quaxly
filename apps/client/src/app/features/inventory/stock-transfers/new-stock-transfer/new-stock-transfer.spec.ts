import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NewStockTransfer } from './new-stock-transfer';

const EMPTY_PAGE = { items: [], total: 0, page: 1, pageSize: 100 };

describe('NewStockTransfer', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(
          [{ path: 'transfers/new', component: NewStockTransfer }],
          withComponentInputBinding(),
        ),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  /** Answers every pending lookup (warehouses, item searches) with an empty page. */
  function flushLookups() {
    TestBed.tick();
    for (const request of backend.match(() => true)) request.flush(EMPTY_PAGE);
  }

  async function render(url = '/transfers/new') {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, NewStockTransfer);
    flushLookups();
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    const root = harness.routeNativeElement as HTMLElement;
    const rows = () => root.querySelectorAll('app-transfer-item-row');
    const button = (text: string) =>
      [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(text));
    return { harness, root, rows, button };
  }

  it('starts with one item that can’t be removed', async () => {
    const { rows, root } = await render();
    expect(rows()).toHaveLength(1);
    expect(root.querySelector('[aria-label="Remove item 1"]')).toBeNull();
  });

  it('adds and removes item rows', async () => {
    const { harness, rows, button, root } = await render();
    button('Add item')?.click();
    harness.fixture.detectChanges();
    flushLookups();
    harness.fixture.detectChanges();
    expect(rows()).toHaveLength(2);

    root.querySelector<HTMLButtonElement>('[aria-label="Remove item 2"]')?.click();
    harness.fixture.detectChanges();
    expect(rows()).toHaveLength(1);
  });

  it('sends nothing until the form is valid', async () => {
    const { harness, button } = await render();
    button('Request transfer')?.click();
    await harness.fixture.whenStable();
    flushLookups();
    backend.expectNone((r) => r.method === 'POST');
  });
});
