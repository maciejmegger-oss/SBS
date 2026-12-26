// Sprawdza, że protokoły CLJ U-19 trafiają do drużyn U-19 i że licznik kolejek nie ukrywa braków.
//
// Zgłoszenie (26.12.2026): „nie zgrało wszystkich protokołów", „brakuje kolejek" — Jagiellonia
// i Korona 16/4, reszta „16/16 +2…+5". Nazwy poniżej są przepisane z tabeli ŁNP i 90minut z tego dnia.
//
// Uruchomienie:  node scripts/test-clj-u19-protokoly.mjs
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
const kod = [
  wytnij(/const importNorm = [\s\S]*?\.replace\(\/\[\^a-z0-9\]\/g,''\);/),
  wytnij(/const SZUM_NAZWY_KLUBU = .*;/), wytnij(/const NUMER_ZESPOLU = .*;/),
  wytnij(/const SKROTY_NAZWY = \{[\s\S]*?\n\};/), wytnij(/const rozwinSkroty = .*;/),
  wytnij(/const tenSamCzlon = [\s\S]*?\n\};/), wytnij(/const kluczBezSsa = .*;/), wytnij(/const odciskKlubu = .*;/), wytnij(/const bezKategorii = .*;/),
  wytnij(/const POZIOMY_LNP: [\s\S]*?\n\];/),
  ...["rozbijNazweKlubu", "klubyToSamo", "klubZListy", "wTychRozgrywkach", "poziomGrupy", "dopasujKlubDoNazwy",
    "przetworzProtokolLnp", "wierszZTabeli", "osiagalneKolejki", "przyszleMeczeCLJ", "meczeGrupyCLJ", "policzMeczeKlubu"].map(funkcja),
].join("\n");
const js = transformSync(kod, { loader: "ts" }).code;

// Drużyny z protokołu podstawiamy wprost — rozbiór składów ma własne testy.
const zbuduj = (DB, tabeleLig) => new Function("DB", "tabeleLig", `
  const wielkoscKartoteki = ()=> 0;
  const zawodnicyKlubu = (id)=> DB.players.filter((p)=> p.clubId === id);
  const zdarzeniaZProtokolu = ()=> [];
  const nazwyDruzynZProtokolu = (t)=> t.split('\\n')[1].split(' vs ');
  const kluczProtokolu = (d, t, a)=> a;
  const parseLnpProtokolMinuty = ()=> ({ zawodnicy: [], zgodne: true });
  const powodBrakuSkladu = ()=> '';
  ${js}
  return { przetworzProtokolLnp, policzMeczeKlubu, kluczBezSsa, odciskKlubu, wierszZTabeli };`)(DB, tabeleLig);

const LNP = ["Legia Warszawa S.A.", "MIEDŹ LEGNICA", "GÓRNIK ZABRZE S.A.", "ZAGŁĘBIE LUBIN", "Wisła Kraków",
  "Jagiellonia Białystok SSA", "ARKONIA Szczecin", "Escola Varsovia", "RKS RAKÓW CZĘSTOCHOWA S.A.", "KKS LECH Poznań",
  "ŚLĄSK WROCŁAW", "POLONIA WARSZAWA S.A.", "UKS Talent Warszawa", "Stal Rzeszów S.A.", "KORONA S.A. Kielce", "Arka Gdynia SA"];
const M90 = ["Legia Warszawa", "Miedź Legnica", "Górnik Zabrze", "Zagłębie Lubin", "Wisła Kraków", "Jagiellonia Białystok",
  "Arkonia Szczecin", "Escola Varsovia Warszawa", "Raków Częstochowa", "Lech Poznań", "Śląsk Wrocław", "Polonia Warszawa",
  "Talent Warszawa", "Stal Rzeszów", "Korona Kielce", "Arka Gdynia"];
const WSBS = { "Jagiellonia Białystok SSA": "Jagiellonia Białystok U19", "KORONA S.A. Kielce": "Korona Kielce U19" };
const u19 = LNP.map((n, i) => ({ id: "U19-" + i, name: WSBS[n] || n, league: "CLJ U19", season: "2026/2027" }));
// Te same kluby w innych kategoriach stoją w bazie PRZED U-19 — najgorszy przypadek dla zgadywania.
const kluby = [
  ...LNP.map((n, i) => ({ id: "U15-" + i, name: n, league: "CLJ U15 gr. " + "ABCD"[i % 4], season: "2026/2027" })),
  ...LNP.map((n, i) => ({ id: "U17-" + i, name: n + " U17", league: "CLJ U17 gr. I", season: "2026/2027" })),
  { id: "E1", name: "Korona Kielce", league: "Ekstraklasa" }, { id: "E2", name: "Jagiellonia Białystok", league: "Ekstraklasa" },
  ...u19];
const baza = (aliasyKlubow = {}) => ({ clubs: kluby, klubyWgId: new Map(kluby.map((c) => [c.id, c])), players: [], settings: { aliasyKlubow } });
const protokol = (a, b, naglowek = "14 kolejka, CLJ U-19") => `${naglowek}\n${a} vs ${b}`;

console.log("\n1. Wszystkie 240 spotkań sezonu trafia do U-19");
for (const [opis, grupa] of [["okno bez wybranej grupy (zakładka)", ""], ["otwarta grupa CLJ U19", "CLJ U19"], ["otwarta grupa CLJ U17 gr. I", "CLJ U17 gr. I"]]) {
  const api = zbuduj(baza(), {});
  const zle = [];
  LNP.forEach((a, i) => LNP.forEach((b, j) => {
    if (i === j) return;
    const [g, w] = api.przetworzProtokolLnp(protokol(a, b), "x", grupa).strony;
    if (g.klub?.id !== "U19-" + i) zle.push(`${a} → ${g.klub?.id || g.blad}`);
    if (w.klub?.id !== "U19-" + j) zle.push(`${b} → ${w.klub?.id || w.blad}`);
  }));
  sprawdz(opis, !zle.length, `${zle.length} pomyłek, np. ${[...new Set(zle)].slice(0, 3).join(" | ")}`);
}

console.log("\n2. Rocznik z protokołu i wskazania ręczne");
{
  const api = zbuduj(baza(), {});
  const u17 = api.przetworzProtokolLnp(protokol(LNP[0], LNP[5], "3 kolejka, CLJ U-17"), "x", "CLJ U19").strony;
  sprawdz("resztka U-17 w buforze nie wchodzi do otwartej grupy U-19", u17.every((s) => /^U17/.test(s.klub?.id || "")), JSON.stringify(u17.map((s) => s.klub?.id || s.blad)));
  const bezRocznika = api.przetworzProtokolLnp(protokol(LNP[0], LNP[5], "3 kolejka, Centralna Liga Juniorów"), "x", "CLJ U17 gr. I").strony;
  sprawdz("bez rocznika w protokole nadal rozstrzyga otwarta grupa", bezRocznika.every((s) => /^U17/.test(s.klub?.id || "")));
  const stary = zbuduj(baza({ koronasakielce: "U15-14" }), {});
  const zAliasem = (n) => stary.przetworzProtokolLnp(protokol("KORONA S.A. Kielce", LNP[0], n), "x", "").strony[0].klub?.id;
  sprawdz("stare wskazanie na U-15 nie przejmuje protokołów U-19", zAliasem("1 kolejka, CLJ U-19") === "U19-14", zAliasem("1 kolejka, CLJ U-19"));
  sprawdz("a w U-15 działa jak dotąd", zAliasem("1 kolejka, CLJ U-15") === "U15-14");
  const nowy = zbuduj(baza({ "obcanazwa@CLJ U19": "U19-3" }), {});
  sprawdz("wskazanie z poziomem działa", nowy.przetworzProtokolLnp(protokol("Obca Nazwa", LNP[0]), "x", "").strony[0].klub?.id === "U19-3");
}

console.log("\n3. Licznik kolejek");
{
  const tab = (mecze) => ({ "CLJ U19": { wiersze: M90.map((nazwa, i) => ({ nazwa, miejsce: i + 1, mecze, punkty: 1 })) } });
  const mecze = (ile) => LNP.slice(1).slice(0, ile).map((rywal) => ({ rywal, dom: true, mecz: "lnp#" + rywal }));
  const obce = ["Widzew Łódź SA", "MKS Znicz Pruszków", "ŁKS Łódź S.A.", "UKS VARSOVIA", "RADOMIAK S.A."].map((rywal) => ({ rywal, dom: true, mecz: "u17" }));
  const licz = (przebieg, m) => zbuduj(baza(), tab(m)).policzMeczeKlubu("U19-0", [{ clubId: "U19-0", matches: przebieg.length, przebiegSezon: "2026/2027", przebieg }]);
  let d = licz([...mecze(12), ...obce], 16);
  sprawdz("12 kolejek + 5 meczów U-17 to 12, a nie „16/16 +1\"", d.wgrane === 12 && !d.zawyzone && d.pozaGrupa === 5, JSON.stringify([d.wgrane, d.zawyzone, d.pozaGrupa]));
  d = licz([...mecze(5), { rywal: "Jagiellonia Białystok U19", dom: true }, { rywal: "Jagiellonia Białystok", dom: true }], 17);
  sprawdz("ten sam rywal pod trzema nazwami to jedno spotkanie", d.wgrane === 5, String(d.wgrane));
  const api = zbuduj(baza(), tab(17));
  sprawdz("każdy klub grupy ma swój wiersz tabeli 90minut", u19.every((c, i) => api.wierszZTabeli(c)?.nazwa === M90[i]));
}

console.log("\n4. Wcześniej rozliczone mecze z Jagiellonią nie policzą się drugi raz");
{
  const api = zbuduj(baza(), {});
  sprawdz("klucz sprzed zmiany nadal rozpoznany",
    api.kluczBezSsa("2026/2027||bialystok-jagiellonia-ssa|D") === `2026/2027|${api.odciskKlubu("Jagiellonia Białystok SSA")}|D`);
}

console.log("\n5. CLJ U17 — nazwy kart takie, jak stoją w bazie 26.12.2026");
{
  // [nazwa na ŁNP, nazwa karty w SBS]
  const GR1 = [["UKS SMS Łódź"], ["Widzew Łódź SA"], ["ŁKS Łódź S.A.", "ŁKS Łódź S.A. U17"], ["AKS SMS Grot ŁÓDŹ", "AKS SMS Grot Łódź U17"],
    ["KORONA S.A. Kielce", "KKP KORONA Kielce"], ["Legia Warszawa S.A."], ["Escola Varsovia"], ["Wisła Kraków"], ["Stal Rzeszów S.A."],
    ["Górnik Łęczna S.A."], ["UKS VARSOVIA"], ["Jagiellonia Białystok SSA"], ["POLONIA WARSZAWA S.A."], ["KS Cracovia SA Kraków"],
    ["UKS Talent Warszawa"], ["Stomil Olsztyn SA"]];
  const GR2 = ["ŚLĄSK WROCŁAW", "RKS RAKÓW CZĘSTOCHOWA S.A.", "FASE Szczecin", "Pogoń Szczecin", "MIEDŹ LEGNICA", "GKS GIEKSA KATOWICE S.A.",
    "GÓRNIK ZABRZE S.A.", "BTS REKORD BIELSKO-BIAŁA", "KKS LECH Poznań", "Lechia Gdańsk", "ZAGŁĘBIE LUBIN", "OKS ODRA OPOLE",
    "STILON GORZÓW WLKP.", "AP Olimpia Grudziądz", "Gedania Gdańsk", "Arka Gdynia SA"].map((n) => [n]);
  const karty = (g, liga, p) => g.map(([n, k], i) => ({ id: p + i, name: k || n, league: liga, season: "2026/2027" }));
  const k1 = karty(GR1, "CLJ U17 gr. I", "a"), k2 = karty(GR2, "CLJ U17 gr. II", "b");
  const wszystkie = [...kluby.filter((c) => !/U17/.test(c.league)), ...k1, ...k2];
  for (const [opis, lista] of [["", wszystkie], [" (odwrócona kolejność bazy)", wszystkie.slice().reverse()]]) {
    const DB = { ...baza(), clubs: lista, klubyWgId: new Map(lista.map((c) => [c.id, c])) };
    const api = zbuduj(DB, {});
    for (const [g, p, liga] of [[GR1, "a", "CLJ U17 gr. I"], [GR2, "b", "CLJ U17 gr. II"]]) for (const okno of ["", liga]) {
      const zle = new Set();
      g.forEach(([a], i) => g.forEach(([b], j) => { if (i === j) return;
        const [x, y] = api.przetworzProtokolLnp(protokol(a, b, "5 kolejka, CLJ U-17"), "x", okno).strony;
        if (x.klub?.id !== p + i) zle.add(a + " → " + (x.klub?.name || "brak")); if (y.klub?.id !== p + j) zle.add(b + " → " + (y.klub?.name || "brak")); }));
      sprawdz(liga + (okno ? ", otwarta grupa" : ", bez grupy") + opis, !zle.size, [...zle].join(" | "));
    }
    const zle = [];
    [[GR1, "a"], [GR2, "b"]].forEach(([g, p]) => g.forEach((_, i) => {
      const przebieg = g.filter((__, j) => j !== i).flatMap(([rywal]) => [true, false].map((dom) => ({ rywal, dom })));
      const d = api.policzMeczeKlubu(p + i, [{ clubId: p + i, matches: 30, przebieg }]);
      if (d.wgrane !== 30 || d.pozaGrupa) zle.push(g[i][0] + " " + d.wgrane);
    }));
    sprawdz("pełny sezon każdego klubu U17 to 30 spotkań" + opis, !zle.length, zle.join(" | "));
  }
}

console.log(bledy ? `\n${bledy} BŁĘDÓW` : "\nWszystko przeszło.");
process.exit(bledy ? 1 : 0);
