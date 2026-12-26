// Potencjał — lista młodych zawodników z doświadczeniem w seniorach (src/potencjal.ts).
//
// Najważniejsze są bramki (kto w ogóle wchodzi na listę) i to, że brak danych nie jest karą.
//
// Uruchomienie:  node scripts/test-potencjal.mjs
import fs from "node:fs";
import { buildSync } from "esbuild";

let bledy = 0;
const sprawdz = (opis, warunek, dodatek = "") => {
  console.log(`${warunek ? "  OK  " : " BŁĄD "} ${opis}${warunek ? "" : "   " + dodatek}`);
  if (!warunek) bledy++;
};
const { outputFiles } = buildSync({
  stdin: { contents: `export * from './src/potencjal.ts';`, resolveDir: process.cwd(), loader: "ts" },
  bundle: true, format: "esm", write: false,
});
const M = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].text).toString("base64"));

const WAGI = { Ekstraklasa: 1, "I liga": 0.75, "II liga": 0.6, "III liga": 0.45, "IV liga": 0.33 };
const z = (n = {}) => ({ wiek: 19, pozycja: "Skrzydłowy", liga: "III liga, gr. II", minuty: 1300, gole: 3,
  minutyLideraKlubu: 1500, sezony: [], ocena: null, waga: (l) => WAGI[l] ?? null, ...n });
const o = (n) => M.ocenPotencjal(z(n));

console.log("\n1. Kto wchodzi na listę");
sprawdz("19-latek z III ligi wchodzi", !!o());
sprawdz("24-letni skrzydłowy odpada (szczyt od 23)", o({ wiek: 24 }) === null);
sprawdz("25-letni stoper jeszcze wchodzi", !!o({ wiek: 25, pozycja: "Obrońca środkowy" }));
sprawdz("27-letni bramkarz jeszcze wchodzi, 28-letni nie",
  !!o({ wiek: 27, pozycja: "Bramkarz" }) && o({ wiek: 28, pozycja: "Bramkarz" }) === null);
sprawdz("15-latek odpada", o({ wiek: 15 }) === null);
sprawdz("brak wieku — brak oceny", o({ wiek: null }) === null);
sprawdz("449 minut to za mało, 450 wystarcza", o({ minuty: 449 }) === null && !!o({ minuty: 450 }));
sprawdz("początek sezonu: 100 minut, ale 1800 w poprzednim", !!o({ minuty: 100, sezony: [{ rozgrywki: "IV liga", minuty: 1800 }] }));
sprawdz("minuty w juniorach nie zastępują seniorów", o({ minuty: 100, sezony: [{ rozgrywki: "CLJ U19", minuty: 1800 }] }) === null);
["CLJ U19", "Klasa okręgowa", "Rocznik 2011", ""].forEach((l) => sprawdz(`„${l}" poza listą`, o({ liga: l }) === null));
sprawdz("„IV liga (opolska)" + '" wchodzi', !!o({ liga: "IV liga (opolska)" }));

console.log("\n2. Pozycje");
[["Obrońca środkowy lewy", "Obrońca środkowy"], ["Obrońca boczny", "Obrońca boczny"], ["Obrońca prawy", "Obrońca boczny"],
  ["Wahadłowy lewy", "Obrońca boczny"], ["Obrońca", "Obrońca"], ["Pomocnik ofensywny", "Pomocnik"], ["Skrzydłowy prawy", "Skrzydłowy"],
  ["", "Pozycja nieznana"]].forEach(([p, g]) => sprawdz(`„${p}" → ${g}`, M.oknoSzczytu(p).grupa === g, M.oknoSzczytu(p).grupa));

console.log("\n3. Kierunek oceny");
const w = (n) => o(n).wynik;
sprawdz("ten sam dorobek: młodszy wyżej", w({ wiek: 19 }) > w({ wiek: 23 }), `${w({ wiek: 19 })} / ${w({ wiek: 23 })}`);
sprawdz("wyższa liga wyżej", w({ wiek: 21, liga: "I liga" }) > w({ wiek: 21, liga: "IV liga" }));
sprawdz("więcej gry wyżej", w({ minuty: 1400 }) > w({ minuty: 500 }));
sprawdz("brak raportu liczy się jak pół punktów, nie jak zero", o().skladniki.find((x) => x.nazwa === "Ocena skautów").punkty === 7.5);
sprawdz("dobry raport podnosi, słaby obniża", w({ ocena: 5.2 }) > w() && w({ ocena: 3 }) < w());
const kierunek = (rozgrywki) => o({ sezony: [{ rozgrywki, minuty: 1800 }] }).skladniki.find((x) => x.nazwa === "Kierunek kariery").punkty;
sprawdz("awans 5, ten sam poziom 2,5, spadek 0", kierunek("IV liga") === 5 && kierunek("III liga, gr. I") === 2.5 && kierunek("II liga") === 0);

console.log("\n4. Braki i zakres");
sprawdz("brak raportu i historii jest wypisany", o().braki.includes("raport skauta") && o().braki.includes("historia sezonów"));
sprawdz("komplet danych — bez braków", o({ ocena: 5, sezony: [{ rozgrywki: "IV liga", minuty: 1800 }] }).braki.length === 0);
sprawdz("zawsze jest 100 punktów do zdobycia, także przy brakach",
  o().skladniki.reduce((s, x) => s + x.max, 0) === 100
  && o({ ocena: 5, sezony: [{ rozgrywki: "IV liga", minuty: 1800 }] }).skladniki.reduce((s, x) => s + x.max, 0) === 100);
sprawdz("wynik zawsze 0-100", [16, 18, 20, 22, 23].every((wiek) => Object.keys(WAGI).every((liga) =>
  [450, 1000, 3000].every((minuty) => { const x = w({ wiek, liga, minuty }); return x >= 0 && x <= 100; }))));

console.log("\n5. Podpięcie");
const src = fs.readFileSync("src/main.ts", "utf8");
sprawdz("widok Zawodników prowadzi do podzakładki", /zakladkaZawodnikow === 'potencjal' && !viewingRocznikGroup\) return viewPotencjal\(\)/.test(src));
sprawdz("sygnatura historii i przywracanie obejmują podzakładkę", /zz:zakladkaZawodnikow/.test(src) && /s\.zakladkaZawodnikow\) \|\| ''/.test(src));
sprawdz("klient widzi tylko swoje rozgrywki", /czyKlient\(\) \? DB\.players\.filter\(maDostepDoZawodnika\)/.test(src));

console.log(bledy ? `\nBłędów: ${bledy}\n` : "\nWszystko w porządku.\n");
process.exit(bledy ? 1 : 0);
