import { getMigrations } from "better-auth/db/migration";
import { BRANDS, DEFAULT_SIZES, PLACEHOLDER_ADDRESS, PLACEHOLDER_HOW, PLACEHOLDER_POLICY, PLACEHOLDER_SIZING, PLACEHOLDER_TIMELINE, type BrandId } from "./brands";
import { getPool } from "./db";
import { estimateFromShipDate, newId, newToken, parsePhone } from "./domain";
import { getAuth, getAuthOptions, ownerSeedHeaders } from "./auth";

const SCHEMA = `
create table if not exists agents (
  email text primary key,
  name text not null,
  role text not null,
  created_at timestamptz not null default now()
);
create table if not exists orders (
  id text primary key,
  brand text not null,
  order_number text not null,
  token text not null unique,
  customer_name text,
  phone_display text,
  phone_digits text,
  phone_area text,
  phone_last4 text,
  phone_masked boolean not null default false,
  address text,
  city text,
  state text,
  zip text,
  zip4 text,
  payment text,
  cod_amount text,
  amount text,
  status text not null,
  status_raw text,
  ship_date date,
  carrier text,
  tracking_number text,
  tracking_cod text,
  skybill text,
  grupo text,
  user_grupo text,
  expected_delivery date,
  delay_reason text,
  delay_ship_date date,
  delay_delivery_date date,
  card_paid boolean not null default false,
  stripe_session_id text,
  stripe_url text,
  card_paid_at timestamptz,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand, order_number)
);
create index if not exists orders_phone_idx on orders (brand, phone_area, phone_last4);
create table if not exists order_items (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  sku text,
  name text not null,
  size text,
  quantity integer not null default 1
);
create table if not exists exchanges (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  item_id text,
  item_name text,
  old_size text,
  new_size text not null,
  status text not null default 'new',
  notes text,
  handled_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists card_alerts (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  amount text,
  stripe_url text,
  status_snapshot text,
  tracking_snapshot text,
  slack_status text,
  resolved boolean not null default false,
  resolution text,
  resolution_note text,
  resolved_by text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create table if not exists brand_settings (
  brand text primary key,
  return_address text not null,
  policy text not null,
  faq_sizing text not null,
  faq_how text not null,
  faq_timeline text not null,
  sizes text not null,
  phone_display text not null,
  phone_tel text not null,
  updated_at timestamptz not null default now()
);
create table if not exists lookup_attempts (
  bucket text not null,
  created_at timestamptz not null default now()
);
create index if not exists lookup_attempts_bucket_idx on lookup_attempts (bucket, created_at);
create table if not exists tracking_lookups (
  carrier text not null,
  tracking_number text not null,
  expected_delivery text,
  detail text,
  fetched_at timestamptz not null default now(),
  primary key (carrier, tracking_number)
);
create table if not exists stripe_events (
  id text primary key,
  received_at timestamptz not null default now()
);
create table if not exists lookup_passes (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists agent_invites (
  id text primary key,
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_by text
);
`;

const OWNERS = [
  { email: "lfdiaz@smart-products.co", name: "Luis F Diaz" },
  { email: "online@smart-products.co", name: "MisslimBra" },
];

async function seedSettings() {
  const pool = getPool();
  for (const brand of Object.values(BRANDS)) {
    await pool.query(
      `insert into brand_settings (brand, return_address, policy, faq_sizing, faq_how, faq_timeline, sizes, phone_display, phone_tel)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       on conflict (brand) do nothing`,
      [
        brand.id,
        PLACEHOLDER_ADDRESS,
        PLACEHOLDER_POLICY,
        PLACEHOLDER_SIZING,
        PLACEHOLDER_HOW,
        PLACEHOLDER_TIMELINE,
        DEFAULT_SIZES.join(", "),
        brand.phoneDisplay,
        brand.phoneTel,
      ],
    );
  }
}

async function seedDemo() {
  const pool = getPool();
  const existing = await pool.query(`select 1 from orders where demo = true limit 1`);
  if (existing.rowCount) return;
  const samples: {
    brand: BrandId;
    orderNumber: string;
    name: string;
    phone: string;
    zip: string;
    status: string;
    raw: string;
    ship?: string;
    carrier?: string;
    tracking?: string;
    payment?: string;
    amount?: string;
    delay?: string;
    product: string;
    size: string;
  }[] = [
    { brand: "bnt", orderNumber: "DEMO-BNT-ENTREGADA", name: "Demo Ana", phone: "754-201-1001", zip: "33122", status: "entregada", raw: "ENTREGADA", ship: "2026-12-01", carrier: "USPS", tracking: "9400111899223344556677", product: "Serum BNT Demo", size: "M" },
    { brand: "bnt", orderNumber: "DEMO-BNT-CAMINO", name: "Demo Ana", phone: "754-201-1001", zip: "33122", status: "enviada", raw: "ENVIADA", ship: "2026-12-12", carrier: "UPS GROUND", tracking: "1Z999AA10123456784", product: "Serum BNT Demo", size: "L" },
    { brand: "bnt", orderNumber: "DEMO-BNT-DEMORA", name: "Demo Luis", phone: "918-xxx-4728", zip: "33012", status: "ingresada", raw: "INGRESADA", delay: "El laboratorio tardó este lote.", product: "Serum BNT Demo", size: "S" },
    { brand: "bnt", orderNumber: "DEMO-BNT-COD", name: "Demo Carmen", phone: "754-555-0199", zip: "33101", status: "enviada", raw: "ENVIADA", ship: "2026-12-13", carrier: "DELIVERY CAROL", tracking: "CAROL100200", payment: "Money Order", amount: "49.99", product: "Kit BNT Demo", size: "M" },
    { brand: "multiven", orderNumber: "DEMO-MV-ENTREGADA", name: "Demo Sofia", phone: "786-464-2001", zip: "33126", status: "entregada", raw: "ENTREGADA", ship: "2026-11-28", carrier: "UPS", tracking: "1Z999AA10987654321", product: "Crema Multiven Demo", size: "M" },
    { brand: "multiven", orderNumber: "DEMO-MV-CAMINO", name: "Demo Sofia", phone: "786-464-2001", zip: "33126", status: "enviada", raw: "ENVIADA", ship: "2026-12-11", carrier: "USPS", tracking: "9400111899001122334455", product: "Crema Multiven Demo", size: "L" },
    { brand: "multiven", orderNumber: "DEMO-MV-DEMORA", name: "Demo Pedro", phone: "305-xxx-1188", zip: "33133", status: "ingresada", raw: "HOLD", delay: "Falta inventario de esta crema.", product: "Crema Multiven Demo", size: "XL" },
    { brand: "multiven", orderNumber: "DEMO-MV-COD", name: "Demo Rosa", phone: "786-200-3344", zip: "33178", status: "enviada", raw: "ENVIADA", ship: "2026-12-13", carrier: "UPS GROUND", tracking: "1Z999AA10001112233", payment: "Money Order", amount: "59.00", product: "Kit Multiven Demo", size: "S" },
  ];
  for (const sample of samples) {
    const phone = parsePhone(sample.phone);
    const expected = sample.ship ? estimateFromShipDate(sample.ship) : null;
    const id = newId("ord");
    await pool.query(
      `insert into orders (
        id, brand, order_number, token, customer_name, phone_display, phone_digits, phone_area, phone_last4, phone_masked,
        zip, city, state, payment, amount, status, status_raw, ship_date, carrier, tracking_number, expected_delivery,
        delay_reason, delay_ship_date, delay_delivery_date, demo
      ) values (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'Doral','FL',$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,true
      )`,
      [
        id,
        sample.brand,
        sample.orderNumber,
        newToken(),
        sample.name,
        sample.phone,
        phone.digits,
        phone.area,
        phone.last4,
        phone.masked,
        sample.zip,
        sample.payment ?? null,
        sample.amount ?? null,
        sample.status,
        sample.raw,
        sample.ship ?? null,
        sample.carrier ?? null,
        sample.tracking ?? null,
        sample.delay ? "2026-12-28" : expected,
        sample.delay ?? null,
        sample.delay ? "2026-12-22" : null,
        sample.delay ? "2026-12-28" : null,
      ],
    );
    await pool.query(
      `insert into order_items (id, order_id, sku, name, size, quantity) values ($1,$2,$3,$4,$5,1)`,
      [newId("itm"), id, `SKU-${sample.size}`, sample.product, sample.size],
    );
  }
}

async function seedOwners() {
  const pool = getPool();
  for (const owner of OWNERS) {
    await pool.query(
      `insert into agents (email, name, role) values ($1,$2,'owner') on conflict (email) do nothing`,
      [owner.email, owner.name],
    );
  }
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (!password) return;
  const auth = getAuth();
  for (const owner of OWNERS) {
    const existing = await pool.query(`select id from "user" where lower(email) = lower($1)`, [owner.email]);
    if (existing.rowCount) continue;
    await auth.api.signUpEmail({
      body: { email: owner.email, password, name: owner.name },
      headers: ownerSeedHeaders(),
    });
  }
}

let pending: Promise<void> | null = null;

export function ensureReady() {
  if (!pending) {
    pending = run().catch((error) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}

async function run() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  await getPool().query(SCHEMA);
  await getPool().query(`alter table orders add column if not exists order_date date`);
  await getPool().query(`alter table orders add column if not exists delivered_date date`);
  await getPool().query(`
    update orders set order_date = '2026-11-20' where order_number = 'DEMO-BNT-ENTREGADA';
    update orders set order_date = '2026-12-08' where order_number = 'DEMO-BNT-CAMINO';
    update orders set order_date = '2026-12-02' where order_number = 'DEMO-BNT-DEMORA';
    update orders set order_date = '2026-12-10' where order_number = 'DEMO-BNT-COD';
    update orders set order_date = '2026-11-18' where order_number = 'DEMO-MV-ENTREGADA';
    update orders set order_date = '2026-12-09' where order_number = 'DEMO-MV-CAMINO';
    update orders set order_date = '2026-12-03' where order_number = 'DEMO-MV-DEMORA';
    update orders set order_date = '2026-12-11' where order_number = 'DEMO-MV-COD';
  `);
  const migrations = await getMigrations(getAuthOptions());
  await migrations.runMigrations();
  await seedOwners();
  await seedSettings();
  await seedDemo();
}
