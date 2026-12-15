export type LiveTrack = { expectedDelivery?: string; detail?: string };

type Tracker = {
  name: string;
  enabled: () => boolean;
  lookup: (carrier: string, tracking: string) => Promise<LiveTrack | null>;
};

function carrierCode(carrier: string) {
  const name = carrier.toLowerCase();
  if (name.includes("usps")) return "USPS";
  if (name.includes("ups")) return "UPS";
  if (name.includes("fedex")) return "FedEx";
  return carrier;
}

const easypost: Tracker = {
  name: "easypost",
  enabled: () => Boolean(process.env.EASYPOST_API_KEY),
  async lookup(carrier, tracking) {
    const response = await fetch("https://api.easypost.com/v2/trackers", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${process.env.EASYPOST_API_KEY}:`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ tracker: { tracking_code: tracking, carrier: carrierCode(carrier) } }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { est_delivery_date?: string; status?: string };
    return {
      expectedDelivery: body.est_delivery_date?.slice(0, 10),
      detail: body.status,
    };
  },
};

const shippo: Tracker = {
  name: "shippo",
  enabled: () => Boolean(process.env.SHIPPO_API_KEY),
  async lookup(carrier, tracking) {
    const response = await fetch("https://api.goshippo.com/tracks/", {
      method: "POST",
      headers: {
        Authorization: `ShippoToken ${process.env.SHIPPO_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ carrier: carrierCode(carrier).toLowerCase(), tracking_number: tracking }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { eta?: string; tracking_status?: { status?: string } };
    return { expectedDelivery: body.eta?.slice(0, 10), detail: body.tracking_status?.status };
  },
};

const usps: Tracker = {
  name: "usps",
  enabled: () => Boolean(process.env.USPS_CONSUMER_KEY && process.env.USPS_CONSUMER_SECRET),
  async lookup(carrier, tracking) {
    if (!carrier.toLowerCase().includes("usps")) return null;
    const tokenResponse = await fetch("https://apis.usps.com/oauth2/v3/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.USPS_CONSUMER_KEY,
        client_secret: process.env.USPS_CONSUMER_SECRET,
        grant_type: "client_credentials",
      }),
    });
    if (!tokenResponse.ok) return null;
    const token = (await tokenResponse.json()) as { access_token?: string };
    if (!token.access_token) return null;
    const track = await fetch(`https://apis.usps.com/tracking/v3/tracking/${encodeURIComponent(tracking)}?expand=DETAIL`, {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    if (!track.ok) return null;
    const body = (await track.json()) as { expectedDeliveryDate?: string; predictedDeliveryDate?: string; status?: string; statusCategory?: string };
    const expected = body.expectedDeliveryDate || body.predictedDeliveryDate;
    return { expectedDelivery: expected?.slice(0, 10), detail: body.statusCategory || body.status };
  },
};

const ups: Tracker = {
  name: "ups",
  enabled: () => Boolean(process.env.UPS_CLIENT_ID && process.env.UPS_CLIENT_SECRET),
  async lookup(carrier, tracking) {
    if (!carrier.toLowerCase().includes("ups")) return null;
    const tokenResponse = await fetch("https://onlinetools.ups.com/security/v1/oauth/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${process.env.UPS_CLIENT_ID}:${process.env.UPS_CLIENT_SECRET}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });
    if (!tokenResponse.ok) return null;
    const token = (await tokenResponse.json()) as { access_token?: string };
    if (!token.access_token) return null;
    const track = await fetch(`https://onlinetools.ups.com/api/track/v1/details/${encodeURIComponent(tracking)}`, {
      headers: { Authorization: `Bearer ${token.access_token}`, transId: "bnt-multiven", transactionSrc: "portal" },
    });
    if (!track.ok) return null;
    const body = (await track.json()) as {
      trackResponse?: { shipment?: { package?: { deliveryDate?: { type?: string; date?: string }[] }[] }[] };
    };
    const dates = body.trackResponse?.shipment?.[0]?.package?.[0]?.deliveryDate ?? [];
    const chosen = dates.find((item) => item.type === "SDD" || item.type === "RDD") || dates.find((item) => item.type !== "DEL");
    const date = chosen?.date;
    return { expectedDelivery: date && date.length === 8 ? `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}` : undefined };
  },
};

export const trackers: Tracker[] = [easypost, shippo, usps, ups];

export function trackingConfigured() {
  return trackers.some((tracker) => tracker.enabled());
}

const FRESH_MS = 6 * 60 * 60 * 1000;
const inflight = new Map<string, Promise<LiveTrack | null>>();

export async function liveTracking(carrier: string, tracking: string): Promise<LiveTrack | null> {
  if (!carrier || !tracking || !trackingConfigured()) return null;
  const key = `${carrier}\n${tracking}`;
  const pending = inflight.get(key);
  if (pending) return pending;
  const work = lookupCached(carrier, tracking).finally(() => inflight.delete(key));
  inflight.set(key, work);
  return work;
}

async function lookupCached(carrier: string, tracking: string): Promise<LiveTrack | null> {
  const cached = await readCache(carrier, tracking);
  if (cached !== undefined) return cached;
  let found: LiveTrack | null = null;
  for (const tracker of trackers) {
    if (!tracker.enabled()) continue;
    try {
      const result = await tracker.lookup(carrier, tracking);
      if (result?.expectedDelivery || result?.detail) {
        found = result;
        break;
      }
    } catch {
      continue;
    }
  }
  await writeCache(carrier, tracking, found);
  return found;
}

async function readCache(carrier: string, tracking: string): Promise<LiveTrack | null | undefined> {
  try {
    const { getPool } = await import("./db");
    const rows = await getPool().query<{ expected_delivery: string | null; detail: string | null; fetched_at: Date }>(
      `select expected_delivery, detail, fetched_at from tracking_lookups where carrier = $1 and tracking_number = $2`,
      [carrier, tracking],
    );
    const row = rows.rows[0];
    if (!row) return undefined;
    if (Date.now() - new Date(row.fetched_at).getTime() > FRESH_MS) return undefined;
    if (!row.expected_delivery && !row.detail) return null;
    return { expectedDelivery: row.expected_delivery || undefined, detail: row.detail || undefined };
  } catch {
    return undefined;
  }
}

async function writeCache(carrier: string, tracking: string, value: LiveTrack | null) {
  try {
    const { getPool } = await import("./db");
    await getPool().query(
      `insert into tracking_lookups (carrier, tracking_number, expected_delivery, detail, fetched_at)
       values ($1,$2,$3,$4,now())
       on conflict (carrier, tracking_number) do update set expected_delivery = excluded.expected_delivery, detail = excluded.detail, fetched_at = now()`,
      [carrier, tracking, value?.expectedDelivery ?? null, value?.detail ?? null],
    );
  } catch {
    return;
  }
}
