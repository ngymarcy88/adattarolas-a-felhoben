# Test strategy

## Külső SZD2 felhasználói próba

A szerzőtől független próbafelhasználók ugyanazt az azonosított alkalmazásverziót kapják, szintetikus képekkel. A feladatok célját megkapják, a kattintási sorrendet és a hibák megoldását csak akkor, ha elakadnak.

| Feladat | Megfigyelendő |
|---|---|
| Több kép feltöltése, az egyik megszakítása és folytatása | Megtalálja-e a folytatást és érthető-e, melyik fájlt kell újra kiválasztani |
| Egy feldolgozási hibát tartalmazó köteg eredményének értelmezése | Megtalálja-e a kész képet és a hibát, meg tudja-e nyitni az eredetit |
| Egy dátumozott és egy dátum nélküli kép adatainak megkeresése | El tudja-e különíteni a készítés idejét a feltöltés idejétől, értelmezi-e a hiányzó értéket |

Rögzítendő a próba dátuma, verziója, anonim résztvevői szerepe, feladatonként a siker, elakadás és segítségigény, majd a visszajelzés és az esetleges javítás utáni újrapróba. Valódi e-mail, név, token és eredeti privát fotó ne kerüljön a riportba. A fejlesztői automatizált ellenőrzés külön bizonyíték.

**Unit-first stratégia – a technikai alap tesztjei implementáltak, a termékmátrix tervezett.**

## A v1.2 tesztmix megfeleltetése – 2026-12-08

Az áttekintés alapja az `aa064a9` main commit. A v1.2 tesztmixéhez 18 unit, 6 integrációs és 6 böngészős esetet választottunk ki. Az SZD II-re irányadó pontozási alkalmazást a témavezetővel kell egyeztetni. Az egységteszteket a hivatkozott CI futtatta. A többi sor korábbi helyi futás eredményét idézi, a sorban azonosított verzióval. Egy vizsgált eset csak egy kategóriában szerepel.

### Unit – 18 kiválasztott eset

A táblázat minden sora egy megnevezett Jest/Vitest eset. Futtatás a gyökérből `npm test` paranccsal, a [CI leírása](../../README.md#automatikus-tesztek-és-build-github-actions) szerinti előkészítés után. A forráslink az eset kezdősorára mutat. Mind a 18 eset a sikeres main unit futás része. [CI-futás](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/48110098877)

| Azonosító | Ellenőrzött állítás | Teszteset |
|---|---|---|
| U01 | A regisztráció csak jelszóhash-t tárol, kezdőkvótát rendel, és publikus mezőket ad vissza. | [registration.spec.ts](../../backend/test/registration.spec.ts#L178) |
| U02 | Az egyedi e-mail beszúrási versenyhelyzetében is megfelelő hiba keletkezik. | [registration.spec.ts](../../backend/test/registration.spec.ts#L196) |
| U03 | A szabad tárhelyből a használt és a foglalt bájtokat is levonja az API. | [file-lifecycle.spec.ts](../../backend/test/file-lifecycle.spec.ts#L126) |
| U04 | Csak a megosztási token lenyomata tárolódik, és a régi link törlés és visszaállítás után is érvénytelen. | [file-lifecycle.spec.ts](../../backend/test/file-lifecycle.spec.ts#L138) |
| U05 | A lejárt linkhez a szolgáltatás elutasítást ad hozzáférés kiadása nélkül. | [file-lifecycle.spec.ts](../../backend/test/file-lifecycle.spec.ts#L205) |
| U06 | A kuka listája a saját fájlokra, a megőrzési időre és a saját kurzorra szűr. | [file-lifecycle.spec.ts](../../backend/test/file-lifecycle.spec.ts#L233) |
| U07 | Validált videóhoz a tulajdonos kap előnézeti jogosultságot. | [file-preview.spec.ts](../../backend/test/file-preview.spec.ts#L154) |
| U08 | A videótípus-ellenőrzés elutasítja a hangsávos vagy csonka MP4-et, illetve a puszta konténerjelölést. | [video-signature.spec.ts](../../backend/test/video-signature.spec.ts#L52) |
| U09 | Párhuzamos újraküldésnél egyetlen init-rekord és foglalás jön létre. | [multipart-service.spec.ts](../../backend/test/multipart-service.spec.ts#L90) |
| U10 | Másik tulajdonos azonosítójával a kérés tárolóművelet előtt elutasítást kap. | [multipart-service.spec.ts](../../backend/test/multipart-service.spec.ts#L177) |
| U11 | Hiányos részlista mellett a véglegesítés vár, a részek pótlása után folytatható. | [multipart-service.spec.ts](../../backend/test/multipart-service.spec.ts#L292) |
| U12 | Párhuzamos confirm egyszer aktiválja az eredetit és egyszer könyveli el a kvótát, auditot és feldolgozást. | [multipart-service.spec.ts](../../backend/test/multipart-service.spec.ts#L380) |
| U13 | Elveszett publikálási válasz ismétlése a már véglegesített eredményt használja fel. | [processing-recovery.spec.ts](../../backend/test/processing-recovery.spec.ts#L181) |
| U14 | Egy fájl hibája mellett a többi fájl folytatódik, és a kész fájl egyszer jelez a galériának. | [multipart-batch.spec.ts](../../frontend/tests/multipart-batch.spec.ts#L127) |
| U15 | Új panelpéldány visszakapja a szerver importjait, helyi fájl nélkül feltöltés nem indul. | [multipart-batch.spec.ts](../../frontend/tests/multipart-batch.spec.ts#L165) |
| U16 | Hibás újraválasztás után a megfelelő fájl ugyanazt az átvitelt folytatja. | [multipart-batch.spec.ts](../../frontend/tests/multipart-batch.spec.ts#L193) |
| U17 | A gyors galériajelzéseket egy kérésbe vonja össze, és kiszűri a duplikált kártyákat. | [gallery-refresh.spec.ts](../../frontend/tests/gallery-refresh.spec.ts#L17) |
| U18 | Ismételt státuszlekérés csak látható, engedélyezett fájlokat érint, és végállapotnál leáll. | [processing-state.spec.ts](../../frontend/tests/processing-state.spec.ts#L50) |

### Integráció – 6 igazolt korábbi eset

A táblázat a korábbi és a kiadásjelölti futásokat kapcsolja össze. Az I01 és az I03 sorában feltüntetett régi parancs az akkori verzióra vonatkozik. A jelenlegi futtatás részletei a táblázat alatt találhatók.

| Azonosító | Vizsgált határ és elvárt eredmény | Verzió és meglévő bizonyíték | Ismételhetőség |
|---|---|---|---|
| I01 | Prisma migráció és PostgreSQL. Régebbi adatbázis frissítésekor a meglévő fájlok, számlálók és feldolgozási adatok megmaradnak. | 2026-11-01, `feature/multipart-data-model`, alap `1704e15`. A korábbi adatok és foglalások megmaradtak. [Migrációs próba](test_report.md#multipartimport-adatmodell--2026-11-01) | `node scripts/verify-processing-schema.mjs --multipart`. PostgreSQL 17.9 tesztkonténer. |
| I02 | S3 adapter és valódi MinIO. Egy sikeres create-only PUT után ugyanaz az URL nem írhatja felül az objektumot. | 2026-10-23, `feature/minio-storage-adapter`, a `4be1b7c` utáni állapot. Az ismételt PUT 412-t adott. [Tárolópróba](test_report.md#minios3-storage-adapter--2026-10-23) | `npm run storage:verify` elkülönített MinIO-val és szintetikus fájllal. |
| I03 | Tényleges MultipartService, ProcessingStateService és PostgreSQL. Párhuzamos véglegesítés és ismétlés egyszer számolja el a fájlt. | 2026-11-02, `feature/multipart-service`, alap `07c71ed`. Egy original/job/audit és egyszeri kvótaátvezetés. A storage-port szintetikus. [DB-komponenspróba](test_report.md#multipart-backend-service-és-http-api--2026-11-02) | `node scripts/verify-processing-schema.mjs --multipart-service` eldobható PostgreSQL-lel. |
| I04 | HTTP API, tusd, PostgreSQL és MinIO. Megszakítás után a visszaigazolt bájttól folytatódik a fájl. | 2026-11-28, `41fd543`. Két fájlnál 98 304 bájtos megtartott előtag és nulla újraküldés tus módban. [10 képes mérés](test_report.md#10-képes-összehasonlító-próba-2026-11-28) | `node scripts/benchmark-upload-ten.mjs tus interrupted <fixture> <result.json>`. A jelenlegi szkript két feldolgozót ellenőriz. |
| I05 | Workerfolyamat, tartós PostgreSQL-sor és MinIO. Leállítás után a képadat-feladat helyreáll, a már publikált kiskép változatlan. | 2026-12-04, `595d79c`. A futó feladat új foglalással egyszer készült el, a kész kiskép kísérletszáma megmaradt. [Worker-próba](test_report.md#köteg-közbeni-worker-újraindítás-a-kiadásjelölten--2026-12-04) | `node scripts/benchmark-upload-ten.mjs tus worker-restart <fixture> <result.json> 10`. Csak külön Compose-projekten. |
| I06 | Publikus megosztási végpont, fájléletciklus és privát MinIO. A régi megosztás visszaállítás után is érvénytelen. | 2026-12-04, `feature/file-lifecycle`, alap `a210eee`. Vendégletöltés sikeres, régi link törlés és restore után 404, új link működik. [Életciklus-próba](test_report.md#fiókkvóta-kuka-és-időkorlátos-megosztás--2026-12-04) | A riport alapján szintetikus tulajdonosi és vendégmunkamenettel megismételhető. Verziózott futtatóparancs nem azonosított. |

**Kiadásjelölti újrateszt, 2026. december 8.** Mind a hat eset sikeres volt az `aa064a9` alkalmazáskódon. Az I02, I04 és I05 a meglévő repóparanccsal futott. Az I01 és I03 eredeti parancsa a rögzített történeti migrációhatár miatt a jelenlegi repón leáll, ezért ez a két eset és az I06 külön helyi futtatóval kapott aktuális eredményt. [Kiadásjelölti eredmények](test_report.md#hat-integrációs-eset-visszaellenőrzése--2026-12-08)

### E2E/UI – 6 igazolt korábbi eset

Mindegyik próba valódi Chrome/Chromium, futó alkalmazás és helyi Compose használatával készült. A repóban a lépések és az eredmények dokumentáltak. A kiválasztott hat esethez repóba tett, egy parancsból indítható böngészős futtatót nem találtunk. Az E03/E04 közös futása két önálló állítást ellenőriz. Az E05 felületi állapotot, az I06 a publikus URL hozzáférését ellenőrzi.

| Azonosító | Böngészős eset és elvárt működés | Verzió és meglévő bizonyíték | Ismételhetőség |
|---|---|---|---|
| E01 | Regisztráció, belépés és kijelentkezés után a védett fiókoldal ismét belépést kér. | 2026-12-04, `595d79c`. Az izolált telepítésen az átirányítás megtörtént. [Tiszta telepítés és Chromium-próba](test_report.md#köteg-közbeni-worker-újraindítás-a-kiadásjelölten--2026-12-04) | A riport és a Quickstart szerint. |
| E02 | Szüneteltetett import újranyitása oldalfrissítés után, a két fájl a galériába kerül. | 2026-12-04, `595d79c`. HEAD és folytató PATCH egyaránt 393 216 bájtot igazolt. [Folytatás a felületen](test_report.md#folytatható-import-a-kéziratban--2026-12-04) | A riport és a meglévő résztvevői feladatlap szerint. |
| E03 | A sérült PNG feldolgozási hibája látható, a köteg ép állományai használhatók maradnak. | 2026-12-07, `e5a6f47`. A csonka képnél két külön hiba, az ép képeknél használható előnézet és képadat. [Képes regresszió](test_report.md#videós-és-képes-böngészős-visszaellenőrzés-13) | A riport alapján. A futtató helyi ideiglenes fájlban maradt. |
| E04 | Az MP4 és a WebM lejátszható, a böngészős letöltés bájtra az eredetit adja. | 2026-12-07, `e5a6f47`. Mindkét mintánál elindult a lejátszás, és a letöltött SHA-256 egyezett. [Videópróba](test_report.md#videós-és-képes-böngészős-visszaellenőrzés-13) | A riport alapján. A videófixture-t előállító futtató helyi ideiglenes fájlban maradt. |
| E05 | Törlés után a galériából a Kukába kerül a kép. Visszaállításkor a kiskép és a képadat újra látszik, a kvóta változatlan. | 2026-12-04, `feature/file-lifecycle`, alap `a210eee`. A három megfigyelt állapotban a számlálók egyeztek. [Kuka és visszaállítás](test_report.md#fiókkvóta-kuka-és-időkorlátos-megosztás--2026-12-04) | A riport szerint, igazoltan kész kisképes bemenettel. |
| E06 | Lassított feltöltésnél megjelenik a foglalt sáv, majd a véglegesítéskor ugyanekkora használt rész lesz belőle. | 2026-12-08, `6ff6d2a` és a kvótasáv helyi módosítása. A 3 968 190 bájt átkerült a használt részbe, és a sáv egyezett az API-val. [Kvótasáv-próba](test_report.md#grafikus-kvótasáv-lassított-feltöltés-közben--2026-12-08) | A riport alapján. A futtató helyi ideiglenes fájlban maradt. |

A [december 8-i visszaellenőrzésben](test_report.md#hat-böngészős-eset-visszaellenőrzése--2026-12-08) mind a hat eset sikeres volt az `aa064a9` alkalmazáskódon. Az ismétléshez három helyi böngészős futtató és szintetikus minták állnak rendelkezésre.

### A kiadásjelölt eseteinek ismétlése

A [Quickstart](../../README.md#quickstart--teljes-alkalmazás-docker-compose-zal) szerinti külön Compose-projektben indítsd az ellenőrzött alkalmazáscommitot a `docker-compose.tus-poc.yaml` kiegészítéssel. Használj külön köteteket, szintetikus fiókokat és loopback portokat. A tesztkörnyezet `.env` fájljában a frontend, az API, a PostgreSQL és a MinIO címei ehhez a példányhoz tartozzanak. Ellenőrizd a migráció, a bucketinicializálás, a backend és a worker állapotát. A böngészős próbákat és a worker kényszerített leállítását egymás után végezd. Ha a regisztráció vagy a belépés 429-et ad, a következő próbafiók előtt várd ki a válasz `Retry-After` idejét.

- **U01–U18:** A [CI előkészítését](../../README.md#automatikus-tesztek-és-build-github-actions) követve a repó gyökeréből futtasd az `npm test` parancsot. A fenti táblázat név szerint azonosítja a 18 beszámított esetet.
- **I01:** Az elkülönített PostgreSQL-példányban hozz létre üres próbaadatbázist. A repó első három migrációjának SQL-jét egy ideiglenes Prisma-migrációs könyvtárból alkalmazd, majd helyezz el ismert szintetikus sorokat a régi táblákban, köztük függő feltöltést, foglalást, feldolgozási kísérletet és származtatott objektumot. Rögzítsd a régi mezőértékeket, egészítsd ki a könyvtárat a commit többi migrációjával, és futtasd újra a `prisma migrate deploy` parancsot. Hasonlítsd össze a régi mezőket, ellenőrizd a `migrate status` eredményét és a jelenlegi Prisma-sémához képest üres `migrate diff` kimenetet.
- **I02:** A tesztpéldány MinIO-végpontjára mutató környezetben futtasd az `npm run storage:verify` parancsot. Az eredeti visszaolvasása és hash-ellenőrzése sikerüljön. A megismételt create-only írás 412-t adjon.
- **I03:** Új fiókkal indíts egy tus importot ép PNG-vel. A staging lezárását követően ugyanarra a fájlazonosítóra indíts párhuzamosan két hitelesített confirm kérést, majd ismételd a véglegesítést az aktív állapotig. A tesztadatbázisban ellenőrizz egy aktív eredetit, egy confirm-auditot és két külön feldolgozófeladatot. A foglalás legyen nulla, a foglaltból használtba átvezetett eredeti csak egyszer szerepeljen, a kész kiskép bájtjai külön számolódjanak el. [HTTP-szerződés](../03_design/api.md)
- **I04–I05:** A [mérési futtatás](test_report.md#köteg-közbeni-worker-újraindítás-a-kiadásjelölten--2026-12-04) előfeltételeivel és szintetikus, tus-méretű PNG-vel futtasd a repó gyökeréből a `node scripts/benchmark-upload-ten.mjs tus interrupted <fixture> <result.json> 10`, majd a `node scripts/benchmark-upload-ten.mjs tus worker-restart <fixture> <result.json> 10` parancsot. Külön eredményfájlokat használj. Az elsőnél ellenőrizd a megőrzött offseteket, az újraküldött bájtokat és az eredeti fájlok egyezését. A másodiknál a leállítás tényét, az új feldolgozási kísérletet, a megmaradt kész kisképet, az egyszeri eredményt és a végső számlálókat.
- **I06:** Tulajdonosként hozz létre megosztást egy kész fájlra. Külön, kijelentkezett munkamenetben töltsd le, és ellenőrizd a hash-t. Töröld a fájlt, majd állítsd vissza. Mindkét művelet után ellenőrizd, hogy a régi link feloldása 404. Visszaállítás után az új linkkel a letöltés ismét sikerüljön és egyezzen az eredetivel.

A böngészős próbákhoz használd a tesztanyag szintetikus mintáit. A projekt mellett az `external-uat-2026-11-29/test-images` mappában van a `resume.png`, a `no-capture-date.png`, a `with-capture-date.jpg` és a `truncated.png`. A két rövid videóminta a helyi `e2e-media.cjs` futtatóval állítható elő. Kézi ismétléshez használható bármely rövid, böngészőben előzetesen lejátszható H.264/MP4 és VP8/WebM tesztklip, ha az eredetik és a letöltések hashét ugyanazokon a mintákon hasonlítod össze.

| Eset | Lépések | Ellenőrzés és bizonyíték |
|---|---|---|
| E01 | Regisztrálj a felületen, lépj be, jelentkezz ki, majd nyisd meg közvetlenül az `/app` oldalt. | A regisztráció és a belépés sikeres. Kijelentkezés után a végső útvonal `/login`. Rögzítsd a státuszkódokat és az útvonalat. |
| E02 | Nyisd meg a Network panelt bekapcsolt Preserve log opcióval. Lassítsd a felmenő irányt kb. 96 KiB/s-ra, indítsd együtt a két PNG-t, és szüneteltesd a nagyobbat átvitel közben. A kisebb megjelenése után frissítsd az oldalt, nyisd meg az importot, válaszd ki újra a nagyobb eredetit és kattints a folytatásra. | A tus HEAD pozitív, a teljes méretnél kisebb offsetet ad, és a következő adatküldő PATCH ugyanerről indul. A pontos érték futásonként változhat. A két kép egyszer szerepeljen a galériában. |
| E03 | Töltsd fel egy kötegben a csonka PNG-t, a dátumos JPEG-et és a dátum nélküli PNG-t. Nyisd meg a kártyákat és a képadatokat. | A csonka fájl két feldolgozója külön hibát jelez. A másik két fájl kisképe és eredetije megnyitható, a képadatok a dátumot, illetve annak hiányát mutatják. |
| E04 | Töltsd fel a két klipet, játszd le a galériából, majd töltsd le az eredetit. Próbálj hibás tartalmú videóbemenetet, illetve ugyanarra a fájlra másik fiókból előnézetet és letöltést kérni. | A lejátszási idő mindkét klipnél elindul, a letöltött és helyi eredetik SHA-256 értékei egyeznek. Rögzítsd a hibás feltöltés 422-es és az idegen hozzáférés 404-es státuszát. |
| E05 | Várd meg a kis PNG kisképét és képadatát, rögzítsd a tárhelyszámokat, helyezd a Kukába, majd állítsd vissza. Olvasd le a számokat mindkét művelet után. | A fájl a galéria és a Kuka között mozog, a visszaállított kiskép és képadat megjelenik. A használt, foglalt és teljes bájtérték a három állapotban egyezik. |
| E06 | Új fiókban állíts be kb. 192 KiB/s felmenő sebességet, és indítsd el a `resume.png` feltöltését. Figyeld a Tárhely panelt és a kvótaválaszt az init és a véglegesítés után. | A foglalt szakasz megjelenik, majd ugyanekkora használt szakasz lesz belőle, miközben a foglalás nullára esik. A számlálók egyezzenek az API-val. Az esetleges későbbi kiskép-könyvelést külön kezeld. |

Az I01, I03 és I06 helyi futtatója az `integration-probe.mjs`, `upgrade` és `lifecycle <no-capture-date.png>` módban. A böngészős eseteket az `e2e-account.cjs` (E01, E02, E05), `e2e-media.cjs` (E03, E04) és `e2e-quota.cjs` (E06) futtatja a helyi Playwright/Chrome környezetben. Ezek a `szakdoga-data/integration-aa064a9` mappához és annak helyi portjaihoz tartoznak. Másik gépen a fenti dokumentált lépések követhetők. A jegyzőkönyvbe csak státuszkódot, offsetet, méretet, hash-t és kitakart képernyőképet rögzíts. A nyers hálózati napló tartalmazhat hozzáférést biztosító adatokat.

### Fennmaradó egyeztetések

A v1.2 tesztelési fejezete 30 automata esetet ír le. Az egyik rész a 18/6/6 bontást minimumként, az 5.3.5. fejezet projekthez igazítható ajánlásként fogalmazza meg. A CooSpace SZD II útmutató kritikus folyamatokra, negatív esetekre, ismételhető tesztekre és visszakövethető kézi eredményekre kér bizonyítékot. A megvizsgált témavezetői levelekben nem találtunk megerősítést, hogy az SZD II-nél a v1.2 darabszámai vagy egy repóból futtatható teljes automatizált csomag külön beadási kapu lenne. Ez az értelmezés témavezetői egyeztetésre vár. [Témavezetői és CooSpace-források](../../SKILL.md)

- Ha a témavezető teljes, repóból indítható automata csomagot kér, az I01, I03, I06 és az E01–E06 futtatóját kell hordozhatóvá tenni a tesztmintákkal együtt.
- A független felhasználói próba eredménye és az esetleges javítások utáni újrateszt külön rögzítendő. [Külső próba](#külső-szd2-felhasználói-próba)

## Cél és hatókör

Az első implementációs fázis unit tesztekkel védi a Core MVP üzleti szabályait. A technikai alaphoz Jest és Vitest runner, konfigurációs/hiba/request-ID/health/API-kliens és mockolt Prisma-életciklus unit tesztek készültek. A jelszóhash/check primitív is unit tesztelt valós scrypttel, független fixture-rel, malformed-input és hibamaszkolási esetekkel. A regisztráció DTO-, guard-, service- és controller-unit tesztjei mockolt Prisma/hash függőséggel ellenőrzik a DB-írás paramétereit, publikus választ, adapter-specifikus unique mappinget és hibák utáni kapacitás-felszabadítást. Az időablak/peertábla és párhuzamossági korlát is unit tesztelt; valós DB-működést ezek nem bizonyítanak. A login/logout/me unit tesztek a JWT/cookie attribútumokat, alg/signature/claim/expiry elutasítást, dummy verify-t, aktuális DB-user boundaryt, közös KDF-korlátot és Origin/idempotens logout viselkedést fedik. A frontend auth API, tényleges Vue Router memory history-val és Vue SSR template-renderrel unit tesztelt: credentials, 401/kiesés/retry, timeout/abort, késői navigációs siker/hiba és profil adatrejtés/escaping. A template-próba nem böngésző vagy interaktív DOM-validálás. A közös regisztráció/login form-kezelő külön unit tesztelt: mezőhiba, Unicode/bájthatár, jelszómegerősítés, dupla-submit, loading, 400/409/429/kiesés, retry, siker, jelszóürítés, abort/dispose és késői válasz. A valódi natív form-interakció továbbra is kézi browser-kapu. A további upload/import/processing tesztek tervezettek; a futtatott suite és eredménye a test reportban található.

A unit-first fejlesztés nem a végső SZD2 elfogadási kapu. Az októberi célhoz komponensek együttműködését, teljes folyamatokat, recoveryt és használhatóságot is bizonyítani kell. A roadmap SZD2-6 minőségi fázisában az alábbiak tervezettek, bevezetésük előtt az AGENTS.md szerinti külön engedélyezéssel:

- PostgreSQL/Prisma integration tesztek;
- MinIO/S3 adapter integration tesztek;
- API contract tesztek;
- Playwright vagy más e2e/UI tesztek;
- A unit CI-n túli build/typecheck quality gate és coverage enforcement.

## Ellenőrzések összevonása – 2026-10-31

Az [AGENTS.md](../../AGENTS.md) szerint a tesztek a részfeladat stabil implementációja után, egy összevont körben fussanak. Kész kód-PR-nél a végső unit/typecheck/build kör helyettesíti az előzetes, azonos célzott futást; korábbi részlépésnél elég az érintett suite/workspace. Konkrét hiba vizsgálatára korábbi célzott futás megengedett. Javítás után először az érintett ellenőrzést ismételjük; sikeres szélesebb kört csak új releváns változás vagy fennmaradó kockázat indokol.

Csak dokumentáció módosításakor diff/link/konzisztencia-ellenőrzés kell, alkalmazásteszt/build/typecheck nem. A meglévő GitHub Actions eseményei és tesztköre változatlanok. Ez a futtatások ismétlését csökkenti; az üzleti, biztonsági és SZD2 elfogadási követelmények megmaradnak.

## Engedélyezett unit CI – 2026-10-22

A szerző kifejezett kérésére a korábban későbbre tervezett CI első, szűk része most bevezetésre kerül: [GitHub Actions Tests](../../.github/workflows/tests.yml). Események: PR a mainre, push a mainre, valamint default branchre kerülés után kézi indítás. Ubuntu 24.04, `.nvmrc` szerinti Node, root lockfile és `npm ci`; utána Prisma Client generálás szintetikus URL-lel és a teljes meglévő `npm test`. Ez az aktuális root scripthez igazodik, ezért későbbi scriptváltozásnál a workflow és a dokumentáció együtt ellenőrizendő.

Az egységteszt-jobhoz nincs futó DB/MinIO vagy valós credential. Az actionök teljes commit SHA-ra rögzítettek, a token `contents: read`, checkout credential nem marad a Git-configban. PR-kód nem `pull_request_target` privilegizált eseményben fut. Függő azonos-ref futások megszakíthatók; a job 15 percre korlátozott. A megoldás a [GitHub biztonsági útmutatóját](https://docs.github.com/en/actions/reference/security/secure-use) és a [setup-node dokumentációját](https://github.com/actions/setup-node) követi.

A futási link és tényleges eredmény a tesztriportba kerül. A workflow-fájl nem állít automatikusan GitHub required checket: branch protection/ruleset külön beállítás. Integration/e2e/contract tesztek, coverage enforcement, deployment és automatikus merge továbbra is külön engedélyezendő scope.

A 2026. december 8-i bővítés ugyanebben a workflow-ban külön **Backend and frontend build** jobot ad hozzá. Az npm ci után a gyökérbeli npm run build fut, amely a Prisma Client generálását és mindkét workspace buildjét végzi. Az eredmény az egységtesztektől külön jelenik meg a PR ellenőrzései között. A sikeres build a két workspace kimenetét és a tényleges commit SHA-ját tartalmazó csomagot tölt fel 30 napra. Feltöltés előtt mindkét build belépési pontjának létezését ellenőrzi.

## Tesztelhetőségi elvek

- Business logic service-ben vagy pure functionben legyen, ne controllerben.
- Prisma, storage, clock, random/token generator, audit, processor és opcionális MI-provider porton keresztül mockolható.
- Időfüggő szabály injektált clockot használ.
- A state transition és counter update egy use case-ként tesztelendő.
- Minden negatív teszt külső hibakódot és belső információszivárgás hiányát is ellenőrzi.
- A teszt fixture nem tartalmaz valós személyes adatot, credentialt vagy elérhető presigned URL-t.
- Unit teszt nem nevezhető storage/database integrációs bizonyítéknak.

## Core MVP unit tesztmátrix

| Csoport | Kötelező tervezett esetek | Kapcsolódó story |
|---|---|---|
| Auth | password hash/check; duplikált email; generic invalid credentials; egyórás JWT; `HttpOnly`, `SameSite=Lax`, production `Secure`; logout cookie-törlés; Origin allowlist | US-01 |
| Authorization | owner hozzáfér; más user és nem létező file egységes `FILE_NOT_FOUND`; auth nélkül `AUTH_REQUIRED` | US-01–US-06 |
| Storage key | nem eredeti fájlnévből készül; collision-safe; owner referencia nem szivárog API-ba | US-02 |
| Upload init | 100 MB boundary; pontos MIME allowlist; invalid név; quota boundary; tranzakció rollback | US-02, US-04 |
| Concurrent reservation | párhuzamos init nem lépi túl a limitet; `used + reserved <= limit`; sikertelen init nem foglal | US-02, US-04 |
| Confirm | object missing; `HEAD` méreteltérés; range-read hiba; magic-number mismatch; támogatott signature; `PENDING_UPLOAD → ACTIVE` | US-02 |
| Exactly-once accounting | első confirm transfer; ismételt és párhuzamos confirm no-op/azonos eredmény; counter nem megy negatívba | US-02, US-04 |
| Abandoned cleanup | 15 perces pending boundary; object absent; delete success; delete failure reservationt megtart; retry metadata | US-02, US-04 |
| Cursor pagination | default 20/max 100; invalid cursor/limit; `createdAt DESC, id DESC`; azonos timestamp; nincs kihagyás/duplikáció | US-03 |
| Preview/download | inline allowlist; HTML/SVG/JS/XML/unknown tiltás; attachment névnormalizálás; 5 perces TTL | US-03 |
| Usage | available érték; soft delete/restore nem változtat used-on; reservation látható | US-04, US-06 |
| Soft delete/restore | ownership; 30 nap előtt/határon/után; idempotens/stabil ismétlés; share-linkek invalidálása; restore nem éleszti újra őket | US-06 |
| Sharing | 32 random byte token; base64url; SHA-256 hash; 1 óra–7 nap expiry; invalid/expired/non-active egységes publikus hiba | US-05 |
| Audit | kötelező események; request ID; allowlistelt metadata; nincs jelszó, token, URL, file content vagy raw MI adat | US-01–US-06 |
| Error mapping | nested wrapper; stabil kód; üres/biztonságos details; request ID; nincs stack/providerüzenet | US-01–US-06 |

## Kötelező SZD2 unit tesztmátrix-kiegészítés

Az alábbiak az SZD2-0-ban pontosítandó import-/feldolgozási szerződés alapján készülnek; a nevek nem jelentenek létező entitásokat vagy API-kat. Az eredeti 5 perces URL és 15 perces pending határértéket külön össze kell egyeztetni a resumable session lejáratával és megújításával.

| Csoport | Tervezett esetek | Roadmap |
|---|---|---|
| Importazonosság | ismételt és párhuzamos azonos művelet nem hoz létre másolatot; idegen owner sessionje nem folytatható | SZD2-2–SZD2-3 |
| Átviteli állapot | kész fájl megmarad; tartós részállapotból folytatás; párhuzamosság korlátozott; lejárt jogosultság/session, megújítás, cancel és cleanup | SZD2-3 |
| Hibaelkülönítés | egy hibás fájl nem állítja le a többit; csak sikertelen lépés retry-ja; stabil megismételt confirm/import | SZD2-2–SZD2-4 |
| Processor és eredmény | közös interface; verziózott, egyedi eredményazonosság; hiányzó képadat érvényes eredmény; eredeti és sikeres testvéreredmény hozzáférhető | SZD2-2, SZD2-4 |
| Tartós workerállapot | félbeszakadt job helyreállítható; ismételt/párhuzamos végrehajtás nem duplikál outputot vagy charge-ot; elavult worker eredménye nem írhatja felül az újabb állapotot | SZD2-4 |
| Származtatott lifecycle | előnézet és részleges tartalom foglalása/véglegesítése/takarítása; cleanup-hiba; pontos kvóta; soft delete/restore és owner határok | SZD2-4–SZD2-5 |
| Metadata-biztonság | kinyert adat untrusted; hiány/hibás mező; szükségtelen helyadat és egyéb személyes adat nem kerül logba vagy megosztási válaszba | SZD2-4 |

A mockolt unit teszt az állapotlogikát bizonyítja; a tényleges bájtszintű folytatáshoz és restart recoveryhez azonosított lokális környezetben végzett kísérlet és később engedélyezett komponensellenőrzés is kell.

## Opcionális MVP+ unit tesztek

Az alábbiak csak az MI-metaadat-javaslat külön jóváhagyása után készülnek:

- csak owner és `ACTIVE` kép indíthat suggestiont;
- videó, pending, deleted és cross-user file elutasítása;
- automatikus upload utáni providerhívás hiánya;
- `PENDING → READY | FAILED`, majd `READY → ACCEPTED | REJECTED`;
- szerkesztett accept alkalmazza a user által megadott értéket;
- accept/reject ismétlés stabil eredménye;
- provider timeout/hiba mellett core file service változatlanul működik;
- raw provider response, kép és URL nem kerül auditba vagy logba;
- tiltott biometrikus/szenzitív eredmény nem fogadható el automatikusan.

## Frontend unit teszt irány

Vitest csak indokolt, izolált logikára:

- file size és usage formázás;
- cursor page merge és duplikációvédelem;
- error-code → user message mapping;
- importonkénti és fájlonkénti state/progress reducer, részleges siker, folytatás és külön retry;
- MI suggestion accept/edit/reject state, ha MVP+ elkészül.

Egyszerű statikus renderelésre nem szükséges tesztet írni kizárólag darabszám növelése érdekében.

## Névkonvenció és szerkezet

- Tesztnév: `should <expected behavior> when <condition>`.
- Egy teszt egy üzleti állítást bizonyítson.
- Arrange–Act–Assert szerkezet ajánlott.
- Idő, random és adapter mock explicit legyen; globális rejtett state kerülendő.
- Fixture neve jelezze, hogy szintetikus, például `user@example.test`.

## Minőségi kapu vertikális szeletenként

Egy jövőbeli slice csak akkor zárható le, ha:

1. a hozzá tartozó unit tesztek futnak és PASS eredményűek;
2. legalább a dokumentált negatív és boundary esetek fedettek;
3. a tesztparancs és eredmény bekerül a test reportba;
4. API-, adatmodell-, threat- és UX-dokumentáció megfelel a kódnak;
5. ismert hiányosság nem marad jelöletlen.

## Coverage

A jelenlegi baseline nélkül nincs hiteles százalékos coverage-küszöb. A későbbi első futtatás rögzíti a baseline-t. A kritikus auth-, ownership-, accounting-, validation- és lifecycle-ágak teljes viselkedési lefedése fontosabb a puszta globális százaléknál.

## SZD2 minőségi és átadási fázis

Az SZD2-6 fázisban a teljes alkalmazás bizonyításához az alábbi ellenőrzési terv tartozik; a jelenlegi unit CI nem hoz létre nagyobb tesztszintet. Az integration/e2e/contract és a CI további bővítése külön felhatalmazást igényel. Bevezetéskor rögzíteni kell a környezetet, fixture cleanupot, MinIO/PostgreSQL izolációt, CI-erőforrást és flake-kezelést.

| Szint | Bizonyítandó viselkedés |
|---|---|
| Integration | Prisma-tranzakció és párhuzamos kvótafoglalás; valódi storage-adapter és kiválasztott átviteli mechanizmus; worker-tartósság, restart és derived-output cleanup |
| API contract | import/resume/retry/confirm, auth és ownership; hibák; verziózott eredmények és a dokumentált állapotválaszok |
| Teljes folyamat / e2e | belépés → köteg → megszakítás → folytatás → feldolgozott galéria; külön retry; sharing, delete/restore és usage negatív esetekkel |
| CI | reprodukálható build/typecheck és jóváhagyott automata tesztkészlet; a tényleges konfiguráció elkészülte után kötelező PR-kapu |
| Kontrollált kísérlet | 10/50 képes újrakezdő–folytatható összehasonlítás; hálózati megszakítás, worker-restart, sérült kép; bájt/idő/helyes eredmények és DB/storage számlálók |
| Külső UAT és telepítés | SZD2-7: néhány próbafelhasználó feladatai, visszajelzés, javítás és retest; tiszta, lehetőleg másik gépen követett Quickstart |

A részletes kísérleti protokoll és metrikák a [metrics.md](../01_product/metrics.md) dokumentumban vannak. Egy worker-restart demonstráció vagy fejlesztői manuális próba nem nevezhető automatikusan e2e tesztnek vagy külső UAT-nak.

A korábbi v1.2 rubric 30+ tesztet, tesztmixet és CI-t tárgyal, az új Coospace érdemi bizonyítékot kér. A végső kapu pontos alkalmazása egyeztetendő; egyik követelmény sem tekinthető automatikusan eltöröltnek. A tesztdarabszám önmagában nem bizonyít minőséget.

Minden futás jelentése tartalmazzon dátumot, commitot, környezetet/verziókat, inputot, lépéseket, elvárt/tényleges eredményt és bizonyítékot. A végső app, kézirat, screenshot, riport és telepítési leírás ugyanazt a verziót mutassa. A tesztriport csak ténylegesen lefuttatott eredményeket nevezhet sikeresnek; jelenleg nincs futtatási baseline.

## Upload-séma ellenőrzési határa

Az UploadOperation tárolási invariánsait SQL CHECK/unique/FK korlátok védik; ezekhez a sémafeladat elkülönített PostgreSQL-sémákon végzett kézi migrációpróbát alkalmazott, nem mintaszöveget visszaellenőrző unit tesztet. A meglévő unit suite regresszióként lefutott. A következő init/confirm/cleanup service-ek üzleti viselkedése külön unit teszteket igényel; a teljes integration/e2e fázis és CI változatlanul külön engedélyezésű. Reprodukciós lépések és tényleges eredmény a tesztriportban.

## Storage adapter szelet

A `backend/test/storage.spec.ts` izolált SDK/stream unit tesztjei a kulcsokat, MIME/mérethatárt, aláírt headereket és fix lejáratot, hibamaszkolást, bucket/objektumhiány megkülönböztetését, feltételes és korlátozott olvasást, timeout-streamlezárást és download-headereket ellenőrzik. Egy offline valódi SigV4-aláíráspróba mock nélkül ellenőrzi a hostot és signed-header listát. Nem igazolják a provider kikényszerítését. A külön explicit `storage:verify` kézi provider-próba szintetikus adatokkal ezt részben vizsgálja; nincs új integration/e2e suite vagy CI-szolgáltatás. Valódi browser és in-flight cleanup bizonyíték továbbra is külön kapu.

## Upload-init üzleti szelet

Az upload-init külön unit teszteli a DTO/guard/controller mellett a zárolási/számláló paramétereket, canonical fingerprintet, fix határidőket, státusz szerinti replay-t és safe hibatérképet. A korábbi hipotetikus init-esetekből ezek implementáltak; confirm/cleanup/import/processing esetei továbbra is tervezettek. A valódi SQL-zárolást és rollbacket külön dokumentált, szintetikus kézi HTTP/DB-próba vizsgálta; nincs új integration/e2e suite vagy CI-szolgáltatás.

## Confirm és őrzött cleanup

A signature, confirm-guard, owner-check, friss terminális állapot elsőbbsége, konkurens egyszeri könyvelés/audit, DB-írás alatt elért határidő és rollback, valamint cleanup-proof/backoff/idempotencia külön unit tesztelt. A shared fixture a hibás mock-tranzakció írómódosításait visszagörgeti, de ez nem SQL-bizonyíték. A proof-függő release ág csak szintetikus bizonyítékkal unit tesztelt; valós proofot a provider nem szolgáltat. A valódi MinIO/DB confirm és a késleltetett PUT külön, explicit helyi próba, nem új integration/e2e suite.

## Első képköteg UI unit ellenőrzése

`frontend/tests/upload-api.spec.ts`: credentialed init/bodyless confirm, response/payload/UUID validáció, biztonságos hibakód-whitelist, Retry-After, API-timeout és abort; fake XHR-rel pontos File/headerek, cookie-mentes cross-origin PUT, progress és storage-hibák. `upload-batch.spec.ts`: név/MIME/méret, legfeljebb 20 sor/két worker, elszigetelt hibák, stabil init-kulcs, uncertain PUT → confirm, csak hiánynál élő joggal resend, ACTIVE replay, terminális/átmeneti különbség, munkamenet és dispose. `upload-panel.spec.ts`: izolált Vue SSR template, escape, címkék, üres/progress/confirm/részleges siker/hiba/retry/login és disabled állapotok.

Ezek mockolt unit/template próbák, nem browser-CORS vagy valódi storage-méretkikényszerítési bizonyítékok. A teljes UI → DB/object és screenshot ellenőrzés külön 7. pont. Nem került be integration/e2e runner vagy új dependency.

A `frontend/tests/image-format.spec.ts` támogatott/hiányos/hamis fejléceket, legfeljebb 16 bájtos olvasást, fájl-bájtazonosságot, hibás/hiányzó/Unicode/hosszú kiterjesztést és biztonságos olvasási hibát ellenőriz. A batch-regressziók az előkészített MIME/név/File továbbítását, cache-elt init-retryt, ismeretlen tartalom előtti kvótavédelmet és az olvasás közbeni dispose/session elvesztését fedik; template-teszt a korrekciós szöveg escape-jét. A valódi felhasználói fájlok nem tesztfixture-ek a repóban; külön helyi előkészítési próba eredménye a riportban van.

## Első galéria/preview elfogadási terv – nem lefutott tesztek, 2026-10-27

- UT-PAGINATION/OWNERSHIP: saját ACTIVE/ellenőrzött kép szűrés, idegen/pending/törölt/video kizárás; pontos hétmezős projekció, nincs key/URL; 20 default, 1/100 határ és hibás query; cursor encoding/verzió/scope/dátum/UUID/max512; azonos timestamp tie-breaker; limit+1, last-returned cursor, üres/utolsó oldal, törölt horgony; változatlan adathalmaz kihagyás/duplikáció nélkül. Másik user cursorja sem lépheti át az owner-szűrést. MinIO-hiba nem akadályozza a metadata-listát.
- UT-DELIVERY: auth/UUID/owner/state ellenőrzési sorrend és egységes 404; saját ACTIVE kép-allowlist, null/eltérő MIME 415; HEAD hiány vs provider/bucket hiba/méreteltérés; recheck állapotváltozáskor; biztonságos inline/read MIME/filename/no-store és tényleges TTL<=300s; presignhiba/lejárat URL nélkül, nincs kvóta-/file-update vagy thumbnail generálás.
- Frontend unit/template: első és további loading, üres lista, részhiba mellett megmaradó kártyák, ID-dedupe, cursor reset, külön képhiba és korlátozott URL-kérések; lejárat utáni új jogosítás végtelen hurok nélkül; 401/dispose késői válasz; Escape/fókusz és fájlnév escape. URL csak memóriában.
- Későbbi kézi bizonyíték: két user saját képei, oldalfrissítés, több oldal/azonos időbélyeg, hiányzó objektum, lejárat és negatív jogosultság, storage GET CORS + anonymous képbetöltés, sikeres upload utáni frissítés. Signed URL-t nem tartalmazó képernyőkép és DB/object állapot együtt; fejlécfelismerés nem teljes képdekódolás.

Ez tervezett ellenőrzési lista, nem PASS-riport; nem hoz létre unit/integration/e2e kódot vagy CI-változást. A thumbnail/processor-verzió, derived quota és recovery külön szerződés/tesztfeladat.

### GET /files implementált unit szelet – 2026-10-27

A fenti galéria-terv lista részét a `backend/test/file-list.spec.ts` fedi: query/limit/cursor invalid és 512-es mérethatár, UTF-8/base64url/verzió/scope/dátum/UUID, owner+ACTIVE+allowlist+MIME-mezőegyezés, hétmezős select/projekció és BigInt határ, 105 képes statikus minta 1/20/100 oldalmérettel/azonos időbélyegekkel, lookahead/utolsó visszaadott cursor, törölt horgony, idegen user cursorja, üres oldal és DB-hiba. A limiter 60-as user-ablaka, Retry-After, 4096-os tárolási korlátja, a controller guard/header és a nested error filter is izoláltan tesztelt.

Ezek mockolt unit ellenőrzések; az SQL-t nem futtatják és nem bizonyítanak valós HTTP/CORS/browser/MinIO együttműködést. Preview/frontend és a megfelelő kézi tesztek külön feladatok maradnak. Új integration/e2e suite nincs.

### Preview backend unit szelet – 2026-10-27

`backend/test/file-preview.spec.ts`: SessionGuard/route/module és no-store bekötés, UUID/query/body validáció, owner/ACTIVE egységes 404 storage előtt, négy tényleges képtípus és konfiguráció/mismatch/null ellenőrzés, bizonyított objektumhiány vs provider/bucket hiba, méret, inline presign, actual expiry/config/max300 és Date-mutáció, signing utáni owner/state/key/név/MIME/size változás, végső DB-olvasás alatti lejárat, biztonságos hiba-wrapper. Külön 120/perc user-limiter, Retry-After, 4096-os bound és listalimittől függetlenség. A storage-unit mockolt GetObjectCommandon ellenőrzi az inline/no-store/MIME/UTF-8 filename* paramétereket, nem tényleges HTTP-fejléceken.

A tesztek izolált doubles-t használnak, nem igazolnak valódi SQL/MinIO/browser viselkedést vagy azonnali read URL-visszavonást. A preview nem thumbnail, és nem processor-készültség vagy teljes képintegritás bizonyítéka. Új integration/e2e suite nincs.

### Metaadatgaléria frontend unit/template – 2026-10-28

`gallery-api.spec.ts`: exact request, credential/no-store/redirect/limit/cursor, három/hétmezős response, ACTIVE/ellenőrzött MIME/UUID/dátum/safe méret, privát mezők tiltása, kontrollált hibák, Retry-After/fallback, timeout a body végéig és abort. `gallery-state.spec.ts`: üres vs első loading, szerverrend és ID-dedupe, megtartott kártyák/azonos cursor page-retry, invalid/looping cursor, új lánc, felülírt kérés és dispose/session lejárat utáni késői válaszok, cooldown. `gallery-panel.spec.ts`: izolált Vue SSR kártyák/escaped név/méret/time, loading/empty/retry/reset/disabled állapot, kép/preview nélkül.

A template render nem browser/hydration vagy teljes auth/DB/storage bizonyíték. Nem vezet be integration/e2e keretrendszert; a védett account valódi megnyitását, kézi lapozását, 401 navigációját és az elérhetőségi/viewport próbát külön kell rögzíteni. A képes preview és az automatikus upload utáni refresh további implementált szeleteit a következő bekezdések írják le.

### Képes galéria unit/template – 2026-10-28

42 új izolált eset: preview-kliens pontos DTO/URL/deadline/hibák/cancel; max. négy fizikai kérés, demand/dedupe, cooldown, kézi retry, stale API-/img-verzió, account/dispose és listafrissítés-hibareset; SSR kép/loading/error/modal attribútumok, fake IntersectionObserver és native-dialog/fókusz helper. A fake dialog és SSR nem teszteli a böngésző tényleges fókuszcsapdáját vagy Escape-viselkedését. Kézi kapu: saját képek lazy betöltése; nagy nézet Enter/Space, Tab/Shift+Tab/Escape és visszatérő fókusz; MinIO CORS, offline kép és kézi retry, lapozás, logout/fiókváltás. Nincs új integration/e2e suite.

### Feltöltés utáni összevont listafrissítés – 2026-10-28

Upload-state unitok: több párhuzamos confirm egy hullámjelzés, részleges siker + hibás fájl külön retry-ja, PUT 100%/all-fail/ACTIVE-init-replay/dispose nem új jelzés. Gallery-state fake-timer unitok: 20 gyors jelzés egy read, aktív refresh/lapozás mögött egy trailing read, új cursorlánc/ID-dedupe, kézi refresh összevonás, hibánál timer törlése, 429 és session/dispose. Owner-jelzés külön izolált tesztje kizárja az előző usert. Nincs browser/DB/integration/e2e bizonyíték; a rövid kézi ellenőrzőlista a tesztriport új szakaszában nyitott.

## Első thumbnail-processor – tervezett ellenőrzések, 2026-10-29

**Nem lefutott tesztek.** Az [ADR-016](../02_architecture/adr/ADR-016-thumbnail-processing.md), [adatmodell](../03_design/data_model.md#első-thumbnail-processor--tervezett-szerződés-2026-10-29) és [API](../03_design/api.md#első-thumbnail-processor-api--implementált-2026-10-31) implementációs elfogadási kapui; nem új integration/e2e engedély.

| Csoport | Unit / izolált ellenőrzés később |
|---|---|
| Decoder/output | Szintetikus JPEG/PNG/WebP/GIF, animált GIF/WebP/APNG első frame, átlátszóság, EXIF forgatás+tükör, kis kép nem nagyítódik, portrait/landscape/extrém arány, WebP MIME/hash/méret, metadata/GPS/XMP/ICC hiánya |
| Limit/adatvédelem | Exact/plus-one32MiB,40Mpixel,20000dimenzió,4csatorna,512KiBoutput; warning/truncated/malformed header; támogatott magic alatt rossz decoder; SVG/HTML/TIFF/AVIF/PDF és URL/path kizárva; nem teljes animáció-validálás |
| Queue/identity | Confirm+job egy commit, confirm rollback és replay, unique job/result/owner FK, version/build/source-fingerprint és teljes source hash; nincs automatikus legacy backfill |
| Quota | PontosR reservation commit írás előtt, egyenlő limit megengedett, konkurens eredeti/derived foglalás, egyszeri R reserved→used, blokkolt kvóta mellett eredeti használható |
| Recovery/fencing | Két claim, heartbeat/lejárat/old worker, PUT előtt/után és DB-publication előtt/után crash-pontok; valid candidate adoption új fence alatt;9 generation/korlátozott recovery-probe, nincs számlálóreset restarttal |
| Cleanup-race | Cleanup irréverzibilis ORPHANED claimje előtt/után ütemezett adoption; PUBLISHED sosem törölhető attempt-cleanupból. Lease/HEAD404/DELETE200 nem proof; régi candidate R megmarad az új winner mellett |
| Lifecycle/API | Parent soft delete/restore és stale worker, purge részhiba/markerek; batch status ownership egész kérésre, old-state egységes404, thumbnail-url409/415/TTL/HEAD+finalrecheck; retryRevision CAS/replay/exhaustion; limiter/Origin/401 és safe error |
| Frontend későbbi szelet | Pending/failed/quota/cleanup figyelmeztetés, eredeti fallback, thumbnail kártya/original modal; batch polling 5 s/20 ID/egy aktív lekérés, hidden/unmount stop, signed URL csak memory és max4 párhuzamos kérés |

**Külön valódi környezeti kapuk, még nyitottak:** pontos Sharp/bináris telepítés root lockfile-lal WSL/Linux és a Debian-image-ben; codec-allowlist és fixture-eredmény; worker512MiB/1CPU/pids64 limit és child15s kill/OOM mérése (a mock timeout nem bizonyítja); tényleges DB/storage job/objektum/used/reserved darabszám ismételt delivery és restart előtt/után; parent lifecycle és másik user; ambiguous PUT és closure-proof/cleanup. A worker lefagyasztása, késői PUT és publication–cleanup verseny külön próbát igényel, nem elég egy normál restart. Az exact input/output és erőforráslimitek helyessége csak implementáció után válik futtatással igazolttá.

Minden későbbi riport: commit, dátum, OS/browser/worker-image, fixture formátum/méret/pixelszám és hash (nem személyes fájl), lépések, elvárt/tényleges állapot és DB/storage/kvótamérés, idő/peak memória, bizonyíték. Sérült fájl mellett a jó képek és az eredetik használhatóságát is ellenőrizni kell. Thumbnail-siker nem második metadata-processor-, resumable-import- vagy teljes SZD2 PASS.

### Processor-séma és migráció ellenőrzése – 2026-10-29

Opt-in helyi migráció-kísérlet: scripts/verify-processing-schema.mjs, backend/prisma/verification/processing-model.sql. Csak saját, véletlen nevű, ideiglenes PostgreSQL17 konténer, synthetic datasource és rollbackolt fixture-ek; nem érinti az alkalmazás DB-jét/volume-jait. A már létező image-et használja, nincs letöltés/új dependency, nincs CI-service vagy Jest-integration suite. A konkrét SQLSTATE-ek tesztelése a valódi adatbázis-korlátokra vonatkozik, nem SQL-szöveg regex-ellenőrzésére.

Upgrade: régi migrációk és ACTIVE/PENDING/File/UploadOperation/User/Share/Audit fixture-ek után az új migrate deploy; minden régi táblasnapshot és reserved/used változatlan. Friss DB-n a teljes lánc is deployolható. Migrációs history/status és migrate diff strukturális egyezés; a Prisma diff által nem reprezentált CHECK-eket külön75 SQL-eset vizsgálja. Duplicate logical job/result, új processorverzió, cross-owner/file/job/attempt/key FK, hash/MIME/méret/geometria, teljes és hiányos lease, counters, proof nélküli release/NULL/finite dátumok, RESTRICT és a régi kvóta-check a fókusz. Az egész generált kliens-sémát normál Prisma-create/default timestamp próbával is ellenőrizzük, rollbackkel. A pozitív row/FK-fixture nem teljes publikálási use case.

A cross-row jobSUCCEEDED/result, aktuális fence/state history és User-counter összegek könyvelését későbbi service-tesztek igazolják; a séma nem ennek implementációja. A frontend/backend meglévő unitok, typecheck és build kompatibilitási regressziót jelezhetnek, új képfeldolgozási működést nem bizonyítanak.

### Thumbnail storage I/O unitok – 2026-10-29

Az új storage-transfers.spec.ts mockolt SDK mellett vizsgálja a teljes conditional32MiB-limitű readet és512KiB write-ot. Pontos/plus-one/config cap, ETag/206/ContentRange/ContentLength, short/long/nonbinary/stalled/late stream, caller abort/preabort és teljes deadline; write snapshot/ChecksumSHA256/IfNoneMatch/maxAttempts1,400/409/412/503 és hibás successmeta; canonical original/derived key és végső sortörések; külön source-allowlist/derived-WebP, SDK-close egyszeriség. A régi storage tesztek regressziós kapuk. Ez nem valódi provider-kérés vagy új integration/e2e suite, nem képdekódolás/ownership/fence/quota-teszt. A fizikai DELETE után unproven marad a closure; derived recovery full-read és providerproof későbbi külön ellenőrzés.


### Implementált thumbnail unitok – 2026-10-29

Három Jest suite,107 eset:42 tényleges decoder-child/Sharp szintetikus kép,17 kontrollált process/IPC/deadline/abort,48 független WebP-header validálás. A fixture-ek futáskor kis szintetikus inputból keletkeznek; output újra Sharp-dekódolással formátum/méret/alpha/orientáció/pixel/metadata szerint ellenőrzött. Túlméretes pixelheaderhez nincs óriási raster allokálva. GIF/WebP/APNG frame0 és külön posteres APNG elutasítása külön eset. A fake child hibái nem natív OOM/time bizonyítékok. Worker/cgroup, DB/storage orchestration/recovery, Debian runtime, browser/UAT változatlanul nyitott; nem indult új integration/e2e suite.


### Explicit processing-state és publication unitstratégia – 2026-10-30

A Prisma-port tranzakcióit mutexes, rollbacket modellező izolált fixture ellenőrzi; a locksorrend és DB-clock lekérdezése megfigyelhető. Konkurens claim/reserve/finalize, külön jobok közös userkvótája, azonos végrehajtás replay-je, minden véglegesítési lépés DB-hibája, commit utáni elveszett válasz, lease/source/build eltérés és retry-keretek kapnak regressziót. A publisher külön mockolt storage receipt/HEAD és DB-service határon ellenőriz commit-before-PUT-ot, inputsnapshotot, egyszeri írási jogot, storage/DB részhibát és tiltott DELETE/release-t. A published winner védett, régi bizonytalan R megmarad.

Ez nem valódi PostgreSQL-lock/transaction-izoláció vagy MinIO conditional-write/recovery bizonyíték. Worker/full-read adoption/provider-closure és végpont/browser elfogadás továbbra külön kapu; a schema korábbi SQL-verifier eredménye nem bizonyítja ezt a service-szeletet.


### Tartós confirm-hook unitok – 2026-10-31

A valódi UploadConfirmService és ProcessingStateService közös mockolt Prisma transaction porton fut. Mutex + file/receipt/counter/job/audit rollback és lost-commit-response fixture ellenőrzi a közös commitot; nincs második enqueue-tranzakció. Párhuzamos/replay confirm, FAILED job, legacy ACTIVE job nélkül, kizárt állapot/MIME/storage verification, mindegyik DB-írási hiba és deadline-rollback kap ellenőrzést. A provider factory ugyanazt a build descriptort adja, process-hívás nem történik. Ezek nem valódi PostgreSQL-lock vagy processzkilövéses recovery bizonyítékok; a tényleges DB/MinIO/restart kapu külön marad.


### Worker/recovery izolált unitok – 2026-10-31

A valódi worker/state/publication service-ek közös mutexes/rollbackes DB-double és storage-port mellett teszteltek, a processor maga mockolt (a meglévő külön processor-suite valódi szintetikus képeket dekódol). Promise-gate és fake timer idézi elő a fizikai slot/heartbeat/abort/drain/late-result versenyeket; a DB-clock külön vezérelt. Recovery-fence, full-read evidence, writepending/stored crashpontok, read-only probe-budget, generation-budget végén adoption, rollback/lostack, candidate-hash/header/source hiba, source delete/restore, claim-gap race és closure nélküli R-retention külön esetek. Derived adapter ugyanazon bounded full-read primitíven keresztül kap SDK/stream unitokat.

Ezek nem tényleges PostgreSQL lockok, container OOM vagy processzkilövéses recovery. A tesztriport manuális listája NYITOTT mindaddig, amíg azonosított verzióval, kontrollált szintetikus inputtal, tényleges DB+object-count+kvóta ellenőrzéssel végre nem hajtják. A Compose config validálása nem indítási/erőforrás-limit bizonyíték.


### Processing API unitok – 2026-10-31

Strict DTO/UUID/body/query, session/Origin route-wiring, külön bounded per-user rate budget, egész batch ownership, ACTIVE/allowlist/verzió/build/forrás, explicit safe projekció és csak READY+SUCCEEDED eredmény. Thumbnail HEAD/size/MIME, fixed inline név, TTL-minimum, lejárt/hibás aláírás és signing utáni metaadatváltozás; retry valódi state-service CAS-szal párhuzamos és lost-response replay, SUCCEEDED no-op, jövőbeli revision, végleges hibák és keret. Storage/DB belső hibák nem szivároghatnak. Ezek izolált unitok, nem futó HTTP/valódi PostgreSQL/MinIO elfogadás. A fájllista/original-preview regresszióit a meglévő teljes unitkör fedi.


### Thumbnail galéria unit/template – 2026-10-31

Strict processing kliens (batch/order/version/public fields, safe error/timeout/abort/Retry-After), fake-clock láthatósági scheduler (20 ID, legalább 5 másodperc két kérés indítása között, egy in-flight, fairness, terminal stop, hiba utáni kézi retry), régi/fiókváltás utáni válasz eldobása és revision-megtartó manuális processor-retry. Közös thumbnail/original URL-sor4 fizikai slot, abort mellett is; külön image-error/no-loop memóriaállapot. SSR-kártya/modal template és page-visibility adapter lifecycle-unit ellenőrzi az eltérő URL-forrást, állapotokat/gombokat, visibilitychange/unmount abortot és listener cleanupot. Ez nem valódi DOM/böngészős vagy DB/MinIO elfogadás; az ellenőrzőlista a meglévő tesztriportban marad nyitott.


### Thumbnail watcher-regresszió – 2026-10-31

Az SSR template nem futtatja az onMounted/láthatóság/watch ütemezést, ezért önmagában nem védi a thumbnail betöltését. A már telepített Vue compiler/TypeScript és Vue host renderer a tényleges kliens SFC-kódot fordítja/futtatja izolált unitban, új framework nélkül. Külön eset a visibility és SUCCEEDED ugyanabban a batchben: az invalidálásnak meg kell előznie az új URL-kérést; a cache READY marad, image-error után csak kézi retry, új result-azonosság egyszer invalidál. A komponens és a teljes parent lifecycle is fut; a tényleges Chrome/DB/MinIO bizonyíték külön a tesztriportban szerepel.

### Multipart integráció – tervezett ellenőrzések, 2026-11-01

Ez a dokumentáció nem hoz létre új tesztet/frameworköt és nem jelöl implementációt vagy próbát PASS-nak. A tényleges PoC eredménye a tesztriportban marad; az [API](../03_design/api.md#multipart-képimport--tervezett-szerződés-2026-11-01) / [modell](../03_design/data_model.md#multipart-import-és-transfer--tervezett-2026-11-01) elfogadási feladatai:

- Unit: owner/Origin/404 és hibás mező/hash/cursor/részszám; import/file dedupe-kulcsok és normalizált payload, ugyanazon clientFileId új kulccsal;50/5-ös cap; méret- és kvótahatár, párhuzamos init, részleges kötegsiker és elveszett commit-response.
- Adapter: pontos részméret/aláírt Content-Length, grantlejárat/maxExpiresAt kiadás előtt, lapozott teljes ListParts és ListMultipartUploads, complete rögzített rendezett manifestből, create-only feltétel, HTTP200-ba ágyazott hiba, timeout/NoSuchUpload, create nem-idempotens retry kizárása. A mock nem bizonyít MinIO-kompatibilitást.
- Service: commit előtti/utáni create crash, CREATE_UNKNOWN egyeztetés; SEALING/sign verseny, part-csere a listázás után; complete timeout+object már létezik; confirm hash/signature/immutable read és egyszeri reserved→used+audit+thumbnail-job; késői régi fence nem publikálhat.
- Lifecycle: complete/confirm és cancel/expiry kétféle sorrendje, régi part-PUT/complete abort utáni befejezése, üres ListParts/HEAD404/Abort204 önmagában nem release, unknown I/O/CLEANUP_BLOCKED megtartott foglalás, pozitív bizonyíték utáni egyszeri release. Legacy pending cleanup nem kezel multipartot; régi counters/adatok migráción át megmaradnak.
- Valódi MinIO/böngésző: Uppy támogatott backend-complete illesztés cookie-auth mellett; megszakadt rész és kész rész, oldalfrissítés+újraválasztott fájl méret/hash, új login/lejárt URL, backend/MinIO restart; DB/storage/kvóta és másik owner kizárása. Két aktív fájl/egy rész és bounded polling tényleges megfigyelése.
- Mérési kapu: kontrollált10/50 képes baseline/multipart összevetés; kész fájlok és részek újraküldésének hiánya, fölös payload, idő, hash és feldolgozóeredmények. Az5MiB alatti kép teljes retry-ja nyílt korlát; nem számítható teljes resumable elfogadásnak. Külső UAT továbbra külön feladat.

### Multipart-séma és legacy izoláció – implementált ellenőrzések, 2026-11-01

Az opt-in `scripts/verify-processing-schema.mjs --multipart` a meglévő eszközt bővíti, új framework nélkül. Külön PostgreSQL-konténerben a korábbi migrációk után pending reservation, ACTIVE/SOFT_DELETED file és job/attempt/derived eredmény fixture kerül be; az új migráció után minden korábbi mező snapshotja és User counters változatlan kell maradjon, SINGLE_PUT backfill mellett. A multipart SQL-fixture pozitív gráfot, dedupét, owner/transport FK-t, geometriát, nullable/finite alakot, lease/intent/release/proof és immutable/retention/manifest triggerhatárokat vizsgál; minden eset rollbackel. Ezt valódi generált ORM-client és friss teljes migrációs lánc/diff, majd a régi processing SQL-esetek követik. Ez nem storage- vagy worker-recovery bizonyíték.

Az új/érintett Jest-esetek a legacy init/confirm/cleanup multipartot kizáró őrfeltételeit, ACTIVE no-opját és új enumok fail-closed mappingjét vizsgálják. A SQL-case count és tényleges futtatási eredmény a tesztriportban szerepel; egy Prisma migrate diff nem helyettesíti az SQL-trigger/CHECK próbákat.

### Multipart storage adapter unitok – 2026-11-02

A `storage-multipart.spec.ts` a meglévő Jest eszközzel vizsgálja az öt belső műveletet: key/UUID/uploadId, képtípus és méret/geometria; pontos Content-Length, rövid/lejárt URL és a valódi lokális SDK-presigner aláírt headerei; teljes/hiányos/rendezett/duplikált/paginált részlista, hibás marker és identity, közös deadline. Complete-nál teljes másolt manifest és create-only feltétel, nem hashként kezelt ETag, SDK200-body-fault és rossz válasz, ismételt complete/abort és nem-idempotens explicit create. Pre-abort, dispatch utáni abort, nem kooperatív transport timeout és késői siker eldobása; nincs hidden mutation retry vagy pozitív write-closure. A mock és a lokális signature nem valódi MinIO/DB/browser/CORS bizonyíték; külön provider-ellenőrzés marad szükséges.


### Multipart service és HTTP unitok – 2026-11-02

A meglévő Jest keretben három suite vizsgálja az init/clientFileId dedupét, ownershipöt minden műveletnél, cap/kvótát, tranzakciós részhibákat, elveszett commit-választ, lease/fence versenyeket, grantkiadási sorrendet, backend manifest/complete-ot, bounded retry/recoveryt, teljes hash/signature validálást és egyszeri job/accountingot. A service-fixture soros lockkal/rollbackkel modellezi a tranzakciót, nem SQL-proof. A HTTP tesztek guard/decorator/controller/pipe unitok, nem socketes Nest-próbák. Az adapter-tesztek mockolt SDK-n vizsgálják a discovery paginationt és feltételes stream méret/hash/timeout határait.

A meglévő eldobható sémaellenőrző `--multipart-service` kapcsolója külön tényleges PostgreSQL-en a buildelt service-eket és valódi ProcessingStateService-t is meghívja szintetikus storage-porttal. Ezzel külön ellenőrizhető a Prisma/SQL graph/manifest trigger-együttműködés, a párhuzamos init/complete/confirm, egyetlen counters/audit/job, a cancel HELD és az unknown complete új service-példány általi adoptálása. Sem ez, sem az új unitok nem jelentik a tényleges MinIO/HTTP/böngésző/restart/cleanup/UAT kapu lezárását.


### Uppy6 szerver-/panelillesztés – 2026-11-03

A bridge Jest suite a session/same-origin/Origin guardokat, foreign owner elrejtését, virtuális handle-egyezést, pontos MIME/query/body alakot, friss parts/ETag-listát, szerver által választott sign URL-t és a hamis complete-manifest eldobását vizsgálja a tényleges multipart service unit-fixture-ével. A detach pause/destroy ág nem változtathat transferállapotot, kvótát vagy provider I/O-t. A no-credentials library számára same-origin PUT URL tilos, mert XHR azonos originre cookie-t küldhetne.

A frontend meglévő Vitest keretben az **actual installed Uppy6.3.0** kóddal és szintetikus fetch/XHR porttal vizsgálja: kész első5MiB megtartása, csak17B hiányzó utolsó rész; kis egy-részes feltöltés; XHR abort-hívás a szintetikus transporton és konzervatív detach; pre-abort és tiltott tartós böngészőtároló. A state suite két globális worker plafonját, ACTIVE-only összevonást/részleges sikert, init-identitást, backend-paginált restore-t, reselect/hash/size hibát, kész eredeti/részek kihagyását, pending confirmot, auth/429/dispose határokat vizsgálja. A Vue template suite a progress/pause/resume/reselection/error/login/restore és a filename escaping elemeit ellenőrzi. Nem új integration/e2e keret, nem tényleges hálózati vagy MinIO-bizonyíték.

Külön nyitott kézi kapu: Compose/Vite same-origin cookie/proxy és GET signing fetch-metadata; valós MinIO CORS/ETag-exposure, hosszú kép megszakítása/reselection és restart utáni kész részek/hash/DB/quota/job összevetés; külön kétfiókos/browser401 és unknown-complete próba. Csak végrehajtott próbák kapnak PASS-t. Az5MiB alatti kép továbbra egy részként indul újra, a hiányzó acceptance-részt nem zárjuk le.
