// Sprawdza, komu z listy „Wolni Zawodnicy" przypisujemy kartotekę — pomyłka otwierałaby cudzy profil.
//
// Uruchomienie:  node scripts/test-wolni-zawodnicy.mjs
import fs from "node:fs";
import { transformSync } from "esbuild";

const zrodlo = fs.readFileSync("src/main.ts", "utf8").replace(/\r\n/g, "\n");
let bledy = 0;
const sprawdz = (opis, warunek) => { console.log(`${warunek ? "  OK  " : " BŁĄD "} ${opis}`); if (!warunek) bledy++; };
const wytnij = (wzor) => { const m = zrodlo.match(wzor); if (!m) { console.error("Test i kod się rozjechały: " + wzor); process.exit(1); } return m[0]; };
const kod = transformSync([
  wytnij(/const id90minut = [^\n]*\n/), wytnij(/function kartotekaWolnego\(z\)\{[\s\S]*?\n\}/), wytnij(/function klubWolnego\(z\)\{[^\n]*\n/),
].join("\n"), { loader: "ts" }).code;
const znajdz = (z, osoby) => (new Function("imiennicyWolnego", "adres90minut", "klubyToSamo", "clubName",
  kod + "\nreturn kartotekaWolnego;")(() => osoby, (p) => p.lnpLink || "", (a, b) => a === b, (id) => id || "")(z) || {}).id;

const z = { zawodnik: "Jan Nowak", klub: "ŁKS Łódź", data_urodzenia: "2005-05-03", profil_90minut: "http://www.90minut.pl/kariera.php?id=46939" };
sprawdz("ta sama data urodzenia", znajdz(z, [{ id: "a", birthDate: "2005-05-03" }]) === "a");
sprawdz("inna data tego samego rocznika to inna osoba", !znajdz(z, [{ id: "a", birthDate: "2005-06-03", birthYear: "2005" }]));
sprawdz("sam rocznik", znajdz(z, [{ id: "a", birthYear: "2005" }]) === "a");
sprawdz("zastępczy 1 stycznia liczy się jak rocznik", znajdz(z, [{ id: "a", birthDate: "2005-01-01", birthYear: "2005" }]) === "a");
sprawdz("dwóch z tym samym rocznikiem — nie zgadujemy", !znajdz(z, [{ id: "a", birthYear: "2005" }, { id: "b", birthYear: "2005" }]));
sprawdz("ten sam profil na 90minut", znajdz(z, [{ id: "a", lnpLink: "http://www.90minut.pl/kariera.php?id=46939" }]) === "a");
sprawdz("podobny numer profilu to nie ten sam", !znajdz(z, [{ id: "a", lnpLink: "http://www.90minut.pl/kariera.php?id=469391" }]));
sprawdz("bez daty, ten sam klub", znajdz(z, [{ id: "a", clubId: "ŁKS Łódź" }]) === "a");
sprawdz("bez daty, inny klub", !znajdz(z, [{ id: "a", clubId: "Widzew Łódź" }]));
sprawdz("dopisek „(były klub)” nie przeszkadza", znajdz({ ...z, klub: "ŁKS Łódź (były klub)" }, [{ id: "a", clubId: "ŁKS Łódź" }]) === "a");
sprawdz("odpowiedź Transfermarktu nie trafia do okna innego zawodnika",
  (wytnij(/async function dociagnijZTransfermarktu\([\s\S]*?\n\}/).match(/if\(zamkniete\(\)\) return;/g) || []).length === 2);
console.log(bledy ? `\nBłędów: ${bledy}` : "\nWszystko w porządku.");
process.exit(bledy ? 1 : 0);
