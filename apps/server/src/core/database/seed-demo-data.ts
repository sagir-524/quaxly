/**
 * Dummy warehouses, brands, suppliers and a product catalogue for development,
 * inserted by `db:seed`.
 * Idempotent: a record is skipped when one with the same name (case-insensitive)
 * already exists, so edits and deletions made in the app are left alone.
 */
import { inArray, sql } from 'drizzle-orm';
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

  console.log(
    `Demo data: ${warehouses.length} warehouses, ${brands.length} brands, ${suppliers.length} suppliers, ` +
      `${catalogue.products} products (${catalogue.items} brand items) added`,
  );
}
