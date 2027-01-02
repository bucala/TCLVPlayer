# 📋 Changelog — TCLVPlayer

Všetky významné zmeny v projekte sú dokumentované v tomto súbore.

> Formát je založený na [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
>
> Projekt používa [sémantické verziovanie](https://semver.org/).

## [Unreleased]

### Zmenené

- Google TV: namiesto zámku obrazovky je v hornej lište tlačidlo celej obrazovky. Na celej obrazovke šípky hore/dole prepínajú kanály, OK alebo vľavo/vpravo zobrazí panel kanála, ďalšie OK kartu relácie a Späť režim ukončí.
- Panel pri prepnutí kanála ukazuje číslo, logo, názov (s hviezdičkou pri obľúbených), reláciu s priebehom, časom a zostávajúcimi minútami a nasledujúcu reláciu.

### Opravené

- Nastavenia na Android TV: tlačidlá na výber súboru (Playlist, EPG, Import EPG, Importovať) sa dali len preskočiť; ovládač sa na ne teraz dostane. Pri posúvaní ostáva viditeľný aj nasledujúci riadok.
- Android TV: klávesnica sa už neotvára pri prechode cez textové pole, až po stlačení OK. Po jej zatvorení šípky pokračujú z toho istého poľa.
- Android: režim celej obrazovky sa naozaj zapne; systémová vrstva ho doteraz hneď zrušila.
- Android TV: natívny prehrávač neprekrýva panel kanála, hlásenia ani voľbu čísla kanála.
- Na Android TV zostáva fokus v otvorenom paneli alebo rozbalenej ponuke. Späť zatvorí najvrchnejšiu ponuku, vráti fokus a neprepne kanál na pozadí.
- Šípky na ovládači Android TV posunú fokus vždy o jeden prvok. WebView ho doteraz pri každom stlačení vracal na prvý prvok stránky, preto sa nedalo dostať na EPG a menu a v Nastaveniach fokus viazol pri krížiku.
- Šípka hore v Nastaveniach prejde všetky riadky a nepreskočí do hlavičky. Po zatvorení klávesnice fokus pokračuje od poľa, v ktorom bol.
- Fokus ovládača na Android TV má oranžový rámik so žiarou a oranžový podklad. Oranžové tlačidlá a zapnuté prepínače majú pri fokuse svetlejšiu výplň.

## [2.0.0] — 2026-12-21

Verzia 2.0.0 prináša nový vzhľad, jednotné ovládanie na všetkých zariadeniach, archív priamo v programe, prehrávanie, ktoré sa zotaví po výpadku, a výrazne rýchlejšiu prácu s programom.

### Pri aktualizácii z 1.4.0

- **Archív** už nie je tlačidlo v zozname kanálov. Nájdete ho v karte relácie, ktorú otvoríte z programu alebo tlačidlom Info.
- **Prehrávanie cez Vercel** je na serveri predvolene vypnuté. Ak ho na vlastnom nasadení používate, nastavte `TCLV_VIDEO_RELAY=on` a nasaďte web znova.
- **Automatické spustenie na Androide 10 a novšom** potrebuje povolenie „Zobrazenie cez iné aplikácie“. Aplikácia otvorí príslušné nastavenie.
- **Vývoj webu:** lokálny bridge prijme `localhost:3000` iba s `TCLV_BRIDGE_DEV=1`.
- Playlisty, obľúbené a nastavenia ostávajú zachované; záloha má rovnaký formát.

### Vzhľad a ovládanie

- Nový vzhľad podľa Microsoft 365 / Fluent 2 pre Windows, web aj Android so zachovanými farbami: písmo Segoe UI, ovládacie prvky so zaoblením 4 px a plochy s 8 px, jemné 1px okraje, vrstvené tiene, akrylové panely (infopanel kanála, hlásenia, menu), neutrálny 2px rámik zamerania a zvýraznenie vybraného kanála zvislým pásikom. Nastavenia sú zoskupené do kariet ako v nastaveniach Windows 11. Dotykové a TV zariadenia si ponechávajú väčšie ovládacie prvky.
- Windows: aplikácia nemá samostatnú systémovú titulkovú lištu; tlačidlá minimalizovať/maximalizovať/zavrieť sú priamo v hornej lište aplikácie a lišta slúži na presúvanie okna.
- Zoznam kanálov už nemá tlačidlo archívu. Archív je v karte relácie z EPG: „Prehrať z archívu“ / „Pozerať od začiatku“ a „Archív stanice“ so zoznamom odvysielaných relácií. Pri kanáli bez EPG ho otvorí tlačidlo Info alebo prázdny riadok v programe.
- Karta relácie je vysoká podľa obsahu a archív je samostatné okno, nie výrez v obraze; na celej obrazovke sa obe otvoria nad videom.
- Hlasitosť: klávesy + a −, M (stlmenie), koliesko myši nad obrazom a šípky hore/dole na celej obrazovke. Úroveň sa zachová pri prepnutí kanála aj po reštarte.
- Diaľkový ovládač dosiahne hviezdičku, info a tlačidlá pri chybe (šípka vpravo z kanála); šípka hore z prvého kanála vedie do hornej lišty.
- Čísla kanálov z `tvg-chno` (inak poradie v playliste): číslice na ovládači prepnú na kanál s náhľadom názvu, Enter potvrdí, tlačidlo Last a Enter bez čísla vrátia predchádzajúci kanál. Číslo je aj v prekryve pri prepnutí.
- Prvé spustenie ponúkne zaostrené tlačidlo „Pridať playlist“, ktoré otvorí nastavenia priamo na poli adresy.
- Voliteľne obľúbené kanály navrchu zoznamu (aj v programe, pri prepínaní kanálov a v natívnom fronte); čísla kanálov ostávajú podľa playlistu.
- Celá obrazovka sa týka celej plochy prehrávača, nie samotného videa: prepnutie kanála (PgUp/PgDn, Channel ±, číslice) ju už nezruší a zobrazí infopanel s EPG. Prepína sa tlačidlom v rohu videa, dvojklikom alebo klávesom F; Esc alebo Back ju ukončí.
- Celá obrazovka v ArtPlayeri a Video.js: ich tlačidlo a dvojklik teraz používajú celú plochu prehrávača, takže prepnutie kanála ju nezruší a ukáže infopanel s EPG. ArtPlayer sa pri každom prepnutí vytvára nanovo a jeho vlastná celá obrazovka sa preto ukončila.
- Pri ArtPlayeri a Video.js sa už nezobrazuje druhé tlačidlo celej obrazovky v pravom hornom rohu; ich vlastné tlačidlo v lište robí to isté.
- Úchyt na skrytie zoznamu kanálov na okraji obrazu sa po chvíli bez pohybu myši zúži na 20 % šírky (ako sa skrývajú ostatné ovládacie prvky) a po pohybe myšou sa vráti.
- Infopanel neprekrýva hlásenia ani tlačidlá „Skúsiť znova“ a „Zmeniť prehrávač“; hlásenia sú hore.
- Väčšie písmo v programe a na TV, väčšie tlačidlá programu a hviezdičky, hviezdička neprekrýva názov, tmavý text na oranžových tlačidlách.
- Veľkosť textu 120 % a 140 % už nevytlačí hornú lištu a menu mimo obrazovky.
- Program: hodiny v hlavičke sú presne nad reláciami. V oknách širších ako 1400 px boli posunuté o 40 px a pri šírke 701–1024 px (napr. na TV) o 30 px.
- Preklady: `aria-label` a `title` sa prekladajú, slovenské texty majú diakritiku, nepoužité kľúče sú odstránené a test stráži zhodu kľúčov.

### Pridané

- Archív z EPG: detail relácie ponúka „Pozerať od začiatku“ / „Prehrať z archívu“ a archív zobrazuje odvysielané relácie v skutočných časoch.
- Media Session v prehliadači a vo Windows: názov kanála, relácia a logo v systémovom prehľade médií, tlačidlá ďalší/predchádzajúci kanál.
- Rodičovský zámok s PIN pre kanály a skupiny podľa slov v názve; zamknuté kanály nie sú v natívnom fronte Androidu.
- Časovač vypnutia, nastavenie veľkosti textu pre TV a výber zvukovej stopy a titulkov pri hls.js.
- Softvérové dekódovanie H.265/HEVC na webe: prepínač v Nastaveniach › Sieť. Keď prehliadač H.265 nevie dekódovať, prekóduje video priamo v prehliadači na H.264 (WebAssembly dekodér hevc.js + kódovanie cez WebCodecs). Funguje pre HLS a MPEG-TS vo všetkých webových prehrávačoch; súbory MP4/MKV nie. Výrazne zaťažuje procesor a štart sa oneskorí o 2–3 s. Prehliadače s natívnym H.265 (Edge s HEVC doplnkom, Safari, Chrome s funkčnou hardvérovou akceleráciou) ho nepoužijú. Lišta nad videom ukazuje, keď prekódovanie beží, a varuje, ak procesor nestíha. Android a Windows aplikácie sa nemenia.
- Google TV / Android TV: obľúbené kanály v rade Watch Next na domovskej obrazovke; hlasové „Pusti <kanál> v TCLVPlayer“ nájde najbližší názov kanála.
- Android: odkaz `tclvplayer://channel/<id alebo číslo>`, automatické PiP po tlačidle Home na telefóne a tablete, predictive back a nový TV banner s názvom aplikácie.
- Windows: zapamätaná veľkosť, poloha a maximalizácia okna a prepínač „Vždy navrchu“.
- Windows a Android raz denne skontrolujú nové vydanie na GitHube a ponúknu stránku na stiahnutie (dá sa vypnúť; nič sa neinštaluje automaticky, inštalátory nie sú podpísané).
- Diagnostika prehrávania v Nastaveniach › Sieť (alebo `?debug=1`): zaznamená trasu, zistený formát, odpovede relay, chyby hls.js/mpegts.js a udalosti videa bez adries streamov a prihlasovacích údajov. Relay pridáva do odpovedí `Server-Timing` so stavom a typom odpovede poskytovateľa, regiónom a sieťovým kódom chyby. Rovnaký riadok, aj s dôvodom a objemom ukončeného streamu, zapisuje do runtime logov Vercelu; diagnostika prehliadača sa zrkadlí do konzoly ako `[TCLV diag]`. Pri HLS zapíše aj typy streamov z MPEG-TS tabuľky prvých segmentov (napr. H.264 alebo H.265) a kodeky, ktoré z nich určil hls.js.
- Verzia, commit a dátum buildu v Nastaveniach; `npm run release` pripraví vydanie a release workflow berie text z CHANGELOGu.

### Prehrávanie

- Prehrávanie sa samo zotaví: zamrznutý obraz po 8 s skočí na živý okraj a potom sa stream reštartuje (najviac 3× do minúty plynulého prehrávania). hls.js obnoví chyby dekódera na mieste a pri adrese, ktorá nie je playlist, skúsi mpegts.js; mpegts.js opakuje prerušené spojenie. Media3 sa po vypadnutí zo živého okna vráti na okraj a sieťové chyby opakuje s narastajúcim odstupom; chyba sa ukáže až po vyčerpaní pokusov.
- Chyby prehrávania ponúkajú „Skúsiť znova“ a „Zmeniť prehrávač“ a pri nepodporovanom kodeku to povedia namiesto obviňovania poskytovateľa.
- Natívny Android prehrávač už nevnucuje HLS adresám bez prípony (typické Xtream `…/user/pass/1234`), ktoré sú zvyčajne priamy MPEG-TS a predtým nehrali.
- Natívny Android prehrávač: koniec živého streamu znovu pripojí ten istý kanál namiesto prepnutia na ďalší. Redirecty medzi HTTP a HTTPS sú povolené.
- Prepnutie na Video.js alebo ArtPlayer zastaví ostatné prehrávače (hls.js, jPlayer, natívny Android, VLC/mpv). Predtým mohli dva hrať naraz.
- ArtPlayer 5.4 nespustil streamy, ktoré nie sú HLS ani TS (napr. MP4), lebo odmietol prázdny `customType`.
- ArtPlayer prehráva MPEG-TS a FLV cez mpegts.js; predtým ich odovzdal prehliadaču, ktorý ich nevie prehrať.
- Keď prehliadač nevie dekódovať kodek streamu (typicky H.265/HEVC v Chrome bez hardvérovej podpory), web to povie priamo. Predtým hlásil, že zlyhal Vercel alebo poskytovateľ, hoci sa stream načítal správne.
- Kanály bez prípony v URL (napr. Xtream `…/user/pass/1234`) sa cez Vercel prehrávali ako HLS. Živý MPEG-TS sa potom ~20 s sťahoval ako nekonečný playlist a skončil chybou. Webový prehrávač si formát raz overí z hlavičiek relay a relay pri generickom `application/octet-stream` rozpozná kontajner z prvých bajtov.
- Relay posiela poskytovateľovi `Referer` a `Origin` jeho vlastnej adresy, ako pôvodný proxy, s ktorým tieto streamy hrali. Niektoré IPTV panely a CDN požiadavky bez nich odmietajú.
- Relay pri pomalom divákovi ukončí odpoveď na časovom limite; predtým mohol čakať ďalších 30 s a prekročiť limit Vercel funkcie.
- HLS manifest s kľúčom `data:` alebo `skd:` sa v bridge aj relay už neodmieta celý; tieto URI zostávajú nezmenené.
- Bridge aj relay rozpoznajú playlist aj vtedy, keď ho poskytovateľ označí ako video alebo HTML, a prepíšu ho.
- Catch-up podporuje režimy `append` a `shift`/`timeshift` aj tokeny `{lutc}`, `${offset}`, `{Y}{m}{d}{H}{M}{S}`.
- Vercel funkcie `/api/stream` a `/api/proxy` sú `.mjs` ES moduly. Vercel ich predtým zostavil ako CommonJS a pri štarte padali na `ERR_REQUIRE_ESM`, takže prehrávanie cez Vercel aj serverové sťahovanie zdrojov hlásili nedostupnosť.
- `/api/proxy` sťahuje cez `fetch` z balíka undici. Vstavaný `fetch` Node.js obsahuje staršie undici, ktoré `Agent` z undici 8 odmieta (`invalid onRequestStart method`), takže každé sťahovanie playlistu/EPG cez Vercel zlyhalo.

### Výkon

- Príprava EPG normalizuje adresu zdroja raz, nie pri každej relácii.
- Program sa každú minútu neprekresľuje celý: posunie sa čiara času a zvýrazní aktuálna relácia. Nanovo sa zostaví, len keď sa posunie zobrazené okno alebo zmenia údaje.
- Program (EPG) zaberá menej pamäte: časy relácií ostávajú číslami namiesto kópie s dvoma `Date` objektmi na reláciu (pri 240 000 reláciách približne 66 MB menej).
- Periodická kontrola EPG (každú minútu) už nezlučuje a neprekresľuje celý program, keď sa nič nestiahlo. Na slabších TV to šetrí CPU.
- Android EPG sa pri zmene overuje cez `ETag`/`Last-Modified`; odpoveď 304 nestiahne ani nespracuje súbor znova a nezmenený program sa ani na webe znova neparsuje.
- Logo index sa sťahuje paralelne a buduje po častiach v nečinnom čase, takže nezamŕza slabšie TV.
- Web štartuje rýchlejšie: `app.js` je minifikovaný, knižnice majú verziu v adrese a ročnú cache a Video.js používa core build bez nepoužívaného HLS enginu.
- Nastavenie rodičovského zámku sa číta z úložiska raz, nie pri každom kanáli.
- Štýly bez prepísaných a nepoužívaných pravidiel; vzhľad je nezmenený.

### Opravené

- Android: obrazovka zostáva zapnutá iba počas prehrávania; `HTTP://` veľkými písmenami už nespustí prvý kanál namiesto vybraného; nepodporovaný vybraný kanál vráti chybu; šípky hardvérovej klávesnice posúvajú kurzor v textových poliach; natívny prehrávač sa po zlyhanom pripojení znovu pripojí; export zálohy funguje aj s Google Drive.
- Android 11+: voľba VLC/mpv sa rešpektuje (manifest deklaruje `<queries>`); ak vybraný prehrávač chýba, systém ponúkne iný.
- Android 10+: autoštart po zapnutí potrebuje povolenie „Zobrazenie cez iné aplikácie“; aplikácia otvorí jeho nastavenie a upozorní na to.
- Electron: po zatvorení okna aplikácia nepadá na „Object has been destroyed“, keď ešte dobehne sieťová požiadavka.
- Electron: druhá inštancia neotvorí okno; VLC sa nájde v `Program Files`, aj keď nie je v PATH; dialóg po páde rendereru nepadá, ak okno medzitým zmizlo.
- Záloha zachová predvolený natívny prehrávač Androidu; neúspešný štart natívneho prehrávača ho nenechá označený ako aktívny.
- „Dnes/Včera“ v archíve a HTTP nápoveda sú preložené; ten istý súbor playlistu/EPG sa dá vybrať znova.
- Pri stanici bez programu nezmizne po minúte zo zoznamu text o chýbajúcom programe.

### Bezpečnosť

- `/api/stream` (video relay) je na serveri predvolene **vypnutý**. Zapína sa až premennou `TCLV_VIDEO_RELAY=on` vo Vercel projekte; same-origin kontrola si dá podvrhnúť, takže verejné nasadenie nesmie preposielať video bez výslovného súhlasu správcu.
- Bridge akceptuje vývojové originy `localhost:3000`/`127.0.0.1:3000` iba so `TCLV_BRIDGE_DEV=1`; v produkcii ich mohol zneužiť ľubovoľný lokálny program.
- Relay odmieta ako cieľ akýkoľvek `/api/stream` alebo `/api/proxy` (aj na inom hostname či po redirecte), takže sa nedá zreťaziť.
- SHA-256 Windows Node.js runtime a jeho licencie pre inštalátor bridge je pripnutý v repozitári; nestačí zhodný `SHASUMS256.txt` z toho istého servera.
- Catch-up URL z playlistu musí byť http(s), rtsp alebo rtmp.
- Release workflow beží s `contents: read`; právo zápisu má len krok vytvárajúci release. Podpisové heslá Androidu sú obmedzené na jeden build krok a už sa nezapisujú do `GITHUB_ENV`. CI, Android a Windows workflowy majú `permissions: contents: read`.
- Release workflow podpíše Windows EXE, ak sú nastavené Secrets `WINDOWS_CSC_LINK` a `WINDOWS_CSC_KEY_PASSWORD`.
- CI blokuje na zraniteľnostiach produkčných závislostí (`npm audit --omit=dev`). Celý strom sa reportuje bez blokovania, lebo `tar`/`glob` v `@capacitor/cli` a `electron-builder` zatiaľ nemajú kompatibilnú opravu. Lockfile povýšil `minimatch` a ďalšie tranzitívne balíky.

### Závislosti, zostavenie a dokumentácia

- Knižnice: hls.js 1.7, Electron 45, Capacitor 8.7, undici 8.14, jQuery 3.8, sax 1.8, @hevcjs/hlsjs-plugin 0.1.17. Nástroje: electron-builder 26.18, rolldown 1.5, vitest 5.1, eslint 10.16, playwright 1.65.
- Dependabot ignoruje major verzie video.js, jQuery a jPlayer, ktoré rozbíjajú build (video.js 10 nemá `dist/video.min.js`, jPlayer 2.9 volá `$.isFunction` odstránené v jQuery 4).
- Dependabot neponúka ani hlavné verzie Capacitora, aby ostala podpora Androidu 7.
- Android release build používa R8 a zmenšenie zdrojov; vydanie obsahuje aj Android App Bundle (`.aab`) pre Play Store.
- Tag `v*` buduje Android a Windows iba raz (cez `release.yml`); samostatné workflowy sú ručné.
- CI beží na Ubuntu 24.04, lebo Playwright na novšom obraze nefungoval.
- Preklady sú v `lib/i18n.js` a čisté funkcie prehrávania (typ streamu, archív, verzie, názvy kanálov) v `lib/playback.js`; testy ich importujú priamo. Prvý krok rozdelenia `app.js`.
- Odstránený mŕtvy kód (Xtream formulár, vyhľadávanie kanálov, CDN fallback URL vrátane `@latest`) a nepoužité PNG súbory v repozitári.
- README je prepracované: ukážky, stiahnutie, prvé spustenie, ovládanie a riešenie problémov. Podrobnosti sú v `PLAYLISTS-EPG.md`, `ANDROID.md`, `WEB-PLAYBACK.md` a `DEVELOPMENT.md`.

## [1.4.0] — 2026-11-11

### Audit, výkon a voliteľný Vercel relay — 2026-11-11

- Web môže prehrávať bez lokálneho bridge cez samostatný `/api/stream`, až po výslovnom potvrdení spotreby mesačného limitu dát. Režimy priamo → Vercel a iba Vercel, trvalé varovanie v lište a lokálny odhad prenosu. Predvolené priame/lokálne Auto sa nemení.
- Relay používa overené DNS s pripnutými keep-alive spojeniami, kontrolované redirecty, Range, HLS rewriting, časové limity, cancellation a obmedzenia súbehu. `TCLV_VIDEO_RELAY=off` ho vypne. Vercel limity a zákaz proxy v jeho fair-use podmienkach sú výslovne uvedené v UI a dokumentácii; funkcia nebola nasadená.
- EPG opätovne používa dva jazykové `Intl.DateTimeFormat` namiesto tisícov konštrukcií pri každom vykreslení. Stavové media listenery sa pri novom štarte zrušia; oneskorené chyby starého zdroja neoznačujú nový stream za chybný. Aktualizácia statusu nepoužíva ID ako CSS selektor.
- VLC/mpv sa spúšťajú cez `spawn` s ignorovaným výstupom, aby dlhé logovanie neukončilo prehrávanie po prekročení `execFile` buffera.
- Bridge zachováva práve používané media tickets, pred vytvorením manifestu overuje kapacitu, rozpozná komprimované extensionless HLS a bezpečne spracuje čiastočné manifesty. Neobjektové JSON požiadavky dostanú 400.
- Cielené bezpečnostné opravy tranzitívnych závislostí: `fast-uri` 3.1.9, `follow-redirects` 1.16.3, `rimraf` 6.1.4/`glob` 14.0.5 a obmedzený override zraniteľných `minimatch` 7–11.0.0 na 11.0.8. Bez `npm audit fix --force`; aktuálny audit nehlási zraniteľnosti.
- Regresné testy relay sú súčasťou CI. Opravený Windows testovací HTTP fixture pre Android limit 64 MiB, bez zmiernenia produkčného limitu. Merania, rozsah, overenie a zostávajúce riziká sú v [AUDIT-2026-11.md](AUDIT-2026-11.md).

### Webové prehrávanie — 2026-10-24

- [WEB-PLAYBACK.md](WEB-PLAYBACK.md) zaznamenáva kontrolu dátových ciest, pôvodné problémy UX, dokončené kroky a hranice overenia.
- Electron aktualizovaný z 43.8.0 na 43.8.3 v rovnakej hlavnej vetve kvôli bezpečnostnej oprave certifikátov (GHSA-jr5w-w6x2-84p9); následný npm audit nehlási zraniteľnosti.

- Nastavenia siete majú sprievodcu **Pripravte pomocníka → Spustite TCLV Bridge → Potvrďte tento prehliadač**. Nad videom je prístup k nastaveniu a stav aktuálnej cesty videa. Nové pripojenie sa schvaľuje v lokálnom okne s adresou webu; kód sa štandardne neprepisuje. Po schválení sa čakajúce prehrávanie zopakuje. Ručný kód pre staršie verzie a ZIP zostávajú dostupné ako záloha.
- Pridaný samostatný `TCLV-Bridge-Setup.exe` pre Windows 10+ x64: inštalácia iba do účtu používateľa, pribalený pripnutý a SHA‑256 overený Node.js runtime, odkazy v Štarte a odinštalovanie. Nevyžaduje administrátora, samostatný Node.js, rozbaľovanie ani príkazy. Nespúšťa sa automaticky po prihlásení a nemení hlavnú Windows/Android aplikáciu. Vercel build vytvorí EXE aj ZIP z rovnakého runtime bez opakovaného sťahovania.
- Tlačidlo **Spustiť nainštalovaný bridge** používa `tclvbridge://open`. Registrácia protokolu obsahuje pevný príkaz bez `%1`; URL, tokeny a argumenty z odkazu sa neodovzdávajú. Spustenie z webu používa pevné `--from-web`, využije už bežiaceho pomocníka a ponechá aktuálnu kartu aj čakajúci stream. Odkaz zo Štartu a dokončenie inštalácie používajú `--open` a otvoria sprievodcu. Odinštalovanie odstráni registráciu iba vtedy, ak stále patrí tejto inštalácii.
- Potvrdenie prehliadača má dvojminútovú platnosť, samostatný dôkaz pre vyzdvihnutie výsledku, CSRF ochranu a jednorazové spracovanie; session token nie je súčasťou potvrdenia ani externého odkazu. Schválená relácia je viazaná na pôvod webu, uchováva sa v `sessionStorage` karty najviac 12 hodín a po reštarte pomocníka prestane platiť. Nové spárovanie rovnakého webu nahradí jeho predchádzajúcu reláciu.
- UI a návody vysvetľujú požiadavku rovnakého počítača, povolenie lokálnej siete, zablokované okno potvrdenia, zrušenie a vypršanie. Windows pomocník na inom PC neslúži telefónu ani TV. Režimy videa a **Vypnúť vzdialený proxy** sú v pokročilých nastaveniach; vzdialený source proxy zostáva predvolene vypnutý.
- Video pokračuje priamo alebo cez loopback mimo Vercel video proxy. Stránka, knižnice a stiahnutie pomocníka stále spotrebúvajú hostingový prenos; voliteľný vzdialený source proxy pre playlisty/EPG používa kapacitu hostingu, ak ho používateľ zapne. Bridge nemení kodeky/DRM ani geo-obmedzenia.
- Overenie finálnych zmien: `npm run check` s JDK 21 má 303 úspešných testov a 2 Windows-only testy vynechané na Linuxe. Prešli spoločný aj Vercel Chromium balík a nový skutočný tok schválenia/odmietnutia/zrušenia, fallback po zablokovaní okna, lokálny prenos média a mobilné zobrazenie. Produkčný Vercel build prešiel aj po čistom `npm ci --include=dev --ignore-scripts`; vznikol EXE aj ZIP. Regresné testy chránia aj pred stratou novej relácie starším discovery/401 výsledkom.
- Cielené `tests/bridge-build.test.js`: 11 testov prešlo, 2 Windows launcher testy boli na Linuxe vynechané; syntax, ESLint a whitespace kontrola prešli. Skutočný pripnutý Linux NSIS zostavil EXE s overeným Windows runtime. Inštalátor je nepodpísaný a nebol spustený na fyzickom Windows; inštaláciu, systémové upozornenia a spustenie cez protokol treba overiť na cieľovom systéme. Binárne balíky sa necommitujú.

### Added

- Kompatibilita s IPTVPlaylistgen 2.6.0 (`ccd1a63`): XSPF `<meta rel="tvg-id">`, tvg-name/krajina/skupina a dostupné EPG/catchup metadáta; zachované logo, stream URL aj pôvodná tvorba interného ID. M3U číta zdroje `url-tvg`/`x-tvg-url` aj `tvg-url` jednotlivých staníc a doplní nové EPG aj popri už existujúcich zdrojoch. Konkrétne tvg-url majú prednosť a neobmedzia sa na tri heuristické zhody; celkový limit automatického objavovania zostáva 12 adries. XML a jeho gzip variant sa pri objavovaní/importovaní zoznamu neduplikujú.
- Prednostné gzip sťahovanie overených verejných Open‑EPG XML adries s fallbackom na pôvodné XML; uložené URL sa nemenia. Tri skutočné dvojice XML/gzip mali zhodný rozbalený SHA‑256 a úsporu 85,8–91,0 %. Ostatné XML adresy sa automaticky neprepisujú.
- Lokálny import `.m3u.gz`/`.xspf.gz`, obnovenie súborového vstupu pre opätovný výber a [EPG-COMPATIBILITY.md](EPG-COMPATIBILITY.md) s meraniami a postupom generátor → lokálny M3U → prehrávač. Aktuálny generátor do XSPF EPG URL neexportuje; generátor sa nemenil.

- Pri každom EPG zdroji sa zobrazí stav a konkrétny problém: HTTP kód, TLS, timeout, XML, limit veľkosti alebo chýbajúca cache. Rozlíšené sú prázdne/staré/budúce EPG, nesúlad staníc a chýbajúci aktuálny program. Diagnostika nevypisuje súkromnú URL ani token; ručná obnova hlási aj načítaný zdroj bez relevantného aktuálneho programu.
- Export má priebežný stav, blokovanie duplicitného spustenia a voľbu **Pridať aj stiahnutú EPG cache**. Predvolená záloha zachová všetky playlisty, lokálne EPG, pôvodné adresy/prihlasovacie údaje a nastavenia; vynechá veľké XML stiahnutých sieťových EPG, ktoré sa po importe obnovia zo zdrojov.
- [IMPROVEMENTS.md](IMPROVEMENTS.md) obsahuje šesť prioritných návrhov po preskúmaní celej histórie 0.1.0–Unreleased a aktuálneho kódu, s dôvodmi a kritériami overenia. Ide o návrhy ďalšej práce.

- Android mediálny panel zobrazuje aktuálny program z EPG. Metadata sa dopĺňajú po načítaní/obnove EPG bez reštartu streamu; natívna služba každých 30 sekúnd sleduje hranice uložených programov aj pri pozastavenom WebView. Rozvrh je obmedzený na 24 hodín, 48 programov na kanál a 16000 záznamov v celej odovzdanej queue.
- Na všetkých platformách pribudlo v Nastaveniach pri EPG zdrojoch tlačidlo **Obnoviť EPG teraz**. Obíde cache aktívnych sieťových zdrojov, znovu spracuje lokálne uložený obsah, počká na existujúcu automatickú obnovu a potom vynúti vlastné načítanie. Stav sa zobrazuje v menu, opakované kliknutia sú počas práce blokované.
- Webová sekcia Sieť obsahuje **Vypnúť vzdialený proxy**: vymaže uložený source proxy, zachová párovanie lokálneho bridge a používa len priame/lokálne sťahovanie. Video už používa direct/loopback tok; stránka, knižnice a bridge ZIP naďalej používajú hostingový prenos.

### Fixed

- Reprodukované nulové priradenie EPG pri XSPF z generátora: ignorovaný meta tvg-id, kolízie normalizovaných HD/SD/SK/CZ aliasov a presný, ale starý HD rozvrh. Nový `lib/epg.js` rozlišuje krajinu/identitu, uprednostní aktuálny rozvrh rovnakej stanice, zohľadní tvg-url a vyberie jeden rozvrh zdroja. Nejednoznačné rôzne stanice sa nehádajú; worker filtruje aj podľa krajiny playlistu.
- Vypršaný krátky program neprekryje stále bežiaci dlhší program pri prekrývajúcich sa záznamoch. Cache výberu rozvrhu sa obnovuje pred pravidelným UI refreshom.
- M3U oddeľuje názov až čiarkou mimo úvodzoviek a dekóduje XML entity v atribútoch exportovaných generátorom. HTML/prázdny zdroj sa odmietne pred uložením nového playlistu; neplatná sieťová obnova neprepíše posledný platný obsah. Pri zlyhaní aktivácie sa obnoví predchádzajúci výber. XML názvové priestory XSPF sú podporované.
- Overené, že Open‑EPG `slovakia1.xml` aj `.xml.gz` dňa 17. 10. 2026 končia o 06:00 UTC napriek dátumu súboru 17‑10‑26; hlásenie starého programu je správne. Gzip nemení aktuálnosť dát, rozbalenú Android cache ani 3 MiB limit Vercel source proxy.

- Opravené rizikové dátové cesty z hlásenia zamrznutia exportu na Redmi Pad 2/Android 16: JSON sa serializuje po menších častiach, natívny most neuchováva celú zálohu v PluginCall a SAF kopírovanie beží na pracovnom vlákne. Limit je 256 MiB, najviac dva rozpracované exporty; chyba/zrušenie odstránia dočasný súbor a nemenia zdrojové dáta.
- Android sieťové EPG sa sťahuje, dekomprimuje a prevádza na UTF-8 priamo do súkromného súboru. Gzip sa rozpozná podľa obsahu, podporujú sa XML encoding deklarácie aj UTF-16 BOM. Worker číta lokálnu URL postupne; celé XML už neprechádza CapacitorHttp JSON mostom. Použité aj pre pridanie URL, import zoznamu a automatické EPG z playlistu; zachovaný `.xml.gz` → `.xml` fallback.
- Natívne EPG má sekvenčné sťahovanie, rozpočet 60 s, connect/read najviac 15 s, limity 64 MiB pred/po dekompresii aj pre UTF-8 výstup a súkromnú cache do 256 MiB. Posledný dobrý súbor sa nahradí až po úspešnej kontrole úplného XMLTV. IndexedDB uchováva len interný kľúč namiesto sieťového XML; kľúč sa do prenosnej zálohy nedostane.
- Výmena lokálneho playlistu znovu prefiltruje uložené EPG pre jeho kanály aj bez sieťového sťahovania; výsledok filtrovaný pre prázdny/starý playlist sa už nepoužije pre nový výber.
- Párovanie EPG používa diakritiku, samostatné HD/SD/UHD označenia, bežné krajinné prípony a viac XMLTV display-name. XSPF zachová `<identifier>` aj `tvg-id`. Presné ID má prednosť, nejednoznačné aliasy nevyberú náhodnú stanicu; filter workeru používa rovnaké pravidlá ako UI.
- Neúspešné automatické obnovy EPG majú odklad 1 minúta až 1 hodina, ktorý ručné obnovenie obíde. Zdroj pridaný počas inej obnovy počká a potom sa samostatne načíta. Pri parsovaní bez playlistu sa neuchováva celý nepotrebný programový rozvrh.

- Návody pre GitHub Actions výslovne rozlišujú nový build vetvy `main` od opakovania starého behu/tagu. Log z 17. 10. 2026 používal `v1.3.0` → `53a7e73`, preto opakoval už opravenú chybu Windows testov; tag neobsahuje novšie commity `cbeb650` a `7761bb5`.
- Android artwork sa na pozadí prevádza na štvorcový 512px obrázok so zachovaným pomerom strán a okrajom; široké logo sa nepripravuje na výplň orezom. Výstup aj dekódovanie majú obmedzené rozmery a aktuálny obrázok sa cachuje.
- Výber kvality vrátane položky „Natívna“ je na všetkých platformách presunutý do Nastavení a neprekrýva video. EPG akcie sa na úzkej obrazovke zalamujú.
- Obnova EPG overí kompletný XMLTV dokument ešte pred nahradením posledného dobrého obsahu. Worker odmieta aj odpoveď prerušenú v otváracom tagu, ktorú SAX inak prijal. Vynútené načítanie používa revalidáciu aj pri natívnom HTTP.
- Migrácia starej loopback proxy adresy vo webovej verzii už nenastaví Vercel source proxy. Používateľom vypnuté vzdialené sťahovanie sa samo nezapne.
- Opravená strata fokusu po `End` a pri pohybe späť vo virtualizovanom zozname kanálov, reprodukovaná z CI logov v Chromium 156. Doplnené riadky sa vkladajú do poradia playlistu, posuv sa zachováva a automatické browser scroll anchoring je pre zoznam vypnuté.
- Virtuálne okno zostáva na konci plné (najviac 70 riadkov). D-pad nevykresľuje zoznam znova, pokiaľ je cieľový riadok už dostupný; výmena playlistu vráti posuv na začiatok.
- Odstránené štyri staré gitlink odkazy v `.codex-worktrees`, ktoré bez záznamov v `.gitmodules` spôsobovali warning pri upratovaní GitHub Actions checkoutu. Lokálne pracovné adresáre sa nemažú.
- Opravený Windows testovací fixture Electronu: URL dôveryhodného hlavného rámca sa teraz odvodzuje zo skutočnej cesty odovzdanej do `loadFile`, vrátane písmena disku a URL kódovania. Pevná linuxová URL spôsobovala falošné odmietnutie `Untrusted caller` a následnú neošetrenú chybu v testoch spúšťania VLC/mpv.

### Tests

- Po doplnení kompatibility/gzip prešlo 229 unit testov (2 Windows testy na Linuxe vynechané) a oba Chromium balíky. Nové testy pokrývajú gzip XSPF/M3U import, meta ID/logo/skupinu/URL, starý HD + aktuálny SK/CZ zdroj, gzip EPG discovery pri existujúcich zdrojoch, XML entity/čiarky, odmietnutie HTML bez zmeny dát, konzistentný výber zdroja a prekrývajúce sa programy.
- Na skutočnom verejnom Open‑EPG XML a syntetickej XSPF stanici sa výsledok zmenil z prázdneho ID/0 programov na presné ID/44 programov s aktuálnym slovenským titulom; český variant bol vylúčený. Poskytovateľské súbory ani používateľské dáta nie sú súčasťou testov/repozitára. `npm run verify` generátora prešlo.

- K 17. 10. 2026 prešlo 221 testov a 2 Windows testy boli na Linuxe vynechané; lint, privacy check a kontrola verzie prešli. Chromium integrácia pre `dist/web` aj `dist/vercel` pokrýva export viac MiB, zachovanie súkromných URL/lokálneho obsahu, voliteľnú cache, sekvenčné kúsky, reakciu UI, zrušenie/chybu zápisu, reálny worker nad viac než 15000 programami, EPG diagnostiku/párovanie a zachovanie posledného dobrého programu po chybe.
- Nový JDK test kompiluje produkčné `FileExports`/`SourceCache` s minimálnymi Android I/O stubmi a spúšťa skutočný lokálny HTTP server so 64 MiB Java heapom: Unicode export, cleanup, gzip bez prípony, redirect, HTTP 404, windows-1250/UTF-16, veľkostné limity a dekompresný nadlimit bez zničenia cache. Pri chýbajúcom JDK sa tento test preskočí. Nenahrádza fyzický SAF/HyperOS test.
- Android debug zostavenie a lint prešli. Priame overenie na používateľovom Redmi Pad 2 s Androidom 16 ani dostupnosť jeho konkrétnych EPG adries neprebehli; opravené sú potvrdené chyby kódu a doplnené rozlíšenie príčin pri zdroji. Veľký JSON import naďalej potrebuje pamäť pre celý dokument.

- Browser test predvolene používa Chromium pribalené k Playwright, rovnako ako CI. Voliteľná cesta `CHROMIUM_PATH` ostáva podporovaná.
- Namiesto pevného čakania 80 ms test kontroluje fokus počas ôsmich vykresľovacích rámcov. Na 1000 kanáloch opakuje `Home`/`End` a pohyb 81 riadkov oboma smermi; overuje poradie, viditeľnosť, limit DOM a výber kanála bez nechceného prehratia.
- Po opravách prešli `npm run check` (217 testov, 2 vynechané) a Chromium integrácia pre `dist/web` aj `dist/vercel`, vrátane ručnej obnovy cez cache, chybného XML, súbehu obnovovania, umiestnenia kvality a webového bypassu bez Vercel proxy volaní.
- Doplnené testy deduplikácie/retry Android EPG metadát bez nového spustenia prehrávania a vypnutia vzdialeného proxy bez zrušenia lokálneho párovania. Android `assembleDebug` aj `lintDebug` prešli.
- Bežné CI teraz spúšťa úplné `npm run check` aj na Windows runneri, aby sa platformové chyby zachytili pred samostatným Windows buildom. Test IPC odmietnutia navyše overuje cudzieho sendera aj nesprávnu URL a potvrdzuje, že nespustili externý proces.

---

## [1.3.0] — 2026-10-16

Implementácia komplexného auditu A01–A18, natívne Android prehrávanie a úpravy výkonu aj ovládania. Podrobná mapa nálezov a overení: [IMPLEMENTATION.md](IMPLEMENTATION.md).

### Android

- Pridaný integrovaný Media3/ExoPlayer ako predvolený Android prehrávač s hardvérovým dekódovaním a fallbackom dekodéra. Obraz je priamo v aplikácii; externé prehrávače zostávajú voliteľné.
- Prehrávanie vlastní foreground `MediaSessionService`, takže pri zapnutej voľbe pokračuje na pozadí a pri zhasnutí displeja nezávisle od WebView. Vypnutie voľby pozastaví interný prehrávač pri opustení aplikácie.
- Systémový mediálny panel obsahuje názov/logá kanála, play/pause a dostupné predchádzajúce/nasledujúce kanály. Pridaná integrácia zamknutej obrazovky, Bluetooth, audio focusu a odpojenia slúchadiel; prístup k session je obmedzený na dôveryhodné ovládače.
- Manuálny obraz v obraze (PiP) z Nastavení, opätovné pripojenie k službe po obnove Activity a synchronizácia ovládania pri návrate do aplikácie.
- Natívny video povrch sleduje polohu prehrávača; pri otvorení nastavení/detailu sa skryje. Výber natívnej kvality je v Nastaveniach, aby ho povrch neprekrýval. Zachované podržanie na odomknutie obrazu.
- Buffer má cieľ 16 MiB a 5–20 sekúnd; na low-RAM zariadeniach 8 MiB a automatickú preferenciu najviac 720p, ak je variant dostupný. Kvalitu možno zmeniť ručne. Natívny režim používa jeden video obraz; dva webové sloty ostávajú vo webových prehrávačoch.
- Odstránený manuálny neobmedzený wake lock; sieťové prebúdzanie spravuje prehrávač. Aktualizovaná obsluha systémového Back vrátane Android predictive Back.
- Export cez Storage Access Framework uchováva dáta samostatne pre každé volanie. Automatické cloudové zálohy a prenos súkromných dát zariadenia sú v manifest/resources vylúčené.
- Generovaný Android projekt používa Media3 1.11.1, minSdk 24 a targetSdk 36. `versionName` pochádza z package.json; `versionCode = major * 1000000 + minor * 1000 + patch` (1.3.0 → 1003000).

### Diaľkový ovládač a prístupnosť

- Zjednotená D-pad obsluha bez dvojitého posunu fokusu. Android smerové udalosti smerujú na aktívny DOM prvok; hardvérové OK zostáva skutočnou browser udalosťou pre vstupy a výber súborov.
- Fokus sa zachováva pri obnove zoznamov; Home/End fungujú aj vo virtualizovanom zozname. Natívne ovládanie odovzdá šípky späť navigácii aplikácie.
- Dialógy a nastavenia izolujú fokus, blokujú ovládanie pozadia a po zatvorení obnovia pôvodný prvok. Back najprv zatvára otvorenú vrstvu UI.
- Obľúbené a archív sú samostatné akcie bez nechceného spustenia kanála. Prepínače pozadia/autostartu majú prístupné stavy a ovládanie.

### Súkromné dáta a zálohy

- Lokálne playlisty a EPG vrátane pôvodného obsahu prežijú reštart v súkromnej IndexedDB; doplnená migrácia starších dát.
- Úplná súborová JSON záloha v2 obsahuje dostupný zdrojový text, pôvodné URL/prihlasovacie údaje, aktívny playlist, obľúbené, jazyk, prehrávače a proxy nastavenia. Heslá sa pri exporte nenahrádzajú nepoužiteľnými zástupnými hodnotami.
- Import v1/v2 pred uložením validuje schému, typy, URL, unikátne ID a povolené prehrávače; neplatný import nemení existujúce dáta. Opravené obnovenie vypnutého proxy a neplatného aktívneho ID.
- Prenos medzi zariadeniami prebieha iba explicitným lokálnym exportom/importom súboru. Repozitár neobsahuje používateľské playlisty, stanice ani prihlasovacie údaje.
- Rozšírený `.gitignore` pre súkromné adresáre, playlisty, zálohy, podpisové kľúče, testovacie výstupy a binárne balíky. `privacy:check` kontroluje sledované/staged súbory; testy používajú syntetické zdroje `.example`.

### Playlisty, EPG a výkon

- Staršia odpoveď pri súbežnom načítaní už neprepíše novší výber playlistu. Odstránenie aktívneho playlistu správne aktivuje ďalší alebo zastaví prehrávanie, ak neostáva žiadny.
- Výber kanála sa overuje voči aktuálnemu playlistu a pamätá samostatne pre každý zdroj.
- Pravidelná obnova playlistov po 15 minútach a EPG po 6 hodinách aj počas dlhej relácie; opätovná aktivácia aktívneho sieťového playlistu vynúti refresh. Pri chybe zostáva posledný použiteľný obsah.
- XMLTV SAX parser beží vo worker vlákne, nezískava externé XML entity, filtruje relevantné kanály a časové obdobie a vytvára indexy pre vyhľadávanie programov. Súbežné parsovania rovnakého zdroja zdieľajú úlohu.
- Kanály a EPG používajú virtualizované riadky; parser generuje unikátne ID lineárne aj pri opakovaných názvoch. Aplikácia aj testy používajú jeden produkčný parser vrátane catchup metadát.
- Najviac dve súbežné EPG sťahovania, limit zdroja 64 MiB pred aj po gzip dekompresii, timeout 45 sekúnd a limit importu zálohy 256 MiB.
- Obmedzené logo fallbacky, lazy loading a preferencia provider/cache loga; verejné logo indexy sa nesťahujú na prázdnej úvodnej obrazovke. Zredukované náročné animácie.
- Asset loader zdieľa rozpracované načítanie a po chybe umožní opakovanie. Opravené HLS menu kvality, kompatibilita jPlayer s jQuery 3.7.1 a kopírovanie MPEG-TS knižnice/fontu Video.js.
- Opravené rušenie druhého video slotu vrátane fatálnej HLS chyby tak, aby nezrušilo platný bridge fallback.

### Windows

- Electron sandbox, context isolation a vypnutý Node v renderer vrstve; kontrola pôvodu/frame IPC, zákaz cudzích navigácií, popupov a pripojenia webview, obmedzené permissions.
- Jedna inštancia aplikácie, zotavenie po zlyhaní renderer procesu a CORS úprava obmedzená na media/XHR požiadavky okna aplikácie.
- VLC/mpv sa spúšťajú asynchrónne bez shellu s oddelenými argumentmi a potvrdením výsledku. Podporované `TCLV_VLC_PATH`/`TCLV_MPV_PATH`; vlastné procesy sa ukončia pri prepnutí alebo zatvorení aplikácie.
- Distribučný zoznam súborov vylučuje nepotrebné `node_modules` a súkromné dáta; overený `app.asar` má 53 súborov, približne 2,6 MiB.

### Web, bridge a bezpečnosť

- Browser režimy Auto/direct/local-bridge, párovanie, pokyny na opätovné pripojenie a automatické zopakovanie prehrávania po spárovaní vrátane multiview.
- Samostatný Windows TCLV Bridge ZIP s launcherom a pripnutým, SHA-256 overeným Node.js 24.19.0 runtime/licenciou; Node netreba inštalovať. Launcher overuje úplné rozbalenie ZIP.
- Bridge používa loopback, autentifikáciu/povolené origins, nepriehľadné media tickets, HLS prepisovanie, overené presmerovania a DNS, range požiadavky a rušenie upstreamu.
- Video ide priamo od poskytovateľa alebo cez lokálny bridge; Vercel proxy neprenáša video. Vzdialený source proxy je predvolene vypnutý; lokálny spárovaný bridge funguje aj pri vypnutom vzdialenom proxy.
- Serverový source-only proxy pripína overenú verejnú DNS adresu pre každé spojenie/presmerovanie, odmieta cudzie browser origins a obmedzuje obsah na 3 MiB a 15 sekúnd. Limity sú 30 požiadaviek/minútu na klienta a 8 súbežných požiadaviek na proces.
- Zdieľaná CDN cache je len pre známe verejné zdroje bez query; odpovede s poskytovateľskými údajmi ostávajú súkromné. Odstránené raw URL z EPG varovaní v konzole.
- CSP v HTML aj hosting konfigurácii, referrer policy a lokálne pribalené player knižnice bez runtime `@latest` CDN alebo Google Fonts. Build zlyhá pri chýbajúcom povinnom assete.
- Browser build je izolovaný v `dist/vercel`; bridge integrácia sa pripája iba k nemu. Nový webový profil používa HTML5 a uložená voľba sa zachováva.

### Zostavenie, závislosti a dokumentácia

- Aktualizované závislosti vrátane Capacitor 8.5.3, Electron 43.8.0, HLS/Video.js, Undici, SAX a testovacích nástrojov; opravené tranzitívne závislosti Electron downloadera a Xcode UUID.
- Node.js >=22.19, odporúčaný Node 24. CI používa Node 24, `npm ci`, GitHub Actions pripnuté na konkrétne commity, privacy guard, lint, audit, unit/browser kontroly a kontrolu release verzie.
- Android release workflow vyžaduje existujúci súkromný signing kľúč zo Secrets a overí podpis pred publikovaním; bez neho zlyhá. Kľúče ani heslá sa neukladajú do zdrojov.
- PowerShell update skripty kontrolujú návratové kódy externých príkazov a používajú `npm ci`. ESLint/Vitest konfigurácie majú explicitnú príponu `.mjs`.
- Doplnené distribučné licencie a THIRDPARTY vrátane Blue Oak Model License 1.0.0 pre SAX a Apache-2.0 pre Media3; README a platformové návody opisujú finálne správanie, signing aj limity.

### Overenie a zostávajúce obmedzenia

- `npm run check`: 213 úspešných testov, 2 vynechané; kontrola verzie, privacy guard a lint prešli. `npm audit`: 0 zraniteľností celkovo aj v produkčných závislostiach.
- Chromium integrácia prešla pre webový aj Vercel/bridge bundle vrátane skutočného worker parsovania, súbehu playlistov, 1000-kanálového zoznamu, fokusu, exportu/importu a fallbacku druhého slotu.
- Vercel build vrátane bridge runtime prešiel; Android `assembleDebug`/`lintDebug` prešli a podpis aj verzia debug APK boli overené.
- Windows x64 unpacked/portable build prešiel. Electron smoke test na Linuxe overil štart UI, worker a IPC. Testovací EXE je nepodpísaný a bez úpravy Windows ikony/metadát pri krížovom zostavení; APK má debug podpis. Binárne buildy nie sú súčasťou commitu ani publikovaného release.
- Úplný NSIS installer v Linux prostredí vyžadoval nedostupné Wine; zostavenie zostáva nakonfigurované na Windows runneri. Fyzický Windows/Android TV, kodeky, napájanie, PiP a správanie konkrétneho firmvéru potrebujú overenie na zariadení.
- Vzhľad systémovej mediálnej karty a hornej kapsuly určuje Android/výrobca. Produkčný Android release potrebuje pôvodný stabilný podpisový kľúč; limity celého hostingu treba riešiť distribuovanou kvótou hostingu.

---

## [1.2.0] — 2026-07-18

### Android TV/tablet stability, EPG reliability, Material 3 retheme

Najväčšia dávka zmien od 1.1.13 — pokrýva niekoľko PR (#90–#109) zameraných na
reálne nahlásené problémy na fyzických zariadeniach (Xiaomi Mi TV MSSP3,
Redmi Pad 2): pády pri štarte, čierna obrazovka, nefunkčné EPG, zaseknuté UI
pri prepínaní panelov a nulová spätná väzba pri exporte súborov.

#### Added
- **EPG zoznam — import/export (.txt)** — Nastavenia › EPG zdroje › `Export EPG` / `Import EPG`. Textová šablóna vo formáte `Nazov = URL` (komentáre cez `#`), pripravená na úpravu v ľubovoľnom textovom editore. `templates/epg-sources-template.txt` slúži ako referenčný vzor.
- **Natívny "Uložiť ako" dialóg na Androide** — export EPG zoznamu aj zálohy nastavení teraz otvára skutočný Storage Access Framework picker (`ACTION_CREATE_DOCUMENT`) cez nový `TCLVPlayerPlugin.saveTextFile()`. Predtým export na Androide ticho zlyhával — `<a download>` blob-URL trik, na ktorý appka spoliehala, vo WebView bez `DownloadListener` nič neurobí.
- **D-pad navigácia pre TV diaľkové ovládanie** — šípka doprava zo zoznamu kanálov skočí na horné ovládače (zámok/CH/EPG/nastavenia), šípky vľavo/vpravo/dole v hornej lište, focus trap v Nastaveniach (Tab/Shift+Tab, `inert` pozadie), zdieľaná `handleBackAction()`/`handleBackStep()` logika pre Escape aj hardvérové tlačidlo Späť.
- **Natívne preposielanie tlačidiel diaľkového ovládania** (Back/Info/Guide/Channel Up/Down) z Androidu do WebView cez `dispatchKeyEvent`.

#### Fixed
- **Android crash pri štarte** — `values/styles.xml` obsahoval API 28+/29+ atribúty (`windowLayoutInDisplayCutoutMode`, `enforceStatusBarContrast`, …) v základnej téme; presunuté do `values-v28`/`values-v29`. Odstránený aj nefunkčný `StatusBar` plugin blok z `capacitor.config.json` (`@capacitor/status-bar` nie je závislosť).
- **Čierna obrazovka a zaseknuté UI na reálnom Android TV hardvéri** — workaround pre emulátorový bug (`WebView.setLayerType(LAYER_TYPE_SOFTWARE)`) sa aplikoval na *všetky* Android TV zariadenia vrátane reálneho hardvéru, čo nútilo celý WebView (scroll, video, animácie) cez CPU renderovanie namiesto GPU. Teraz sa aplikuje iba na skutočné emulátory (heuristika cez `Build.FINGERPRINT`).
- **EPG zdroje sa CORS chybou vôbec nenačítali na Androide** — appka považovala Android za "natívnu" platformu bez potreby CORS proxy, no priamy `fetch()` vo WebView CORS aj tak vynucuje. Textové načítanie (EPG XML, M3U/XSPF) na Androide teraz ide cez natívny `CapacitorHttp` bridge (mimo WebView, mimo CORS).
- **Import nastavení pridal EPG zdroje do zoznamu, no nikdy nesťahol ich obsah** — `importSettingsFromFile()` teraz explicitne volá `reloadEpgSources()` namiesto spoliehania sa na vedľajší efekt aktivácie playlistu (ktorý pri lokálnom playliste bez uloženého textu vôbec nenastal).
- **Sekvenčné sťahovanie EPG zdrojov** — viacero EPG súborov sa sťahovalo jeden po druhom (`await` v cykle); pri 5–6 zdrojoch to vedelo trvať desiatky sekúnd, čo pôsobilo ako "EPG sa nenačíta". Teraz paralelne cez `Promise.allSettled`.
- **Parsovanie viacerých veľkých XMLTV súborov blokovalo hlavné vlákno** — `rebuildMergedEpg()` teraz medzi jednotlivými zdrojmi uvoľní vlákno (`yieldToMain()`), namiesto jedného dlhého synchrónneho bloku, ktorý pôsobil ako zamrznutie appky.
- **Animácia `width` na sidebar-i pri prepínaní CH panelu** — na slabšom Android TV/tablet hardvéri vynucovala layout reflow stoviek kanálových kariet pri každom prepnutí; na Android platforme je teraz prepnutie okamžité (`transition: none`).
- **`backdrop-filter: blur()` na Androide** — jeden z najnáročnejších GPU efektov (až 24px blur) vypnutý na Android platforme, nahradený plnou farbou pozadia.
- Escape v otvorenom custom-select dropdowne už zatvára iba dropdown, nie celý panel Nastavení (`stopPropagation()`).
- Nefunkčná `#epgSearch` cieľová položka pri D-pad navigácii zo sidebaru (skrytá mimo EPG guide) nahradená správnym prechodom na topbar.

#### Changed
- **Material 3 retheme** — vizuálna aktualizácia `styles.css`, konzistentné app ikony pre všetky Android mipmap density (`hdpi`–`xxxhdpi`), responzívne úpravy pre TV layout.
- HLS.js buffering na Androide odľahčený pre slabší hardvér (`maxMaxBufferLength: 60`, `lowLatencyMode: false`).
- EPG import/export tlačidlá skrátené na `Export EPG` / `Import EPG` v rovnakom štýle ako existujúce Export/Import zálohy nastavení.
- Nastavenia obsahujú hint odporúčajúci "Natívny" (externý) prehrávač pre staré/slabé Android TV zariadenia — hardvérové dekódovanie mimo WebView, podobne ako Smart IPTV.

#### Dependencies
- `@capacitor/android` a `@capacitor/cli` na `^8.4.1`, `video.js` na `^8.23.9`, `electron`/`electron-builder` na `^43`/`^26`, `vitest` na `^4.1.10`.

---

## [1.1.13] — 2026-06-15

### Android launch crash fix

#### Fixed
- **Android runtime crash** — natívne Android šablóny sú opäť Java zdroje, aby ich default Capacitor/Android Studio projekt reálne skompiloval bez Kotlin Gradle pluginu. Tým sa do APK dostane `MainActivity`, `TCLVPlayerPlugin` aj `BootReceiver` a aplikácia nespadne hneď pri štarte.

#### Changed
- **Android template sync** — `apply-android-template.mjs` preferuje `.java` šablóny a odstraňuje prípadné `.kt` duplicity v generovanom projekte.
- **Android dokumentácia** — README texty hovoria o Java native shelli namiesto Kotlin šablón.

---

## [1.1.12] — 2026-06-14

### Android Studio generation

#### Added
- **Android Studio generator** — novy `scripts/android-studio.mjs` pripravuje `dist/web`, vytvori alebo aktualizuje Capacitor `android/`, aplikuje native Android sablony, spusti `cap sync android` a doplni `android/local.properties` so SDK cestou.
- **NPM prikazy** — doplnene `android:generate`, `android:studio` a `android:apk` pre generovanie projektu, otvorenie Android Studio a debug APK build bez rucneho klikania.

#### Changed
- **Android update skript** — `scripts/update-android.ps1` pouziva jednotny Android Studio generator a volitelne vie rovno otvorit Studio alebo zostavit debug APK.
- **Android dokumentacia** — README a `native/android/README.md` vysvetluju generovany `android/` projekt, odporucany workflow a ignorovanie Android Studio artefaktov.

---

## [1.1.11] — 2026-06-14

### Player integrations and third-party licenses

#### Added
- **flv.js player** — samostatna volba prehravaca pre FLV/MPEG-TS streamy s lazy-load z vendor alebo CDN.
- **jPlayer** — samostatna HTML5 media volba cez jPlayer + jQuery pre alternativne prehravanie MP4/WebM; HLS/TS/FLV bezpecne padaju spat na existujuci HTML5 tok.
- **Licencie tretich stran** — doplneny `THIRDPARTY.md` s MIT, Apache-2.0 a Unlicense textami vratane `iptv-org/iptv`.

#### Changed
- **README credits** — doplnene kredity a zavislosti pre ArtPlayer, flv.js, jPlayer, Video.js, jQuery a iptv-org.

---

## [1.1.10] — 2026-06-14

### Android lock, sidebar and EPG polish

#### Added
- **Android prehravanie na pozadi** — v nastaveniach pribudlo Android tlacidlo na prehravanie na pozadi aj pri vypnutom displeji, backed by native partial wake lock.
- **Android Studio Kotlin template** — natívne Android triedy sú udržiavané ako Kotlin zdroje a `android:sync` ich kopíruje priamo do Android Studio projektu bez Java/Kotlin duplicít.

#### Fixed
- **Android sidebar hidden rezim** — treti stav sidepanelu v landscape teraz panel naozaj uplne skryje namiesto poskodeneho medzistavu.
- **Android lock** — zamknutie aj odomknutie prebieha iba cez 2-sekundove podrzanie zamku; kliknutie do plochy prehravania uz obrazovku neodomkne.
- **EPG timeline** — EPG panel uz nema presvitajuci pas medzi ovladanim a casovou osou.
- **Bodka aktivity streamu** — indikator sa zobrazi az pri realnej udalosti prehravania alebo chyby pre HTML5/Video.js/ArtPlayer.

---

## [1.1.9] — 2026-06-14

### Android fullscreen, lock and channel polish

#### Fixed
- **Android fullscreen** — natívne Android triedy sú generované v Java verzii, takže immersive fullscreen sa reálne kompiluje a systémové status/navigation bary sa opakovane skrývajú.
- **Android landscape layout** — fullscreen režim už nerezervuje bočný safe-area pás, ktorý zasahoval do sidebaru a staníc.
- **Android lock overlay** — odomykacie tlačidlo je skryté po zamknutí, zobrazí sa až po dotyku a odomknutie funguje cez dvojtap/dvojklik alebo 2-sekundové podržanie.
- **Android EPG preload** — aktívne EPG zdroje sa doťahujú pri otvorení aplikácie aj pri otvorení EPG panelu.
- **Logá staníc** — resolver používa aliasy aj pri `tv-logo/tv-logos` kandidátoch a nevyraďuje úspešne cacheované logo po predchádzajúcom dočasnom zlyhaní.
- **Bodka aktivity streamu** — indikátor má fixnú pozíciu v pravom hornom rohu logo bunky a nezasahuje do názvu stanice.

---

## [1.1.8] — 2026-06-14

### Android setup safety and layout

#### Fixed
- **Android lock overlay** — zamknutú obrazovku je možné odomknúť dvojtapom/dvojklikom alebo dlhým podržaním.
- **Android safe area rozloženie** — topbar v portréte rešpektuje systémovú lištu a sidebar/rail režim už nezasahuje do ikon staníc ani do videa.
- **Android sync/setup** — `android:sync` pripraví Capacitor Android projekt pri prvom použití a template patch sa nespustí nad neexistujúcim projektom.
- **Update skripty** — Windows aj Android update už predvolene nepoužívajú `git reset --hard`; tvrdý reset je dostupný iba cez explicitný `-ForceReset`.
- **Verzie dokumentácie** — `package.json`, `package-lock.json`, README badge a príklady výstupov sú zjednotené na `1.1.8`.

---

## [1.1.7] — 2026-06-06

### Android playback and layout

#### Fixed
- **Android prehrávanie** — predvolený/fallback prehrávač na Androide je `HTML5`, aby video ostalo v aplikácii namiesto prázdnej plochy po natívnom externom prehrávači.
- **Android EPG rozloženie** — v mobilnom EPG režime obsah vyplní dostupnú výšku, video ostáva hore a EPG panel dostane vlastnú scrollovateľnú plochu.
- **Android sidebar toggle** — tlačidlo skrytia panela je v EPG režime pripnuté k ľavej hrane pod video plochou aj v landscape.

---

## [1.1.6] — 2026-06-06

### Dropdown selection colors

#### Fixed
- **Prehrávač a jazyk** — oba výbery v nastaveniach používajú vlastný dropdown s oranžovým označením namiesto modrého natívneho highlightu.

---

## [1.1.5] — 2026-06-06

### EPG detail color polish

#### Changed
- **EPG detail** — azúrový akcent v hlavičke detailu programu je nahradený oranžovou farbou aplikácie.
- **Info tlačidlo** — tlačidlo `i` na infopanely je menej nápadné sivé a otvára detail aktuálne bežiaceho programu.

---

## [1.1.4] — 2026-06-05

### Selection color correction

#### Fixed
- **Oranžový štýl aktívnych prvkov** — aktívne kanály, playlisty, EPG zdroje a aktuálny EPG program sú opäť v pôvodnom oranžovom štýle.
- **Dropdown prehrávača** — natívny modrý highlight vo Windows/Chrome je nahradený vlastným sivým výberom iba v rozbaľovacej ponuke prehrávača.

---

## [1.1.3] — 2026-06-05

### EPG program detail

#### Added
- **Detail programu z EPG** — kliknutie alebo Enter/Space na programe otvorí detail s časom, dátumom, stanicou, popisom a metadátami z XMLTV.
- **Info ovládanie** — Android/GoogleTV tlačidlo Info otvorí detail aktuálneho alebo najbližšieho programu vybranej stanice.
- **Info tlačidlo na infopanely** — aktuálny panel stanice má malé `i` tlačidlo na rýchle otvorenie detailu programu.

#### Changed
- **Detailné okno** — zobrazuje sa ako vlastná najvyššia vrstva nad videom a EPG, s rolovateľným textom vo vnútri okna.

---

## [1.1.2] — 2026-06-05

### Selection color, logo stability, finer EPG controls

#### Changed
- **Výber v UI** — aktívne položky a select highlight používajú konzistentnú bledosivú farbu.
- **EPG posun a zoom** — šípky posúvajú časovú os po 1.5 h a zoom používa jemnejší krok `1.25x`.

#### Fixed
- **Logo flicker pri prepínaní kanálov** — zoznam kanálov sa pri prepnutí už celý neprekresľuje.
- **Logo cache** — úspešne načítané logo sa uloží podľa kanála a opakovane sa nepremieňa medzi zdrojmi.

---

## [1.1.1] — 2026-06-05

### Logo source resolver and legal notes

#### Added
- **Logo source chain** — samostatná sekcia v `app.js` drží poradie zdrojov: `iptv-org/api`, `tv-logo/tv-logos`, `Free-TV/IPTV`, `BKPepe/czech-channels-icons`, finálny `Free-TV/IPTV` retry.
- **iptv-org API integrácia** — `channels.json` a `logos.json` sa spájajú do primárneho indexu log podľa channel ID, názvu a alternatívnych názvov.
- **Logo fallback na úrovni obrázka** — ak logo URL zlyhá, UI automaticky skúsi ďalší zdroj v poradí.
- **Slovenská Legal sekcia** — README vysvetľuje, že aplikácia nehostuje videá ani streamy.

#### Changed
- **README** — zdroje log už popisujú nové GitHub/API fallback poradie.

---

## [1.1.0] — 2026-06-05

### Release 1.1 — Android fullscreen, simple UI, direct link import

#### Added
- **Android immersive fullscreen** — aplikácia skrýva status/navigation bary a používa čierne systémové plochy.
- **2-krokový sidebar** — šípka prepína `full -> logo rail -> hidden`.
- **Direct link import** — Google Drive file linky a Dropbox share linky sa normalizujú na download URL.
- **Lokálny logo index** — logá sa načítavajú z `lists/logos.md`.

#### Changed
- **PiP ovládanie** — Picture-in-Picture je v hornom menu nad prehrávaným videom.
- **Interaktívne vrstvy** — menu, overlaye, quality select a sidebar toggle sú nad video vrstvou.
- **Mobilný layout** — portrait aj landscape používajú rovnaký jednoduchý form factor pre web, Windows aj Android.
- **Playlist/EPG Use** — opätovné zapnutie alebo klik na aktívny sieťový zdroj vie zdroj znovu načítať.
- **README vizuál** — popis funkcií je zladený so zjednodušeným UI.

#### Removed
- **Xtream Codes panel v menu** — skrytý v používateľskom rozhraní.
- **Vyhľadávanie kanálov** — odstránené zo sidebaru; EPG vyhľadávanie zostáva.
- **Skupiny kanálov** — group taby nad zoznamom kanálov odstránené.
- **Ručná zmena loga stanice** — nahradené centrálnym `lists/logos.md`.

---

## [1.0.0] — 2026-06-04

### Release 1.0 — Tri platformy, bezpecnostny audit, stabilizacia

#### Added
- **Nativny Android player** — predvoleny systemovy prehravac cez Intent (ACTION_VIEW video/*), volitelne VLC/mpv
- **Lokálny proxy bridge** — `npm run proxy` spusti HTTP proxy na porte 3939, Vercel HTTPS stranka ho auto-deteguje
- **TV-logos integrácia** — automaticke nacitanie 10 000+ log kanalov z tv-logo/tv-logos GitHub repo
- **CDN-first loading** — na HTTPS sa player kniznice nacitavaju najprv z CDN, potom z vendor/
- **Geo-block hint** — pri chybe streamu na Verceli sa zobrazi tip o `npm run proxy`
- **CSP hlavicky** — Content-Security-Policy, X-Content-Type-Options, Referrer-Policy v vercel.json
- **Import validacia** — JSON import sanitizuje vsetky polia (type checks, allowlists, max dlzky)
- **Rate limiting** — tlacidla "Pridat URL" blokovane pocas nacitavania
- **Mobile FAB toggle** — floating tlacidlo na skrytie/zobrazenie zoznamu kanalov na mobile

#### Changed
- **HLS buffer tuning** — ExoPlayer-inspirovana konfiguracia (maxBufferLength=30s, retry=6x) na vsetkych platformach
- **ArtPlayer** — `muted: false` pri prepnuti kanala, rychlejsie auto-hide ovladacich prvkov
- **Proxy streaming** — api/proxy.js pouziva `pipeTo()` namiesto bufferingu, Content-Length passthrough
- **SSRF ochrana** — proxy blokuje IPv6, octal, decimal IP, fc00:/fe80: adresy
- **Electron exec whitelist** — `execFile()` akceptuje len `mpv` a `vlc`
- **Video reset** — `stopInternalPlayers()` cisti video src pre cistejsie prepnutie
- **Verzia** — bump na 1.0.0

#### Fixed
- **XSS v EPG timeline** — inline `onerror` handlery nahradene bezpecnym DOM API (`safeLogoImg()`)
- **Playlist reload** — sietove playlisty sa automaticky znovu stiahnu po reload stranky
- **ArtPlayer mute** — zvuk sa uz nestlmuje pri prepnuti kanala
- **ArtPlayer overlap** — PiP a quality tlacidla sa skryvaju ked je ArtPlayer aktivny
- **Spinner pri chybe** — ArtPlayer loading spinner sa zastavi pri chybe streamu
- **Mobile portrait layout** — sidebar sa da skryt, video sa roztiahne na celu obrazovku
- **HTML5 audio-only** — cistejsi video element reset medzi kanalmi

---

## [0.8.0] — 2026-06-02

### Faza 8 — Stabilizácia, EPG navigácia, CORS bypass

#### Added
- **EPG zoom a navigácia** — tlačidlá ◀ (−3h), ▶ (+3h) pre posúvanie časovej osi; + a − pre zoom (0.5x–4x rozsah)
- **HLS kvalita videa** — floating dropdown v prehrávači pre výber kvality (Natívna / 360p / 720p / 1080p)
- **Electron CORS bypass** — `onHeadersReceived` injektuje `Access-Control-Allow-Origin: *`, mazanie `Origin` z requestov (rovnaký prístup ako iptvnator)
- **EPG smart auto-load** — validácia stiahnutého EPG oproti kanálom v playliste, skip irelevantných zdrojov
- **EPG re-fetch pri štarte** — metadata v localStorage, plný text sa refetchuje pri každom štarte

#### Changed
- **Odstránené MPV/VLC** — len HTML5 / Video.js / ArtPlayer
- **Odstránený externý player kód** — spawn, intent://, IPC bridge, preload simplifikovaný
- **Video sizing** — `overflow: hidden` na player-stage, Video.js wrapper absolute positioning
- **Mobile layout** — player-stage max 30vh, kolapsuje keď neprehrváva
- **localStorage optimalizácia** — EPG text sa neukladá (len URL metadata), prevencia 5MB crashu

#### Fixed
- **STATUS_BREAKPOINT crash** — ukladanie plného EPG XML do localStorage prekročilo 5MB limit prehliadača
- **EPG načítavalo nesprávne zdroje** — albánske namiesto slovenských (chýbajúci filter)
- **Video overflow** — HTML5 a Video.js video pretekalo mimo player kontajnera

---

## [0.6.1] — 2026-06-01

### 🔧 Fáza 6.1 — Robustný CORS proxy a EPG retry

#### Added
- **Proxy fallback (encoded → raw)** — `loadTextFromUrl()` skúsi proxy s `encodeURIComponent(url)`, ak vráti chybu, skúsi s raw URL. Pokrýva rôzne formáty CORS proxy služieb.
- **HLS proxy fallback** — `tryHlsPlayback()` pri fatálnej chybe automaticky reštartuje s raw proxy URL formátom.
- **Auto EPG retry pri zmene proxy** — keď používateľ nastaví/zmení CORS proxy, automaticky sa znovu načítajú EPG zdroje z playlistu.
- **`proxyUrlRaw()`** — helper pre raw (nekódovaný) proxy URL formát.

#### Changed
- **Proxy placeholder** — zmenený z `corsproxy.io` na `api.allorigins.win/raw?url=` (spoľahlivejší).
- **`loadTextFromUrl()`** — úplne prepísaná s dual-proxy stratégiou (encoded + raw fallback).
- **`tryHlsPlayback()`** — pridaný `useRawProxy` parameter s automatickým retry.
- **CORS proxy change handler** — pri zmene proxy sa znovu spustí `autoLoadEpgFromPlaylist()` a reštartuje prehrávanie.

#### Fixed
- **Auto EPG bez proxy** — auto-detegované EPG sa pokúšalo načítať pred nastavením CORS proxy. Teraz sa retry spustí automaticky po uložení proxy.
- **Proxy 403** — `corsproxy.io` vracal 403 pre niektoré URL. Fallback na raw URL formát pokrýva alternatívne proxy služby.

---

## [0.6.0] — 2026-06-01

### 🔍 Fáza 6 — Opravy prehrávania, EPG a CORS (audit)

#### Added
- **Try-direct-first stratégia** — `loadTextFromUrl()` najprv skúsi priame pripojenie, až pri CORS chybe použije proxy.
- **HLS retry s proxy** — `tryHlsPlayback()` funkcia: hls.js najprv hrá priamo, pri fatálnej chybe automaticky reštartuje s CORS proxy (`xhrSetup`).
- **EPG active/inactive** — EPG zdroje majú `active` field s „Use" toggle tlačidlom. Neaktívne zdroje sa vynechajú z `rebuildMergedEpg()`.
- **EPG `.xml` fallback** — `autoLoadEpgFromPlaylist()` ak `.xml.gz` zlyhá, skúsi `.xml` verziu bez kompresie.
- **Auto-detekcia EPG z M3U** — `x-tvg-url` hlavička v M3U playlistoch je parsovaná. Relevantné EPG zdroje sa načítajú automaticky.
- **Podpora `.gz` EPG** — gzipované EPG súbory dekompresované cez `DecompressionStream` API.
- **Indikátor lokálny/sieťový** — zdroje playlistov aj EPG zobrazujú typ (lokálny súbor / sieťový URL).
- **SVG favicon** — oranžová ikona aplikácie (`favicon.svg`) s gradientom zhodným s brand-mark logom.
- **Oranžový `accent-color`** — formulárové prvky a `::selection` používajú `accent-color: var(--accent)`.

#### Changed
- **`loadTextFromUrl()`** — prepísaná s try-direct-first logikou a `.gz` dekompresnou podporou.
- **`playHtml5()`** — deleguje na `tryHlsPlayback()` s automatickým retry cez proxy.
- **`rebuildMergedEpg()`** — filtruje len aktívne (`active !== false`) EPG zdroje.
- **`autoLoadEpgFromPlaylist()`** — robustnejšia s `.xml` fallbackom a viditeľnými chybovými hláškami.

#### Fixed
- **HLS prehrávanie** — priame pripojenie pre servery s CORS → proxy retry pre ostatné.
- **EPG načítanie** — chyby sa už ticho nezahlcujú, zobrazujú sa v UI. Fallback z `.gz` na `.xml`.

---

## [0.5.0] — 2026-05-31

### 🎨 Fáza 5 — Vizuálny redizajn a opravy UX

#### Added
- **Warm Orange téma** — kompletne prepísaný `styles.css`. Čierne pozadie (`#000`) s teplým oranžovým akcentom (`#e87442`), iOS-style dark povrchy, `backdrop-filter: blur` frosted glass efekty.
- **DM Sans font** — Google Fonts import s fallbackom na Inter/system-ui.
- **Frosted glass efekty** — topbar, settings panel header a switch overlay.
- **Adaptívny layout** — breakpointy pre TV (>1400px), tablet (701–1024px), mobil portrait (<700px), mobil landscape (<900px landscape), malý telefón (<400px).
- **Animované EPG** — hover efekty, `current` programy majú accent glow.
- **HLS error handling** — `Hls.Events.ERROR` listener pre fatálne chyby.

#### Changed
- **Switch overlay** — kompaktná notifikácia v spodnej časti playera so slide-up animáciou.
- **Farebná paleta** — `--accent: #e87442`, `--bg: #000000`, `--surface: #1c1c1e`.
- **Channel karty** — väčšie logo (52px), gradient progress bar, `color-mix` active state.
- **Settings panel** — `<details>/<summary>` nahradené plochými `<div>/<h3>` sekciami (TV ovládač friendly).

#### Removed
- **Demo funkcionalita** — `loadDemo()` funkcia, `#sampleButton`, demo sekcia v nastaveniach.
- **Sidebar search & group filter** — presunuté do v0.8.0 v rozšírenej forme.

#### Fixed
- **Nastavenia sa nedali zatvoriť** — CSS `display: flex` prepisoval `hidden` atribút.
- **Select dropdown farby** — `color-scheme: dark` na `html/body`.
- **EPG CORS chyba** — zobrazí hláška s navedením na Nastavenia › Sieť.

---

## [0.4.0] — 2026-05-31

### 🧪 Fáza 4 — CI/CD a kvalita kódu

#### Added
- **ESLint konfigurácia** — `eslint.config.js` s flat config formátom.
- **Unit testy** — 31 testov v `tests/parsers.test.js` cez Vitest. Pokryté funkcie: `normalizeId`, `uniqueId`, `attr`, `parseM3U`, `parseXmlTvDate`, `sanitizeLogoUrl`, `hashCode`.
- **Testovateľný modul** — `lib/parsers.js` exportuje čisté funkcie bez DOM závislostí.
- **Dependabot** — `.github/dependabot.yml` pre npm (týždenne) a GitHub Actions (mesačne).
- **npm skripty** — `npm run lint` a `npm test` pridané do `package.json`.

#### Changed
- **CI workflow** — rozdelený na dva joby: `lint-and-test` (Ubuntu) a `validate` (Windows).

#### Dependencies
- `eslint` a `@eslint/js` pridané ako devDependencies
- `vitest` pridaný ako devDependency

---

## [0.3.0] — 2026-05-31

### 📱 Fáza 3 — Platform UX

#### Added
- **TV / Leanback layout** (>1400px) — väčšie karty kanálov, väčšie fonty, zväčšený EPG timeline.
- **Tablet breakpoint** (701–1024px) — užší sidebar (240px), kompaktnejšie EPG labely.
- **Mobile portrait** (<700px) — vertikálny layout, sidebar hore (max 45vh).
- **Mobile landscape** (<700px, landscape) — 2-stĺpcový layout zachovaný (sidebar vľavo 200px).
- **D-pad navigácia** — ArrowLeft/ArrowRight prepína fokus; PageUp/PageDown prepína kanály s auto-scroll a wrap-around.
- **Home/End klávesy** — skok na prvý/posledný kanál v zozname.
- **Escape klávesa** — zatvorí nastavenia alebo switch overlay.
- **Auto-scroll** — pri prepnutí kanála sa aktívna karta scrollne do viditeľnosti.

---

## [0.2.0] — 2026-05-31

### ⚡ Fáza 2 — Kľúčové funkcie

#### Added
- **Skupinový filter kanálov** — dropdown v sidebari filtruje kanály podľa `group-title`.
- **CORS proxy pre web verziu** — konfigurovateľný URL prefix v Nastavenia › Sieť.
- **Vyhľadávanie v EPG** — search input filtruje kanály a programy podľa názvu.
- **Klávesová navigácia** — ArrowUp/ArrowDown medzi channel kartami v sidebari.
- **Focus-visible ring** — vizuálny focus indikátor pre keyboard používateľov.

#### Changed
- **EPG guide** — odstránený hardcoded limit 80 kanálov. Zobrazujú sa všetky kanály.
- **`renderChannels()`** — refaktorovaný na použitie zdieľanej `filteredChannels()` funkcie.

---

## [0.1.2] — 2026-05-31

### 🔨 Fáza 1.2 — Okamžité opravy (audit)

#### Added
- **MIT LICENSE súbor** — projekt je teraz officiálny open-source pod MIT licenciou.
- **hls.js bundlovaný do `vendor/`** — `copy-web.mjs` teraz kopíruje `hls.min.js` do `dist/web/vendor/hls.js/`.
- **HLS podpora pre Video.js** — priama integrácia cez hls.js keď VHS plugin nie je dostupný.
- **HLS podpora pre ArtPlayer** — `customType.m3u8` handler vytvára hls.js inštanciu pre každý HLS stream.
- **Error handling pre parsing** — `loadPlaylistText()` a `loadEpgText()` obalené v try/catch.
- **localStorage varovanie** — pri ukladaní > 4 MB sa vypíše warning do konzoly.

#### Changed
- **`ensureHls()`** — teraz skúša najprv lokálny `./vendor/hls.js/hls.min.js`, potom CDN fallback.
- **ArtPlayer** — pri prepínaní kanálov sa inštancia destroyuje a vytvára nová.

#### Fixed
- **`.gitignore`** — pridaný `android/` adresár (generovaný Capacitorom).

---

## [0.1.1] — 2026-05-31

### 🔨 Fáza 1.1 — Predauditové opravy

#### Added
- **`sanitizeLogoUrl()`** — validácia logo URL (XSS prevencia), povolené iba `https?://` a `data:image/`.
- **`safeGet` / `safeSet` / `safeGetJson` / `safeSetJson`** — localStorage operácie obalené v try/catch pre sandboxované prostredia.
- **Správa playlistov** — drawer s pridávaním, odoberaním a prepínaním viacerých playlistov.
- **Správa EPG zdrojov** — zlučovanie viacerých EPG zdrojov s deduplikáciou.
- **Android intent bridge** — `TCLVPlayerPlugin.kt` plne implementovaný s `Intent.ACTION_VIEW`, URL schema validáciou a fallbackom na generického playera.

#### Fixed
- **Demo URL** — nahradené nefunkčné `example.com` URL skutočnými HLS testovacími streamami.
- **`setInterval`** — partial refresh namiesto plného `renderAll()`.

---

## [0.1.0] — 2026-05-31

### 🎉 Iniciálna verzia

#### Added
- Základná aplikácia s HTML5 video playerom
- M3U/M3U8 a XSPF parsing
- XMLTV EPG parsing s fuzzy matchingom kanálov
- EPG časová os a switch overlay
- Video.js a ArtPlayer ako alternatívne web playery
- MPV a VLC ako externé natívne playery
- Electron shell pre Windows (sandbox, contextIsolation)
- Capacitor shell pre Android/GoogleTV
- Dvojjazyčné rozhranie (SK/EN)
- CI/CD workflows pre web, Windows a Android buildy
- Placeholder logá s SVG inicálkami a HSL farbou

---

<div align="center">

[⬆ Späť nahor](#-changelog--tclvplayer) · [📖 README](README.md)

</div>
