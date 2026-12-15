import { createHmac, timingSafeEqual } from "node:crypto";
import { claimStripeEvent, markCardPaid } from "@/lib/data";

const MAX_AGE_SECONDS = 5 * 60;

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "Webhook secret is not set" }, { status: 503 });
  const payload = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  if (!verify(payload, signature, secret)) return Response.json({ error: "Bad signature" }, { status: 400 });
  const event = JSON.parse(payload) as {
    id?: string;
    type?: string;
    data?: { object?: { metadata?: { brand?: string; orderNumber?: string }; id?: string; url?: string; amount_total?: number } };
  };
  if (event.id && !(await claimStripeEvent(event.id))) return Response.json({ received: true });
  if (event.type === "checkout.session.completed") {
    const session = event.data?.object;
    const brand = session?.metadata?.brand;
    const orderNumber = session?.metadata?.orderNumber;
    if (brand && orderNumber && session?.id) {
      const dollars = ((session.amount_total || 0) / 100).toFixed(2);
      await markCardPaid({
        brand,
        orderNumber,
        sessionId: session.id,
        url: session.url || "",
        amount: dollars,
      });
    }
  }
  return Response.json({ received: true });
}

function verify(payload: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(",").map((part) => part.split("=") as [string, string]));
  if (!parts.t || !parts.v1) return false;
  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > MAX_AGE_SECONDS) return false;
  const expected = createHmac("sha256", secret).update(`${parts.t}.${payload}`).digest("hex");
  const actual = Buffer.from(parts.v1);
  const wanted = Buffer.from(expected);
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}
