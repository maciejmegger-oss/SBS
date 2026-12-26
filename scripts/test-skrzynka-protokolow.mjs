// Sprawdza skrzynkę na zebrane protokoły: zakładka oddaje je na serwer, aplikacja stamtąd bierze.
//
// Zgłoszenie wprost z pracy (06.10.2026): zbieranie kolejek IV ligi działa, ale przekazanie ich do
// aplikacji potrafi się nie udać — przeglądarka blokuje i schowek, i nowe okno. Kilka minut
// zbierania idzie wtedy do kosza, a skaut widzi tylko „aplikacja się nie odezwała".
//
// Uruchomienie:  node scripts/test-skrzynka-protokolow.mjs
import fs from "node:fs";

let bledy = 0;
const sprawdz = (opis, warunek, dodatek = "") => {
  console.log(`${warunek ? "  OK  " : " BŁĄD "} ${opis}${warunek ? "" : "   " + dodatek}`);
  if (!warunek) bledy++;
};

const serwer = fs.readFileSync("api/wklejka-lnp.js", "utf8");
const zakladka = fs.readFileSync("public/zakladka-lnp-v2.js", "utf8");
const app = fs.readFileSync("src/main.ts", "utf8").replace(/\r\n/g, "\n");

console.log("\n1. Skrzynka po stronie serwera");
sprawdz("przyjmuje POST i oddaje GET", /req\.method === "POST"/.test(serwer) && /req\.method === "GET"/.test(serwer));
sprawdz("pisze kluczem serwisowym — przeglądarka na ŁNP nie ma dostępu do bazy",
  /import \{ BAZA, naglowkiBazy, MA_KLUCZ_SERWISOWY \} from "\.\/_baza\.js"/.test(serwer));
sprawdz("bez klucza serwisowego mówi wprost, czego brakuje", /SUPABASE_SERVICE_KEY/.test(serwer));
sprawdz("wpuszcza tylko ŁNP i naszą stronę",
  /DOZWOLONE = \["https:\/\/www\.laczynaspilka\.pl", "https:\/\/laczynaspilka\.pl", "https:\/\/www\.scoutbasesystem\.com"\]/.test(serwer));
sprawdz("odpowiada na zapytanie wstępne przeglądarki", /if \(req\.method === "OPTIONS"\) return res\.status\(204\)/.test(serwer));
sprawdz("pusta treść odrzucana", /Pusta treść — nie ma czego zapisać/.test(serwer));
sprawdz("ogromna paczka odrzucana z wyjaśnieniem", /Buffer\.byteLength\(tresc\) > LIMIT_BAJTOW/.test(serwer) && /Za duża paczka/.test(serwer));
sprawdz("pusta skrzynka mówi, co zrobić", /najpierw zbierz kolejkę zakładką na ŁNP/.test(serwer));
sprawdz("nowa zbiórka nadpisuje poprzednią (to skrzynka, nie archiwum)",
  /Prefer: "resolution=merge-duplicates"/.test(serwer));

console.log("\n2. Zakładka wysyła też tam");
sprawdz("wysyłka na serwer obok schowka i okna", /api\/wklejka-lnp/.test(zakladka));
sprawdz("nie czeka na odpowiedź — to droga zapasowa", /\.catch\(function\(\)\{\}\)/.test(zakladka));
sprawdz("wersja zakładki podbita, żeby panel pokazał nową", /SBS_ZBIERACZ="v55 z 26\.12\.2026"/.test(zakladka));

console.log("\n3. Aplikacja odbiera jednym kliknięciem");
sprawdz("przycisk w oknie protokołów", /data-x="ze-skrzynki"/.test(app));
sprawdz("mówi, z kiedy jest zbiórka", /zebrano \$\{esc\(p\.kiedy/.test(app));
sprawdz("błąd serwera pokazany, nie połknięty", /throw new Error\(d\.error \|\| 'Nie udało się pobrać zebranych protokołów\.'\)/.test(app));
sprawdz("wklejanie ręczne zostaje jako druga droga", /data-x="rozpoznaj"/.test(app));

// WIELE GRUP NARAZ (26.12.2026): treść paczki idzie wprost do rozpoznania, z pominięciem pola tekstowego,
// a paczka znika z listy dopiero po udanym zapisie i tylko wtedy, gdy wszystkie drużyny są rozpoznane.
const pobierz = app.match(/async function pobierzPaczki\(\)[\s\S]*?\n  \}\n/)[0], zapisz = app.match(/async function zapiszPaczki\(\)[\s\S]*?\n  \}\n/)[0];
sprawdz("pobiera spis, a potem każdą grupę osobno", /lista=1/.test(pobierz) && /grupa=/.test(pobierz));
sprawdz("rozpoznaje treść paczki, nie pole tekstowe", /rozpoznaj\(p\.tresc\)/.test(app));
sprawdz("każda grupa zapisuje się zwykłą, chronioną drogą", /await zapisz\(\)/.test(zapisz));
sprawdz("nieudany zapis i nierozpoznana drużyna zostawiają paczkę w skrzynce",
  zapisz.indexOf("if(!s){") < zapisz.indexOf("storage.set(ODEBRANE") && zapisz.indexOf("p.nieznane.length") < zapisz.indexOf("storage.set(ODEBRANE"));

console.log(bledy ? `\n${bledy} BŁĘDÓW` : "\nWszystko przeszło.");
process.exit(bledy ? 1 : 0);
