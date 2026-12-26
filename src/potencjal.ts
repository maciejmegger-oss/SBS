// POTENCJAŁ — młodzi zawodnicy z doświadczeniem w seniorach i zapasem lat do sprzedaży.
//
// PO CO TO JEST
// Zgłoszenie (26.12.2026): „zawodnicy, którzy są młodzi z doświadczeniem, a zarazem potencjałem do
// sprzedaży (...) jak budują kadry najlepsze kluby mające młodą kadrę". Prognoza (src/prognoza.ts)
// odpowiada, DOKĄD zawodnik dojdzie, i wymaga raportu skauta. Ta lista działa krok wcześniej:
// z całej kartoteki wybiera tych, do których w ogóle warto pojechać.
//
// SKĄD WZIĘTE PROGI
// - Średni wiek w Lidze Mistrzów 1992-2018 wg pozycji: skrzydłowi 24,7, napastnicy 25,3, pomocnicy
//   25,4, stoperzy 26,3, bramkarze 28,2 (Frontiers in Psychology 2019, 10.3389/fpsyg.2019.00076).
//   Okna szczytu niżej są ułożone wokół tych średnich.
// - Dziewięć kadr 2026/27 ze zrzutów Macieja (Arsenal, Como, Sporting, Porto, Benfica, Eintracht,
//   Dortmund, Ajax, Feyenoord; 221 widocznych zawodników, 3,8 mld euro wartości rynkowej). Średni wiek
//   WAŻONY WARTOŚCIĄ: skrzydłowi 22,1, pomocnicy 23,5, boczni obrońcy 24,1, stoperzy 24,9,
//   napastnicy 25,7, bramkarze 27,6. To wiek, w którym rynek płaci najwięcej, dlatego górna granica
//   listy stoi przy nim. Zawodnicy do 25 lat to 62% kadry i 67% jej wartości.
// - 74% kwot transferowych od lata 2020 dotyczy zawodników do 25 lat (CIES, raport 87). Dlatego
//   największą wartość ma zawodnik, który ma do szczytu od roku do czterech lat: kupujący zdąży
//   go rozwinąć i sprzedać, zanim skończy się okno.
//
// CZYM TO NIE JEST: modelem uczonym na transferach. Wagi składników są umowne, a każdy widać osobno.
// Czego nie wiemy, tego nie zerujemy: brakujący składnik dostaje połowę punktów i trafia do listy
// „czego brakuje". Dzięki temu nieobejrzany zawodnik nie spada na dno, ale też nie wyprzedzi
// takiego samego zawodnika, którego skaut już ocenił wysoko.

import { poziomBezGrupy, rangaPoziomu, skutecznoscNaPozycji } from "./prognoza";
import type { SezonKariery } from "./prognoza";

export type OknoWieku = { grupa: string; wzor: RegExp; od: number; do: number };

/** Kolejność ma znaczenie: „Pomocnik" i „Obrońca" bez dopowiedzenia łapią się na końcu. */
export const OKNA_SZCZYTU: OknoWieku[] = [
  { grupa: "Bramkarz", wzor: /bramkarz/i, od: 27, do: 32 },
  { grupa: "Obrońca środkowy", wzor: /środkowy.*obro|obro\S*\s+środkow|stoper/i, od: 25, do: 30 },
  { grupa: "Obrońca boczny", wzor: /obro\S*\s+(boczny|prawy|lewy)|wahadł/i, od: 24, do: 28 },
  { grupa: "Skrzydłowy", wzor: /skrzyd/i, od: 23, do: 27 },
  { grupa: "Napastnik", wzor: /napastnik/i, od: 25, do: 28 },
  { grupa: "Pomocnik", wzor: /pomocnik/i, od: 24, do: 28 },
  { grupa: "Obrońca", wzor: /obro/i, od: 24, do: 29 },
];
const OKNO_NIEZNANE = { grupa: "Pozycja nieznana", od: 24, do: 28 };

export function oknoSzczytu(pozycja: string): { grupa: string; od: number; do: number } {
  const o = OKNA_SZCZYTU.find((x) => x.wzor.test(String(pozycja || "")));
  return o ? { grupa: o.grupa, od: o.od, do: o.do } : { ...OKNO_NIEZNANE };
}

export const WIEK_OD = 16;
/** Pięć pełnych meczów. Mniej to epizod, a nie doświadczenie. */
export const MIN_MINUT_SEZONU = 450;
/** Albo pół poprzedniego sezonu — inaczej na starcie rozgrywek lista byłaby pusta. */
export const MIN_MINUT_DAWNIEJ = 900;
/** Do tylu lat przed szczytem zawodnik ma pełną wartość sprzedażową. */
const LATA_PELNE = 4;

// GRUPY WIEKOWE (Maciej, 26.12.2026): do 20 lat liczy się głównie poziom ligi jak na wiek i przyrost
// minut, od 21 do 24 regularna gra i stabilna forma, a do tego 50 meczów w seniorach. Grupa 25-28 to zawodnicy do grania od zaraz,
// więc wiek nie daje punktów, a najwięcej ważą poziom ligi i regularna gra. Zawodnik ma ZAWSZE jeden
// wynik, liczony wagami swojej grupy; szesnastolatek, spoza grup, ma wagi wspólne.
export type GrupaWieku = "talent" | "doswiadczony" | "szczyt" | "";
export const GRUPY_WIEKU: Record<Exclude<GrupaWieku, "">, { nazwa: string; od: number; do: number }> = {
  talent: { nazwa: "Młody talent (17–20)", od: 17, do: 20 },
  doswiadczony: { nazwa: "Młody z doświadczeniem (21–24)", od: 21, do: 24 },
  szczyt: { nazwa: "W najlepszym wieku (25–28)", od: 25, do: 28 },
};
export const MECZE_SENIORSKIE = 50;
type Wagi = { wiek: number; poziom: number; przyrost: number; regularnosc: number; forma: number;
  doswiadczenie: number; kierunek: number; skutecznosc: number; ocena: number };
export const WAGI_GRUP: Record<GrupaWieku, Wagi> = {
  talent: { wiek: 10, poziom: 30, przyrost: 20, regularnosc: 15, forma: 0, doswiadczenie: 5, kierunek: 0, skutecznosc: 5, ocena: 15 },
  doswiadczony: { wiek: 5, poziom: 15, przyrost: 0, regularnosc: 25, forma: 20, doswiadczenie: 15, kierunek: 0, skutecznosc: 5, ocena: 15 },
  szczyt: { wiek: 0, poziom: 25, przyrost: 0, regularnosc: 25, forma: 15, doswiadczenie: 15, kierunek: 0, skutecznosc: 5, ocena: 15 },
  "": { wiek: 20, poziom: 20, przyrost: 0, regularnosc: 20, forma: 0, doswiadczenie: 15, kierunek: 5, skutecznosc: 5, ocena: 15 },
};
export function grupaWieku(wiek: number): GrupaWieku {
  return (["talent", "doswiadczony", "szczyt"] as const).find((g) => wiek >= GRUPY_WIEKU[g].od && wiek <= GRUPY_WIEKU[g].do) || "";
}
/** Tyle ostatnich kolejek klubu patrzymy przy formie; mniej niż MIN_KOLEJEK to za mało, żeby mówić o trendzie. */
export const KOLEJKI_FORMY = 10;
export const MIN_KOLEJEK = 6;
export const MINUTY_PELNEGO_WYSTEPU = 60;

const POZIOMY_SENIORSKIE = /^(Ekstraklasa|I liga|II liga|III liga|IV liga)$/i;
export function poziomSeniorski(liga: string): string {
  const p = poziomBezGrupy(liga);
  return POZIOMY_SENIORSKIE.test(p) ? p : "";
}

// JAKI POZIOM JEST DOBRY W DANYM WIEKU — na skali wag z Ustawień (Ekstraklasa 1, III liga 0,45,
// IV liga 0,33). Komplet punktów w IV lidze ma szesnastolatek, w III lidze siedemnastolatek,
// w Ekstraklasie każdy: im starszy zawodnik, tym wyżej musi grać, żeby być na sprzedaż.
const OCZEKIWANY_POZIOM: Record<number, number> = { 16: 0.33, 17: 0.42, 18: 0.5, 19: 0.6, 20: 0.7, 21: 0.8, 22: 0.9 };
export function oczekiwanyPoziom(wiek: number): number {
  return wiek <= 16 ? OCZEKIWANY_POZIOM[16] : (OCZEKIWANY_POZIOM[wiek] ?? 1);
}
// Ile minut WAŻONYCH poziomem powinien mieć za sobą zawodnik w tym wieku (cała kariera seniorska).
const OCZEKIWANY_KAPITAL: Record<number, number> = { 16: 300, 17: 500, 18: 800, 19: 1200, 20: 1700, 21: 2300, 22: 3000 };
export function oczekiwanyKapital(wiek: number): number {
  return wiek <= 16 ? OCZEKIWANY_KAPITAL[16] : (OCZEKIWANY_KAPITAL[wiek] ?? 3700);
}

export type DanePotencjalu = {
  wiek: number | null;
  pozycja: string;
  liga: string;
  minuty: number | null;
  gole: number | null;
  /** Najwięcej minut w tym klubie w tym sezonie — przybliżenie, ile w ogóle było do zagrania. */
  minutyLideraKlubu: number;
  /** POPRZEDNIE sezony, od najnowszego. */
  sezony: SezonKariery[];
  /** Średnia z raportów skautów w skali 1-6. */
  ocena: number | null;
  waga: (liga: string) => number | null;
  /** Minuty w kolejnych kolejkach klubu w tym sezonie, 0 = nie zagrał. Puste = nie znamy przebiegu. */
  kolejki?: number[];
  /** Mecze w seniorach w tym sezonie. */
  mecze?: number | null;
  /** Czy historia sezonów była już pobrana — bez niej „mało meczów" znaczy tylko „nie wiemy". */
  historiaPobrana?: boolean;
};

export type SkladnikPotencjalu = { nazwa: string; punkty: number; max: number; opis: string; brak?: boolean };
export type KlasaPotencjalu = "A" | "B" | "C";
export type WynikPotencjalu = {
  wynik: number;
  klasa: KlasaPotencjalu;
  grupa: string;
  szczytOd: number;
  szczytDo: number;
  lataDoSzczytu: number;
  skladniki: SkladnikPotencjalu[];
  braki: string[];
  grupaWieku: GrupaWieku;
  /** Grupy 21-24 i 25-28: próg 50 meczów w seniorach. */
  prog: "" | "spełniony" | "za mało meczów" | "brak danych";
  meczeSeniorskie: number;
};

export const KLASY: Record<KlasaPotencjalu, { nazwa: string; od: number }> = {
  A: { nazwa: "Priorytet", od: 75 },
  B: { nazwa: "Do monitorowania", od: 65 },
  C: { nazwa: "Do rozwoju", od: 0 },
};

const ogranicz = (x: number) => Math.max(0, Math.min(1, x));
const liczba = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

function punktyWieku(lata: number): number {
  if (lata <= 0) return 0.7;            // wchodzi w szczyt: gotowy, ale na odsprzedaż mało czasu
  if (lata <= LATA_PELNE) return 1;
  return Math.max(0.5, 1 - (lata - LATA_PELNE) * 0.15);   // bardzo młody: czas jest, ryzyko większe
}

const srednia = (t: number[]) => t.reduce((s, x) => s + x, 0) / t.length;

/** null = nie kwalifikuje się na listę (za stary, za młody, za mało gry, nie seniorzy, brak wieku). */
export function ocenPotencjal(d: DanePotencjalu): WynikPotencjalu | null {
  if (d.wiek == null || !Number.isFinite(d.wiek)) return null;
  const okno = oknoSzczytu(d.pozycja);
  if (d.wiek < WIEK_OD || d.wiek > GRUPY_WIEKU.szczyt.do) return null;
  const poziom = poziomSeniorski(d.liga);
  const waga = poziom ? d.waga(poziom) : null;
  if (!poziom || !waga) return null;

  const minuty = Number(d.minuty) || 0;
  const dawne = (d.sezony || []).filter((s) => s && poziomSeniorski(s.rozgrywki || "") && Number(s.minuty) > 0);
  const najlepszyDawny = dawne.reduce((m, s) => Math.max(m, Number(s.minuty) || 0), 0);
  if (minuty < MIN_MINUT_SEZONU && najlepszyDawny < MIN_MINUT_DAWNIEJ) return null;

  const grupa = grupaWieku(d.wiek), W = WAGI_GRUP[grupa], kolejki = d.kolejki || [];
  const skladniki: SkladnikPotencjalu[] = [];
  const braki: string[] = [];
  const dodaj = (nazwa: string, max: number, ulamek: number, opis: string) => {
    if (max) skladniki.push({ nazwa, max, punkty: +(ogranicz(ulamek) * max).toFixed(1), opis });
  };

  const pomin = (nazwa: string, max: number, czego: string) => {
    if (!max) return;
    skladniki.push({ nazwa, max, punkty: max / 2, opis: "brak danych, liczymy połowę", brak: true });
    if (czego) braki.push(czego);
  };

  const lata = okno.od - d.wiek;
  dodaj("Wiek", W.wiek, punktyWieku(lata), lata > 0
    ? `${d.wiek} l., szczyt na tej pozycji ok. ${okno.od}-${okno.do} l.`
    : `${d.wiek} l., najlepszy wiek na tej pozycji (${okno.od}-${okno.do} l.)`);

  dodaj("Poziom jak na wiek", W.poziom, waga / oczekiwanyPoziom(d.wiek), `${poziom} w wieku ${d.wiek} lat`);

  const doZagrania = Math.max(d.minutyLideraKlubu || 0, minuty, MIN_MINUT_SEZONU);
  // 90% minut lidera klubu to już pewne miejsce w składzie — nie wymagamy kompletu.
  dodaj("Regularność gry", W.regularnosc, minuty / doZagrania / 0.9,
    `${liczba(minuty)} min, ${Math.round((minuty / doZagrania) * 100)}% minut najczęściej grającego w klubie`);

  // PRZYROST MINUT: druga połowa rozegranych kolejek wobec pierwszej. Kto gra już prawie wszystko, nie ma
  // z czego rosnąć, więc trzyma co najmniej 0,8.
  if (kolejki.length >= MIN_KOLEJEK) {
    const pol = Math.floor(kolejki.length / 2);
    const wczesniej = srednia(kolejki.slice(0, pol)), teraz = srednia(kolejki.slice(-pol));
    dodaj("Przyrost minut", W.przyrost, Math.max(0.5 + (teraz - wczesniej) / 60, teraz >= 75 ? 0.8 : 0),
      `średnio ${Math.round(wczesniej)} → ${Math.round(teraz)} min na kolejkę w tym sezonie`);
    // FORMA bez ocen meczowych: nie wiemy, JAK grał, tylko czy trener stawia na niego tydzień w tydzień.
    const ostatnie = kolejki.slice(-KOLEJKI_FORMY);
    const pelne = ostatnie.filter((m) => m >= MINUTY_PELNEGO_WYSTEPU).length;
    dodaj("Stabilna forma", W.forma, pelne / ostatnie.length / 0.9,
      `co najmniej ${MINUTY_PELNEGO_WYSTEPU} min w ${pelne} z ${ostatnie.length} ostatnich kolejek`);
  } else {
    pomin("Przyrost minut", W.przyrost, "przebieg meczów");
    pomin("Stabilna forma", W.forma, "przebieg meczów");
  }

  if (dawne.length) {
    const kapital = minuty * waga
      + dawne.reduce((s, x) => s + (Number(x.minuty) || 0) * (d.waga(poziomSeniorski(x.rozgrywki || "")) || 0), 0);
    dodaj("Doświadczenie seniorskie", W.doswiadczenie, kapital / oczekiwanyKapital(d.wiek),
      `${liczba(kapital)} min ważonych poziomem, sezony wcześniejsze: ${dawne.length}`);
    const teraz = rangaPoziomu(d.liga), przedtem = rangaPoziomu(dawne[0].rozgrywki || "");
    dodaj("Kierunek kariery", W.kierunek, teraz < przedtem ? 1 : teraz === przedtem ? 0.5 : 0,
      `${poziomBezGrupy(dawne[0].rozgrywki || "")} → ${poziom}`);
  } else {
    pomin("Doświadczenie seniorskie", W.doswiadczenie, "historia sezonów");
    pomin("Kierunek kariery", W.kierunek, "");
  }

  if (d.gole != null && minuty >= MIN_MINUT_SEZONU && !/bramkarz/i.test(d.pozycja) && okno.grupa !== OKNO_NIEZNANE.grupa) {
    const s = skutecznoscNaPozycji(d.pozycja, Number(d.gole) || 0, minuty);
    dodaj("Skuteczność na pozycji", W.skutecznosc, (s.punkty + 0.5) / 1.5, s.opis);
  } else pomin("Skuteczność na pozycji", W.skutecznosc, "");

  if (d.ocena != null && d.ocena > 0) {
    // Skala raportu 1-6: trójka to poziom przeciętny, piątka to wyróżniający się.
    dodaj("Ocena skautów", W.ocena, (d.ocena - 2.5) / 2.5, `średnia z raportów ${d.ocena.toFixed(1).replace(".", ",")}`);
  } else pomin("Ocena skautów", W.ocena, "raport skauta");
  if (okno.grupa === OKNO_NIEZNANE.grupa) braki.push("pozycja");

  const wynik = Math.round(skladniki.reduce((s, x) => s + x.punkty, 0));
  const klasa: KlasaPotencjalu = wynik >= KLASY.A.od ? "A" : wynik >= KLASY.B.od ? "B" : "C";
  const meczeSeniorskie = (Number(d.mecze) || 0)
    + dawne.reduce((s, x) => s + (Number(x.wystepy ?? (x as any).mecze) || 0), 0);
  const prog = grupa !== "doswiadczony" && grupa !== "szczyt" ? "" : meczeSeniorskie >= MECZE_SENIORSKIE ? "spełniony"
    : d.historiaPobrana || dawne.length ? "za mało meczów" : "brak danych";
  return { grupaWieku: grupa, prog, meczeSeniorskie, wynik, klasa, grupa: okno.grupa, szczytOd: okno.od, szczytDo: okno.do, lataDoSzczytu: Math.max(0, lata), skladniki, braki };
}
