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
      const host = request?.headers.get("x-forwarded-host") || request?.headers.get("host");
      const proto = request?.headers.get("x-forwarded-proto") || (host?.startsWith("localhost") || host?.startsWith("127.") ? "http" : "https");
      return [host ? `${proto}://${host}` : "http://127.0.0.1:3001", "http://127.0.0.1:3001", "http://localhost:3000"];
    },
    advanced: { trustedProxyHeaders: true },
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
                message: "This email is not on the agent list.",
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
