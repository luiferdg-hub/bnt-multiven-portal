import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { APIError } from "better-auth/api";
import { getPool } from "./db";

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
          before: async (user: { email: string }) => {
            const rows = await getPool().query(
              "select 1 from agents where lower(email) = lower($1)",
              [user.email],
            );
            if (rows.rowCount === 0) {
              throw new APIError("FORBIDDEN", {
                message: "Could not create an account for that email.",
              });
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
