"use client";

import { useActionState } from "react";
import { issueInviteAction } from "@/app/admin/actions";

export function InviteCodeButton({ email }: { email: string }) {
  const [state, action, pending] = useActionState(issueInviteAction, null);
  return (
    <div className="flex flex-col items-end gap-2">
      <form action={action}>
        <input type="hidden" name="email" value={email} />
        <button className="underline" disabled={pending}>{pending ? "…" : "Código"}</button>
      </form>
      {state?.ok ? (
        <div className="rounded-2xl bg-[#e7eef6] px-3 py-2 text-left">
          <p className="text-sm">Código para {state.email}. Compártelo una vez. Caduca en 48 horas.</p>
          <p className="font-bold">{state.code}</p>
          <button
            type="button"
            className="text-sm font-bold underline"
            onClick={() => {
              void navigator.clipboard.writeText(state.code);
            }}
          >
            Copiar
          </button>
        </div>
      ) : null}
    </div>
  );
}
