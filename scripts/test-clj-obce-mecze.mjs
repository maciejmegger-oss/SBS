// Mecze CLJ zapisane w złej kategorii: co okno pokazuje, co wolno usunąć i co się wtedy dzieje z kartą.
//
// Zgłoszenie (26.12.2026): U17 gr. I ma komplet, ale przy klubach zostało „17/17 +1…+3".
// Terminarz pochodzi z zapisanej strony 90minut w tym samym układzie, jaki oddaje api/tabele-lig.js.
//
// Uruchomienie:  node scripts/test-clj-obce-mecze.mjs
import fs from "node:fs";
import { transformSync } from "esbuild";

const zrodlo = fs.readFileSync("src/main.ts", "utf8").replace(/\r\n/g, "\n");
let bledy = 0;
const sprawdz = (opis, ok, dodatek = "") => {
  console.log(`${ok ? "  OK  " : " BŁĄD "} ${opis}${ok ? "" : "   " + dodatek}`);
  if (!ok) bledy++;
};
const wytnij = (wzor) => {
  const m = zrodlo.match(wzor);
  if (!m) { console.error("Nie znalazłem w src/main.ts: " + wzor); process.exit(1); }
  return m[0];
};
const funkcja = (n) => wytnij(new RegExp(`function ${n}\\([^\\n]*\\{\\n[\\s\\S]*?\\n\\}`));
const js = transformSync([
  wytnij(/const importNorm = [\s\S]*?\.replace\(\/\[\^a-z0-9\]\/g,''\);/),
  wytnij(/const SZUM_NAZWY_KLUBU = .*;/), wytnij(/const NUMER_ZESPOLU = .*;/),
  wytnij(/const SKROTY_NAZWY = \{[\s\S]*?\n\};/), wytnij(/const rozwinSkroty = .*;/),
  wytnij(/const tenSamCzlon = [\s\S]*?\n\};/), wytnij(/const kluczBezSsa = .*;/), wytnij(/const odciskKlubu = .*;/), wytnij(/const bezKategorii = .*;/),
  ...["rozbijNazweKlubu", "klubyToSamo", "klubZListy", "wTychRozgrywkach", "wierszZTabeli", "osiagalneKolejki",
    "przyszleMeczeCLJ", "meczeGrupyCLJ", "obceMeczeCLJ", "zdejmijMeczZKarty", "policzMeczeKlubu"].map(funkcja),
].join("\n"), { loader: "ts" }).code;
const zbuduj = (DB, tabeleLig) => new Function("DB", "tabeleLig", `const dzisiaj = ()=> '2026-12-26';
  ${js}
  return { obceMeczeCLJ, zdejmijMeczZKarty, policzMeczeKlubu, przyszleMeczeCLJ, odciskKlubu };`)(DB, tabeleLig);

// [nazwa karty w SBS, nazwa w 90minut] — U17 gr. I i U19 w brzmieniu z 26.12.2026.
const U17 = [["Legia Warszawa S.A.", "Legia Warszawa"], ["Escola Varsovia", "Escola Varsovia Warszawa"], ["Widzew Łódź SA", "Widzew Łódź"],
  ["Wisła Kraków", "Wisła Kraków"], ["ŁKS Łódź S.A. U17", "ŁKS Łódź"], ["Stal Rzeszów S.A.", "Stal Rzeszów"], ["Górnik Łęczna S.A.", "Górnik Łęczna"],
  ["UKS VARSOVIA", "Varsovia Warszawa"], ["Jagiellonia Białystok SSA", "Jagiellonia Białystok"], ["POLONIA WARSZAWA S.A.", "Polonia Warszawa"],
  ["KS Cracovia SA Kraków", "Cracovia"], ["UKS Talent Warszawa", "Talent Warszawa"], ["AKS SMS Grot Łódź U17", "AKS SMS Łódź"],
  ["KKP KORONA Kielce", "Korona Kielce"], ["Stomil Olsztyn SA", "Stomil Olsztyn"], ["UKS SMS Łódź", "UKS SMS Łódź"]];
const U19 = [["Legia Warszawa S.A.", "Legia Warszawa"], ["MIEDŹ LEGNICA", "Miedź Legnica"], ["GÓRNIK ZABRZE S.A.", "Górnik Zabrze"], ["ZAGŁĘBIE LUBIN", "Zagłębie Lubin"],
  ["Wisła Kraków", "Wisła Kraków"], ["Jagiellonia Białystok U19", "Jagiellonia Białystok"], ["ARKONIA Szczecin", "Arkonia Szczecin"], ["Escola Varsovia", "Escola Varsovia Warszawa"],
  ["RKS RAKÓW CZĘSTOCHOWA S.A.", "Raków Częstochowa"], ["KKS LECH Poznań", "Lech Poznań"], ["ŚLĄSK WROCŁAW", "Śląsk Wrocław"], ["POLONIA WARSZAWA S.A.", "Polonia Warszawa"],
  ["UKS Talent Warszawa", "Talent Warszawa"], ["Stal Rzeszów S.A.", "Stal Rzeszów"], ["Korona Kielce U19", "Korona Kielce"], ["Arka Gdynia SA", "Arka Gdynia"]];
const G17 = "CLJ U17 gr. I", SEZON = "2026/2027";
const kluby = [...U17.map(([name], i) => ({ id: "a" + i, name, league: G17, season: SEZON })), ...U19.map(([name], i) => ({ id: "c" + i, name, league: "CLJ U19", season: SEZON }))];
const tabela = (g, doRozegrania) => ({ pobrano: "2026-12-26T10:00:00Z", wiersze: g.map(([, nazwa], i) => ({ nazwa, miejsce: i + 1, mecze: 17, punkty: 1 })), doRozegrania });
// U17: Legia – Wisła u siebie już było, Wisła – Legia dopiero wiosną. U19: odwrotnie.
const T = () => ({ [G17]: tabela(U17, [{ u: "Wisła Kraków", g: "Legia Warszawa", d: "2027-03-20" }, { u: "Legia Warszawa", g: "Polonia Warszawa", d: "2026-11-01" }]),
  "CLJ U19": tabela(U19, [{ u: "Legia Warszawa", g: "Wisła Kraków", d: "2027-04-10" }]) });

const M = (rywal, dom, mecz, minuty = 90, gole = 0, zolte = 0) => ({ mecz: "lnp#" + mecz, rywal, dom, minuty, gole, zolte, czerwone: 0, ...(minuty ? {} : { wKadrze: true }) });
let nr = 0;
const { odciskKlubu } = zbuduj({ clubs: kluby, players: [] }, {});
const karta = (clubId, lastName, przebieg, reszta = {}) => {
  const g = przebieg.filter((x) => x.minuty), s = (k) => g.reduce((n, x) => n + x[k], 0);
  return { id: "p" + nr++, clubId, firstName: "Jan", lastName, przebiegSezon: SEZON, statsSource: "protokół ŁNP", przebieg,
    rozliczoneMecze: g.flatMap((x) => [x.mecz, `${SEZON}|${odciskKlubu(x.rywal)}|${x.dom ? "D" : "W"}`]),
    matches: g.length, minutes: s("minuty"), goals: s("gole"), yellowCards: s("zolte"), redCards: 0, ...reszta };
};
const baza = () => {
  const u19 = () => [M("Wisła Kraków", false, "u19w", 80, 1, 1), M("KKS LECH Poznań", true, "u19l", 70)];
  const players = [
    ...["Nowak", "Kowal"].map((n) => karta("a0", n, [M("Wisła Kraków", true, "u17w", 90, 2), M("POLONIA WARSZAWA S.A.", true, "u17p", 60), ...u19()])),
    karta("a0", "Lawka", [M("Wisła Kraków", true, "u17w"), M("Wisła Kraków", false, "u19w", 0)]),
    karta("a0", "Scalony", [M("Wisła Kraków", true, "u17w"), M("Wisła Kraków", false, "u19w", 45)]),
    ...["Nowak", "Kowal"].map((n) => karta("c0", n, u19())),
    karta("c0", "Lawka", [M("Wisła Kraków", false, "u19w", 0)]),
  ];
  return { clubs: kluby, klubyWgId: new Map(kluby.map((c) => [c.id, c])), players };
};

console.log("\n1. Co okno pokazuje");
{
  const DB = baza(), api = zbuduj(DB, T());
  const m = api.obceMeczeCLJ(G17), znajdz = (id) => m.find((x) => x.mecz === "lnp#" + id);
  sprawdz("tylko dwa mecze U-19, żadnego prawdziwego U-17", m.length === 2 && znajdz("u19w") && znajdz("u19l"), m.map((x) => x.mecz).join());
  sprawdz("rewanż zaplanowany na wiosnę ma datę i właściwą ligę", znajdz("u19w").data === "2027-03-20" && znajdz("u19w").wlasciwa === "CLJ U19");
  sprawdz("rywal spoza grupy jest bez daty", znajdz("u19l").data === "");
  sprawdz("do usunięcia są tylko wpisy z kopią u tego samego zawodnika", znajdz("u19w").doUsuniecia.map((w) => w.p.lastName).join() === "Nowak,Kowal,Lawka");
  sprawdz("jedyny ślad meczu (scalona karta) zostaje", znajdz("u19w").zostaja.map((w) => w.p.lastName).join() === "Scalony");
  sprawdz("w U-19 nie ma czego sprzątać", !api.obceMeczeCLJ("CLJ U19").length);
  sprawdz("mecz z minioną datą bez wyniku nie jest uznany za obcy", !m.some((x) => x.mecz === "lnp#u17p"));
  DB.players = DB.players.filter((p) => p.clubId !== "c0");
  sprawdz("bez zebranego U-19 nic nie jest do usunięcia", api.obceMeczeCLJ(G17).every((x) => !x.doUsuniecia.length));
}
{
  const t = T(); t[G17].doRozegrania = undefined;
  const m = zbuduj(baza(), t).obceMeczeCLJ(G17);
  sprawdz("bez terminarza zostają tylko rywale spoza grupy", m.length === 1 && m[0].mecz === "lnp#u19l");
  const zla = T(); zla[G17].wiersze.push({ nazwa: "Klub Nieznany", mecze: 17 });
  sprawdz("nierozpoznany klub w tabeli wyłącza orzekanie z terminarza", zbuduj(baza(), zla).przyszleMeczeCLJ(G17) === null);
}

console.log("\n2. Licznik");
{
  const DB = baza(), d = zbuduj(DB, T()).policzMeczeKlubu("a0", DB.players.filter((p) => p.clubId === "a0"));
  sprawdz("liczą się 2 mecze U-17, osobno 1 przyszły i 1 spoza grupy", d.wgrane === 2 && d.przyszle === 1 && d.pozaGrupa === 1, JSON.stringify([d.wgrane, d.przyszle, d.pozaGrupa]));
}

console.log("\n3. Usunięcie");
{
  const DB = baza(), api = zbuduj(DB, T()), przed = JSON.stringify(DB.players.filter((p) => p.clubId === "c0"));
  api.obceMeczeCLJ(G17).flatMap((m) => m.doUsuniecia).forEach(({ p, x }) => api.zdejmijMeczZKarty(p, x));
  const [n, , l, s] = DB.players;
  sprawdz("sumy to same mecze U-17", n.matches === 2 && n.minutes === 150 && n.goals === 2 && n.yellowCards === 0, JSON.stringify([n.matches, n.minutes, n.goals, n.yellowCards]));
  sprawdz("prawdziwe mecze stoją w przebiegu", n.przebieg.map((x) => x.mecz).join() === "lnp#u17w,lnp#u17p");
  sprawdz("wiosenny rewanż nie zostanie odrzucony jako powtórka", !n.rozliczoneMecze.some((k) => k === "lnp#u19w" || k.endsWith("|W")) && n.rozliczoneMecze.length === 4, n.rozliczoneMecze.join(" "));
  sprawdz("ławka nie odejmuje meczów", l.matches === 1 && l.minutes === 90 && l.przebieg.length === 1);
  sprawdz("karta bez kopii nietknięta", s.matches === 2 && s.minutes === 135 && s.przebieg.length === 2);
  sprawdz("karty U-19 nietknięte", JSON.stringify(DB.players.filter((p) => p.clubId === "c0")) === przed);
  sprawdz("drugi raz nie ma czego usuwać", api.obceMeczeCLJ(G17).every((m) => !m.doUsuniecia.length));
}
{
  const api = zbuduj(baza(), T());
  const w = [M("Wisła Kraków", true, "x"), M("Wisła Kraków", false, "y", 80)];
  const zaniz = karta("a0", "A", w, { matches: 1, minutes: 90 }); api.zdejmijMeczZKarty(zaniz, w[1]);
  sprawdz("zaniżona suma nie spada poniżej przebiegu", zaniz.matches === 1 && zaniz.minutes === 90);
  const w2 = w.slice(), obceZrodlo = karta("a0", "B", w2, { statsSource: "90minut (Ekstraklasa)", matches: 9 }); api.zdejmijMeczZKarty(obceZrodlo, w2[1]);
  sprawdz("sumy z innego źródła zostają", obceZrodlo.matches === 9 && obceZrodlo.przebieg.length === 1);
}

console.log(bledy ? `\n${bledy} BŁĘDÓW` : "\nWszystko przeszło.");
process.exit(bledy ? 1 : 0);
