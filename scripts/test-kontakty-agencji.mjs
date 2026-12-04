// Wklejanie kontaktów do agencji, które już są w bazie.
//
// ZGŁOSZENIE (04.12.2026): „zweryfikuj i uzupełnij wszystkie adresy e-mail i wprowadź do systemu".
// W bazie jest 444 agencje, a adres e-mail ma dziewięć. Pozostałych 435 nikt nie wpisze ręcznie,
// więc adresy mają wchodzić jednym wklejeniem — z arkusza, ze strony agencji albo z korespondencji.
//
// Źródła są różne, więc kolejność kolumn jest dowolna i rozpoznajemy po ZAWARTOŚCI komórki.
// Ten test pilnuje właśnie tego rozpoznawania oraz jednej zasady: import NIE zakłada agencji.
// Nazwa, której nie ma w bazie, trafia na listę nierozpoznanych — kontakt wpisany nie tej firmie
// jest gorszy niż brak kontaktu.
//
// Uruchomienie:  node scripts/test-kontakty-agencji.mjs
import fs from "node:fs";

const zrodlo = fs.readFileSync("src/main.ts", "utf8");
let bledy = 0;
const sprawdz = (opis, warunek, dodatek = "") => {
  console.log(`${warunek ? "  OK  " : " BŁĄD "} ${opis}${warunek ? "" : "   " + JSON.stringify(dodatek)}`);
  if (!warunek) bledy++;
};
const wytnij = (nazwa, wzor) => {
  const m = zrodlo.match(wzor);
  if (!m) { console.error(`Nie znalazłem ${nazwa} w src/main.ts — test i kod się rozjechały.`); process.exit(1); }
  return m[0];
};

const parse = new Function(
  `${[
    wytnij("ETYKIETY_TM", /const ETYKIETY_TM = \{[\s\S]*?\n\};/),
    wytnij("WSZYSTKIE_ETYKIETY", /const WSZYSTKIE_ETYKIETY = [\s\S]*?\.sort\([^\n]*\n/),
    wytnij("ucieczka", /const ucieczka = \(s\)=>[^\n]*\n/),
    wytnij("WZORZEC_ETYKIET", /const WZORZEC_ETYKIET = [^\n]*\n/),
    // Nagłówki stoją w dwóch grupach: zbitki słów kończą wartość z byle białego znaku,
    // jednowyrazowe tylko na początku linijki (bo siedzą w prawdziwych nazwach agencji).
    wytnij("grupy nagłówków", /const NAGLOWKI_ZBITKI = [\s\S]*?const WZORZEC_NAGLOWKOW_LINIA = [^\n]*\n/),
    wytnij("wartoscEtykiety", /function wartoscEtykiety\(blok, warianty\)\{[\s\S]*?\n\}/),
    wytnij("parseRamkiTransfermarkt", /function parseRamkiTransfermarkt\(tekst\)\{[\s\S]*?\n\}/),
    wytnij("parseKontaktyAgencji", /function parseKontaktyAgencji\(tekst\)\{[\s\S]*?\n\}/),
  ].join("\n")}\n return parseKontaktyAgencji;`)();

console.log("\n0. Ramka kontaktowa z Transfermarktu");
{
  // To jest DOKŁADNIE to, co Maciej wkleił 04.12.2026 i co czytnik odrzucił: blok z etykietami,
  // rozbity na linijki, w którym rozdzielnikiem jest nazwa następnej etykiety, a nie żaden znak.
  const ramka = `Address
Name: Sports360 GmbH Street: Schanzenstr. 25 ZIP, location: 51063 , Köln Country: Niemcy
Contact
Telefon: +49 1737686000 Faks: - E-mail: info@sports-360.de Online: www.sports-360.de`;
  const w = parse(ramka);
  sprawdz("ramka daje jedną agencję", w.length === 1, w.length);
  sprawdz("nazwa urwana przed „Street”", w[0] && w[0].nazwa === "Sports360 GmbH", w[0] && w[0].nazwa);
  sprawdz("e-mail", w[0] && w[0].email === "info@sports-360.de", w[0] && w[0].email);
  sprawdz("telefon ze spacją w środku", w[0] && w[0].telefon === "+49 1737686000", w[0] && w[0].telefon);
  sprawdz("strona", w[0] && w[0].www === "www.sports-360.de", w[0] && w[0].www);
  sprawdz("kraj", w[0] && w[0].kraj === "Niemcy", w[0] && w[0].kraj);
  // „51063 , Köln" — kod pocztowy odpada, miasto zostaje.
  sprawdz("miasto bez kodu pocztowego", w[0] && w[0].miasto === "Köln", w[0] && w[0].miasto);
  // „Faks: -" to brak faksu, a nie faks o numerze „-”.
  sprawdz("myślnik nie jest danymi", w[0] && w[0].telefon !== "-" && !/-$/.test(w[0].www));

  // Kilka ramek jedna pod drugą — tak się je zbiera, przechodząc po agencjach.
  const dwie = parse(ramka + "\n" + `Name: Unidos Street: - Country: Polska
Telefon: +48 608088339 E-mail: info@unidos.com.pl Online: www.unidos.com.pl`);
  sprawdz("dwie ramki naraz", dwie.length === 2, dwie.length);
  sprawdz("druga odczytana poprawnie", dwie[1] && dwie[1].email === "info@unidos.com.pl", dwie[1]);
}

console.log("\n0b. Cała ramka skopiowana ze strony, razem ze śmieciami");
{
  // Zgłoszenie (04.12.2026): „źle mi wgrało dane". Maciej skopiował CAŁY blok ze strony agencji —
  // z nagłówkiem, odnośnikami do mediów społecznościowych i sekcją „Key Facts" pod spodem.
  // Adres strony wsiąkał wtedy razem z „Key Facts Players: 70 … Total market value: 76,8 mln.€",
  // bo te nagłówki stoją BEZ dwukropka i nie kończyły wartości poprzedniego pola.
  const surowe = `SPORT INVEST International, a. s.
Z weryfikacją
(Z weryfikacją od 6 cze 2023)
licensed Premium
Social Media Links Social Media Links Social Media Links
-
Address
Name: SPORT INVEST International, a. s. Street: Hvězdova 1716/2b ZIP, location: 140 00, Praha 4 Country: Czechy
Contact
Telefon: - Faks: - E-mail: gunter.bittengel@sport-invest.cz Online: http://www.sport-invest.cz
Key Facts
Players: 70 Players 1st tier: 42 Rumors: 3 Total market value: 76,8 mln.€`;
  const w = parse(surowe);
  sprawdz("jedna agencja z całego bloku", w.length === 1, w.length);
  sprawdz("nazwa bez nagłówka i mediów", w[0] && w[0].nazwa === "SPORT INVEST International, a. s.", w[0] && w[0].nazwa);
  sprawdz("e-mail", w[0] && w[0].email === "gunter.bittengel@sport-invest.cz", w[0] && w[0].email);
  // To jest sedno poprawki: strona nie może połknąć sekcji „Key Facts".
  sprawdz("strona czysta, bez Key Facts", w[0] && w[0].www === "http://www.sport-invest.cz", w[0] && w[0].www);
  sprawdz("kraj", w[0] && w[0].kraj === "Czechy", w[0] && w[0].kraj);
  sprawdz("miasto bez kodu pocztowego", w[0] && w[0].miasto === "Praha 4", w[0] && w[0].miasto);
  sprawdz("myślnik przy telefonie to brak", w[0] && w[0].telefon === "", w[0] && w[0].telefon);
}

console.log("\n1. Kolejność kolumn jest dowolna");
{
  const a = parse("Pro Sport Manager; biuro@prosportmanager.com; +48 600 100 200; prosportmanager.com")[0];
  sprawdz("nazwa", a.nazwa === "Pro Sport Manager", a.nazwa);
  sprawdz("e-mail", a.email === "biuro@prosportmanager.com", a.email);
  sprawdz("telefon", a.telefon === "+48 600 100 200", a.telefon);
  sprawdz("strona", a.www === "prosportmanager.com", a.www);

  // Ta sama linijka z kolumnami w innej kolejności musi dać ten sam wynik.
  const b = parse("info@unidos.com.pl | UNIDOS | www.unidos.com.pl")[0];
  sprawdz("adres rozpoznany mimo pierwszej pozycji", b.email === "info@unidos.com.pl", b.email);
  sprawdz("nazwa mimo drugiej pozycji", b.nazwa === "UNIDOS", b.nazwa);
  sprawdz("strona po „www”", b.www === "www.unidos.com.pl", b.www);
}

console.log("\n2. Rozdzielniki, które naprawdę się trafiają");
{
  sprawdz("tabulator (wklejka z Excela)",
    parse("Fabryka Futbolu\toffice@fabrykafutbolu.pl")[0].email === "office@fabrykafutbolu.pl");
  sprawdz("średnik", parse("BMG-SPORT; info@bmgsport.pl")[0].email === "info@bmgsport.pl");
  sprawdz("kreska pionowa", parse("BMG-SPORT | info@bmgsport.pl")[0].email === "info@bmgsport.pl");
  sprawdz("dwie spacje", parse("BMG-SPORT  info@bmgsport.pl")[0].email === "info@bmgsport.pl");
  // Kontakt skopiowany z programu pocztowego: „Nazwa <adres>".
  const z = parse("FairSport Agency <info@fairsport.net>")[0];
  sprawdz("adres w nawiasach ostrokątnych", z.email === "info@fairsport.net", z.email);
  sprawdz("…a nazwa zostaje bez nawiasu", z.nazwa === "FairSport Agency", z.nazwa);
}

console.log("\n3. Czego NIE bierzemy za dane");
{
  sprawdz("nagłówek arkusza odpada",
    parse("Lp.\tAgencja\tE-mail\tTelefon\nUNIDOS\tinfo@unidos.com.pl").length === 1);
  // Numer porządkowy z arkusza nie może wygrać z nazwą tylko dlatego, że stoi pierwszy.
  const a = parse("12 | Pro Sport | biuro@prosport.pl")[0];
  sprawdz("numer porządkowy nie jest nazwą", a.nazwa === "Pro Sport", a.nazwa);
  sprawdz("sama nazwa, bez kontaktu, nic nie wnosi", parse("Jakaś Agencja").length === 0);
  sprawdz("puste linijki pomijane", parse("\n\n  \n").length === 0);
  // Krótki ciąg cyfr to nie telefon — przy „Agencja; 2024" nie wolno zapisać roku jako numeru.
  sprawdz("za krótka liczba to nie telefon", parse("Agencja; 2024").length === 0);
  sprawdz("tekst bez @ nie jest adresem", parse("Agencja; nie-adres")[0] === undefined);
}

console.log("\n3b. Nazwa agencji, która wygląda jak domena");
{
  // „F-MG.COM" to prawdziwa nazwa agencji z tej bazy. Gdyby goła domena zawsze wygrywała
  // z nazwą, ten wiersz zostałby bez nazwy i wypadłby z importu po cichu.
  const a = parse("F-MG.COM; biuro@f-mg.com")[0];
  sprawdz("sama nazwa-domena zostaje nazwą", a.nazwa === "F-MG.COM", a.nazwa);
  sprawdz("…i nie jest brana za stronę", a.www === "", a.www);
  // Gdy w linijce jest i nazwa, i domena, domena jest stroną.
  const b = parse("Pro Sport Manager; prosportmanager.com; biuro@prosportmanager.com")[0];
  sprawdz("obok nazwy domena jest stroną", b.www === "prosportmanager.com" && b.nazwa === "Pro Sport Manager",
    `${b.nazwa} / ${b.www}`);
}

console.log("\n4. Wielkość liter w adresie");
{
  // Adresy bywają wklejane WIELKIMI literami z pism i wizytówek; w bazie mają być jednolite.
  sprawdz("adres zapisywany małymi literami",
    parse("UNIDOS; INFO@UNIDOS.COM.PL")[0].email === "info@unidos.com.pl",
    parse("UNIDOS; INFO@UNIDOS.COM.PL")[0].email);
}

console.log("\n4b. Arkusz Excela zamieniony na linijki");
{
  const naLinijki = new Function(
    `${wytnij("arkuszKontaktowNaLinijki", /function arkuszKontaktowNaLinijki\(wiersze\)\{[\s\S]*?\n\}/)}\n return arkuszKontaktowNaLinijki;`)();

  // Nagłówki rozpoznajemy po NAZWIE, nie po pozycji: plik wraca po rękach, kolumny bywają
  // poprzestawiane albo dopisane.
  const tekst = naLinijki([
    ["Kraj", "Agencja", "Telefon", "E-mail", "Miasto"],
    ["Polska", "UNIDOS", "+48 608088339", "info@unidos.com.pl", "Zielona Góra"],
  ]);
  const w = parse(tekst);
  sprawdz("kolumny w dowolnej kolejności", w.length === 1 && w[0].nazwa === "UNIDOS", w[0]);
  sprawdz("e-mail z kolumny", w[0] && w[0].email === "info@unidos.com.pl", w[0] && w[0].email);
  sprawdz("telefon z kolumny", w[0] && w[0].telefon === "+48 608088339", w[0] && w[0].telefon);
  // Miasto ze spacją w środku nie może się rozpaść na „Zielona" i „Góra".
  sprawdz("miasto ze spacją zostaje całe", w[0] && w[0].miasto === "Zielona Góra", w[0] && w[0].miasto);
  sprawdz("kraj z kolumny", w[0] && w[0].kraj === "Polska", w[0] && w[0].kraj);

  // Wiersz bez kontaktu nie wnosi nic — i nie ma go po co przepuszczać dalej.
  const pusty = naLinijki([["Agencja", "E-mail"], ["Jakaś Agencja", ""]]);
  sprawdz("agencja bez kontaktu odpada", parse(pusty).length === 0, pusty);
  // Arkusz bez nagłówków wraca do starego czytania po zawartości.
  const bezNaglowkow = naLinijki([["KFM", "biuro@kfm.pl"]]);
  sprawdz("arkusz bez nagłówków też działa", parse(bezNaglowkow)[0].email === "biuro@kfm.pl", bezNaglowkow);
}

console.log("\n5. Zasady importu w aplikacji");
{
  const kod = wytnij("openKontaktyAgencjiModal", /function openKontaktyAgencjiModal\(\)\{[\s\S]*?\n\}\n\nfunction openAgenciesImportModal/);
  // NAJWAŻNIEJSZE: ten import nie zakłada agencji. Nazwa z literówką ma trafić na listę
  // nierozpoznanych, a nie założyć dubla obok istniejącej firmy.
  // ZMIANA ZASADY (04.12.2026): „zrób tak, żeby można było wgrać, jak zczytuję ich dane,
  // i dodanie jej do listy". Agencje spoza bazy można teraz założyć — ale nigdy samo z siebie:
  // każda musi zostać zaznaczona, a lista pokazuje je przed zapisem.
  sprawdz("nowe agencje zakładane tylko z zaznaczenia",
    /agencja-nowa-check:checked/.test(kod) && /DB\.agencies\.push/.test(kod));
  sprawdz("osobny przycisk, nie wspólny z uzupełnianiem", /data-action="kontakty-agencji-dodaj-nowe"/.test(kod));
  sprawdz("nieudany zapis nie zostawia agencji w pamięci", /DB\.agencies\.splice\(i, 1\)/.test(kod));
  sprawdz("dopasowuje przez wspólną funkcję", /const a = dopasujAgencjeDoNazwy\(w\.nazwa\);/.test(kod));
  // Transfermarkt podaje pełną nazwę firmy („Sports360 GmbH"), a w bazie bywa krótsza.
  sprawdz("najpierw dokładnie, potem bez końcówki prawnej",
    /function dopasujAgencjeDoNazwy\(nazwa\)\{[\s\S]*?importNorm\(a\.name\) === importNorm\(nazwa\)[\s\S]*?bezKoncowkiPrawnej/.test(zrodlo));
  // Dwie pasujące agencje to niejednoznaczność — wtedy NIE zgadujemy.
  sprawdz("przy dwóch pasujących nie zgaduje", /luzniej\.length === 1 \? luzniej\[0\] : null/.test(zrodlo));
  sprawdz("nierozpoznane są pokazywane", /nieznane\.push\(w\)/.test(kod));
  // Domyślnie uzupełniamy tylko puste pola — ręcznie wpisany kontakt jest pewniejszy niż wklejka.
  sprawdz("domyślnie tylko puste pola", /\(nadpisuj \|\| !a\.email\)/.test(kod));
  sprawdz("nadpisywanie wymaga świadomego zaznaczenia", /id="kontakty-nadpisuj"/.test(kod));
  sprawdz("podgląd przed zapisem", /Rozpoznaj<\/button>/.test(kod));
  sprawdz("zapis przez saveAgencies", /await saveAgencies\(\)/.test(kod));
  sprawdz("nieudany zapis jest zgłaszany", /powodNieudanegoZapisu\(\)/.test(kod));
  sprawdz("przycisk stoi w pasku Menedżerów", /data-action="kontakty-agencji"/.test(zrodlo));
  sprawdz("przycisk jest podpięty", /\[data-action="kontakty-agencji"\]'\)\.forEach/.test(zrodlo));
  // Praca w Excelu musi domykać się w obie strony: szablon wychodzi, wypełniony plik wraca.
  sprawdz("szablon wychodzi z nazwami agencji z bazy",
    /function pobierzSzablonKontaktowAgencji\(\)\{[\s\S]*?const agencje = agencjeWidoczne\(\);/.test(zrodlo));
  sprawdz("w szablonie jest kolumna na e-mail", /'Agencja','E-mail','Telefon','Strona WWW','Kraj','Miasto'/.test(zrodlo));
  sprawdz("plik wczytuje się z powrotem", /XLSX\.read\(buf, \{ type: 'array' \}\)[\s\S]{0,400}arkuszKontaktowNaLinijki/.test(zrodlo));
  // Wczytana treść ląduje w polu do sprawdzenia, a nie od razu w bazie.
  sprawdz("wczytany plik najpierw pokazuje podgląd", /wklejka = tekst;\s*\n\s*rozpoznane = parseKontaktyAgencji\(tekst\);/.test(zrodlo));
  sprawdz("wpisywanie danych niedostępne dla konta klienta",
    /'kontakty-agencji','kontakty-agencji-rozpoznaj','kontakty-agencji-zapisz',/.test(zrodlo));
}

console.log(bledy ? `\nBŁĘDÓW: ${bledy}\n` : "\nWszystko w porządku.\n");
process.exit(bledy ? 1 : 0);
