// Skrzynka na wiele grup naraz: każda grupa ma własną paczkę, a stara karta SBS i stara paczka działają dalej.
//
// Zgłoszenie (26.12.2026): „trzeba każdą grupę pojedynczo, nie można wszystkich od razu".
//
// Uruchomienie:  node scripts/test-wiele-grup.mjs
import fs from "node:fs";
process.env.SUPABASE_URL = "http://baza"; process.env.SUPABASE_SERVICE_KEY = "x";
const kv = new Map(); let pelnych = 0;
globalThis.fetch = async (adres, opcje = {}) => {
  const u = new URL(adres);
  if (opcje.method === "POST") { JSON.parse(opcje.body).forEach((w) => kv.set(w.key, w.value)); return { ok: true, json: async () => [], text: async () => "" }; }
  const [jak, ...reszta] = u.searchParams.get("key").split("."), wzor = reszta.join("."), kol = u.searchParams.get("select").split(",");
  const w = [...kv].filter(([k]) => jak === "eq" ? k === wzor : k.startsWith(wzor.replace("*", ""))).map(([key, value]) => ({ key, value }));
  if (kol.includes("value") && jak === "eq") pelnych++;
  return { ok: true, json: async () => w.map((x) => Object.fromEntries(kol.map((k) => [k, x[k]]))) };
};
const { default: handler } = await import("../api/wklejka-lnp.js");
const wolaj = async (method, query = {}, body) => {
  const o = { kod: 200, dane: null };
  const res = { setHeader() {}, status(k) { o.kod = k; return res; }, json(d) { o.dane = d; return res; }, end() { return res; } };
  await handler({ method, query, body, headers: {} }, res); return o;
};
let bledy = 0;
const sprawdz = (opis, ok) => { console.log(`${ok ? "  OK  " : " BŁĄD "} ${opis}`); if (!ok) bledy++; };
const czekaj = () => new Promise((r) => setTimeout(r, 5));
const C = "cccccccc-0000-4000-8000-000000000003";
const A = "aaaaaaaa-0000-4000-8000-000000000001", B = "bbbbbbbb-0000-4000-8000-000000000002";
const strona = (g) => "https://www.laczynaspilka.pl/rozgrywki?season=s&group=" + g;

sprawdz("pusta skrzynka: pusty spis, a bez spisu 404", (await wolaj("GET", { lista: "1" })).dane.paczki.length === 0 && (await wolaj("GET")).kod === 404);
kv.set("scouting:wklejka_lnp", JSON.stringify({ tresc: "stara", grupa: "", zrodlo: strona(C), kiedy: "2026-12-26T10:00:00.000Z" }));
kv.set("scouting:wklejka_lnp_odebrane", "{}");
await wolaj("POST", { grupa: A }, { tresc: "grupa A", zrodlo: strona(A) }); await czekaj();
const b = await wolaj("POST", {}, { tresc: "grupa B", zrodlo: strona(B) });
sprawdz("bez podanej grupy bierze ją z adresu strony", b.dane.grupa === B);
pelnych = 0;
const spis = (await wolaj("GET", { lista: "1" })).dane.paczki;
sprawdz("grupy czekają obok siebie, razem ze starą paczką", spis.map((x) => x.grupa).join() === [B, A, ""].join() && spis.every((x) => x.kiedy && x.zrodlo && x.znakow));
sprawdz("spis nie czyta treści paczek, które mają opis", pelnych === 1);
sprawdz("każdą paczkę można pobrać osobno", (await wolaj("GET", { grupa: A })).dane.tresc === "grupa A" && (await wolaj("GET", { grupa: B })).dane.tresc === "grupa B");
sprawdz("stara karta SBS dostaje najnowszą paczkę", (await wolaj("GET")).dane.tresc === "grupa B");
await czekaj(); await wolaj("POST", { grupa: A }, { tresc: "grupa A nowsza", zrodlo: "" });
const po = (await wolaj("GET", { lista: "1" })).dane.paczki;
sprawdz("nowa zbiórka zastępuje tylko swoją grupę i ma nową godzinę", po.length === 3 && po[0].grupa === A && po[0].kiedy > spis[1].kiedy && (await wolaj("GET", { grupa: B })).dane.tresc === "grupa B");
// Zgłoszenie z 26.12.2026: łódzka bez grupy pokazała się w oknie jako druga świętokrzyska, bo pytanie bez
// parametru oddaje najnowszą paczkę.
sprawdz("paczkę bez grupy można pobrać wprost, a okno tak o nią pyta", (await wolaj("GET", { grupa: "bez" })).dane.tresc === "stara"
  && /'\?grupa=' \+ \(p\.grupa \|\| 'bez'\)/.test(fs.readFileSync("src/main.ts", "utf8")));
await wolaj("POST", { grupa: C }, { tresc: "C z grupą", zrodlo: strona(C) });
sprawdz("znika ze spisu, gdy ta sama grupa przyszła później ze swoim identyfikatorem", !(await wolaj("GET", { lista: "1" })).dane.paczki.some((x) => !x.grupa));
sprawdz("nazwa zamiast identyfikatora odrzucona", (await wolaj("POST", { grupa: "IV liga" }, { tresc: "x" })).kod === 400);
sprawdz("za duża paczka odrzucona, komplet grupy wchodzi", (await wolaj("POST", { grupa: B }, { tresc: "x".repeat(4_300_000) })).kod === 413 && (await wolaj("POST", { grupa: B }, { tresc: "x".repeat(2_300_000) })).kod === 200);
console.log(bledy ? `\n${bledy} BŁĘDÓW` : "\nWszystko przeszło.");
process.exit(bledy ? 1 : 0);
