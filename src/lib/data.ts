import { draftsFromRecords, estimateFromShipDate, headerSuggestions, isUnshipped, newId, newToken, parsePhone, recordsFromTable, type OrderDraft, type OrderField, zipsMatch } from "./domain";
import { getPool } from "./db";
import { ensureReady } from "./setup";
import { notifyCardPayment } from "./notify";

export type OrderRow = {
  id: string;
  brand: string;
  order_number: string;
  token: string;
  customer_name: string | null;
  phone_display: string | null;
  phone_digits: string | null;
  phone_area: string | null;
  phone_last4: string | null;
  phone_masked: boolean;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  zip4: string | null;
  payment: string | null;
  cod_amount: string | null;
  amount: string | null;
  status: string;
  status_raw: string | null;
  order_date: string | null;
  ship_date: string | null;
  carrier: string | null;
  tracking_number: string | null;
  tracking_cod: string | null;
  skybill: string | null;
  grupo: string | null;
  user_grupo: string | null;
  expected_delivery: string | null;
  delivered_date: string | null;
  delay_reason: string | null;
  delay_ship_date: string | null;
  delay_delivery_date: string | null;
  card_paid: boolean;
  stripe_session_id: string | null;
  stripe_url: string | null;
  demo: boolean;
  created_at: string;
};

export type ItemRow = { id: string; order_id: string; sku: string | null; name: string; size: string | null; quantity: number };

const ORDER_COLUMNS = `id, brand, order_number, token, customer_name, phone_display, phone_digits, phone_area, phone_last4, phone_masked,
  address, city, state, zip, zip4, payment, cod_amount, amount, status, status_raw, order_date::text, ship_date::text, carrier, tracking_number, tracking_cod,
  skybill, grupo, user_grupo, expected_delivery::text, delivered_date::text, delay_reason, delay_ship_date::text, delay_delivery_date::text, card_paid,
  stripe_session_id, stripe_url, demo, created_at::text`;

export async function getOrderByToken(token: string) {
  await ensureReady();
  const rows = await getPool().query<OrderRow>(`select ${ORDER_COLUMNS} from orders where token = $1`, [token]);
  return rows.rows[0] ?? null;
}

export async function itemsFor(orderId: string) {
  await ensureReady();
  const rows = await getPool().query<ItemRow>(
    `select id, order_id, sku, name, size, quantity from order_items where order_id = $1 order by name`,
    [orderId],
  );
  return rows.rows;
}

export async function issueLookupPass(orderId: string) {
  await ensureReady();
  const pass = newToken();
  await getPool().query(`delete from lookup_passes where expires_at < now()`);
  await getPool().query(
    `insert into lookup_passes (id, order_id, expires_at) values ($1, $2, now() + interval '30 minutes')`,
    [pass, orderId],
  );
  return pass;
}

export async function getOrderByPass(pass: string) {
  await ensureReady();
  const rows = await getPool().query<OrderRow>(
    `select ${ORDER_COLUMNS} from orders
     where id = (select order_id from lookup_passes where id = $1 and expires_at > now())`,
    [pass],
  );
  return rows.rows[0] ?? null;
}

export async function lookupOrders(input: { brand: string; phone: string; zip?: string }) {
  await ensureReady();
  const phone = parsePhone(input.phone);
  if (!phone.area || !phone.last4) return { error: "phone" as const };
  const rows = await getPool().query<OrderRow>(
    `select ${ORDER_COLUMNS} from orders
     where brand = $1 and phone_area = $2 and phone_last4 = $3
     order by coalesce(order_date, ship_date) desc nulls last, created_at desc`,
    [input.brand, phone.area, phone.last4],
  );
  const exact = phone.digits
    ? rows.rows.filter((row) => row.phone_digits && row.phone_digits === phone.digits)
    : [];
  const partial = rows.rows.filter((row) => !exact.includes(row));
  const needsZip = exact.length === 0;
  const pool = needsZip ? rows.rows : exact;
  if (pool.length === 0) return { error: "not_found" as const };
  if (needsZip && !input.zip) return { needsZip: true as const, count: pool.length };
  const visible = needsZip ? pool.filter((row) => zipsMatch(row.zip, input.zip || "")) : pool;
  if (visible.length === 0) return { error: "zip" as const };
  return { orders: visible, needsZip: false as const };
}

function phoneColumns(phone: string | undefined) {
  if (!phone) return null;
  const parsed = parsePhone(phone);
  return {
    phone_display: phone,
    phone_digits: parsed.digits,
    phone_area: parsed.area,
    phone_last4: parsed.last4,
    phone_masked: parsed.masked || !parsed.digits,
  };
}

export async function importDrafts(brand: string, drafts: OrderDraft[]) {
  await ensureReady();
  const client = await getPool().connect();
  let created = 0;
  let updated = 0;
  try {
    await client.query("begin");
    for (const draft of drafts) {
      const existing = await client.query<OrderRow>(
        `select ${ORDER_COLUMNS} from orders where brand = $1 and order_number = $2`,
        [brand, draft.orderNumber],
      );
      const current = existing.rows[0];
      const phone = phoneColumns(draft.phone);
      const shipped = Boolean(draft.tracking?.trim());
      const delivered = Boolean(draft.deliveredDate) && draft.status !== "cancelada" && draft.status !== "retornada";
      const status = delivered ? "entregada" : (draft.status ?? "ingresada");
      const expected = draft.shipDate ? estimateFromShipDate(draft.shipDate) : null;
      if (!current) {
        const id = newId("ord");
        await client.query(
          `insert into orders (
            id, brand, order_number, token, customer_name, phone_display, phone_digits, phone_area, phone_last4, phone_masked,
            address, city, state, zip, zip4, payment, cod_amount, amount, status, status_raw, order_date, ship_date, carrier,
            tracking_number, tracking_cod, skybill, grupo, user_grupo, expected_delivery, delivered_date
          ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30)`,
          [
            id, brand, draft.orderNumber, newToken(), draft.customerName ?? null,
            phone?.phone_display ?? null, phone?.phone_digits ?? null, phone?.phone_area ?? null, phone?.phone_last4 ?? null, phone?.phone_masked ?? false,
            draft.address ?? null, draft.city ?? null, draft.state ?? null, draft.zip ?? null, draft.zip4 ?? null,
            draft.payment ?? null, draft.codAmount ?? null, draft.amount ?? null, status, draft.statusRaw ?? null,
            draft.orderDate ?? null, draft.shipDate ?? null, draft.carrier ?? null, draft.tracking ?? null, draft.trackingCod ?? null, draft.skybill ?? null,
            draft.grupo ?? null, draft.userGrupo ?? null, expected, draft.deliveredDate ?? null,
          ],
        );
        for (const item of draft.items) {
          await client.query(
            `insert into order_items (id, order_id, sku, name, size, quantity) values ($1,$2,$3,$4,$5,$6)`,
            [newId("itm"), id, item.sku ?? null, item.name, item.size ?? null, item.quantity],
          );
        }
        created += 1;
        continue;
      }
      const sets: string[] = [];
      const values: unknown[] = [];
      const set = (column: string, value: unknown) => {
        if (value === undefined || value === null || value === "") return;
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      };
      set("customer_name", draft.customerName);
      if (phone) {
        set("phone_display", phone.phone_display);
        set("phone_digits", phone.phone_digits);
        set("phone_area", phone.phone_area);
        set("phone_last4", phone.phone_last4);
        values.push(phone.phone_masked);
        sets.push(`phone_masked = $${values.length}`);
      }
      set("address", draft.address);
      set("city", draft.city);
      set("state", draft.state);
      set("zip", draft.zip);
      set("zip4", draft.zip4);
      set("payment", draft.payment);
      set("cod_amount", draft.codAmount);
      set("amount", draft.amount);
      set("status", delivered ? "entregada" : draft.status);
      set("status_raw", draft.statusRaw);
      set("order_date", draft.orderDate);
      set("ship_date", draft.shipDate);
      set("carrier", draft.carrier);
      set("tracking_number", draft.tracking);
      set("tracking_cod", draft.trackingCod);
      set("skybill", draft.skybill);
      set("grupo", draft.grupo);
      set("user_grupo", draft.userGrupo);
      if (draft.deliveredDate) set("delivered_date", draft.deliveredDate);
      if (expected && !current.delay_reason) set("expected_delivery", expected);
      if (shipped || delivered) {
        sets.push("delay_reason = null", "delay_ship_date = null", "delay_delivery_date = null");
      }
      if (sets.length) {
        values.push(current.id);
        sets.push("updated_at = now()");
        await client.query(`update orders set ${sets.join(", ")} where id = $${values.length}`, values);
      }
      if (draft.items.length) {
        await client.query(`delete from order_items where order_id = $1`, [current.id]);
        for (const item of draft.items) {
          await client.query(
            `insert into order_items (id, order_id, sku, name, size, quantity) values ($1,$2,$3,$4,$5,$6)`,
            [newId("itm"), current.id, item.sku ?? null, item.name, item.size ?? null, item.quantity],
          );
        }
      }
      updated += 1;
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
  return { created, updated };
}

export async function importMapped(brand: string, headers: string[], rows: string[][], mapping: (OrderField | "")[]) {
  const records = recordsFromTable(headers, rows, mapping);
  const parsed = draftsFromRecords(records);
  if (parsed.drafts.length > 5000) return { created: 0, updated: 0, errors: [{ row: 0, message: "Limit is 5000 orders" }] };
  const result = await importDrafts(brand, parsed.drafts);
  return { ...result, errors: parsed.errors };
}

export async function importJsonOrders(brand: string, value: unknown) {
  const list = Array.isArray(value)
    ? value
    : value && typeof value === "object" && Array.isArray((value as { orders?: unknown }).orders)
      ? (value as { orders: unknown[] }).orders
      : null;
  if (!list) return { created: 0, updated: 0, errors: [{ row: 0, message: "Expected an array of orders" }] };
  const records = list.map((entry) => {
    const record: Record<string, string> = {};
    if (!entry || typeof entry !== "object") return record;
    for (const [key, cell] of Object.entries(entry as Record<string, unknown>)) {
      const field = headerField(key);
      if (field && cell != null) record[field] = String(cell);
    }
    return record;
  });
  const parsed = draftsFromRecords(records);
  const result = await importDrafts(brand, parsed.drafts);
  return { ...result, errors: parsed.errors };
}

function headerField(key: string): OrderField | null {
  const known: OrderField[] = [
    "orderNumber", "status", "orderDate", "shipDate", "customerName", "address", "zip", "zip4", "city", "state", "amount",
    "codAmount", "payment", "carrier", "tracking", "trackingCod", "skybill", "grupo", "userGrupo", "product", "sku", "size", "quantity", "phone", "realDelivery",
  ];
  if (known.includes(key as OrderField)) return key as OrderField;
  return headerSuggestions(key)[0]?.field ?? null;
}

export async function publicOrder(order: OrderRow) {
  const items = await itemsFor(order.id);
  return {
    token: order.token,
    brand: order.brand,
    orderNumber: order.order_number,
    firstName: (order.customer_name || "").trim().split(/\s+/)[0] || "",
    items: items.map((item) => ({ id: item.id, name: item.name, size: item.size, quantity: item.quantity, sku: item.sku })),
    status: order.status,
    statusRaw: order.status_raw,
    shipDate: order.ship_date,
    carrier: order.carrier,
    trackingNumber: order.tracking_number,
    expectedDelivery: order.delay_delivery_date || order.expected_delivery,
    deliveredDate: order.delivered_date,
    delayReason: order.delay_reason,
    delayShipDate: order.delay_ship_date,
    delayDeliveryDate: order.delay_delivery_date,
    payment: order.payment,
    amount: order.amount,
    cardPaid: order.card_paid,
    demo: order.demo,
  };
}

export async function getBrandSettings(brand: string) {
  await ensureReady();
  const rows = await getPool().query<{
    return_address: string;
    policy: string;
    faq_sizing: string;
    faq_how: string;
    faq_timeline: string;
    sizes: string;
    phone_display: string;
    phone_tel: string;
  }>(`select return_address, policy, faq_sizing, faq_how, faq_timeline, sizes, phone_display, phone_tel from brand_settings where brand = $1`, [brand]);
  return rows.rows[0];
}

export async function saveBrandSettings(brand: string, input: Record<string, string>) {
  await ensureReady();
  await getPool().query(
    `update brand_settings set return_address=$2, policy=$3, faq_sizing=$4, faq_how=$5, faq_timeline=$6, sizes=$7, phone_display=$8, phone_tel=$9, updated_at=now() where brand=$1`,
    [brand, input.returnAddress, input.policy, input.faqSizing, input.faqHow, input.faqTimeline, input.sizes, input.phoneDisplay, input.phoneTel],
  );
}

export async function createExchange(input: { token: string; itemId: string; newSize: string }) {
  const order = await getOrderByToken(input.token);
  if (!order || order.status !== "entregada") return { error: "not_delivered" as const };
  const items = await itemsFor(order.id);
  const item = items.find((row) => row.id === input.itemId);
  if (!item) return { error: "item" as const };
  const settings = await getBrandSettings(order.brand);
  const sizes = (settings?.sizes || "").split(",").map((size) => size.trim());
  if (!sizes.includes(input.newSize)) return { error: "size" as const };
  const id = newId("ex");
  await getPool().query(
    `insert into exchanges (id, order_id, item_id, item_name, old_size, new_size) values ($1,$2,$3,$4,$5,$6)`,
    [id, order.id, item.id, item.name, item.size, input.newSize],
  );
  return { id };
}

export async function listExchanges() {
  await ensureReady();
  const rows = await getPool().query(
    `select e.id, e.item_name, e.old_size, e.new_size, e.status, e.notes, e.handled_by, e.created_at::text, o.brand, o.order_number, o.customer_name
     from exchanges e join orders o on o.id = e.order_id
     where e.status <> 'closed' order by e.created_at desc limit 200`,
  );
  return rows.rows as {
    id: string; item_name: string; old_size: string | null; new_size: string; status: string; notes: string | null;
    handled_by: string | null; created_at: string; brand: string; order_number: string; customer_name: string | null;
  }[];
}

export async function updateExchange(id: string, status: string, notes: string, agent: string) {
  await ensureReady();
  await getPool().query(
    `update exchanges set status=$2, notes=$3, handled_by=$4, updated_at=now() where id=$1`,
    [id, status, notes, agent],
  );
}

export async function productChoices(brand: string) {
  await ensureReady();
  const rows = await getPool().query<{ name: string; sku: string | null; count: string }>(
    `select i.name, i.sku, count(distinct o.id)::text as count
     from order_items i join orders o on o.id = i.order_id
     where o.brand = $1 and coalesce(o.tracking_number,'') = '' and o.status not in ('entregada','cancelada','retornada','enviada')
     group by i.name, i.sku order by i.name`,
    [brand],
  );
  return rows.rows;
}

export async function bulkDelay(input: { brand: string; product: string; sku?: string; reason: string; shipDate: string; from?: string; to?: string }) {
  await ensureReady();
  const delivery = estimateFromShipDate(input.shipDate);
  const params: unknown[] = [input.reason, input.shipDate, delivery, input.brand, input.product];
  let extra = "";
  if (input.sku) {
    params.push(input.sku);
    extra += ` and i.sku = $${params.length}`;
  }
  if (input.from) {
    params.push(input.from);
    extra += ` and o.created_at::date >= $${params.length}`;
  }
  if (input.to) {
    params.push(input.to);
    extra += ` and o.created_at::date <= $${params.length}`;
  }
  const result = await getPool().query(
    `update orders o set delay_reason=$1, delay_ship_date=$2, delay_delivery_date=$3, expected_delivery=$3, updated_at=now()
     where o.brand = $4 and coalesce(o.tracking_number,'') = '' and o.status not in ('entregada','cancelada','retornada','enviada')
     and exists (select 1 from order_items i where i.order_id = o.id and i.name = $5${extra})`,
    params,
  );
  return result.rowCount ?? 0;
}

export async function setOrderDelay(id: string, reason: string, shipDate: string, carrier: string | null) {
  await ensureReady();
  const delivery = estimateFromShipDate(shipDate);
  await getPool().query(
    `update orders set delay_reason=$2, delay_ship_date=$3, delay_delivery_date=$4, expected_delivery=$4, updated_at=now() where id=$1`,
    [id, reason, shipDate, delivery],
  );
}

export async function listOrders(input: { brand?: string; q?: string; delayed?: boolean }) {
  await ensureReady();
  const params: unknown[] = [];
  const where: string[] = [];
  if (input.brand) {
    params.push(input.brand);
    where.push(`brand = $${params.length}`);
  }
  if (input.q) {
    params.push(`%${input.q}%`);
    where.push(`(order_number ilike $${params.length} or coalesce(customer_name,'') ilike $${params.length})`);
  }
  if (input.delayed) where.push(`delay_reason is not null and coalesce(tracking_number,'') = ''`);
  const clause = where.length ? `where ${where.join(" and ")}` : "";
  const rows = await getPool().query<OrderRow>(
    `select ${ORDER_COLUMNS} from orders ${clause} order by created_at desc limit 200`,
    params,
  );
  return rows.rows;
}

export async function orderLink(brand: string, orderNumber: string, origin: string) {
  await ensureReady();
  const rows = await getPool().query<{ token: string; order_number: string; brand: string }>(
    `select token, order_number, brand from orders where brand = $1 and order_number = $2`,
    [brand, orderNumber],
  );
  const row = rows.rows[0];
  if (!row) return null;
  return { brand: row.brand, orderNumber: row.order_number, token: row.token, url: `${origin}/t/${row.token}` };
}

export async function markCardPaid(input: { brand: string; orderNumber: string; sessionId: string; url: string; amount: string }) {
  await ensureReady();
  const rows = await getPool().query<OrderRow>(
    `select ${ORDER_COLUMNS} from orders where brand = $1 and order_number = $2`,
    [input.brand, input.orderNumber],
  );
  const order = rows.rows[0];
  if (!order) return null;
  if (order.card_paid && order.stripe_session_id === input.sessionId) return order;
  await getPool().query(
    `update orders set card_paid=true, stripe_session_id=$2, stripe_url=coalesce(stripe_url,$3), card_paid_at=now(), updated_at=now() where id=$1`,
    [order.id, input.sessionId, input.url],
  );
  const slack = await notifyCardPayment({
    brand: order.brand,
    orderNumber: order.order_number,
    customerName: order.customer_name || "",
    amount: input.amount,
    stripeUrl: order.stripe_url || input.url,
    status: order.status_raw || order.status,
    tracking: order.tracking_number || "",
  });
  await getPool().query(
    `insert into card_alerts (id, order_id, amount, stripe_url, status_snapshot, tracking_snapshot, slack_status)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [newId("pay"), order.id, input.amount, order.stripe_url || input.url, order.status_raw || order.status, order.tracking_number, slack],
  );
  return order;
}

export async function claimStripeEvent(id: string) {
  await ensureReady();
  const inserted = await getPool().query(`insert into stripe_events (id) values ($1) on conflict do nothing returning id`, [id]);
  return (inserted.rowCount ?? 0) > 0;
}

export async function saveStripeSession(orderId: string, sessionId: string, url: string) {
  await ensureReady();
  await getPool().query(`update orders set stripe_session_id=$2, stripe_url=$3, updated_at=now() where id=$1`, [orderId, sessionId, url]);
}

export async function listCardAlerts() {
  await ensureReady();
  const rows = await getPool().query(
    `select a.id, a.amount, a.stripe_url, a.status_snapshot, a.tracking_snapshot, a.resolved, a.resolution, a.resolution_note, a.created_at::text,
            o.brand, o.order_number, o.customer_name, o.token
     from card_alerts a join orders o on o.id = a.order_id
     order by a.resolved asc, a.created_at desc limit 200`,
  );
  return rows.rows as {
    id: string; amount: string | null; stripe_url: string | null; status_snapshot: string | null; tracking_snapshot: string | null;
    resolved: boolean; resolution: string | null; resolution_note: string | null; created_at: string; brand: string; order_number: string;
    customer_name: string | null; token: string;
  }[];
}

export async function resolveAlert(id: string, resolution: string, note: string, agent: string) {
  await ensureReady();
  await getPool().query(
    `update card_alerts set resolved=true, resolution=$2, resolution_note=$3, resolved_by=$4, resolved_at=now() where id=$1`,
    [id, resolution, note, agent],
  );
}

export async function queueCounts() {
  await ensureReady();
  const rows = await getPool().query<{ key: string; count: string }>(
    `select 'exchanges' as key, count(*)::text as count from exchanges where status <> 'closed'
     union all select 'cards', count(*)::text from card_alerts where resolved = false
     union all select 'delays', count(*)::text from orders where delay_reason is not null and coalesce(tracking_number,'') = ''`,
  );
  return Object.fromEntries(rows.rows.map((row) => [row.key, Number(row.count)])) as Record<string, number>;
}

export async function deleteDemo() {
  await ensureReady();
  const result = await getPool().query(`delete from orders where demo = true`);
  return result.rowCount ?? 0;
}

export async function exportRows(origin: string) {
  const orders = await listOrders({});
  const lines = [["brand", "order", "customer", "status", "tracking", "tracking_url", "demo"].join(",")];
  for (const order of orders) {
    lines.push([order.brand, order.order_number, order.customer_name || "", order.status_raw || order.status, order.tracking_number || "", `${origin}/t/${order.token}`, order.demo ? "demo" : ""].map(csvSafe).join(","));
  }
  return lines.join("\n");
}

function csvSafe(value: string) {
  const cell = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n]/.test(cell) || cell !== value) return `"${cell.replaceAll('"', '""')}"`;
  return cell;
}

export async function getAgent(email: string) {
  await ensureReady();
  const rows = await getPool().query<{ email: string; name: string; role: string }>(
    `select email, name, role from agents where lower(email) = lower($1)`,
    [email],
  );
  return rows.rows[0] ?? null;
}

export async function listAgents() {
  await ensureReady();
  const rows = await getPool().query<{ email: string; name: string; role: string }>(
    `select email, name, role from agents order by role, email`,
  );
  return rows.rows;
}

export async function addAgent(input: { email: string; name: string; role: "owner" | "agent" }) {
  await ensureReady();
  await getPool().query(
    `insert into agents (email, name, role) values ($1,$2,$3)
     on conflict (email) do update set name = excluded.name
     where agents.role <> 'owner'`,
    [input.email.trim().toLowerCase(), input.name.trim() || input.email, input.role],
  );
}

export async function removeAgent(email: string, actor: string) {
  await ensureReady();
  if (email.toLowerCase() === actor.toLowerCase()) return { error: "self" as const };
  const owners = await getPool().query<{ count: string }>(`select count(*)::text as count from agents where role='owner'`);
  const target = await getAgent(email);
  if (target?.role === "owner" && Number(owners.rows[0]?.count || 0) <= 1) return { error: "last" as const };
  await getPool().query(`delete from agents where lower(email)=lower($1)`, [email]);
  return { ok: true as const };
}

export { isUnshipped };
