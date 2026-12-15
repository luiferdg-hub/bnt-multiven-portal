export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (!process.env.DATABASE_URL) return;
  const { ensureReady } = await import("./lib/setup");
  await ensureReady();
}
