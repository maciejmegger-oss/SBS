// KADRY KLUBÓW Z DATAMI URODZENIA — jedna grupa rozgrywek na wywołanie.
//
// Strona kadry na 90minut (kadra.php) wymienia cały zespół z datami urodzenia, więc jeden klub to
// jedno pobranie zamiast trzydziestu profili. Funkcja nie dotyka bazy: oddaje same dane publiczne,
// a dopasowanie i zapis robi przeglądarka zalogowanego użytkownika (src/roczniki.ts).

import { ZRODLA_LIG, parseKlubyZTabeli, parseLeagueName, parseKadraZDatami, pobierzZ90minut } from "./_90minut.js";

const RÓWNOLEGLE = 4;

export default async function handler(req, res) {
  const poziom = String((req.query && req.query.poziom) || "");
  const nr = Number((req.query && req.query.grupa) || 0);
  const adresy = Object.hasOwn(ZRODLA_LIG, poziom) ? ZRODLA_LIG[poziom] : [];
  if (!adresy[nr]) return res.status(400).json({ error: "Nie znam takich rozgrywek." });

  let strona;
  try { strona = await pobierzZ90minut(adresy[nr]); }
  catch (e) { return res.status(502).json({ error: "Nie udało się pobrać tabeli z 90minut: " + String((e && e.message) || e) }); }

  // Kadra wiosenna bywa pusta do końca okna transferowego, więc od stycznia czytamy obie.
  const polrocza = new Date().getMonth() < 6 ? ["jesien", "wiosna"] : ["jesien"];
  const lista = parseKlubyZTabeli(strona).filter((k) => k.sezon);
  const kluby = [], bledy = [];
  for (let i = 0; i < lista.length; i += RÓWNOLEGLE) {
    await Promise.all(lista.slice(i, i + RÓWNOLEGLE).map(async (k) => {
      const zawodnicy = new Map();
      try {
        for (const p of polrocza) {
          const html = await pobierzZ90minut(`http://www.90minut.pl/kadra.php?id_sezon=${k.sezon}&${p}=1&id_klub=${k.id}`);
          parseKadraZDatami(html).forEach((z) => { if (!zawodnicy.has(z.id) || z.data) zawodnicy.set(z.id, z); });
        }
        kluby.push({ nazwa: k.nazwa, poziom, zawodnicy: [...zawodnicy.values()] });
      } catch (e) {
        bledy.push({ klub: k.nazwa, blad: String((e && e.message) || e) });
      }
    }));
  }
  // Niepełnego wyniku nie zapamiętujemy — ponowienie ma sięgnąć po brakujące kluby.
  if (!bledy.length && kluby.length) res.setHeader("Cache-Control", "s-maxage=21600");
  return res.status(200).json({ poziom, rozgrywki: parseLeagueName(strona), grup: adresy.length, kluby, bledy });
}
