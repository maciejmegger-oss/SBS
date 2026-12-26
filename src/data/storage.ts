// Warstwa dostępu do Supabase — bezpośredni klient npm, bez ukrytego iframe/postMessage.
// W oryginalnym pliku (legacy/scouting_app_original.html) ta sama logika (mapowanie
// kolekcja->tabela, camelCase<->snake_case, batchowy upsert, usuwanie różnicy) była
// wykonywana wewnątrz ukrytej ramki, bo samo wczytanie supabase-js na stronie psuło
// natywny window.storage Claude.ai. Tutaj tego ograniczenia nie ma.
//
// Interfejs get/set/delete jest CELOWO taki sam jak dawne window.storage, żeby reszta
// kodu (przeniesiona do src/main.ts) mogła zostać bez zmian: value to zawsze string JSON,
// serializację/deserializację robi wywołujący (loadAll/save* w main.ts), tak jak wcześniej.

import { createClient } from "@supabase/supabase-js";
import type { ClubCrestMap } from "../types";

// Eksportowany, żeby warstwa logowania (src/data/auth.ts) używała TEGO SAMEGO klienta.
// To istotne: po zalogowaniu klient sam dokłada token sesji do każdego zapytania o dane,
// więc reguły dostępu w bazie widzą zalogowanego użytkownika, a nie anonima.
export const sb = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
);

const COLLECTION_TABLES: Record<string, string> = {
  "scouting:players": "sbs_players",
  "scouting:clubs": "sbs_clubs",
  "scouting:observations": "sbs_observations",
  "scouting:reports": "sbs_reports",
  "scouting:talents": "sbs_talents",
  "scouting:contacts": "sbs_contacts",
  // UWAGA: "scouting:matches" celowo NIE ma tu wpisu. Tabela sbs_matches figuruje w
  // supabase/schema.sql, ale w bazie nie istnieje — migracji nigdy nie uruchomiono, więc każdy
  // zapis terminarza kończył się błędem "Could not find the table 'public.sbs_matches'" i mecze
  // przepadały. Bez wpisu terminarz idzie ścieżką sbs_kv (jeden rekord JSON), tak samo jak
  // ustawienia czy mapa pozycji — działa od razu, bez migracji.
  // Gdy tabela zostanie kiedyś założona (wykonanie schema.sql), wystarczy przywrócić tu linię
  // "scouting:matches": "sbs_matches" — reszta kodu jest na to gotowa.
};

const BATCH_SIZE = 200; // wsad zapisu na jedno zapytanie — unika przekroczenia limitu czasu

const camelToSnake = (k: string) => k.replace(/[A-Z]/g, (m) => "_" + m.toLowerCase());
const snakeToCamel = (k: string) => k.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

// PUSTE ODWOŁANIE TO NULL, NIE PUSTY TEKST.
//
// Kolumny wskazujące na inną tabelę (player_id, club_id, …) mają w bazie klucz obcy. Aplikacja
// zapisywała „brak wskazania" jako pusty ciąg — a pusty ciąg to konkretna wartość, więc Postgres
// szukał rekordu o identyfikatorze "" i odrzucał zapis błędem 23503. Skutki były dotkliwe i
// niewidoczne: obserwacja ZESPOŁU (bez wskazanego zawodnika) nie dawała się zapisać nigdy, a że
// cała kolekcja idzie jednym wsadem, JEDEN taki wiersz przewracał zapis wszystkich pozostałych.
// Ten sam problem dotyczył zawodnika bez klubu.
//
// Zamiana robiona jest tutaj, w jednym miejscu na całą warstwę zapisu, żeby nie dało się jej
// obejść przypadkiem z poziomu widoku. Klucz główny `id` zostaje nietknięty.
const rowFromObj = (obj: Record<string, unknown>): Record<string, unknown> => {
  const row: Record<string, unknown> = {};
  for (const k in obj) {
    const kolumna = camelToSnake(k);
    const wartosc = obj[k];
    row[kolumna] = kolumna.endsWith("_id") && wartosc === "" ? null : wartosc;
  }
  return row;
};

const objFromRow = (row: Record<string, unknown>): Record<string, unknown> => {
  const obj: Record<string, unknown> = {};
  for (const k in row) if (k !== "updated_at") obj[snakeToCamel(k)] = row[k];
  return obj;
};

// Pola, dla których kolumny w Supabase mogą jeszcze nie istnieć (migracja niewykonana). Zamiast
// tracić te dane przy zapisie, chowamy je w ISTNIEJĄCEJ kolumnie jsonb danej tabeli pod kluczem
// `__ext`. Dzięki temu np. profil zawodnika (opis końcowy, asysty, narodowość, historia
// transferowa, monitoring, kartki) i dystans obserwacji zapisują się OD RAZU, bez żadnej migracji
// ani działań użytkownika. Przy odczycie wyciągamy je z powrotem na wierzch obiektu.
// hostField = nazwa (camelCase) jsonb-owego pola w tej tabeli, do którego chowamy `__ext`.
// Eksportowane, bo panel mobilny (src/mobile/db.ts) zapisuje te same wiersze WŁASNĄ ścieżką
// (pojedynczy upsert zamiast całej kolekcji) i musi chować pola dokładnie tam samo. Własna
// kopia tej listy po jednej stronie rozjechałaby się przy pierwszym nowym polu — a wtedy pole
// spoza listy poleciałoby jako nieistniejąca kolumna i zapis z telefonu przestałby przechodzić.
export const EXT_CONFIG: Record<string, { hostField: string; fields: string[] }> = {
  sbs_players: {
    hostField: "customFields",
    fields: [
      "assists", "instagramLink", "facebookLink", "kadraWojewodzka", "reprezentacja",
      "powolania", "opisKoncowy", "monitored", "transferHistory", "nationality",
      "yellowCards", "redCards", "watchlistRemoved", "hasContract", "contractUntil",
      "statsUpdatedAt", "statsSource", "statsSeason",
      // Skąd i kiedy wzięliśmy informację o menedżerze. Bez tego nie da się odróżnić „sprawdzone,
      // Transfermarkt nikogo nie podaje" od „nikt tego jeszcze nie sprawdzał" — a to dla agencji
      // dwie zupełnie różne informacje.
      "agentSource", "agentCheckedAt",
      // Powiązanie z agencją i konkretnym menedżerem (zakładka Menedżerowie). Trzymamy same
      // identyfikatory — nazwa agencji zmienia się przy fuzjach i zmianach szyldu, a wtedy
      // wystarczy poprawić ją w JEDNYM miejscu, zamiast w każdym zawodniku z osobna.
      "agencyId", "agentId",
      // Mecze już rozliczone z protokołu PZPN. Statystyki SUMUJĄ się przy każdym wczytaniu,
      // więc bez tej listy ponowne wgranie tego samego protokołu policzyłoby wszystko drugi raz.
      "rozliczoneMecze",
      // Statystyki W ROZBICIU NA SEZONY: { "2025/26": {mecze, minuty, gole, ...}, "2026/27": {...} }.
      // Pola matches/minutes/goals na rekordzie pozostają dorobkiem BIEŻĄCEGO sezonu — na nich
      // opiera się cała dotychczasowa aplikacja. Tutaj trzymamy archiwum, żeby odświeżenie
      // z API nie kasowało tego, co zawodnik uzbierał wcześniej.
      "seasonStats",
      // Znacznik młodzieżowca wprost z protokołu PZPN — na ŁNP zawodnik ma przy nazwisku „(M)".
      // Trzymamy go osobno od rocznika, bo w IV lidze rocznika NIE MA skąd wziąć, a to właśnie
      // tam młodzież gra najwięcej. Protokół związkowy jest tu źródłem pewniejszym niż data
      // urodzenia przepisana z czyjegoś profilu.
      "mlodziezowiec",
      // Przebieg sezonu: minuty w KAŻDYM meczu klubu, z protokołów 90minut. Zasila wykres
      // dostępności w profilu i w raporcie PDF. Musi być na tej liście, bo inaczej pierwszy
      // zapis zawodnika z przeglądarki wysłałby `przebieg` jako nieistniejącą kolumnę.
      "przebieg", "przebiegSezon", "m90Id",
      // Kiedy pobrano historię sezonów z 90minut i kiedy okazało się, że serwis jej nie ma. Bez tego
      // „mało meczów w karierze" jest nie do odróżnienia od „nikt jeszcze nie sprawdzał".
      "kariereUpdatedAt", "karieraPusta",
      // Z ilu meczów policzony był dorobek przy ostatnim odświeżeniu — bez tego nie da się
      // odróżnić "źródło jest spóźnione" od "widzimy tylko część kolejek".
      "statsMeczow",
      // Mecze, w których skaut zaznaczył zawodnika jako wyróżniającego się — data, spotkanie,
      // kto zaznaczył. Bez tej listy zaznaczenie żyłoby tylko w oknie składu i nie dałoby się
      // odróżnić jednego dobrego meczu od regularnej formy.
      "wyroznienia",
      // Numer pozycji wg Narodowego Modelu Gry (1-11). Pole „position" mówi tylko „Obrońca
      // środkowy", więc na mapie zawodnik pasował do lewego i prawego stopera naraz. Numer
      // rozstrzyga, w którym polu ma stać.
      "pozycjaNmg",
      // Druga opinia wygenerowana przez AI: treść, data i model. Trzymamy ją przy zawodniku, bo
      // wchodzi do PDF-a analizy i na posiedzeniu komitetu musi być ta sama, którą już czytano —
      // generowana od nowa brzmiałaby inaczej przy tych samych danych.
      "opiniaAI",
      // „Sam klub, bez ligi": zawodnik należy do klubu (herb, kartoteka), ale nie gra w lidze
      // seniorów tego klubu — np. rocznik 2011 w Zawiszy z II ligi. Wyłącza go z map i rankingów ligi.
      "klubBezLigi",
      // Inne drużyny tego samego sezonu: rezerwy, wypożyczenie. Młodzieżowiec bywa zgłoszony do
      // pierwszego zespołu i do rezerw naraz — bez tego pola jego minuty z drugiej drużyny nie
      // miały gdzie wejść i powstawała druga kartoteka, co rozdzielało raporty od statystyk.
      // Pro Junior System: punkty, minuty i mecze, za które PZPN płaci klubowi za granie
      // młodzieżowcem, razem z datą odczytu i rozgrywkami. To jedyne źródło, w którym związek
      // sam liczy, ile naprawdę gra każdy młody zawodnik w III lidze i niżej — stąd bierze się
      // znaczek PJS przy nazwisku i cotygodniowy przegląd (api/pjs-tydzien.js).
      "pjs",
      "druzyny",
    ],
  },
  sbs_observations: {
    // sbs_observations nie ma osobnej kolumny custom_fields — używamy istniejącej `ratings` (jsonb).
    hostField: "ratings",
    // skladMeczu: obsada obu drużyn na potrzeby obserwacji online i wideo, razem ze znacznikiem
    // zawodników wyróżniających się. Trzymamy to przy obserwacji, a nie przy meczu, bo to notatka
    // konkretnego skauta z konkretnego oglądania — dwóch obserwatorów może wyróżnić kogo innego.
    // googleEventId MUSI tu być. packExt odtwarza __ext wyłącznie z pól wymienionych na tej
    // liście, więc identyfikator wydarzenia zapisany przez serwer zniknąłby przy pierwszym
    // zapisie obserwacji z przeglądarki — a wtedy synchronizacja zakładałaby w kalendarzu
    // drugie wydarzenie dla tej samej obserwacji.
    // poziomMeczu / warunki / notatkaMeczu: ocena SAMEGO SPOTKANIA, nie zawodnika. Przy jednej
    // obserwacji na mecz to ona jest kontekstem dla wszystkich ocen indywidualnych — poziom rywalizacji
    // i pogoda zmieniają wagę tego, co zawodnik pokazał.
    // rozgrywki / kategoria: w jakich rozgrywkach grano i czy to seniorzy, czy młodzież. Bez tego
    // lista obserwacji nie odróżnia meczu III ligi od spotkania A1, choć to dwie zupełnie różne
    // oceny tego samego zawodnika.
    // linkDoMeczu: adres transmisji albo nagrania (serwer klubu, YouTube) — „▶ Oglądaj" przy obserwacji.
    // lnpUrl: adres TEJ SAMEJ rozgrywki na „Łączy nas piłka". Po nim panel pobiera skład sam,
    // zamiast kazać przepisywać dwadzieścia dwa nazwiska na kwadrans przed gwizdkiem.
    fields: ["startLocation", "distanceKm", "obsType", "skladMeczu", "googleEventId",
             "poziomMeczu", "warunki", "notatkaMeczu", "rozgrywki", "kategoria", "linkDoMeczu",
             "lnpUrl"],
  },
  sbs_reports: {
    // sbs_reports nie ma kolumny custom_fields — chowamy w istniejącej `phases` (jsonb).
    // To bezpieczne: odczyt wyciąga __ext z powrotem na wierzch, więc widok faz gry dostaje
    // czysty obiekt, a nie dodatkowy klucz do pominięcia.
    hostField: "phases",
    // match: opis spotkania przy raporcie MECZOWYM, który z natury nie ma jednego zawodnika.
    //   Bez tego pola lista raportów pokazywałaby go jako „(zawodnik usunięty)".
    // kind: „mecz" albo puste dla raportu indywidualnego — rozróżnienie musi być jawne,
    //   bo brak zawodnika sam w sobie znaczy też „zawodnik skasowany z kartoteki".
    // fromObservationId: z której obserwacji raport powstał — pozwala ponowny zapis tej samej
    //   obserwacji potraktować jako aktualizację zamiast dokładać drugi raport o tym samym.
    // obsType: „Live" / „Online" / „Video". Kolumna obs_type figuruje w supabase/schema.sql, ale
    //   w bazach założonych wcześniej NIE ISTNIEJE — schemat zakłada tabele przez „create table
    //   if not exists", co nigdy nie dopisuje kolumn do tabeli już istniejącej. Skutek: każdy
    //   raport z telefonu odbijał się od bazy z „Could not find the 'obs_type' column".
    // KONTEKST SPOTKANIA — rywal, wynik, obejrzane minuty i pozycja, na której zawodnik grał.
    //   Bez nich ocena nie jest porównywalna: czwórka za obronę przeciwko liderowi i czwórka
    //   przeciwko ostatniej drużynie to dwie różne czwórki, a po pół roku nikt nie odtworzy,
    //   która była która. Idą tą samą drogą co reszta dopisków — w polu `phases`, bo sbs_reports
    //   nie ma kolumny custom_fields, a migracji nie wymuszamy.
    fields: ["match", "kind", "fromObservationId", "obsType",
             "rywal", "wynik", "minutyObejrzane", "pozycjaWMeczu",
             // mocne / doPoprawy: dwie krotkie listy czytane PRZED reszta raportu.
             "mocne", "doPoprawy"],
  },
};

function packExt(table: string, item: Record<string, unknown>): Record<string, unknown> {
  const cfg = EXT_CONFIG[table];
  if (!cfg) return item;
  const clone: Record<string, unknown> = { ...item };
  const ext: Record<string, unknown> = {};
  for (const f of cfg.fields) {
    if (f in clone && clone[f] !== undefined) ext[f] = clone[f];
    delete clone[f];
  }
  const host: Record<string, unknown> = { ...((clone[cfg.hostField] as Record<string, unknown>) || {}) };
  if (Object.keys(ext).length) host.__ext = ext; else delete host.__ext;
  clone[cfg.hostField] = host;
  return clone;
}

function liftExt(table: string, obj: Record<string, unknown>): void {
  const cfg = EXT_CONFIG[table];
  if (!cfg) return;
  const host = obj[cfg.hostField] as Record<string, unknown> | undefined;
  if (host && host.__ext) {
    const ext = host.__ext as Record<string, unknown>;
    for (const k in ext) if (obj[k] === undefined || obj[k] === null) obj[k] = ext[k];
    delete host.__ext;
  }
}

// Supabase/PostgREST zwraca maksymalnie 1000 wierszy na żądanie. Przy >1000 zawodników brakująca
// paginacja powodowała, że aplikacja wczytywała tylko część bazy (migawka niepełna) — a to, w parze
// z dawnym "usuwaniem różnicy" w setCollection, kasowało nadmiarowych zawodników przy kolejnym zapisie.
// Dlatego wczytujemy WSZYSTKIE wiersze stronami po 1000, aż strona wróci niepełna.
// Identyfikatory, które przyszły z serwera przy wczytaniu strony. Potrzebne, by odróżnić rekord
// USUNIĘTY w międzyczasie (nie wolno go wskrzeszać) od rekordu NOWO utworzonego w tej sesji
// (trzeba go zapisać). Patrz komentarz w setCollection.
const loadedIds: Record<string, Set<string>> = {};

// Do kiedy TA KARTA zna stan tabeli i z jakiej chwili ma poszczególne wiersze — dla dociagnijZmiany.
const stanNa: Record<string, string> = {};
const czasyWierszy: Record<string, Map<string, number>> = {};
const zanotujCzas = (table: string, id: unknown, kiedy: unknown): void => {
  (czasyWierszy[table] ||= new Map()).set(String(id), Date.parse(String(kiedy || "")) || 0);
};

// ZAPISUJEMY TO, CO SIĘ ZMIENIŁO — NIE CAŁĄ KOLEKCJĘ.
//
// Zgłoszenie (18.10.2026): „wiesza się, nie reaguje, próbuję zrobić obserwację i nie chce
// zapisać". Powód: setCollection wysyłał do bazy CAŁĄ tablicę z pamięci. Zapis jednej obserwacji
// dotyka zawodnika (ustawia mu monitored i status), więc pociągał za sobą savePlayers() — czyli
// upsert sześciu tysięcy... a dziś 16 837 kartotek, każdej z pełnymi polami własnymi. Do tego
// przed każdym zapisem leciało siedemnaście zapytań o liste identyfikatorow.
//
// Trzymamy więc odcisk każdego wiersza z chwili wczytania i przy zapisie wysyłamy tylko te,
// które naprawdę się różnią. Odcisk, nie kopia: przy 16 837 wierszach druga kopia danych
// w pamięci przeglądarki kosztowałaby tyle samo co pierwsza.
const odciski: Record<string, Map<string, string>> = {};

// FNV-1a i długość — dwie niezależne wielkości w jednym kluczu. Samo FNV-1a ma znikome, ale
// niezerowe ryzyko kolizji, a kolizja oznaczałaby wiersz, który nie zapisze się nigdy.
function odcisk(obj: unknown): string {
  const s = JSON.stringify(obj) || "";
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return s.length.toString(36) + ":" + h.toString(36);
}

const zapamietajOdciski = (table: string, objs: Record<string, unknown>[]): void => {
  const m = new Map<string, string>();
  for (const o of objs) m.set(String(o.id), odcisk(o));
  odciski[table] = m;
};

// Identyfikatory czytamy FALAMI, nie jedna strona po drugiej. Przy 16 837 zawodnikach to
// siedemnaście żądań — puszczane kolejno dokładały kilka sekund do każdego wczytania I do
// każdego zapisu, choć żadne z nich nie czeka na wynik poprzedniego.
async function fetchServerIds(table: string): Promise<Set<string>> {
  const PAGE = 1000;
  const RÓWNOLEGLE = 4;
  const ids = new Set<string>();
  for (let fala = 0; ; fala += RÓWNOLEGLE) {
    const strony = await Promise.all(
      Array.from({ length: RÓWNOLEGLE }, (_, i) => (fala + i) * PAGE).map(async (from) => {
        const { data, error } = await sb.from(table).select("id").range(from, from + PAGE - 1);
        if (error) throw new Error(error.message);
        return data || [];
      }),
    );
    strony.forEach((batch) => batch.forEach((r: { id: string }) => ids.add(r.id)));
    if (strony.some((batch) => batch.length < PAGE)) break;
  }
  return ids;
}

// ---------- PAMIĘĆ PODRĘCZNA KOLEKCJI W PRZEGLĄDARCE ----------
//
// Zgłoszenie (16.10.2026): „popraw długie ładowanie się strony, trzyma wszystko na zielono,
// dopiero po minucie załaduje się" — a dzień wcześniej Supabase odciął projekt za przekroczony
// limit transferu: 6,5 GB przy bazie ważącej 103 MB, czyli cała jej zawartość poszła przez sieć
// jakieś sześćdziesiąt razy.
//
// Jedna przyczyna obu rzeczy: przy KAŻDYM wejściu ściągaliśmy komplet kolekcji od zera.
// Samych zawodników jest 16 837 — siedemnaście stron po tysiąc wierszy, z pełnymi polami
// własnymi (przebieg sezonu mecz po meczu, archiwum statystyk, opinie AI).
//
// Teraz komplet pobieramy RAZ i trzymamy w przeglądarce (IndexedDB — localStorage ma kilka
// megabajtów, czyli stanowczo za mało). Przy kolejnych wejściach pytamy wyłącznie o wiersze
// zmienione od ostatniej synchronizacji; tabele mają na to kolumnę `updated_at`.
//
// CZEGO TU CELOWO NIE ROBIMY: nie okrawamy pobieranych pól. Zapis w tym systemie idzie całymi
// kolekcjami (savePlayers wysyła wszystkich zawodników naraz), więc pole, którego byśmy nie
// wczytali, zostałoby przy pierwszym zapisie SKASOWANE w bazie. Pamięć podręczna trzyma pełne
// obiekty, więc zapis pozostaje dokładnie taki, jaki był.
const WERSJA_PAMIECI = 1;   // podniesienie unieważnia całą zapamiętaną zawartość
const PAMIEC_BAZA = "sbs-pamiec-kolekcji";
const PAMIEC_MAGAZYN = "kolekcje";

interface ZapamietanaKolekcja {
  wersja: number;
  odKiedy: string;                        // najnowsze updated_at, jakie widzieliśmy
  obiekty: Record<string, unknown>[];     // już przemapowane, gotowe do oddania aplikacji
}

function otworzPamiec(): Promise<IDBDatabase | null> {
  return new Promise((gotowe) => {
    try {
      if (typeof indexedDB === "undefined") return gotowe(null);
      const zadanie = indexedDB.open(PAMIEC_BAZA, 1);
      zadanie.onupgradeneeded = () => {
        const db = zadanie.result;
        if (!db.objectStoreNames.contains(PAMIEC_MAGAZYN)) db.createObjectStore(PAMIEC_MAGAZYN);
      };
      zadanie.onsuccess = () => gotowe(zadanie.result);
      zadanie.onerror = () => gotowe(null);
    } catch { gotowe(null); }
  });
}

// Każdy odczyt i zapis pamięci jest „miękki": gdy cokolwiek zawiedzie (tryb prywatny, brak
// miejsca, zablokowane dane witryny), wracamy do pełnego pobrania. Wolniej, ale poprawnie.
function czytajPamiec(table: string): Promise<ZapamietanaKolekcja | null> {
  return new Promise(async (gotowe) => {
    const db = await otworzPamiec();
    if (!db) return gotowe(null);
    try {
      const z = db.transaction(PAMIEC_MAGAZYN, "readonly").objectStore(PAMIEC_MAGAZYN).get(table);
      z.onsuccess = () => {
        const w = z.result as ZapamietanaKolekcja | undefined;
        gotowe(w && w.wersja === WERSJA_PAMIECI && Array.isArray(w.obiekty) ? w : null);
      };
      z.onerror = () => gotowe(null);
    } catch { gotowe(null); }
  });
}

function zapiszPamiec(table: string, dane: ZapamietanaKolekcja): Promise<void> {
  return new Promise(async (gotowe) => {
    const db = await otworzPamiec();
    if (!db) return gotowe();
    try {
      const t = db.transaction(PAMIEC_MAGAZYN, "readwrite");
      t.objectStore(PAMIEC_MAGAZYN).put(dane, table);
      t.oncomplete = () => gotowe();
      // Przepełniona pamięć nie może wywrócić wczytywania — następnym razem po prostu
      // pobierzemy komplet od nowa.
      t.onerror = () => gotowe();
      t.onabort = () => gotowe();
    } catch { gotowe(); }
  });
}

// Podmiana POJEDYNCZYCH wierszy w zapamiętanej kolekcji, zaraz po udanym zapisie.
//
// Bez tego poprawność zależałaby wyłącznie od `updated_at`, a ten ustawia przeglądarka — przy
// zegarze spóźnionym względem bazy wiersz nie zostałby przy następnym wejściu dociągnięty
// i wróciłby w starej postaci. Tu nie ma na co liczyć: wpisujemy to, co właśnie zapisaliśmy.
async function odswiezWPamieci(table: string, ...zmienione: Record<string, unknown>[]): Promise<void> {
  if (!zmienione.length) return;
  const zapamietane = await czytajPamiec(table);
  if (!zapamietane) return;   // nie ma pamięci — nie ma czego poprawiać
  const wgId = new Map(zapamietane.obiekty.map((o) => [String(o.id), o]));
  for (const o of zmienione) wgId.set(String(o.id), o);
  await zapiszPamiec(table, { ...zapamietane, obiekty: [...wgId.values()] });
}

/** Czyści zapamiętaną zawartość — awaryjnie, gdyby kiedyś rozjechała się z bazą. */
export async function wyczyscPamiecKolekcji(): Promise<void> {
  const db = await otworzPamiec();
  if (!db) return;
  try { db.transaction(PAMIEC_MAGAZYN, "readwrite").objectStore(PAMIEC_MAGAZYN).clear(); } catch { /* trudno */ }
}

const najnowszaZmiana = (wiersze: Record<string, unknown>[]): string =>
  wiersze.reduce((naj, r) => {
    const u = String(r.updated_at || "");
    return u > naj ? u : naj;
  }, "");

// Pobranie stron falami po cztery — PostgREST oddaje najwyżej tysiąc wierszy na żądanie,
// a puszczane jedna po drugiej sumowałyby się w czasie bez powodu.
async function pobierzWiersze(table: string, odKiedy?: string): Promise<Record<string, unknown>[]> {
  const PAGE = 1000;
  const RÓWNOLEGLE = 4;
  const all: Record<string, unknown>[] = [];
  for (let fala = 0; ; fala += RÓWNOLEGLE) {
    const zakresy = Array.from({ length: RÓWNOLEGLE }, (_, i) => (fala + i) * PAGE);
    const strony = await Promise.all(
      zakresy.map(async (from) => {
        let q = sb.from(table).select("*");
        if (odKiedy) q = q.gt("updated_at", odKiedy);
        const { data, error } = await q.range(from, from + PAGE - 1);
        if (error) throw new Error(error.message);
        return data || [];
      }),
    );
    strony.forEach((batch) => all.push(...batch));
    if (strony.some((batch) => batch.length < PAGE)) break;
  }
  return all;
}

const przemapuj = (table: string, wiersze: Record<string, unknown>[]) => {
  const objs = wiersze.map(objFromRow);
  objs.forEach((o) => liftExt(table, o));
  return objs;
};

// Nazwa ostatniej tabeli, dla której serwer oddał pustkę mimo niepustej pamięci. Aplikacja czyta
// to po wczytaniu danych i mówi o tym wprost — milczenie było tu najgorszym rozwiązaniem, bo
// użytkownik widział puste liczniki i nie miał jak się domyślić, że to sprawa dostępu.
let ostatniaPustaOdpowiedz = "";
export function podejrzaniePustaOdpowiedz(): string { return ostatniaPustaOdpowiedz; }

async function getCollection(table: string): Promise<string> {
  const zapamietane = await czytajPamiec(table);

  // PIERWSZE WEJŚCIE (albo pusta pamięć): pełne pobranie, tak jak dotąd.
  if (!zapamietane || !zapamietane.odKiedy) {
    const wiersze = await pobierzWiersze(table);
    const objs = przemapuj(table, wiersze);
    loadedIds[table] = new Set(objs.map((o) => String(o.id)));
    zapamietajOdciski(table, objs);
    stanNa[table] = najnowszaZmiana(wiersze);
    wiersze.forEach((w) => zanotujCzas(table, w.id, w.updated_at));
    await zapiszPamiec(table, { wersja: WERSJA_PAMIECI, odKiedy: najnowszaZmiana(wiersze), obiekty: objs });
    return JSON.stringify(objs);
  }

  // KOLEJNE WEJŚCIA: tylko to, co się zmieniło, plus lista identyfikatorów.
  //
  // Lista identyfikatorów jest konieczna, bo po `updated_at` nie da się poznać wierszy USUNIĘTYCH
  // — bez niej skasowany zawodnik zostałby w przeglądarce na zawsze. Same identyfikatory to
  // ułamek wagi pełnych wierszy.
  const zmienione = await pobierzWiersze(table, zapamietane.odKiedy);
  const naSerwerze = await fetchServerIds(table);

  const wgId = new Map<string, Record<string, unknown>>();
  for (const o of zapamietane.obiekty) wgId.set(String(o.id), o);
  for (const o of przemapuj(table, zmienione)) wgId.set(String(o.id), o);

  // PUSTA ODPOWIEDŹ SERWERA TO NIE JEST POLECENIE „SKASUJ WSZYSTKO".
  //
  // Zgłoszenie (09.11.2026): „nie ładuje się strona po logowaniu" — strona się ładowała, tylko
  // każdy licznik pokazywał zero, łącznie z ustawieniami. Przyczyna siedziała dokładnie tutaj.
  //
  // Czyszczenie rekordów usuniętych opiera się na liście identyfikatorów z serwera: czego na niej
  // nie ma, to wypada z pamięci. Kłopot w tym, że PostgREST przy odmowie dostępu (RLS, wygasła
  // albo niedołączona sesja) nie zwraca błędu — zwraca 200 i pustą tablicę. Dla tego kodu
  // wyglądało to identycznie jak „na serwerze nie ma już ani jednego wiersza", więc kasował całą
  // kartotekę, zapisywał tę pustkę w IndexedDB i od tej pory pustka wracała przy każdym wejściu.
  // Bez wejścia w narzędzia deweloperskie nie dało się z tego wyjść.
  //
  // Dlatego: gdy w pamięci COŚ jest, a serwer nie oddał ani jednego identyfikatora, nie ruszamy
  // niczego. Nieaktualny rekord na ekranie jest kłopotem drobnym i sam zniknie przy następnej
  // prawdziwej zmianie; wyczyszczona kartoteka wygląda jak utrata danych.
  let usunietych = 0;
  const podejrzanaPustka = naSerwerze.size === 0 && wgId.size > 0;
  if (podejrzanaPustka) {
    console.warn(`${table}: serwer nie zwrócił ani jednego rekordu, a w pamięci jest ${wgId.size}. `
      + "Nie czyszczę pamięci — to wygląda na brak dostępu (sesja albo RLS), a nie na pustą tabelę.");
    ostatniaPustaOdpowiedz = table;
  } else {
    for (const id of [...wgId.keys()]) if (!naSerwerze.has(id)) { wgId.delete(id); usunietych++; }
  }

  const objs = [...wgId.values()];
  loadedIds[table] = new Set(objs.map((o) => String(o.id)));
  zapamietajOdciski(table, objs);
  stanNa[table] = najnowszaZmiana(zmienione) || zapamietane.odKiedy;
  zmienione.forEach((w) => zanotujCzas(table, w.id, w.updated_at));

  // PRZEPISUJEMY PAMIĘĆ TYLKO WTEDY, GDY JEST CO PRZEPISAĆ.
  //
  // Pierwsza wersja zapisywała całą kolekcję do IndexedDB przy KAŻDYM wejściu — przy 16 837
  // zawodnikach to kopiowanie kilkudziesięciu megabajtów na wątku, od którego zależy rysowanie
  // strony. Wyglądało dokładnie jak zawieszenie. Gdy nic się nie zmieniło i nic nie zniknęło,
  // zapamiętana zawartość jest już poprawna.
  if (zmienione.length || usunietych) {
    const odKiedy = najnowszaZmiana(zmienione) || zapamietane.odKiedy;
    await zapiszPamiec(table, { wersja: WERSJA_PAMIECI, odKiedy, obiekty: objs });
  }
  if (zmienione.length) console.info(`${table}: dociągnięto ${zmienione.length} zmienionych wierszy`);
  return JSON.stringify(objs);
}

// CO ZMIENIŁO SIĘ W BAZIE, ODKĄD TA KARTA JĄ WCZYTAŁA (zgłoszenie 26.12.2026).
//
// Dwie karty z tą samą bazą nie wiedzą o sobie. Zapis protokołów w starej karcie zakładał drugi raz
// zawodników założonych już w nowej i nadpisywał ich dorobek migawką sprzed zapisu. Najpierw pytamy
// o same identyfikatory i czasy, a pełne wiersze bierzemy tylko dla tych, których ta karta nie zna.
const ZAPAS_ZEGARA_MS = 10 * 60 * 1000;   // `updated_at` ustawia przeglądarka, a zegary się różnią
async function dociagnijZmiany(table: string): Promise<{ zmienione: Record<string, unknown>[]; usuniete: string[] }> {
  if (!stanNa[table]) return { zmienione: [], usuniete: [] };
  const od = new Date(Date.parse(stanNa[table]) - ZAPAS_ZEGARA_MS).toISOString();
  const PAGE = 1000;
  const naglowki: { id: string; updated_at: string }[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from(table).select("id,updated_at").gt("updated_at", od).order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    naglowki.push(...((data || []) as { id: string; updated_at: string }[]));
    if ((data || []).length < PAGE) break;
  }
  const znane = czasyWierszy[table];
  const obce = naglowki.filter((n) => !znane || znane.get(String(n.id)) !== Date.parse(n.updated_at)).map((n) => String(n.id));
  const wiersze: Record<string, unknown>[] = [];
  for (let i = 0; i < obce.length; i += 100) {
    const { data, error } = await sb.from(table).select("*").in("id", obce.slice(i, i + 100));
    if (error) throw new Error(error.message);
    wiersze.push(...(data || []));
  }
  const naSerwerze = await fetchServerIds(table);
  // Pusta lista to odmowa dostępu, nie pusta tabela — patrz getCollection.
  if (!naSerwerze.size) throw new Error("baza nie oddała listy rekordów");
  // Lista idzie stronami bez ustalonej kolejności i potrafi zgubić wiersz, więc brakujące sprawdzamy wprost.
  const brakujace = [...(loadedIds[table] || [])].filter((id) => !naSerwerze.has(id));
  const saJednak = new Set<string>();
  for (let i = 0; i < brakujace.length; i += 100) {
    const { data, error } = await sb.from(table).select("id").in("id", brakujace.slice(i, i + 100));
    if (error) throw new Error(error.message);
    (data || []).forEach((r) => saJednak.add(String(r.id)));
  }
  const usuniete = brakujace.filter((id) => !saJednak.has(id));

  wiersze.forEach((w) => zanotujCzas(table, w.id, w.updated_at));
  const objs = przemapuj(table, wiersze);
  for (const o of objs) {
    loadedIds[table]?.add(String(o.id));
    odciski[table]?.set(String(o.id), odcisk(o));
  }
  await odswiezWPamieci(table, ...objs);
  return { zmienione: objs, usuniete };
}

async function setCollection(table: string, jsonValue: string): Promise<void> {
  let wszystkie: Record<string, unknown>[] = JSON.parse(jsonValue || "[]");

  // NIE WSKRZESZAMY rekordów usuniętych w międzyczasie.
  //
  // Zapis wysyła całą tablicę z pamięci przeglądarki — migawkę z chwili wczytania strony. Jeśli
  // w tym czasie ktoś (druga karta, porządki w bazie) usunął rekord, ślepy upsert wstawiał go
  // z powrotem. Tak wracały zduplikowane kluby, skasowane statystyki i puste wpisy — za każdym
  // razem wyglądało to jak „samo się przywróciło".
  //
  // Rozróżnienie jest proste: rekord, który BYŁ wczytany z serwera, a teraz go tam nie ma, został
  // usunięty celowo — pomijamy go. Rekord, którego nie było przy wczytaniu, powstał w tej sesji —
  // zapisujemy normalnie.
  // NAJPIERW ODSIEWAMY TO, CO SIĘ NIE ZMIENIŁO.
  //
  // Bez tego zapis jednej obserwacji wysyłał do bazy wszystkie 16 837 kartotek zawodników —
  // stąd „wiesza się i nie chce zapisać". Gdy nie zmieniło się nic, nie ma po co ani liczyć
  // identyfikatorów, ani wołać bazy.
  const znaneOdciski = odciski[table];
  if (znaneOdciski) {
    const zmienione = wszystkie.filter((it) => {
      const byl = znaneOdciski.get(String(it.id));
      return byl === undefined || byl !== odcisk(it);
    });
    if (!zmienione.length) return;
    if (zmienione.length < wszystkie.length) {
      console.info(`${table}: zapisuję ${zmienione.length} z ${wszystkie.length} wierszy — resztę pomijam, bo się nie zmieniła.`);
    }
    wszystkie = zmienione;
  }

  let items = wszystkie;
  const znaneZWczytania = loadedIds[table];
  if (znaneZWczytania && znaneZWczytania.size) {
    const naSerwerze = await fetchServerIds(table);
    const pominiete: string[] = [];
    items = wszystkie.filter((it) => {
      const id = String(it.id);
      if (znaneZWczytania.has(id) && !naSerwerze.has(id)) { pominiete.push(id); return false; }
      return true;
    });
    if (pominiete.length) {
      console.info(`${table}: pomijam ${pominiete.length} rekordów usuniętych w międzyczasie — nie przywracam ich.`);
    }
  }

  await upsertWsadami(table, items);
  // Zapisane wiersze mają od teraz nowy odcisk — inaczej przy następnym zapisie poszłyby znowu.
  const m = odciski[table];
  if (m) for (const it of items) m.set(String(it.id), odcisk(it));
  // ...i ta sama poprawka w zapamiętanej kopii, z tego samego powodu co w saveOne.
  await odswiezWPamieci(table, ...items);
}

// UPSERT PACZKI REKORDÓW — wspólny dla „zapisz całą kolekcję" i „zapisz tych kilkuset".
//
// Wydzielone, bo zapis CAŁEJ kolekcji zawodników to dziś ponad siedemdziesiąt wsadów i kilka
// megabajtów, a zmiana dotyczy zwykle kilkuset rekordów. Przepisywanie całej kartoteki po to,
// żeby poprawić pozycje jednej ligi, jest tym samym, co przepisanie książki dla jednej literówki.
async function upsertWsadami(table: string, items: Record<string, unknown>[]): Promise<void> {
  const prepared = items.map((it) => packExt(table, it));
  // ZNACZNIK ZMIANY USTAWIAMY SAMI — BAZA TEGO NIE ROBI.
  //
  // `updated_at` ma w schemacie tylko `default now()`, czyli wypełnia się przy WSTAWIANIU wiersza.
  // Przy aktualizacji zostaje stara wartość, bo wyzwalacza nie ma. Dopóki wczytywaliśmy za każdym
  // razem całą tabelę, nikomu to nie przeszkadzało. Od kiedy dociągamy „zmienione od ostatniego
  // razu" (16.10.2026), poprawiony wiersz był dla nas niewidoczny — zgłoszenie z 18.10.2026:
  // „jak odświeżę stronę, nie zapisuje zawodników na tych pozycjach, co ustaliłem". Zapis
  // dochodził do bazy, ale przeglądarka po odświeżeniu podawała swoją starą kopię.
  const teraz = new Date().toISOString();
  const rows = prepared.map((o) => ({ ...rowFromObj(o), updated_at: teraz }));

  // Jeden wsad. Wydzielone z pętli, żeby wsady mogły lecieć RÓWNOLEGLE — obsługa braku kolumny
  // musi zostać per wsad, bo dotyczy konkretnego zestawu wierszy.
  const zapiszWsad = async (nrWsadu: number, wiersze: Record<string, unknown>[]) => {
    let chunk = wiersze;
    // Jedno pole spoza aktualnego schematu Supabase (np. `nationality` przed uruchomieniem
    // migracji) nie może blokować zapisu reszty. Supabase-js zgłasza brakującą kolumnę na dwa
    // różne sposoby zależnie od ścieżki (surowy Postgres 42703 "column X.Y does not exist", albo
    // PostgREST z cache schematu "Could not find the 'Y' column of 'X'") — sprawdzamy oba.
    for (;;) {
      const { error } = await sb.from(table).upsert(chunk, { onConflict: "id" });
      if (!error) { chunk.forEach((r) => zanotujCzas(table, r.id, teraz)); return; }
      const missing =
        error.message.match(/column [\w".]*\.(\w+) does not exist/) ||
        error.message.match(/Could not find the '(\w+)' column/);
      if (!missing) throw new Error("Wsad " + nrWsadu + ": " + error.message);
      const col = missing[1];
      console.warn(`Kolumna "${col}" nie istnieje jeszcze w ${table} (migracja niewykonana) — pomijam to pole w tym zapisie.`);
      chunk = chunk.map((r) => {
        const rest = { ...r };
        delete rest[col];
        return rest;
      });
    }
  };

  // WSADY RÓWNOLEGLE, falami po kilka.
  //
  // Wcześniej szły jeden po drugim: przy 4000 zawodników to dwadzieścia jeden przejść tam
  // i z powrotem, każde czekające na poprzednie — zapis potrafił trwać kilkanaście sekund
  // i wyglądał jak zawieszenie. Czas jest tu prawie w całości oczekiwaniem na sieć, więc
  // równoległość skraca go niemal proporcjonalnie.
  //
  // Fala jest ograniczona świadomie: kilkadziesiąt jednoczesnych zapytań do tej samej tabeli
  // potrafi skończyć się odrzuceniem po stronie bazy i wtedy zapis nie udaje się w całości.
  const RÓWNOLEGLE = 6;
  const wsady: Record<string, unknown>[][] = [];
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    if (chunk.length) wsady.push(chunk);
  }
  for (let i = 0; i < wsady.length; i += RÓWNOLEGLE) {
    await Promise.all(wsady.slice(i, i + RÓWNOLEGLE).map((w, j) => zapiszWsad(i + j + 1, w)));
  }
  // UWAGA: setCollection TYLKO dopisuje/aktualizuje (upsert) — nigdy nie usuwa rekordów, których
  // nie ma w przekazanej tablicy. Wcześniej robiła to przez "różnicę" (usuń z bazy to, czego nie
  // ma w bieżącym stanie), co jest ZASADNICZO niebezpieczne: stan w pamięci przeglądarki (DB.*)
  // to migawka z chwili wczytania strony. Jeśli w międzyczasie ktokolwiek inny (drugi scout,
  // inna karta, import zrobiony bezpośrednio w Supabase) dopisał rekordy do tej samej tabeli,
  // to każdy KOLEJNY zapis z tej "starej" karty — nawet dodanie jednego nowego zawodnika czy
  // zmiana jednego pola — kasował WSZYSTKO, czego nie było w tej starej migawce. Dokładnie to
  // ucięło zawodników z Ekstraklasy/II ligi/Korony Kielce. Usuwanie pojedynczego rekordu musi
  // być JAWNE — patrz deleteCollectionItem() / storage.deleteItem() poniżej.
}

async function deleteCollectionItem(table: string, id: string): Promise<void> {
  const { error } = await sb.from(table).delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// Usunięcie WIELU rekordów jednym zapytaniem. Kasowanie po jednym oznaczało tyle żądań, ilu
// zaznaczonych zawodników — przy stu z górą aplikacja wyglądała na zawieszoną. Tniemy na paczki,
// bo identyfikatory idą w adresie URL i zbyt długa lista zostałaby odrzucona.
async function deleteCollectionItems(table: string, ids: string[]): Promise<void> {
  const CHUNK = 100;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    if (!chunk.length) continue;
    const { error } = await sb.from(table).delete().in("id", chunk);
    if (error) throw new Error(error.message);
  }
}

async function getClubCrests(): Promise<string> {
  const { data, error } = await sb.from("sbs_club_crests").select("club_id, data_url");
  if (error) throw new Error(error.message);
  const map: ClubCrestMap = {};
  (data || []).forEach((r: { club_id: string; data_url: string }) => {
    map[r.club_id] = r.data_url;
  });
  return JSON.stringify(map);
}

async function setClubCrests(jsonValue: string): Promise<void> {
  const map: ClubCrestMap = JSON.parse(jsonValue || "{}");
  const rows = Object.keys(map).map((clubId) => ({ club_id: clubId, data_url: map[clubId] }));
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    if (!chunk.length) continue;
    const { error } = await sb.from("sbs_club_crests").upsert(chunk, { onConflict: "club_id" });
    if (error) throw new Error(error.message);
  }
}

export interface StorageEntry {
  key: string;
  value: string;
  shared?: boolean;
}

export const storage = {
  async get(key: string, shared?: boolean): Promise<StorageEntry | null> {
    if (key === "scouting:club_crests") {
      return { key, value: await getClubCrests(), shared };
    }
    const table = COLLECTION_TABLES[key];
    if (table) {
      return { key, value: await getCollection(table), shared };
    }
    const { data, error } = await sb.from("sbs_kv").select("value").eq("key", key).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? { key, value: data.value, shared } : null;
  },

  async set(key: string, value: string, shared?: boolean): Promise<StorageEntry> {
    if (key === "scouting:club_crests") {
      await setClubCrests(value);
      return { key, value, shared };
    }
    const table = COLLECTION_TABLES[key];
    if (table) {
      await setCollection(table, value);
      return { key, value, shared };
    }
    const { error } = await sb.from("sbs_kv").upsert({ key, value }, { onConflict: "key" });
    if (error) throw new Error(error.message);
    return { key, value, shared };
  },

  /** Wiersze zmienione i usunięte poza tą kartą, odkąd wczytała kolekcję. */
  async dociagnijZmiany(key: string) {
    const table = COLLECTION_TABLES[key];
    if (!table) throw new Error("dociagnijZmiany obsługuje tylko kolekcje tabelowe, nie " + key);
    return dociagnijZmiany(table);
  },

  // ZAPIS POJEDYNCZEGO REKORDU.
  //
  // set() wysyła CAŁĄ kolekcję: przy 4050 zawodnikach to najpierw zapytanie o wszystkie
  // identyfikatory (~2 s), a potem 21 wsadów po 200 rekordów — łącznie ponad 7 MB. Płacenie tego
  // za skasowanie jednego wpisu w historii transferowej sprawiało, że interfejs wyglądał na
  // zawieszony, a operacja „nie działała", bo trwała kilkanaście sekund.
  //
  // Tutaj idzie jeden rekord i jedno zapytanie. Świadomie NIE ma tu ochrony przed wskrzeszaniem
  // (fetchServerIds) — dotyczy ona zapisu całej migawki; przy celowej zmianie JEDNEGO rekordu,
  // który użytkownik ma właśnie przed sobą, jest zbędna.
  async saveOne(key: string, item: Record<string, unknown>): Promise<boolean> {
    const table = COLLECTION_TABLES[key];
    if (!table) throw new Error("saveOne obsługuje tylko kolekcje tabelowe, nie " + key);
    // Znacznik zmiany ustawiamy sami — w bazie nie ma wyzwalacza, patrz upsertWsadami.
    const row = { ...rowFromObj(packExt(table, item)), updated_at: new Date().toISOString() };
    for (;;) {
      const { error } = await sb.from(table).upsert(row, { onConflict: "id" });
      if (!error) {
        zanotujCzas(table, row.id, row.updated_at);
        // Pamięć podręczna tej przeglądarki musi od razu wiedzieć o zmianie. Gdyby polegać tylko
        // na `updated_at`, wystarczyłby zegar przeglądarki spóźniony względem bazy, żeby przy
        // następnym wejściu wiersz nie został dociągnięty i wrócił w starej postaci.
        await odswiezWPamieci(table, item);
        return true;
      }
      const missing =
        error.message.match(/column [\w".]*\.(\w+) does not exist/) ||
        error.message.match(/Could not find the '(\w+)' column/);
      if (!missing) throw new Error(error.message);
      delete row[missing[1]];
    }
  },

  // ZAPIS TYLKO ZMIENIONYCH REKORDÓW.
  //
  // Między saveOne (jeden rekord, jedno zapytanie) a set (cała kolekcja, dziś ponad siedemdziesiąt
  // wsadów) nie było nic pośredniego. Operacje, które ruszają kilkuset zawodników naraz — pozycje
  // z ustawienia meczowego, protokoły całej kolejki — musiały więc wybierać między setką osobnych
  // żądań a przepisaniem całej kartoteki. Tu idzie dokładnie tyle wierszy, ile się zmieniło.
  //
  // Świadomie BEZ ochrony przed wskrzeszaniem (fetchServerIds): wołający przekazuje rekordy, które
  // ma właśnie na ekranie i celowo zmienił — tak samo jak przy saveOne.
  async saveSome(key: string, items: Record<string, unknown>[]): Promise<boolean> {
    const table = COLLECTION_TABLES[key];
    if (!table) throw new Error("saveSome obsługuje tylko kolekcje tabelowe, nie " + key);
    if (!items || !items.length) return true;
    await upsertWsadami(table, items);
    // Pamięć podręczna musi od razu znać nową wersję tych wierszy — z tego samego powodu
    // co w saveOne i set: inaczej przy następnym wejściu wróciłyby w starej postaci.
    await odswiezWPamieci(table, ...items);
    return true;
  },

  async delete(key: string, shared?: boolean): Promise<{ key: string; deleted: true; shared?: boolean }> {
    const { error } = await sb.from("sbs_kv").delete().eq("key", key);
    if (error) throw new Error(error.message);
    return { key, deleted: true, shared };
  },

  // JAWNE usunięcie POJEDYNCZEGO rekordu z kolekcji (np. gdy użytkownik kliknie "usuń" przy
  // zawodniku/klubie/obserwacji). To jedyna droga usuwania rekordów — zapisy (set) nigdy nie kasują.
  async deleteItem(key: string, id: string): Promise<{ key: string; id: string; deleted: true }> {
    const table = COLLECTION_TABLES[key];
    if (!table) throw new Error("Kolekcja bez tabeli: " + key);
    await deleteCollectionItem(table, id);
    return { key, id, deleted: true };
  },

  // Zbiorcze usunięcie zaznaczonych rekordów — jedno zapytanie na paczkę zamiast jednego na rekord.
  async deleteItems(key: string, ids: string[]): Promise<{ key: string; count: number; deleted: true }> {
    const table = COLLECTION_TABLES[key];
    if (!table) throw new Error("Kolekcja bez tabeli: " + key);
    await deleteCollectionItems(table, ids);
    return { key, count: ids.length, deleted: true };
  },
};
