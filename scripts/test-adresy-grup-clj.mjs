// Adres grupy CLJ na ŁNP: zapamiętany cudzy adres nie może otworzyć innej grupy.
//
// Zgłoszenie (26.12.2026): po zebraniu U17 gr. II liczby stały w miejscu.
//
// Uruchomienie:  node scripts/test-adresy-grup-clj.mjs
import fs from "node:fs";
import { transformSync } from "esbuild";
const zrodlo = fs.readFileSync("src/main.ts", "utf8").replace(/\r\n/g, "\n");
const wytnij = (w) => { const m = zrodlo.match(w); if (!m) { console.error("Nie znalazłem " + w); process.exit(1); } return m[0]; };
const f = (n) => wytnij(new RegExp(`function ${n}\\([^\\n]*\\{\\n[\\s\\S]*?\\n\\}`));
const js = transformSync([wytnij(/const SEZON_CLJ_LNP = .*;/), wytnij(/const GRUPY_CLJ_LNP[\s\S]*?\n\};/),
  ...["parametrAdresu", "adresGrupyLnp", "grupaZAdresuLnp", "zapamietajAdresGrupy"].map(f)].join("\n"), { loader: "ts" }).code;
const api = (lnpGrupy) => { const DB = { settings: { lnpGrupy } };
  return { DB, ...new Function("DB", `const saveSettings = ()=>{}; ${js}; return { adresGrupyLnp, grupaZAdresuLnp, zapamietajAdresGrupy, parametrAdresu, GRUPY_CLJ_LNP };`)(DB) }; };
let bledy = 0;
const sprawdz = (opis, ok) => { console.log(`${ok ? "  OK  " : " BŁĄD "} ${opis}`); if (!ok) bledy++; };

const czyste = api({}), II = "CLJ U17 gr. II", I = "CLJ U17 gr. I";
const gr = (u) => czyste.parametrAdresu(u, "group"), idII = czyste.GRUPY_CLJ_LNP[II].group;
sprawdz("bez zapisu adres jest od razu", gr(czyste.adresGrupyLnp(II)) === idII);
const cudzy = czyste.adresGrupyLnp(I);
sprawdz("zapisany adres gr. I w gr. II zostaje pominięty", gr(api({ [II]: cudzy }).adresGrupyLnp(II)) === idII);
const zRunda = czyste.adresGrupyLnp(II) + "&round=Autumn";
sprawdz("własny adres z wybraną rundą zostaje", api({ [II]: zRunda }).adresGrupyLnp(II) === zRunda);
const nowySezon = "https://www.laczynaspilka.pl/rozgrywki?season=nowy&group=inna";
sprawdz("adres z innego sezonu zostaje", api({ [II]: nowySezon }).adresGrupyLnp(II) === nowySezon);
sprawdz("inne ligi działają jak dotąd", api({ "IV liga (śląska)": "x" }).adresGrupyLnp("IV liga (śląska)") === "x" && czyste.adresGrupyLnp("IV liga (łódzka)") === "");
sprawdz("grupa po adresie, mimo złego zapisu", api({ [II]: cudzy }).grupaZAdresuLnp(cudzy) === I);
const prot = (...ligi) => [{ strony: ligi.map((league) => ({ klub: { league } })) }];
const a = api({});
a.zapamietajAdresGrupy(nowySezon, prot(I, II));
sprawdz("protokoły z dwóch grup nie zapamiętują adresu", !Object.keys(a.DB.settings.lnpGrupy).length);
a.zapamietajAdresGrupy(nowySezon, prot(I, I));
sprawdz("z jednej grupy zapamiętują", a.DB.settings.lnpGrupy[I] === nowySezon);
console.log(bledy ? `\n${bledy} BŁĘDÓW` : "\nWszystko przeszło.");
process.exit(bledy ? 1 : 0);
