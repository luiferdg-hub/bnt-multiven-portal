"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";

export type OrderChoice = {
  token: string;
  orderNumber: string;
  date: string | null;
  dateKind: "ingreso" | "envio" | null;
  summary: string;
  badge: string;
};

const STORAGE_KEY = "mb-lookup";

export function LookupForm({
  brand,
  lang,
  showList,
}: {
  brand: "bnt" | "multiven";
  lang: Lang;
  showList?: boolean;
}) {
  const copy = t(lang);
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [zip, setZip] = useState("");
  const [needsZip, setNeedsZip] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [choices, setChoices] = useState<OrderChoice[]>([]);

  useEffect(() => {
    if (!showList) return;
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved) as { brand?: string; phone?: string; zip?: string };
      if (parsed.brand !== brand || !parsed.phone) return;
      setPhone(parsed.phone);
      setZip(parsed.zip || "");
      void search(parsed.phone, parsed.zip || "", true);
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
    // search is stable enough for the restore on this page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand, showList]);

  async function search(nextPhone: string, nextZip: string, keepList: boolean) {
    setPending(true);
    setError("");
    const response = await fetch("/api/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brand, phone: nextPhone, zip: nextZip }),
    });
    const body = await response.json();
    setPending(false);
    if (body.needsZip) {
      setNeedsZip(true);
      setChoices([]);
      setError(copy.needZip);
      return;
    }
    if (body.error === "slow") return setError(copy.slow);
    if (body.error === "phone") return setError(copy.phoneShort);
    if (body.error === "zip") return setError(copy.zipBad);
    if (body.error || !body.orders?.length) return setError(copy.notFound);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ brand, phone: nextPhone, zip: nextZip }));
    if (body.orders.length === 1 && !keepList) {
      router.push(`/t/${body.orders[0].token}`);
      return;
    }
    setChoices(body.orders);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    await search(phone, needsZip ? zip : "", false);
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={onSubmit} className="card flex flex-col gap-4">
        <label className="field">
          {copy.phone}
          <input name="phone" inputMode="tel" autoComplete="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} />
          <span className="text-sm font-semibold text-[var(--color-muted)]">{copy.phoneHint}</span>
        </label>
        {needsZip || zip ? (
          <label className="field">
            {copy.zip}
            <input name="zip" inputMode="numeric" required value={zip} onChange={(event) => setZip(event.target.value)} />
            <span className="text-sm font-semibold text-[var(--color-muted)]">{copy.zipHint}</span>
          </label>
        ) : null}
        {error ? <p role="alert" className="rounded-2xl bg-[var(--color-soft)] px-3 py-3 text-sm font-bold">{error}</p> : null}
        <button className="btn" disabled={pending}>{pending ? copy.working : copy.find}</button>
      </form>
      {choices.length > 0 ? (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-2xl font-bold">{copy.yourOrders}</h2>
            <p className="text-sm font-semibold text-[var(--color-muted)]">{copy.yourOrdersHint}</p>
          </div>
          {choices.map((choice) => (
            <button
              type="button"
              key={choice.token}
              className="card flex w-full flex-col gap-2 border-2 border-[var(--color-ink)] text-left"
              onClick={() => router.push(`/t/${choice.token}`)}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-[var(--color-muted)]">
                  {choice.dateKind === "envio" ? copy.envioShort : copy.ingreso}
                  {choice.date ? ` · ${choice.date}` : ""}
                </span>
                <span className="rounded-full bg-[var(--color-accent)] px-3 py-1 text-sm font-bold text-[var(--color-accent-ink)]">{choice.badge}</span>
              </span>
              <span className="text-lg font-bold">{choice.summary}</span>
              <span className="text-sm font-bold">{copy.order} {choice.orderNumber}</span>
            </button>
          ))}
        </section>
      ) : null}
    </div>
  );
}
