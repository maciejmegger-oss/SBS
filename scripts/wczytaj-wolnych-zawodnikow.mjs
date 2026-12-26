// Przenosi codzienną listę wolnych zawodników do aplikacji (zakładka „Wolni Zawodnicy").
//
// Uruchomienie:  node scripts/wczytaj-wolnych-zawodnikow.mjs <ścieżka do wolni-zawodnicy.json>
//
// Pozycje „Do weryfikacji" odpadają TUTAJ, a nie dopiero w widoku: pliki JS aplikacji da się pobrać
// bez logowania, więc niepotwierdzone wiadomości o konkretnych ludziach nie mogą w nich leżeć.
import fs from "node:fs";

const CEL = new URL("../src/data/wolni-zawodnicy.json", import.meta.url);
const POLA = ["zawodnik", "klub", "liga", "kategoria", "pozycja", "wiek", "kontrakt_do", "nowy_klub",
  "pewnosc", "data_informacji", "uwagi", "zrodlo", "data_urodzenia", "profil_90minut", "dodano"];

const plik = process.argv[2];
if (!plik) { console.error("Podaj ścieżkę do pliku wolni-zawodnicy.json"); process.exit(1); }

const dane = JSON.parse(fs.readFileSync(plik, "utf8"));
if (!/^\d{4}-\d{2}-\d{2}$/.test(dane.aktualizacja || "") || !Array.isArray(dane.zawodnicy)) {
  console.error("To nie jest lista wolnych zawodników (brak daty aktualizacji albo zawodników)."); process.exit(1);
}
const potwierdzeni = dane.zawodnicy.filter((z) => z.zawodnik && z.kategoria !== "Do weryfikacji" && z.pewnosc !== "Niepotwierdzone");
// Pusta lista to prawie na pewno urwany plik — nie nadpisujemy nią dobrych danych.
if (!potwierdzeni.length) { console.error("Lista jest pusta — nic nie zapisuję."); process.exit(1); }

const wynik = {
  aktualizacja: dane.aktualizacja,
  okres_od: dane.okres_od || "",
  zawodnicy: potwierdzeni.map((z) => Object.fromEntries(POLA.map((p) => [p, z[p] ?? ""]))),
};
fs.writeFileSync(CEL, JSON.stringify(wynik, null, 1) + "\n");
console.log(`Zapisano ${potwierdzeni.length} zawodników, stan na ${dane.aktualizacja}. Pominięto niepotwierdzonych: ${dane.zawodnicy.length - potwierdzeni.length}.`);
