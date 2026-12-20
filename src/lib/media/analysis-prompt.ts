export function buildMediaAnalysisPrompt(originalFilename: string, transcript: string) {
  return `Analysera stillbilden från videon och, om det finns, den svenska taltranskriberingen.
Ge videon ett kort, tydligt svenskt namn som beskriver det som faktiskt syns eller sägs. Om en häst syns ska namnet uttryckligen nämna häst.
Välj screen_recording endast när huvudmotivet är en inspelning av en app eller skärm. Välj selfie när en person filmar/talar direkt till kameran. Välj lifestyle för verkliga vardagsmiljöer, djur, aktiviteter och övrigt verkligt videomaterial.
Ange ämnet och den tydliga åsikten/tesen separat utifrån vad som sägs. Om talet saknar en åsikt, skriv "Ingen tydlig åsikt". Sammanfatta ämnet sakligt och ange relevanta svenska sökord. Hitta inte på sådant som inte stöds av bilden eller transkriberingen.
Filnamn som svag ledtråd: ${originalFilename}
Transkribering: ${transcript || "Ingen transkribering tillgänglig."}`;
}
