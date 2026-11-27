/**
 * Dummy warehouses, brands and suppliers for development, inserted by `db:seed`.
 * Idempotent: a record is skipped when one with the same name (case-insensitive)
 * already exists, so edits and deletions made in the app are left alone.
 */
import { sql } from 'drizzle-orm';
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

  console.log(
    `Demo data: ${warehouses.length} warehouses, ${brands.length} brands, ${suppliers.length} suppliers added`,
  );
}
