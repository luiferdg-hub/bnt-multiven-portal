import { createHash, timingSafeEqual } from "node:crypto";
import { ensureReady } from "./setup";
import { getPool } from "./db";

function match(candidate: string, expected: string) {
  const left = createHash("sha256").update(candidate).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

export async function readImportKey(request: Request) {
  const header = request.headers.get("authorization") || "";
  const token = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : (request.headers.get("x-api-key") || "").trim();
  if (!token || !process.env.IMPORT_API_KEY) return false;
  return match(token, process.env.IMPORT_API_KEY);
}

export function isBrandAllowed(brand: string) {
  return brand === "bnt" || brand === "multiven";
}

export { parseCsv, autoMap } from "./domain";

export async function rememberKey() {
  await ensureReady();
  await getPool().query(`select 1`);
}
