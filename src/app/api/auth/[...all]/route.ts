import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";
import { ensureReady } from "@/lib/setup";

async function ready() {
  if (process.env.DATABASE_URL) await ensureReady();
}

export async function GET(request: Request) {
  await ready();
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  await ready();
  return toNextJsHandler(getAuth()).POST(request);
}
