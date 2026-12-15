import { randomBytes, timingSafeEqual } from "node:crypto";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { APIError } from "better-auth/api";
import { getPool } from "./db";
import { agentRole, consumeInvite, genericSignUpError } from "./invites";

const ownerSeedProof = randomBytes(32).toString("hex");

export function ownerSeedHeaders() {
  return new Headers({
    origin: "http://127.0.0.1:3001",
    host: "127.0.0.1:3001",
    "x-owner-seed": ownerSeedProof,
  });
}

function seedHeader(context: unknown) {
  const request = (context as { request?: { headers?: Headers } } | null)?.request;
  const value = request?.headers?.get?.("x-owner-seed");
  if (!value || value.length !== ownerSeedProof.length) return false;
  return timingSafeEqual(Buffer.from(value), Buffer.from(ownerSeedProof));
}

function authOptions() {
  return {
    database: getPool(),
    secret: process.env.BETTER_AUTH_SECRET,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 10,
    },
    session: {
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    trustedOrigins: (request?: Request) => {
      const origins = [
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://localhost:3000",
        "http://localhost:3001",
      ];
      if (!request) return origins;
      const site = (request.headers.get("sec-fetch-site") || "").toLowerCase();
      const origin = request.headers.get("origin");
      if (!origin || (site !== "same-origin" && site !== "none")) return origins;
      try {
        const url = new URL(origin);
        if (url.protocol === "https:" || url.protocol === "http:") origins.push(url.origin);
      } catch {
        return origins;
      }
      return origins;
    },
    advanced: { trustedProxyHeaders: false },
    databaseHooks: {
      user: {
        create: {
          before: async (user: { email: string }, context: unknown) => {
            const email = user.email || "";
            const role = await agentRole(email);
            if (role === "owner" && seedHeader(context)) return;
            const body = (context as { body?: { inviteCode?: unknown } } | null)?.body;
            const code = typeof body?.inviteCode === "string" ? body.inviteCode : "";
            if (role !== "agent" || !(await consumeInvite(email, code))) {
              throw new APIError("FORBIDDEN", { message: genericSignUpError() });
            }
          },
        },
      },
    },
    plugins: [nextCookies()],
  };
}

function createAuth() {
  return betterAuth(authOptions());
}

let authInstance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  authInstance ??= createAuth();
  return authInstance;
}

export function getAuthOptions() {
  return authOptions();
}
