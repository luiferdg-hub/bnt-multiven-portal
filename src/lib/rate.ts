import { createHash } from "node:crypto";
import { lookupPhoneKey } from "./domain";
import { getPool } from "./db";
import { ensureReady } from "./setup";

const PHONE_LIMIT = 8;

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function allowLookup(brand: string, phone: string) {
  await ensureReady();
  const pool = getPool();
  const phoneBucket = digest(`phone:${brand}:${lookupPhoneKey(phone)}`);
  await pool.query(`delete from lookup_attempts where created_at < now() - interval '1 day'`);
  const counts = await pool.query<{ n: number }>(
    `select count(*)::int as n from lookup_attempts
     where bucket = $1 and created_at > now() - interval '15 minutes'`,
    [phoneBucket],
  );
  if ((counts.rows[0]?.n ?? 0) >= PHONE_LIMIT) return false;
  await pool.query(`insert into lookup_attempts (bucket) values ($1)`, [phoneBucket]);
  return true;
}
