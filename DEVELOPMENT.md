# Vývoj, zostavenie a vydávanie

## Zostavenie

Požiadavky: **Node.js >=22.19** (odporúčané Node 24), Git. Android navyše **JDK 21**, Android SDK 36 a Android Studio. Podporované Android API: 24+; PiP podľa podpory zariadenia od Androidu 8.

```sh
npm ci
npm run windows          # desktop aplikácia
npm run windows:dist     # Windows NSIS + portable, dist/
npm run web              # browser build, http://127.0.0.1:3000 (bridge testujte s TCLV_BRIDGE_DEV=1)
npm run android:generate # vytvorí a zosynchronizuje android/
npm run android:studio   # otvorí Android Studio
npm run android:apk      # podpísané vývojové APK
```

Pre aktuálny balík z GitHubu otvorte **Actions → Windows** alebo **Android and GoogleTV → Run workflow** a v **Use workflow from** vyberte **Branch: main**. Výstupy sú po dokončení v časti **Artifacts** daného behu. **Re-run jobs** opakuje pôvodný commit; nové opravy z `main` nepreberie. Tag označuje konkrétnu verziu a neposúva sa spolu s vetvou.

## Štruktúra

- `app.js`, `styles.css`, `index.html`: spoločné používateľské rozhranie;
- `lib/parsers.js`: jeden parser používaný aplikáciou aj testami;
- `lib/backup.js`: postupný JSON export;
- `lib/storage.js`: validácia a súkromná lokálna IndexedDB;
- `lib/epg.js`: identita staníc, krajina, výber rozvrhu a gzip adresy;
- `lib/epg-worker.js`: SAX XMLTV spracovanie mimo UI;
- `lib/playback.js`: typ streamu, archív, verzie a názvy kanálov;
- `lib/i18n.js`: slovenské a anglické texty;
- `lib/android-player.js`: synchronizácia natívneho obrazu a ovládania;
- `native/android/`: Media3 service, Capacitor plugin a Activity;
- `native/electron/`: Windows shell a overené IPC;
- `bridge/`, `web/`: spárovaný lokálny bridge a browser integrácia;
- `api/proxy.mjs`: obmedzené serverové sťahovanie textových zdrojov;
- `api/stream.mjs`: voliteľný prenos videa cez Vercel;
- `scripts/`: zostavenie, generovanie a aktualizácie;
- `tests/`: jednotkové a integračné kontroly so syntetickými dátami.

## Kontroly

```sh
npm run check            # zhoda verzie + ochrana súkromných dát + lint + unit testy
npm audit                # audit všetkých npm závislostí
npm run prepare:web
npx playwright install chromium
npm run test:browser     # skutočný browser, syntetické zdroje
node scripts/copy-web.mjs --vercel --source-bridge
npm run test:bridge-browser # skutočné lokálne potvrdenie a prenos média
npm run test:relay-browser  # prehrávanie cez Vercel relay so syntetickým poskytovateľom
npm run test:performance    # 5 000 kanálov a 240 000 relácií
```

Browser test používa Chromium nainštalované cez Playwright, aby sa jeho verzia zhodovala s CI; inú binárku možno explicitne zvoliť cez `CHROMIUM_PATH`. Regresný test 1000 kanálov preveruje opakovaný pohyb hore/dole aj Home/End, fokus po následných scroll/render udalostiach, poradie riadkov, viditeľnosť a limit 70 DOM kariet.

CI používa `npm ci`, akcie pripnuté na commit, privacy check, audit, unit a browser testy. Úplné `npm run check` sa spúšťa aj na Windows; tam sa vykonajú navyše dva Windows launcher testy, ktoré sú na Linuxe vynechané. Electron testy odvodzujú file URL z načítanej cesty na danej platforme, aby kontrola dôveryhodného IPC fungovala aj s Windows diskom. Release najprv vykoná kontroly. Browser testy neuploadujú screenshoty ani lokálne používateľské dáta. End-to-end test na fyzickom Android TV je potrebný pre konkrétny firmware, kodeky, správanie PiP a napájania.

`npm audit` hlási aj nálezy vo vývojových nástrojoch (`electron-builder`, `@capacitor/cli`), ktoré zatiaľ nemajú kompatibilnú opravu a do aplikácie sa nedostanú. CI blokuje na produkčných závislostiach: `npm audit --omit=dev`.

## Windows a externé prehrávače

VLC a mpv sa spúšťajú cez oddelené argumenty, bez shellu. Aplikácia overuje spustenie procesu a pri chybe zobrazí hlásenie. Ak nie sú v PATH, nastavte pre daný proces `TCLV_VLC_PATH` alebo `TCLV_MPV_PATH` na úplnú cestu k exe. Prechod späť na interný prehrávač ukončí externý proces spustený aplikáciou.

Desktop má sandbox, context isolation, zakázané nové okná a cudziu navigáciu, kontrolu pôvodu IPC a obmedzené permissions. CORS úprava je obmedzená na media/XHR požiadavky okna aplikácie.

## Vydanie novej verzie

Vydanie pripraví `npm run release -- patch|minor|major` (alebo `x.y.z`): zvýši verziu v `package.json` a lockfile a z `[Unreleased]` v CHANGELOGu spraví datovanú sekciu. Nič necommituje ani netaguje; po kontrole commitnite a pushnite tag `vX.Y.Z`. Release workflow použije túto sekciu ako text vydania. Verzia, commit a dátum buildu sú v spodnej časti Nastavení.

`android/` je generovaný projekt. Šablóny natívneho kódu upravujte v `native/android/`. Verzia sa prenáša z `package.json`; versionCode je `major * 1000000 + minor * 1000 + patch` a rastie s vydaniami.

Release signing používa iba tieto lokálne environment premenné:

- `TCLV_ANDROID_KEYSTORE`: cesta k existujúcemu stabilnému kľúču mimo repozitára;
- `TCLV_ANDROID_STORE_PASSWORD`, `TCLV_ANDROID_KEY_ALIAS`, `TCLV_ANDROID_KEY_PASSWORD`.

GitHub release workflow očakáva Secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_STORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Pred publikovaním overuje podpis; bez kľúča zlyhá a nevydá nepodpísané APK. Kľúč pre existujúcu aplikáciu nenahrádzajte novým, inak sa existujúca inštalácia nebude dať aktualizovať. Windows inštalátor a portable EXE release podpíše, ak sú nastavené Secrets `WINDOWS_CSC_LINK` (certifikát `.pfx` v base64 alebo HTTPS odkaz) a `WINDOWS_CSC_KEY_PASSWORD`; bez nich zostanú nepodpísané a Windows SmartScreen zobrazí upozornenie. Android a Windows workflowy sa spúšťajú ručne, tag `v*` zostaví všetko iba cez `release.yml`.
