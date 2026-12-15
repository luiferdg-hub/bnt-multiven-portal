import Link from "next/link";
import { StatusTimeline } from "@/components/timeline";
import { BrandLogo } from "@/components/logos";
import { LangToggle } from "@/components/lang-toggle";
import type { BrandId } from "@/lib/brands";
import { carrierUrl, deliveryWindow, formatDate, isMoneyOrder, timelineStep } from "@/lib/domain";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";
import { stripeReady } from "@/lib/stripe";

export function TrackView({
  lang,
  brand,
  token,
  firstName,
  orderNumber,
  items,
  status,
  shipDate,
  carrier,
  trackingNumber,
  expectedDelivery,
  delayReason,
  delayShipDate,
  delayDeliveryDate,
  payment,
  cardPaid,
  phoneDisplay,
  phoneTel,
}: {
  lang: Lang;
  brand: BrandId;
  token: string;
  firstName: string;
  orderNumber: string;
  items: { name: string; size: string | null; quantity: number }[];
  status: string;
  shipDate: string | null;
  carrier: string | null;
  trackingNumber: string | null;
  expectedDelivery: string | null;
  delayReason: string | null;
  delayShipDate: string | null;
  delayDeliveryDate: string | null;
  payment: string | null;
  cardPaid: boolean;
  phoneDisplay: string;
  phoneTel: string;
}) {
  const copy = t(lang);
  const step = timelineStep(status, trackingNumber);
  const link = carrierUrl(carrier, trackingNumber);
  const estimate = shipDate && !delayDeliveryDate ? deliveryWindow(shipDate, carrier) : null;
  const eta = delayDeliveryDate
    ? formatDate(delayDeliveryDate, lang)
    : expectedDelivery
      ? formatDate(expectedDelivery, lang)
      : estimate
        ? `${formatDate(estimate.from, lang)} – ${formatDate(estimate.to, lang)}`
        : "";
  const delayed = Boolean(delayReason) && !trackingNumber;
  return (
    <div data-brand={brand}>
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-5 py-6">
        <div className="flex items-center justify-between">
          <a href={`/${brand}`}><BrandLogo brand={brand} className="h-10 w-auto" /></a>
          <LangToggle lang={lang} />
        </div>
        <a className="text-base font-bold underline" href={`/${brand}?lista=1`}>{copy.otherOrders}</a>
        <p className="text-3xl font-bold">{copy.hello}{firstName ? `, ${firstName}` : ""}</p>
        <p className="text-lg font-bold">{copy.order} {orderNumber}</p>
        {status === "cancelada" ? <p className="card font-bold">{copy.cancelled}</p> : null}
        {status === "retornada" ? <p className="card font-bold">{copy.returned}</p> : null}
        <section className="card">
          <StatusTimeline step={step} labels={copy.timeline} />
        </section>
        <section className="card flex flex-col gap-2 text-lg">
          <p><span className="font-bold">{copy.shipDate}: </span>{shipDate ? formatDate(shipDate, lang) : copy.noShip}</p>
          <p><span className="font-bold">{copy.carrier}: </span>{carrier || "—"}</p>
          <p>
            <span className="font-bold">{copy.tracking}: </span>
            {trackingNumber ? (link ? <a className="underline" href={link}>{trackingNumber}</a> : trackingNumber) : copy.noTrack}
          </p>
          {eta ? <p><span className="font-bold">{copy.eta}: </span>{eta}</p> : null}
          {trackingNumber && link ? <a className="btn mt-2" href={link}>{copy.track}</a> : null}
        </section>
        {delayed ? (
          <section className="card border-2 border-[var(--color-ink)]">
            <h2 className="text-xl font-bold">{copy.delay}</h2>
            <p className="mt-2"><span className="font-bold">{copy.delayReason}: </span>{delayReason}</p>
            {delayShipDate ? <p><span className="font-bold">{copy.newShip}: </span>{formatDate(delayShipDate, lang)}</p> : null}
            {delayDeliveryDate ? <p><span className="font-bold">{copy.newDelivery}: </span>{formatDate(delayDeliveryDate, lang)}</p> : null}
          </section>
        ) : null}
        <section className="card">
          <h2 className="font-bold">{copy.items}</h2>
          <ul className="mt-2 flex flex-col gap-1">
            {items.map((item) => (
              <li key={`${item.name}-${item.size}`}>{item.quantity} × {item.name}{item.size ? ` · ${item.size}` : ""}</li>
            ))}
          </ul>
        </section>
        {status === "entregada" ? <Link className="btn" href={`/t/${token}/exchange`}>{copy.exchange}</Link> : null}
        {isMoneyOrder(payment) && !cardPaid && stripeReady() ? (
          <form action={`/api/stripe/checkout`} method="post">
            <input type="hidden" name="token" value={token} />
            <button className="btn">{copy.pay}</button>
          </form>
        ) : null}
        {cardPaid ? <p className="card font-bold">{copy.paid}</p> : null}
        <a className="btn quiet" href={`tel:${phoneTel}`}>{copy.call} {phoneDisplay}</a>
        <p className="text-sm font-semibold">{copy.callHint}</p>
      </main>
    </div>
  );
}
