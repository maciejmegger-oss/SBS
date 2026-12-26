// SKRZYNKA NA ZEBRANE PROTOKOŁY — ZBIERACZ ODDAJE JE TUTAJ, APLIKACJA STĄD BIERZE.
//
// PO CO TO JEST
// Zakładka zbiera protokoły na stronie „Łączy nas piłka" i musi je jakoś przekazać do SBS. Dotąd
// robiła to na dwa sposoby i oba bywają zablokowane: przez schowek (przeglądarka nie zawsze
// pozwala zapisać) i przez nowe okno (blokada wyskakujących okien). Gdy oba zawiodą, kilka minut
// zbierania idzie do kosza, a skaut widzi tylko komunikat, że „aplikacja się nie odezwała".
//
// Dlatego trzecia droga, najprostsza: zbieracz wysyła treść TUTAJ, a okno protokołów w aplikacji
// pobiera ją jednym kliknięciem. Nic nie trzeba kopiować ani wklejać.
//
// CO TU SIEDZI I JAK DŁUGO
// Jeden wiersz w sbs_kv na grupę rozgrywek — nowa zbiórka TEJ SAMEJ grupy nadpisuje poprzednią, a inne
// grupy czekają obok (26.12.2026: 16 grup IV ligi trzeba było zapisywać po jednej). To skrzynka
// przelotowa, nie archiwum: treść protokołów po rozliczeniu nie jest już do niczego potrzebna,
// bo dorobek siedzi przy zawodnikach.
//
// GRUPA to identyfikator z adresu ŁNP (parametr „group"). Podaje się ją w ?grupa=… albo wcale: wtedy
// bierzemy ją z adresu strony, z której przyszły protokoły.
//   POST ?grupa=<id>  {tresc, zrodlo}   wkłada paczkę
//   GET  ?lista=1                       spis paczek bez treści: [{grupa, kiedy, zrodlo, znakow}]
//   GET  ?grupa=<id>                    jedna paczka z treścią
//   GET  ?grupa=bez                     paczka włożona bez grupy (sprzed 26.12.2026)
//   GET                                 najnowsza paczka (tak pyta karta SBS sprzed tej zmiany)
//
// DOSTĘP
// Zapis idzie z cudzej strony (laczynaspilka.pl), więc trzeba na to pozwolić wprost w nagłówkach.
// Serwer pisze kluczem serwisowym — przeglądarka na ŁNP nie ma i nie może mieć dostępu do bazy.

import { BAZA, naglowkiBazy, MA_KLUCZ_SERWISOWY } from "./_baza.js";

const DOZWOLONE = ["https://www.laczynaspilka.pl", "https://laczynaspilka.pl", "https://www.scoutbasesystem.com"];
const PACZKA = "scouting:wklejka_lnp", OPIS = "scouting:wklejka_lnp_opis";
const ID_GRUPY = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const klucz = (poczatek, grupa) => poczatek + (grupa ? ":" + grupa : "");
// Serwer przyjmuje żądanie do 4,5 MB, a odpowiedź ma ten sam limit. Komplet jednej grupy to ok. 2 MB.
const LIMIT_BAJTOW = 4_200_000;

const grupaZAdresu = (adres) => {
  try { const g = new URL(String(adres || "")).searchParams.get("group") || ""; return ID_GRUPY.test(g) ? g.toLowerCase() : ""; }
  catch (e) { return ""; }
};
async function czytaj(zapytanie) {
  const odp = await fetch(`${BAZA}/rest/v1/sbs_kv?${zapytanie}`, { headers: naglowkiBazy() });
  if (!odp.ok) throw new Error("Baza odmówiła odczytu.");
  return odp.json();
}
async function paczka(grupa) {
  const w = await czytaj("select=value&key=eq." + encodeURIComponent(klucz(PACZKA, grupa)));
  return w.length ? JSON.parse(w[0].value) : null;
}
// Paczki sprzed tej zmiany nie mają opisu — tylko dla nich czytamy całą treść.
async function spis() {
  const [klucze, opisy] = await Promise.all([
    czytaj("select=key&key=like." + encodeURIComponent(PACZKA + "*")),
    czytaj("select=key,value&key=like." + encodeURIComponent(OPIS + ":*")),
  ]);
  const wgGrupy = new Map(opisy.map((o) => [o.key.slice(OPIS.length + 1), JSON.parse(o.value)]));
  const grupy = klucze.map((k) => k.key).filter((k) => k === PACZKA || ID_GRUPY.test(k.slice(PACZKA.length + 1)))
    .map((k) => k.slice(PACZKA.length + 1));
  const lista = await Promise.all(grupy.map(async (grupa) => {
    if (wgGrupy.has(grupa)) return { grupa, ...wgGrupy.get(grupa) };
    const d = await paczka(grupa).catch(() => null);
    return d && { grupa, kiedy: d.kiedy, zrodlo: d.zrodlo || "", znakow: String(d.tresc || "").length };
  }));
  // Paczka bez grupy traci sens, gdy ta sama grupa przyszła później już pod swoim identyfikatorem.
  const zastapiona = (x) => !x.grupa && lista.some((y) => y && y.grupa && y.grupa === grupaZAdresu(x.zrodlo) && y.kiedy > x.kiedy);
  return lista.filter((x) => x && !zastapiona(x)).sort((a, b) => String(b.kiedy).localeCompare(String(a.kiedy)));
}

export default async function handler(req, res) {
  const skad = String(req.headers.origin || "");
  if (DOZWOLONE.includes(skad)) {
    res.setHeader("Access-Control-Allow-Origin", skad);
    res.setHeader("Access-Control-Allow-Headers", "content-type");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  }
  if (req.method === "OPTIONS") return res.status(204).end();

  if (!MA_KLUCZ_SERWISOWY) {
    return res.status(503).json({ error: "Skrzynka wymaga klucza serwisowego (SUPABASE_SERVICE_KEY) w ustawieniach projektu." });
  }

  const podana = String((req.query && req.query.grupa) || "").toLowerCase();
  const bezGrupy = req.method === "GET" && podana === "bez";
  if (podana && !bezGrupy && !ID_GRUPY.test(podana)) {
    return res.status(400).json({ error: "Grupa to identyfikator z adresu ŁNP (parametr „group”), a nie nazwa." });
  }

  if (req.method === "POST") {
    const dane = req.body && typeof req.body === "object" ? req.body : {};
    const tresc = typeof dane.tresc === "string" ? dane.tresc : "";
    if (!tresc.trim()) return res.status(400).json({ error: "Pusta treść — nie ma czego zapisać." });
    if (Buffer.byteLength(tresc) > LIMIT_BAJTOW) return res.status(413).json({ error: "Za duża paczka — zbierz mniejszy zakres." });

    const zrodlo = String(dane.zrodlo || ""), kiedy = new Date().toISOString();
    const grupa = podana || grupaZAdresu(zrodlo);
    // Treść i opis idą jednym zapytaniem, więc spis nigdy nie mówi o paczce, której nie ma.
    const wiersze = [{ key: klucz(PACZKA, grupa), value: JSON.stringify({ tresc, grupa, zrodlo, kiedy }) }];
    if (grupa) wiersze.push({ key: klucz(OPIS, grupa), value: JSON.stringify({ kiedy, zrodlo, znakow: tresc.length }) });
    const odp = await fetch(`${BAZA}/rest/v1/sbs_kv`, {
      method: "POST",
      headers: { ...naglowkiBazy(), Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify(wiersze),
    });
    if (!odp.ok) return res.status(502).json({ error: "Baza odmówiła zapisu: " + (await odp.text()).slice(0, 200) });
    return res.status(200).json({ zapisane: tresc.length, grupa });
  }

  if (req.method === "GET") {
    res.setHeader("Cache-Control", "no-store");
    try {
      if (req.query && req.query.lista) return res.status(200).json({ paczki: await spis() });
      const najnowsza = podana ? null : (await spis())[0];
      const grupa = bezGrupy ? "" : podana || (najnowsza ? najnowsza.grupa : "");
      const d = podana || najnowsza ? await paczka(grupa) : null;
      if (!d) return res.status(404).json({ error: "Nic tu jeszcze nie ma — najpierw zbierz kolejkę zakładką na ŁNP." });
      return res.status(200).json({ tresc: d.tresc, kiedy: d.kiedy, zrodlo: d.zrodlo, grupa });
    } catch (e) {
      return res.status(502).json({ error: e instanceof SyntaxError ? "Zapisana treść jest uszkodzona." : String(e.message || e) });
    }
  }

  return res.status(405).json({ error: "Ta ścieżka przyjmuje GET i POST." });
}
