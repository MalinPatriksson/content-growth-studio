import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f2f1ec] p-6 text-center">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6d716a]">404</p>
        <h1 className="editorial-title mt-3 text-5xl">Här fanns inget projekt.</h1>
        <Button className="mt-6" variant="dark"><Link href="/">Till översikten</Link></Button>
      </div>
    </main>
  );
}
