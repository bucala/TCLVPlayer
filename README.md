<div align="center">
<img src="assets/icon.png" alt="TCLVPlayer" width="108" />

# TCLVPlayer

Jednoduchý IPTV prehrávač pre Windows, Android, Android TV / Google TV a web.

[![Vydanie](https://img.shields.io/github/v/release/bucala/TCLVPlayer?label=vydanie)](https://github.com/bucala/TCLVPlayer/releases/latest)
[![CI](https://github.com/bucala/TCLVPlayer/actions/workflows/ci.yml/badge.svg)](https://github.com/bucala/TCLVPlayer/actions/workflows/ci.yml)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

[Stiahnuť](#stiahnutie) · [Prvé spustenie](#prvé-spustenie) · [Ovládanie](#ovládanie) · [Čo je nové](CHANGELOG.md)

<img src="assets/screenshots/windows.png" alt="Okno pre Windows: vľavo zoznam kanálov, vpravo obraz a pod ním televízny program" width="900" />
</div>

> Aplikácia neposkytuje žiadny televízny obsah. Potrebujete vlastný playlist z oprávneného zdroja. Stanice a relácie na obrázkoch sú vymyslené.

## Čo vie

- **Playlisty a program:** M3U, M3U8 a XSPF, program z XMLTV aj v gzipe. Zdroje sa obnovujú samy a pri výpadku ostane posledný funkčný obsah.
- **Archív:** z karty relácie pustíte bežiacu reláciu od začiatku alebo otvoríte odvysielané, ak ich stanica ponúka.
- **Rýchle prepínanie:** čísla kanálov, predchádzajúci kanál, obľúbené (voliteľne navrchu) a infopanel s programom.
- **Ovládanie z gauča:** celé rozhranie funguje diaľkovým ovládačom, klávesnicou, myšou aj dotykom. Veľkosť textu sa dá zväčšiť.
- **Stabilné prehrávanie:** zamrznutý alebo prerušený stream sa pokúsi obnoviť sám. Na výber je niekoľko prehrávačov a kvalita, zvuková stopa a titulky, keď ich stream má.
- **Domácnosť:** časovač vypnutia a rodičovský zámok s PIN.
- **Android:** natívne prehrávanie na pozadí, obraz v obraze a obľúbené na domovskej obrazovke Google TV.
- **Súkromie:** playlisty a prihlasovacie údaje ostávajú vo vašom zariadení.

<table>
<tr>
<td width="68%"><img src="assets/screenshots/program.png" alt="Karta relácie s tlačidlami Pozerať od začiatku a Archív stanice" /></td>
<td width="32%" rowspan="2"><img src="assets/screenshots/phone.png" alt="Televízny program na telefóne" /></td>
</tr>
<tr>
<td><img src="assets/screenshots/tv.png" alt="Rozhranie na Android TV s kanálom vybraným diaľkovým ovládačom" /></td>
</tr>
</table>

## Stiahnutie

Všetky súbory sú v [najnovšom vydaní](https://github.com/bucala/TCLVPlayer/releases/latest).

| Zariadenie | Súbor | Poznámka |
| --- | --- | --- |
| Windows | `TCLVPlayer.Setup.<verzia>.exe` | Inštalátor |
| Windows bez inštalácie | `TCLVPlayer.<verzia>.exe` | Prenosná verzia |
| Android, Android TV, Google TV | `tclvplayer-android.apk` | Android 7.0 a novší |

- **Windows:** ak SmartScreen upozorní na neznámeho vydavateľa, súbor nie je digitálne podpísaný. Sťahujte ho iba z tejto stránky.
- **Android:** pri inštalácii APK povoľte inštaláciu z neznámych zdrojov. Novšie vydanie sa inštaluje cez staršie; pred aktualizáciou si pre istotu urobte zálohu v Nastaveniach.
- Aplikácia raz denne skontroluje nové vydanie a ponúkne stránku na stiahnutie. V Nastaveniach sa to dá vypnúť.

Pred aktualizáciou z 1.4.0 si prečítajte [čo sa zmenilo vo verzii 2.0.0](CHANGELOG.md).

## Prvé spustenie

1. Stlačte **Pridať playlist** a vložte adresu, alebo vyberte súbor z disku.
2. Program sa načíta z adries uvedených v playliste. Ďalší zdroj pridáte v **Nastavenia → EPG zdroje**.
3. Vyberte kanál. Hviezdičkou ho pridáte medzi obľúbené.

**Keď video nehrá,** použite **Skúsiť znova** alebo **Zmeniť prehrávač** priamo v hlásení. Na webe niektoré streamy blokuje samotný prehliadač; pomôže [lokálny pomocník TCLV Bridge](WEB-PLAYBACK.md).

**Keď chýba program,** pozrite stav zdroja v **Nastavenia → EPG zdroje** a skúste **Obnoviť EPG teraz**. Podrobnosti sú v [PLAYLISTS-EPG.md](PLAYLISTS-EPG.md).

## Ovládanie

| Tlačidlo | Akcia |
| --- | --- |
| ↑ / ↓ v kanáloch | Pohyb po zozname bez prepnutia; ↑ z prvého kanála vedie do hornej lišty |
| → z kanála | Hviezdička, potom tlačidlá v obraze a horná lišta |
| ← | Späť na kanál |
| OK / Enter | Potvrdiť |
| Channel ± / PageUp / PageDown | Ďalší alebo predchádzajúci kanál |
| 0–9 | Číslo kanála; prepne po 1,5 s alebo hneď po OK |
| Last / Enter bez čísla | Predchádzajúci sledovaný kanál |
| Guide | Televízny program |
| Info | Karta práve bežiacej relácie |
| F / dvojklik na video | Celá obrazovka |
| + / − / M | Hlasitosť a stlmenie |
| Koliesko myši nad obrazom | Hlasitosť |
| ↑ / ↓ na celej obrazovke | Hlasitosť (Windows a web), prepnutie kanála (Google TV) |
| OK alebo ← / → na celej obrazovke | Panel kanála, ďalšie OK kartu relácie (Google TV) |
| OK na textovom poli | Otvorí klávesnicu (Google TV) |
| Play/Pause | Pozastaviť alebo pokračovať |
| Home / End v kanáloch | Prvý alebo posledný kanál |
| Back / Esc | Zavrieť okno, potom celú obrazovku |

**Archív** otvoríte z karty relácie: kliknite na reláciu v programe alebo stlačte Info. Pri staniciach bez programu ho otvorí Info alebo prázdny riadok v programe.

## Súkromie

- Playlisty, program a prihlasovacie údaje sú uložené iba v zariadení. Aplikácia ich nikam neposiela.
- Zálohu vytvoríte a obnovíte súborom v Nastaveniach. **Obsahuje aj prihlasovacie adresy, preto ju nezdieľajte.**
- Web prehráva priamo od poskytovateľa alebo cez pomocníka na vašom počítači. Cez Vercel ide video, len ak to zapne správca servera aj vy. Hosting vtedy vidí adresy streamov vrátane prihlasovacích údajov.
- Vzdialený proxy pre playlisty a program je predvolene vypnutý. Ak ho zapnete, dostane adresy týchto zdrojov.
- Rodičovský zámok je jednoduchá lokálna zábrana, nie bezpečnostná ochrana. PIN sa ukladá iba ako odtlačok a nie je v zálohe.

## Známe obmedzenia

- Prehrávanie závisí od kodekov zariadenia a od poskytovateľa. Obsah s DRM nie je podporovaný.
- H.265 na webe funguje podľa prehliadača. V **Nastavenia → Sieť** sa dá zapnúť softvérové dekódovanie, ktoré výrazne zaťaží procesor.
- Pomocník TCLV Bridge funguje iba na tom istom počítači ako prehliadač.
- Watch Next, hlasový príkaz a automatické PiP zatiaľ neboli overené na fyzickom zariadení.

## Dokumentácia

| Dokument | Obsah |
| --- | --- |
| [CHANGELOG.md](CHANGELOG.md) | Zmeny vo verziách |
| [PLAYLISTS-EPG.md](PLAYLISTS-EPG.md) | Playlisty, program, zálohy a IPTVPlaylistgen |
| [ANDROID.md](ANDROID.md) | Prehrávanie na pozadí, PiP, Google TV a odkazy na kanály |
| [WEB-PLAYBACK.md](WEB-PLAYBACK.md) | Webová verzia, TCLV Bridge a prehrávanie cez Vercel |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Zostavenie, štruktúra kódu, testy a vydávanie |
| [IMPROVEMENTS.md](IMPROVEMENTS.md) | Návrhy ďalšieho rozvoja |
| [EPG-COMPATIBILITY.md](EPG-COMPATIBILITY.md), [AUDIT-2026-11.md](AUDIT-2026-11.md), [IMPLEMENTATION.md](IMPLEMENTATION.md) | Staršie audity a merania |

## Pre vývojárov

Potrebujete **Node.js 22.19 alebo novší** (odporúčaný je Node 24), pre Android aj **JDK 21** a Android SDK 36.

```sh
npm ci
npm run windows      # aplikácia pre Windows
npm run web          # web na http://127.0.0.1:3000
npm run android:apk  # vývojové APK
npm run check        # verzia, súkromie, lint a testy
```

Do repozitára nikdy nevkladajte vlastné playlisty, zálohy ani podpisové kľúče. Všetko ostatné je v [DEVELOPMENT.md](DEVELOPMENT.md).

## Licencia

TCLVPlayer je pod licenciou [MIT](LICENSE). Licencie použitých knižníc sú v [THIRDPARTY.md](THIRDPARTY.md).
