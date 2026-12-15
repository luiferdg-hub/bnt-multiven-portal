"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { buttonClass, inputClass } from "@/lib/ui";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next");
  const callback = next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState(params.get("error") === "not-allowed" ? "Could not create an account for that email." : "");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    if (mode === "in") {
      const result = await authClient.signIn.email({ email, password, callbackURL: callback });
      setPending(false);
      if (result.error) setError(result.error.message || "Sign-in failed.");
      return;
    }
    const response = await fetch("/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password, name: email, inviteCode: code, callbackURL: callback }),
    });
    setPending(false);
    if (!response.ok) {
      setError("Could not create an account for that email.");
      return;
    }
    window.location.assign(callback);
  }

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center gap-4">
      <h1 className="display text-3xl">Agent sign in</h1>
      <p className="text-sm text-muted">Only emails the owner added can sign in.</p>
      <form onSubmit={onSubmit} className="flex flex-col gap-3 rounded-3xl bg-paper p-5">
        <label className="text-sm font-semibold">
          Email
          <input className={inputClass} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="text-sm font-semibold">
          Password
          <input className={inputClass} type="password" required minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {mode === "up" ? (
          <label className="text-sm font-semibold">
            Invite code
            <input className={inputClass} required value={code} onChange={(event) => setCode(event.target.value)} autoComplete="off" />
          </label>
        ) : null}
        {error ? <p role="alert" className="text-sm">{error}</p> : null}
        <button className={buttonClass} disabled={pending}>{mode === "in" ? "Sign in" : "Create password"}</button>
        <button type="button" className="text-sm underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "First time? Create your password" : "Already have a password? Sign in"}
        </button>
      </form>
    </main>
  );
}
