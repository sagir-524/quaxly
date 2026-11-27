/**
 * Dummy warehouses, brands, suppliers and a product catalogue for development,
 * inserted by `db:seed`.
 * Idempotent: a record is skipped when one with the same name (case-insensitive)
 * already exists, so edits and deletions made in the app are left alone.
 */
import { and, asc, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Database } from './database.types';
import * as schema from './schema';

type DemoAddress = Omit<schema.NewAddress, 'id' | 'createdAt' | 'updatedAt'>;

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

const WAREHOUSES: Array<{
  name: string;
  description?: string;
  phone?: string;
  deactivated?: boolean;
  address: DemoAddress;
}> = [
  {
    name: 'Dhaka Central Warehouse',
    description: 'Main distribution hub for the Dhaka division.',
    phone: '+8801711000001',
    address: { label: 'Main warehouse', line1: 'Plot 12, Road 7, Tejgaon I/A', city: 'Dhaka', postalCode: '1208', country: 'BD' },
  },
  {
    name: 'Chattogram Port Depot',
    description: 'Receives imported goods close to the port.',
    phone: '+8801711000002',
    address: { line1: '45 Strand Road, Sadarghat', city: 'Chattogram', postalCode: '4000', country: 'BD' },
  },
  {
    name: 'Gazipur Fulfilment Centre',
    description: 'Online order picking and packing.',
    address: { line1: 'Shed 3, BSCIC Industrial Estate', city: 'Gazipur', postalCode: '1700', country: 'BD' },
  },
  {
    name: 'Sylhet Regional Store',
    phone: '+8801711000004',
    address: { line1: '22 Zindabazar Road', city: 'Sylhet', postalCode: '3100', country: 'BD' },
  },
  {
    name: 'Khulna Cold Storage',
    description: 'Temperature-controlled storage for perishables.',
    address: { line1: '8 Khan Jahan Ali Road', city: 'Khulna', postalCode: '9100', country: 'BD' },
  },
  {
    name: 'Rajshahi Overflow Store',
    description: 'Seasonal overflow space. Closed for renovation.',
    deactivated: true,
    address: { line1: '3 Shaheb Bazar', city: 'Rajshahi', postalCode: '6100', country: 'BD' },
  },
  {
    name: 'Narayanganj Bulk Yard',
    description: 'Bulky and palletised goods.',
    phone: '+8801711000007',
    address: { line1: 'Ghat 5, BSCIC Road, Fatullah', city: 'Narayanganj', postalCode: '1400', country: 'BD' },
  },
  {
    name: 'Kolkata Transit Hub',
    description: 'Cross-border transit storage.',
    address: { line1: '17 Park Circus', line2: 'Unit 4B', city: 'Kolkata', state: 'West Bengal', postalCode: '700017', country: 'IN' },
  },
];

const BRANDS: Array<{
  name: string;
  description?: string;
  websiteUrl?: string;
  logoUrl?: string;
  deactivated?: boolean;
}> = [
  { name: 'Lumora', description: 'Home lighting and smart bulbs.', websiteUrl: 'https://lumora.example.com' },
  { name: 'Northpeak Outdoor', description: 'Hiking and camping gear.', websiteUrl: 'https://northpeak.example.com' },
  { name: 'Kettle & Crumb', description: 'Kitchenware and bakeware.' },
  { name: 'Velra', description: 'Everyday skincare.', websiteUrl: 'https://velra.example.com' },
  { name: 'Bitforge', description: 'Computer accessories and peripherals.', websiteUrl: 'https://bitforge.example.com' },
  { name: 'Greenleaf Organics', description: 'Organic teas and spices.' },
  { name: 'Tidewater', description: 'Swimwear and beach accessories.' },
  { name: 'Oakhaven Furniture', description: 'Solid-wood home furniture.', websiteUrl: 'https://oakhaven.example.com' },
  { name: 'Pebble Kids', description: 'Toys and learning games.' },
  { name: 'Ironclad Tools', description: 'Discontinued hand tools line.', deactivated: true },
];

const SUPPLIERS: Array<{
  name: string;
  contactName?: string;
  email?: string;
  phone?: string;
  websiteUrl?: string;
  notes?: string;
  deactivated?: boolean;
  address?: DemoAddress;
}> = [
  {
    name: 'Bengal Trading Co.',
    contactName: 'Rafiq Ahmed',
    email: 'orders@bengaltrading.example.com',
    phone: '+8801812000001',
    notes: 'Net 30 payment terms.',
    address: { line1: '101 Motijheel C/A', city: 'Dhaka', postalCode: '1000', country: 'BD' },
  },
  {
    name: 'Meghna Packaging Ltd.',
    contactName: 'Nusrat Jahan',
    email: 'sales@meghnapack.example.com',
    phone: '+8801812000002',
    websiteUrl: 'https://meghnapack.example.com',
    address: { line1: 'Plot 9, Meghnaghat Economic Zone', city: 'Narayanganj', country: 'BD' },
  },
  {
    name: 'Padma Electronics Wholesale',
    contactName: 'Tanvir Hossain',
    email: 'info@padmaelec.example.com',
    address: { line1: '56 Elephant Road', city: 'Dhaka', postalCode: '1205', country: 'BD' },
  },
  {
    name: 'Karnaphuli Textiles',
    contactName: 'Sharmin Akter',
    phone: '+8801812000004',
    notes: 'Minimum order: 500 units.',
    address: { line1: '14 Agrabad C/A', city: 'Chattogram', postalCode: '4100', country: 'BD' },
  },
  {
    name: 'Surma Tea Estates',
    contactName: 'Abdul Karim',
    email: 'supply@surmatea.example.com',
    address: { line1: 'Malnicherra Road', city: 'Sylhet', country: 'BD' },
  },
  {
    name: 'Sundarban Agro Supplies',
    contactName: 'Mitu Das',
    phone: '+8801812000006',
  },
  {
    name: 'Delta Hardware Imports',
    contactName: 'Imran Khan',
    email: 'imports@deltahw.example.com',
    websiteUrl: 'https://deltahw.example.com',
    address: { line1: '7 Nawabpur Road', city: 'Dhaka', postalCode: '1100', country: 'BD' },
  },
  {
    name: 'Ganges Logistics & Supply',
    contactName: 'Priya Sen',
    email: 'hello@gangessupply.example.com',
    address: { line1: '88 Salt Lake Sector V', city: 'Kolkata', state: 'West Bengal', postalCode: '700091', country: 'IN' },
  },
  {
    name: 'Shapla Plastics',
    contactName: 'Jahid Hasan',
    notes: 'Contract ended; kept for reference.',
    deactivated: true,
    address: { line1: '23 Tongi I/A', city: 'Gazipur', country: 'BD' },
  },
  {
    name: 'Rupsha Fisheries Co-op',
    contactName: 'Salma Begum',
    phone: '+8801812000010',
    address: { line1: 'Rupsha Ghat Road', city: 'Khulna', postalCode: '9100', country: 'BD' },
  },
];

/** Category tree: top-level name → subcategory names. */
const CATEGORIES: Record<string, string[]> = {
  Electronics: ['Lighting', 'Computer Accessories'],
  'Home & Kitchen': ['Cookware', 'Furniture'],
  Grocery: ['Tea & Spices'],
  Outdoor: [],
};

/**
 * Generic products, each with the brands that make it (our sell price) and what
 * suppliers charge us for each brand's item (cost price).
 */
const PRODUCTS: Array<{
  name: string;
  description?: string;
  unit: string;
  categories: string[];
  items: Array<{
    brand: string;
    sku: string;
    sellPrice: string;
    suppliers: Array<[supplier: string, costPrice: string]>;
  }>;
}> = [
  {
    name: '9W LED Bulb',
    description: 'E27 base, warm white, 806 lumens.',
    unit: 'pcs',
    categories: ['Lighting'],
    items: [
      { brand: 'Lumora', sku: 'LUM-LED9-E27', sellPrice: '180.00', suppliers: [['Padma Electronics Wholesale', '118.00'], ['Bengal Trading Co.', '124.50']] },
      { brand: 'Bitforge', sku: 'BTF-LED9', sellPrice: '150.00', suppliers: [['Padma Electronics Wholesale', '96.00']] },
    ],
  },
  {
    name: 'Smart Wi-Fi Bulb',
    description: 'Colour changing, app and voice controlled.',
    unit: 'pcs',
    categories: ['Lighting', 'Electronics'],
    items: [
      { brand: 'Lumora', sku: 'LUM-SMART-RGB', sellPrice: '1450.00', suppliers: [['Padma Electronics Wholesale', '980.00'], ['Ganges Logistics & Supply', '940.00']] },
    ],
  },
  {
    name: 'Wireless Mouse',
    description: '2.4 GHz, silent click.',
    unit: 'pcs',
    categories: ['Computer Accessories'],
    items: [
      { brand: 'Bitforge', sku: 'BTF-MOUSE-W1', sellPrice: '850.00', suppliers: [['Padma Electronics Wholesale', '560.00'], ['Delta Hardware Imports', '585.00']] },
    ],
  },
  {
    name: 'USB-C Charging Cable 1m',
    unit: 'pcs',
    categories: ['Computer Accessories'],
    items: [
      { brand: 'Bitforge', sku: 'BTF-USBC-1M', sellPrice: '390.00', suppliers: [['Padma Electronics Wholesale', '210.00'], ['Bengal Trading Co.', '225.00'], ['Ganges Logistics & Supply', '198.00']] },
    ],
  },
  {
    name: 'Non-stick Frying Pan 24cm',
    unit: 'pcs',
    categories: ['Cookware'],
    items: [
      { brand: 'Kettle & Crumb', sku: 'KC-PAN-24', sellPrice: '1650.00', suppliers: [['Bengal Trading Co.', '1120.00']] },
    ],
  },
  {
    name: 'Camping Kettle 1L',
    description: 'Lightweight aluminium kettle.',
    unit: 'pcs',
    categories: ['Cookware', 'Outdoor'],
    items: [
      { brand: 'Kettle & Crumb', sku: 'KC-KETTLE-1L', sellPrice: '1290.00', suppliers: [['Bengal Trading Co.', '860.00']] },
      { brand: 'Northpeak Outdoor', sku: 'NPO-KETTLE-1L', sellPrice: '1490.00', suppliers: [['Delta Hardware Imports', '990.00'], ['Bengal Trading Co.', '1010.00']] },
    ],
  },
  {
    name: 'Green Tea',
    description: 'Loose-leaf green tea.',
    unit: 'kg',
    categories: ['Tea & Spices'],
    items: [
      { brand: 'Greenleaf Organics', sku: 'GLO-GTEA-1KG', sellPrice: '1800.00', suppliers: [['Surma Tea Estates', '1150.00'], ['Sundarban Agro Supplies', '1220.00']] },
    ],
  },
  {
    name: 'Oak Bedside Table',
    unit: 'pcs',
    categories: ['Furniture'],
    items: [
      { brand: 'Oakhaven Furniture', sku: 'OAK-BEDSIDE-01', sellPrice: '8900.00', suppliers: [['Bengal Trading Co.', '6200.00']] },
    ],
  },
  {
    name: 'Two-person Tent',
    description: 'Waterproof dome tent.',
    unit: 'pcs',
    categories: ['Outdoor'],
    items: [
      { brand: 'Northpeak Outdoor', sku: 'NPO-TENT-2P', sellPrice: '7400.00', suppliers: [['Karnaphuli Textiles', '4900.00'], ['Delta Hardware Imports', '5150.00']] },
    ],
  },
];

/** Adds the product catalogue. Products that already exist (by name) are skipped entirely. */
async function seedCatalogue(db: Database) {
  return db.transaction(async (tx) => {
    // Categories: insert the missing ones (matching by name among siblings).
    const categoryIds = new Map<string, string>();
    const existing = await tx
      .select({
        id: schema.categories.id,
        name: schema.categories.name,
        parentId: schema.categories.parentId,
      })
      .from(schema.categories);
    const find = (name: string, parentId: string | null) =>
      existing.find(
        (c) => c.parentId === parentId && c.name.toLowerCase() === name.toLowerCase(),
      )?.id;
    const ensure = async (name: string, parentId: string | null) => {
      let id = find(name, parentId);
      if (!id) {
        [{ id }] = await tx
          .insert(schema.categories)
          .values({ name, parentId })
          .returning({ id: schema.categories.id });
      }
      categoryIds.set(name, id);
      return id;
    };
    for (const [top, children] of Object.entries(CATEGORIES)) {
      const topId = await ensure(top, null);
      for (const child of children) await ensure(child, topId);
    }

    const byName = async (
      table: typeof schema.brands | typeof schema.suppliers,
      names: string[],
    ) => {
      const rows = await tx
        .select({ id: table.id, name: table.name })
        .from(table)
        .where(inArray(table.name, names));
      return new Map(rows.map((r) => [r.name, r.id]));
    };
    const brandIds = await byName(
      schema.brands,
      PRODUCTS.flatMap((p) => p.items.map((i) => i.brand)),
    );
    const supplierIds = await byName(
      schema.suppliers,
      PRODUCTS.flatMap((p) => p.items.flatMap((i) => i.suppliers.map(([s]) => s))),
    );

    const taken = new Set(
      (
        await tx
          .select({ name: sql<string>`lower(${schema.products.name})` })
          .from(schema.products)
      ).map((r) => r.name),
    );
    const products = PRODUCTS.filter((p) => !taken.has(p.name.toLowerCase()));
    let items = 0;
    for (const [i, p] of products.entries()) {
      const [product] = await tx
        .insert(schema.products)
        .values({
          name: p.name,
          description: p.description ?? null,
          unit: p.unit,
          createdAt: daysAgo(40 - i * 3),
        })
        .returning({ id: schema.products.id });
      await tx.insert(schema.productCategoryLinks).values(
        p.categories.map((c) => ({
          productId: product.id,
          categoryId: categoryIds.get(c) as string,
        })),
      );
      for (const item of p.items) {
        const brandId = brandIds.get(item.brand);
        if (!brandId) continue; // brand renamed or deleted in the app
        const [row] = await tx
          .insert(schema.productBrands)
          .values({ productId: product.id, brandId, sku: item.sku, sellPrice: item.sellPrice })
          .onConflictDoNothing()
          .returning({ id: schema.productBrands.id });
        if (!row) continue; // SKU already used
        items++;
        const prices = item.suppliers.flatMap(([supplier, costPrice]) => {
          const supplierId = supplierIds.get(supplier);
          return supplierId ? [{ productBrandId: row.id, supplierId, costPrice }] : [];
        });
        if (prices.length) await tx.insert(schema.supplierPrices).values(prices);
      }
    }
    return { products: products.length, items };
  });
}

/**
 * Opening stock: a stock-count adjustment per (active item, active warehouse) pair
 * with a made-up quantity, recorded by the first superadmin. Skipped once any stock movement exists.
 */
async function seedStock(db: Database): Promise<number> {
  const [{ movements }] = await db
    .select({ movements: count() })
    .from(schema.stockMovements);
  if (movements > 0) return 0;

  const [admin] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.isSuperadmin, true))
    .orderBy(asc(schema.users.createdAt))
    .limit(1);
  if (!admin) return 0;

  const [warehouses, items] = await Promise.all([
    db
      .select({ id: schema.warehouses.id })
      .from(schema.warehouses)
      .where(isNull(schema.warehouses.deactivatedAt))
      .orderBy(asc(schema.warehouses.name)),
    db
      .select({ id: schema.productBrands.id })
      .from(schema.productBrands)
      .innerJoin(schema.products, eq(schema.products.id, schema.productBrands.productId))
      .where(
        and(isNull(schema.productBrands.deactivatedAt), isNull(schema.products.deactivatedAt)),
      )
      .orderBy(asc(schema.productBrands.createdAt), asc(schema.productBrands.id)),
  ]);

  const levels: Array<typeof schema.stockLevels.$inferInsert> = [];
  const openings: Array<typeof schema.stockMovements.$inferInsert> = [];
  for (const [i, item] of items.entries()) {
    for (const [j, warehouse] of warehouses.entries()) {
      // Deterministic spread: some pairs empty, some low, some well stocked.
      const quantity = (i * 7 + j * 13) % 41;
      if (quantity === 0 && (i + j) % 3 !== 0) continue;
      const reorderLevel = i % 3 === 0 ? '10' : null;
      levels.push({
        warehouseId: warehouse.id,
        productBrandId: item.id,
        quantity: String(quantity),
        reorderLevel,
      });
      if (quantity > 0) {
        openings.push({
          warehouseId: warehouse.id,
          productBrandId: item.id,
          type: 'adjustment',
          reason: 'count',
          quantity: String(quantity),
          balanceAfter: String(quantity),
          note: 'Opening stock count',
          createdById: admin.id,
          createdAt: daysAgo(14 - ((i + j) % 14)),
        });
      }
    }
  }
  await db.transaction(async (tx) => {
    if (levels.length) await tx.insert(schema.stockLevels).values(levels);
    if (openings.length) await tx.insert(schema.stockMovements).values(openings);
  });
  return openings.length;
}

/** Statuses a demo transfer passes through, in order. */
const TRANSFER_FLOW = ['pending', 'approved', 'picked_up', 'delivered', 'received'] as const;
type DemoStatus = (typeof TRANSFER_FLOW)[number] | 'cancelled';

/**
 * A few demo transfer requests, one per workflow status, written the way the stock
 * transfers service would: approved/picked up/delivered ones hold a reservation at the
 * source; the received one has its out and in movements. Skipped if any exist.
 */
async function seedTransfers(db: Database): Promise<number> {
  const [{ transfers }] = await db
    .select({ transfers: count() })
    .from(schema.stockTransfers);
  if (transfers > 0) return 0;

  const [admin] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.isSuperadmin, true))
    .orderBy(asc(schema.users.createdAt))
    .limit(1);
  const warehouses = await db
    .select({ id: schema.warehouses.id })
    .from(schema.warehouses)
    .where(isNull(schema.warehouses.deactivatedAt))
    .orderBy(asc(schema.warehouses.name));
  if (!admin || warehouses.length < 2) return 0;

  const plans: Array<{ status: DemoStatus; from: number; to: number }> = [
    { status: 'pending', from: 0, to: 1 },
    { status: 'approved', from: 1, to: 0 },
    { status: 'picked_up', from: 0, to: 1 },
    { status: 'delivered', from: 1, to: 0 },
    { status: 'received', from: 0, to: 1 },
    { status: 'cancelled', from: 1, to: 0 },
  ];

  let created = 0;
  for (const [n, plan] of plans.entries()) {
    const from = warehouses[plan.from % warehouses.length].id;
    const to = warehouses[plan.to % warehouses.length].id;
    await db.transaction(async (tx) => {
      // Items with enough free stock at the source, different for every transfer.
      const levels = await tx
        .select({
          productBrandId: schema.stockLevels.productBrandId,
          quantity: schema.stockLevels.quantity,
          reserved: schema.stockLevels.reserved,
        })
        .from(schema.stockLevels)
        .where(
          and(
            eq(schema.stockLevels.warehouseId, from),
            sql`${schema.stockLevels.quantity} - ${schema.stockLevels.reserved} >= 8`,
          ),
        )
        .orderBy(asc(schema.stockLevels.productBrandId))
        .offset(Math.floor(n / 2) * 2)
        .limit(2);
      if (!levels.length) return;
      const items = levels.map((l, i) => ({
        productBrandId: l.productBrandId,
        quantity: String(2 + ((n + i) % 4)),
      }));

      const started = daysAgo(12 - n * 2);
      const at = (step: number) => new Date(started.getTime() + step * 3_600_000 * 6);
      const eta = plan.status === 'received' ? at(3) : daysAgo(-(2 + n));
      const steps: DemoStatus[] =
        plan.status === 'cancelled'
          ? ['pending', 'cancelled']
          : [...TRANSFER_FLOW.slice(0, TRANSFER_FLOW.indexOf(plan.status) + 1)];

      const [transfer] = await tx
        .insert(schema.stockTransfers)
        .values({
          fromWarehouseId: from,
          toWarehouseId: to,
          status: plan.status,
          note: n % 2 === 0 ? 'Restock for the weekend rush' : null,
          estimatedDeliveryAt: steps.includes('approved') ? eta : null,
          requestedById: admin.id,
          createdAt: started,
          updatedAt: at(steps.length - 1),
        })
        .returning({ id: schema.stockTransfers.id, number: schema.stockTransfers.number });
      await tx
        .insert(schema.stockTransferItems)
        .values(items.map((i) => ({ ...i, transferId: transfer.id })));
      await tx.insert(schema.stockTransferEvents).values(
        steps.map((status, i) => ({
          transferId: transfer.id,
          fromStatus: i === 0 ? null : steps[i - 1],
          toStatus: status,
          actorId: admin.id,
          note: status === 'cancelled' ? 'Requested by mistake' : null,
          estimatedDeliveryAt: status === 'approved' ? eta : null,
          createdAt: at(i),
        })),
      );

      const reserving = ['approved', 'picked_up', 'delivered'].includes(plan.status);
      for (const item of items) {
        const key = and(
          eq(schema.stockLevels.productBrandId, item.productBrandId),
          eq(schema.stockLevels.warehouseId, from),
        );
        if (reserving) {
          await tx
            .update(schema.stockLevels)
            .set({ reserved: sql`${schema.stockLevels.reserved} + ${item.quantity}::numeric` })
            .where(key);
        }
        if (plan.status !== 'received') continue;
        const note = `TR-${String(transfer.number).padStart(5, '0')}`;
        const [out] = await tx
          .update(schema.stockLevels)
          .set({ quantity: sql`${schema.stockLevels.quantity} - ${item.quantity}::numeric` })
          .where(key)
          .returning({ balance: schema.stockLevels.quantity });
        const [arrived] = await tx
          .insert(schema.stockLevels)
          .values({ warehouseId: to, productBrandId: item.productBrandId, quantity: item.quantity })
          .onConflictDoUpdate({
            target: [schema.stockLevels.warehouseId, schema.stockLevels.productBrandId],
            set: { quantity: sql`${schema.stockLevels.quantity} + excluded.quantity` },
          })
          .returning({ balance: schema.stockLevels.quantity });
        const leg = {
          productBrandId: item.productBrandId,
          transferId: transfer.id,
          note,
          createdById: admin.id,
          createdAt: at(steps.length - 1),
        };
        await tx.insert(schema.stockMovements).values([
          { ...leg, warehouseId: from, type: 'transfer_out', quantity: `-${item.quantity}`, balanceAfter: out.balance },
          { ...leg, warehouseId: to, type: 'transfer_in', quantity: item.quantity, balanceAfter: arrived.balance },
        ]);
      }
      created++;
    });
  }
  return created;
}

async function existingNames(
  db: Database,
  table: typeof schema.warehouses | typeof schema.brands | typeof schema.suppliers,
): Promise<Set<string>> {
  const rows = await db
    .select({ name: sql<string>`lower(${table.name})` })
    .from(table);
  return new Set(rows.map((r) => r.name));
}

export async function seedDemoData(db: Database): Promise<void> {
  let taken = await existingNames(db, schema.warehouses);
  const warehouses = WAREHOUSES.filter((w) => !taken.has(w.name.toLowerCase()));
  for (const [i, w] of warehouses.entries()) {
    await db.transaction(async (tx) => {
      const [address] = await tx
        .insert(schema.addresses)
        .values(w.address)
        .returning({ id: schema.addresses.id });
      await tx.insert(schema.warehouses).values({
        name: w.name,
        description: w.description ?? null,
        phone: w.phone ?? null,
        addressId: address.id,
        deactivatedAt: w.deactivated ? daysAgo(3) : null,
        createdAt: daysAgo(60 - i * 5),
      });
    });
  }

  taken = await existingNames(db, schema.brands);
  const brands = BRANDS.filter((b) => !taken.has(b.name.toLowerCase()));
  if (brands.length) {
    await db.insert(schema.brands).values(
      brands.map((b, i) => ({
        name: b.name,
        description: b.description ?? null,
        websiteUrl: b.websiteUrl ?? null,
        logoUrl: b.logoUrl ?? null,
        deactivatedAt: b.deactivated ? daysAgo(5) : null,
        createdAt: daysAgo(50 - i * 4),
      })),
    );
  }

  taken = await existingNames(db, schema.suppliers);
  const suppliers = SUPPLIERS.filter((s) => !taken.has(s.name.toLowerCase()));
  for (const [i, s] of suppliers.entries()) {
    await db.transaction(async (tx) => {
      const address = s.address
        ? (
            await tx
              .insert(schema.addresses)
              .values(s.address)
              .returning({ id: schema.addresses.id })
          )[0]
        : null;
      await tx.insert(schema.suppliers).values({
        name: s.name,
        contactName: s.contactName ?? null,
        email: s.email ?? null,
        phone: s.phone ?? null,
        websiteUrl: s.websiteUrl ?? null,
        notes: s.notes ?? null,
        addressId: address?.id ?? null,
        deactivatedAt: s.deactivated ? daysAgo(7) : null,
        createdAt: daysAgo(45 - i * 4),
      });
    });
  }

  const catalogue = await seedCatalogue(db);
  const openings = await seedStock(db);
  const transfers = await seedTransfers(db);

  console.log(
    `Demo data: ${warehouses.length} warehouses, ${brands.length} brands, ${suppliers.length} suppliers, ` +
      `${catalogue.products} products (${catalogue.items} brand items), ${openings} opening stock counts, ${transfers} stock transfers added`,
  );
}
