# Návrhy ďalšieho rozvoja

Podklad: celý `CHANGELOG.md` od 0.1.0 po Unreleased, aktuálny kód aplikácie a hlásenia EPG/exportu z Redmi Pad 2 s Androidom 16. Nasledujúce body sú návrhy; táto oprava ich automaticky nezapína ani neimplementuje.

| Priorita | Zlepšenie a prínos | Dôvod v histórii/kóde | Ako overiť výsledok |
| --- | --- | --- | --- |
| 1 | **Ručné priradenie EPG ku stanici.** Ponúknuť výber XMLTV stanice, ukážku aktuálneho programu a lokálne uloženie väzby vrátane zálohy. | EPG sa opakovane opravuje od 0.6.0 cez 0.8.0, 1.2.0 a 1.3.0. Automatické párovanie nevyrieši ľubovoľné názvy poskytovateľa a nemá hádať medzi rovnomennými kanálmi. Terajšia oprava ukazuje nesúlad, ručná väzba by ho umožnila vyriešiť. | XSPF bez správneho ID aj dva kanály s rovnakým názvom získajú program až po jednoznačnom výbere; export/import zachová väzbu. |
| 2 | **Verzia a pôvod balíka v Nastaveniach.** Zobraziť verziu, krátky commit, dátum zostavenia a typ debug/release; pri vydaní používať nový nemenný tag. | Následné opravy na `main` stále používajú verziu 1.3.0. Opakovanie historického tagu v Actions zostavuje starý kód, čo už komplikovalo kontrolu opráv. | Zo snímky obrazovky sa dá určiť presný balík; APK/EXE, záznam v changelogu a Actions odkaz súhlasia. |
| 3 | **Diagnostika dostupná používateľovi.** Pri zdroji doplniť čas posledného úspechu, veľkosť a tlačidlo na opakovanie iba tohto zdroja; lokálny export diagnostiky striktne bez URL, tokenov a názvov súkromných staníc. | Vo verzii 1.2.0 už chýbala spätná väzba pri EPG/exporte. Aktuálna oprava pridáva rozlíšenie HTTP/TLS/XML a nesúladu staníc; čas, veľkosť a bezpečný report by ďalej skrátili zisťovanie problémov. | Report obsahuje iba build, platformu, počty a kódy chýb; automatický test dokáže, že neposiela query, URL, heslo ani obsah playlistu. Všetko ostáva lokálne. |
| 4 | **Vyhľadávanie kanálov a filter obľúbených ako voliteľná funkcia.** Otvárať cez menu/TV tlačidlo, aby základný zoznam zostal jednoduchý. | Hľadanie a skupiny pribudli v 0.2.0, menili sa v 0.5.0 a boli odstránené v 1.1.0; v kóde zostávajú časti filtrov a obľúbených. Pri 1000 kanáloch samotný Home/End a šípky nestačia. | Nájdenie stanice bez zmeny prehrávania, správny fokus po zrušení filtra a zachované poradie playlistu; rovnaké správanie dotykom aj ovládačom. |
| 5 | **Zotavenie pri výpadku siete a zamrznutom živom streame.** Rozlíšiť prehrávač v pauze od straty dát, obmedzene opakovať spojenie a dať možnosť manuálneho retry. | Retry/fallback sa menili vo verziách 0.5–1.0, 1.2.0 aj 1.3.0. Aktuálne riešenia sú rozdelené medzi HLS, natívny Media3 a bridge; okrajové stavy vyžadujú spoločné pravidlá. | Výpadok Wi-Fi, návrat zo spánku, zmena kanála počas retry a expirovaný token. Žiadna nekonečná slučka ani obnovenie starého kanála po novom výbere. |
| 6 | **Pravidelné záťažové overenie na fyzických zariadeniach.** Redmi Pad 2/Android 16 a slabší Android TV, EPG rádovo desiatky MiB, dlhé prehrávanie a export pri prehrávaní. | Opakované opravy Java/Kotlin šablón, GPU, fokusu a pamäte ukazujú, že úspešný build nestačí. Nové testy pokrývajú prenos po častiach a gzip limit, nie správanie firmvéru či jeho file pickera. | Zaznamenať špičku pamäte, ANR/crash, čas obnovy, reakciu na ovládač, návrat z pozadia a úplnosť uloženého súboru. Používať syntetické dáta, výstupy uchovávať mimo repozitára. |

**Stav k 2026-12-09:** bod 2 (verzia, commit a dátum v Nastaveniach) a bod 5 (automatické zotavenie prehrávania vo webových enginoch aj v Media3) sú implementované; manuálne opakovanie ponúka tlačidlo „Skúsiť znova“.

## Ďalšie návrhy z analýzy (december 2026)

Hotové: čísla kanálov a predchádzajúci kanál, Media Session, prvé spustenie, archív z EPG, rodičovský zámok, časovač vypnutia, veľkosť textu, zvukové stopy a titulky (hls.js), odkaz na kanál a PiP na Androide, stav okna vo Windows, podmienené sťahovanie EPG, rýchlejší web build, release skript.

Zostáva:
- **Google TV Watch Next / preview kanál** (`androidx.tvprovider`) s odkazom `tclvplayer://channel/…`, ktorý už existuje.
- **Hlasové „pusti kanál X“** cez `MEDIA_PLAY_FROM_SEARCH` v Media3 session.
- **Automatické aktualizácie vo Windows** (`electron-updater`) — vyžadujú podpísaný build a `publish` konfiguráciu.
- **Android release:** R8/minifikácia, AAB pre Play Store, overenie politiky pre `SYSTEM_ALERT_WINDOW`.
- **EPG v pamäti:** časy ako čísla namiesto `Date`, uvoľnenie surového XML po uložení, recyklovanie riadkov programu namiesto prekreslenia.
- **Rozdelenie `app.js` na moduly** (rolldown už je v projekte): preklady do JSON, úložisko a záloha, EPG, prehrávače, navigácia; testy cez importy namiesto vyrezávania textu.
- **Obľúbené** sa ukladajú, ale zoznam ich zatiaľ nepoužíva (bod 4 vyššie).

Odporúčané poradie: identifikácia balíka → ručné EPG väzby → diagnostika → vyhľadávanie → zotavenie prehrávania. Overenie na reálnom zariadení má sprevádzať každú zmenu. Pri úpravách postupne oddeliť EPG, zálohy a navigáciu z veľkého `app.js`, aby ďalšia oprava jednej oblasti nepoškodila ostatné.

## Nadväzujúce overenie generátora

Lokálny prenos z IPTVPlaylistgen je už overený; kompatibilita XSPF meta ID a M3U EPG adries je opravená. Pre ručné párovanie možno zatiaľ využiť existujúci generátor a M3U export/import podľa [EPG-COMPATIBILITY.md](EPG-COMPATIBILITY.md). Návrh priamo integrovaného výberu EPG v prehrávači zostáva samostatnou budúcou funkciou.
