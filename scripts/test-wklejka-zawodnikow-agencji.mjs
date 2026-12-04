// Surowa tabela zawodników ze strony agencji na Transfermarkcie.
//
// ZGŁOSZENIE (04.12.2026): „nie rozpoznaje zawodników skopiowanych z transfermarkt". Okno czytało
// wyłącznie format zakładki (pola rozdzielone „|"), a przy zaznaczeniu myszą dostawało układ
// tabeli. Kolumna z klubem trafiała w puste miejsce, osiemdziesięciu zawodników lądowało w kubełku
// „bez odczytanego klubu", a komunikat radził przełączyć widok na „Szczegółowo" — co niczego nie
// zmieniało. Zła rada jest gorsza niż brak rady.
//
// Uruchomienie:  node scripts/test-wklejka-zawodnikow-agencji.mjs
import fs from "node:fs";

const zrodlo = fs.readFileSync("src/main.ts", "utf8");
let bledy = 0;
const sprawdz = (opis, warunek, dodatek = "") => {
  console.log(`${warunek ? "  OK  " : " BŁĄD "} ${opis}${warunek ? "" : "   " + JSON.stringify(dodatek)}`);
  if (!warunek) bledy++;
};
const wytnij = (nazwa, wzor) => {
  const m = zrodlo.match(wzor);
  if (!m) { console.error(`Nie znalazłem ${nazwa} w src/main.ts — test i kod się rozjechały.`); process.exit(1); }
  return m[0];
};

const raw = new Function(
  `${wytnij("parseAgencySquadRaw", /function parseAgencySquadRaw\(text\)\{[\s\S]*?\n\}/)}\n return parseAgencySquadRaw;`)();
const pelny = new Function(
  `${[
    wytnij("parseAgencySquadRaw", /function parseAgencySquadRaw\(text\)\{[\s\S]*?\n\}/),
    wytnij("parseAgencySquadPaste", /function parseAgencySquadPaste\(text\)\{[\s\S]*?\n\}/),
  ].join("\n")}\n return parseAgencySquadPaste;`)();

// Dokładnie to, co widać po zaznaczeniu tabeli myszą: trzy linijki na zawodnika.
const WKLEJKA = [
  "Adam Hlozek\tAdam Hlozek",
  "Środkowy napastnik",
  "\tCzechy\t24\tTSG 1899 Hoffenheim\t2029\t10,0 mln.€",
  "Ondrej Zmrzly\tOndrej Zmrzly",
  "Lewy obrońca",
  "\tCzechy\t27\tGórnik Zabrze\t2029\t1,2 mln.€",
  "Karel Belzik\tKarel Belzik",
  "Prawy napastnik",
  "\tCzechy\t19\tSK Slavia Praga B\t2030\t600 tys.€",
].join("\n");

console.log("\n1. Trzy linijki na zawodnika");
{
  const z = raw(WKLEJKA);
  sprawdz("trzej zawodnicy", z.length === 3, z.length);
  sprawdz("nazwisko bez powtórzenia", z[0].nazwa === "Adam Hlozek", z[0].nazwa);
  sprawdz("pozycja z linijki nad danymi", z[0].pozycja === "Środkowy napastnik", z[0].pozycja);
  sprawdz("wiek", z[0].wiek === 24, z[0].wiek);
  sprawdz("wartość", z[0].wartosc === "10,0 mln.€", z[0].wartosc);
}

console.log("\n2. Klub — sedno usterki");
{
  const z = raw(WKLEJKA);
  // Nazwa klubu sama bywa liczbą, więc „pierwsza czwórka cyfr" wycięłaby pół nazwy.
  // Klub poznajemy po tym, że stoi TUŻ PRZED rokiem kontraktu.
  sprawdz("klub z liczbą w nazwie czyta się w całości",
    z[0].klub === "TSG 1899 Hoffenheim", z[0].klub);
  sprawdz("rok kontraktu nie wchodzi do nazwy klubu", !/2029/.test(z[0].klub), z[0].klub);
  // Ten jeden gra w polskim klubie — i o niego w całym imporcie chodzi.
  sprawdz("polski klub rozpoznany", z[1].klub === "Górnik Zabrze", z[1].klub);
  sprawdz("druga drużyna z literą B", z[2].klub === "SK Slavia Praga B", z[2].klub);
  sprawdz("żaden klub nie jest pusty", z.every(x => x.klub), z.map(x => x.klub));
}

console.log("\n3. Wklejka z odnośnikami");
{
  // Skopiowane z czatu albo z edytora niesie odnośniki w nawiasach — mają zniknąć, tekst zostać.
  const zLinkami = [
    "[Adam Hlozek](https://www.transfermarkt.pl/x/beraterfirma/berater/71#)\t[Adam Hlozek](https://www.transfermarkt.pl/adam-hlozek/profil/spieler/552057)",
    "Środkowy napastnik",
    "\tCzechy\t24\t[TSG 1899 Hoffenheim](https://www.transfermarkt.pl/tsg-1899-hoffenheim/startseite/verein/533)\t2029\t10,0 mln.€",
  ].join("\n");
  const z = raw(zLinkami);
  sprawdz("jeden zawodnik", z.length === 1, z.length);
  sprawdz("nazwisko bez odnośnika", z[0].nazwa === "Adam Hlozek", z[0].nazwa);
  sprawdz("klub bez odnośnika", z[0].klub === "TSG 1899 Hoffenheim", z[0].klub);
}

console.log("\n4. Format zakładki działa dalej");
{
  // Stara droga nie może przestać działać tylko dlatego, że doszła nowa.
  const zZakladki = [
    "### AGENCJA: Pro Sport | https://www.transfermarkt.pl/x/beraterfirma/berater/1 ###",
    "Jan Kowalski | 24 | Lech Poznań | Pomocnik | 1,0 mln €",
  ].join("\n");
  const w = pelny(zZakladki);
  sprawdz("agencja z nagłówka", w.agencja === "Pro Sport", w.agencja);
  sprawdz("zawodnik z formatu zakładki", w.zawodnicy.length === 1 && w.zawodnicy[0].klub === "Lech Poznań", w.zawodnicy);
  // A surowa tabela wchodzi dopiero wtedy, gdy zakładkowy odczyt nic nie dał.
  const w2 = pelny(WKLEJKA);
  sprawdz("surowa tabela jako druga próba", w2.zawodnicy.length === 3, w2.zawodnicy.length);
}

console.log("\n5. Czego nie bierzemy za zawodnika");
{
  sprawdz("sam nagłówek tabeli nic nie daje",
    raw("Zawodnik\tNarodowość\nWiek\nKlub\tKontrakt\tWartość rynkowa").length === 0);
  sprawdz("pusty tekst", raw("").length === 0);
  sprawdz("wiersz bez roku kontraktu odpada",
    raw("Jan Kowalski\tJan Kowalski\nPomocnik\n\tPolska\t24\tLech Poznań\t1,0 mln.€").length === 0);
}

console.log(bledy ? `\nBŁĘDÓW: ${bledy}\n` : "\nWszystko w porządku.\n");
process.exit(bledy ? 1 : 0);
