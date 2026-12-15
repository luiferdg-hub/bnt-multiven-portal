import { query } from "./db";

export async function notifyOwner(subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return "not_configured" as const;
  const settings = await query<{ value: string }>(
    "select value from settings where key = 'notify_to'",
  );
  const to = settings[0]?.value || process.env.NOTIFY_TO_EMAIL;
  if (!to) return "not_configured" as const;
  const from = process.env.NOTIFY_FROM_EMAIL || "MisslimBra Returns <onboarding@resend.dev>";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    return response.ok ? ("sent" as const) : ("failed" as const);
  } catch {
    return "failed" as const;
  }
}
