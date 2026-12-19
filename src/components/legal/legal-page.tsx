import Image from "next/image";
import Link from "next/link";

type LegalPageProps = {
  title: string;
  intro: string;
  updatedAt: string;
  children: React.ReactNode;
};

export function LegalPage({ title, intro, updatedAt, children }: LegalPageProps) {
  return (
    <main className="min-h-screen bg-[#f2f1ec]">
      <header className="bg-[#171916] px-5 py-5 text-white md:px-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-5">
          <Link href="/login" aria-label="R&M Group AB – till inloggningen">
            <Image src="/brand/rm-group-dark.png" alt="R&M Group AB" width={362} height={192} priority unoptimized className="h-12 w-auto object-contain" />
          </Link>
          <nav aria-label="Juridiska sidor" className="flex items-center gap-5 text-xs font-semibold text-white/70">
            <Link href="/terms" className="hover:text-white">Användarvillkor</Link>
            <Link href="/privacy" className="hover:text-white">Integritet</Link>
            <Link href="/login" className="rounded-full bg-white/10 px-4 py-2 text-white hover:bg-white/15">Logga in</Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 pb-16 pt-10 md:px-8 md:pt-16">
        <section className="border-b border-[#dadbd4] pb-8 md:pb-10">
          <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#777b73]">R&M Group AB · Content &amp; Growth Studio</p>
          <h1 className="editorial-title mt-3 text-[42px] leading-[1.02] md:text-[58px]">{title}</h1>
          <p className="mt-4 max-w-3xl text-sm leading-6 text-[#62665e]">{intro}</p>
          <p className="mt-4 text-[11px] text-[#858980]">Senast uppdaterad: {updatedAt}</p>
        </section>

        <article className="legal-copy mx-auto max-w-3xl py-8 md:py-10">
          {children}
        </article>
      </div>

      <footer className="border-t border-[#dadbd4] bg-white/60 px-5 py-7 md:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 text-[11px] leading-5 text-[#6d716a] sm:flex-row sm:items-center sm:justify-between">
          <p>R&amp;M Group AB · Org.nr 559493-2708 · Båstad, Sverige</p>
          <p>
            Integritetsfrågor:{" "}
            <a href="mailto:info@rmdesign.se" className="font-semibold text-[#171916] underline underline-offset-2">info@rmdesign.se</a>
          </p>
        </div>
      </footer>
    </main>
  );
}
