"use client";

import { useActionState } from "react";
import { updatePassword, type PasswordState } from "@/app/set-password/actions";

const initialState: PasswordState = {};

export function PasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, initialState);

  return (
    <form action={action} className="mt-8 space-y-4">
      <label className="block text-xs font-bold">
        Nytt lösenord
        <input name="password" type="password" autoComplete="new-password" required minLength={12} className="mt-2 h-12 w-full rounded-xl border bg-white px-4 text-sm outline-none focus:ring-2 focus:ring-[#d9ff5b]" />
      </label>
      <label className="block text-xs font-bold">
        Bekräfta lösenord
        <input name="confirmation" type="password" autoComplete="new-password" required minLength={12} className="mt-2 h-12 w-full rounded-xl border bg-white px-4 text-sm outline-none focus:ring-2 focus:ring-[#d9ff5b]" />
      </label>
      {state.error ? <p role="alert" className="rounded-xl bg-[#fff0e8] px-3 py-2 text-xs text-[#8d4228]">{state.error}</p> : null}
      <button disabled={pending} className="h-12 w-full rounded-full bg-[#171916] text-sm font-bold text-white disabled:opacity-60">{pending ? "Sparar…" : "Spara lösenord"}</button>
    </form>
  );
}
