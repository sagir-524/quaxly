import { BadRequestException, ConflictException } from '@nestjs/common';
import type { StockTransferStatus } from '@quaxly/shared';

const noopDecorator = () => () => undefined;
jest.mock('../../core/database', () => ({
  ...jest.requireActual('../../core/database/errors'),
  ...jest.requireActual('../../core/database/list-query'),
  InjectDb: noopDecorator,
}));
// The barrel also pulls in the stock module (and auth); only the services are needed.
jest.mock('../stock', () => ({
  ...jest.requireActual('../stock/stock-ledger.service'),
  ...jest.requireActual('../stock/stock.service'),
}));

import type { Database } from '../../core/database';
import {
  stockTransferEvents,
  stockTransferItems,
  stockTransfers,
} from '../../core/database/schema';
import type { StockLedgerService } from '../stock';
import { StockTransfersService } from './stock-transfers.service';

const USER = '01a218b2-5311-7d0c-8572-86fa7f306c00';
const WH_A = '01a218b2-5311-7d0c-8572-86fa7f306ca0';
const WH_B = '01a218b2-5311-7d0c-8572-86fa7f306cb0';
const ITEM_1 = '01a218b2-5311-7d0c-8572-86fa7f306c01';
const ITEM_2 = '01a218b2-5311-7d0c-8572-86fa7f306c02';
const ID = '01a218b2-5311-7d0c-8572-86fa7f306cff';

type Values = Record<string, unknown>;

/** Which status each step may start from (what the guarded UPDATE matches). */
const ALLOWED_FROM: Record<StockTransferStatus, StockTransferStatus[]> = {
  pending: [],
  approved: ['pending'],
  picked_up: ['approved'],
  delivered: ['picked_up'],
  received: ['delivered'],
  cancelled: ['pending', 'approved'],
};

/**
 * A transaction over one in-memory transfer (A → B, two items). The status UPDATE
 * only matches when the transfer is in a status the target can be reached from,
 * like the real `WHERE status = $from`.
 */
function setup(status: StockTransferStatus, opts: { from?: string; to?: string } = {}) {
  const transfer = {
    id: ID,
    number: 42,
    status,
    fromWarehouseId: opts.from ?? WH_A,
    toWarehouseId: opts.to ?? WH_B,
  };
  const items = [
    { productBrandId: ITEM_1, quantity: '4' },
    { productBrandId: ITEM_2, quantity: '1.5' },
  ];
  const events: Values[] = [];
  const inserted: { transfers: Values[]; items: Values[] } = { transfers: [], items: [] };

  const rowsOf = (table: unknown) =>
    table === stockTransfers ? [transfer] : table === stockTransferItems ? items : [];
  const tx = {
    select: jest.fn(() => ({
      from: (table: unknown) => ({
        where: () => {
          const rows = rowsOf(table);
          return Object.assign(Promise.resolve(rows), {
            for: async () => rows,
            orderBy: async () => rows,
          });
        },
      }),
    })),
    update: jest.fn(() => ({
      set: (v: Values) => ({
        where: () => ({
          returning: async () => {
            const to = v['status'] as StockTransferStatus;
            if (!ALLOWED_FROM[to].includes(transfer.status)) return [];
            Object.assign(transfer, v);
            return [{ id: ID }];
          },
        }),
      }),
    })),
    insert: jest.fn((table: unknown) => ({
      values: (v: Values | Values[]) => {
        if (table === stockTransferEvents) events.push(v as Values);
        if (table === stockTransferItems) inserted.items.push(...(v as Values[]));
        if (table === stockTransfers) inserted.transfers.push(v as Values);
        return Object.assign(Promise.resolve(), {
          returning: async () => [{ id: ID }],
        });
      },
    })),
  };
  const db = {
    transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const ledger = {
    assertActive: jest.fn().mockResolvedValue(undefined),
    reserve: jest.fn().mockResolvedValue(undefined),
    release: jest.fn().mockResolvedValue(undefined),
    post: jest.fn().mockResolvedValue('movement'),
  };
  const service = new StockTransfersService(
    db as unknown as Database,
    ledger as unknown as StockLedgerService,
  );
  jest.spyOn(service, 'get').mockImplementation(async () => ({ id: ID }) as never);
  return { service, transfer, events, ledger, inserted };
}

const future = () => new Date(Date.now() + 86_400_000).toISOString();

describe('StockTransfersService.create', () => {
  it('saves the request, its items and a pending history row', async () => {
    const { service, inserted, events, ledger } = setup('pending');
    await service.create(
      {
        fromWarehouseId: WH_A,
        toWarehouseId: WH_B,
        items: [
          { productBrandId: ITEM_1, quantity: '4' },
          { productBrandId: ITEM_2, quantity: '1.5' },
        ],
        note: 'Weekend',
      },
      USER,
    );
    expect(ledger.assertActive).toHaveBeenCalledWith([WH_A, WH_B], [ITEM_1, ITEM_2]);
    expect(inserted.transfers).toEqual([
      expect.objectContaining({ fromWarehouseId: WH_A, requestedById: USER }),
    ]);
    expect(inserted.items).toHaveLength(2);
    expect(events).toEqual([
      expect.objectContaining({
        fromStatus: null,
        toStatus: 'pending',
        actorId: USER,
        note: 'Weekend',
      }),
    ]);
  });

  it('refuses duplicate items', async () => {
    const { service } = setup('pending');
    await expect(
      service.create(
        {
          fromWarehouseId: WH_A,
          toWarehouseId: WH_B,
          items: [
            { productBrandId: ITEM_1, quantity: '1' },
            { productBrandId: ITEM_1, quantity: '2' },
          ],
        },
        USER,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('StockTransfersService.approve', () => {
  it('reserves every item at the source and records the ETA', async () => {
    const { service, transfer, events, ledger } = setup('pending');
    const eta = future();
    await service.approve(ID, { estimatedDeliveryAt: eta }, USER);

    expect(ledger.reserve.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      [{ warehouseId: WH_A, productBrandId: ITEM_1 }, '4'],
      [{ warehouseId: WH_A, productBrandId: ITEM_2 }, '1.5'],
    ]);
    expect(transfer.status).toBe('approved');
    expect(events).toEqual([
      expect.objectContaining({
        fromStatus: 'pending',
        toStatus: 'approved',
        actorId: USER,
        estimatedDeliveryAt: new Date(eta),
      }),
    ]);
  });

  it('approves nothing when an item can’t be reserved', async () => {
    const { service, transfer, events, ledger } = setup('pending');
    ledger.reserve
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new ConflictException('Not enough stock'));
    await expect(
      service.approve(ID, { estimatedDeliveryAt: future() }, USER),
    ).rejects.toBeInstanceOf(ConflictException);
    // The transaction rolls back the first reservation; no status change is recorded.
    expect(transfer.status).toBe('pending');
    expect(events).toHaveLength(0);
  });

  it('needs an ETA in the future', async () => {
    const { service, ledger } = setup('pending');
    await expect(
      service.approve(ID, { estimatedDeliveryAt: new Date(Date.now() - 1000).toISOString() }, USER),
    ).rejects.toThrow('must be in the future');
    expect(ledger.reserve).not.toHaveBeenCalled();
  });

  it('409s when the transfer is no longer pending', async () => {
    const { service, events, ledger } = setup('approved');
    await expect(
      service.approve(ID, { estimatedDeliveryAt: future() }, USER),
    ).rejects.toEqual(new ConflictException('This transfer is approved'));
    expect(ledger.reserve).not.toHaveBeenCalled();
    expect(events).toHaveLength(0);
  });
});

describe('StockTransfersService.cancel', () => {
  it('cancels a pending transfer without touching stock', async () => {
    const { service, transfer, events, ledger } = setup('pending');
    await service.cancel(ID, { reason: 'Not needed' }, USER);
    expect(ledger.release).not.toHaveBeenCalled();
    expect(transfer.status).toBe('cancelled');
    expect(events).toEqual([
      expect.objectContaining({
        fromStatus: 'pending',
        toStatus: 'cancelled',
        note: 'Not needed',
      }),
    ]);
  });

  it('releases the reservation of an approved transfer', async () => {
    const { service, events, ledger } = setup('approved');
    await service.cancel(ID, { reason: 'No van' }, USER);
    expect(ledger.release.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      [{ warehouseId: WH_A, productBrandId: ITEM_1 }, '4'],
      [{ warehouseId: WH_A, productBrandId: ITEM_2 }, '1.5'],
    ]);
    expect(events[0]).toMatchObject({ fromStatus: 'approved', toStatus: 'cancelled' });
  });

  it('409s once the transfer has been picked up', async () => {
    const { service, ledger, events } = setup('picked_up');
    await expect(service.cancel(ID, { reason: 'Too late' }, USER)).rejects.toEqual(
      new ConflictException('This transfer is picked up'),
    );
    expect(ledger.release).not.toHaveBeenCalled();
    expect(events).toHaveLength(0);
  });
});

describe('StockTransfersService pickup / deliver', () => {
  it('moves through pickup and delivery, one history row each', async () => {
    const { service, transfer, events } = setup('approved');
    await service.pickup(ID, { note: 'Van 3' }, USER);
    await service.deliver(ID, {}, USER);
    expect(transfer.status).toBe('delivered');
    expect(events).toEqual([
      expect.objectContaining({ fromStatus: 'approved', toStatus: 'picked_up', note: 'Van 3' }),
      expect.objectContaining({ fromStatus: 'picked_up', toStatus: 'delivered', note: null }),
    ]);
  });

  it('409s on a step out of order', async () => {
    const { service, events } = setup('pending');
    await expect(service.deliver(ID, {}, USER)).rejects.toEqual(
      new ConflictException('This transfer is pending'),
    );
    expect(events).toHaveLength(0);
  });
});

describe('StockTransfersService.receive', () => {
  it('posts an out leg from the reservation and an in leg per item', async () => {
    const { service, transfer, events, ledger } = setup('delivered');
    await service.receive(ID, {}, USER);

    const postings = ledger.post.mock.calls.map((c) => c[1]);
    expect(postings).toHaveLength(4);
    expect(postings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          warehouseId: WH_A,
          productBrandId: ITEM_1,
          type: 'transfer_out',
          quantity: '-4',
          fromReserved: true,
          transferId: ID,
          note: 'TR-00042',
        }),
        expect.objectContaining({
          warehouseId: WH_B,
          productBrandId: ITEM_1,
          type: 'transfer_in',
          quantity: '4',
          transferId: ID,
        }),
        expect.objectContaining({ warehouseId: WH_A, productBrandId: ITEM_2, quantity: '-1.5' }),
        expect.objectContaining({ warehouseId: WH_B, productBrandId: ITEM_2, quantity: '1.5' }),
      ]),
    );
    expect(transfer.status).toBe('received');
    expect(events).toEqual([
      expect.objectContaining({ fromStatus: 'delivered', toStatus: 'received' }),
    ]);
  });

  it('posts in warehouse-then-item order, whichever way stock moves', async () => {
    const { service, ledger } = setup('delivered', { from: WH_B, to: WH_A });
    await service.receive(ID, {}, USER);
    const order = ledger.post.mock.calls.map((c) => [c[1].warehouseId, c[1].productBrandId]);
    expect(order).toEqual([
      [WH_A, ITEM_1],
      [WH_A, ITEM_2],
      [WH_B, ITEM_1],
      [WH_B, ITEM_2],
    ]);
  });

  it('409s before delivery', async () => {
    const { service, ledger } = setup('picked_up');
    await expect(service.receive(ID, {}, USER)).rejects.toBeInstanceOf(ConflictException);
    expect(ledger.post).not.toHaveBeenCalled();
  });
});
