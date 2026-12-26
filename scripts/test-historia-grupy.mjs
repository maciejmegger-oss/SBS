// Pobieranie historii sezonów dla całej grupy 21-24 (openHistoriaGrupyModal w src/main.ts).
// Uruchamia prawdziwą funkcję na atrapie ekranu: zapis partiami, przerwanie, wznowienie, awarie.
// Uruchomienie:  node scripts/test-historia-grupy.mjs
import fs from "node:fs";
import { transformSync } from "esbuild";

let bledy = 0;
const sprawdz = (opis, warunek, dodatek = "") => {
  console.log(`${warunek ? "  OK  " : " BŁĄD "} ${opis}${warunek ? "" : "   " + dodatek}`);
  if (!warunek) bledy++;
};
const src = fs.readFileSync("src/main.ts", "utf8");
const a = src.indexOf("const HISTORIA_PARTIA"), b = src.indexOf("function viewPotencjal(){");
const kod = transformSync(src.slice(a, b), { loader: "ts" }).code;

function scena({ ile = 25, wynik = () => ({ ok: true }), zapis = () => true, bezId = [], pewne = [] }) {
  const gracze = Array.from({ length: ile }, (_, i) => ({ id: "p" + i, lastName: "N" + i, birthYear: "2003", m90Id: bezId.includes(i) ? "" : String(i + 1) }));
  const partie = [], pytani = [], el = {};
  let okno;
  const document = { body: { appendChild() {} }, createElement: () => (okno = { innerHTML: "", remove() {},
    querySelector(q) { const m = q.match(/data-historia="(\w+)"/)[1]; return this.innerHTML.includes(`data-historia="${m}"`) ? (el[m] ??= {}) : null; } }) };
  const zal = { document, potencjalWiek: "szczyt", GRUPY_WIEKU: { szczyt: { od: 25, do: 28 } }, esc: String, render() {}, powodNieudanegoZapisu: () => "", ligaZawodnika: () => "II liga", poziomSeniorski: (l) => l,
    ZAKRESY_ROCZNIKOW: { x: { strony: [["II liga", 0]] } }, kadry90minut: async () => ({ kluby: [] }), kartyZPoziomow: () => ({ kluby: [], karty: gracze.map((p) => ({ id: p.id, rocznik: "2003" })) }),
    polaczKluby: () => new Map(), toSamKlubNazwa: () => false, rocznikZawodnika: (p) => p.birthYear,
    dopasujRoczniki: () => ({ pewne: pewne.map(([i, id, data]) => ({ karta: { id: "p" + i }, wpis: { id, data } })) }),
    adres90minut: (p) => (p.m90Id ? "http://www.90minut.pl/kariera.php?id=" + p.m90Id : ""),
    listaPotencjalu: () => ({ lista: gracze.map((p) => ({ p, w: { grupaWieku: p.innaGrupa ? "doswiadczony" : "szczyt", prog: p.kariereUpdatedAt ? "spełniony" : "brak danych" } })) }),
    wczytajKariere: async (p, rok) => { pytani.push(p.id); const w = wynik(p, pytani.length, el); if (w.ok) p.kariereUpdatedAt = "x"; return { ...w, rok }; },
    savePlayersSome: async (l) => { const ok = zapis(partie.length); partie.push(ok ? l.map((p) => p.id) : "nieudany"); return ok; } };
  const otworz = new Function(...Object.keys(zal), kod + ";return openHistoriaGrupyModal;")(...Object.values(zal));
  otworz();
  const start = async () => { el.start.onclick(); for (let i = 0; i < 400; i++) await null; await new Promise((r) => setTimeout(r, 20)); };
  return { gracze, partie, pytani, start, otworz, tekst: () => okno.innerHTML.replace(/<[^>]*>/g, " ").replace(/\s+/g, " "), el };
}
const zapisani = (s) => s.partie.filter(Array.isArray).flat();

let s = scena({});
await s.start();
sprawdz("wszyscy pobrani i zapisani raz, partiami", zapisani(s).length === 25 && new Set(zapisani(s)).size === 25 && s.partie.length === 3, JSON.stringify(s.partie.map((x) => x.length)));
sprawdz("koniec bez przycisku Dokończ", /Gotowe i zapisane/.test(s.tekst()) && !/Dokończ/.test(s.tekst()), s.tekst());

s = scena({ wynik: (p, n, el) => { if (n === 6) el.zamknij.onclick(); return { ok: true }; } });
await s.start();
sprawdz("przerwanie zapisuje to, co już jest", zapisani(s).length === 6 && /Zostało: 19/.test(s.tekst()), s.tekst());
await s.start();
sprawdz("wznowienie bierze tylko resztę", zapisani(s).length === 25 && new Set(s.pytani).size === s.pytani.length);

s = scena({ ile: 5 });
s.gracze[0].innaGrupa = true; s.otworz();
sprawdz("tylko wybrana grupa", /bez historii sezonów: 4/.test(s.tekst()) && /25–28 lat/.test(s.tekst()), s.tekst());

s = scena({ zapis: (n) => n > 0 });
await s.start();
sprawdz("nieudany zapis zatrzymuje przebieg", s.pytani.length === 10 && /Nie udało się zapisać/.test(s.tekst()), String(s.pytani.length));
await s.start();
sprawdz("ponowienie zapisuje także zaległych", new Set(zapisani(s)).size === 25);

s = scena({ wynik: () => ({ ok: false, blad: "timeout" }) });
await s.start();
sprawdz("serwis nie odpowiada — koniec po sześciu", s.pytani.length === 6 && /przestało odpowiadać/.test(s.tekst()), String(s.pytani.length));

s = scena({ ile: 12, wynik: () => ({ ok: false, inny: true, blad: "inny rocznik" }) });
await s.start();
sprawdz("cudze profile pominięte, przebieg idzie dalej, nic nie zapisane", s.pytani.length === 12 && !s.partie.length && /Pominięci: 12/.test(s.tekst()));

s = scena({ ile: 4, wynik: () => ({ ok: false, puste: true }) });
await s.start(); s.otworz();
sprawdz("pusta historia zapamiętana i niepytana ponownie", zapisani(s).length === 4 && /bez historii sezonów: 0/.test(s.tekst()), s.tekst());

s = scena({ ile: 4, bezId: [0, 1, 2], pewne: [[0, "77", "2003-01-01"], [1, "78", "1995-01-01"]] });
await s.start();
sprawdz("profil z kadry tylko przy zgodnym roczniku", s.gracze[0].m90Id === "77" && !s.gracze[1].m90Id && zapisani(s).length === 2 && /Bez pewnego profilu na 90minut: 2/.test(s.tekst()), s.tekst());

const magazyn = fs.readFileSync("src/data/storage.ts", "utf8");
sprawdz("znaczniki historii są na liście pól zapisu", /"kariereUpdatedAt", "karieraPusta"/.test(magazyn));
sprawdz("klient nie widzi przycisku", /'historia-grupy'/.test(src.slice(src.indexOf("const AKCJE_BEZ_KLIENTA"))));

console.log(bledy ? `\nBłędów: ${bledy}\n` : "\nWszystko w porządku.\n");
process.exit(bledy ? 1 : 0);
