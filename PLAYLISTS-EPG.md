# Playlisty, program (EPG) a zálohy

Podrobnosti k importu, obnovovaniu a zálohovaniu. Stručný návod je v [README](README.md).

## Import, obnova a zálohy

Import M3U/M3U8/XSPF a XMLTV vrátane gzip. Formát zoznamu EPG zdrojov je `Názov = URL`; export zoznamu je lokálny TXT súbor. JSON záloha verzie 2 obnovuje playlisty vrátane obsahu, lokálne EPG, pôvodné URL/prihlasovacie údaje, obľúbené, jazyk a nastavenia proxy. Predvolene vynecháva stiahnutý obsah sieťových EPG; po importe sa načíta z uložených adries. Voľba **Pridať aj stiahnutú EPG cache** vytvorí väčšiu zálohu aj s týmto obsahom. Interné odkazy na súbory zariadenia sa neexportujú. Pred zmenou dát sa overí schéma, URL, ID aj povolené prehrávače. Staršie metadátové zálohy verzie 1 zostávajú importovateľné, ale chýbajúci pôvodný lokálny súbor alebo už nahradené heslo z nich nemožno spätne získať.

Export vytvára JSON po menších častiach. Android ich zapisuje do súkromného dočasného súboru a cez systémové **Uložiť ako** kopíruje do zvoleného umiestnenia na pracovnom vlákne. Počas exportu je opakované spustenie blokované; zrušenie alebo chyba nemenia pôvodné dáta. Limit zálohy je 256 MiB. Import naďalej overuje celý JSON v pamäti; na malých zariadeniach preto odporúčame predvolenú zálohu bez sieťovej EPG cache.

Sieťové playlisty sa obnovujú po 15 minútach, EPG po 6 hodinách aj počas dlhej relácie. Aktivácia už aktívneho sieťového playlistu vynúti refresh. Lokálne zdroje sa nenačítavajú z názvu súboru cez sieť. Pri chybe sťahovania zostáva posledný použiteľný obsah. Veľkosť jedného zdroja je obmedzená na 64 MiB pred aj po dekompresii; JSON záloha môže mať do 256 MiB.

**Nastavenia → EPG zdroje → Obnoviť EPG teraz** vynúti nové stiahnutie všetkých zapnutých sieťových zdrojov aj pred uplynutím cache a znovu spracuje lokálne uložené XMLTV. Ak už beží automatická obnova, ručná obnova sa vykoná po nej. Tlačidlo počas práce blokuje duplicitné kliknutia a výsledok oznámi priamo v menu. Pri chybe siete alebo neúplnom/neplatnom XML sa ponechajú posledné použiteľné dáta; vypnuté zdroje sa nesťahujú.

Android sťahuje sieťové XMLTV na pracovnom vlákne priamo do súkromného súboru, rozpoznáva gzip podľa obsahu a spracuje deklarované kódovanie aj UTF-16 BOM. Do WebView sa neposiela celý XML reťazec; worker súbor postupne číta a filtruje programy. Natívne sťahovanie je sekvenčné, má rozpočet 60 sekúnd (connect/read najviac 15 sekúnd), limit 64 MiB pre vstup, dekompresiu aj výsledné UTF-8 a cache do 256 MiB. Staršia cache sa uvoľňuje; odstránený súbor možno znovu stiahnuť. Nový súbor nahradí posledný dobrý až po úspešnom XMLTV parsovaní.

Pri každom EPG zdroji sa zobrazuje načítavanie, počet relevantných/aktuálnych programov alebo konkrétny problém: **HTTP stav**, **TLS**, **timeout**, **XML**, limit veľkosti, chýbajúca cache, prázdny/starý/budúci program či nesúlad staníc. Chyba nevypisuje poskytovateľskú URL ani token. Po chybe automatické pokusy ustupujú od 1 minúty po 1 hodinu; **Obnoviť EPG teraz** tento odklad obíde. Pri časovom nesúlade skontrolujte aj automatický dátum a čas zariadenia.

Párovanie EPG používa presné ID a potom názvy/alternatívne názvy bez rozdielov v diakritike, interpunkcii a samostatných označeniach HD/SD/UHD. Podporuje aj `<identifier>` v XSPF a bežné koncové krajinné prípony ID. Nejednoznačný názov sa automaticky nepriradí k nesprávnej stanici. Bez skutočnej adresy zdroja nemožno potvrdiť dostupnosť konkrétneho poskytovateľa; nová diagnostika pomáha odlíšiť prenos, obsah a párovanie.

Serverový `/api/proxy` je obmedzený na playlisty/EPG do 3 MiB a 15 sekúnd. Každé spojenie aj redirect používa overenú a pripnutú DNS adresu. Limity sú 30 požiadaviek/minútu na klienta a 8 súbežných požiadaviek na proces. Pre rozpočet celého nasadenia treba prípadne nastaviť aj limity hostingu; process limit nie je distribuovaná kvóta účtu.

## IPTVPlaylistgen a menšie EPG prenosy

[IPTVPlaylistgen](https://github.com/bucala/IPTVPlaylistgen) možno použiť na priradenie ID, názvov a log. Odporúčaný prenos je **lokálny M3U export/import**: zachová aj EPG adresy. XSPF parser číta `<meta rel="tvg-id">` a ďalšie metadáta generátora; jeho aktuálny XSPF export však EPG URL neobsahuje, preto ich treba pridať osobitne. Pri importe sa odhalia aj nové zdroje z hlavičiek `url-tvg`/`x-tvg-url` a atribútov `tvg-url`, vrátane existujúceho zoznamu zdrojov. Importér rozpozná čiarky v úvodzovkách a exportované XML entity v atribútoch; HTML prihlasovacia stránka sa neuloží ako playlist. Podporované sú aj lokálne `.m3u.gz` a `.xspf.gz`.

Pre verejné Open‑EPG `files/*.xml` adresy bez prihlasovacích údajov/query/vlastného portu sa prednostne stiahne `.xml.gz`, pri chybe pôvodné XML. Uložená adresa zostáva zachovaná. Pri troch overených zdrojoch gzip znížil prenos o **85,8–91,0 %** a po rozbalení bol obsah zhodný. Android cache zostáva rozbalené UTF‑8; gzip nemení nároky parsovania ani 3 MiB limit voliteľného Vercel proxy po rozbalení.

Automatické objavovanie spracuje najviac 12 adries playlistu; konkrétne `tvg-url` priradené staniciam majú prednosť a nie sú obmedzené na tri úspešné heuristické zdroje. Ďalšie zdroje možno pridať ručne.

EPG výber uprednostní aktuálny rozvrh rovnakej stanice a krajiny pred starým HD rozvrhom, zohľadní zdroj priradený v playliste a vyberie jeden konzistentný rozvrh namiesto miešania konfliktujúcich programov. Slovenské a české varianty sa nezamenia. Verejný `slovakia1` pri kontrole 17. 10. 2026 končil o 06:00 UTC; nový dátum súboru sám nepotvrdzuje aktuálny program.

[EPG-COMPATIBILITY.md](EPG-COMPATIBILITY.md) obsahuje merania, potvrdené príčiny, postup z generátora a overenie na skutočných verejných dátach.
