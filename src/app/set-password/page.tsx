import { PasswordForm } from "@/components/auth/password-form";

export default function SetPasswordPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f2f1ec] p-6">
      <section className="w-full max-w-sm">
        <div className="grid size-11 place-items-center rounded-xl bg-[#171916] font-serif text-xl font-bold text-[#d9ff5b]">R</div>
        <p className="mt-8 text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">Gemensamt owner-konto</p>
        <h1 className="editorial-title mt-3 text-5xl">Välj ett säkert lösenord.</h1>
        <p className="mt-3 text-sm leading-6 text-[#6d716a]">Lösenordet används för den gemensamma företagsinloggningen. Använd minst 12 tecken.</p>
        <PasswordForm />
      </section>
    </main>
  );
}
