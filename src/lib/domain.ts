import { randomBytes } from "node:crypto";

export const TIMELINE = ["ingresada", "enviada", "en_camino", "entregada"] as const;
export type TimelineStep = (typeof TIMELINE)[number];

export type CanonStatus =
  | "ingresada"
  | "enviada"
  | "entregada"
  | "cancelada"
  | "retornada"
  | "cobro_tarjeta";

export function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

const STATUS_MAP: Record<string, CanonStatus> = {
  ingresada: "ingresada",
  confirmada: "ingresada",
  hold: "ingresada",
  pagada: "ingresada",
  enviada: "enviada",
  entregada: "entregada",
  cancelada: "cancelada",
  retornada: "retornada",
  "retornada bodega": "retornada",
  "retorno pagado": "retornada",
  "devolucion t.c.": "retornada",
  "devolucion t.c": "retornada",
  "cobro tarjeta": "cobro_tarjeta",
};

export function mapStatus(raw: string | null | undefined): { status: CanonStatus; raw: string | null } {
  if (!raw?.trim()) return { status: "ingresada", raw: null };
  const folded = fold(raw).replace(/\./g, "");
  return { status: STATUS_MAP[folded] ?? "ingresada", raw: raw.trim() };
}

export function timelineStep(status: string, tracking: string | null | undefined): TimelineStep {
  if (status === "entregada") return "entregada";
  if (tracking?.trim() && (status === "enviada" || status === "cobro_tarjeta")) return "en_camino";
  if (status === "enviada" || status === "cobro_tarjeta") return "enviada";
  return "ingresada";
}

export function isClosedStatus(status: string) {
  return status === "cancelada" || status === "retornada";
}

export function isUnshipped(status: string, tracking: string | null | undefined) {
  if (tracking?.trim()) return false;
  return status !== "entregada" && status !== "cancelada" && status !== "retornada" && status !== "enviada";
}

export type PhoneParts = {
  masked: boolean;
  area: string | null;
  last4: string | null;
  digits: string | null;
};

export function parsePhone(input: string): PhoneParts {
  const raw = input.trim();
  const masked = raw.match(/(\d{3})\D*[xX*]+\D*(\d{4})/);
  if (masked) return { masked: true, area: masked[1], last4: masked[2], digits: null };
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  if (digits.length >= 10) {
    return { masked: false, area: digits.slice(0, 3), last4: digits.slice(-4), digits };
  }
  if (digits.length === 7) {
    return { masked: true, area: digits.slice(0, 3), last4: digits.slice(-4), digits: null };
  }
  return { masked: true, area: null, last4: null, digits: null };
}

export function phonesComparable(input: string) {
  const phone = parsePhone(input);
  return Boolean(phone.area && phone.last4);
}

export function lookupPhoneKey(phone: string) {
  const parsed = parsePhone(phone);
  if (parsed.area && parsed.last4) return `${parsed.area}${parsed.last4}`;
  const folded = phone.trim().toLowerCase().replace(/\s+/g, "");
  return folded.slice(0, 40) || "empty";
}

export function isMoneyOrder(payment: string | null | undefined) {
  const value = fold(payment || "");
  return value === "cod" || /money order|moneyorder|giro|contra entrega|contraentrega/.test(value);
}

export function normalizeZip(input: string) {
  const digits = input.replace(/\D/g, "");
  return digits.slice(0, 5);
}

export function zipsMatch(stored: string | null | undefined, entered: string) {
  const zip = normalizeZip(entered);
  const have = (stored || "").replace(/\D/g, "").slice(0, 5);
  return zip.length === 5 && have.length >= 5 && have.slice(0, 5) === zip;
}

export function firstName(name: string | null | undefined) {
  return (name || "").trim().split(/\s+/).filter(Boolean)[0] || "";
}

export function maskOrderNumber(value: string) {
  const clean = value.trim();
  if (clean.length <= 4) return clean;
  return `••${clean.slice(-4)}`;
}

export function parseDate(value: string | null | undefined): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(raw);
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const parts = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/.exec(raw);
  if (!parts) return null;
  let year = Number(parts[3]);
  if (year < 100) year += 2000;
  const a = Number(parts[1]);
  const b = Number(parts[2]);
  const day = a > 12 ? a : b > 12 ? b : a;
  const month = a > 12 ? b : b > 12 ? a : b;
  return validDate(year, month, day);
}

function validDate(year: number, month: number, day: number) {
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2100) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function addBusinessDays(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  let left = days;
  while (left > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    const weekday = date.getUTCDay();
    if (weekday !== 0 && weekday !== 6) left -= 1;
  }
  return date.toISOString().slice(0, 10);
}

export function estimateFromShipDate(shipDate: string) {
  return addBusinessDays(shipDate, 4);
}

export function deliveryWindow(shipDate: string, carrier: string | null | undefined) {
  const name = fold(carrier || "");
  const span = /usps|ups|delivery carol|carol/.test(name) ? [3, 4] : [4, 4];
  return { from: addBusinessDays(shipDate, span[0]), to: estimateFromShipDate(shipDate) };
}

export function formatDate(iso: string | null | undefined, lang: "es" | "en") {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Intl.DateTimeFormat(lang === "es" ? "es" : "en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function carrierUrl(carrier: string | null | undefined, tracking: string | null | undefined) {
  const number = tracking?.trim();
  if (!number) return null;
  const name = fold(carrier || "");
  const encoded = encodeURIComponent(number);
  if (name.includes("usps") || /^(94|93|92|95)\d{16,}$/.test(number)) {
    return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encoded}`;
  }
  if (name.includes("ups") || number.startsWith("1Z")) {
    return `https://www.ups.com/track?tracknum=${encoded}`;
  }
  if (name.includes("fedex")) return `https://www.fedex.com/fedextrack/?trknbr=${encoded}`;
  return null;
}

export function parseAmount(value: string | null | undefined) {
  if (!value) return null;
  const match = value.replace(/,/g, "").match(/-?\d+(?:\.\d{1,2})?/);
  if (!match) return null;
  const amount = Number(match[0]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount * 100);
}

export function newToken() {
  return randomBytes(24).toString("base64url");
}

export function newId(prefix: string) {
  return `${prefix}_${randomBytes(9).toString("base64url")}`;
}

export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 1;
          continue;
        }
        quoted = false;
        continue;
      }
      cell += char;
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((record) => record.some((value) => value.trim() !== ""));
}

export type OrderField =
  | "orderNumber"
  | "status"
  | "orderDate"
  | "shipDate"
  | "customerName"
  | "address"
  | "zip"
  | "zip4"
  | "city"
  | "state"
  | "amount"
  | "codAmount"
  | "payment"
  | "carrier"
  | "tracking"
  | "trackingCod"
  | "skybill"
  | "grupo"
  | "userGrupo"
  | "product"
  | "sku"
  | "size"
  | "quantity"
  | "phone"
  | "realDelivery";

export const ORDER_FIELDS: OrderField[] = [
  "orderNumber",
  "status",
  "orderDate",
  "shipDate",
  "customerName",
  "address",
  "zip",
  "zip4",
  "city",
  "state",
  "amount",
  "codAmount",
  "payment",
  "carrier",
  "tracking",
  "trackingCod",
  "skybill",
  "grupo",
  "userGrupo",
  "product",
  "sku",
  "size",
  "quantity",
  "phone",
  "realDelivery",
];

const HEADER_RULES: { field: OrderField; score: number; match: (header: string) => boolean }[] = [
  { field: "orderNumber", score: 100, match: (h) => /id orden|numero de orden|order number|^orden$|^order$/.test(h) },
  { field: "status", score: 90, match: (h) => /^status$|^estatus$|estado del pedido/.test(h) },
  { field: "shipDate", score: 95, match: (h) => /fecha de envio|ship date/.test(h) },
  { field: "orderDate", score: 90, match: (h) => /fecha de ingreso|fecha ingreso|order date|^fecha$/.test(h) },
  { field: "customerName", score: 90, match: (h) => /customer name|nombre del cliente|^nombre$/.test(h) },
  { field: "address", score: 80, match: (h) => /addres|address|direccion/.test(h) },
  { field: "zip4", score: 90, match: (h) => /zip\+4|zip 4/.test(h) },
  { field: "zip", score: 70, match: (h) => /^zip$|codigo postal/.test(h) },
  { field: "city", score: 80, match: (h) => /^city$|^ciudad$/.test(h) },
  { field: "state", score: 40, match: (h) => /^state$|^estado$|^provincia$/.test(h) },
  { field: "amount", score: 80, match: (h) => /^monto$|^amount$|^total$/.test(h) },
  { field: "codAmount", score: 85, match: (h) => /^cod$/.test(h) },
  { field: "payment", score: 90, match: (h) => /^payment$|forma de pago/.test(h) },
  { field: "carrier", score: 90, match: (h) => /shiped via|shipped via|forma de envio|^carrier$/.test(h) },
  { field: "trackingCod", score: 95, match: (h) => /tracking cod/.test(h) },
  { field: "tracking", score: 90, match: (h) => /tracking #|^tracking$|^guia$|numero de guia/.test(h) },
  { field: "skybill", score: 80, match: (h) => /skybill/.test(h) },
  { field: "userGrupo", score: 90, match: (h) => /user grupo/.test(h) },
  { field: "grupo", score: 50, match: (h) => /^grupo$/.test(h) },
  { field: "sku", score: 80, match: (h) => /^sku$|^codigo$/.test(h) },
  { field: "product", score: 80, match: (h) => /producto|product|articulo|item|descripcion/.test(h) },
  { field: "size", score: 80, match: (h) => /^talla$|^size$/.test(h) },
  { field: "quantity", score: 70, match: (h) => /cantidad|quantity|^qty$/.test(h) },
  { field: "phone", score: 90, match: (h) => /telefono|phone|celular/.test(h) },
  { field: "realDelivery", score: 95, match: (h) => /realdelivery|real delivery|fecha de entrega|fecha real|fecha entregada|delivered date/.test(h) },
];

export function headerSuggestions(header: string) {
  const folded = fold(header);
  return HEADER_RULES.filter((rule) => rule.match(folded)).sort((a, b) => b.score - a.score);
}

export function autoMap(headers: string[]): (OrderField | "")[] {
  const mapping: (OrderField | "")[] = headers.map(() => "");
  const used = new Set<OrderField>();
  const ranked = headers.flatMap((header, index) =>
    headerSuggestions(header).map((suggestion) => ({ index, ...suggestion })),
  );
  ranked.sort((a, b) => b.score - a.score);
  for (const candidate of ranked) {
    if (mapping[candidate.index] || used.has(candidate.field)) continue;
    mapping[candidate.index] = candidate.field;
    used.add(candidate.field);
  }
  return mapping;
}

export type ItemDraft = { sku?: string; name: string; size?: string; quantity: number };
export type OrderDraft = {
  orderNumber: string;
  statusRaw?: string;
  status?: CanonStatus;
  orderDate?: string | null;
  shipDate?: string | null;
  customerName?: string;
  address?: string;
  zip?: string;
  zip4?: string;
  city?: string;
  state?: string;
  amount?: string;
  codAmount?: string;
  payment?: string;
  carrier?: string;
  tracking?: string;
  trackingCod?: string;
  skybill?: string;
  grupo?: string;
  userGrupo?: string;
  phone?: string;
  deliveredDate?: string | null;
  items: ItemDraft[];
};

function cell(record: Record<string, string>, field: OrderField) {
  const value = record[field]?.trim();
  return value || undefined;
}

export function draftFromRecord(record: Record<string, string>): { orderNumber: string; fields: Omit<OrderDraft, "orderNumber" | "items">; item: ItemDraft | null } | null {
  const orderNumber = (cell(record, "orderNumber") || "").replace(/^#/, "").replace(/\s+/g, "");
  if (!orderNumber) return null;
  const mapped = mapStatus(cell(record, "status"));
  const product = cell(record, "product");
  const quantity = Number(cell(record, "quantity") || "1");
  return {
    orderNumber,
    fields: {
      statusRaw: mapped.raw ?? undefined,
      status: cell(record, "status") ? mapped.status : undefined,
      orderDate: parseDate(cell(record, "orderDate")),
      shipDate: parseDate(cell(record, "shipDate")),
      customerName: cell(record, "customerName"),
      address: cell(record, "address"),
      zip: cell(record, "zip"),
      zip4: cell(record, "zip4"),
      city: cell(record, "city"),
      state: cell(record, "state"),
      amount: cell(record, "amount"),
      codAmount: cell(record, "codAmount"),
      payment: cell(record, "payment"),
      carrier: cell(record, "carrier"),
      tracking: cell(record, "tracking"),
      trackingCod: cell(record, "trackingCod"),
      skybill: cell(record, "skybill"),
      grupo: cell(record, "grupo"),
      userGrupo: cell(record, "userGrupo"),
      phone: cell(record, "phone"),
      deliveredDate: parseDate(cell(record, "realDelivery")),
    },
    item: product
      ? { sku: cell(record, "sku"), name: product, size: cell(record, "size"), quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1 }
      : null,
  };
}

export function recordsFromTable(headers: string[], rows: string[][], mapping: (OrderField | "")[]) {
  return rows.map((row) => {
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      const field = mapping[index];
      if (field) record[field] = row[index] ?? "";
    });
    return record;
  });
}

export function draftsFromRecords(records: Record<string, string>[]) {
  const grouped = new Map<string, OrderDraft>();
  const errors: { row: number; message: string }[] = [];
  records.forEach((record, index) => {
    const parsed = draftFromRecord(record);
    if (!parsed) {
      errors.push({ row: index + 1, message: "Missing order number" });
      return;
    }
    const current = grouped.get(parsed.orderNumber) ?? { orderNumber: parsed.orderNumber, items: [] };
    for (const [key, value] of Object.entries(parsed.fields) as [keyof typeof parsed.fields, unknown][]) {
      if (value !== undefined && value !== null && value !== "") (current as Record<string, unknown>)[key] = value;
    }
    if (parsed.item) current.items.push(parsed.item);
    grouped.set(parsed.orderNumber, current);
  });
  return { drafts: [...grouped.values()], errors };
}

export function csvCell(value: string) {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\n]/.test(safe)) return `"${safe.replaceAll('"', '""')}"`;
  return safe;
}
