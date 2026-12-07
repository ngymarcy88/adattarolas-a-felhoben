# Adattárolás a felhőben – CloudVault

**Szakdolgozati kézirat · v4 · 2026. december 4.**

A kézirat a `c80b1bf` állapotú `main` ágat mutatja be. A decemberi telepítés, a worker-újraindítás és az új felületi ábrák a `595d79c` futtatott alkalmazáskódhoz tartoznak. A korábbi vizsgálatoknál az adott változat szerepel.

## 1. Bevezetés és problémafelvetés

A CloudVault böngészőből használható személyes médiatár. A vizsgált helyzetben a felhasználó több képet tölt fel egyszerre, az adatátvitel közben megszakad a kapcsolat, vagy az egyik fájl feldolgozása hibával végződik. A kész elemeknek továbbra is elérhetőknek kell maradniuk. A megszakított átvitelt a tároló által már visszaigazolt részek megtartásával kell folytatni, miközben a rendszer pontosan követi az elfoglalt és a lefoglalt tárhelyet.

A dolgozat mérnöki kérdése, hogyan kapcsolható össze a közvetlen objektumtárolós feltöltés, a szerveroldali jogosultság és a tartós háttérfeldolgozás. Az eredeti kép láthatóvá tétele, a kvóta könyvelése és a feldolgozási feladat indítása olyan összefüggő műveletek, amelyeknél egy ismételt kérés vagy egy elveszett válasz sem okozhat kétszeres elszámolást. Az értékelés az egész fájlt újraküldő és a részenként folytatható átvitelt hasonlítja össze ellenőrzött megszakítás mellett.

## 2. Követelményspecifikáció

A felhasználó regisztráció után saját médiatárat ér el. Kötegenként több képet választhat, fájlonként látja az előrehaladást és a hibát, valamint az importot újbóli belépés vagy oldalfrissítés után is megnyithatja. Folytatáskor szükség esetén ismét kiválasztja a helyi fájlt. A rendszernek ellenőriznie kell annak tartalmi azonosságát, és ki kell hagynia a kész fájlokat és részeket.

**1. táblázat. A követelmények és a vizsgált verzió állapota**

| Terület | Elvárt működés | Állapot a vizsgált verzióban |
|---|---|---|
| Hozzáférés | Regisztráció, belépés, saját média, kijelentkezés | Megvalósított. A kézi hitelesítési próbák eredménye a riportban szerepel. |
| Képimport és galéria | Részleges siker, folytatás, saját kártyák, nagy előnézet | A tus út a szerveren megtartott bájtoktól, az S3 multipart út a kész részek figyelembevételével folytatódik. Mindkét működést böngészős próba igazolta. |
| Feldolgozás | Kiskép, felbontás és elérhető EXIF-idő, külön retry és helyreállítás | Két verziózott feldolgozó, tényleges worker-újraindítási próba és a nagy előnézetben megjelenő képadatok. |
| Videókezelés | MP4 és WebM feltöltése, saját galériás lejátszás és az eredeti letöltése | Az `e5a6f47` verzióban H.264/MP4 és VP8/WebM mintával helyi Chrome-próba igazolta. |
| Tárhely | Egyszeri könyvelés és a használt, foglalt és teljes kvóta kijelzése | A fiókoldal a szerver meglévő számlálóit mutatja. A foglalás megjelenését és véglegesítését lassított feltöltésen ellenőriztük. |
| Életciklus | Letöltés, Kuka, 30 napos visszaállítás és időkorlátos megosztás | A tulajdonosi műveletek és a vendégletöltés működnek. A törlés után a korábbi megosztások visszaállítás esetén is érvénytelenek maradnak. |
| Értékelés | Reprodukálható összehasonlítás és felhasználói próba | 10 és 50 képes helyi összehasonlítás, külön üres környezetes telepítés. A külső felhasználói próba nyitott. |

A második feldolgozó követelménye a szélesség és magasság, valamint a rendelkezésre álló EXIF-készítési idő kinyerése. A hiányzó időpont érvényes eredmény. A feldolgozók eredményének elkülönítése biztosítja, hogy az egyik feladat hibája esetén a másik eredménye és az eredeti kép használható maradjon.

![Használati esetek](assets/thesis/01-use-cases.svg)

**1. ábra. Használati esetek és rendszerhatár.** A bejelentkezett tulajdonos kezeli a saját fájljait, kvótáját és a Kukát. A vendég érvényes linken letöltheti a megosztott eredetit. A háttérben külön működés a képfeldolgozás és a függő feltöltések takarítása.

![Oldalfolyam](assets/thesis/02-pageflow.svg)

**2. ábra. Oldalfolyam és hibakezelés.** A védett oldal munkamenet-ellenőrzésének 401-es válasza a belépéshez vezet. A fiókoldalon érhető el a tárhelypanel és a Kuka. A megosztást az előnézetből kezdeményezi a tulajdonos, a vendég pedig a link saját letöltőoldalára érkezik. A feltöltőpanel a kéréskorlátról és az átmeneti tárhely telítettségéről külön ad visszajelzést.

## 3. Rendszerterv és architektúra

### 3.1. Adatút és állapotmodell

A Vue 3 és TypeScript alapú kliens Vite-tal épül. A NestJS szerver végzi a hitelesítést, a tulajdonosi ellenőrzést és az állapotátmeneteket. A relációs állapotot Prisma közvetítésével PostgreSQL tárolja. A bináris eredeti és a származtatott kép MinIO-ban kap helyet. A thumbnail-worker külön Compose-szerepben fut, ugyanarra a tartós feladatállapotra és a tárolóadapterre támaszkodva.

A backend vezérli az engedélyezést és az ellenőrzést. S3 multipart esetén a böngésző közvetlenül a MinIO-ba küldi a részeket, és az igazolt kész részek használhatók fel a folytatáskor. Az alapértelmezett 5 MiB-os részhatáron belüli kép egyetlen S3 részből áll. Egy ilyen rész megszakításakor a teljes rész újraindul, ezért szolgált egyszerű újrakezdő alapként az összehasonlításban. Az engedélyezett tus konfigurációban az 5 MiB-nál kisebb támogatott képek a szerver által közvetített átmeneti tárolóba kerülnek. A tus HEAD kérés megadja a tartósan átvett bájtok számát, a PATCH pedig innen folytatja az átvitelt. A backend a teljes bájtsor ellenőrzése után adja át a fájlt a MinIO-nak. [Átviteli döntés](02_architecture/adr/ADR-017-direct-multipart-poc.md)

![Feltöltési folyamat](assets/thesis/03-upload-flow.svg)

**3. ábra. Kötegelt feltöltés és feldolgozás.** Az S3 út kész részekkel, a tus út szerver által igazolt bájtpozícióval folytatódik. Az eredeti aktiválása egy tranzakcióban vezeti át a kvótát és hozza létre a két tartós feldolgozási feladatot. A galéria a megerősítést követően frissül. A kiskép és a képadat külön eredményként készül el.

![Állapotdiagram](assets/thesis/04-states.svg)

**4. ábra. A fájl, a feltöltési művelet és a feldolgozási feladat fő állapotai.** A tulajdonos törlése `SOFT_DELETED` állapotba teszi az aktív fájlt. Harminc napon belül a visszaállítás ismét `ACTIVE` állapotot ad. Időzített újrapróbáláskor a worker a `RETRY_WAIT` állapotból közvetlenül átveheti a feladatot. A kvótablokkolás feloldása után a kézi újrapróbálás sorba állítja. A bizonytalan tárolói művelethez tartozó foglalás megmarad. [Adatmodell](03_design/data_model.md)

![Komponensek és adatkapcsolatok](assets/thesis/05-architecture.svg)

**5. ábra. Az alkalmazás architektúrája.** A vezérlőhívások és a két feldolgozó állapota PostgreSQL-hez kapcsolódik. A böngésző aláírt kéréssel ér el meghatározott MinIO-műveleteket. A tus út az API-n keresztül használja a tusd átmeneti tárhelyét. A szerver és a worker az S3-adapteren keresztül éri el a MinIO-t.

### 3.2. Biztonsági modell

A munkamenetet a szerver HttpOnly cookie-ban továbbított, időkorlátos JWT alapján ellenőrzi. A védett kéréshez a SessionGuard az adatbázisban is azonosítja az aktuális felhasználót. A média- és importműveleteknél a tulajdonosra szűrés a backend feladata. A módosító kérések az engedélyezett Origint igénylik. Az Uppy Companion-kompatibilis végpontjai azonos originről érhetők el a Vite vagy az nginx proxyján át. Ezeknél a szerver a böngésző Fetch Metadata fejlécét is ellenőrzi.

Az aláírt URL az engedélyezett tárolóműveletre szól, és lejáratig használható. A kliens rövid életű részfeltöltési vagy képolvasási jogot kap. A multipart véglegesítése szerveroldali marad. A galéria az előnézeti URL-eket memóriában kezeli. A backend hozzáférési adatai a kiszolgálón maradnak. [Biztonsági modell](05_security_ops/threat_model.md)

![Biztonsági határok](assets/thesis/06-security.svg)

**6. ábra. Hitelesítés, jogosultság és tárolóhozzáférés a tulajdonosi műveleteknél.** A szerver az érvényes munkamenet és a megfelelő tulajdonos ellenőrzése után adhat ki rövid életű tárolójogot. A vendégletöltés külön lejáró megosztási tokennel működik, amelyet a 4.4. alfejezet ismertet.

## 4. Implementáció

### 4.1. Regisztráció és munkamenet

A regisztráció megjelenítési nevet, email-címet és jelszót fogad. A jelszómegerősítés a kliensoldali űrlap része. A szerver külön validálja a bemenetet. A jelszó legalább 15 Unicode-kódpontból áll, és tartalmaz nagybetűt, számjegyet és írásjelet vagy szimbólumot. A felső korlát 1024 UTF-8 bájt. A jelszó karaktereit a szerver változtatás nélkül adja át a hash-elésnek.

A jelszóhoz az aszinkron Node.js `scrypt` művelet egyedi saltot használ. A beállítás `N=131072`, `r=8` és `p=1`. A függvény 16 véletlen saltbájtot és 64 bájtos származtatott kulcsot használ. A verziózott tárolási rekord az algoritmus paramétereit is megőrzi. A regisztráció az email egyediségét adatbázis-korláttal garantálja. A Prisma 7 PostgreSQL-adapter egyediségütközésének strukturált alakjához külön hibamapping és regressziós teszt készült. A belépés után az `/app` útvonal a szervertől kér munkamenet-ellenőrzést. A sikeres kijelentkezés törli a cookie-t. [Hitelesítési döntés](02_architecture/adr/ADR-010-jwt-http-only-cookie-auth.md)

### 4.2. Folytatható feltöltés és elszámolás

A kliens a fájl elejének 16 bájtos vizsgálatával ismeri fel a támogatott képformátumot, majd teljes SHA-256 értéket számol a folytatáskori fájlazonossághoz. A szerver az idempotens inicializáláskor tartós import- és átviteli azonosítót tárol, valamint lefoglalja a fájl méretének megfelelő kvótát. A foglalás újbóli kérésnél ugyanahhoz az importelemhez tartozik.

A panel két fájlt kezel párhuzamosan. Az S3 adatúton az Uppy 6 a Companion-kompatibilis JSON adapter virtuális azonosítóival dolgozik, a részek fájlonként sorban töltődnek. Az újranyitott átvitelt a tárolói részlista vezérli. A tus adatúton a szerver igazolt pozíciója a mérvadó. A szüneteltetés megszakítja a helyi kérést és megőrzi az importot. Oldalfrissítés után a felhasználó újranyithatja az importot, és szükség esetén újra kiválaszthatja az eredeti fájlt. A végleges megszakítás külön művelet. [ADR-018](02_architecture/adr/ADR-018-uppy6-companion-bridge.md)

S3 multipart összeállítás előtt a szerver friss részlistából állítja elő a manifestet. A végleges objektum megerősítésekor ellenőrzi a méretet, a teljes SHA-256 értéket és a tényleges képtípust. A sikeres tranzakció az eredetit `ACTIVE` állapotba teszi, a foglalt bájtokat átvezeti a használatba, és létrehozza a kiskép- és a képadat-feladatot. Az egyediség és az állapotfeltételek védenek az ismételt könyveléstől. Bizonytalan tárolói kimenetnél a foglalás megmarad az előző művelet egyeztetéséig. [API-szerződés](03_design/api.md)

### 4.3. Galéria és háttérfeldolgozás

A galéria a saját aktív képeket kurzorral lapozza. A feltöltőpanel a sikeres `ACTIVE` visszaigazolásokból összevont frissítési eseményt küld. A kártyák a generált WebP kisképet kérik, a nagy előnézet megnyitásakor pedig külön hozzáféréssel töltődik be az eredeti. A feldolgozás várakozása, hibája és a képbetöltési hiba külön jelzést kap. A feldolgozás saját újrapróbálása mellett az eredeti megnyitható marad.

A worker a tartós `ProcessingJob` rekordot időkorlátos foglalással veszi át. Az egyes próbálkozások külön állapotot kapnak. A származtatott objektum publikálásához a worker aktuális foglalása és a tárolt eredmény ellenőrzése szükséges. Újraindítás után a worker a már létrejött objektumot egyeztetheti, így a kész eredmény ismételt feltöltése elkerülhető. A kiskép tárhelye külön kerül elszámolásra.

A galéria az újonnan feltöltött MP4 és WebM videót az eredeti fájlból játssza le. A feltöltés fájlonkénti felső határa 100 MiB, amelyet a szerverkonfiguráció csökkenthet. A szerver véglegesítéskor a konténert és a videósáv jelenlétét a fájl tartalmából ellenőrzi. Az aktív videó tulajdonosa rövid életű előnézeti URL-t kap, az eredetit külön művelettel töltheti le. A böngésző az eredeti kodekkel dolgozik. Az alkalmazás videóhoz nem indít kiskép- vagy képadat-feldolgozást.

A képadat-feldolgozó ugyanazon az interfészen és feldolgozási soron fut, saját verzióval. A pixelméretet és az elérhető EXIF DateTimeOriginal dátumot a sikeres feladat részeként tárolja a PostgreSQL. A készítési idő időzóna nélküli forrásadat. A hiányzó vagy érvénytelen időpont külön megjelenített üres érték. A képadat-eredmény mentése és az audit egy tranzakció, így a leállított feldolgozás ismétlése egyetlen eredményt hoz létre. A képadat nem foglal külön objektumtárhelyet. A felület az aktív eredeti tulajdonosának jeleníti meg.

![A javított galéria böngészős képe](assets/screenshots/thumbnail-gallery-fixed-2026-10-31.png)

**7. ábra. Galéria kész kisképpel és elkülönített feldolgozási hibával.** A 2026. október 31-i helyi Chrome-retesztben a felületről újonnan feltöltött `browser.png` kártyaképe betöltődött. A sérült kép külön hibás állapotban maradt. Vizsgált kódverzió: `a3a80a8`. [Reteszt](04_quality/test_report.md#th-01th-02-javítás-és-helyi-reteszt--2026-10-31)

![Az eredeti kép nagy előnézete](assets/screenshots/thumbnail-preview-fixed-2026-10-31.png)

**8. ábra. Az eredeti kép nagy előnézete.** A kártyák 512 × 384 képpontos kisképeket használtak, a modál 1024 × 768 képpontos eredetit töltött be. Az Escape bezárta a modált, és a fókusz visszakerült a megnyitó gombra. Forrás: ugyanaz az október 31-i böngészős reteszt.

![Képméret és hiányzó készítési idő a nagy előnézetben](assets/screenshots/image-metadata-preview-2026-11-28.png)

**9. ábra. Képadatok a nagy előnézetben.** A 64 × 40 képpontos szintetikus PNG feltöltése után az eredeti és a feldolgozott képméret is látható. A forrás készítési ideje hiányzik. Az ellenőrzés Chromiumban, frissen telepített helyi Compose-környezetben készült. [Tesztriport](04_quality/test_report.md#két-képfeldolgozó-worker-helyreállítás-és-tiszta-telepítés--2026-11-28).

### 4.4. Tárhelykvóta és fájléletciklus

A 10. ábra a fiókoldal tárhelypaneljét mutatja. A backend a PostgreSQL-ben vezetett használt, foglalt és teljes kvótát adja vissza. A foglalás láthatóvá válik az átvitel közben, az igazolt véglegesítés pedig egyszer vezeti át a megfelelő bájtokat a használt tárhelybe. Az eredeti és a kész kiskép beleszámít a használatba. A relációs képadatnak nincs külön objektumtárolós foglalása.

![A fiók három szerveroldali kvótaértéke](assets/screenshots/account-quota-2026-12-04.png)

**10. ábra. A használt, foglalt és teljes tárhelykvóta a fiókoldalon.** Helyi Chromium, szintetikus fiók és képek, `595d79c`.

A tulajdonos az előnézetből helyezheti a fájlt a Kukába. A szerver egy tranzakcióban elrejti az eredetit, rögzíti a 30 napos visszaállítási határidőt, érvényteleníti a korábbi megosztásokat, és megszünteti a befejezetlen feldolgozások publikálási jogát. Az eredeti és a már elkészült kiskép helye a használt kvótában marad. A 11. ábrán látható művelettel az eredeti és a kész eredmények ismét elérhetővé válnak. A visszaállítás után a régi megosztások érvénytelenek maradnak.

![Visszaállítható fájl és határidő a Kukában](assets/screenshots/trash-restore-2026-12-04.png)

**11. ábra. A Kuka visszaállítási művelete és határideje.** Ugyanazon helyi próba szintetikus képe, `595d79c`.

Megosztást az aktív fájl tulajdonosa indíthat. A szerver 1 óra és 7 nap közötti lejáratot fogad el. A linkben szereplő token 32 véletlen bájt base64url alakja, amelyből az adatbázis csak a SHA-256 lenyomatot tárolja. A publikus végpont a lenyomatot, a lejáratot és a fájl állapotát ellenőrzi, és érvényes kérésre rövid életű MinIO-letöltési jogosultságot ad. A már kiadott tárolói jogosultság a saját lejáratáig használható. A fiók elkülönítését, a régi link törlés és visszaállítás utáni elutasítását, valamint az új linkkel indított vendégletöltést böngészővel és valós API-val ellenőriztük. [Fájléletciklus-próba](04_quality/test_report.md#fiókkvóta-kuka-és-időkorlátos-megosztás--2026-12-04)

### 4.5. Fejlesztési módszertan és AI-közreműködés

A fejlesztés kis, ellenőrizhető szeletekre tagolódott. Egy szelet az API vagy adatmodell szerződésével indult, majd a megvalósítást célzott tesztek, dokumentáció és review követte. A Codex tervezési alternatívák, kódvázlatok, tesztötletek és a kézirat előkészítésében működött közre. A GitHub Copilot egyes változtatásokhoz kódreview-t adott. A felhasználói és üzleti szabályokat a szerző a témavezetői visszajelzéshez és a projekt követelményeihez igazította.

Az Uppy-integráció konkrét példája a döntések felülvizsgálatának. Az első javaslat a korábbi verzió külön multipart callbackjeire épült. A telepített Uppy 6 nyilvános interfésze eltért ettől. Az Uppy 5-re váltás felmerült, de a szerző a hatos verzió megtartása és a szerveres illesztés átalakítása mellett döntött. A kiválasztott megoldás a nyilvános Companion-kompatibilis JSON útvonalakra támaszkodik. A döntés során a tulajdonosi ellenőrzés, a szerveroldali véglegesítés és a kvóta megőrzése volt az elfogadás feltétele.

Az asszisztenssel készített teszt is felülvizsgálandó program. A Vue felület korai ellenőrzése során a tesztkörnyezet szerveroldalra fordított sablont adott egy kliensoldali renderernek. A tesztet a tényleges futtatási módhoz kellett igazítani. A galéria későbbi hibáját viszont valódi böngészős próba tárta fel: elkészült a thumbnail, de a kártya nem kérte le. A célzott kliensregresszió után ugyanezt a folyamatot újra lefuttattuk a javított builddel. Ez a sorrend lehetővé tette, hogy a kódhiba javítása és a böngészős működés igazolása külön nyomon követhető legyen.

A promptnapló rögzíti a feladatokat és a létrejött változtatásokat. A verifikációs napló az ellenőrzési módszert, az eredményt és annak határait követi. A kéziratban az AI által javasolt állítások alapja az azonosítható kód, a döntésnapló vagy a dokumentált próba. [Promptnapló](07_ai/prompt_log.md) · [Verifikációs napló](07_ai/verification_log.md)

## 5. Tesztelés és összehasonlító mérések

### 5.1. Eddigi bizonyítékok

Az egységtesztek és sablonpróbák célja az állapotátmenetek, a tulajdonosi ellenőrzések és a hibakezelés reprodukálható vizsgálata. Az alkalmazáspróba a böngésző, a backend, a PostgreSQL és a MinIO együttműködését értékeli. A különálló multipart PoC az adatátviteli mechanizmust és annak korlátait vizsgálta.

**2. táblázat. Dokumentált ellenőrzések és bizonyítási határuk**

| Vizsgálat | Rögzített eredmény | Bizonyítási határ |
|---|---|---|
| Helyi galéria- és thumbnail-reteszt, 2026. október 31., `a3a80a8` | Friss böngészős feltöltésből aktív kép, kiskép és eredeti előnézet. Két fiók elkülönítése, tárolói és adatbázis-egyezés a végrehajtott esetekben. | A későbbi Uppy 6 alkalmazásút külön próbát igényel. |
| Korábbi worker-újraindítási próba, `STORED` fázis | A korábban eltárolt thumbnail jelöltet az új worker sikeresen egyeztette. | Az eredmény a megfigyelt fázisra vonatkozik. |
| Elkülönített böngésző–MinIO multipart PoC, 2026. november 1. | A 15 338 309 bájtos képnél az első 5 242 880 bájtos rész megmaradt. A folytatás 10 095 429 bájtot küldött, és a végső SHA-256 egyezett. | Kísérleti adatút. A mérés alkalmazásszintű payloadot számolt. |
| PoC, 207 964 bájtos kis kép | A félbeszakított egyetlen részt a kliens teljes egészében újraküldte. A végső SHA-256 egyezett. | Igazolja az egyetlen részre eső újraküldés korlátját. |
| Uppy 6 alkalmazásillesztés, 2026. november 3. | Összesítve 1712 sikeres automatikus eset. Szimulált hálózaton a tényleges Uppy könyvtár csak a hiányzó 17 bájtos részt küldte el. | Unit, sablon és szimulált fetch/XHR. |
| Kézi S3 multipart próba, 2026. november 23., `d0a8509` | A 17 részes kép feltöltése két szüneteltetett futásban befejeződött. A hálózati naplóban csak a megszakadt részek PUT-kérése ismétlődött. | A hálózati napló a részek újraküldését igazolja. A próba során az eredeti hash-ét és a végső kvótát külön nem ellenőriztük. |
| Vegyes köteg, 2026. november 27., `73206cd` | Két kis tus kép, egy háromrészes S3 kép és egy csonka PNG. A folytatás igazolt tus pozíciókról indult, mind a négy MinIO-eredeti hash-e egyezett. | A csonka PNG eredetije eltárolható volt, a kiskép-feldolgozás hibája elkülönült. |
| Ismételt böngészős tus folytatás, 2026. december 4., `595d79c` | A kisebb kép elkészült, a nagyobb oldalfrissítés és újraválasztás után a HEAD által visszaadott 393 216. bájttól folytatódott. A két kép sikeres állapotba került. | Helyi fejlesztői próba. A 12–13. ábra a felületet, a HEAD és a PATCH fejlécei a folytatás helyét igazolják. |

A 7–8. ábra október 31-i galériapróbájában három eredeti és két kész kiskép öt tárolói objektumnak felelt meg. A használt kvóta 35 645 bájt, a foglalt kvóta nulla volt. A későbbi S3 alkalmazáspróba 87 492 143 bájtos, 17 részes szintetikus képet használt. Az egyik futásban a 12. rész, a másikban a 6. és a 10. rész ismétlődött. A már 200-as választ kapott részekhez nem indult új PUT. [Kézi S3 próba](04_quality/test_report.md#kézi-multipart-szüneteltetés-és-folytatás--2026-11-23)

A decemberi tus próbában 3 968 190 bájtos `resume.png` és 4 807 bájtos `no-capture-date.png` indult ugyanabban az importban. A böngésző feltöltési korlátozása mellett a kisebb fájl befejeződött, miközben a nagyobb szünetelt. A 12. ábrán ez a részleges siker látható.

![A nagyobb kép szünetel, a kisebb feltöltése sikeres](assets/screenshots/import-paused-2026-12-04.png)

**12. ábra. Részleges siker a szüneteltetett importban.** Helyi Chromium, tus konfiguráció, `595d79c`.

Oldalfrissítés után újranyitottuk ugyanazt az importot, és újraválasztottuk a nagyobb képet. A folytató PATCH `Upload-Offset` értéke megegyezett az előző HEAD válaszban kapott 393 216 bájttal. A 13. ábrán mindkét feltöltés sikeres állapotban látható. A két képernyőkép a felületi állapotot dokumentálja, az átviteli kezdőpontot a hálózati megfigyelés igazolja. [Tesztriport](04_quality/test_report.md#folytatható-import-a-kéziratban--2026-12-04)

![A két fájl a folytatás után sikeresen feltöltve](assets/screenshots/import-resumed-2026-12-04.png)

**13. ábra. Befejezett import az oldalfrissítés utáni folytatást követően.** A 12. ábrán szereplő kétfájlos köteg, `595d79c`.

### 5.2. Kontrollált összehasonlító mérés

Az összehasonlítást 10 és 50 képpel, a `41fd543` verzión futtattuk. Az egyrészes S3 és a bájtpontos tus mód ugyanazt a csomagot, két párhuzamos feltöltési helyet és azonos hálózati feltételeket kapta. Mindkét mód méretenként kétszer futott zavartalanul és kétszer megszakítással. A megszakított futások két érintett fájljánál a tus egyenként 98 304 bájtot tartott meg. Az S3 ezért futásonként 196 608 bájtot küldött újra, a tus 0 bájtot. Mindegyik ellenőrzött eredeti hash-e és a tárhelyelszámolás egyezett.

Az 50 képes tus-futások egyikén a 32 helyes átmeneti tárhely betelt, ami 25,004 másodperc mért várakozást okozott. A futásidőkben a kéréskorlát és a kisképfeldolgozás is szerepel. A két ismétlésből az újraküldött adatmennyiség különbsége látható. Általános gyorsulás megállapításához szélesebb mintára lenne szükség. A mérések még a thumbnail-feldolgozót futtató `41fd543` verzióhoz tartoznak. [10 képes mérés](https://github.com/ngymarcy88/adattarolas-a-felhoben/pull/64) · [50 képes mérés](https://github.com/ngymarcy88/adattarolas-a-felhoben/pull/65).

A két feldolgozót futtató `aa9b448` verziót külön próbáltuk üres adatbázissal és objektumtárral. A megszakított képadat-feladat új workerben folytatódott, a már kész kisképnek nem lett új próbálkozása. A két processor sikerét egy-egy audit igazolta. A tiszta telepítés azonos gépen, külön kötetekkel futott. [Worker- és telepítési próba](04_quality/test_report.md#két-képfeldolgozó-worker-helyreállítás-és-tiszta-telepítés--2026-11-28).

### 5.3. Újraindítás a köteg feldolgozása közben

A decemberi próbán a worker folyamatát akkor állítottuk le, amikor egy már tárolt eredeti képadat-feldolgozása futott, a köteg többi fájljának egy része pedig még feltöltés alatt állt vagy várakozott. A PostgreSQL-ben azonosított feladat állapotát és a feldolgozási jogosultság sorszámát (`fence`) a leállítás előtt és a köteg befejezésekor ellenőriztük. A fájlhelyességet az eredetik és kisképek MinIO-visszaolvasása, a képadatokat és egyszeri elszámolást az adatbázis igazolta. [Kiadásjelölt mérési módszere](04_quality/test_report.md#köteg-közbeni-worker-újraindítás-a-kiadásjelölten--2026-12-04).

A 10 és 50 képes köteget mindkét feltöltési móddal végigfuttattuk. Mind a négy esetben sikeresen elkészült a leállításkor futó képadat-feladat, a már publikált kiskép kísérletszáma megmaradt. Futásonként 9 vagy 49 helyes kiskép és képadat készült, a csonka kép hibája elkülönült. A worker leállítása egyik futásban sem okozott fájlpayload-újraküldést. A teljes kötegidő a 10 képes próbában 95,521–95,755 másodperc, az 50 képes próbában 262,648–332,770 másodperc volt. A nagy kötegnél az API-limit és tus esetén a staging várakozása is beleszámított. [Futásonkénti adatok](assets/evidence/upload-benchmark-worker-restart-2026-12-04.json).

Ugyanezen a kiadásjelölten a tiszta Compose-telepítés után a böngészőből végigment a regisztráció, a képfeltöltés, az előnézet, az eredeti letöltése és a kijelentkezés. A telepítési próba elkülönített kötetekkel, azonos fizikai gépen futott.

### 5.4. Videós böngészős próba

A 2026. december 7-i helyi próba az `e5a6f47` verziót vizsgálta Chrome 158.0.8127.108 alatt. Mindkét 128 × 96 képpontos tesztvideó lejátszása elindult. A letöltött eredetik SHA-256 értéke megegyezett a feltöltéskor igazolt értékkel. A szerver a két hibásan deklarált videót elutasította, a másik bejelentkezett fióknak egyik videóhoz sem adott előnézeti vagy letöltési URL-t. Ugyanabban a kötegben a JPEG és a PNG kisképe és képadatai elkészültek, a csonka kép hibája elkülönült. A próba a két mintakodekre vonatkozik. A több böngészős ellenőrzés, az URL tényleges lejáratának próbája és a független felhasználói értékelés nyitott. [Tesztriport](04_quality/test_report.md#videós-és-képes-böngészős-visszaellenőrzés-13)

## 6. Összefoglalás

A CloudVault mérnöki hozzájárulása a tároló által igazolt átviteli állapot összekötése a tartós importtal, az egyszeri véglegesítéssel és a két háttérfeladattal. A böngészős próba igazolta a részleges siker és az oldalfrissítés utáni folytatás működését. A kontrollált összehasonlítás mérte a kis képeknél elkerült újraküldést. A 10 és 50 képes worker-próbákban helyreállt a leállításkor futó feldolgozás, és a már elkészült kiskép megmaradt. Az eredetik, a feldolgozás és a fájléletciklus közös jogosultsági és tárhelyelszámolási szabályokat használ.

A bizonytalan tárolói írások foglalása igazolt lezárásig megmarad. A Kuka visszaállítási határidejének lejárta után az automatizált fizikai törlés későbbi bővítés. A technikai értékelés helyi környezetből származik. Nyitott a másik gépes telepítési ellenőrzés és a független felhasználói próba.

## Hivatkozások

- [Projektterv](plan.md) és [mérföldkövek](milestones.md)
- [API-szerződés](03_design/api.md) és [adatmodell](03_design/data_model.md)
- [Architekturális döntések](02_architecture/adr/README.md)
- [Tesztstratégia](04_quality/test_strategy.md), [tesztriport](04_quality/test_report.md) és [thumbnail-reteszt artefakt](assets/evidence/thumbnail-fix-retest-2026-10-31.json)
