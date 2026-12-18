"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f2f1ec] p-6">
      <div className="max-w-md text-center">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-[#6d716a]">Något gick fel</p>
        <h1 className="editorial-title text-4xl">Studion tappade tråden.</h1>
        <p className="mt-4 text-sm leading-6 text-[#6d716a]">Dina sparade projekt påverkas inte. Försök ladda om den här vyn.</p>
        <Button className="mt-6" onClick={reset}>Försök igen</Button>
      </div>
    </main>
  );
}
