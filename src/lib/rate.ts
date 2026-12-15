import { createHash } from "node:crypto";
import { getPool } from "./db";
import { ensureReady } from "./setup";

const PHONE_LIMIT = 8;
const IP_LIMIT = 120;

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function clientAddress(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "local";
}

export async function allowLookup(request: Request, phoneKey: string) {
  await ensureReady();
  const pool = getPool();
  const phoneBucket = digest(`phone:${phoneKey}`);
  const ipBucket = digest(`ip:${clientAddress(request)}`);
  await pool.query(`delete from lookup_attempts where created_at < now() - interval '1 day'`);
  const counts = await pool.query<{ bucket: string; n: number }>(
    `select bucket, count(*)::int as n from lookup_attempts
     where bucket = any($1::text[]) and created_at > now() - interval '15 minutes'
     group by bucket`,
    [[phoneBucket, ipBucket]],
  );
  const byBucket = new Map(counts.rows.map((row) => [row.bucket, row.n]));
  if ((byBucket.get(phoneBucket) ?? 0) >= PHONE_LIMIT || (byBucket.get(ipBucket) ?? 0) >= IP_LIMIT) return false;
  await pool.query(`insert into lookup_attempts (bucket) values ($1), ($2)`, [phoneBucket, ipBucket]);
  return true;
}
