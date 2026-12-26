// UZUPEŁNIANIE ROCZNIKÓW Z KADR NA 90MINUT — samo dopasowanie, bez sieci i bez ekranu.
//
// Zła data urodzenia jest gorsza niż jej brak: braku nikt nie użyje, a błędna po cichu przestawia
// wiek, młodzieżowca i całą listę „Potencjał". Dlatego do zapisu idą WYŁĄCZNIE trafienia pewne:
// ten sam klub, to samo imię i nazwisko, jeden kandydat. Cała reszta trafia na listę do decyzji
// człowieka. Test: scripts/test-roczniki.mjs.

export type WpisKadry = { id: string; nazwa: string; data: string };
export type KadraKlubu = { nazwa: string; poziom: string; zawodnicy: WpisKadry[] };
export type Karta = { id: string; imie: string; nazwisko: string; klubId: string; klub: string; poziom: string;
  rocznik: string; m90Id?: string };
export type Trafienie = { karta: Karta; wpis: WpisKadry; klub90: string; powod: string };

const LITERY: Record<string, string> = { ł: 'l', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i' };
export function slowaNazwy(tekst: string): string[] {
  return String(tekst || '').toLowerCase().replace(/[łøđðþßæœı]/g, c => LITERY[c])
    .normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).sort();
}
const klucz = (tekst: string) => slowaNazwy(tekst).join(' ');
const nazwaKarty = (k: Karta) => `${k.imie || ''} ${k.nazwisko || ''}`;

// „Jan Maria Kowalski" i „Jan Kowalski": krótsza nazwa cała mieści się w dłuższej, min. dwa słowa.
function zawieraSie(a: string[], b: string[]): boolean {
  const [krotsza, dluzsza] = a.length <= b.length ? [a, b] : [b, a];
  return krotsza.length >= 2 && krotsza.every(s => s.length > 1 && dluzsza.includes(s));
}
function jednaLiteraRoznicy(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1)
    : a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
// Podobne, ale nie takie same: jedno słowo wspólne, a drugie różni się literą albo jest inicjałem.
function podobne(a: string[], b: string[]): boolean {
  const wspolne = a.filter(s => s.length >= 3 && b.includes(s));
  if (!wspolne.length) return false;
  const ra = a.filter(s => !wspolne.includes(s)), rb = b.filter(s => !wspolne.includes(s));
  return ra.some(x => rb.some(y => (x.length === 1 || y.length === 1) ? x[0] === y[0]
    : Math.min(x.length, y.length) >= 4 && jednaLiteraRoznicy(x, y)));
}

const rok = (w: WpisKadry) => String(w.data || '').slice(0, 4);

/** Które kluby z 90minut to nasze kluby. Dokładna nazwa przed luźną; przy kilku trafieniach — żaden. */
export function polaczKluby(nasze: { id: string; nazwa: string; poziom: string }[], kadry: KadraKlubu[],
  tenSam: (a: string, b: string) => boolean): Map<string, KadraKlubu> {
  const mapa = new Map<string, KadraKlubu>();
  nasze.forEach(k => {
    const zPoziomu = kadry.filter(x => x.poziom === k.poziom);
    const dokladne = zPoziomu.filter(x => klucz(x.nazwa) === klucz(k.nazwa));
    const trafione = dokladne.length ? dokladne : zPoziomu.filter(x => tenSam(x.nazwa, k.nazwa));
    if (trafione.length === 1) mapa.set(k.id, trafione[0]);
  });
  return mapa;
}

/**
 * karty: WSZYSTKIE kartoteki z badanych klubów (także z rocznikiem — bez nich nie widać imienników).
 * Uzupełniamy tylko te bez rocznika. Zakres wieku odsiewa oczywiste pomyłki serwisu.
 */
export function dopasujRoczniki(karty: Karta[], kadry: KadraKlubu[], klubNa90: Map<string, KadraKlubu>, rokTeraz: number) {
  const pewne: Trafienie[] = [], niepewne: Trafienie[] = [], bez: Karta[] = [];
  const dobraData = (w: WpisKadry) => /^\d{4}-\d{2}-\d{2}$/.test(w.data) && rokTeraz - Number(rok(w)) >= 14 && rokTeraz - Number(rok(w)) <= 48;

  const wszedzie = new Map<string, { w: WpisKadry; klub: string }[]>();
  kadry.forEach(k => k.zawodnicy.filter(dobraData).forEach(w => {
    const n = klucz(w.nazwa), lista = wszedzie.get(n) || [];
    if (!lista.some(x => x.w.id === w.id)) lista.push({ w, klub: k.nazwa });
    wszedzie.set(n, lista);
  }));
  const wKlubie = new Map<string, Karta[]>();
  karty.forEach(k => { const l = wKlubie.get(k.klubId) || []; l.push(k); wKlubie.set(k.klubId, l); });

  karty.filter(k => !k.rocznik).forEach(karta => {
    const slowa = slowaNazwy(nazwaKarty(karta)), pelny = slowa.join(' ');
    const kadra = klubNa90.get(karta.klubId);
    // Kandydatów szukamy w CAŁEJ kadrze, także wśród wpisów bez daty: imiennik bez daty też jest imiennikiem.
    const wszyscy = kadra ? kadra.zawodnicy : [];
    let kandydaci = wszyscy.filter(w => klucz(w.nazwa) === pelny);
    if (!kandydaci.length) kandydaci = wszyscy.filter(w => zawieraSie(slowa, slowaNazwy(w.nazwa)));

    if (kandydaci.length && slowa.length >= 2) {
      const zData = kandydaci.filter(dobraData);
      if (!zData.length) { bez.push(karta); return; }
      const dodaj = (powod: string) => zData.forEach(wpis => niepewne.push({ karta, wpis, klub90: kadra!.nazwa, powod }));
      if (kandydaci.length > 1) { dodaj('dwóch zawodników o tym nazwisku w kadrze'); return; }
      const wpis = zData[0], slowaWpisu = slowaNazwy(wpis.nazwa);
      const imiennicy = (wKlubie.get(karta.klubId) || []).filter(k => k.id !== karta.id
        && (klucz(nazwaKarty(k)) === slowaWpisu.join(' ') || zawieraSie(slowaNazwy(nazwaKarty(k)), slowaWpisu)));
      if (imiennicy.some(k => k.rocznik !== rok(wpis))) { dodaj('druga kartoteka o tym nazwisku w klubie'); return; }
      if (karta.m90Id && karta.m90Id !== wpis.id) { dodaj('w kartotece jest inny profil z 90minut'); return; }
      pewne.push({ karta, wpis, klub90: kadra!.nazwa, powod: '' });
      return;
    }

    const bliscy = wszyscy.filter(w => dobraData(w) && podobne(slowa, slowaNazwy(w.nazwa)));
    if (bliscy.length) {
      bliscy.forEach(wpis => niepewne.push({ karta, wpis, klub90: kadra!.nazwa, powod: 'inna pisownia nazwiska' }));
      return;
    }
    const gdzieIndziej = slowa.length >= 2 ? wszedzie.get(pelny) || [] : [];
    if (gdzieIndziej.length) {
      gdzieIndziej.forEach(x => niepewne.push({ karta, wpis: x.w, klub90: x.klub, powod: 'inny klub na 90minut' }));
      return;
    }
    bez.push(karta);
  });

  // ROCZNIK WPISANY, ALE INNY NIŻ NA 90MINUT. Te same ostre warunki co przy pewnych; przy imienniku
  // w klubie albo innym profilu milczymy, bo różnica może znaczyć po prostu inną osobę.
  const rozne: Trafienie[] = [];
  karty.filter(k => k.rocznik).forEach(karta => {
    const kadra = klubNa90.get(karta.klubId), slowa = slowaNazwy(nazwaKarty(karta));
    if (!kadra || slowa.length < 2) return;
    let kandydaci = kadra.zawodnicy.filter(w => klucz(w.nazwa) === slowa.join(' '));
    if (!kandydaci.length) kandydaci = kadra.zawodnicy.filter(w => zawieraSie(slowa, slowaNazwy(w.nazwa)));
    const wpis = kandydaci[0];
    if (kandydaci.length !== 1 || !dobraData(wpis) || rok(wpis) === karta.rocznik) return;
    if (karta.m90Id && karta.m90Id !== wpis.id) return;
    const slowaWpisu = slowaNazwy(wpis.nazwa);
    if ((wKlubie.get(karta.klubId) || []).some(k => k.id !== karta.id && k.rocznik !== karta.rocznik
      && (klucz(nazwaKarty(k)) === slowaWpisu.join(' ') || zawieraSie(slowaNazwy(nazwaKarty(k)), slowaWpisu)))) return;
    rozne.push({ karta, wpis, klub90: kadra.nazwa, powod: '' });
  });
  return { pewne, niepewne, bez, rozne };
}
