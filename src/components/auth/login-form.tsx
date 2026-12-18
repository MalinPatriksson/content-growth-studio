"use client";

import { useActionState, useEffect, useState } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { login, type LoginState } from "@/app/login/actions";

const initialState: LoginState = {};

export function LoginForm() {
  const [state, action, pending] = useActionState(login, initialState);

  const [notice, setNotice] = useState("");
  useEffect(() => {
    // Default invitation links return tokens in the fragment, invisible to route handlers.
    const fragment = new URLSearchParams(location.hash.slice(1));
    const input = z.object({
      type: z.enum(["invite", "recovery"]),
      access_token: z.string().min(1).max(16384),
      refresh_token: z.string().min(1).max(4096),
    }).safeParse(Object.fromEntries(fragment));
    const invalid = "Inbjudan kunde inte öppnas. Be om en ny länk om den har gått ut.";
    if (!input.success && !fragment.has("error") && !new URLSearchParams(location.search).has("error")) return;
    history.replaceState(null, "", "/login");
    void Promise.resolve().then(async () => {
      if (!input.success) return setNotice(invalid);
      setNotice("Verifierar inbjudan…");
      const { error } = await createClient().auth.setSession(input.data);
      if (error) setNotice(invalid);
      else location.replace("/set-password");
    }).catch(() => setNotice(invalid));
  }, []);

  return (
    <form action={action} className="mt-8 space-y-4">
      {notice && <p role="status" className="text-sm">{notice}</p>}
      <label className="block text-xs font-bold">
        E-post
        <input name="email" type="email" autoComplete="email" required className="mt-2 h-12 w-full rounded-xl border bg-white px-4 text-sm outline-none focus:ring-2 focus:ring-[#d9ff5b]" />
      </label>
      <label className="block text-xs font-bold">
        Lösenord
        <input name="password" type="password" autoComplete="current-password" required minLength={8} className="mt-2 h-12 w-full rounded-xl border bg-white px-4 text-sm outline-none focus:ring-2 focus:ring-[#d9ff5b]" />
      </label>
      {state.error ? <p role="alert" className="rounded-xl bg-[#fff0e8] px-3 py-2 text-xs text-[#8d4228]">{state.error}</p> : null}
      <button disabled={pending} className="h-12 w-full rounded-full bg-[#171916] text-sm font-bold text-white disabled:opacity-60">{pending ? "Loggar in…" : "Logga in"}</button>
    </form>
  );
}
