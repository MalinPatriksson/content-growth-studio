import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Integritetspolicy",
  description: "Så behandlar R&M Group AB personuppgifter i Content & Growth Studio.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Integritetspolicy"
      intro="Här beskriver vi vilka personuppgifter Content & Growth Studio behandlar, varför vi gör det och vilka val du har."
      updatedAt="20 december 2026"
    >
      <section>
        <h2>1. Personuppgiftsansvarig</h2>
        <p>R&amp;M Group AB, org.nr 559493-2708, Stationstorget 2 E, 269 43 Båstad, Sverige, ansvarar för behandlingen av personuppgifter som beskrivs här. Kontakta <a href="mailto:info@rmdesign.se">info@rmdesign.se</a> vid frågor eller för att utöva dina rättigheter.</p>
      </section>

      <section>
        <h2>2. Uppgifter vi behandlar</h2>
        <ul>
          <li><strong>Konto och arbetsyta:</strong> e-postadress, visningsnamn, inbjudan och roll/behörighet.</li>
          <li><strong>Projekt och material:</strong> briefar, manus, captions, kommentarer, projektinställningar samt filer som du eller arbetsytan laddar upp, till exempel video, bild och mänskligt inspelad voiceover. Material kan innehålla personuppgifter om dig eller andra personer.</li>
          <li><strong>AI-förfrågningar och mediaanalys:</strong> text och relevanta projekt-/varumärkesuppgifter vid textgenerering. När en användare begär kreativ TikTok-analys skickas importerade videors titlar, beskrivningar, längd, synkade mätvärden och eventuella manuellt länkade projekttexter till OpenAI för uppskattningar av hooks, ämnen och format samt testhypoteser. TikTok-videobilder hämtas eller analyseras inte. För att namnge och matcha uppladdade videor skickas en stillbild och, när ljud kan läsas i webbläsaren, ett ljudspår på högst två minuter för transkribering. Originalvideon skickas inte. Den råa transkriberingen sparas inte; ämne, åsikt, sammanfattning och sökord kan sparas i arbetsytan.</li>
          <li><strong>Feedbackminne:</strong> när ett opublicerat och oexporterat projekt raderas sparas dess titel, koncept, hook och eventuell borttagningsorsak för att undvika liknande framtida förslag.</li>
          <li><strong>TikTok, om du ansluter ett konto:</strong> konto-ID, visningsnamn och godkända scopes, följarantal, följda konton, gillningar och antal videor samt offentliga videors ID, titel/beskrivning, länk, publiceringstid, längd, visningar, likes, kommentarer och delningar. En historisk mätpunkt sparas vid varje synk. Åtkomst- och refresh-token lagras krypterade på servern.</li>
          <li><strong>Teknisk information:</strong> uppgifter som krävs för inloggning, drift, felsökning och säkerhet. Vercel och andra leverantörer kan behandla anslutnings- och serverloggar enligt sina tjänster och inställningar.</li>
        </ul>
      </section>

      <section>
        <h2>3. Ändamål och rättslig grund</h2>
        <ul>
          <li>Skapa konton, hantera inbjudningar och ge behöriga användare tillgång till arbetsytan för att tillhandahålla tjänsten.</li>
          <li>Lagra projekt och media, skapa textutkast på din begäran samt tillhandahålla redigering och export.</li>
          <li>Analysera en representativ bildruta och tal från ett videoklipp för att föreslå beskrivande metadata och matcha klippet med projektidéer.</li>
          <li>På användarens begäran jämföra AI-uppskattningar av hooks, ämnen och format från TikTok-metadata med verifierade mätvärden och föreslå tydligt märkta testhypoteser.</li>
          <li>Använda sparad borttagningsfeedback för att minska upprepningar i nya idéförslag.</li>
          <li>Skydda tjänsten, kontrollera behörigheter och förebygga missbruk eller säkerhetsincidenter.</li>
          <li>På din uttryckliga begäran ansluta TikTok och läsa de offentliga profil- och videouppgifter som TikTok API gör tillgängliga.</li>
        </ul>
        <p>Behandlingen grundas, beroende på situation, på att tillhandahålla den begärda tjänsten, R&amp;M:s och arbetsytans berättigade intresse av intern samverkan och säker drift, ditt godkännande av TikTok-anslutningen samt rättsliga skyldigheter. Du kan koppla från TikTok när som helst.</p>
      </section>

      <section>
        <h2>4. Tjänsteleverantörer och mottagare</h2>
        <p>Uppgifter kan behandlas av behöriga användare i samma arbetsyta och av följande leverantörer i den omfattning som krävs för funktionen:</p>
        <ul>
          <li><strong>Vercel:</strong> hosting av webbapplikationen och teknisk drift.</li>
          <li><strong>Supabase:</strong> autentisering, databas och privat fillagring. Det anslutna projektet är placerat i EU-regionen <code>eu-west-1</code>.</li>
          <li><strong>OpenAI:</strong> text i briefar och relevanta projekt-/varumärkesuppgifter skickas vid textgenerering. Vid analys av uppladdad media skickas en stillbild samt ett ljudspår (högst två minuter) separat för att transkribera tal. Vid uttrycklig begäran om TikTok-kreativ analys skickas importerade titlar, beskrivningar, videolängder, synkade mätvärden och eventuella länkade projekttexter för uppskattningar och hypotesförslag. TikTok-videofiler hämtas inte. Rå transkribering sparas inte. Text- och bildanalys använder <code>store: false</code>.</li>
          <li><strong>TikTok:</strong> om kontot ansluts, för OAuth-inloggning och hämtning av de videouppgifter och mätvärden som behörigheterna medger.</li>
        </ul>
        <p>Vi säljer inte personuppgifter. Leverantörerna kan även behandla tekniska uppgifter enligt sina egna integritets- och tjänstevillkor. Läs mer hos <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">Vercel</a>, <a href="https://supabase.com/privacy" target="_blank" rel="noreferrer">Supabase</a>, <a href="https://openai.com/policies/privacy-policy" target="_blank" rel="noreferrer">OpenAI</a> och <a href="https://www.tiktok.com/legal/page/eea/privacy-policy/en" target="_blank" rel="noreferrer">TikTok</a>.</p>
      </section>

      <section>
        <h2>5. Lagring och överföring utanför EU/EES</h2>
        <p>Supabase-databasen är placerad i EU-regionen eu-west-1. Vercel, OpenAI och TikTok kan behandla vissa uppgifter i andra länder. Om personuppgifter överförs utanför EU/EES ska överföringen ha en rättslig grund och lämpliga skydd enligt GDPR, till exempel standardavtalsklausuler när det krävs. Kontakta oss om du vill veta mer om en viss leverantör eller överföring.</p>
      </section>

      <section>
        <h2>6. Hur länge vi sparar uppgifter</h2>
        <p>Konton, projekt, uppladdat material och importerad TikTok-statistik sparas medan arbetsytan används. Arbetsytans ägare kan begära radering via <a href="mailto:info@rmdesign.se">info@rmdesign.se</a>. Vi tar då bort aktiva uppgifter som omfattas av begäran inom 30 dagar, om vi inte måste spara vissa uppgifter enligt lag. Säkerhetskopior kan finnas kvar till dess att leverantörernas ordinarie backupcykler har löpt ut.</p>
        <p>Vid radering av ett opublicerat och oexporterat projekt behålls titel, koncept, hook och eventuell angiven orsak i arbetsytans feedbackminne så att framtida idéer kan undvika liknande innehåll. Feedbackminnet raderas när arbetsytans uppgifter raderas på begäran.</p>
        <p>Att koppla från TikTok raderar anslutningens token och stoppar fortsatt synkning. Importerade videouppgifter, mätvärden och kopplingar till Studio-projekt behålls tills de raderas separat eller arbetsytans innehåll tas bort.</p>
      </section>

      <section>
        <h2>7. Cookies</h2>
        <p>Studio använder nödvändiga cookies för inloggning och en tillfällig säkerhetscookie när TikTok-anslutningen startas. I applikationskoden har vi inte lagt in annonserings- eller webbspårningscookies. TikTok-analys är en separat, användarinitierad API-anslutning och inte en spårningscookie.</p>
      </section>

      <section>
        <h2>8. Dina rättigheter</h2>
        <p>Du kan, enligt GDPR och beroende på omständigheterna, begära tillgång till, rättelse eller radering av dina personuppgifter, begära begränsning eller invända mot behandling samt få ut uppgifter du själv lämnat. Om behandling grundas på samtycke kan du återkalla det. Kontakta <a href="mailto:info@rmdesign.se">info@rmdesign.se</a>. Du har också rätt att lämna klagomål till Integritetsskyddsmyndigheten (IMY).</p>
      </section>

      <section>
        <h2>9. Säkerhet och ändringar</h2>
        <p>Vi använder bland annat arbetsytebaserade behörigheter, privata fillagringsytor och kryptering av TikTok-token. Ingen metod kan garantera fullständig säkerhet. Vi kan uppdatera policyn när tjänsten eller reglerna ändras; den senaste versionen publiceras här.</p>
      </section>
    </LegalPage>
  );
}
