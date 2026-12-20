import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Användarvillkor",
  description: "Användarvillkor för Content & Growth Studio från R&M Group AB.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Användarvillkor"
      intro="Dessa villkor gäller för den inbjudningsbaserade tjänsten Content & Growth Studio. Genom att använda tjänsten godkänner du villkoren."
      updatedAt="20 december 2026"
    >
      <section>
        <h2>1. Om tjänsten</h2>
        <p>Content &amp; Growth Studio tillhandahålls av R&amp;M Group AB, org.nr 559493-2708, Stationstorget 2 E, 269 43 Båstad, Sverige (”R&amp;M”, ”vi”). Tjänsten är ett arbetsverktyg för behöriga användare som bjudits in till en arbetsyta. Den är inte öppen för allmän registrering.</p>
        <p>Tjänsten kan användas för att skapa och hantera innehållsprojekt, manus, media och utkast samt – när funktionen är aktiverad – läsa offentlig TikTok-profil- och videostatistik efter att ett konto har anslutits.</p>
      </section>

      <section>
        <h2>2. Konto och behörighet</h2>
        <p>Du ska använda ditt personliga, inbjudna konto och hålla dina inloggningsuppgifter säkra. Du får bara använda data och arbetsytor som du har behörighet till. Meddela arbetsytans ägare om du inte längre ska ha åtkomst eller misstänker obehörig användning.</p>
      </section>

      <section>
        <h2>3. Innehåll du lägger in</h2>
        <p>Du eller den organisation du arbetar för behåller rättigheterna till material som laddas upp eller skapas i tjänsten. Du ger R&amp;M en begränsad rätt att lagra, visa och behandla materialet endast för att driva och tillhandahålla tjänsten, inklusive via de leverantörer som behövs för funktionerna.</p>
        <p>Du ansvarar för att ha rätt att använda allt material du laddar upp, inklusive musik, bilder, videor, röster och material där andra personer kan identifieras. Du ansvarar också för att ha lämnat nödvändig information och inhämtat tillstånd från personer som förekommer i materialet. Ladda inte upp uppgifter som du saknar rätt att behandla.</p>
      </section>

      <section>
        <h2>4. AI-funktioner och publicering</h2>
        <p>När du begär textförslag skickas relevant brief och projektinformation till OpenAI. Vid analys av uppladdad video skickas en stillbild och, om ljud kan läsas, ett separat ljudspår på högst två minuter för transkribering. Originalvideon skickas inte och rå transkribering sparas inte. Analysen kan föreslå namn, ämne, åsikt, kategori och sökord. Om du begär kreativ TikTok-analys skickas importerade videors titlar, beskrivningar, längd, synkade mätvärden och eventuella länkade projekttexter. AI uppskattar hook-, ämnes- och formatgrupper från dessa metadata; TikTok-videobilder analyseras inte. Numeriska mätvärden kommer från TikToks API, medan AI-grupper och testhypoteser är uppskattningar, inte verifierade utfall. Text- och bildanalys använder avstängd lagring av Responses API-resultat; leverantören behandlar uppgifterna enligt sina egna villkor och integritetsregler.</p>
        <p>AI-utkast kan innehålla fel och ska granskas av dig innan användning. Vi lovar inte att innehåll blir viralt, engagerar en viss publik eller ger ett visst affärsresultat. Tjänsten genererar inte AI-röster. Voiceover spelas in eller laddas upp av en människa.</p>
        <p>Tjänsten publicerar inte automatiskt till TikTok och startar eller finansierar inte annonser. TikTok-analysen är endast läsning av de uppgifter som den godkända TikTok-integrationen tillhandahåller. Den visar inte tittartid eller retention.</p>
      </section>

      <section>
        <h2>5. TikTok och andra tredjepartstjänster</h2>
        <p>Om du ansluter TikTok godkänner du TikToks egen inloggning och behörighetsbegäran. Tjänsten hämtar endast de kontouppgifter och offentliga videouppgifter som de godkända behörigheterna ger tillgång till. Du ansvarar för att ansluta rätt konto. En manuell koppling mellan ett TikTok-inlägg och ett Studio-projekt verifieras inte av TikTok.</p>
        <p>TikTok, Vercel, Supabase och OpenAI tillhandahåller separata tjänster och omfattas även av sina egna villkor. R&amp;M ansvarar inte för avbrott eller ändringar i tjänster som kontrolleras av dessa leverantörer.</p>
      </section>

      <section>
        <h2>6. Otillåten användning</h2>
        <p>Du får inte använda tjänsten för olagligt innehåll, intrång i andras rättigheter, obehörig åtkomst eller försök att störa eller kringgå tjänstens säkerhet. Vi kan begränsa eller stänga åtkomst vid missbruk, säkerhetsrisk eller rättsligt krav.</p>
      </section>

      <section>
        <h2>7. Tillgänglighet och ansvar</h2>
        <p>Vi arbetar för att tjänsten ska fungera säkert, men kan inte garantera oavbruten eller felfri drift. I den utsträckning lagen tillåter ansvarar R&amp;M inte för indirekta skador, förlorad vinst eller förlust som beror på tredjepartstjänster. Inget i villkoren begränsar ansvar som inte får begränsas enligt tvingande lag.</p>
      </section>

      <section>
        <h2>8. Avslut och radering</h2>
        <p>Opublicerade och oexporterade projekt kan raderas permanent. Projektets titel, koncept, hook och eventuell angiven orsak sparas därefter i arbetsytans feedbackminne för framtida idéförslag. Publicerade projekt och projekt med färdig export kan inte raderas på det sättet. Arbetsytans ägare kan begära att åtkomst eller innehåll tas bort. Kontakta <a href="mailto:info@rmdesign.se">info@rmdesign.se</a>. Vi tar bort aktiva personuppgifter och innehåll som omfattas av begäran inom 30 dagar, med undantag för uppgifter som måste bevaras enligt lag. Säkerhetskopior raderas enligt de berörda leverantörernas cykler.</p>
        <p>Om du kopplar från TikTok tas den lokala anslutningen och lagrade åtkomsttoken bort, men tidigare importerad statistik och dess projektkopplingar raderas inte automatiskt. Du kan begära radering separat.</p>
      </section>

      <section>
        <h2>9. Ändringar och lagval</h2>
        <p>Vi kan uppdatera villkoren när tjänsten eller reglerna ändras. Den senaste versionen publiceras på den här sidan. Villkoren regleras av svensk lag och tvister prövas av svensk domstol, med förbehåll för tvingande rätt.</p>
      </section>

      <section>
        <h2>10. Kontakt</h2>
        <p>R&amp;M Group AB, org.nr 559493-2708<br />Stationstorget 2 E, 269 43 Båstad, Sverige<br /><a href="mailto:info@rmdesign.se">info@rmdesign.se</a></p>
      </section>
    </LegalPage>
  );
}
