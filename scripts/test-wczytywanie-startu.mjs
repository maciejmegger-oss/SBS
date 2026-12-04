// Start aplikacji przy uśpionej bazie.
//
// ZGŁOSZENIE (04.12.2026): „sprawdź, dlaczego się nie załadują dane. Nie chce się uruchomić
// strona" — a chwilę później: „ok, załadowało się już, ale bardzo długo to trwało, trzeba było
// parę razy odświeżyć".
//
// Dane były na miejscu. Projekt Supabase w darmowym planie usypia po kilku dniach bez ruchu
// i budzi się dopiero na pierwsze żądanie — które samo zdąży paść. Aplikacja po ośmiu sekundach
// rysowała Dashboard z tym, co zdążyło dojść, czyli z pustą kartoteką: pięć kafelków z zerem.
// To najgorszy możliwy komunikat, bo wygląda jak skasowana baza — i człowiek odruchowo odświeża
// stronę. A odświeżenie przerywa pobieranie w locie i zaczyna wszystko od nowa.
//
// Uruchomienie:  node scripts/test-wczytywanie-startu.mjs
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

console.log("\n1. Pusty licznik w trakcie wczytywania nie pokazuje zera");
{
  const kod = wytnij("licznikStartowy", /let wczytywanieTrwa = false;\nconst licznikStartowy = [^\n]*\n/);
  const stworz = (trwa) => new Function(`let wczytywanieTrwa = ${trwa};\n${kod.replace(/^let wczytywanieTrwa = false;\n/, "")}\n return licznikStartowy;`)();

  const wTrakcie = stworz(true);
  sprawdz("zero w trakcie wczytywania to wielokropek", wTrakcie(0) === "…", wTrakcie(0));
  // Liczba, która zdążyła się policzyć, ma się pokazać od razu — czekanie dotyczy tylko braków.
  sprawdz("policzona liczba pokazuje się od razu", wTrakcie(4050) === 4050, wTrakcie(4050));

  const poWczytaniu = stworz(false);
  // Po wczytaniu zero jest prawdą i musi być widoczne — inaczej nowe konto nigdy nie zobaczy,
  // że baza jest pusta, i będzie czekać na dane, których nie ma.
  sprawdz("po wczytaniu zero znaczy zero", poWczytaniu(0) === 0, poWczytaniu(0));
  sprawdz("po wczytaniu liczba bez zmian", poWczytaniu(12) === 12, poWczytaniu(12));
}

console.log("\n2. Wszystkie pięć kafelków Dashboardu idzie przez tę samą bramkę");
{
  ["totalClubs", "totalPlayers", "totalObs", "totalReports", "forTransferCount"].forEach((n) =>
    sprawdz(`kafelek ${n}`, new RegExp(`licznikStartowy\\(${n}\\)`).test(zrodlo)));
  // Gdyby któryś został na surowej liczbie, cztery kafelki czekałyby, a piąty krzyczał „0".
  sprawdz("żaden kafelek nie został na surowej liczbie",
    !/<div class="num">\$\{(totalClubs|totalPlayers|totalObs|totalReports|forTransferCount)\}<\/div>/.test(zrodlo));
}

console.log("\n3. Flaga wczytywania ma początek i koniec");
{
  sprawdz("podnoszona na starcie loadAll", /async function loadAll\(\)\{\s*\n\s*let settled = false;\s*\n\s*wczytywanieTrwa = true;/.test(zrodlo));
  sprawdz("opuszczana po zakończeniu", /settled = true;\s*\n\s*wczytywanieTrwa = false;/.test(zrodlo));
  // Bez przerysowania kafelki stałyby na wielokropku aż do pierwszego kliknięcia w menu.
  sprawdz("po opuszczeniu flagi widok jest przerysowany",
    /wczytywanieTrwa = false;[\s\S]{0,320}try\{ render\(\); \}catch/.test(zrodlo));
}

console.log("\n4. Pierwsze żądanie do uśpionej bazy jest ponawiane");
{
  // Budząca się baza odrzuca pierwsze żądanie. Dotąd taka kolekcja lądowała w „nieudanych
  // odczytach" i użytkownik ponawiał ją sam, naciskając F5 — czyli przerywając resztę pobierania.
  const kod = wytnij("czytaj", /const czytaj = async \(klucz\)=>\{[\s\S]*?\n  \};/);
  sprawdz("jest druga próba", (kod.match(/await storage\.get\(klucz, true\)/g) || []).length === 2,
    (kod.match(/await storage\.get\(klucz, true\)/g) || []).length);
  sprawdz("z odczekaniem przed nią", /setTimeout\(r, 1200\)/.test(kod));
  // Po drugiej nieudanej próbie kolekcja nadal musi trafić na listę nieudanych odczytów —
  // cisza w tym miejscu była osobnym błędem i nie wolno jej tu przywrócić.
  sprawdz("druga porażka nadal jest zgłaszana", /nieudaneOdczyty\.push/.test(kod));

  // Zachowanie, nie tylko obecność kodu: podstawiamy magazyn, który pierwszy raz rzuca błędem.
  let prob = 0;
  const czytajTest = new Function("storage", "performance", "pomiar", "nieudaneOdczyty",
    `${kod}\n return czytaj;`)(
      { get: async () => { prob++; if (prob === 1) throw new Error("baza się budzi"); return { value: "[1,2,3]" }; } },
      { now: () => 0 }, [], []);
  const wynik = await czytajTest("scouting:players");
  sprawdz("po nieudanej pierwszej próbie druga zwraca dane", wynik && wynik.value === "[1,2,3]", wynik);
  sprawdz("a prób było dokładnie dwie", prob === 2, prob);
}

console.log(bledy ? `\nBŁĘDÓW: ${bledy}\n` : "\nWszystko w porządku.\n");
process.exit(bledy ? 1 : 0);
