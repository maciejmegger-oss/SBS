// Roczniki z kadr 90minut (src/roczniki.ts, parseKadraZDatami w api/_90minut.js).
// Najważniejsze: niepewne trafienie nigdy nie wchodzi na listę do zapisu.
// Uruchomienie:  node scripts/test-roczniki.mjs
import { buildSync } from "esbuild";
import { parseKadraZDatami, toSamKlub } from "../api/_90minut.js";

let bledy = 0;
const sprawdz = (opis, warunek, dodatek = "") => {
  console.log(`${warunek ? "  OK  " : " BŁĄD "} ${opis}${warunek ? "" : "   " + dodatek}`);
  if (!warunek) bledy++;
};
const { outputFiles } = buildSync({ entryPoints: ["src/roczniki.ts"], bundle: true, format: "esm", write: false });
const M = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].text).toString("base64"));

console.log("\n1. Odczyt kadry");
const wiersz = (id, n, d) => `<tr bgcolor="#F5F5F5"><td><a href="/kariera.php?id=${id}" class="main" title="${n}">${n}</a> (*)</td><td><img src="x.jpg"></td><td align="center">${d}</td><td>190/79</td><td>Stal</td></tr>`;
const k = parseKadraZDatami(`<table>${wiersz(1, "Jan Nowak", "28.01.90")}${wiersz(2, "Adam Lis", "08.03.08")}${wiersz(3, "Bez Daty", "")}${wiersz(4, "Zła Data", "00.00.05")}</table>`, 2026);
sprawdz("rok 90 to 1990, rok 08 to 2008", k[0].data === "1990-01-28" && k[1].data === "2008-03-08", JSON.stringify(k));
sprawdz("brak daty i data 00.00 zostają puste", k[2].data === "" && k[3].data === "");

const kadry = [
  { nazwa: "Lech Poznań", poziom: "Ekstraklasa", zawodnicy: [
    { id: "10", nazwa: "Mateusz Żołneczko", data: "2004-05-01" }, { id: "11", nazwa: "Jan Kowalski", data: "2003-01-01" },
    { id: "12", nazwa: "Piotr Bliźniak", data: "2005-01-01" }, { id: "13", nazwa: "Piotr Bliźniak", data: "2007-01-01" },
    { id: "14", nazwa: "Adam Dwukrotny", data: "2002-02-02" }, { id: "15", nazwa: "Gísli Þórðarson", data: "2004-09-09" },
    { id: "16", nazwa: "Tomasz Numer", data: "2001-01-01" }, { id: "17", nazwa: "Bez Daty", data: "" },
    { id: "18", nazwa: "Stary Pomylony", data: "1937-01-01" }] },
  { nazwa: "Lech II Poznań", poziom: "II liga", zawodnicy: [{ id: "20", nazwa: "Filip Rezerwowy", data: "2006-06-06" }] },
];
const kluby = [{ id: "L", nazwa: "KKS Lech Poznań", poziom: "Ekstraklasa" }, { id: "L2", nazwa: "Lech Poznań II", poziom: "II liga" }];
const mapa = M.polaczKluby(kluby, kadry, toSamKlub);
const karta = (id, imie, nazwisko, n = {}) => ({ id, imie, nazwisko, klubId: "L", klub: "Lech", poziom: "Ekstraklasa", rocznik: "", m90Id: "", ...n });
const licz = (...karty) => M.dopasujRoczniki(karty, kadry, mapa, 2026);
const stan = (...karty) => { const w = licz(...karty); return `${w.pewne.length}/${w.niepewne.length}/${w.bez.length}`; };

console.log("\n2. Kluby");
sprawdz("pierwsza drużyna i rezerwy nie mylą się", mapa.get("L").nazwa === "Lech Poznań" && mapa.get("L2").nazwa === "Lech II Poznań");

console.log("\n3. Pewne (pewne/niepewne/bez)");
sprawdz("to samo imię i nazwisko w klubie", stan(karta("a", "Jan", "Kowalski")) === "1/0/0");
sprawdz("nazwisko i imię zamienione, bez ogonków", stan(karta("a", "Zolneczko", "Mateusz")) === "1/0/0");
sprawdz("drugie imię w kartotece", stan(karta("a", "Jan Maria", "Kowalski")) === "1/0/0");
sprawdz("islandzkie litery", stan(karta("a", "Gisli", "Thordarson")) === "1/0/0");
sprawdz("zawodnik z rocznikiem nie jest ruszany", stan(karta("a", "Jan", "Kowalski", { rocznik: "1999" })) === "0/0/0");

console.log("\n4. Niepewne nie idą do zapisu");
sprawdz("dwóch o tym nazwisku w kadrze", stan(karta("a", "Piotr", "Bliźniak")) === "0/2/0");
sprawdz("druga kartoteka z innym rocznikiem", stan(karta("a", "Adam", "Dwukrotny"), karta("b", "Adam", "Dwukrotny", { rocznik: "2008" })) === "0/1/0");
sprawdz("druga kartoteka z tym samym rocznikiem nie przeszkadza", stan(karta("a", "Adam", "Dwukrotny"), karta("b", "Adam", "Dwukrotny", { rocznik: "2002" })) === "1/0/0");
sprawdz("dwie kartoteki bez rocznika", stan(karta("a", "Adam", "Dwukrotny"), karta("b", "Adam", "Dwukrotny")) === "0/2/0");
sprawdz("inny numer profilu 90minut", stan(karta("a", "Tomasz", "Numer", { m90Id: "999" })) === "0/1/0");
sprawdz("inny klub", stan(karta("a", "Filip", "Rezerwowy")) === "0/1/0");
sprawdz("jedna litera różnicy", stan(karta("a", "Mateusz", "Żołnieczko")) === "0/1/0");
sprawdz("sam inicjał", stan(karta("a", "J.", "Kowalski")) === "0/1/0");

console.log("\n5. Inny rocznik niż na 90minut");
const rozne = (...karty) => licz(...karty).rozne.map((t) => t.karta.id).join();
sprawdz("różnica trafia na osobną listę, nie do pewnych", rozne(karta("a", "Jan", "Kowalski", { rocznik: "2004" })) === "a" && stan(karta("a", "Jan", "Kowalski", { rocznik: "2004" })) === "0/0/0");
sprawdz("zgodny rocznik i brak daty milczą", rozne(karta("a", "Jan", "Kowalski", { rocznik: "2003" }), karta("b", "Bez", "Daty", { rocznik: "2003" })) === "");
sprawdz("imiennicy w kadrze milczą", rozne(karta("a", "Piotr", "Bliźniak", { rocznik: "2004" })) === "");
sprawdz("druga kartoteka z innym rocznikiem milczy", rozne(karta("a", "Adam", "Dwukrotny", { rocznik: "2003" }), karta("b", "Adam", "Dwukrotny", { rocznik: "2002" })) === "");
sprawdz("inny numer profilu i inny klub milczą", rozne(karta("a", "Tomasz", "Numer", { rocznik: "2002", m90Id: "999" }), karta("b", "Filip", "Rezerwowy", { rocznik: "2005" })) === "");

console.log("\n6. Bez trafienia");
sprawdz("inne imię, to samo nazwisko", stan(karta("a", "Krzysztof", "Kowalski")) === "0/0/1");
sprawdz("samo nazwisko", stan(karta("a", "", "Kowalski")) === "0/0/1");
sprawdz("wpis bez daty albo z datą niemożliwą", stan(karta("a", "Bez", "Daty"), karta("b", "Stary", "Pomylony")) === "0/0/2");

console.log(bledy ? `\nBŁĘDY: ${bledy}` : "\nWszystko w porządku.");
process.exit(bledy ? 1 : 0);
