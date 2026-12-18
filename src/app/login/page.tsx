import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-[#f2f1ec] lg:grid-cols-2">
      <section className="flex items-center justify-center p-6"><div className="w-full max-w-sm"><div className="grid size-11 place-items-center rounded-xl bg-[#171916] font-serif text-xl font-bold text-[#d9ff5b]">R</div><h1 className="editorial-title mt-8 text-5xl">Välkommen till studion.</h1><p className="mt-3 text-sm leading-6 text-[#6d716a]">Logga in med kontot som R&M Group har bjudit in.</p><LoginForm /><p className="mt-5 text-center text-[10px] text-[#8b8e87]">Ingen publik registrering. Kontakta en ägare för inbjudan.</p></div></section>
      <section className="subtle-grid hidden items-end bg-[#171916] p-12 text-white lg:flex"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#d9ff5b]">R&M Group</p><p className="editorial-title mt-4 max-w-xl text-6xl leading-[.98]">Idéer som känns mänskliga. System som minns vad som fungerar.</p></div></section>
    </main>
  );
}
