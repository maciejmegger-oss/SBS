// Mecz policzony dwa razy na tej samej karcie: co znika, co zostaje i czy nowy zapis tego nie powtórzy.
//
// Zgłoszenie (26.12.2026): cała IV liga dolnośląska miała „18/18 +1". Ten sam protokół siedział pod
// starym kluczem „lnp|drużyny|data" i nowym „lnp#id", a minuty zawodników były podwojone.
//
// Uruchomienie:  node scripts/test-podwojne-mecze.mjs   (z plikiem kopii bazy jako argumentem: próba na danych)
import fs from "node:fs";
import { transformSync } from "esbuild";
const zrodlo = fs.readFileSync("src/main.ts", "utf8").replace(/\r\n/g, "\n");
let bledy = 0;
const sprawdz = (opis, ok) => { console.log(`${ok ? "  OK  " : " BŁĄD "} ${opis}`); if (!ok) bledy++; };
const wytnij = (w) => { const m = zrodlo.match(w); if (!m) { console.error("Brak w src/main.ts: " + w); process.exit(1); } return m[0]; };
const funkcja = (n) => wytnij(new RegExp(`function ${n}\\([^\\n]*\\{\\n[\\s\\S]*?\\n\\}`));
const js = transformSync([
  wytnij(/const importNorm = [\s\S]*?\.replace\(\/\[\^a-z0-9\]\/g,''\);/),
  wytnij(/const SZUM_NAZWY_KLUBU = .*;/), wytnij(/const NUMER_ZESPOLU = .*;/),
  wytnij(/const SKROTY_NAZWY = \{[\s\S]*?\n\};/), wytnij(/const rozwinSkroty = .*;/),
  wytnij(/const kluczBezSsa = .*;/), wytnij(/const odciskKlubu = .*;/),
  ...["rozbijNazweKlubu", "meczJuzNaKarcie", "podwojneMecze", "zdejmijMeczZKarty"].map(funkcja),
].join("\n"), { loader: "ts" }).code;
const zbuduj = (DB) => new Function("DB", `const dzisiaj = ()=> '2026-12-26'; ${js}
  return { meczJuzNaKarcie, podwojneMecze, zdejmijMeczZKarty, odciskKlubu };`)(DB);
const suma = (p, k) => p.przebieg.reduce((n, x) => n + (Number(x[k]) || 0), 0);

if (process.argv[2]) {
  const DB = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), api = zbuduj(DB);
  const kluby = new Map(DB.clubs.map((c) => [c.id, c]));
  for (const liga of [...new Set(DB.clubs.map((c) => c.league))].sort()) {
    const m = api.podwojneMecze(liga), w = m.flatMap((x) => x.doUsuniecia);
    if (!w.length) continue;
    const gracze = [...new Set(w.map((x) => x.p))], ma = (p) => new Set(p.przebieg.filter((x) => x.minuty > 0).map((x) => api.odciskKlubu(x.rywal) + x.dom)).size;
    const przed = new Map(gracze.map((p) => [p, ma(p)])), g0 = gracze.reduce((n, p) => n + (+p.goals || 0), 0);
    // Czy powtórka niesie coś, czego nie ma na wpisie, który zostaje.
    const uboższe = w.filter(({ p, x }) => !p.przebieg.some((y) => y !== x && y.minuty === x.minuty && y.dom === x.dom && api.odciskKlubu(y.rywal) === api.odciskKlubu(x.rywal)
      && ["gole", "zolte", "czerwone"].every((k) => (+y[k] || 0) >= (+x[k] || 0)))).length;
    w.forEach(({ p, x }) => api.zdejmijMeczZKarty(p, x));
    const zgodne = gracze.filter((p) => +p.matches === p.przebieg.filter((x) => x.minuty > 0).length && +p.minutes === suma(p, "minuty")).length;
    console.log(`${liga}: meczów ${m.length}, wpisów ${w.length}, kart ${gracze.length}, sumy zgodne ${zgodne}, zgubione spotkania ${gracze.filter((p) => ma(p) !== przed.get(p)).length}, `
      + `uboższych wpisów ${uboższe}, gole ${g0}→${gracze.reduce((n, p) => n + (+p.goals || 0), 0)}, zostało ${api.podwojneMecze(liga).length}`);
  }
  process.exit(0);
}

const SEZON = "2026/2027", L = "IV liga (dolnośląska)";
const M = (mecz, rywal, dom, minuty = 90, gole = 0) => ({ mecz, rywal, dom, minuty, gole, zolte: 0, czerwone: 0 });
const klub = { id: "k", name: "Piast Żmigród", league: L, season: SEZON };
const karta = (id, przebieg, reszta = {}) => ({ id, clubId: "k", firstName: "Jan", lastName: id, przebiegSezon: SEZON, statsSource: "protokół ŁNP", przebieg,
  rozliczoneMecze: przebieg.map((x) => x.mecz), matches: przebieg.length, minutes: przebieg.reduce((n, x) => n + x.minuty, 0), goals: przebieg.reduce((n, x) => n + x.gole, 0), ...reszta });
const stary = "lnp|a|b|1sierpnia";
const a = karta("a", [M(stary, "MKS POLONIA ŚWIDNICA", false, 90, 1), M("lnp#1", "Polonia Świdnica", false, 90, 1), M("lnp#2", "Lechia Dzierżoniów", true)]);
a.rozliczoneMecze.push(`${SEZON}||polonia-swidnica|W`);
const b = karta("b", [M("lnp#1", "Polonia Świdnica", false), M("lnp#9", "Polonia Świdnica", false)]);   // dwa różne identyfikatory
const c = karta("c", [M(stary, "Polonia Świdnica", false, 90), M("lnp#1", "Polonia Świdnica", false, 60)]); // różne minuty
const d = karta("d", [M(stary, "Polonia Świdnica", false), M("lnp#1", "Polonia Świdnica", true)]);       // rewanż
const e = karta("e", [M(stary, "Polonia Świdnica", false), M("lnp#1", "Polonia Świdnica", false)], { przebiegSezon: "2025/2026" });
const f = karta("f", [M(stary, "MKS Polonia Świdnica", false)]);
const api = zbuduj({ clubs: [klub], players: [a, b, c, d, e, f] });

const m = api.podwojneMecze(L);
sprawdz("pokazuje tylko prawdziwą powtórkę", m.length === 1 && m[0].doUsuniecia.length === 1 && m[0].doUsuniecia[0].p === a && m[0].doUsuniecia[0].x.mecz === stary);
m.flatMap((x) => x.doUsuniecia).forEach(({ p, x }) => api.zdejmijMeczZKarty(p, x));
sprawdz("mecz zostaje raz, sumy schodzą dokładnie o powtórkę", a.przebieg.length === 2 && a.matches === 2 && a.minutes === 180 && a.goals === 1);
sprawdz("ten mecz nadal uchodzi za rozliczony", api.meczJuzNaKarcie(a, "lnp#1", SEZON, "Polonia Świdnica", false) && api.meczJuzNaKarcie(a, "lnp#inny", SEZON, "Polonia Świdnica", false));
sprawdz("drugi raz nie ma czego usuwać", !api.podwojneMecze(L).length);
sprawdz("nowy zapis nie dokłada meczu do starego wpisu", api.meczJuzNaKarcie(f, "lnp#1", SEZON, "Polonia Świdnica", false));
sprawdz("rewanż i nowy sezon wchodzą normalnie", !api.meczJuzNaKarcie(f, "lnp#5", SEZON, "Polonia Świdnica", true) && !api.meczJuzNaKarcie(f, "lnp#5", "2027/2028", "Polonia Świdnica", false));
sprawdz("podgląd i zapis używają tej samej reguły", (zrodlo.match(/meczJuzNaKarcie\(/g) || []).length === 3);
console.log(bledy ? `\n${bledy} BŁĘDÓW` : "\nWszystko przeszło.");
process.exit(bledy ? 1 : 0);
