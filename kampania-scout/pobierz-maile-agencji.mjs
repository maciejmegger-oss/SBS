// Pobiera dane kontaktowe agencji z Transfermarktu (i z ich stron WWW) dla listy z aplikacji SBS.
// Uruchom NA SWOIM KOMPUTERZE (z tego kontenera Transfermarkt jest zablokowany):
//   cd SBS && npm install && node kampania-scout/pobierz-maile-agencji.mjs agencje_agencje_2026-12-04.xlsx
// Wynik: kampania-scout/agencje_z_mailami.xlsx + .csv. Postęp zapisuje w agencje_cache.json,
// więc po przerwaniu (Ctrl+C) wystarczy uruchomić ponownie. Ok. 441 agencji ≈ 25–35 minut.
import XLSX from "xlsx";
import fs from "node:fs";

const wejscie = process.argv[2];
if (!wejscie) { console.error("Podaj plik xlsx z listą agencji."); process.exit(1); }
const CACHE = "kampania-scout/agencje_cache.json";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const spij = (ms) => new Promise((r) => setTimeout(r, ms));
const losowo = (a, b) => a + Math.random() * (b - a);

const wb = XLSX.readFile(wejscie);
const agencje = XLSX.utils.sheet_to_json(wb.Sheets["Agencje"]);
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const ZLE = /(transfermarkt|sentry|example\.|wixpress|\.png|\.jpg|\.gif|\.webp|\.svg|@2x|schema\.org|domain\.com|email\.com$)/i;
const zdekoduj = (s) => s.replace(/&#64;|&commat;|\[at\]|\(at\)| at /gi, "@").replace(/&amp;/g, "&");
function maile(html) {
  const t = zdekoduj(html);
  const z = new Set();
  for (const m of t.matchAll(/mailto:([^"'?\s>]+)/gi)) z.add(m[1].toLowerCase());
  for (const m of t.match(EMAIL) || []) z.add(m.toLowerCase());
  return [...z].filter((e) => !ZLE.test(e));
}
async function pobierz(url) {
  const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "pl-PL,pl;q=0.9,en;q=0.8" }, signal: AbortSignal.timeout(20000) });
  if (r.status === 429 || r.status === 403) throw new Error("HTTP " + r.status + " (zbyt szybko / blokada – odczekaj kilka minut)");
  if (!r.ok) throw new Error("HTTP " + r.status);
  return await r.text();
}
function strona(html) {
  // pierwszy link zewnętrzny po etykiecie „Strona/Website/Homepage”
  const blok = html.match(/(Strona internetowa|Website|Homepage|Strona WWW)[\s\S]{0,400}?href="(https?:\/\/[^"]+)"/i);
  if (blok && !/transfermarkt/i.test(blok[2])) return blok[2];
  return "";
}
function kraj(html) {
  const m = html.match(/(Kraj|Country|Land)[^<]{0,20}<\/[^>]+>\s*<[^>]+>\s*(?:<img[^>]*title="([^"]+)")?/i);
  return m && m[2] ? m[2] : "";
}

let i = 0;
for (const a of agencje) {
  i++;
  const tm = a["Link Transfermarkt"];
  const klucz = tm || a["Agencja"];
  if (cache[klucz]) continue;
  const w = { agencja: a["Agencja"], tm, maile: [], www: a["Strona WWW"] || "", blad: "" };
  const juz = a["E-mail"] ? [String(a["E-mail"]).toLowerCase()] : [];
  try {
    if (tm) {
      const html = await pobierz(tm);
      w.maile.push(...maile(html));
      w.www = w.www || strona(html);
      w.krajTM = kraj(html);
      await spij(losowo(2500, 4500));
    }
    if (!w.maile.length && w.www) {
      const baza = /^https?:/i.test(w.www) ? w.www : "http://" + w.www;
      try {
        const h = await pobierz(baza);
        w.maile.push(...maile(h));
        if (!w.maile.length) {
          const k = h.match(/href="([^"]*(kontakt|contact|about)[^"]*)"/i);
          if (k) { const u = new URL(k[1], baza).href; w.maile.push(...maile(await pobierz(u))); }
        }
      } catch (e) { w.blad += " www:" + e.message; }
    }
  } catch (e) {
    w.blad += e.message;
    if (/403|429/.test(e.message)) { console.error("Blokada Transfermarktu – przerywam. Poczekaj ~15 min i uruchom ponownie."); fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1)); process.exit(2); }
  }
  w.maile = [...new Set([...juz, ...w.maile])];
  cache[klucz] = w;
  console.log(`${i}/${agencje.length} ${w.agencja}: ${w.maile.join(", ") || "—"}${w.blad ? " [" + w.blad.trim() + "]" : ""}`);
  if (i % 10 === 0) fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));
}
fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));

const wiersze = agencje.map((a) => {
  const w = cache[a["Link Transfermarkt"] || a["Agencja"]] || {};
  return { Agencja: a["Agencja"], Kraj: a["Kraj"] || w.krajTM || "", "Zawodników wg TM": a["Zawodników wg TM"], "Wartość portfela": a["Wartość portfela wg TM"],
    "E-mail (wszystkie)": (w.maile || []).join("; "), "E-mail główny": (w.maile || [])[0] || "", WWW: w.www || "", "Link TM": a["Link Transfermarkt"], Uwagi: w.blad || "" };
});
const ws = XLSX.utils.json_to_sheet(wiersze);
const nowy = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(nowy, ws, "Agencje z mailami");
XLSX.writeFile(nowy, "kampania-scout/agencje_z_mailami.xlsx");
fs.writeFileSync("kampania-scout/agencje_z_mailami.csv", "﻿" + XLSX.utils.sheet_to_csv(ws));
console.log("Gotowe. Agencji z mailem:", wiersze.filter((r) => r["E-mail główny"]).length, "z", wiersze.length);
