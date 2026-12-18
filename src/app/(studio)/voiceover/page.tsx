import Link from "next/link";

export default function Page() {
  return <section className="surface max-w-2xl rounded-3xl p-8">
    <h1 className="editorial-title text-4xl">Lägg till din röst</h1>
    <p className="my-5 leading-7">Läs in manuset med mobilen. Ladda upp inspelningen som M4A, MP3, WAV eller WebM i det privata biblioteket. Välj sedan inspelningen under Ljud i projektet. Den ersätter videons originalljud i exporten.</p>
    <div className="flex flex-wrap gap-5 text-sm font-bold">
      <Link className="rounded-full bg-[#d9ff5b] px-5 py-3" href="/media">Öppna mediabiblioteket</Link>
      <Link className="py-3" href="/projects">Gå till projekt →</Link>
    </div>
  </section>;
}
