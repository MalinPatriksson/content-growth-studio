"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ email: z.email(), password: z.string().min(8) });

export type LoginState = { error?: string };

export async function login(_previousState: LoginState, formData: FormData): Promise<LoginState> {
  const input = schema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!input.success) return { error: "Kontrollera e-post och lösenord." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(input.data);
  if (error) return { error: "Inloggningen misslyckades. Kontrollera din inbjudan." };
  redirect("/");
}
