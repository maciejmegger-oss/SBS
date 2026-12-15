// CENY ANALIZY INDYWIDUALNEJ NA STRONIE.
//
// CO SIĘ TU ZMIENIŁO (15.12.2026) i dlaczego: strona przestała pokazywać kwoty PAKIETÓW.
// Zgłoszenie brzmiało: „usuń ze strony cennik, tak, żebyśmy mogli składać oferty współpracy
// klubom w Polsce". Publiczna kwota przy pakiecie zamyka rozmowę, zanim się zacznie — klub
// widzi liczbę i albo odpada, albo oczekuje dokładnie jej, a współpraca z Ekstraklasą wygląda
// inaczej niż z trzecioligowcem. Teraz karty pakietów stoją bez kwot, a cenę ustala się
// w rozmowie.
//
// ZNIKNĄŁ TEŻ PRZEŁĄCZNIK OKRESU (kwartał / półrocze / sezon). Bez kwot nie miał czego
// przełączać — zostałby rządek przycisków, które nic nie robią.
//
// Same stawki NIE zostały skasowane: siedzą dalej w src/site/cennik.ts i są punktem wyjścia
// do oferty. Gdyby cennik miał kiedyś wrócić na stronę, wraca się tu, a nie odtwarza stawki
// od zera.
//
// Zostaje ANALIZA INDYWIDUALNA — to drugi, osobny rynek: nie klub kupujący bazę, tylko
// zawodnik albo rodzic kupujący ocenę jednego chłopaka. Tam kwota przy karcie jest na miejscu,
// bo to usługa jednorazowa o stałej cenie, a nie przedmiot negocjacji.

import { cenaUslugi } from './cennik';

// Wstawienie kwot do kart analizy. Wołane przez przełącznik języka, bo język rozstrzyga
// o walucie: polski czyta ceny w złotych, pozostałe w euro.
export function odswiezCenyAnaliz(jezyk: string): void {
  document.querySelectorAll<HTMLElement>('[data-usluga]').forEach((el) => {
    el.textContent = cenaUslugi(el.dataset.usluga || '', jezyk);
  });
}
