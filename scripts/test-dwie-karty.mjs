// Dwie otwarte karty SBS: zapis w starej nie może podwoić zawodników ani cofnąć zapisu z nowej.
//
// Pytanie z pracy (26.12.2026): w starej karcie otwarty podgląd protokołów, a w nowej właśnie zapisano.
//
// Uruchomienie:  node scripts/test-dwie-karty.mjs
import fs from "node:fs";
import { build, transformSync } from "esbuild";
let bledy = 0;
const sprawdz = (opis, ok) => { console.log(`${ok ? "  OK  " : " BŁĄD "} ${opis}`); if (!ok) bledy++; };

// Udawana baza: jedna tabela wspólna dla obu kart. `zgub` to wiersz pominięty na liście identyfikatorów.
const baza = new Map(); let zgub = "", pelnych = 0;
const zapytanie = () => {
  const s = { od: "", ids: null, kol: "*", zakres: null };
  const q = {
    select: (k) => ((s.kol = k), q), gt: (_, v) => ((s.od = v), q), in: (_, v) => ((s.ids = v), q), order: () => q,
    range: (a, b) => ((s.zakres = [a, b]), q),
    upsert: async (w) => { [w].flat().forEach((r) => baza.set(r.id, structuredClone({ ...baza.get(r.id), ...r }))); return { error: null }; },
    then: (ok) => {
      let w = [...baza.values()].filter((r) => (!s.od || r.updated_at > s.od) && (!s.ids || s.ids.includes(r.id)));
      if (s.kol === "id" && !s.ids) w = w.filter((r) => r.id !== zgub);
      if (s.zakres) w = w.slice(s.zakres[0], s.zakres[1] + 1);
      if (s.kol === "*") pelnych += w.length;
      ok({ data: structuredClone(w), error: null });
    },
  };
  return q;
};
globalThis.__sb = { from: zapytanie };
const modul = (await build({ entryPoints: ["src/data/storage.ts"], bundle: true, format: "esm", write: false, logLevel: "error",
  define: { "import.meta.env.VITE_SUPABASE_URL": '""', "import.meta.env.VITE_SUPABASE_ANON_KEY": '""' },
  plugins: [{ name: "sb", setup(b) {
    b.onResolve({ filter: /^@supabase/ }, () => ({ path: "sb", namespace: "sb" }));
    b.onLoad({ filter: /.*/, namespace: "sb" }, () => ({ contents: "export const createClient = () => globalThis.__sb;" }));
  } }] })).outputFiles[0].text;
const main = fs.readFileSync("src/main.ts", "utf8").replace(/\r\n/g, "\n");
const kod = transformSync(main.match(/async function dociagnijZawodnikow\(\)\{\n[\s\S]*?\n\}/)[0], { loader: "ts" }).code;
let nr = 0;
const karta = async () => {
  const { storage } = await import("data:text/javascript;charset=utf-8," + encodeURIComponent(modul + `\n// ${++nr}`));
  const DB = { players: JSON.parse((await storage.get("scouting:players")).value) };
  const dociagnij = new Function("storage", "DB", `let indeksSzukania; const odswiezIndeksy = ()=>{}; ${kod}; return dociagnijZawodnikow;`)(storage, DB);
  return { DB, dociagnij, zapisz: () => storage.set("scouting:players", JSON.stringify(DB.players)) };
};
const dawno = "2026-12-01T10:00:00.000Z";
for (const id of ["a", "b", "c", "d"]) baza.set(id, { id, first_name: id, custom_fields: { __ext: { rozliczoneMecze: ["m1"] } }, updated_at: dawno });

const stara = await karta(), nowa = await karta();
const wskaznik = stara.DB.players.find((p) => p.id === "a");
nowa.DB.players.find((p) => p.id === "a").rozliczoneMecze = ["m1", "m2"];
nowa.DB.players.push({ id: "e", firstName: "e", rozliczoneMecze: ["m2"] });
await nowa.zapisz();
baza.delete("c"); zgub = "d"; pelnych = 0;

await stara.dociagnij();
sprawdz("stara karta zna zawodnika założonego w nowej", stara.DB.players.some((p) => p.id === "e"));
sprawdz("dorobek z nowej karty wszedł w ten sam obiekt", wskaznik.rozliczoneMecze.join() === "m1,m2" && stara.DB.players.includes(wskaznik));
sprawdz("usunięty w bazie znika, a zgubiony na liście zostaje", !stara.DB.players.some((p) => p.id === "c") && stara.DB.players.some((p) => p.id === "d"));
sprawdz("pobrane tylko zmienione wiersze", pelnych === 2);
wskaznik.rozliczoneMecze = [...wskaznik.rozliczoneMecze, "m3"];
await stara.zapisz();
sprawdz("zapis w starej karcie niczego nie cofa", baza.get("a").custom_fields.__ext.rozliczoneMecze.join() === "m1,m2,m3" && baza.size === 4);
pelnych = 0; await stara.dociagnij();
sprawdz("własnych zapisów nie pobiera drugi raz", pelnych === 0);
await nowa.dociagnij();
sprawdz("działa też w drugą stronę", nowa.DB.players.find((p) => p.id === "a").rozliczoneMecze.length === 3);

const zapis = main.match(/zapisProtokolowTrwa = true;[\s\S]*?zapisProtokolowTrwa = false;/)[0];
sprawdz("zapis protokołów: najpierw kolejka kart, potem dociągnięcie, potem liczenie",
  /naZmianeZKartami\([\s\S]*await dociagnijZawodnikow\(\)[\s\S]*await zapiszWewnetrznie\(\)/.test(zapis));
console.log(bledy ? `\n${bledy} BŁĘDÓW` : "\nWszystko przeszło.");
process.exit(bledy ? 1 : 0);
