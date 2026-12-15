import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";
import { agentRole, genericSignUpError, inviteMatches, userExists } from "@/lib/invites";
import { ensureReady } from "@/lib/setup";

async function ready() {
  if (process.env.DATABASE_URL) await ensureReady();
}

function generic() {
  return Response.json({ message: genericSignUpError() }, { status: 400 });
}

async function handleSignUp(request: Request) {
  const raw = await request.text();
  let body: { email?: unknown; password?: unknown; inviteCode?: unknown } = {};
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return generic();
  }
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const code = typeof body.inviteCode === "string" ? body.inviteCode.trim() : "";
  if (!email || password.length < 10 || password.length > 128 || !code) return generic();
  const role = await agentRole(email);
  if (role !== "agent" || (await userExists(email)) || !(await inviteMatches(email, code))) return generic();
  const headers = new Headers(request.headers);
  headers.delete("x-owner-seed");
  const next = new Request(request.url, { method: "POST", headers, body: raw });
  const result = await toNextJsHandler(getAuth()).POST(next);
  if (result.ok) return result;
  return generic();
}

export async function GET(request: Request) {
  await ready();
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  await ready();
  const path = new URL(request.url).pathname;
  if (path.includes("/sign-up")) return handleSignUp(request);
  return toNextJsHandler(getAuth()).POST(request);
}
