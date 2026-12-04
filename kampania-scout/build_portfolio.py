#!/usr/bin/env python3
"""Buduje Portfolio_Maciej_Megger_{EN,PL}.html (A4) – PDF renderuje render_portfolio.mjs."""
import sys

NAVY = "#0b172f"
GOLD = "#c9a24a"

TXT = {
 "role": ("Sporting Director · UEFA A Licensed Coach", "Dyrektor sportowy · Trener UEFA A"),
 "role2": ("Player Scouting and Analysis", "Skauting i analiza zawodników"),
 "founder": ("Founder of ELLITE-SPORTS · Scout Base System", "Założyciel ELLITE-SPORTS · Scout Base System"),
 "k1": ("years in Polish football", "lat w polskiej piłce"),
 "k2": ("PLN secured for K.S. Wda Świecie", "zł pozyskanych dla K.S. Wda Świecie"),
 "k3": ("academy players to the first team (Lechia U19)", "wychowanków do I zespołu (Lechia U19)"),
 "k4": ("player profiles in my own platform", "profili zawodników we własnej platformie"),
 "portfolio": ("PORTFOLIO", "PORTFOLIO"),
 "profile_h": ("Profile", "Profil"),
 "profile": (
  "Sporting director and UEFA A licensed coach with 12+ years in Polish football – from academy football and the Central Junior League, through III liga, to scouting for an Ekstraklasa club. I combine a coach’s eye, club-management experience and my own tooling to identify talent, develop it and move it up – a III liga player sold for cash to an Ekstraklasa club is the proof.",
  "Dyrektor sportowy i trener z licencją UEFA A, 12+ lat w polskiej piłce – od akademii i Centralnej Ligi Juniorów, przez III ligę, po skauting w klubie Ekstraklasy. Łączę oko trenera, doświadczenie w zarządzaniu klubem i własne narzędzia, by znajdować talenty, rozwijać je i przesuwać wyżej – dowodem jest zawodnik z III ligi sprzedany za gotówkę do klubu Ekstraklasy."),
 "career_h": ("Career path", "Ścieżka kariery"),
 "certs_h": ("Licences and certification", "Licencje i certyfikaty"),
 "certs": (
  ["UEFA A coaching licence", "Football Scout certification (IPSO)", "PZPN Silver Academy Certification – obtained and retained at two clubs (Zawisza Bydgoszcz, Wda Świecie)"],
  ["Licencja trenerska UEFA A", "Certyfikat skauta piłkarskiego (IPSO)", "Srebrny certyfikat akademii PZPN – uzyskany i utrzymany w dwóch klubach (Zawisza Bydgoszcz, Wda Świecie)"]),
 "wda_h": ("Sporting Director and Head Coach", "Dyrektor sportowy i I trener"),
 "wda_tag": ("K.S. WDA ŚWIECIE · 2024 – 2026", "K.S. WDA ŚWIECIE · 2024 – 2026"),
 "wda_l": (
  ["<b>Silver level</b> in the PZPN academy certification (2025); certificate retained for 2026",
   "<b>PLN 813,000 secured</b> in total: Pro Junior System win in III liga (<b>PLN 400,000</b>), “KlubPRO” programme (<b>PLN 300,000</b>) and other funding (<b>PLN 113,000</b>)",
   "Kept the newly promoted senior team in <b>III liga, group II</b> (2025)",
   "<b>Cash transfer</b> of a player from III liga to Ekstraklasa"],
  ["<b>Srebrny poziom</b> certyfikacji akademii PZPN (2025); certyfikat utrzymany na rok 2026",
   "<b>Pozyskane środki 813 000 zł</b>: wygrany Pro Junior System w III lidze (<b>400 000 zł</b>), program „KlubPRO” MSPiR (<b>300 000 zł</b>) oraz inne środki (<b>113 000 zł</b>)",
   "Utrzymanie beniaminka w <b>III lidze, grupa II</b> (2025)",
   "<b>Transfer gotówkowy</b> zawodnika z III ligi do Ekstraklasy"]),
 "wda_s1": ("secured for the club", "pozyskane dla klubu"),
 "wda_s2": ("PZPN Silver certificate", "srebrny certyfikat PZPN"),
 "acad_h": ("Academy and youth promotion", "Akademia i promocja młodzieży"),
 "acad_l": (
  ["Built a <b>second team at A-klasa level</b> and kept it in the league as the youngest squad",
   "<b>Trials</b> for the most talented players at RKS Raków Częstochowa Academy, Zagłębie Lubin and Legia Warsaw",
   "<b>Training camp for 100 academy players</b> in Opalenica (2025 and 2026)",
   "Club projects and events: “Lato z Mondi” Football Camp 2025, Football Pre-school"],
  ["Zbudowanie <b>drugiego zespołu na poziomie A-klasy</b> i utrzymanie go w lidze najmłodszym składem",
   "<b>Testy szkoleniowe</b> najzdolniejszych zawodników: Akademia RKS Raków Częstochowa, Zagłębie Lubin, Legia Warszawa",
   "<b>Zgrupowanie dla 100 zawodników</b> akademii w Opalenicy (2025 i 2026)",
   "Projekty i wydarzenia klubowe: Football Camp „Lato z Mondi” 2025, przedszkole piłkarskie"]),
 "a_s1": ("players at the camp", "zawodników na zgrupowaniu"),
 "a_s2": ("Ekstraklasa clubs – trials for youth", "kluby Ekstraklasy – testy młodzieży"),
 "kub_tag": ("K.S. WDA ŚWIECIE · TRANSFER", "K.S. WDA ŚWIECIE · TRANSFER"),
 "kub_h": ("From III liga to Ekstraklasa", "Z III ligi do Ekstraklasy"),
 "kub_l": (
  ["<b>Oskar Kubiak</b> – cash transfer from K.S. Wda Świecie (III liga) to <b>Arka Gdynia</b> (Ekstraklasa), 2025",
   "Loan to Sokół Kleczew (II liga)",
   "A player found, developed and sold from outside the Ekstraklasa spotlight – exactly the pathway I want to repeat with your agency."],
  ["<b>Oskar Kubiak</b> – transfer gotówkowy z K.S. Wda Świecie (III liga) do <b>Arki Gdynia</b> (Ekstraklasa), 2025",
   "Wypożyczenie do Sokoła Kleczew (II liga)",
   "Zawodnik znaleziony, rozwinięty i sprzedany spoza światła reflektorów Ekstraklasy – dokładnie ta ścieżka, którą chcę powtarzać z Państwa agencją."]),
 "kub_s": ("cash transfer", "transfer gotówkowy"),
 "lechia_tag": ("LECHIA GDAŃSK · 2023 – 2024", "LECHIA GDAŃSK · 2023 – 2024"),
 "lechia_h": ("U19 Head Coach", "Pierwszy trener U19"),
 "lechia_tl": (
  [("2024", "U19 Head Coach – <b>promotion to the Central Junior League U19</b>"),
   ("2023", "U19 Head Coach, regional league – <b>promotion to the macro-regional league</b>"),
   ("2023", "Assistant to coach Marek Zieńczuk, Central Junior League U19")],
  [("2024", "I trener U19 – <b>awans do Centralnej Ligi Juniorów U19</b>"),
   ("2023", "I trener U19, liga wojewódzka – <b>awans do ligi makroregionalnej</b>"),
   ("2023", "Asystent trenera Marka Zieńczuka, Centralna Liga Juniorów U19")]),
 "lechia_l": (
  ["<b>Six players introduced to the first team:</b> Adam Kardaś, Bartosz Borkowski, Marcel Bajko, Bartosz Brzęk, Bartosz Szczepankiewicz, Kacper Gutowski",
   "Built the <b>game model</b> for the U19 team",
   "<b>Own training programme for heading</b> – the only one of its kind in Poland",
   "Full documentation of player development monitoring",
   "Training sessions on individual technique and tactics in line with the game model"],
  ["<b>Sześciu zawodników wprowadzonych do I zespołu:</b> Adam Kardaś, Bartosz Borkowski, Marcel Bajko, Bartosz Brzęk, Bartosz Szczepankiewicz, Kacper Gutowski",
   "Zbudowanie <b>modelu gry</b> zespołu U19",
   "<b>Autorski program gry głową</b> – jedyny taki w Polsce",
   "Prowadzenie pełnej dokumentacji monitoringu rozwoju zawodników",
   "Jednostki treningowe z techniki indywidualnej i taktyki zgodnej z modelem gry"]),
 "l_s1": ("players to the first team", "zawodników do I zespołu"),
 "l_s2": ("promotion in 2024", "awans w 2024"),
 "zaw_tag": ("SP ZAWISZA BYDGOSZCZ · 2020 – 2022", "SP ZAWISZA BYDGOSZCZ · 2020 – 2022"),
 "zaw_h": ("Director of Coach and Player Development", "Dyrektor ds. rozwoju trenerów i zawodników"),
 "zaw_l1": (
  ["Senior team <b>promoted to III liga</b> (national level)",
   "Promotion to the <b>Central Junior League U15</b> and staying up",
   "Complete age-group pathway <b>from the youngest players to U19</b>",
   "Club <b>returned to PZPN certification</b> at Silver Star level",
   "Own training programme and implementation of the working system – rated <b>30/37 points</b>, average monitoring-visit score <b>75–86%</b>"],
  ["<b>Awans seniorów do III ligi</b> (poziom centralny)",
   "Awans do <b>Centralnej Ligi Juniorów U15</b> i utrzymanie",
   "Pełna <b>drabinka szkoleniowa od skrzata do juniora starszego</b>",
   "<b>Powrót klubu do certyfikacji PZPN</b> na poziomie srebrnej gwiazdki",
   "Autorski program szkolenia i wdrożenie systemu pracy – ocena <b>30/37 pkt</b>, średnia wizytacji trenerów monitorujących <b>75–86%</b>"]),
 "zaw_l2": (
  ["Youth players in the III liga senior team – <b>professional contracts</b>",
   "Set up the first <b>sports class</b> at the SMS high school",
   "Individual development project <b>“ZawiszaPRO”</b>",
   "Regular call-ups to regional (KPZPN) squads",
   "Programme for the youngest – Zawisza Pre-school",
   "<b>“Mega camp”</b> in Gniewino (Hotel Mistral) for about 200 boys and girls",
   "Workshop and training conferences for coaches"],
  ["Młodzieżowcy w zespole III ligi – <b>kontrakty profesjonalne</b>",
   "Utworzenie pierwszej <b>klasy sportowej</b> LO SMS",
   "Projekt indywidualnego rozwoju <b>„ZawiszaPRO”</b>",
   "Regularne powołania do kadr wojewódzkich KPZPN",
   "Program dla najmłodszych – przedszkole Zawiszy",
   "<b>„Mega zgrupowanie”</b> w Gniewinie (Hotel Mistral) dla ok. 200 zawodników i zawodniczek",
   "Konferencje szkoleniowo-warsztatowe dla trenerów"]),
 "z_s1": ("PZPN programme rating", "ocena programu PZPN"),
 "z_s2": ("players at the camp", "zawodników na zgrupowaniu"),
 "z_s3": ("III liga promotion", "awans do III ligi"),
 "rak_tag": ("RKS RAKÓW CZĘSTOCHOWA · 2018 – 2020", "RKS RAKÓW CZĘSTOCHOWA · 2018 – 2020"),
 "rak_h": ("Academy and Raków II (IV liga, Silesia)", "Akademia i Raków II (IV liga śląska)"),
 "rak_l": (
  ["Built the <b>academy structures</b> and the training model",
   "Own training project for <b>centre-backs</b>",
   "Kept the senior team in <b>IV liga</b>",
   "<b>Two wins in the Pro Junior System</b>",
   "Polish Cup <b>finals</b> at CZZPN and ŚZPN level",
   "Youth players introduced to Ekstraklasa and I liga: <b>Kacper Trelowski, Oskar Krzyżak, Jakub Budnicki</b>"],
  ["Budowa <b>struktur akademii</b> i modelu szkolenia",
   "Autorski projekt gry <b>środkowych obrońców</b>",
   "Utrzymanie zespołu w <b>IV lidze</b> na poziomie seniorskim",
   "<b>Dwukrotne wygranie Pro Junior System</b>",
   "<b>Finały</b> Pucharu Polski na szczeblu CZZPN i ŚZPN",
   "Wprowadzenie młodzieżowców do Ekstraklasy i I ligi: <b>Kacper Trelowski, Oskar Krzyżak, Jakub Budnicki</b>"]),
 "early_h": ("Earlier experience", "Wcześniejsze doświadczenie"),
 "early": (
  [("KKS Lech Poznań", "U19 coaching staff (CLJ), 2015–2018", "lech"),
   ("PZPN", "Analyst, Poland U18 National Team, 2017–2018", "pzpn"),
   ("Middlesbrough F.C.", "Regional Scout · IPSO certified", "boro"),
   ("MKS Chojniczanka II", "Head Coach, 2018", "chojnice")],
  [("KKS Lech Poznań", "Sztab U19 (CLJ), 2015–2018", "lech"),
   ("PZPN", "Analityk reprezentacji Polski U18, 2017–2018", "pzpn"),
   ("Middlesbrough F.C.", "Regional Scout · certyfikat IPSO", "boro"),
   ("MKS Chojniczanka II", "I trener, 2018", "chojnice")]),
 "grad_tag": ("ACADEMY GRADUATES", "WYCHOWANKOWIE"),
 "grad_h": ("Players at national level and abroad", "Zawodnicy na poziomie krajowym i za granicą"),
 "grad_p": (
  "Players from the academies and teams where I worked, today at clubs in Poland and abroad. Current clubs and market values according to Transfermarkt.",
  "Zawodnicy z akademii i zespołów, w których pracowałem, dziś w klubach w Polsce i za granicą. Aktualne kluby i wartości rynkowe wg Transfermarkt."),
 "sbs_tag": ("OWN PLATFORM", "WŁASNA PLATFORMA"),
 "sbs_h": ("Scout Base System by ELLITE-SPORTS", "Scout Base System – ELLITE-SPORTS"),
 "sbs_p": (
  "A scouting platform I built for the Polish market. It takes a scout from the fixture list to a report, a rating and a club decision – in one place. Every recommendation comes with a traceable history.",
  "Platforma skautingowa, którą zbudowałem dla polskiego rynku. Prowadzi skauta od terminarza do raportu, oceny i decyzji klubu – w jednym miejscu. Każda rekomendacja ma udokumentowaną historię."),
 "sbs_cards": (
  [("Player database", "~16,000 profiles: position, birth date, club, season stats, video, observation history."),
   ("Standard match report", "One template – technique, tactics, physical, mentality, potential – so players can be compared. PDF export."),
   ("Observation planning", "Fixtures, scout assignments, observation goals and a list of players to check."),
   ("Monitoring & ranking", "Players followed over time – form, development, comparison within an age group."),
   ("Mobile match-day panel", "Event capture from the stand, also without signal; data syncs when back online."),
   ("Scout Transfer pathway", "Recommendation → trial → committee opinion → status of talks.")],
  [("Baza zawodników", "~16 000 profili: pozycja, data urodzenia, klub, statystyki, wideo, historia obserwacji."),
   ("Standardowy raport meczowy", "Jeden szablon – technika, taktyka, motoryka, mentalność, potencjał – by porównywać zawodników. Eksport PDF."),
   ("Planowanie obserwacji", "Terminarz, przydział skautów, cele obserwacji i lista zawodników do sprawdzenia."),
   ("Monitoring i ranking", "Zawodnicy śledzeni w czasie – forma, rozwój, porównanie w roczniku."),
   ("Panel meczowy mobilny", "Zapis zdarzeń z trybun, także bez zasięgu; synchronizacja po powrocie do sieci."),
   ("Ścieżka Scout Transfer", "Rekomendacja → testy → opinia komisji → status rozmów.")]),
 "offer_h": ("How I can support an agency", "Jak mogę wspierać agencję"),
 "offer": (
  ["<b>Polish market coverage:</b> live observations in the Central Junior League, Pro Junior System, III liga and academies",
   "<b>Structured reports</b> in one format with a clear recommendation and follow-up observations",
   "<b>Shortlists</b> of Polish players by position and age group (birth year 2013 → senior)",
   "<b>Context:</b> background on the player’s club, coach and decision-makers – from the inside",
   "<b>Freelance or commission-based cooperation</b>, starting with a short pilot"],
  ["<b>Pokrycie polskiego rynku:</b> obserwacje na żywo w CLJ, Pro Junior System, III lidze i akademiach",
   "<b>Ustrukturyzowane raporty</b> w jednym formacie, z jasną rekomendacją i obserwacjami uzupełniającymi",
   "<b>Shortlisty</b> polskich zawodników wg pozycji i rocznika (2013 → seniorzy)",
   "<b>Kontekst:</b> informacje o klubie, trenerze i decydentach – od środka",
   "<b>Współpraca freelance lub prowizyjna</b>, na start krótki pilotaż"]),
 "contact_h": ("Contact", "Kontakt"),
 "contact_p": ("Let’s talk about a short pilot.", "Porozmawiajmy o krótkim pilotażu."),
 "poland": ("Bydgoszcz, Poland", "Bydgoszcz, Polska"),
}

CAREER = {
 "en": [("2021 – present", "Founder", "ELLITE-SPORTS"),
        ("2026 (to 30.06)", "Regional Scout", "Widzew Łódź S.A. (Ekstraklasa)"),
        ("2024 – 2026", "Sporting Director / Head Coach", "K.S. Wda Świecie (III liga)"),
        ("2023 – 2024", "U19 Head Coach", "Lechia Gdańsk S.A. (Central Junior League)"),
        ("2020 – 2022", "Director of Coach and Player Development", "SP Zawisza Bydgoszcz"),
        ("2018 – 2020", "Assistant Coach / Sports School Teacher", "RKS Raków Częstochowa II (IV liga)"),
        ("2018", "Head Coach", "MKS Chojniczanka II"),
        ("2017 – 2018", "Regional Scout / Analyst, Poland U18 National Team", "Middlesbrough F.C. / PZPN"),
        ("2015 – 2018", "Assistant Coach, U19 staff", "KKS Lech Poznań (Central Junior League)"),
        ("2012 – 2015", "Head Coach", "Piotr Reiss Football Academy"),
        ("2010 – 2011", "Head Coach", "Robertsfors IF (Sweden)")],
 "pl": [("2021 – obecnie", "Założyciel", "ELLITE-SPORTS"),
        ("2026 (do 30.06)", "Skaut regionalny", "Widzew Łódź S.A. (Ekstraklasa)"),
        ("2024 – 2026", "Dyrektor sportowy / I trener", "K.S. Wda Świecie (III liga)"),
        ("2023 – 2024", "I trener U19", "Lechia Gdańsk S.A. (Centralna Liga Juniorów)"),
        ("2020 – 2022", "Dyrektor ds. rozwoju trenerów i zawodników", "SP Zawisza Bydgoszcz"),
        ("2018 – 2020", "Asystent trenera / nauczyciel SMS", "RKS Raków Częstochowa II (IV liga)"),
        ("2018", "I trener", "MKS Chojniczanka II"),
        ("2017 – 2018", "Skaut regionalny / analityk, reprezentacja Polski U18", "Middlesbrough F.C. / PZPN"),
        ("2015 – 2018", "Asystent trenera, sztab U19", "KKS Lech Poznań (Centralna Liga Juniorów)"),
        ("2012 – 2015", "I trener", "Piotr Reiss Football Academy"),
        ("2010 – 2011", "I trener", "Robertsfors IF (Szwecja)")],
}
# poprawka nazwy klubu szwedzkiego: oryginał w portfolio użytkownika = "Robertörsf OK"
for k in CAREER:
    CAREER[k][-1] = (CAREER[k][-1][0], CAREER[k][-1][1],
                     "Robertsfors IK (Sweden)" if k == "en" else "Robertsfors IK (Szwecja)")

GRADS = [("Jakub Moder", "Feyenoord Rotterdam", "€10m"), ("Michał Skóraś", "KAA Gent", "€4m"),
         ("Bartosz Mrozek", "Lech Poznań", "€2.8m"), ("Tymoteusz Puchacz", "Sabah FK", "€1.5m"),
         ("Mateusz Skrzypczak", "Lech Poznań", "€1.5m"), ("Kacper Trelowski", "RKS Raków Częstochowa", "€700k"),
         ("Kacper Chodyna", "Legia Warsaw", "€400k"),
         ("Kamil Jóźwiak", "Jagiellonia Białystok", "€400k"), ("Jakub Budnicki", "Polonia Warsaw", "€300k"),
         ("Serafin Szota", "Arka Gdynia", "€250k"), ("Patryk Janasik", "Polonia Warsaw", "€250k"),
         ("Dawid Kurminowski", "Kalamata FC (Greece)", "€230k"), ("Oskar Krzyżak", "Polonia Bytom", "€200k"),
         ("Paweł Tupaj", "Chrobry Głogów", "€200k"), ("Marek Mróz", "Polonia Warsaw", "€150k"),
         ("Bartosz Szczepankiewicz", "Lechia Gdańsk", ""), ("Kacper Trelowski", "RKS Raków Częstochowa", "€700k")]

CSS = f"""
@page {{ size: 210mm 297mm; margin: 0 }}
*{{box-sizing:border-box;margin:0;padding:0}}
html{{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
body{{font-family:Inter,Carlito,Arial,sans-serif;color:#1c2540;font-size:10.8pt;line-height:1.45}}
.page{{width:210mm;height:297mm;position:relative;overflow:hidden;page-break-after:always;background:#fff;padding:16mm 16mm 18mm}}
.page:last-child{{page-break-after:auto}}
.dark{{background:{NAVY};color:#fff}}
.tag{{font-size:9pt;letter-spacing:.16em;color:{GOLD};font-weight:600;text-transform:uppercase}}
h1{{font-size:38pt;line-height:1.02;letter-spacing:.01em}}
h2{{font-size:25pt;line-height:1.15;color:{NAVY};margin:2mm 0 4mm;font-weight:700}}
h3{{font-size:14pt;color:{NAVY};margin:8mm 0 3.5mm;padding-bottom:1.2mm;border-bottom:1.2px solid {GOLD}}}
.rule{{height:1.4px;background:{GOLD};margin:0 0 5mm}}
p{{margin-bottom:2.5mm}}
ul.b{{list-style:none}}
ul.b li{{position:relative;padding-left:5mm;margin-bottom:3.2mm}}
ul.b li:before{{content:"";position:absolute;left:0;top:.55em;width:5px;height:5px;background:{GOLD};border-radius:50%}}
.foot{{position:absolute;left:16mm;right:16mm;bottom:8mm;display:flex;justify-content:space-between;font-size:8pt;color:#8a93a8;border-top:1px solid #e3e6ee;padding-top:2mm}}
.dark .foot{{color:#8e9bb8;border-color:#22345c}}
.stats{{display:flex;gap:4mm;margin:5mm 0}}
.stat{{flex:1;background:{NAVY};color:#fff;border-radius:2mm;padding:4.5mm 4.5mm;border-left:3px solid {GOLD}}}
.stat b{{display:block;font-size:21pt;color:{GOLD};line-height:1.1}}
.stat span{{font-size:9pt;color:#cdd5e6;line-height:1.25;display:block;margin-top:1mm}}
.ph{{border-radius:2.5mm;overflow:hidden;background:{NAVY};position:relative}}
.ph img{{width:100%;height:100%;object-fit:cover;display:block}}
.ph.c{{border-radius:50%;border:2px solid {GOLD}}}
.cap{{font-size:8.5pt;color:#7b86a0;margin-top:1mm}}
table.t{{width:100%;border-collapse:collapse;font-size:9.8pt}}
table.t td{{padding:1.8mm 2mm;border-bottom:1px solid #e6e9f1;vertical-align:top}}
table.t td:first-child{{color:{GOLD};font-weight:700;white-space:nowrap;width:30mm;filter:brightness(.82)}}
table.t td:nth-child(2){{font-weight:600;color:{NAVY}}}
.row{{display:flex;gap:6mm}}
.col{{flex:1}}
.tl{{border-left:2px solid {GOLD};padding-left:4mm;margin:2mm 0 4mm}}
.tl div{{margin-bottom:2mm}}
.tl{{font-size:11pt}}.tl i{{font-style:normal;color:{GOLD};font-weight:700;filter:brightness(.82);margin-right:2mm}}
.cards{{display:grid;grid-template-columns:1fr 1fr;gap:3mm}}
.card{{border:1px solid #dde2ee;border-radius:2mm;padding:5mm 4.5mm;border-top:2px solid {GOLD}}}
.card b{{display:block;color:{NAVY};margin-bottom:1mm;font-size:11.5pt}}
.card span{{font-size:10pt;color:#4a556f}}
.gr{{display:grid;grid-template-columns:1fr 1fr 1fr;gap:3mm;margin-top:4mm}}
.g{{background:{NAVY};color:#fff;border-radius:2mm;padding:4mm;border-top:2px solid {GOLD};min-height:30mm}}
.g b{{display:block;font-size:12pt}}
.g span{{display:block;font-size:9.5pt;color:#aebad3;margin-top:.5mm}}
.g em{{display:block;font-style:normal;color:{GOLD};font-weight:700;font-size:17pt;margin-top:3mm}}
.mini{{display:grid;grid-template-columns:1fr 1fr;gap:4mm}}
.mini .ph{{height:44mm}}
.mini .nm{{font-weight:700;color:{NAVY};font-size:9pt;margin-top:1.5mm}}
.mini .ds{{font-size:8pt;color:#5a6580}}
"""

def build(i, lang):
    L = lambda k: TXT[k][i]
    def foot(n):
        return f'<div class="foot"><span>MACIEJ MEGGER · {L("portfolio")}</span><span>{n}</span></div>'
    def stats(*pairs):
        return '<div class="stats">' + "".join(f'<div class="stat"><b>{a}</b><span>{b}</span></div>' for a, b in pairs) + '</div>'
    def ul(items): return '<ul class="b">' + "".join(f"<li>{x}</li>" for x in items) + "</ul>"
    def ph(src, h, cls="", cap=""):
        h = f"{float(h[:-2])*1.22:.0f}mm"
        c = f'<div class="cap">{cap}</div>' if cap else ""
        return f'<div><div class="ph {cls}" style="height:{h}"><img src="assets/{src}"></div>{c}</div>'
    def head(tag, title): return f'<div class="tag">{tag}</div><h2>{title}</h2><div class="rule"></div>'

    pages = []
    # 1 cover
    pages.append(f"""
<section class="page dark" style="padding:0">
 <div style="position:absolute;right:0;top:0;width:118mm;height:297mm"><img src="assets/cover.jpg" style="width:100%;height:100%;object-fit:cover;object-position:50% 20%"></div>
 <div style="position:absolute;right:0;top:0;width:118mm;height:297mm;background:linear-gradient(90deg,{NAVY} 0%,rgba(11,23,47,.55) 28%,rgba(11,23,47,0) 60%),linear-gradient(0deg,{NAVY} 0%,rgba(11,23,47,0) 22%)"></div>
 <div style="position:absolute;left:0;top:0;bottom:0;width:6mm;background:{GOLD}"></div>
 <div style="position:absolute;left:22mm;top:30mm"><img src="assets/ellite-logo.png" style="width:20mm;height:20mm;border-radius:50%"></div>
 <div style="position:absolute;left:22mm;top:112mm;width:110mm">
  <div class="tag" style="margin-bottom:4mm">{L("portfolio")}</div>
  <h1>MACIEJ<br>MEGGER</h1>
  <div style="height:1.4px;width:24mm;background:{GOLD};margin:6mm 0"></div>
  <div style="font-size:12pt;font-weight:600">{L("role")}</div>
  <div style="font-size:10.5pt;color:#cdd5e6;margin-top:1mm">{L("role2")}</div>
  <div style="font-size:9pt;color:{GOLD};margin-top:5mm">{L("founder")}</div>
 </div>
 <div style="position:absolute;left:22mm;right:22mm;bottom:20mm;display:flex;gap:6mm;font-size:8.3pt;color:#cdd5e6"><span>+48 507 113 413</span><span>maciejmegger@gmail.com</span><span>linkedin.com/in/maciej-megger</span></div>
</section>""")
    # 2 profile + career
    rows = "".join(f"<tr><td>{a}</td><td>{b}</td><td>{c}</td></tr>" for a, b, c in CAREER[lang])
    pages.append(f"""
<section class="page">
 {head(L("profile_h").upper(), "12+ " + L("k1"))}
 <p>{L("profile")}</p>
 {stats(("12+", L("k1")), ("813k", L("k2")), ("6", L("k3")), ("~16,000" if i==0 else "~16 000", L("k4")))}
 <h3>{L("career_h")}</h3>
 <table class="t">{rows}</table>
 <h3>{L("certs_h")}</h3>
 {ul(TXT["certs"][i])}
 {foot(2)}
</section>""")
    # 3 Wda leadership
    pages.append(f"""
<section class="page">
 {head(L("wda_tag"), L("wda_h"))}
 <div class="row"><div class="col" style="flex:1.25">{ul(L("wda_l"))}</div><div style="width:66mm">{ph("wda1.jpg","74mm")}</div></div>
 {stats(("PLN 813k" if i==0 else "813 tys. zł", L("wda_s1")), ("2025 · 2026", L("wda_s2")), ("III liga", "gr. II · 2025"))}
 <h3>{L("acad_h")}</h3>
 <div class="row"><div style="width:66mm">{ph("wda2.jpg","60mm")}</div><div class="col">{ul(L("acad_l"))}</div></div>
 {stats(("100", L("a_s1")), ("3", L("a_s2")))}
 {foot(3)}
</section>""")
    # 4 transfer + camp
    pages.append(f"""
<section class="page">
 {head(L("kub_tag"), L("kub_h"))}
 <div class="row"><div style="width:84mm">{ph("kubiak.jpg","92mm")}</div>
  <div class="col">{ul(L("kub_l"))}
   {stats(("III liga → Ekstraklasa", L("kub_s")))}
   <p class="cap">transfermarkt.pl/oskar-kubiak/profil/spieler/1292977</p></div></div>
 <h3>{L("acad_h")}</h3>
 {ph("camp.png","78mm","", "Football Camp “Lato z Mondi” 2025" if i==0 else "Football Camp „Lato z Mondi” 2025")}
 {foot(4)}
</section>""")
    # 5 Lechia
    tl = "".join(f"<div><i>{y}</i>{t}</div>" for y, t in L("lechia_tl"))
    pages.append(f"""
<section class="page">
 {head(L("lechia_tag"), L("lechia_h"))}
 <div class="row"><div class="col"><div class="tl">{tl}</div>{ul(L("lechia_l"))}</div><div style="width:62mm">{ph("lechia1.jpg","80mm")}</div></div>
 {stats(("6", L("l_s1")), ("CLJ U19", L("l_s2")))}
 {ph("lechia2.jpg","68mm")}
 {foot(5)}
</section>""")
    # 6 Zawisza
    pages.append(f"""
<section class="page">
 {head(L("zaw_tag"), L("zaw_h"))}
 <div class="row"><div class="col">{ul(L("zaw_l1"))}</div><div class="col">{ul(L("zaw_l2"))}</div></div>
 {stats(("30/37", L("z_s1")), ("~200", L("z_s2")), ("III liga", L("z_s3")))}
 <div class="row"><div class="col" style="flex:1.4">{ph("gniewino.png","58mm")}</div><div class="col">{ph("lecture.jpg","58mm")}</div></div>
 {foot(6)}
</section>""")
    # 7 Raków + early
    early = "".join(f'<div><div class="ph" style="height:58mm"><img src="assets/{im}.png"></div><div class="nm">{a}</div><div class="ds">{b}</div></div>' for a, b, im in L("early"))
    pages.append(f"""
<section class="page">
 {head(L("rak_tag"), L("rak_h"))}
 <div class="row"><div class="col" style="flex:1.2">{ul(L("rak_l"))}</div><div style="width:64mm"><div class="ph c" style="width:64mm;height:64mm;margin:0 auto"><img src="assets/megger_rakow.png" style="object-fit:cover"></div></div></div>
 <h3>{L("early_h")}</h3>
 <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:3mm" class="mini2">{early}</div>
 <style>div.mini2 .nm{{font-weight:700;color:{NAVY};font-size:10pt;margin-top:2mm}}.mini2 .ds{{font-size:8.8pt;color:#5a6580}}</style>
 {foot(7)}
</section>""")
    # 8 graduates
    g = "".join(f'<div class="g"><b>{n}</b><span>{c}</span><em>{v or "&nbsp;"}</em></div>' for n, c, v in GRADS)
    pages.append(f"""
<section class="page">
 {head(L("grad_tag"), L("grad_h"))}
 <p>{L("grad_p")}</p>
 <div class="gr">{g}</div>
 {foot(8)}
</section>""")
    # 9 SBS + offer
    cards = "".join(f'<div class="card"><b>{a}</b><span>{b}</span></div>' for a, b in L("sbs_cards"))
    pages.append(f"""
<section class="page">
 {head(L("sbs_tag"), L("sbs_h"))}
 <p>{L("sbs_p")}</p>
 <div class="cards">{cards}</div>
 <h3>{L("offer_h")}</h3>
 {ul(L("offer"))}
 {foot(9)}
</section>""")
    # 10 contact
    pages.append(f"""
<section class="page dark" style="padding:0">
 <div style="position:absolute;right:0;bottom:0;width:105mm;height:128mm"><img src="assets/contact.jpg" style="width:100%;height:100%;object-fit:cover"></div>
 <div style="position:absolute;right:0;bottom:0;width:105mm;height:128mm;background:linear-gradient(90deg,{NAVY} 0%,rgba(11,23,47,0) 45%),linear-gradient(180deg,{NAVY} 0%,rgba(11,23,47,0) 30%)"></div>
 <div style="position:absolute;left:0;top:0;bottom:0;width:6mm;background:{GOLD}"></div>
 <div style="position:absolute;left:22mm;top:70mm;width:120mm">
  <img src="assets/ellite-logo.png" style="width:22mm;height:22mm;border-radius:50%;margin-bottom:8mm">
  <div class="tag">{L("contact_h")}</div>
  <h1 style="font-size:26pt;margin:3mm 0 3mm">Maciej Megger</h1>
  <div style="color:#cdd5e6;margin-bottom:8mm">{L("contact_p")}</div>
  <div style="line-height:2;font-size:10.5pt">+48 507 113 413<br>maciejmegger@gmail.com<br>linkedin.com/in/maciej-megger<br>www.ellite-sports.pl<br>{L("poland")}</div>
  <div style="margin-top:8mm;color:{GOLD};font-size:9pt">ELLITE-SPORTS · Developing the future of sport</div>
 </div>
</section>""")
    html = f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><title>Portfolio – Maciej Megger</title><style>{CSS}</style></head><body>{"".join(pages)}</body></html>"""
    return html

for i, lang in enumerate(("en", "pl")):
    open(f"Portfolio_Maciej_Megger_{lang.upper()}.html", "w", encoding="utf-8").write(build(i, lang))
print("ok")
