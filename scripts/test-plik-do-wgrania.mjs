// Czy plik z kontaktami agencji przechodzi import BEZ STRAT.
//
// Droga jest dwuetapowa: arkusz → linijki etykietowane → rozpoznane agencje. Oba etapy mają
// własne pułapki i oba już raz w tym systemie zawiodły, więc test idzie CAŁĄ drogą, nie połową.
//
// Czego pilnuje:
//   - nic nie ginie: ile wierszy w arkuszu, tyle agencji po imporcie;
//   - wartości ze spacjami (miasto „Zielona Góra") nie rozpadają się na kawałki;
//   - pionowa kreska w nazwie („SW|SIDELINE") przeżywa — po niej dzieli się STARY format
//     zakładkowy, a nie etykietowany, i import pliku nie może na to lecieć;
//   - słowo będące etykietą w środku wartości (agencja „Players First") NIE urywa wiersza
//     po cichu — bo wtedy system dostałby pół nazwy i nikt by tego nie zauważył.
//
// Uruchomienie:  node scripts/test-plik-do-wgrania.mjs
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
  wytnij("ETYKIETY_TM", /const ETYKIETY_TM = \{[\s\S]*?\n\};/),
  wytnij("WSZYSTKIE_ETYKIETY", /const WSZYSTKIE_ETYKIETY = [\s\S]*?;\n/),
  // Kolejność ma znaczenie: ucieczka musi stać przed wzorcami, które z niej korzystają.
  wytnij("ucieczka", /const ucieczka = [^\n]*\n/),
  wytnij("WZORZEC_ETYKIET", /const WZORZEC_ETYKIET = [^\n]*\n/),
  wytnij("grupy nagłówków", /const NAGLOWKI_ZBITKI = [\s\S]*?const WZORZEC_NAGLOWKOW_LINIA = [^\n]*\n/),
  wytnij("wartoscEtykiety", /function wartoscEtykiety\([\s\S]*?\n\}/),
  wytnij("parseRamkiTransfermarkt", /function parseRamkiTransfermarkt\(tekst\)\{[\s\S]*?\n\}/),
  wytnij("parseKontaktyAgencji", /function parseKontaktyAgencji\(tekst\)\{[\s\S]*?\n\}/),
  wytnij("arkuszKontaktowNaLinijki", /function arkuszKontaktowNaLinijki\(wiersze\)\{[\s\S]*?\n\}/),
].join("\n");

const { arkuszKontaktowNaLinijki, parseKontaktyAgencji } =
  new Function(`${kod}\n return { arkuszKontaktowNaLinijki, parseKontaktyAgencji };`)();

// Dokładnie te kolumny, które generuje zrob-wgranie.js.
const NAGLOWKI = ["Agencja", "E-mail", "Telefon", "Strona WWW", "Kraj", "Miasto", "Link Transfermarkt"];
const przejdz = (wiersze) => parseKontaktyAgencji(arkuszKontaktowNaLinijki([NAGLOWKI, ...wiersze]));

console.log("\n1. Zwykły wiersz dochodzi w całości");
{
  const r = przejdz([["Pro Sport GmbH", "info@prosport.de", "+49 30 123456", "prosport.de",
    "Niemcy", "Berlin", "https://www.transfermarkt.pl/a/beraterfirma/berater/1"]]);
  sprawdz("jedna agencja", r.length === 1, r.length);
  sprawdz("nazwa", r[0].nazwa === "Pro Sport GmbH", r[0].nazwa);
  sprawdz("e-mail", r[0].email === "info@prosport.de", r[0].email);
  sprawdz("telefon", r[0].telefon === "+49 30 123456", r[0].telefon);
  sprawdz("strona", r[0].www === "prosport.de", r[0].www);
  sprawdz("kraj", r[0].kraj === "Niemcy", r[0].kraj);
  sprawdz("miasto", r[0].miasto === "Berlin", r[0].miasto);
}

console.log("\n2. Wartości ze spacjami nie rozpadają się");
{
  const r = przejdz([["Agencja Menedżerska Wisła", "biuro@wisla.pl", "+48 12 000 11 22", "wisla.pl",
    "Polska", "Zielona Góra", "https://www.transfermarkt.pl/a/beraterfirma/berater/2"]]);
  sprawdz("nazwa z trzech słów", r[0].nazwa === "Agencja Menedżerska Wisła", r[0].nazwa);
  sprawdz("miasto z dwóch słów", r[0].miasto === "Zielona Góra", r[0].miasto);
  sprawdz("telefon ze spacjami", r[0].telefon === "+48 12 000 11 22", r[0].telefon);
}

console.log("\n3. Pionowa kreska w nazwie przeżywa");
{
  // Realne nazwy z Transfermarktu. Stary format zakładkowy dzieli linijkę po „|" — gdyby import
  // pliku poszedł tą drogą, obie nazwy zostałyby przepołowione.
  const r = przejdz([
    ["SW|SIDELINE", "info@sw-sideline.de", "", "", "Niemcy", "Hamburg", ""],
    ["macospo GmbH | macospo Ltda.", "info@macospo.com", "", "", "Niemcy", "München", ""],
  ]);
  sprawdz("dwie agencje", r.length === 2, r.length);
  sprawdz("kreska bez spacji w całości", r[0].nazwa === "SW|SIDELINE", r[0].nazwa);
  sprawdz("kreska ze spacjami w całości", r[1].nazwa === "macospo GmbH | macospo Ltda.", r[1].nazwa);
}

console.log("\n4. Puste pola nie psują wiersza");
{
  const r = przejdz([["Mała agencja", "kontakt@mala.fr", "", "", "Francja", "", ""]]);
  sprawdz("agencja z samym mailem wchodzi", r.length === 1 && r[0].email === "kontakt@mala.fr", r);
  sprawdz("brak telefonu to pusty telefon, nie śmieć", !r[0].telefon, r[0].telefon);
  sprawdz("brak miasta to puste miasto", !r[0].miasto, r[0].miasto);
}

console.log("\n5. Nic nie ginie na dużej paczce");
{
  const duzo = Array.from({ length: 300 }, (_, i) =>
    [`Agencja ${i}`, `biuro${i}@example.com`, `+49 30 ${i}`, `example${i}.com`, "Niemcy", "Berlin", ""]);
  const r = przejdz(duzo);
  sprawdz("tyle agencji, ile wierszy", r.length === 300, r.length);
  sprawdz("ostatnia też doszła", r[299] && r[299].email === "biuro299@example.com", r[299]);
  sprawdz("żadna nazwa nie jest pusta", r.every((x) => x.nazwa), r.filter((x) => !x.nazwa).length);
}

console.log("\n6. Nazwa ze słowem, które jest też nagłówkiem na Transfermarkcie");
{
  // „Contact", „Players", „Address", „Rumors" to nazwy sekcji na stronie agencji, ale też zwykłe
  // angielskie słowa, które siedzą w prawdziwych nazwach firm. Wcześniej „Pro Players Agency"
  // wjeżdżało do systemu jako „Pro" — po cichu, bo pół nazwy wygląda jak nazwa.
  //
  // Rozstrzyga położenie: na stronie agencji nagłówek ZAWSZE stoi na początku swojej linijki
  // (sprawdzone na żywej ramce ROGON-a), więc to samo słowo w środku linijki jest częścią nazwy.
  const nazwy = ["Pro Players Agency", "Sports Contact Group", "Players First Management",
    "Address One", "Key Facts Sports", "Rumors Sport Rumors"];
  const r = przejdz(nazwy.map((n) => [n, "info@example.com", "", "", "Anglia", "London", ""]));
  sprawdz("wszystkie weszły", r.length === nazwy.length, r.length);
  nazwy.forEach((n, i) => sprawdz(`nazwa w całości: ${n}`, r[i] && r[i].nazwa === n, r[i] && r[i].nazwa));
}

console.log("\n7. Prawdziwa ramka z Transfermarktu czyta się dalej bez zmian");
{
  // Zmiana granicy nagłówków nie może zepsuć drogi, dla której te nagłówki w ogóle dodaliśmy:
  // bez nich strona agencji wsiąkała w pole „Online" razem z „Key Facts Players: 148 …".
  const parseRamki = new Function(`${kod}\n return parseRamkiTransfermarkt;`)();
  const ramka = [
    "Address",
    "Name: ROGON Street: Mahlastr. 21 ZIP, location: 67227, Frankenthal Country: Niemcy",
    "Contact",
    "Telefon: +49 (0) 6233 - 30428-0 Faks: E-mail: info@rogon.tv Online: http://www.rogon.tv",
    "Key Facts",
    "Players: 148 Players 1st tier: 79 Rumors: 12 Total market value: 316,6 mln.€",
  ].join("\n");
  const r = parseRamki(ramka);
  sprawdz("jedna agencja", r.length === 1, r.length);
  sprawdz("nazwa", r[0].nazwa === "ROGON", r[0].nazwa);
  sprawdz("strona bez ogona „Key Facts…”", r[0].www === "http://www.rogon.tv", r[0].www);
  sprawdz("kraj bez ogona „Contact”", r[0].kraj === "Niemcy", r[0].kraj);
  sprawdz("miasto bez kodu pocztowego", r[0].miasto === "Frankenthal", r[0].miasto);
  sprawdz("telefon w całości", r[0].telefon === "+49 (0) 6233 - 30428-0", r[0].telefon);
}

console.log(bledy ? `\nBŁĘDÓW: ${bledy}\n` : "\nWszystko w porządku.\n");
process.exit(bledy ? 1 : 0);
