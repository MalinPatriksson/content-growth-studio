import { z } from "zod";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const input = z.object({
    token_hash: z.string().min(1).max(2048),
    type: z.enum(["invite", "recovery", "email", "magiclink"]),
  }).safeParse(Object.fromEntries(url.searchParams));
  if (input.success) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp(input.data);
    if (!error) return NextResponse.redirect(new URL("/set-password", url.origin));
  }

  const loginUrl = new URL("/login", url.origin);
  loginUrl.searchParams.set("error", "invite-link-invalid");
  return NextResponse.redirect(loginUrl);
}
