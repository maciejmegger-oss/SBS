// Pobieranie listy agencji do Excela i do druku.
//
// ZGŁOSZENIE (04.12.2026): „w zakładce menedżerowie zróbmy przycisk pobierz listę agencji
// i żeby tworzyło plik Excel albo PDF. Czyli nazwa, te wszystkie dane, które mamy".
//
// Dwie rzeczy, których ten test pilnuje, bo obie już raz kosztowały poprawki w tym systemie:
// plik ma zawierać DOKŁADNIE to, co widać na ekranie (przy arkuszu talentów rozjazd eksportu
// z widokiem kosztował trzy podejścia), a menedżerowie mają iść osobnym arkuszem, żeby agencje
// bez wpisanych osób nie wypadły z listy — bo to właśnie one są do obdzwonienia.
//
// Uruchomienie:  node scripts/test-eksport-agencji.mjs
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

const kod = [
  wytnij("NAGLOWKI_AGENCJI", /const NAGLOWKI_AGENCJI = \[[\s\S]*?\];/),
  wytnij("wierszAgencji", /function wierszAgencji\(a, i\)\{[\s\S]*?\n\}/),
  wytnij("NAGLOWKI_MENEDZEROW", /const NAGLOWKI_MENEDZEROW = \[[\s\S]*?\];/),
  wytnij("wierszeMenedzerow", /function wierszeMenedzerow\(agencje\)\{[\s\S]*?\n\}/),
].join("\n");

const AGENCJE = [
  { id: "A1", name: "Pro Sport", licensed: true, country: "Polska", city: "Warszawa",
    email: "biuro@prosport.pl", phone: "+48 600 100 200", website: "prosport.pl",
    playersTm: 48, marketValue: "12,5 mln €", tmLink: "https://www.transfermarkt.pl/a/1",
    dateAdded: "2026-03-01", notes: "Rozmowa po okienku." },
  { id: "A2", name: "Agencja bez ludzi" },
];
const MENEDZEROWIE = [
  { id: "M1", agencyId: "A1", firstName: "Jan", lastName: "Kowalski", role: "Owner",
    licence: "FA-12345", licensed: true, email: "jan@prosport.pl", phone: "+48 601 000 111" },
  { id: "M2", agencyId: "A1", firstName: "Piotr", lastName: "Nowak" },
];
const ZAWODNICY = { A1: [{ birthYear: 2008 }, { birthYear: 2008 }, { birthYear: 1998 }], A2: [] };

const { NAGLOWKI_AGENCJI, wierszAgencji, NAGLOWKI_MENEDZEROW, wierszeMenedzerow } =
  new Function("agencyAgents", "agencyPlayers", "isYouthPlayer",
    `${kod}\n return { NAGLOWKI_AGENCJI, wierszAgencji, NAGLOWKI_MENEDZEROW, wierszeMenedzerow };`)(
      (id) => MENEDZEROWIE.filter((m) => m.agencyId === id),
      (id) => ZAWODNICY[id] || [],
      (p) => Number(p.birthYear) >= 2006,
    );

console.log("\n1. Wiersz agencji niesie wszystko, co mamy");
{
  const w = wierszAgencji(AGENCJE[0], 0);
  sprawdz("tyle komórek, ile nagłówków", w.length === NAGLOWKI_AGENCJI.length,
    `${w.length} vs ${NAGLOWKI_AGENCJI.length}`);
  const pole = (nazwa) => w[NAGLOWKI_AGENCJI.indexOf(nazwa)];
  sprawdz("numer porządkowy liczony od 1", pole("Lp.") === 1, pole("Lp."));
  sprawdz("nazwa", pole("Agencja") === "Pro Sport", pole("Agencja"));
  sprawdz("kraj i miasto", pole("Kraj") === "Polska" && pole("Miasto") === "Warszawa");
  sprawdz("e-mail i telefon", pole("E-mail") === "biuro@prosport.pl" && pole("Telefon") === "+48 600 100 200");
  sprawdz("strona WWW", pole("Strona WWW") === "prosport.pl", pole("Strona WWW"));
  sprawdz("link do Transfermarktu", /transfermarkt/.test(pole("Link Transfermarkt")));
  sprawdz("notatki", /okienku/.test(pole("Notatki")));
  sprawdz("data dodania", pole("Data dodania") === "2026-03-01");
}

console.log("\n2. Liczby liczone u nas, a nie przepisane z Transfermarktu");
{
  const w = wierszAgencji(AGENCJE[0], 0);
  const pole = (nazwa) => w[NAGLOWKI_AGENCJI.indexOf(nazwa)];
  sprawdz("menedżerów u nas", pole("Menedżerów (u nas)") === 2, pole("Menedżerów (u nas)"));
  sprawdz("zawodników u nas", pole("Zawodników (u nas)") === 3, pole("Zawodników (u nas)"));
  sprawdz("w tym młodzież", pole("w tym młodzież") === 2, pole("w tym młodzież"));
  // Portfel wg TM dotyczy CAŁEJ agencji, nie tylko naszych zawodników — i dlatego stoi
  // w osobnych kolumnach, a nie zamiast naszych liczb.
  sprawdz("portfel wg TM osobno", pole("Zawodników wg TM") === 48 && pole("Wartość portfela wg TM") === "12,5 mln €");
  sprawdz("licencja agencji", pole("Licencjonowana") === "tak");
}

console.log("\n3. Agencja bez wpisanych osób nie znika");
{
  // To jest powód, dla którego menedżerowie idą osobnym arkuszem. W jednej płaskiej tabeli
  // agencja bez ani jednego nazwiska nie miałaby wiersza — a właśnie ona jest do obdzwonienia.
  const w = wierszAgencji(AGENCJE[1], 1);
  sprawdz("ma swój wiersz", w[NAGLOWKI_AGENCJI.indexOf("Agencja")] === "Agencja bez ludzi");
  sprawdz("zera, nie puste pola", w[NAGLOWKI_AGENCJI.indexOf("Menedżerów (u nas)")] === 0);
  sprawdz("brak danych z TM zostaje pusty, nie zerowy",
    w[NAGLOWKI_AGENCJI.indexOf("Zawodników wg TM")] === "", w[NAGLOWKI_AGENCJI.indexOf("Zawodników wg TM")]);
}

console.log("\n4. Arkusz menedżerów");
{
  const m = wierszeMenedzerow(AGENCJE);
  sprawdz("tylu wierszy, ilu menedżerów", m.length === 2, m.length);
  sprawdz("tyle komórek, ile nagłówków", m[0].length === NAGLOWKI_MENEDZEROW.length);
  const pole = (w, nazwa) => w[NAGLOWKI_MENEDZEROW.indexOf(nazwa)];
  // Bez nazwy agencji przy nazwisku arkusz menedżerów jest listą ludzi znikąd.
  sprawdz("przy każdym nazwisku stoi agencja", m.every((w) => pole(w, "Agencja") === "Pro Sport"));
  sprawdz("imię i nazwisko", pole(m[0], "Imię") === "Jan" && pole(m[0], "Nazwisko") === "Kowalski");
  sprawdz("rola w agencji", pole(m[0], "Rola") === "Owner");
  sprawdz("numer licencji FIFA", pole(m[0], "Licencja FIFA") === "FA-12345");
  sprawdz("kontakt", pole(m[0], "E-mail") === "jan@prosport.pl" && pole(m[0], "Telefon") === "+48 601 000 111");
  sprawdz("osoba bez danych też wchodzi", pole(m[1], "Nazwisko") === "Nowak");
  sprawdz("numeracja ciągła przez wszystkie agencje", pole(m[0], "Lp.") === 1 && pole(m[1], "Lp.") === 2);
}

console.log("\n5. Wpięcie w aplikację");
{
  sprawdz("jeden dobór dla widoku i dla pliku", /function agencjeWidoczne\(\)\{/.test(zrodlo));
  sprawdz("widok korzysta z tego doboru", /const lista = agencjeWidoczne\(\);/.test(zrodlo));
  const kodExcela = wytnij("pobierzArkuszAgencji", /function pobierzArkuszAgencji\(\)\{[\s\S]*?\n\}/);
  sprawdz("Excel też", /const agencje = agencjeWidoczne\(\);/.test(kodExcela) && /XLSX\.writeFile/.test(kodExcela));
  sprawdz("druk też", /function drukujListeAgencji\(\)\{\s*\n\s*const agencje = agencjeWidoczne\(\);/.test(zrodlo));
  sprawdz("dwa arkusze w skoroszycie",
    /book_append_sheet\(wb, wsA, 'Agencje'\)/.test(zrodlo) && /book_append_sheet\(wb, wsM, 'Menedżerowie'\)/.test(zrodlo));
  sprawdz("oba przyciski stoją w pasku Menedżerów",
    /data-action="agencje-arkusz"/.test(zrodlo) && /data-action="agencje-pdf"/.test(zrodlo));
  sprawdz("oba są podpięte",
    /\[data-action="agencje-arkusz"\]'\)\.forEach/.test(zrodlo) && /\[data-action="agencje-pdf"\]'\)\.forEach/.test(zrodlo));
  // Spis agencji z telefonami to dorobek lat pracy — klient ma go do pracy, nie do wyniesienia.
  sprawdz("eksport niedostępny dla konta klienta", /'agencje-arkusz','agencje-pdf',/.test(zrodlo));
  // Nazwa pliku musi mówić, czy to cała lista, czy wynik szukania.
  sprawdz("nazwa pliku mówi, co w nim jest", /function opisListyAgencji\(\)\{[\s\S]{0,260}agencySearchQuery/.test(zrodlo));
  sprawdz("plik ma w nazwie datę", /agencje_\$\{doNazwy\(opisListyAgencji\(\)\)[^`]*\$\{dzisiaj\(\)\}\.xlsx/.test(zrodlo));
}

console.log(bledy ? `\nBŁĘDÓW: ${bledy}\n` : "\nWszystko w porządku.\n");
process.exit(bledy ? 1 : 0);
