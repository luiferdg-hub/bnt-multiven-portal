export const PUBLIC_APP_ORIGIN = "https://order-tracking.apps.grok.bot";

type HeaderSource = { get(name: string): string | null };

export function publicOrigin(headers: HeaderSource, requestUrl?: string) {
  for (const name of ["origin", "referer"]) {
    const value = headers.get(name);
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
    } catch {
      continue;
    }
  }
  if (requestUrl) {
    try {
      return new URL(requestUrl).origin;
    } catch {
      return "";
    }
  }
  const host = headers.get("host") || "";
  if (!host) return "";
  const proto = host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https";
  return `${proto}://${host}`;
}
