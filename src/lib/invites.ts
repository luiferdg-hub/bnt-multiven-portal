import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { getPool } from "./db";

const GENERIC = "Could not create an account for that email.";

export function genericSignUpError() {
  return GENERIC;
}

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

function hashesMatch(stored: string, code: string) {
  const left = Buffer.from(stored, "hex");
  const right = Buffer.from(hashCode(code), "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function agentRole(email: string) {
  const rows = await getPool().query<{ role: string }>(
    `select role from agents where lower(email) = lower($1)`,
    [email.trim()],
  );
  const role = rows.rows[0]?.role;
  return role === "owner" || role === "agent" ? role : null;
}

export async function userExists(email: string) {
  const rows = await getPool().query(`select 1 from "user" where lower(email) = lower($1)`, [email.trim()]);
  return (rows.rowCount ?? 0) > 0;
}

export async function inviteMatches(email: string, code: string) {
  const trimmed = code.trim();
  if (!trimmed) return false;
  const rows = await getPool().query<{ code_hash: string }>(
    `select code_hash from agent_invites
     where lower(email) = lower($1) and used_at is null and expires_at > now()`,
    [email.trim()],
  );
  return rows.rows.some((row) => hashesMatch(row.code_hash, trimmed));
}

export async function consumeInvite(email: string, code: string) {
  const trimmed = code.trim();
  if (!trimmed) return false;
  const rows = await getPool().query<{ id: string; code_hash: string }>(
    `select id, code_hash from agent_invites
     where lower(email) = lower($1) and used_at is null and expires_at > now()`,
    [email.trim()],
  );
  const match = rows.rows.find((row) => hashesMatch(row.code_hash, trimmed));
  if (!match) return false;
  const updated = await getPool().query(
    `update agent_invites set used_at = now() where id = $1 and used_at is null returning id`,
    [match.id],
  );
  return (updated.rowCount ?? 0) > 0;
}

export async function issueInvite(email: string, createdBy: string) {
  const role = await agentRole(email);
  if (role !== "agent") return null;
  if (await userExists(email)) return null;
  const code = randomBytes(18).toString("base64url");
  const pool = getPool();
  await pool.query(
    `update agent_invites set used_at = now()
     where lower(email) = lower($1) and used_at is null`,
    [email.trim()],
  );
  await pool.query(
    `insert into agent_invites (id, email, code_hash, expires_at, created_by)
     values ($1, $2, $3, now() + interval '48 hours', $4)`,
    [randomBytes(12).toString("base64url"), email.trim().toLowerCase(), hashCode(code), createdBy],
  );
  return code;
}
