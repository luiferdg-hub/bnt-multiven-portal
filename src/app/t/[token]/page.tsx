import { notFound } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import { TrackView } from "@/components/track-view";
import { isBrand } from "@/lib/brands";
import { currentLang } from "@/lib/cookies";
import { getBrandSettings, getOrderByToken, itemsFor } from "@/lib/data";
import { estimateFromShipDate, firstName } from "@/lib/domain";
import { liveTracking } from "@/lib/tracking";

export const instant = false;

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<p className="p-8">…</p>}>
      <Track params={params} />
    </Suspense>
  );
}

async function Track({ params }: { params: Promise<{ token: string }> }) {
  await io();
  const { token } = await params;
  const order = await getOrderByToken(token);
  if (!order || !isBrand(order.brand)) notFound();
  const [items, settings, lang] = await Promise.all([
    itemsFor(order.id),
    getBrandSettings(order.brand),
    currentLang(),
  ]);
  const delivered = order.status === "entregada" || Boolean(order.delivered_date);
  let carrierEta: string | null = null;
  if (!delivered && !order.delay_delivery_date && order.tracking_number && order.carrier) {
    const live = await liveTracking(order.carrier, order.tracking_number);
    if (live?.expectedDelivery) carrierEta = live.expectedDelivery;
  }
  const shipBasis = order.delay_ship_date || order.ship_date;
  const expected = delivered
    ? null
    : order.delay_delivery_date || carrierEta || (shipBasis ? estimateFromShipDate(shipBasis) : null);
  return (
    <TrackView
      lang={lang}
      brand={order.brand}
      exchangeHref={order.status === "entregada" ? `/t/${order.token}/exchange` : null}
      payToken={order.token}
      payPass={null}
      firstName={firstName(order.customer_name)}
      orderNumber={order.order_number}
      items={items}
      status={order.status}
      shipDate={order.ship_date}
      carrier={order.carrier}
      trackingNumber={order.tracking_number}
      expectedDelivery={expected}
      deliveredDate={order.delivered_date}
      delayReason={order.delay_reason}
      delayShipDate={order.delay_ship_date}
      delayDeliveryDate={order.delay_delivery_date}
      payment={order.payment}
      cardPaid={order.card_paid}
      phoneDisplay={settings?.phone_display || ""}
      phoneTel={settings?.phone_tel || ""}
    />
  );
}
