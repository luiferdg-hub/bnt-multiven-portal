"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { isBrand } from "@/lib/brands";
import { addAgent, bulkDelay, deleteDemo, removeAgent, resolveAlert, saveBrandSettings, updateExchange } from "@/lib/data";
import { issueInvite } from "@/lib/invites";
import { requireAgent, requireOwner } from "@/lib/guard";

export async function signOutAction() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/admin/login");
}

export async function delayAction(formData: FormData) {
  await requireAgent();
  const brand = String(formData.get("brand") || "");
  if (!isBrand(brand)) redirect("/admin/delays");
  const count = await bulkDelay({
    brand,
    product: String(formData.get("product") || ""),
    sku: String(formData.get("sku") || "") || undefined,
    reason: String(formData.get("reason") || ""),
    shipDate: String(formData.get("shipDate") || ""),
    from: String(formData.get("from") || "") || undefined,
    to: String(formData.get("to") || "") || undefined,
  });
  redirect(`/admin/delays?brand=${brand}&updated=${count}`);
}

export async function exchangeAction(formData: FormData) {
  const actor = await requireAgent();
  await updateExchange(String(formData.get("id")), String(formData.get("status") || "new"), String(formData.get("notes") || ""), actor.email);
  redirect("/admin/exchanges");
}

export async function resolveAction(formData: FormData) {
  const actor = await requireAgent();
  await resolveAlert(String(formData.get("id")), String(formData.get("resolution") || "other"), String(formData.get("note") || ""), actor.email);
  redirect("/admin/cards");
}

export async function settingsAction(formData: FormData) {
  await requireOwner();
  const brand = String(formData.get("brand") || "");
  if (!isBrand(brand)) redirect("/admin/settings");
  await saveBrandSettings(brand, {
    returnAddress: String(formData.get("returnAddress") || ""),
    policy: String(formData.get("policy") || ""),
    faqSizing: String(formData.get("faqSizing") || ""),
    faqHow: String(formData.get("faqHow") || ""),
    faqTimeline: String(formData.get("faqTimeline") || ""),
    sizes: String(formData.get("sizes") || ""),
    phoneDisplay: String(formData.get("phoneDisplay") || ""),
    phoneTel: String(formData.get("phoneTel") || ""),
  });
  redirect(`/admin/settings?brand=${brand}`);
}

export async function addAgentAction(formData: FormData) {
  await requireOwner();
  await addAgent({
    email: String(formData.get("email") || ""),
    name: String(formData.get("name") || ""),
    role: "agent",
  });
  redirect("/admin/agents");
}

export async function issueInviteAction(_previous: { ok: true; email: string; code: string } | { ok: false } | null, formData: FormData) {
  const actor = await requireOwner();
  const email = String(formData.get("email") || "");
  const code = await issueInvite(email, actor.email);
  if (!code) return { ok: false as const };
  return { ok: true as const, email, code };
}

export async function removeAgentAction(formData: FormData) {
  const actor = await requireOwner();
  await removeAgent(String(formData.get("email") || ""), actor.email);
  redirect("/admin/agents");
}

export async function deleteDemoAction() {
  await requireOwner();
  await deleteDemo();
  redirect("/admin?demo=deleted");
}
