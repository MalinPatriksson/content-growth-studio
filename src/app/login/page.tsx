import Image from "next/image";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-[#f2f1ec] lg:grid-cols-2">
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Image src="/brand/rm-mark-light.png" alt="R&M" width={128} height={128} priority unoptimized className="mx-auto block size-20 object-contain" />
          <h1 className="editorial-title mt-8 text-5xl">Välkommen till studion.</h1>
          <p className="mt-3 text-sm leading-6 text-[#6d716a]">Logga in med kontot som R&M Group har bjudit in.</p>
          <LoginForm />
          <p className="mt-5 text-center text-[10px] text-[#8b8e87]">Ingen publik registrering. Kontakta en ägare för inbjudan.</p>
          <nav aria-label="Juridisk information" className="mt-5 flex justify-center gap-4 text-[10px] text-[#6d716a]">
            <Link href="/terms" className="underline underline-offset-2 hover:text-[#171916]">Användarvillkor</Link>
            <Link href="/privacy" className="underline underline-offset-2 hover:text-[#171916]">Integritetspolicy</Link>
          </nav>
        </div>
      </section>
      <section className="subtle-grid hidden items-end bg-[#171916] p-12 text-white lg:flex">
        <div>
          <Image src="/brand/rm-wordmark-dark.png" alt="R&M Group AB" width={343} height={31} unoptimized className="mb-6 h-auto w-44" />
          <p className="editorial-title mt-4 max-w-xl text-6xl leading-[.98]">Idéer som känns mänskliga. System som minns vad som fungerar.</p>
        </div>
      </section>
    </main>
  );
}
