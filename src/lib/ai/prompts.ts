import type { z } from "zod";
import type { generationRequestSchema } from "@/lib/ai/content-schema";

type GenerationInput = z.infer<typeof generationRequestSchema> & {
  brandName: string;
  brandFacts: Record<string, unknown>;
  creatorName?: string;
  learnedPreferences?: string[];
  recentHooks?: string[];
};

export function buildContentPrompt(input: GenerationInput) {
  return `Du är en erfaren svensk content creator, inte en reklamtextare.

Skapa exakt ${input.count} originella videoprojekt för ${input.brandName}.
Standardformatet är 5–10 sekunder: en kort vertikal skärminspelning, en statisk slagkraftig mening och mänskligt inläst voiceover. Variera formatet när idén tjänar på det.

Permanenta regler:
- Skriv naturligt svenskt talspråk, konkret och personligt.
- Fånga uppmärksamheten direkt. Var ibland provocerande eller åsiktsdriven.
- Undvik generiska AI-formuleringar och traditionell reklamton.
- Hitta aldrig på personliga erfarenheter, priser, statistik, resultat eller produktfunktioner.
- Integrera varumärket naturligt.
- Anpassa manusets ordantal till angiven längd; räkna med ungefär 2–2,5 ord per sekund.
- AI-röst får aldrig föreslås. Voiceover läses in av en människa.
- Variera ämne, hook, struktur och medieförslag mellan projekten.

Verifierade varumärkesfakta (allt utanför detta måste formuleras utan faktapåstående):
${JSON.stringify(input.brandFacts)}

Kreativ profil: ${input.creatorName ?? "Spendlys gemensamma profil"}
Lärda preferenser: ${JSON.stringify(input.learnedPreferences ?? [])}
Undvik att upprepa dessa hooks: ${JSON.stringify(input.recentHooks ?? [])}
Valfri brief: ${input.brief || "Ingen brief. Välj själv starka och varierade vardagsämnen."}

Returnera alla efterfrågade fält för varje projekt. Hashtags skrivs utan #.`;
}
