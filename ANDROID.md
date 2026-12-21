# Android, Android TV a Google TV

## Prehrávanie na pozadí a PiP

- Zvoľte prehrávač **Natívny**. Natívny obraz je súčasťou TCLVPlayera, neotvára externú aplikáciu.
- Prehrávanie vlastní `MediaSessionService` s typom `mediaPlayback`, nie životný cyklus WebView. Pri zapnutej voľbe **Prehrávanie na pozadí** pokračuje aj po odchode z aplikácie alebo zhasnutí displeja.
- Android zobrazuje systémový mediálny panel s názvom a logom kanála, play/pause a dostupným predchádzajúcim/nasledujúcim kanálom. Podporuje zamknutú obrazovku, Bluetooth ovládače, stratu audio focusu a odpojenie slúchadiel.
- Logo má štvorcový podklad s okrajom a zachovaným pomerom strán, aby sa široké logá v systémovej karte neorezávali. Druhý riadok zobrazuje aktuálny program z načítaného EPG; pri obnove EPG sa metadata aktualizujú bez opätovného spustenia streamu. Služba sleduje načítaný rozvrh aj na pozadí, najviac na ďalších 24 hodín; bez dostupného programu zobrazí TCLVPlayer.
- **PiP** spustíte tlačidlom v Nastaveniach; na telefóne a tablete sa zapne aj po stlačení Home počas prehrávania. Video pokračuje v malom systémovom okne. Dostupnosť závisí od zariadenia a jeho nastavení.
- Tvar mediálnej karty, ikona v stavovej lište a prípadná horná kapsula sú súčasťou systémového rozhrania výrobcu; aplikácia používa štandardné Android media API.
- Po vypnutí prehrávania na pozadí sa interný prehrávač pri opustení aplikácie pozastaví. Externé VLC/mpv spravujú vlastné prehrávanie aj notifikácie.
- Na slabých TV odporúčame jeden natívny obraz. Webový multiview sa pri natívnom prehrávači nezobrazuje; pre dva súbežné webové streamy zvoľte HTML5 alebo iný webový prehrávač.

Buffer natívneho prehrávača je obmedzený na cieľových 16 MiB (8 MiB na zariadeniach s malou RAM) a 5–20 sekúnd. XMLTV sa spracúva v samostatnom worker vlákne, relevantné EPG sa indexuje a veľké zoznamy kanálov aj EPG vykresľujú iba časť riadkov. Na low-RAM zariadeniach automatický výber preferuje najviac 720p, ak stream taký variant ponúka; kvalitu možno zmeniť ručne. Všetky player knižnice sú pribalené; za behu sa nenačítava pohyblivá CDN verzia.

Výber kvality je na všetkých platformách v Nastavenia → Prehrávač & Jazyk, keď ho stream poskytuje. Označenie **Natívna** ani jeho výber už neprekrýva pravý dolný roh obrazu.

## Google TV, hlas a odkazy

- Obľúbené kanály sa zobrazia v rade Watch Next na domovskej obrazovke.
- Hlasový príkaz „Pusti <kanál> v TCLVPlayer“ vyberie kanál s najbližším názvom.
- Odkaz `tclvplayer://channel/<id alebo číslo>` otvorí konkrétny kanál, aj keď aplikácia nebeží.
- Spustenie po zapnutí zariadenia potrebuje od Androidu 10 povolenie „Zobrazenie cez iné aplikácie“; aplikácia otvorí jeho nastavenie.

Watch Next, hlasový príkaz a automatické PiP zatiaľ neboli overené na fyzickom zariadení.
