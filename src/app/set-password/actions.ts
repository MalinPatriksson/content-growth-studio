"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type PasswordState = { error?: string };

const passwordSchema = z.object({
  password: z.string().min(12, "Lösenordet måste innehålla minst 12 tecken."),
  confirmation: z.string(),
}).refine((value) => value.password === value.confirmation, {
  message: "Lösenorden matchar inte.",
  path: ["confirmation"],
});

export async function updatePassword(_previous: PasswordState, formData: FormData): Promise<PasswordState> {
  const parsed = passwordSchema.safeParse({
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Kontrollera lösenordet." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { error: "Inbjudningssessionen saknas eller har gått ut." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "Lösenordet kunde inte sparas. Begär en ny inbjudan." };
  redirect("/");
}
