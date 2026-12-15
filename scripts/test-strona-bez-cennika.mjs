// Strona nie pokazuje kwot pakietów.
//
// ZGŁOSZENIE (15.12.2026): „usuń ze strony cennik, tak, żebyśmy mogli składać oferty współpracy
// klubom w Polsce". Publiczna kwota przy pakiecie zamyka rozmowę, zanim się zacznie: klub widzi
// liczbę i albo odpada, albo oczekuje dokładnie jej — a współpraca z Ekstraklasą wygląda inaczej
// niż z trzecioligowcem.
//
// Ten test pilnuje czterech rzeczy, bo każda z nich wróciłaby po cichu:
//   1. Na stronie nie ma kwot pakietów ANI przełącznika okresu.
//   2. Karty pakietów i przyciski „Poproś o dostęp” ZOSTAŁY — zdejmowaliśmy ceny, nie ofertę.
//      Sekcja bez kart byłaby już nie usunięciem cennika, tylko usunięciem sprzedaży.
//   3. Przypis pod pakietami mówi, co zrobić, żeby dostać ofertę — i mówi to we wszystkich
//      trzech językach. Samo „ceny na zapytanie” zostawia czytającego bez następnego kroku.
//   4. Ceny ANALIZY INDYWIDUALNEJ dalej są. To drugi rynek: zawodnik kupujący ocenę siebie,
//      usługa jednorazowa o stałej cenie. Gdyby zniknęły razem z pakietami, straciłby się
//      działający kanał sprzedaży, o którym w zgłoszeniu nie było mowy.
//
// Uruchomienie:  node scripts/test-strona-bez-cennika.mjs
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");
const i18n = fs.readFileSync("src/i18n/strona.ts", "utf8");
const rysowanie = fs.readFileSync("src/site/ceny-na-stronie.ts", "utf8");
const cennik = fs.readFileSync("src/site/cennik.ts", "utf8");

let bledy = 0;
const sprawdz = (opis, warunek, dodatek = "") => {
  console.log(`${warunek ? "  OK  " : " BŁĄD "} ${opis}${warunek ? "" : "   " + JSON.stringify(dodatek)}`);
  if (!warunek) bledy++;
};

console.log("\n1. Kwot pakietów nie ma na stronie");
{
  sprawdz("ani jednego data-pakiet-cena", !/data-pakiet-cena/.test(html),
    (html.match(/data-pakiet-cena="[^"]*"/g) || []).slice(0, 5));
  sprawdz("nie ma przełącznika okresu", !/class="okresy"/.test(html));
  // Kwoty nigdy nie stały wprost w HTML-u, ale gdyby ktoś je tam wpisał „na szybko”,
  // cały ten zabieg byłby bezużyteczny — więc szukamy też gołych liczb z walutą.
  const sekcja = (html.match(/<section id="pakiety"[\s\S]*?<\/section>/) || [""])[0];
  sprawdz("w sekcji pakietów nie ma kwoty wpisanej z palca",
    !/\d[\d\s  ]*(zł|€|EUR|PLN)/i.test(sekcja),
    (sekcja.match(/\d[\d\s  ]*(zł|€|EUR|PLN)/i) || [])[0]);
  sprawdz("kod strony nie rysuje już cen pakietów",
    !/data-pakiet-cena|policzCene|OKRESY/.test(rysowanie));
}

console.log("\n2. Oferta została — zdejmowaliśmy ceny, nie sprzedaż");
{
  const sekcja = (html.match(/<section id="pakiety"[\s\S]*?<\/section>/) || [""])[0];
  sprawdz("sekcja pakietów istnieje", sekcja.length > 0);
  // Siedem pakietów: sześć rozgrywek plus Premium.
  sprawdz("siedem kart pakietów", (sekcja.match(/class="pakiet[ "]/g) || []).length === 7,
    (sekcja.match(/class="pakiet[ "]/g) || []).length);
  sprawdz("przyciski „Poproś o dostęp” zostały",
    (sekcja.match(/wez-pakiet/g) || []).length === 7, (sekcja.match(/wez-pakiet/g) || []).length);
  sprawdz("Ekstraklasa dalej na liście", /data-pakiet="Ekstraklasa"/.test(sekcja));
  sprawdz("Premium dalej na liście", /data-pakiet="Premium"/.test(sekcja));
}

console.log("\n3. Przypis kieruje do rozmowy o ofercie, we wszystkich językach");
{
  sprawdz("na stronie jest przypis pak-oferta", /data-i18n="pak-oferta"/.test(html));
  sprawdz("stary przypis o cenach zniknął", !/pak-cena/.test(html) && !/'pak-cena'/.test(i18n));
  const polski = (html.match(/data-i18n="pak-oferta">([\s\S]*?)<\/p>/) || ["", ""])[1];
  sprawdz("polski przypis mówi o indywidualnych warunkach", /indywidualn/i.test(polski), polski.trim().slice(0, 60));
  sprawdz("polski przypis nie obiecuje kwoty", !/\d[\d\s  ]*(zł|€)/.test(polski));
  const wpis = (i18n.match(/'pak-oferta':\s*\{[\s\S]*?\n  \},/) || [""])[0];
  sprawdz("jest przekład angielski", /\ben:/.test(wpis));
  sprawdz("jest przekład niemiecki", /\bde:/.test(wpis));
  sprawdz("przekłady też bez kwot", !/\d+\s*(€|EUR|zł)/.test(wpis), wpis.slice(0, 80));
  // „40% ceny pakietu” było warunkiem cenowym i nie może zostać w żadnym języku.
  sprawdz("nie została zasada 40% ceny pakietu", !/40%/.test(wpis) && !/40%/.test(html));
}

console.log("\n4. Analiza indywidualna — drugi rynek, ceny zostają");
{
  sprawdz("kwoty analizy dalej są na stronie", (html.match(/data-usluga="/g) || []).length === 6,
    (html.match(/data-usluga="/g) || []).length);
  sprawdz("kod dalej je rysuje", /data-usluga/.test(rysowanie) && /cenaUslugi/.test(rysowanie));
}

console.log("\n5. Stawki pakietów nie zostały skasowane — są podstawą oferty");
{
  // To nie jest formalność: gdyby ktoś przy okazji wyczyścił cennik.ts, oferta dla klubu
  // musiałaby powstawać od zera i każdy liczyłby inaczej.
  sprawdz("CENY dalej w cenniku", /export const CENY/.test(cennik));
  sprawdz("Ekstraklasa ma stawkę", /'Ekstraklasa':\s*\{\s*pln:/.test(cennik));
  sprawdz("plik mówi, że stawki nie są publiczne", /NIE SĄ JUŻ POKAZYWANE NA STRONIE/.test(cennik));
}

console.log(bledy ? `\nBŁĘDÓW: ${bledy}\n` : "\nWszystko w porządku.\n");
process.exit(bledy ? 1 : 0);
