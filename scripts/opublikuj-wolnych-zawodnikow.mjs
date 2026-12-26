// Codzienna publikacja listy „Wolni Zawodnicy" po przeglądzie o 20:11.
//
// Uruchomienie:  node scripts/opublikuj-wolnych-zawodnikow.mjs <pobrany wolni-zawodnicy.json> [--proba]
//
// Zmienia i wysyła na master WYŁĄCZNIE src/data/wolni-zawodnicy.json. Przerywa, gdy w katalogu leżą
// niezapisane zmiany, gałąź rozeszła się z masterem albo lista skurczyła się o ponad połowę
// (tak wygląda urwany plik, nie prawdziwy ruch transferowy). --proba sprawdza wszystko bez zapisu.
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const DANE = "src/data/wolni-zawodnicy.json";
const git = (...a) => execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
const stop = (t) => { console.error("PRZERWANE: " + t); process.exit(1); };

const plik = process.argv[2];
const proba = process.argv.includes("--proba");
if (!plik || !fs.existsSync(plik)) stop("podaj ścieżkę do pobranego pliku JSON");
if (git("status", "--porcelain")) stop("w katalogu są niezapisane zmiany");

git("fetch", "origin", "master");
try { git("merge", "--ff-only", "origin/master"); } catch { stop("gałąź rozeszła się z masterem"); }
if (git("rev-parse", "HEAD") !== git("rev-parse", "origin/master")) stop("gałąź ma zmiany, których nie ma na masterze");

const przed = JSON.parse(fs.readFileSync(DANE, "utf8"));
const cofnij = () => git("checkout", "--", DANE);
try {
  console.log(execFileSync(process.execPath, ["scripts/wczytaj-wolnych-zawodnikow.mjs", plik], { encoding: "utf8" }).trim());
} catch { cofnij(); stop("plik nie jest poprawną listą"); }
const po = JSON.parse(fs.readFileSync(DANE, "utf8"));

if (!git("status", "--porcelain", "--", DANE)) { console.log("BEZ ZMIAN: lista na stronie jest aktualna."); process.exit(0); }
if (po.aktualizacja < przed.aktualizacja) { cofnij(); stop(`plik jest starszy (${po.aktualizacja}) niż lista na stronie (${przed.aktualizacja})`); }
if (po.zawodnicy.length < przed.zawodnicy.length / 2) { cofnij(); stop(`lista skurczyła się z ${przed.zawodnicy.length} do ${po.zawodnicy.length}`); }
if (proba) { cofnij(); console.log(`PRÓBA: opublikowałbym ${po.zawodnicy.length} zawodników (było ${przed.zawodnicy.length}).`); process.exit(0); }

git("commit", "-m", `Wolni Zawodnicy: stan na ${po.aktualizacja} (${po.zawodnicy.length})`, "--", DANE);
try { git("push", "origin", "HEAD:refs/heads/master"); }
catch { git("reset", "--keep", "origin/master"); stop("wysyłka na GitHuba się nie udała"); }
console.log(`OPUBLIKOWANO: ${po.zawodnicy.length} zawodników (było ${przed.zawodnicy.length}), stan na ${po.aktualizacja}.`);
