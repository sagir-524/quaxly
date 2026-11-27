import { BadRequestException, ConflictException } from '@nestjs/common';

const noopDecorator = () => () => undefined;
jest.mock('../../core/database', () => ({
  ...jest.requireActual('../../core/database/errors'),
  ...jest.requireActual('../../core/database/list-query'),
  InjectDb: noopDecorator,
}));

import type { Database, DbExecutor } from '../../core/database';
import { stockLevels, stockMovements } from '../../core/database/schema';
import { type LevelKey, type Posting, StockLedgerService } from './stock-ledger.service';

const USER = '01a218b2-5311-7d0c-8572-86fa7f306c00';
const ITEM = '01a218b2-5311-7d0c-8572-86fa7f306c01';
const WH = '01a218b2-5311-7d0c-8572-86fa7f306ca0';
const KEY: LevelKey = { warehouseId: WH, productBrandId: ITEM };

type Level = { quantity: number; reserved: number };
type Values = Record<string, unknown>;

/** A Postgres error as node-postgres raises it, wrapped by Drizzle. */
function pgError(code: string, constraint: string) {
  return Object.assign(new Error('query failed'), { cause: { code, constraint } });
}

/** What the next level UPDATE does (its SET/WHERE are opaque SQL here). */
type Op =
  | { kind: 'post'; posting: Posting }
  | { kind: 'reserve' | 'release'; quantity: number };

/**
 * A transaction that applies level writes to one in-memory level and records the
 * inserted movements. Like Postgres, it enforces the level's CHECK constraints, and
 * rejects an upsert whose proposed new row is negative.
 */
function setup(initial?: Level) {
  const state: { level?: Level; op?: Op } = { level: initial && { ...initial } };
  const movements: Values[] = [];

  const write = (next: Level) => {
    if (next.quantity < 0) throw pgError('23514', 'stock_levels_quantity_non_negative');
    if (next.reserved < 0 || next.reserved > next.quantity) {
      throw pgError('23514', 'stock_levels_reserved_valid');
    }
    state.level = next;
    return [{ balanceAfter: next.quantity.toFixed(3), id: 'level' }];
  };

  const tx = {
    insert: jest.fn((table: unknown) => ({
      values: (v: Values) => {
        if (table === stockLevels) {
          return {
            onConflictDoUpdate: () => ({
              returning: async () => {
                const q = Number(v['quantity']);
                if (q < 0) throw pgError('23514', 'stock_levels_quantity_non_negative');
                const level = state.level ?? { quantity: 0, reserved: 0 };
                return write({ ...level, quantity: level.quantity + q });
              },
            }),
          };
        }
        if (table === stockMovements) {
          return {
            returning: async () => {
              movements.push(v);
              return [{ id: `movement-${movements.length}` }];
            },
          };
        }
        throw new Error('unexpected insert');
      },
    })),
    update: jest.fn(() => ({
      set: () => ({
        where: () => ({
          returning: async () => {
            const { level, op } = state;
            if (!level || !op) return [];
            if (op.kind === 'post') {
              const delta = Number(op.posting.quantity);
              return write({
                quantity: level.quantity + delta,
                reserved: level.reserved + (op.posting.fromReserved ? delta : 0),
              });
            }
            const sign = op.kind === 'reserve' ? 1 : -1;
            return write({ ...level, reserved: level.reserved + sign * op.quantity });
          },
        }),
      }),
    })),
  };

  const ledger = new StockLedgerService({} as Database);
  const internals = ledger as unknown as Record<string, jest.Mock>;
  const applyDelta = internals['applyDelta'].bind(ledger);
  jest.spyOn(internals, 'applyDelta').mockImplementation((t: unknown, posting: Posting) => {
    state.op = { kind: 'post', posting };
    return applyDelta(t, posting);
  });
  jest
    .spyOn(ledger, 'notEnoughStockMessage')
    .mockImplementation(async () =>
      state.level
        ? `Not enough (available: ${state.level.quantity - state.level.reserved})`
        : 'Not enough (none)',
    );

  const run = {
    post: (posting: Omit<Posting, 'warehouseId' | 'productBrandId'>) =>
      ledger.post(tx as unknown as DbExecutor, { ...KEY, ...posting }, USER),
    reserve: (quantity: string) => {
      state.op = { kind: 'reserve', quantity: Number(quantity) };
      return ledger.reserve(tx as unknown as DbExecutor, KEY, quantity);
    },
    release: (quantity: string) => {
      state.op = { kind: 'release', quantity: Number(quantity) };
      return ledger.release(tx as unknown as DbExecutor, KEY, quantity);
    },
  };
  return { run, tx, state, movements, ledger };
}

describe('StockLedgerService.post', () => {
  it('creates the level on the first stock in and records the new balance', async () => {
    const { run, state, movements } = setup();
    await run.post({ type: 'adjustment', quantity: '10', reason: 'found' });
    expect(state.level).toEqual({ quantity: 10, reserved: 0 });
    expect(movements).toEqual([
      expect.objectContaining({
        warehouseId: WH,
        productBrandId: ITEM,
        type: 'adjustment',
        reason: 'found',
        quantity: '10',
        balanceAfter: '10.000',
        createdById: USER,
      }),
    ]);
  });

  it('takes stock out with an UPDATE, never an upsert', async () => {
    const { run, tx } = setup({ quantity: 3, reserved: 0 });
    await run.post({ type: 'adjustment', quantity: '-1', reason: 'lost' });
    expect(tx.update).toHaveBeenCalledWith(stockLevels);
    expect(tx.insert).not.toHaveBeenCalledWith(stockLevels);
  });

  it('409s instead of going below zero, without recording a movement', async () => {
    const { run, movements } = setup({ quantity: 3, reserved: 0 });
    await expect(
      run.post({ type: 'adjustment', quantity: '-5', reason: 'lost' }),
    ).rejects.toEqual(new ConflictException('Not enough (available: 3)'));
    expect(movements).toHaveLength(0);
  });

  it('409s when there is no stock level at all', async () => {
    const { run } = setup();
    await expect(
      run.post({ type: 'adjustment', quantity: '-1', reason: 'lost' }),
    ).rejects.toEqual(new ConflictException('Not enough (none)'));
  });

  it('won’t take reserved stock out with an adjustment', async () => {
    const { run, state } = setup({ quantity: 10, reserved: 8 });
    await expect(
      run.post({ type: 'adjustment', quantity: '-5', reason: 'damaged' }),
    ).rejects.toEqual(new ConflictException('Not enough (available: 2)'));
    expect(state.level).toEqual({ quantity: 10, reserved: 8 });
  });

  it('takes a received transfer’s out leg from the reservation', async () => {
    const { run, state, movements } = setup({ quantity: 10, reserved: 8 });
    await run.post({
      type: 'transfer_out',
      quantity: '-8',
      transferId: 'transfer',
      fromReserved: true,
    });
    expect(state.level).toEqual({ quantity: 2, reserved: 0 });
    expect(movements[0]).toMatchObject({ balanceAfter: '2.000', transferId: 'transfer' });
  });
});

describe('StockLedgerService.reserve / release', () => {
  it('reserves what is available', async () => {
    const { run, state } = setup({ quantity: 10, reserved: 3 });
    await run.reserve('7');
    expect(state.level).toEqual({ quantity: 10, reserved: 10 });
  });

  it('409s when reserving more than is available', async () => {
    const { run, state } = setup({ quantity: 10, reserved: 3 });
    await expect(run.reserve('8')).rejects.toEqual(
      new ConflictException('Not enough (available: 7)'),
    );
    expect(state.level).toEqual({ quantity: 10, reserved: 3 });
  });

  it('409s when reserving an item the warehouse has never held', async () => {
    const { run } = setup();
    await expect(run.reserve('1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('releases a reservation', async () => {
    const { run, state } = setup({ quantity: 10, reserved: 6 });
    await run.release('4');
    expect(state.level).toEqual({ quantity: 10, reserved: 2 });
  });
});

describe('StockLedgerService.assertActive', () => {
  function withRows(warehouses: unknown[], items: unknown[]) {
    const results = [warehouses, items];
    const where = jest.fn(async () => results.shift() ?? []);
    const from = () => ({ where, innerJoin: () => ({ where }) });
    const db = { select: jest.fn(() => ({ from })) };
    return new StockLedgerService(db as unknown as Database);
  }
  const active = { id: ITEM, deactivatedAt: null, productDeactivatedAt: null };

  it('passes for active warehouses and items', async () => {
    const ledger = withRows([{ id: WH, deactivatedAt: null }], [active]);
    await expect(ledger.assertActive([WH], [ITEM])).resolves.toBeUndefined();
  });

  it('refuses a deactivated warehouse', async () => {
    const ledger = withRows([{ id: WH, deactivatedAt: new Date() }], [active]);
    await expect(ledger.assertActive([WH], [ITEM])).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuses an item of a deactivated product', async () => {
    const ledger = withRows(
      [{ id: WH, deactivatedAt: null }],
      [{ ...active, productDeactivatedAt: new Date() }],
    );
    await expect(ledger.assertActive([WH], [ITEM])).rejects.toThrow(
      'The product item is deactivated',
    );
  });

  it('refuses a missing item', async () => {
    const ledger = withRows([{ id: WH, deactivatedAt: null }], []);
    await expect(ledger.assertActive([WH], [ITEM])).rejects.toThrow(
      'Product item not found',
    );
  });
});
