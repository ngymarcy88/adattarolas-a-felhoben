# Test report

## A húszfájlos köteg automatikus folytatása – 2026-12-17

**PASS.** A `0a3fcde` forrásból épített elkülönített Compose-környezetben, Chrome 159.0.8154.59 böngészővel, PostgreSQL-lel és MinIO-val megismételtük az alábbi kontrollt. Új szintetikus fiókban egyetlen kötegként indítottunk húsz különböző, egyenként 14 bájtos szövegfájlt. Az Uppy véglegesítési útvonala két HTTP 429 választ adott, 20 és 18 másodperces Retry-After értékkel. A közvetlen véglegesítési API további két 429 választ adott, 17 és 15 másodperces várakozással. A köteg ezután gombnyomás nélkül befejeződött. A felület 20 sikeres fájlt mutatott. A PostgreSQL-ben 20 különböző nevű aktív fájl, 280 B használt és 0 B foglalt tárhely szerepelt. A szerveroldali limitek változatlanok.

A kiegészítő Vitest-próbák a Retry-After kivárását, a módosulatlan idempotenciakulcsot, az öt automatikus kísérlet felső határát, a szüneteltetést és az oldal elhagyása utáni leállást ellenőrzik. Külön próba igazolja, hogy az Uppy által elfedett 429 után a kész rész adatküldés nélkül véglegesíthető. A böngészős kontroll az S3 multipart útvonalat használta. A tus throttlingot szimulált API-válaszokkal ellenőriztük.

## A feltöltés és a vendégoldal újratesztelése – 2026-12-17

**Vizsgált forrás:** [1fd936f](https://github.com/ngymarcy88/adattarolas-a-felhoben/tree/1fd936fcc6ad4f76cfec5a82cc1b1b3cec6d348c), a [#86](https://github.com/ngymarcy88/adattarolas-a-felhoben/pull/86) és [#87](https://github.com/ngymarcy88/adattarolas-a-felhoben/pull/87) beolvasztása után. A [main ellenőrzései](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/50004539584) és a [függőségi audit](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/50004539351) sikeresek. Az alábbi böngészős próbák a CI-n kívül futottak.

**Előzmény.** A december 16-án átadott három szimulált jegyzőkönyv a `850f3aa` verzió macOS/Colima futtatását írja le (4 virtuális CPU, 8 GiB, Compose és tus). A Claude ágens mindkét szerepet és a megfigyelést is végezte. A vendégfül közös sütiket használt, a külön letöltési ellenőrzés süti nélküli curl-kéréssel történt. A böngésző tiltotta a vágólapírást, így kézi másolásra volt szükség. A három körből nem számítható három ember teljesítési aránya.

**Új futás.** Windows, Docker Desktop Linux-konténerekkel, Docker Compose 2.27.0, külön projekt, saját helyi portok, friss konfiguráció és üres kötetek. A [Quickstart](../../README.md#közös-indítás) tus változatát a vizsgált forrásból építettük fel. A migráció és a bucket inicializálása 0 kóddal zárult. A szerver, a frontendet kiszolgáló Nginx, a PostgreSQL, a MinIO, a tusd és a worker működött. A helyi Playwright-futtató Chrome 159.0.8154.59 böngészőt vezérelt. A regisztráció és a belépés a felületen történt, üres szintetikus fiókkal. A vendég külön, üres sütitárral indult.

| Próba és elvárás | Megfigyelés |
|---|---|
| T1. Két PNG feltöltése, szüneteltetés, lapfrissítés, azonos import folytatása. | **PASS.** A böngésző feltöltési korlátja 96 KiB/s volt. Szünetben 3 968 190 B foglalás maradt. Fájl nélkül útmutatás, más méretnél pontos hiba jelent meg. A megfelelő fájllal a HEAD és a következő PATCH pozíciója egyaránt 409 600 B. A becsült küldést a szerverre várás, a véglegesítés és a siker követte. A két kép egyszer szerepelt. |
| T2. Üres PNG, csonka PNG és ép JPEG. Az elutasított elem lezárása ne indítsa a többit. | **PASS.** Az üres fájl sorában csak a lezárás volt elérhető. Mindkét másik sor várakozott. Normál indítás után két sikeres és egy lezárt elem szerepelt. A 48 B és 2,46 KiB méret megegyezett a galériában látható értékekkel. [Köztes feldolgozási állapot](../assets/screenshots/mixed-retest-2026-12-17.png). A csonka képnél a PostgreSQL végül mindkét feladatra FAILED állapotot mutatott. |
| T3. A feltöltési idő, a képadatok és a videó ellenőrzése. | **PASS.** A kártyán „Feltöltve” látszott. A JPEG kisképe és képadat-feldolgozása elkészült. Az előnézetben 720 × 480 px és 2024-02-29 12:30:45, a PNG-nél 640 × 400 px és „Nincs megadva” jelent meg. A VP8/WebM lejátszás túljutott az első másodpercen. |
| T4. Kétórás link készítése. A következő vezérlő legyen látható és kapjon fókuszt. | **PASS.** A megosztás megnyitásakor az időtartam, létrehozás után a másolás gomb volt fókuszban és a párbeszédablak látható részén. A futtató a linkmezőből adta át a címet. Külön Chrome-próbában szimulált vágólaptiltás után a kézi másolási útmutató jelent meg. Engedélyezett próbavágólappal az újabb másolás a megfelelő címet adta át, a hibajelzés eltűnt. Az operációs rendszer vágólapját nem használtuk. |
| V1. A vendég ellenőrizhesse a fájlt letöltés előtt. | **PASS.** A [vendégoldal](../assets/screenshots/guest-2026-12-17.png) adatkérése süti és hivatkozó oldal nélkül ment ki. A válasz kizárólag a nevet, a méretet (2515 B) és a kétórás lejáratot tartalmazta, no-store és no-referrer fejlécekkel. A böngésző jelezte a letöltés indítását, a letöltött JPEG bájtra egyezett az eredetivel. |
| T5, V2. Kuka, visszaállítás, régi vendéghivatkozás. | **PASS.** A [Kuka](../assets/screenshots/trash-2026-12-17.png) egy tételt mutatott, visszaállítás után nullát. A használt tárhely végig 4 169 992 B, a foglalt 0 B maradt. A helyreállított kép megnyílt a tulajdonosnak. A régi link adatlekérése és letöltése mindkét állapotban 404-et adott. A nyitott vendégoldalon az új letöltési kísérlet után eltűntek az adatok. [Visszaállítás utáni oldal](../assets/screenshots/revoked-2026-12-17.png). |
| Lejárat nyitott vendégoldalon. | **PASS.** A tesztadatbázisba külön, két órával korábbi kezdettel és hat másodperc hátralévő érvényességgel felvett megosztás adatai és gombja a lejáratkor eltűntek. Ezután mindkét publikus végpont 404-et adott. A felületen létrehozott kétórás link teljes élettartamát nem vártuk meg. |
| A Kuka lapozásakor az első oldal ne tűnjön teljes darabszámnak. | **PASS.** Külön tesztfiókban 6, 6, 6 és 3 szövegfájlt töltöttünk fel a felületen, a kötegek között 61 másodperc szünettel. A 21 fájl API-s Kukába helyezése és oldalfrissítés után a címsor 20+ értéket jelzett. A következő oldal betöltésével 21 sor és 21-es darabszám jelent meg. A kvóta 189 B használt, 0 B foglalt maradt. |

**Korlát a nagyobb kötegnél.** Az első előkészítésben 20 kis szövegfájl nem készült el önállóan 125 másodpercen belül. Az új fiókos kontrollfutásban négy HTTP 429 választ mértünk, 20, 18, 10 és 8 másodperces Retry-After értékkel. A várakozás után a futtató négyszer aktiválta a felület kézi folytatását. Végül mind a húsz fájl aktív lett, a kvóta 280 B használt és 0 B foglalt volt. A kézi helyreállítás sikerült, a felügyelet nélküli teljesítés ezen a bemeneten nyitott. A limiteket nem módosítottuk.

**Értelmezés.** Az első megszakítási futás a tesztprogram karakterkódolása miatt a folytatás után leállt. A táblázat a javított futtatóval, új fiókkal végzett teljes ismétlést rögzíti. A próbák a módosított folyamatokra vonatkoznak. A korábbi benchmarkokat nem ismételtük meg. A 3–5 fős független emberi próba továbbra is hiányzik.

## A kiadásjelölt 30 tesztesetének összesítése – 2026-12-08

**Alkalmazásverzió:** `aa064a9`. Az ismétlés a WSL alatt futó Node 22.23.2/npm 10.9.8 környezetben, valamint elkülönített helyi Docker Compose-projektben, PostgreSQL, MinIO, tusd, worker és Chrome 158.0.8127.108 mellett történt. [Futtatási leírás](test_strategy.md#a-kiadásjelölt-eseteinek-ismétlése)

| Kategória | Igazolt esetek | Az ismétlés bizonyítéka |
|---|---:|---|
| Unit | **18/18** | Az U01–U18 része az azonos alkalmazáscommit sikeres main CI-futásának és a helyi `npm test` ismétlésnek. A helyi csomag 1 289 backend-, 484 frontend- és 3 futtatósegéd-tesztje sikeres. [CI-futás](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/48110098877) |
| Integráció | **6/6** | I01–I06 valós komponensekkel. Nyolc migráció adatvesztés nélkül, a megismételt MinIO-írás 412, párhuzamos confirm után egy audit és egyszeri kvótaátvezetés. A két megszakított átvitel egyenként 98 304 bájtot őrzött meg, újraküldés nélkül. A worker leállása 137-es kódú, a megszakított képadat-feladat második kísérletre egyszer publikált. Törlés és visszaállítás után a régi megosztás 404-et adott. [Esetenkénti riport](#hat-integrációs-eset-visszaellenőrzése--2026-12-08) |
| E2E/UI | **6/6** | E01–E06 valós Chrome-ban. A folytatás HEAD és PATCH értéke 327 680 bájt. A csonka kép hibái elkülönültek, a két videó letöltött hash-e egyezett, a Kuka megőrizte a kvótát, és 3 968 190 bájt került át a foglalt szakaszból a használtba. [Esetenkénti riport](#hat-böngészős-eset-visszaellenőrzése--2026-12-08) |

A friss kimenetek a helyi `szakdoga-data/integration-aa064a9` mappában `closure-*` néven találhatók. A kvótasáv első próbálkozásánál a szintetikus fiókok gyors egymásutánja 429-es belépési választ okozott. Kivárás után az E06 a saját fiókjával végigfutott. A 30 esetből a 18 unit, továbbá az I02, I04 és I05 a repó meglévő parancsaival ismételhető. Az I01, I03, I06 és az E01–E06 fejlesztői automatizált ismétlése helyi futtatókkal történt, a repóban a dokumentált lépések érhetők el. A független felhasználói próba eredménye és a v1.2 darabszámainak SZD II-es alkalmazása továbbra is nyitott. [Követelményforrások](../../SKILL.md)

## Feltöltési visszajelzések böngészős újrapróbája – 2026-12-09

**Környezet.** A `d5ce3f0` frontend-image az `e6157f8` backenddel futott a meglévő elkülönített Compose-projektben PostgreSQL, MinIO, tusd és a worker mellett. A fejlesztői technikai újrapróba Playwrightból vezérelt Chrome 158.0.8127.108 alatt, új szintetikus fiókokkal történt. A kiinduló, külön chatben futtatott AI-próba a felületből nem tudta igazolni a buildazonosítót.

| Eset | Bemenet és elvárt eredmény | Tényleges eredmény |
|---|---|---|
| 1. Folytatás oldalfrissítés után | `resume.png` és `no-capture-date.png`. A nagy fájl szüneteltetése, újratöltés és állapotellenőrzés fájl nélkül. A felület kérje az eredeti fájlt. Újraválasztás után folytatódjon az átvitel. | **PASS.** A sor a fájl nélküli kattintásra megjelenítette a „Válaszd ki újra az eredeti helyi fájlt a folytatáshoz.” üzenetet. Ekkor nem indult PATCH. Újraválasztás után a tus HEAD és PATCH értéke egyaránt 327 680 bájt volt. Mindkét kép egyszer szerepelt a galériában. |
| 2. Vegyes köteg és feldolgozási állapot | Ép `with-capture-date.jpg`, csonka `truncated.png` és 0 bájtos `empty.png`. Az első kettő tárolható. A képfeldolgozás eredménye közvetlenül elérhető a sorból, az üres fájl elutasítandó. | **PASS.** A panel két sikeres feltöltést és egy hibát jelzett. A csonka kép sorában a kiskép sérülése és a képadatok hibája is látszott. Az ép JPEG mindkét feldolgozója elkészült, a letöltött eredeti SHA-256 összege egyezett. Az üres fájl már kiválasztáskor hibajelzést kapott, nem indult hozzá felvételi kérés és nem jelent meg a galériában. |

Az első vegyes böngészős futtató a frissítőgomb feliratát még a hálózati válasz előtt olvasta. A pontosított várakozással a második futás igazolta mindkét feldolgozási állapotot. A helyi `szakdoga-data/external-uat-2026-11-29/retest-d5ce3f0` mappában megtalálható a két futási kimenet, a három sorra vágott képernyőkép és az öt fájlt tartalmazó új résztvevői ZIP. Ez fejlesztői újrapróba. A célcsoporthoz tartozó emberi résztvevő próbája továbbra is nyitott.

### Az elutasított fájlsor regressziós próbája

A `f7d77e7` frontend-image igazoltan futott az `e6157f8` backenddel, Chrome 158.0.8127.108 alatt. Új szintetikus fiókban együtt választottunk ki egy üres PNG-t és egy használható JPEG-et. A korábbi reprodukcióban a helyben elutasított sor Folytatás gombja a köteget is elindította.

- **PASS – helyi elutasítás.** Az üres fájlnál megmaradt az „Üres fájl nem tölthető fel.” jelzés. A sorban nem volt újraválasztó vagy Folytatás gomb. A Végleges megszakítás csak ezt a sort zárta le. A JPEG várakozó állapotban, 0%-on maradt, felvételi kérés nélkül.
- **PASS – normál indítás.** A Feltöltés indítása után egyetlen felvételi kérés indult a JPEG-hez, és a fájl megjelent a galériában. Az üres fájlhoz nem indult kérés.
- **PASS – érvényes, megszakított átvitel.** Új importban a nagy PNG-t szüneteltettük, majd az oldalt újratöltöttük. Az eredeti fájl kiválasztása után a tus HEAD és PATCH értéke egyaránt 327 680 bájt volt. Mindkét PNG egyszer szerepelt a galériában.

A két célzott frontend tesztfájl 34 tesztje sikeres. A fejlesztői böngészős próba futtatója, kimenete és három kivágott képernyőképe a `szakdoga-data/external-uat-2026-11-29/retest-f7d77e7` mappában van.

## Hat böngészős eset visszaellenőrzése – 2026-12-08

**Verzió és környezet.** Az `aa064a9` alkalmazáskódot az elkülönített `cloudvault-integration-aa064a9` Docker Compose-projektben, PostgreSQL, MinIO, tusd és a feldolgozó worker mellett ellenőriztük. A próbák Playwrightból vezérelt Google Chrome 158.0.8127.108 böngészővel, szintetikus fiókokkal és fájlokkal futottak.

| Eset | Bemenet és elvárt eredmény | Tényleges eredmény |
|---|---|---|
| E01 – Védett fiókoldal | Új fiók regisztrálása és belépés a felületen, majd kijelentkezés és a védett oldal ismételt megnyitása. | **PASS.** A regisztráció 201-et, a belépés 200-at adott. Kijelentkezés után a fiókoldal a `/login` útvonalra irányított. |
| E02 – Folytatás oldalfrissítés után | A 3 968 190 bájtos `resume.png` és a kisebb `no-capture-date.png` indítása egy importban, feltöltés lassítása 96 KiB/s-ra, szüneteltetés, oldalfrissítés, eredeti fájl kiválasztása és folytatás. A kisebb kép a szünet előtt jelenjen meg, a nagyobb a szerveren meglevő pozícióról folytatódjon. | **PASS.** A kisebb kép már a szüneteltetés előtt megjelent. A tus HEAD 327 680 bájtot igazolt, a folytató PATCH pontosan 327 680 bájtról indult. A galériában mindkét kép egyszer szerepelt. |
| E03 – Sérült kép elkülönítése | `truncated.png`, ép JPEG dátummal és ép PNG dátum nélkül egy kötegben. A két feldolgozási hiba a csonka fájlra korlátozódjon. | **PASS.** A csonka PNG kisképe és képadat-feldolgozása sikertelen volt. Mindkét ép fájlnál megnyílt a kiskép és az eredeti. A JPEG-nél a képadatok a várt rögzítési dátumot, a PNG-nél a dátum hiányát mutatták. |
| E04 – Videólejátszás és letöltés | Szintetikus H.264/MP4 (2 760 bájt) és VP8/WebM (2 138 bájt), két hibás videóbemenet, külön fiók és anonim kérés. A tulajdonos lejátszhassa és változatlanul letölthesse a támogatott mintákat. | **PASS.** Mindkét videó lejátszása megindult, a letöltések SHA-256 értéke egyezett az eredetiével. Az előnézeti jogosultság jelzett élettartama 300 s. Az idegen előnézeti és letöltési kérések 404-et, az anonim előnézet 401-et, a hibás feltöltések véglegesítése 422-t adott. |
| E05 – Kuka és visszaállítás | Feldolgozott `no-capture-date.png` Kukába helyezése és visszaállítása, kvóta leolvasása előtte, a Kukában és utána. | **PASS.** A galériakártya törléskor eltűnt, a Kuka sorából visszaállítható volt. A kiskép és a 640 × 400 px képadat visszatért. Ugyanabban a fiókban mindhárom mérés 4 078 231 használt, 0 foglalt és 1 073 741 824 teljes bájtot mutatott. |
| E06 – Grafikus kvótasáv | Új fiók, 3 968 190 bájtos PNG, 192 KiB/s feltöltési korlát. A foglalás a véglegesítéskor azonos méretű használt szakaszba kerüljön. | **PASS.** A feltöltés során 3 968 190 foglalt és 0 használt bájt látszott. Utána 0 foglalt és 3 968 190 használt bájt maradt. A sáv megfelelő szakasza mindkét állapotban 0,369566% szélességű volt, a felületi számlálók egyeztek az API-val. |

**Bizonyíték és korlátok.** A projekt melletti `szakdoga-data/integration-aa064a9` mappában a három helyi futtató az `e2e-account.cjs`, az `e2e-media.cjs` és az `e2e-quota.cjs`. A sikeres futások kimenete az `e2e-account-confirmed.log`, az `e2e-media.log` és az `e2e-quota.log`. A kvótasáv két állapota az `e2e-quota-during.png` és az `e2e-quota-after.png` kivágásokon látható. A technikai ellenőrzés erre a Chrome-verzióra és ezekre a mintákra terjedt ki. A videós előnézet tényleges lejáratát és a független felhasználói próbát ez a futás nem vizsgálta. [Megfeleltetési tábla](test_strategy.md#e2eui--6-igazolt-korábbi-eset)

## Hat integrációs eset visszaellenőrzése – 2026-12-08

**Verzió és környezet.** Az `aa064a9` alkalmazáskód helyi Docker Compose alatt futott. A `docs/test-mix` ág ehhez képest dokumentációt tartalmaz. A `cloudvault-integration-aa064a9` projekt külön loopback portokat és új köteteket használt PostgreSQL 17.9, MinIO és tusd mellett, Node 22.23.2 alatt. A migráció és bucketinicializálás sikeres volt. A próbák szintetikus fiókokkal, külön PostgreSQL-tesztadatbázissal és a korábbi szintetikus PNG-mintákkal futottak.

| Eset | Bemenet és elvárt eredmény | Tényleges eredmény és futtatás |
|---|---|---|
| I01 – Adatbázis-frissítés | A három multipart előtti migráció után betöltött nyolc táblányi szintetikus adat korábbi mezői maradjanak meg az öt további migráció után. | **PASS.** Az összes korábbi mezőérték egyezett, köztük a fájlok, a kvóta, a függő feltöltés és a feldolgozási rekordok. Nyolc migráció alkalmazva, a `migrate status` sikeres, a `migrate diff` az ORM-séma szerint eltérést nem jelzett. `integration-probe.mjs upgrade`. |
| I02 – MinIO create-only | Szintetikus PNG és azonos aláírt PUT ismétlése. A sikeres feltöltés után a második kérés ne írja felül az objektumot. | **PASS.** Az ismételt PUT 412-t adott. Az adapterparancs mind a 11 megnevezett ellenőrzése sikeres volt, az eredmény csak a lezárt próbafeltöltésekre vonatkozik. `npm run db:generate`, majd `npm run storage:verify`. |
| I03 – Párhuzamos véglegesítés | 4 807 bájtos PNG, tus és két párhuzamos confirm. Egyetlen eredeti elszámolása, audit és feldolgozó-pár várható. | **PASS.** A párhuzamos válaszok 200 és 202, az ismétlés után a fájl aktív. Az adatbázis egy confirm auditot, két feldolgozófeladatot, 5 177 használt bájtot (4 807 eredeti + 370 kiskép) és 0 foglalt bájtot mutatott. `integration-probe.mjs lifecycle <no-capture-date.png>`. |
| I04 – Megszakított tus import | Tíz fájl, az első két átvitel kontrollált megszakítása 98 304 bájtnál. A szerver által igazolt előtagtól folytatódjon. | **PASS.** Mindkét előtag megmaradt, az újraküldés 0 bájt. A tíz eredeti tartalma egyezett, kilenc kiskép és kilenc képadat készült, a csonka fájl hibája elkülönült. Teljes idő 23,722 s. `node scripts/benchmark-upload-ten.mjs tus interrupted <small-resume.png> <result.json> 10`. |
| I05 – Worker-helyreállítás | Tíz fájl importja közben, négy kész eredetinél a futó képadat-feladat alatt álljon le a worker. Az új worker fejezze be a munkát. | **PASS.** A leállás kódja 137. A képadat-feladat foglalási sorszáma és kísérletszáma 1-ről 2-re nőtt, egyszeri eredményaudittal. A kész kiskép az első kísérletnél maradt. Tíz helyes eredeti, kilenc kiskép, kilenc képadat és 0 foglalás. Teljes idő 107,187 s. `node scripts/benchmark-upload-ten.mjs tus worker-restart <small-resume.png> <result.json> 10`. |
| I06 – Megosztás visszavonása | Vendégletöltés, törlés, visszaállítás, régi és új megosztás feloldása. | **PASS.** Az első vendégletöltés és az új link letöltése 200-at adott, az eredetik SHA-256 értéke egyezett. A régi link törlés után és visszaállítás után is 404-et adott. `integration-probe.mjs lifecycle <no-capture-date.png>`. |

A régi `verify-processing-schema.mjs --multipart` és `--multipart-service` a név szerint rögzített korábbi utolsó migráció után bevezetett migrációknál leáll. A jelen kiadáson mindkettő 1-es kóddal, az erre vonatkozó ellenőrzésnél állt meg. Az I01 és I03 fenti eredménye ezért a jelenlegi sémával végzett külön próbához tartozik. Az I03 esetben valódi HTTP, PostgreSQL, tus és MinIO működött, az eredeti szintetikus storage-port helyett.

A helyi bizonyíték az `integration-aa064a9` mappában van a projekt melletti `szakdoga-data` alatt. A `tus-interrupted.json` és `tus-worker-restart.json` a repó mérőszkriptjének eredeti kimenete. A `storage.log`, `upgrade.log` és `lifecycle.log` tartalmazza a futás összefoglalóját. Az `integration-probe.mjs` a helyi I01, I03 és I06 futtatója. Ez az ellenőrzési kör egy elkülönített helyi példányra vonatkozik. [Megfeleltetési tábla](test_strategy.md#integráció--6-igazolt-korábbi-eset)


## Lint és formátum első felmérése – 2026-12-08

Az ESLint ajánlott TypeScript-szabályai, a Vue alapvető szabályai és a külön JavaScript-szabályok az ac59f94 alapverzió kódján kezdetben 68 találatot jeleztek 18 fájlban. Ebből 46 explicit any, 19 használatlan változó, paraméter vagy import, egy túl általános függvénytípus, egy önálló feltételes kifejezés és egy ismételt import volt. Az explicit any találatok mind a backendtesztekből származtak. Az első bevezetés a meglévő backendteszt-fixture-ek miatt ezen a tesztterületen engedi az any használatát. Az aláhúzással megjelölt szándékosan kihagyott változókra és paraméterekre a tesztekben külön szabály vonatkozik. A többi találathoz célzott javítás készült.

A Prettier 187 meglévő fájlban jelzett eltérést. A célzott lintjavítások után a formázó 186 fájlt módosított egy külön commitban. A helyi és CI parancs ugyanaz. A generált Prisma-kód és a buildkimenet kívül esik az ellenőrzés hatókörén.

Az első CI-futás hat fájlhoz második Prettier-futtatást igényelt, továbbá négy sablonteszt elbukott a megengedett HTML-szóközök változása miatt. A formázás stabilizálása külön commitban szerepel. A sablontesztek továbbra is ellenőrzik a gombok feliratát és letiltott állapotát.

## API 5xx-hibaarány működő környezetben – 2026-12-08

**Verzió és környezet.** Az `aa064a9` main commitra épülő `feature/http-error-rate` implementáció Dockerben épített backendje futott a külön `cloudvault-http-error-rate-lab` Compose-projektben, szintetikus fiókkal, PostgreSQL 17.9 és MinIO mellett.

1. Regisztráció 201, belépés 200, anonim fióklekérés 401. Ezeknek bele kell számítaniuk a befejezett válaszok közé.
2. Csak a próba PostgreSQL-konténerét állítottuk le. Az addig bejelentkezett fiók lekérése 503-at adott. A PostgreSQL-t utána újraindítottuk.
3. A health válasz 200, a CORS preflight 204, az API-prefixen kívüli kérés 404 lett. Ezeket a mérésnek ki kell hagynia.

**Eredmény: PASS.** A rendes, 60 másodperces jelentésben négy befejezett válasz, egy 5xx és 0,25 (25%) hibaarány jelent meg:

```json
{"event":"http_request_error_rate","completedRequests":4,"serverErrors":1,"errorRate":0.25}
```

A metrikasor csak a négy fenti mezőt tartalmazta. Az újrafuttató `verify.ps1` és a redaktált `result.json` a projekt melletti `szakdoga-data/http-error-rate-aa064a9` mappában található. Az érték a mesterségesen előidézett helyi hibaforgalmat jellemzi. [Definíció és mérési határ](../05_security_ops/observability.md#mért-api-hibaarány)

## A fő API-műveletek p95 válaszideje – 2026-12-08

**Verzió és környezet.** A `32d83de` metrikakód helyi Docker Compose-ban, elkülönített backenddel, PostgreSQL 17.9-cel, MinIO-val és tusd-val futott. Négy szintetikus fiókban egy-egy 4 807 bájtos, véglegesített PNG volt. A futtató WSL Node 22.23.2 alól hívta a backendet loopback címen. A lista tartalmát, a kvóta csak olvasható válaszát és az előnézeti jogosultság kiadását ellenőrizte. Az előnézeti URL mögötti objektumot a mérés közben nem töltötte le.

Az első, kétfiókos mérésnél a fájllista és a tárhelyhasználat közös, fiókonkénti kéréskorlátjába ütközött. A rögzített futásban fiókonként és végpontonként 5 bemelegítő és 25 mért kérést indítottunk, a bemelegítést külön naplóablakban. A mérési ablak a 300 sikeres kérés mellett egy anonim listaolvasás 401-es válaszát is tartalmazta. Ez beleszámított a 301 befejezett válaszba, a latency mintaszámot viszont nem emelte.

| API-művelet | Sikeres minta | Backend p95 | 10 000 ms felett |
|---|---:|---:|---:|
| Fájllista | 100 | 9 ms | 0 |
| Tárhelyhasználat | 100 | 8 ms | 0 |
| Előnézeti jogosultság kiadása | 100 | 27 ms | 0 |

**Eredmény: PASS.** Mindhárom művelet a helyi M-13 célérték (1 000 ms) alatt maradt. A p95 értékek a backend `http_request_latency` eseményeiből származnak. A fájlonkénti azonosító helyett a fix útvonalsablon került a naplóba. A mérési eredmény a helyi, kis adatkészletű próbára érvényes. A futtató `verify.mjs` és a redaktált `result.json` a projekt melletti `szakdoga-data/http-p95-aa064a9` mappában található. [A p95 definíciója](../05_security_ops/observability.md#mért-api-válaszidő-p95)

## Sikeres feltöltés-véglegesítések számlálása – 2026-12-08

**Verzió és környezet.** Az `aa064a9` main alkalmazásra épülő `32d83de` backend-image futott az elkülönített `cloudvault-upload-confirmed-lab` Compose-projektben, PostgreSQL 17.9-cel, MinIO-val és tusd-val. A futtató WSL Node 22.23.2 alól olvasta ki a metrikát a repó új SQL-parancsával. Új szintetikus fiók, két külön feltöltésben egy-egy 4 807 bájtos PNG, valamint egy 40 bájtos hibás aláírású minta szerepelt.

| Lépés | Elvárt és tényleges számláló |
|---|---:|
| Friss adatbázis, majd single PUT a confirm előtt | 0, majd 0 |
| Single PUT véglegesítése, majd két ismételt confirm | 1, majd 1 |
| Hibás aláírású fájl confirmja 422-es válasszal | 1 |
| A tus staging lezárása a confirm előtt | 1 |
| Két párhuzamos tus confirm (200 és 202), majd ismétlés | 2 |
| A korábban elkészült single PUT fájl Kukába helyezése és visszaállítása | 2, majd 2 |
| PostgreSQL-újraindítás leállított API mellett | 2 |

**Eredmény: PASS.** Csak a két tényleges véglegesítés emelte a számlálót. Az újraindítás utáni lekérdezés ugyanazt az összesített értéket adta.

```json
{"event":"upload_confirmed_total","confirmedUploads":2}
```

A `verify.mjs` és a redaktált `result.json` a projekt melletti `szakdoga-data/upload-confirmed-aa064a9` mappában van. A mérés az auditban megőrzött történeti véglegesítéseket fedi le. Az eredmény két feltöltési útvonalat igazol, single PUT-ot és tus-t. [Futtatási parancs és definíció](../05_security_ops/observability.md#mért-sikeres-feltöltés-véglegesítések)

## Grafikus kvótasáv lassított feltöltés közben – 2026-12-08

**Környezet.** A `6ff6d2a` alapverzió a kvótasáv helyi módosításaival, újjáépített frontenddel, helyi Docker Compose alatt futott. A headless Chrome 158.0.8127.108 egy új szintetikus fiókból, a fiókoldalon töltötte fel a 3 968 190 bájtos `resume.png` mintafájlt. A Chrome feltöltési korlátja 196 608 bájt/s, a beállított késleltetés 30 ms volt. A próba összevetette a kvóta API válaszait, a panel számlálóit, valamint a sáv szakaszainak beállított és renderelt szélességét.

| Állapot | Használt (bájt) | Foglalt (bájt) | Teljes kvóta (bájt) | Böngészős eredmény |
|---|---:|---:|---:|---|
| Kezdés előtt | 0 | 0 | 1 073 741 824 | **PASS.** A teljes sáv szabad helyet jelzett. |
| Feltöltés közben | 0 | 3 968 190 | 1 073 741 824 | **PASS.** A sikerjelzés előtt megjelent a 0,369566%-os foglalt szakasz, 566 képpontos sávon ténylegesen 2,08 képpont szélességgel. |
| Sikeres véglegesítés után | 3 968 190 | 0 | 1 073 741 824 | **PASS.** A foglalt szakasz eltűnt, a használt szakasz ugyanekkora lett. Az elszámolt eredeti mérete egyezett a bemenettel. |

A böngésző egy sikeres tus `PATCH` választ (HTTP 204) rögzített. A véglegesítés utáni sor a kiskép külön tárhelyterhelése előtti API-választ mutatja. A frontend 484 tesztje, típusellenőrzése és produkciós buildje sikeres. Ez helyi technikai próba. A független felhasználói próba eredménye külön rögzítendő.

## MP4 és WebM eredeti előnézet – 2026-12-07

**Környezet.** A `feature/video-preview` ág, helyi Docker Compose, MinIO, PostgreSQL és headless Chrome. A böngésző 128 × 96 képpontos, szintetikus H.264/MP4 és VP8/WebM videókat generált, majd a fiókoldalon indította a feltöltést.

| Eset | Tényleges eredmény |
|---|---|
| Valós videó feltöltése és előnézete | **PASS.** A 2 679 bájtos MP4 és 2 108 bájtos WebM aktív lett saját igazolt MIME-típusával és nulla képfeldolgozási feladattal. Mindkét előnézetnél haladt a böngészős lejátszás, a GET-jog 300 másodpercre szólt. |
| Meghamisított videótípus | **PASS.** A videóként deklarált szintetikus szöveg a véglegesítés után sem lett aktív és nem jelent meg a galériában. |
| Munkamenet nélküli és idegen hozzáférés | **PASS.** Munkamenet nélkül mindkét videó előnézete 401-et adott. Másik bejelentkezett fiókból MP4-re 404-et kaptunk. A WebM külön idegen bejelentkezése kéréskorlátba ütközött. Az egységteszt az előnézeti végpont közös tulajdonosi ellenőrzését fedi. |

A lejátszási próba a két megadott kodekhez és a futtatott Chrome-hoz tartozik. Más kodek és böngésző külön ellenőrzendő. Az általános fájlként tárolt korábbi videók letöltési útvonala megmarad.

A típusellenőrzés, 1 289 backendteszt, 473 frontendteszt és 3 konténersegédteszt sikeres. A frontend első körében a kliensoldali tesztrenderelő a fájltípusmodul régi, részleges változatát adta át. A modul közvetlen használatával a teljes frontendcsomag sikeresen újrafutott.

### Videós és képes böngészős visszaellenőrzés (1.3)

**Környezet.** Az `e5a6f47` alkalmazásverziót 2026. december 7-én, helyi Docker Compose alatt, valódi PostgreSQL-lel, MinIO-val és tus szolgáltatással ellenőriztük. A böngészős próba headless Chrome 158.0.8127.108 alatt futott. A `video-acceptance-8d264ec2` szintetikus fiók a fiókoldalon egy kötegben töltötte fel a hét tesztfájlt. Az előnézeti és letöltési jogosultságot külön böngészőmunkamenetből is ellenőriztük.

| Eset | Bemenet és elvárt eredmény | Tényleges eredmény és bizonyíték |
|---|---|---|
| Videó feltöltése, lejátszása és letöltése | `acceptance.mp4` (H.264, 2 760 bájt) és `acceptance.webm` (VP8, 2 138 bájt), mindkettő 128 × 96 képpontos. A tulajdonos lejátszhatja és változatlanul letöltheti az eredetit. | **PASS.** Mindkettő aktív lett igazolt `video/mp4`, illetve `video/webm` típussal és képjob nélkül. A galériából nyitott lejátszó mindkettőnél 0,15 másodpercen túl haladt, az előnézeti hozzáférés 300 másodpercre szólt. A letöltési fájlnevek megmaradtak. A feltöltött és letöltött fájl SHA-256 értéke mindkét esetben egyezett a PostgreSQL-ben igazolt értékkel. |
| Hibás és eltérő videótípus | `not-a-video.mp4` (szöveg) és `wrong-container.webm` (MP4-tartalom). Mindkettő elutasítandó. | **PASS.** A véglegesítés mindkétszer HTTP 422 `UPLOAD_VALIDATION_FAILED` választ adott. A felület hibát jelzett, egyik fájl sem jelent meg a galériában. Mindkét átviteli rekord `REJECTED` állapotú lett. |
| Másik fiók és anonim hozzáférés | Mindkét videó előnézeti és letöltési URL-jének lekérése másik bejelentkezett fiókból, majd az előnézet lekérése munkamenet nélkül. | **PASS.** A másik fiók mind a négy kérésre 404-et kapott. Munkamenet nélkül a két előnézeti kérés 401-et adott. Az idegen fiók ugyanazt a munkamenetet használta mindkét formátumhoz, így a korábbi WebM-próbát is sikerült elvégezni. |
| Képfeltöltés, kiskép és képadatok | `with-capture-date.jpg` (720 × 480, EXIF-dátummal) és `no-capture-date.png` (640 × 400, időpont nélkül). Mindkét eredeti és kiskép megnyitható, a képadatok helyesek. | **PASS.** A képimport alatt három sikeres tus `PATCH` történt. A böngésző mindkét kisképet és eredetit dekódolta. A felület a helyes méreteket, a JPEG-nél a `2024-02-29 12:30:45` kép szerinti helyi időt, a PNG-nél a „Nincs megadva” értéket mutatta. A két feldolgozó mindkét fájlhoz `SUCCEEDED` állapotot rögzített. |
| Csonka kép hibájának elszigetelése | `truncated.png` (48 bájt, érvényes PNG-aláírással). Mindkét feldolgozó külön jelezze a hibát, a köteg ép fájljai maradjanak használhatók. | **PASS.** A csonka fájl aktív lett. A galéria a sérült kép állapotát, az előnézet a képadatok hibáját mutatta, a két feldolgozó állapota `FAILED` lett. Ugyanabban a kötegben az ép képek és videók megnyithatók maradtak. |

**Korlát.** Egy helyi, automatizált technikai futás készült a fenti böngészővel, kodekekkel és kis tesztfájlokkal. A többféle böngésző, a hosszabb videók és az előnézeti URL tényleges lejárata külön vizsgálatot igényel. A független felhasználói próba nyitott.

A vizsgált videótámogatás és a próba határai a szakdolgozatban, a feltöltés, lejátszás és letöltés lépései a használati útmutatóban szerepelnek. [Kézirat](../thesis_draft.md#54-videós-böngészős-próba) · [Használati útmutató](../../README.md#videó-feltöltése-lejátszása-és-letöltése)

## Folytatható import a kéziratban – 2026-12-04

A `595d79c` alkalmazáskód helyi Compose-környezetében Chromiumból újra rögzítettük a tus folytatás felületi állapotait. A 3 968 190 bájtos `resume.png` szüneteltetésekor a 4 807 bájtos `no-capture-date.png` már sikeresen feltöltődött. Oldalfrissítés, az import újranyitása és az eredeti helyi fájl kiválasztása után a tus HEAD 393 216 bájtot igazolt, és a folytató PATCH ugyanerről a pozícióról indult. Mindkét fájl sikeres állapotba került. A képek csak a feltöltési sorokat tartalmazzák, a hálózati megfigyelésből a két bájtpozíciót rögzítettük. [Szüneteltetett import](../assets/screenshots/import-paused-2026-12-04.png) · [Befejezett import](../assets/screenshots/import-resumed-2026-12-04.png)

## Compose-verzióvisszaváltás és mentésből helyreállítás – 2026-12-08

**Verzió és környezet.** Az előző main-állapot az `e0b6dd9`, a vizsgált kiadás az `aa064a9`. A két commit között a Prisma-séma, a migrációk és a Compose-fájlok egyeztek. A frontend és a backend mindkét verzióhoz helyben épült Docker Desktop Linux-konténerekhez. A két frontend-image azonos lett, a backend-image-ek eltértek. A futtató WSL, Node 22.23.2, PostgreSQL 17.9, a repó MinIO-image-e és a tus overlay volt. A forrás és a visszaállítás külön Compose-projektet és köteteket használt. A két próbakörnyezet egymás után futott a saját loopback portjain.

**Bemenet.** Egy szintetikus fiókban a `with-capture-date.jpg` aktív volt, elkészült a kiskép és a képadat. A `resume.png` feltöltése 98 304 visszaigazolt bájtnál állt, a teljes méret foglalásával. A mentést az előző verzió alatt, az összes forráskonténer leállítása után készítettük.

| Eset | Lépések és elvárt eredmény | Tényleges eredmény |
|---|---|---|
| Verzióváltás és visszaváltás | `e0b6dd9 → aa064a9 → e0b6dd9`, ugyanazokkal a kötetekkel. Az előző backend-image térjen vissza, a tárolt állapot maradjon meg. | **PASS.** A konténerek image-azonosítója igazolta a két váltást. Mindhárom állapotban 8 alkalmazott és 0 hibás vagy befejezetlen Prisma-migráció volt. Az eredeti és a kiskép letöltött SHA-256 értéke, a képadat, a kvóta és a tus pozíció egyaránt egyezett. |
| Mentésből visszaállítás | Leállított PostgreSQL-, MinIO- és tus-kötet mentése három tar-archívumba, ellenőrzés, majd kicsomagolás egy másik projekt üres köteteibe. Az előző verzió ugyanazt az állapotot adja. | **PASS.** Mindhárom archívum olvasható volt és egyezett az ellenőrzőösszeggel. A visszaállított projektben az eredeti 2 515 bájt és a kiskép 396 bájt, mindkét hash egyezett. A képadat 720 × 480 px és 2024-02-29 12:30:45 maradt. A kvóta 2 911 használt, 3 968 190 foglalt és 1 073 741 824 teljes bájtot mutatott. |
| Mentésben lévő feltöltés befejezése | A visszaállított projektben folytasd a félbehagyott PNG-t, ellenőrizd a letöltött fájlt és az elszámolást. | **PASS.** A HEAD 98 304 bájtot adott, innen folytatódott az átvitel. A 3 968 190 bájtos letöltött PNG hash-e egyezett a bemenettel, a képadat és a 104 864 bájtos új kiskép is elkészült. A végső számlálók 4 075 965 használt és 0 foglalt bájtot mutattak. |

**Bizonyíték és hatókör.** A projekt melletti `szakdoga-data/release-restore-aa064a9` mappában a `runtime.log` igazolja az image- és migrációállapotot. A `seed.log`, `updated.log`, `rolled-back.log`, `restored.log` és `resume.log` tartalmazza a futtató összefoglalóit, az `archive-sha256.txt` a mentések ellenőrzőösszegeit. A próba azonos sémájú alkalmazásverziókra és azonos infrastruktúra-image-ekre, leállított helyi kötetekre vonatkozott. Nem vizsgáltunk inkompatibilis migrációt, futás közbeni mentést vagy másik gépes telepítést. A független felhasználói teszt saját környezete futva maradt. [Helyreállítási eljárás](../06_release/README.md#helyi-compose-mentés-és-helyreállítás)

## Köteg közbeni worker-újraindítás a kiadásjelölten – 2026-12-04

**Kiadásjelölt és környezet.** A `595d79c` alkalmazáskód a #68-as PR rögzített commitja. A mérést Windows és WSL alatt, Node 22.23.2-vel, Docker Desktop Linux-konténerekben, PostgreSQL 17.9, MinIO és tusd mellett végeztük. A Quickstart szerinti környezet-inicializálás és Compose build új projektnévvel, külön loopback portokkal és üres PostgreSQL-, MinIO- és staging-kötetekkel futott. A `db-migrate` és a `minio-init` 0 kóddal zárult, a backend és a frontend egészséges lett. A tesztelt helyi alkalmazás a `16173` portról érhető el.

**Bemenet és időzítés.** A korábbi mérés `small-resume.png` forrásából ugyanaz a 10, illetve 50 fájlos manifest készült, a végén egy 48 bájtos, csonka PNG-vel. A két feltöltési hely azonos ütemezést használt. A mérés az import indításától a két feldolgozó terminális állapotáig tartott. Az eredetik véglegesítési idejét külön rögzítettük. A DB lekérdezési köz 1,5, illetve 3,5 másodperc volt. A MinIO visszaolvasás és hash-ellenőrzés a mérési ablak után futott.

**Hibapont.** A mérőszkript kivárta a futó képadat-dekódert, röviden felfüggesztette, és PostgreSQL-ből rögzítette a `RUNNING` állapotot. Ekkor a kötegnek még csak egy része volt végleges. A worker `SIGKILL` után 137-es kóddal állt le. Az újraindított worker ugyanazt a tartós sort dolgozta fel. A fájlátvitelt ebben a forgatókönyvben nem szakítottuk meg. A szkript az eredetik és kisképek teljes MinIO-visszaolvasását, az SHA-256 értékeket, az egyszeri auditot, a képadatot és a kvótát is ellenőrzi.

| Mód | Köteg | Kész eredeti a leállításkor | Eredetik ideje (s) | Teljes idő (s) | Újraküldött bájt | Ép kiskép és képadat feldolgozónként |
|---|---:|---:|---:|---:|---:|---:|
| Újrakezdő S3 | 10 | 4 | 6,747 | 95,521 | 0 | 9 |
| Bájtpontos tus | 10 | 4 | 7,001 | 95,755 | 0 | 9 |
| Újrakezdő S3 | 50 | 2 | 248,612 | 262,648 | 0 | 49 |
| Bájtpontos tus | 50 | 2 | 329,255 | 332,770 | 0 | 49 |

**Eredmény.** Mind a négy futásban az első kép képadat-feladata `RUNNING` állapotból sikeresen helyreállt. A `fence` 1-ről 2-re, a kísérletszám 1-ről 2-re nőtt, egyszeri siker-audittal. A kész kiskép az első kísérletnél maradt. Mind a 120 eredeti és a 116 kiskép visszaolvasott SHA-256 értéke egyezett. A csonka kép mindkét feldolgozója `PROCESSOR_INPUT_INVALID` hibával, külön zárult. A használt hely futásonként 12 483 435 vagy 67 965 195 bájt volt a kötegmérettől függően, 0 bájt foglalással. Az eredetik egyszeri megerősítését és a két sikeres feldolgozás auditjait a PostgreSQL ellenőrzése igazolta. [Manifest és futásonkénti bizonyíték](../assets/evidence/upload-benchmark-worker-restart-2026-12-04.json)

**Korlát.** Módonként és méretenként egy worker-újraindításos futás készült. Az 50-es tus-fiók létrehozásakor négy korábbi staging bejegyzés még foglalt helyet. A kliens 100,014 másodpercet várt staging miatt és 196,325 másodpercet a kéréskorlátnál, az 50-es S3-futásban a kéréskorlát 219,141 másodpercet tett ki. Ezek az idők átfedhetik a másik feltöltési hely munkáját. A minta a helyreállítást és az elszámolást igazolja a vizsgált helyi feltételek mellett.

**Tiszta telepítés és Chromium-próba.** A friss telepítés után új szintetikus fiókkal a regisztráció, bejelentkezés és a tárhelypanel működött. A `no-capture-date.png` képet feltöltöttük, a galériában betöltött a kiskép, a nagy előnézetben megjelent a 640 × 400 px felbontás és a hiányzó készítési idő. Az eredeti letölthető volt. A kijelentkezés után a védett fiókoldal ismét a belépésre irányított. A próba azonos fizikai gépen, elkülönített környezetben történt. A másik gépes ellenőrzés és a független felhasználói próba nyitott.

### Újrafuttatás

Az elkülönített Compose-projektet a [Quickstart](../../README.md#quickstart--teljes-alkalmazás-docker-compose-zal) szerint, a mérésben megadott projektnévvel és env fájllal indítsd. A szkript WSL Node-ot és a repó gyökerében telepített npm-függőségeket használja. Az env fájlban a DB, frontend és MinIO címei a vizsgált projektre mutassanak. Ha a szokásos portok foglaltak, használj külön portokat Compose override-dal. A worker tényleges leállítása miatt a kijelölt projektben csak a mérés fusson. A Windows Docker CLI-re a `CLOUDVAULT_DOCKER_CLI` teljes útvonala is megadható.

```bash
export BENCHMARK_ENV_FILE=/path/to/isolated/.env
export BENCHMARK_COMPOSE_PROJECT=cloudvault-benchmark
export BENCHMARK_REVISION=595d79c
docker compose --env-file "$BENCHMARK_ENV_FILE" -p "$BENCHMARK_COMPOSE_PROJECT" \
  -f docker-compose.yaml -f docker-compose.tus-poc.yaml up -d --build --wait
node scripts/benchmark-upload-ten.mjs tus worker-restart \
  ../szakdoga-data/resume-test-2026-11-23/small-resume.png result.json 10
```

Az S3-futáshoz a Compose alapkonfigurációját használd és a `tus` paraméter helyett `restart` értéket adj. A nagy köteghez a parancs végén `50` adható. Minden futáshoz külön kimeneti fájl kell.

## Fiókkvóta, Kuka és időkorlátos megosztás – 2026-12-04

**Verzió és környezet.** A `feature/file-lifecycle` ág az `a210eee` committól indult. A próba izolált Docker Compose-környezetben, PostgreSQL, MinIO, tusd és Chromium használatával futott, szintetikus fiókokkal és képekkel.

| Próba | Tényleges eredmény |
|---|---|
| Lassított, 3 968 190 bájtos feltöltés a fiókoldalon. | **PASS.** A felület 3,78 MiB foglalt tárhelyet mutatott. A szerver 3 968 190 foglalt bájtot adott vissza. Véglegesítéskor ez 0 lett, a használt érték 3 968 190 bájt lett a származtatott kép elkészülte előtt. |
| Kész kisképes, képadatokkal rendelkező eredeti törlése és visszaállítása. | **PASS.** A 4 807 bájtos eredeti átkerült a galériából a Kukába, majd vissza. A kiskép és a 640 × 400 px képadat újra látható lett. Mindhárom állapotban 5 177 bájt használat, 0 bájt foglalás és 1 073 741 824 bájt teljes kvóta látszott. |
| Megosztás és letöltés, majd törlés és visszaállítás után a régi link ellenőrzése. | **PASS.** A publikus lekérdezés munkamenetsüti nélkül ment, és `no-store` választ kapott. A MinIO-letöltés sikerült. A régi link törlés után és a visszaállítást követően is 404-et adott. Új linkkel ismét működött a letöltés. |
| Tulajdonosi határ és hibás lejárat a futó API-n. | **PASS.** Másik fiókból a törlés, visszaállítás, linklétrehozás és fájlletöltés 404-et adott. Az idegen fájl nem látszott a Kukában. A tulajdonostól érkező 30 perces lejáratot az API `SHARE_EXPIRY_INVALID` hibával utasította el. |

Az egységtesztek ellenőrzik a 30 napos határt, a lejárt link elutasítását, a nyers token helyett tárolt SHA-256 lenyomatot, a tranzakciós visszagörgetést és a törléskor érvényét vesztő worker-igénylést. A bizonytalan storage-íráshoz tartozó foglalás a tesztben megmaradt. A lejárati határokat és a futó worker törléssel való versenyét egységtesztben ellenőriztük. A független felhasználói próba a végső elfogadás része.

WSL alatt a teljes típusellenőrzés, tesztkör és build sikerült. A teljes tesztkörben 1 279 backend-, 470 frontend- és 3 konténersegédteszt futott. Az aláírás közben lejáró linkhez utólag hozzáadott regressziós eset sikeresen lefutott a célzott kilences backendcsomagban.

## Import fájlszám és galériafrissítés – 2026-12-03

A technikai előpróbában két felvett fájl mellett az import gombján „0 fájl” maradt, a kisebb kép pedig csak a teljes feltöltési sor megállása után jelent meg. A javított frontend a szerver által felvett fájlokat számolja, és minden sikeres ACTIVE confirm után jelzi a változást a galériának. A galéria a közel egy időben érkező jelzéseket összevonja.

**Chromium, helyi Compose, tus overlay.** Új szintetikus fiókban a 3 968 190 bájtos `resume.png` és a 4 807 bájtos `no-capture-date.png` egyszerre indult, a böngésző feltöltési sebességét korlátoztuk. Az import gombja 2 fájlt jelzett. A kisebb kép már akkor megjelent a saját fájlok között, amikor a nagyobb átvitel még futott. Végül mindkét kép megjelent. **Frontend-ellenőrzés:** 467 teszt, typecheck és build sikeres. A független felhasználói próba külön követendő.

## Két képfeldolgozó, worker-helyreállítás és tiszta telepítés – 2026-11-28

**Verzió és környezet.** `aa9b448`, WSL Node 22.23.2, Docker Desktop, PostgreSQL 17.9, MinIO, tusd 2.10.3 és Chromium. A próbához új Compose-projekt, új hitelesítő adatok, üres PostgreSQL/MinIO/staging kötetek és elkülönített loopback portok készültek. A `db-migrate` és a `minio-init` 0-val zárt, a `20261128000100_image_metadata` migrációt a normál indulás alkalmazta. A korábbi helyi környezet futott tovább.

| Próba | Tényleges eredmény |
|---|---|
| **Tiszta telepítés, azonos gépen.** Compose build és indulás új kötetekkel, használat a böngészőben. | **PASS.** Belépés, 64 × 40 px-es szintetikus PNG feltöltése a panelről, kész kiskép és eredeti előnézet. Az előnézet a helyes méretet és a „Nincs megadva” értéket mutatta. Escape után a fókusz visszaállt a megnyitó gombra. |
| **Két processor a valós tus és single-PUT úton.** 72 × 48 px-es dátumozott JPEG, 100 × 60 px-es időpont nélküli PNG és 48 bájtra csonkolt PNG. | **PASS.** A JPEG átvitele a HEAD által igazolt 271. bájttól folytatódott. Képadatok: `2024-02-29T12:30:45`, `null`, illetve `FAILED`. A csonka fájlhoz nem készült kiskép, a két érvényes képhez igen. A MinIO-ból visszaolvasott eredetik SHA-256 értéke egyezett. |
| **Hozzáférés és retry.** Saját, idegen és anonim kérés, illetve végleges inputhiba újrapróbálása. | **PASS.** A képadat-válasz `no-store`, csak méretet és opcionális időpontot tartalmazott. Idegen olvasás és retry 404, anonim olvasás 401, a csonka kép újrapróbálása 409. |
| **Worker SIGKILL futó képadat-feladatnál.** 6500 × 5500 px-es szintetikus PNG. A teszt a dekóder child folyamatát röviden szüneteltette, majd a workert leállította és elindította. | **PASS.** Leállításkor képadat `RUNNING`, fence 1, kiskép `SUCCEEDED`. Újraindítás után képadat `SUCCEEDED`, fence 2, a kiskép az első attemptnél maradt. Mindkét processorhoz egy siker-audit maradt. Négy eredeti és három kiskép, 481 572 + 670 = 482 242 bájt használat, 0 bájt foglalás. Az eredeti leállított worker mellett is visszaolvasható volt egyező hash-sel. |
| **Csak a hibás képadat-feladat újrapróbálása Chromiumból.** Három képadat-dekóder timeoutot idéztünk elő a child folyamat rövid megállításával, majd a nagy előnézetből újrapróbáltuk. | **PASS.** A külön újrapróbálás 202-t adott, retry revision 1. A képadat a negyedik kísérletben elkészült. Az eredeti a retry előtt és után is betöltődött, a kiskép első próbálkozása és az egyetlen származtatott objektum megmaradt. Mindkét processornál egy siker-audit volt. |

Az első restart-próbában a worker előbb befejezte a képadat-feladatot, mint ahogy a SIGKILL megérkezett. Ebből nem született restart-bizonyíték. Az ismétlésben a leállítás tartósan futó feladatot ért. A tiszta telepítés azonos fizikai gépen történt. A külső UAT és a felhasználói visszajelzések beépítése nyitott. A sikeresen végrehajtott próbákhoz mérési JSON és redigálásra nem szoruló, kizárólag szintetikus képernyőkép tartozik. [Futtatási adatok](../assets/evidence/image-metadata-2026-11-28.json) · [Képadatok az előnézetben](../assets/screenshots/image-metadata-preview-2026-11-28.png).

A próbakörnyezet frontendje a `15173` porton futott, a böngésző azonos originről érte el a `/api/v1` proxyt. A közvetlen API, a MinIO és a PostgreSQL a `13000`, `19000` és `15432` portot kapta. A futtatás a meglévő Compose-fájlokat és a tus overlayt használta.

WSL-ben a typecheck és a build sikerült. A két suite kezdeti eltérését az új DI-provider és a kliensoldali tesztrenderer hiányzó komponensleképezése okozta. A javítás után az érintett 78 backend- és 3 frontendteszt újrafuttatása sikerült. Az új három metadata-unit a tényleges helyi dekóderkimenetet, a hiányzó időpontot, a csonka képet, az idegen tulajdonost, a lejárt fence-t, a tranzakciós rollbacket és az egyszeri auditot ellenőrzi.

## Uppy6 Companion-illesztés és folytatható panel – 2026-11-03

**Verzió/környezet:** `feature/multipart-upload-panel`, alapcommit `0ac5ece`, véglegesített állapot a PR headben; WSL Linux Node22.23.2/npm10.9.8, pinned Uppy core/aws-s36.3.0, meglévő Jest/Vitest/Vue. A felhasználó elvetette az Uppy5-öt és kifejezetten engedélyezte a szerverillesztés áttervezését. ADR-018, meglévő Nest Companion-kompatibilis JSON route-ok és Vite/nginx same-origin `/api` proxy. Nincs új Companion szolgáltatás, privát library-patch, séma/migráció, e2e keret vagy automatikus cleanup; az alkalmazás DB/bucket nem módosult ebben az ellenőrzésben.

**Bemenet/lépések:** szintetikus16B PNG-fejléc és SHA-256, UUID/import/transfer fixture-k; a tényleges telepített Uppy6 public exportjai. A Companion fetch/MinIO XHR szimulált; nagy fájl5MiB+17B, friss részlistában megtartott5MiB első rész és opaque ETag; kis fájl11B. Külön szüneteltetett XHR-port és tiltott localStorage/IndexedDB hozzáférés. Vue SSR template-próbák. A state-fixture kontrollált async hash/driver/API válaszokkal vizsgálja a versenyeket, nem valós hálózati megszakítással.

| Ellenőrzés / elvárás | Tényleges eredmény |
|---|---|
| Actual Uppy6 a kész részt nem küldi újra; kis fájlt is multipartként kezel. | **PASS unit:** retained első5MiB mellett csak part2,17B PUT, teljes méretű progress és backend Companion complete; a11B fájl egyetlen part1. Eredeti SDK/provider key/credential nincs a kliensnek átadva. A storage nem valódi MinIO és a végső storage-hash itt nem lett mérve. |
| Pause/dispose nem terminális cancel, nincs tartós böngészőtárolás. | **PASS unit:** actual library XHR-port abortálva; nincs complete, a DELETE csak detach. Pre-abort előtt nincs kérelem; tiltó localStorage/IndexedDB proxy mellett a könyvtár sikere és pause működik. Unit nem socket-szintű fault/restart bizonyíték. |
| Backend auth/ownership/CSRF és friss részlista/manifest. | **PASS:**17 bridge Jest-eset. Session+same-origin fetch metadata, POST/DELETE Origin, body/query/virtual key guard; idegen user nem kap part-grant/list/complete/detach hozzáférést. Kliens által hamisított ETaget a véglegesítés eldobja, friss service ListParts/manifest dönt. Complete még pending eredeti, nincs ACTIVE/charge/job. |
| Grant/cancel/accounting határ. | **PASS unit:** same-origin PUT URL nem adható a cookie nélküli librarynek; csak külön storage-origin. Detach204 után OPEN és reservation változatlan, provider-abort nincs. A külön explicit cancel a meglévő service-en marad; annak korábbi accounting/invariant suite-jai is PASS. |
| Globális worker/ACTIVE notification/resume. | **PASS:**21 state eset. Maximum két művelet, cancel sem lépi túl; egyszeri wave-notification csak ACTIVE confirmból, részleges siker és pending202 külön kezelve. Stable init replay, backend import/item-pagináció, hiányzó File nem küld PUT-ot; méret/hash/MIME ellenőrzött reselect/resume. Kész fájl/részlista/STORED helyi bytes nélkül ellenőrizhető/finalizálható, kész import-sor nem indít új uploadot.401 stop,429 közös cooldown és kézi restart; disposal utáni késői hash nem indít initet. |
| Template/accessibility/safe rendering. | **PASS:**6 Vue template eset. Natív picker/reselector, progress/labels, loading/error/import retry, külön pause és terminális cancel, függő confirm vs ACTIVE, login/recovery és escape-elt fájlnév/notice. Nem valós DOM/billentyűzet/UAT próba. |
| Záró ellenőrzési kör és célzott javítások. | **PASS összesítve1712 egyedi unit/helper:**1251 backend,458 frontend,3 helper. Első teljes kör:1248 backend+3 helper PASS, frontend a hibás `loadEnv` import miatt nem indult. Javítás (`loadEnv` a Vite-ból): teljes frontend457 PASS. Szigorított body/URL/cancel/persistence esetek után csak érintett bridge17 és state/library25 eset újra PASS. A korábban sikeres széles suite-okat nem ismételtük. |
| Type/build/config. | **PASS:** root workspace typecheck és root build; utóbbi frontend vue-tsc-t is futtat.167 frontend modul, `index-D-yrxBM1.js` bundle. Compose quiet config és diff/link ellenőrzés külön rögzítve. A dependency-verziók nem változtak, a frontend ugyanazt a6.3.0-t használja runtime függőségként; root PoC változatlan. |

**Nyitott kézi ellenőrzések – egyik sem PASS ebben a feladatban:**

- Compose és host-dev Vite: canonical frontend URL-ről regisztráció/login után Companion kérések cookie+Sec-Fetch-Site: same-origin, GET sign és POST complete; kereszt-origin kérés elutasítása.
- Valódi MinIO CORS és ETag-exposure; több részes saját kép megszakítása, kész részek/head/hash/újraküldött payload egyeztetése, pause és terminális cancel külön.
- Oldalfrissítés/új login/folytatás, megfelelő és téves fájl újbóli kiválasztása; kész kép kihagyása, részleges siker és ACTIVE-only galériafrissítés.
- Backend/MinIO restart, elveszett complete/confirm-válasz, DB used/reserved/job és storage objektumok egyezése; két fiók elkülönítése.
- Rate-limit/cooldown és lejárat tényleges böngészőben. A complete/confirm közös20/perc kerete miatt egy nagyobb köteg kézi folytatást igényelhet; a korlát nem változott.

Az5MiB alatti kép egyetlen része továbbra teljes újraküldés, bizonytalan ACK-ra a library bounded I/O retryja küldhet újra egy részt. Ez nem minden fault mellett nulla duplikált payload és nem teljes kisfájlos intra-file resume. Pozitív cleanup/closure, összehasonlító mérés és külső UAT változatlanul nyitott.


## Multipart frontend API-előkészítés – 2026-11-02

**Verzió/környezet:** `feature/multipart-upload-panel`, alap5ea4a7c; WSL Linux Node22.23.2/npm10.9.8, meglévő Vitest5/Vue. **A panel integrációja még nincs kész**, az ADR-017 Uppy6 public-adapter kapuja miatt szükséges kliensverzió-döntés függőben. A működő single-PUT panel változatlan; nincs dependency install vagy backend-változás.

**Végrehajtva – PASS:** `npm run test --workspace frontend -- tests/multipart-api.spec.ts`:28 célzott eset, szintetikus import/transfer/part és mock fetch. Strict publikus DTO, belső mezők kizárása, resource-ID/méret/geometria/cursor, stable init key, session-cookie/JSON hívások, bodyless confirm,202/ACTIVE különbség, biztonságos rövid URL és safe hiba/Retry-After, késői abort. `npm run typecheck --workspace frontend`: PASS. Ez önálló kliensréteg-unit, nem panel-/könyvtár-/HTTP-/MinIO-próba.

**NYITOTT:** a kiválasztott kliens public callback-illesztése és engedélyezett verziója; library resume/regresszió, progress/concurrency/pause/reselection/ACTIVE-only completion és template tesztek, teljes záró unit/typecheck/build kör és valós böngészős/storage ellenőrzés. Nem történt alkalmazásindítás, új framework vagy fizikai feltöltési próba.


## Multipart backend service és HTTP API – 2026-11-02

**Verzió/környezet:** `feature/multipart-service`, alapcommit `07c71ed` (a végső verzió a PR commitja); WSL Linux Node22.23.2/npm10.9.8, meglévő Jest/Vitest/Prisma7.10.1, Docker Desktop Server26.1.1 és eldobható PostgreSQL17.9. Nincs új dependency, séma/migráció vagy frontend. A korábbi alkalmazás-DB/bucket és volume-ok változatlanok; nincs új cleanup worker.

**Bemenet és lépések:** szintetikus PNG/hash, saját és idegen UUID-k, kontrollált kvótahatárok,5MiB-os geometria. Unitokban deferred SDK-válaszok, fake clock/abort, soros lock+rollback modell és új service-példányok szimulálják a versenyt/újraindulást. Adapteroldalon mockolt SDK-válasz és tényleges Node stream/SHA-256. A HTTP-próbák controller/pipe/guard-decorator unitok; nem socketes alkalmazáspróbák.

| Végrehajtott ellenőrzés / elvárt eredmény | Tényleges eredmény |
|---|---|
| Init/replay/ownership/kvóta: egy logikai fájl és foglalás; idegen művelet404, nincs provider I/O. | **PASS unit:** owner+kulcs/clientFileId dedupe, eltérő payload409, cap/kvótahatár, párhuzamos init és elveszett commit-response; a gráf bármely írási részhibája együtt rollbackel. Status/sign/resume/complete/cancel/confirm és import olvasás/init ownership ellenőrzött. |
| Grant/complete/recovery: csak hiányzó pontos részek, manifest a backendtől, nincs replacement create. | **PASS unit:** tartós grantkiadás az URL előtt; cancel alatti késői URL eldobva; hiányos részlista OPEN409, hibás geometria őrzött REJECTED. Parallel complete egyszer; lost-response/full-hash adoption, régi fence eldobása, ugyanazon manifest legfeljebb3 tartós complete-kísérlete. Unknown create-nál csak egyértelmű exact-key discovery, nulla találat továbbra HELD. |
| Confirm: ACTIVE/counters/audit/job együtt, egyszer; sérült tartalom ne aktiválódjon. | **PASS unit:** párhuzamos confirm202/200 és egyszeri eredmény; job/audit/counter részhibák rollbackje, lost commit-response ACTIVE no-op, receipt nélküli ACTIVE replay. Hash/signature-hiba422; cancel és hash/utolsó DB-írás közbeni lejárat mellett nincs aktiválás vagy release. |
| Thin HTTP/validáció/config/adapter: safe DTO, pontos input és bounded I/O. | **PASS unit:** Session/Origin guard-sorrend, explicit HTTP-kódok/Retry-After, JSON/strict mezők/UUID/hash/cursor/part-path és konfigurációhatárok; safe projekció. Discovery lapozás/identity, feltételes verzióhoz kötött teljes stream hash/prefix, méret/short-body/timeout/abort. |
| Összevont unitfuttatás, majd csak hibás/érintett suite ismétlések. | **PASS összesítve:1642 egyedi eset** (1234 backend,405 frontend,3 helper), ebből84 új backend és1 új MinIO-policy helper. Az első teljes kör fixture-hibái (BigInt inkrementálás, kötelező SDK-metadata) és egy dupla metadata-property TS-hiba javítva;79 új eset célzottan PASS, majd a szigorított part-path/ownership változás után72 érintett eset ismét PASS. A korábban sikeres régi suite-okat nem futtattuk újra. |
| Típus/build/config. | **PASS:** workspace typecheck és root build, a későbbi backend változások után backend typecheck/build; `test:container`3/3, `sh -n`, script syntax és `docker compose config --quiet`. A Compose konfigurációellenőrzés nem runtime- vagy IAM-proof. |

**DB-komponenspróba:** a meglévő `scripts/verify-processing-schema.mjs --multipart-service` kizárólag saját, automatikusan eltávolított konténert hoz létre. Upgrade/fresh migráció és sémaegyezés,60 multipart+75 korábbi processing SQL-eset, valódi generált ORM-defaultok/rollback; ezt követi az aktuális buildelt MultipartService és valódi ProcessingStateService futtatása szintetikus storage-porttal. Első futásban a DB/séma részek PASS, a service-probe előtti konfigurációvalidáció elutasította a trust DB jelszó nélküli URL-jét. Javítás: csak a config szintetikus URL-je kap jelszóalakot, az eldobható client kapcsolata változatlan. **Végső futás PASS:** upgrade/fresh/parity és60+75 SQL-eset; tényleges PostgreSQL-en párhuzamos init/complete/confirm egyetlen original/job/audit/counter átvezetést eredményezett. Replay nem növelte újra a usedot; cancel ismétlése egy aborttal és HELD reservationnel zárult; elveszett complete-válasz után új service-példány STORED-be adoptált, az eredeti I/O UNKNOWN/settledAt=null maradt. Idegen owner404 és storage-olvasás nélküli elutasítás. Ez valós DB + szintetikus storage komponenspróba, nem e2e. A pg-driver nem végzetes deprecation warningot adott párhuzamos query használatára; a próbák ettől sikeresek, pg9-kompatibilitás nincs igazolva. A külön konténert a verifier eltávolította.

**NYITOTT:** valós MinIO alkalmazásszerepkör/conditional-complete/Content-Length/CORS/late-write, tényleges HTTP/cookie/login-megújítás, böngészős Uppy-illesztés és megszakított nagy fájl folytatása; tényleges processz-/MinIO restart és DB/storage-egyeztetés. A unitban új service-példány nem valódi processzrestart. Pozitív closure/cleanup/release, kis képek intra-file resume-ja,10/50 képes mérések és külső UAT szintén nyitottak. Nincs frontend vagy automatikus multipart-cleanup ebben a szeletben.



## Multipart storage adapter – 2026-11-02

**Verzió/környezet:** `feature/multipart-storage-adapter`, alapcommit `64e728a`, WSL Linux Node22.23.2/npm10.9.8, meglévő AWS SDK3.1156.0/Jest. Csak adapter/port/hibák és unit/docs változás; nincs új függőség, Prisma-/DB-, kvóta-, HTTP-, service- vagy frontend-integráció. A frontend bundle változatlan `index-4CUQyOjH.js`.

**Bemenet/módszer:** kizárólag szintetikus unit-konfiguráció, canonical owner/file kulcs, opaque uploadId és ETag.10MiB+1B mintageometria5MiB/5MiB/1B;1B és100MiB határok. Külön mock read/write client és signer, deferred promise/fake timer/AbortController; a tényleges SDK-presigner egyetlen lokális aláíráspróbában, hálózat nélkül futott. A mocked SDK-t nem tekintjük valódi MinIO-nak.

| Végrehajtott ellenőrzés | Tényleges eredmény |
|---|---|
| Unit – create/geometria/jogkiadás. | **PASS:** canonical key/transferId, kép-allowlist, méret/részméret/TTL/részszám/uploadId korlátok, pontos utolsó1B rész, Content-Length aláírás. A valós lokális signer URL-jének SignedHeaders tartalmazza a content-length-et, helyes uploadId/partNumber mellett. Explicit új create nem hamis idempotens replay; a hívó durable intentje továbbra szükséges. |
| Unit – paged ListParts. | **PASS:** több oldal/string marker, teljes snapshot és engedett rések; üres lista, hibás/nem előrehaladó marker, duplicate/out-of-order rész, rossz identity/méret/ETag és404 mapping. Hibás második oldalból sem jön részleges siker; a közös10s deadline nem indul újra oldalonként. |
| Unit – complete/abort/hibák. | **PASS:** rendezett másolt teljes manifest, create-only IfNoneMatch, opaque ETag/version válasz, hibás SDK-success és200-headerhez tartozó SDK-fault;412/409/400/404/403 safe mapping. Nincs replacement create, hidden mutation retry, abort/delete fallback vagy kiszivárgó provider-message/cause. Abort ACK/NoSuchUpload mellett is unproven marad a closure. |
| Unit – abort/timeout/late result. | **PASS:** pre-abort nem dispatch-el; mindhárom mutáció dispatch utáni abortja/10s timeoutja unknown. Nem kooperatív signer/read/write is határidőn belül hibát ad; a késői mutációs siker nem változtatja vissza a hívó korábbi unknown eredményét. A transport abort signalja megszakított. |
| Egy összevont root unitkör. | **PASS:**1150 backend +405 frontend +2 helper = **1557**;96 új storage-multipart eset. |
| Typecheck és root build. | **PASS:** az első typecheck két Jest each-array fixture-alak hibáját találta, objektumba csomagolva javítva; csak a backend typecheck ismétlődött. A végső egyetlen teljes unitkör és root build sikeres, meglévő frontend típusellenőrzéssel. |

**NYITOTT:** valódi MinIO feltételes Complete/size/CORS/permission és embedded-error integráció; provider write-closure; CREATE_UNKNOWN session-discovery és100MiB streaming confirm hash; tartós import-service, quota/fence/recovery és Uppy backend-control-plane. Nincs valós szolgáltatásindítás vagy új provider-próba ebben a feladatban. Sem az SDK ACK, sem a mock, sem a signature nem teljesfájl-hash, kvótafelszabadítás vagy SZD2-resume elfogadási bizonyíték.


## Multipart/import adatmodell – 2026-11-01

**Verzió/környezet:** `feature/multipart-data-model`, alapcommit `1704e15`; új migráció `20261101000100_multipart_import_model`, végleges SQL SHA-256 `b41e520388ab6f7fa48fb1859820142f66fbfcaae902042149be9084102e775f`. WSL Linux Node22.23.2/npm10.9.8, Prisma7.10.1, Docker Desktop Windows CLI, külön `postgres:17.9-bookworm` konténer (image digest `sha256:47f917f7409eacd22fc5dfb1dee634e1b55cf0c01d1a7eb701be2227a03e0641`). A Docker Server most elérhető volt; nincs app DB/storage/.env módosítás, konténeres alkalmazásindítás vagy valódi feltöltés.

**Bemenet/lépések:** korábbi migrációk után szintetikus legacy userek, ACTIVE/PENDING/SOFT_DELETED fájl, nyitott receipt és nem nulla reserved, share/audit, SUCCEEDED job, attempt és READY derived eredmény. A meglévő mezők JSON-snapshotja nyolc régi táblán (az új transport default kivételével), majd valódi Prisma migrate deploy. Multipart tesztgráf külön userrel,10MiB+1B eredetivel és5MiB/5MiB/1B geometriával; minden SQL-eset és ORM-írás rollbackel. Végül friss külön adatbázis teljes deploy/diff és a régi processing SQL-fixture.

| Végrehajtott ellenőrzés | Tényleges eredmény |
|---|---|
| Prisma schema parse/generate/format és workspace typecheck. | **PASS:** a modell valid, generált backend típusokkal a nullable határidő és új enumok kompatibilisek. A formázás csak whitespace-ot módosított. |
| Root `npm test`, egy összevont kör. | **PASS:**1054 backend +405 frontend +2 helper = **1461**, ebből12 új legacy-isolation eset. A régi init nem ad jogot multipart/null legacy deadline esetén; confirm nem aktivál pending multipartot; cleanup nem töröl/könyvel új módot; ACTIVE confirm no-op és safe enum-mapping megmarad. |
| Root `npm run build`. | **PASS:** backend és frontend; frontend bundle változatlan `index-4CUQyOjH.js`. Nincs új multipart service/API/UI/worker. A meglévő backend módosításai kompatibilitási őrfeltételek. |
| `CLOUDVAULT_DOCKER_CLI=... node scripts/verify-processing-schema.mjs --multipart`: upgrade. | **PASS:** a korábbi adatok, számlálók, függő reservation és processor-eredmények változatlanok, meglévő fájlok transportja SINGLE_PUT. Régi migrációkat nem írtunk át. |
| Multipart SQL-korlátok és triggerek. | **PASS:**60 valódi PostgreSQL-eset. Logical receipt/item/transfer/create/part duplikáció, owner/transport FK, ordinal/cap/hash/geometria/finite/lease, komplett és sealed manifest, pozitív/negatív terminális gráf, egyszeri release-marker, unproven/hiányos proof tiltása, unresolved I/O/part retention és régi kvótacheckek. A pozitív proof fixture **csak szintetikus mezőalak**, nem valódi storage-bizonyíték. |
| Strukturális schema/migration összhang és ORM. | **PASS:** upgrade migrate diff/status üres/rendezett; valódi generált kliens import/file/operation/item/transfer/part/I/O rekordot hozott létre egy tranzakcióban, SET CONSTRAINTS ALL IMMEDIATE után rollback; eredeti snapshot változatlan. |
| Fresh telepítés és régi processing-korlátok. | **PASS:** teljes friss migrate deploy + Prisma diff;75 meglévő processing SQL-regresszió sikeres a végleges sémán. A külön konténer a verifier végén eltávolítva. |

**Diagnosztika:** a kezdeti SQL-próba provider uploadId regexében a PostgreSQL a2048-as ismétlési kvantort elutasította (2201B). Javítás: ASCII `+` és külön1..2048 hosszkorlát; nem lazy regexfeltételre építünk. Célzott, eldobható DB-s SQL-diagnosztika után a végső teljes upgrade/fresh/ORM kör is sikeres. A rootból config nélkül indított első migrate-diff nem adott SQL-t; a sikeres generálás/összehasonlítás a backend Prisma-config cwd-jében történt. Nincs ismételt teljes unitkör. A teljes PostgreSQL-próba SQL-hashe `df92353ed1312bb9060863e9750d15dee50834167ee7713c595120c8a6cb4ecf`; a záró diff-check három sorvégi whitespace-ot talált az új fájlban, csak ezeket távolítottam el, SQL-szemantikai változás nélkül. A diff/history ellenőrzés és95 helyi hivatkozás/cél ellenőrzése sikeres; a README egy korábbi thumbnail-anchorát az aktuális API-fejezetre javítottam.

**NYITOTT:** tranzakciós multipart üzleti service és tényleges User-counter/audit/job együttcommitolás; storage ListParts/Complete/Abort és pozitív write-closure bizonyíték; provider create-only/size kapuk; Uppy control-plane illesztés; valódi fájl-, browser- és restartpróba, kis képek intra-file resume-ja és10/50 képes mérés. A séma nem mozgat számlálót automatikusan, és nem adhat provider-prooft. Ezekre ez a próba nem PASS.

## Multipart PoC – 2026-11-01

**Scope/verzió:** elkülönített `tools/multipart-poc/`, alkalmazás-alapcommit `0f9de9add46e148e5ebd06da997c90ad104c7d0a`; a futtatott PoC-fájlok és root lockfile SHA-256 az [evidence JSON-ban](../assets/evidence/multipart-poc-2026-11-01.json). Az éles feltöltőút változatlan. Döntés: [ADR-017](../02_architecture/adr/ADR-017-direct-multipart-poc.md).

**Környezet:** WSL Linux Node22.23.2/npm10.9.8; Uppy core/S3 6.3.0; Vue3/Vite a meglévő root workspace-ből; Windows Headless Chrome156. A Docker Desktop indítása stale `userAnalyticsOtlpHttp.sock` hibával meghiúsult; a beépített browser runtime WSL URI-hibát adott. Ezért külön natív MinIO a Compose Dockerfile-jában rögzített `9e49d5e7a648f00e26f2246f4dc28e6b07f8c84a` forrásból, ideiglenes, checksum-ellenőrzött Go1.27.3 toolchainnel fordítva. A bináris DEVELOPMENT.GOGET verziót jelent; pontos bináris-hash az evidence-ben. Külön ideiglenes adatkönyvtár, random credential/bucket; nincs alkalmazás-DB, `.env`, auth vagy kvóta. A próba kezdete 2026-11-01 22:13:39 Europe/Budapest (21:13:39 UTC), nem a Docker-image vagy az app pipeline elfogadása.

**Bemenet/lépések:** determinisztikus xorshift123456789 RGB-pixelekből Sharp PNG compressionLevel1. Részméret5,242,880B, egy aktív Uppy-fájl. Nagy képnél az első rész teljes presigned PUT, majd a második rész teljes Content-Lengthű HTTP-kérésébe1MiB prefix írás és socket destroy, kéréslezárás nélkül. Kis képnél az első rész64KiB prefixén ugyanez. Ezután valódi MinIO ListParts és HEAD: a félbemaradt rész nincs a kész részek között, végleges objektum még nincs. Új, Vue-komponensből kezelt Uppy-példány `s3Multipart` azonosságból listáz/folytat/véglegesít. A backend a complete aláírása előtt újra listázza a részeket; végül teljes GET és SHA-256 összehasonlítás.

| Próba / elvárt eredmény | Tényleges eredmény |
|---|---|
| Kis kép,256×256,207,964B; félbemaradt egyetlen rész nincs megtartva. | **PASS a korlát igazolására:**64KiB megszakított payload után ListParts üres; Uppy GET200→PUT part1 207,964B/200→complete200. A teljes kép újraküldődött; ez nem fájlon belüli resume. |
| Nagy kép,2200×2200,15,338,309B; kész első rész megmarad, megszakított második újraküldhető. | **PASS:** ListPartsban csak part1,5,242,880B. Uppy csak part2-t5,242,880B és part3-at4,852,549B küldte, mindkettő200; part1 PUT nincs. A megtartott part1 ETag változatlan a complete előtti listában; complete200. |
| Végső bájtazonosság. | **PASS:** kis SHA-256 `92bbd987d81d47802ea98b476fa98c79e9911653982aa3bc9f1685691024c2a5`; nagy `f746fc9525b6b4b5def0ee1deffbbfb47bca2961bc9cabc47e28c4bab5496517`. Teljes GET-méret és hash egyezik mindkettőnél, MIME image/png. |
| Vue/headless Uppy illeszthetőség és valódi böngészős S3/CORS. | **PASS ebben a PoC-ban:** Composition API-komponensből indított új Uppy-példány; a böngésző közvetlen MinIO ListParts/UploadPart/Complete kérései sikeresek. Az alkalmazás feltöltőpaneljét nem módosítottuk. |
| Elkülönített erőforrások takarítása. | **PASS:** a két szintetikus session/objektum és külön bucket eltávolítva; a MinIO-folyamat leállt, ideiglenes adatkönyvtára törölve. Ez nem alkalmazásoldali quota-release proof. |

**Mérési határ:** a megszakított Node HTTP `request.write` sikeres callbackjében számolt payload és a sikeres böngészős PUT Blob-méretek, nem TCP/TLS-forgalom és nem MinIO által visszaigazolt részleges bájtszám. Kis kép: összes273,500B, ebből65,536B többletpayload; folytatás207,964B. Nagy kép: összes16,386,885B, ebből1,048,576B többletpayload; folytatás10,095,429B. A kész5MiB-os rész újraküldése elmaradt. Nincs mért single-PUT baseline vagy általános gyorsulási állítás.

**Diagnosztika:** a két első próba riportja a végső XHR `loadend` megfigyelése előtt ellenőrzött, így a large complete státusza null volt. A mérőoldal javítva: minden megfigyelt kérés lezárását megvárja. A végső PASS már ezen kódon futott; a korábbi mérőhiba nem termékhiba. A typecheck/build első párhuzamos futtatása közös Prisma-generálási EEXIST/ENOENT ütközést okozott; érvényes ellenőrzéshez soros ismétlés szükséges.

**Végső ellenőrzés:** a Prisma-generálást tartalmazó typecheck, majd build külön, sorban **PASS**. Az első `npm test` helper2/frontend405 esete PASS, backendje a generálási ütközés miatt12 suite-ban elbukott; a stabil generálás utáni `npm run test --workspace backend`24 suite/1042 eset **PASS**. Összesen1449 meglévő teszt sikeres, nincs új unit/e2e framework. A PoC saját valós ellenőrzése külön futott, nem unitként számoltuk. PoC modulok `node --check`,44 helyi dokumentumlink, `git diff --check`, evidence-forrás/lock SHA és hozzáférési adatok hiányának ellenőrzése PASS. Az alkalmazás frontend bundle-je változatlan `index-4CUQyOjH.js`. A PoC5180/19000 portja a végén zárt; a külön tesztböngészőprofilok eltávolítva.

**NYITOTT:** Uppy által indított kérés közbeni pause/network fault, tényleges lapfrissítés és helyifájl-újraválasztás, MinIO/backend restart, termék-auth/ownership/kvóta/expiry/cleanup, kis képek fájlon belüli resume-ja,10/50 képes összehasonlítás. Az új kliens state-hidratálása nem tartós import. Ezeket nem jelöljük PASS-nak; a teljes resumable SZD2-követelmény nincs lezárva.


## TH-01/TH-02 javítás és helyi reteszt – 2026-10-31

**Eredmény: a kártyathumbnail hibája javítva és tényleges böngészőben újratesztelve.** A korábbi sikertelen mérés lent változatlanul megmarad; a teljes SZD2/recovery/UAT kapuk ettől nem zárulnak le.

**Verzió:** kód `a3a80a801da24e0c392389a982c2463897ac2ca2`, a bemergelt #40–44 utáni `c0835ab` mainről. Futó frontend image `sha256:d81ee86bdbf0380d2a951718ec810b091f03daac1671a5e81229826ecf490f72`, bundle `index-4CUQyOjH.js`; backend/worker változatlan. **Környezet:**2026-10-31,20:41–20:49 UTC /21:41–21:49 Budapest; WSL/Linux Node22.23.2/npm10.9.8, Docker26.1.1/PostgreSQL17.9/MinIO, külön Windows Chrome156 headless tesztprofil/natív CDP. Meglévő volume-ok megtartva; új A/B szintetikus fiókok. Bemenet ismét17316B1024×768 PNG és41B sérült PNG-prefix; a friss browser.png a valódi file chooser és upload gomb útján ment fel. [Titokmentes reteszt-artefakt](../assets/evidence/thumbnail-fix-retest-2026-10-31.json).

**Igazolt ok és változás:** külön watcher kezelte a result-invalidálást és a láthatóság szerinti igényt. Ha a láthatóvá válás és SUCCEEDED ugyanabban a Vue batchben érkezett, az igény elindulhatott az invalidálás előtt, amely utána törölte/megszakította az új kérést. Kliensoldalra fordított valódi SFC + Vue host renderer egységtesztben a régi kóddal a thumbnail cache-entry undefined maradt. Egy közös watcher most előbb invalidál, utána kér URL-t. A TH-02 upload-siker szövege a galériában követhető feldolgozást jelzi. Nincs új dependency, tesztframework vagy API/storage/quota változás.

**Automatikus ellenőrzés:** a célzott diagnosztika előbb reprodukálta a hibát (két alaphelyzet PASS, ugyanabban a batchben érkező visibility/result FAIL). Javítás után az egyszeri végső `npm test`:1042 backend +405 frontend +2 helper = **1449 PASS**,3 új klienskomponens-regresszió. A teszt a rendes QUEUED→SUCCEEDED lifecycle-t, az egy batchen belüli versenyt, a manuális image retry-t és az új result-azonosságot is ellenőrzi. Workspace typecheck és build PASS. Ezek node/host-renderer unitok, nem új integration/e2e framework és nem a böngészős bizonyíték helyettesítői.

| Végrehajtott helyi reteszt | Tényleges eredmény |
|---|---|
| Korábbi és új frontend elkülönítése, kényszerített újratöltés. | **PASS:** a Chrome először a korábbi `index-DelJx3FS.js` csomagot használta; cache-bypass reload után igazoltan `index-4CUQyOjH.js`. Az alábbi elfogadás már ezen az új dokumentumon/builden történt, nem diagnosztikai kézi cache-feltöltéssel. |
| Meglévő saját valid.png kártya viewportba görgetése. | **PASS:** a komponens önállóan thumbnail-url kérést indított,512×384 image complete=true; a sérült testvér külön FAILED állapotban maradt. |
| Új browser.png választása → Feltöltés indítása → ACTIVE confirm/job → kész thumbnail → automatikus galériafrissítés. | **PASS:** UI1/1 sikeres, három saját kártya; browser.png és valid.png két valóban betöltött512×384 thumbnail, eredeti listafrissítési gomb nélkül. Az upload üzenete már a feldolgozási állapot galériában követését írja. |
| Browser.png nagy előnézet, Escape, fókusz. | **PASS:** az eredeti1024×768-as kép teljesen betöltött, miközben a két kártyakép512×384 maradt. Anonymous/no-referrer képek; Escape bezárta a dialogot és a fókusz a browser.png nyitógombjára került. Resource timing összesen2 thumbnail-url és1 original-preview kérést mutatott. |
| Valódi HTTP/DB/MinIO ellenőrzés a friss A/B fiókon. | **PASS a megismételt esetekben:** worker nélkül tartós QUEUED, érvényes WebP és teljes GET/hash; sérült PNG permanent FAILED/409retry, idegen API-k404/anonymous status401. Quota17316B mellett BLOCKED_QUOTA, második original init409; keretemelés után párhuzamos retry202/200, egy result, successful replay200. |
| Browser fiókcsere B-re és kijelentkezés. | **PASS:** B-n egyetlen quota.png kártya, A három fájlja nincs jelen; a tényleges kijelentkezés a login oldalra vitt, képek nélkül. |
| DB/storage végső összevetés. | **PASS:** A3original/2READY/5objektum, used35645B; B1original/1READY/2objektum, used17802B. Mindkettő reserved0; teljes prefix-lista/HEAD/GET/SHA egyezés. B kerete vissza1GiB. |

A backend-próbák egy része a frontend javítását megelőző alapállapotban futott; backendkód/image változatlan, a friss UI-feltöltés DB/storage ellenőrzése már a javított frontend után történt. Hard restartot és két worker versenyét **nem ismételtem meg** a frontend-javítás miatt: a korábbi, alább megőrzött mérés érvényes határa marad. Továbbra is nyitott a >20 elemes browserlapozás, valódi hidden/unmount hálózati abort, más recovery-pontok/élő régi worker, bizonytalan cleanup/proof, OOM és külső UAT. A backend quota/R-invariánsok nem változtak.

![4. ábra – Javított galéria: kész thumbnail és elkülönített sérült kép](../assets/screenshots/thumbnail-gallery-fixed-2026-10-31.png)

*4. ábra: a frissen feltöltött browser.png valódi kártyaképe, mellette a sérült eredeti elkülönített hibás feldolgozási állapota.*

![5. ábra – A javított galéria mellett továbbra is az eredeti nyílik meg](../assets/screenshots/thumbnail-preview-fixed-2026-10-31.png)

*5. ábra: browser.png nagy előnézete az eredeti1024×768 képből. A kártyák512×384 thumbnailt használnak.*



## Első thumbnail-folyamat: valódi helyi ellenőrzés – 2026-10-31

**Összeredmény: NEM ELFOGADOTT.** A backend-folyamat, a tartós job, a sérült kép elkülönítése, a külön retry, a STORED restart recovery, a duplikációvédelem és a kvóta a végrehajtott esetekben sikeres. A galéria kártyáján a kész thumbnail **nem jelenik meg (TH-01)**, ezért a teljes feltöltés → galéria acceptance nem zárható le. Ez fejlesztői technikai ellenőrzés, nem külső UAT.

**Tesztelt verzió:** `46eb5b0000bf86fc3d66e5064452a2159cd085d1` (`feature/gallery-thumbnails`, a #40–43 lánccal). A report későbbi dokumentációs commitja nem a tesztelt alkalmazásverzió. Helyi eltérés: korábbról megőrzött egyetlen README-sor, runtime-forrás nem módosult.

**Idő/környezet:** 2026-10-31, HTTP/DB/storage próbák14:29–14:38 UTC (15:29–15:38 Budapest), ezt követően böngészős megfigyelés. WSL Bash/Linux Node22.23.2/npm10.9.8; Docker Desktop Windows CLI, Server26.1.1/Linux containers; PostgreSQL17.9, MinIO helyi image, Sharp0.35.5/libvips8.18.7. Az aktuális root Compose teljes build/indítás `up -d --build --wait` sikeres, migrációk és minio-init exit0, backend/frontend/postgres/minio healthy, worker running. Worker tényleges containerkorlát:512MiB memória/swap,1CPU,64pids; **OOM/limit-kikényszerítési kísérlet nem történt**. Backend/worker image: `sha256:e2a70f893f70ca0d07f6397b639f24544ad61d5df693f322e65ca0d7e43a020c`.

A Node REPL alapú in-app/Windows UI-vezérlés sandboxCwd-hibával, a külön Playwright hiányzó Linux Chrome miatt nem indult. Végül **Windows Chrome156.0.8078.74 headless**, külön átmeneti profil és egyszeri natív CDP/PowerShell/Node parancsok szolgálták a tényleges DOM/kép/feltöltés próbát. Nem települt új integration/e2e framework vagy böngésző. A browser a külön létrehozott A tesztfiók API-loginból származó HttpOnly munkamenetével indult; regisztráció/login UI nem része ennek a próbának. A fájlválasztó és a „Feltöltés indítása” a valódi felületi upload-utat használta.

**Bemenetek:** kizárólag új, szintetikus A/B fiók és képek; meglévő felhasználói adat, volume és foglalás nem lett törölve/resetelve. A/B `displayName=Thumbnail runtime A/B`, létrehozás14:29 UTC; normál keret1GiB. A fájlok SHA-256-ja, időbélyeges megfigyelések, migrációk és audit-countok a [titokmentes mérési artefaktban](../assets/evidence/thumbnail-runtime-2026-10-31.json) vannak. Cookie, jelszó, storage key és presigned URL nem került az artefaktba.

| Fájl / fiók | Tényleges bemenet |
|---|---|
| valid.png, duplicate.png, browser.png / A; quota.png / B |1024×768 RGBA PNG, Sharp create background(40,120,210,alpha0.6), egyenként17316B. A browser.png a valódi UI-n keresztül ment fel. |
| corrupt.png / A | A fenti PNG első41 bájtja; a magic-header felismerhető, de a kép nem dekódolható. |
| restart.png / A |3000×3000 RGB PNG, xorshift32 seed123456789 zaj, PNG compressionLevel1;28520588B. |

### Végrehajtott lépések és tényleges eredmény

| Próba / lépések | Tényleges eredmény |
|---|---|
| **T-TH-01: tartós confirm.** Worker stop; A init → create-only MinIO PUT → confirm; azonnali DB/status olvasás; worker indítás. | **PASS backend:** ACTIVE eredeti és QUEUED job már worker nélkül megvan. Utána RUNNING/PREPARING → SUCCEEDED/PUBLISHED, egy attempt/READY eredmény. A confirm nem várta meg a processort. |
| **T-TH-02: bájtok és read URL.** DB-result → S3 HEAD/teljes GET → SHA-256 és Sharp metadata; thumbnail-url és original-preview GET. | **PASS:** kicsi PNG-kből486B,512×384 WebP; restart képből58552B,512×512 WebP. HEAD MIME/méret, teljes tartalomhash és DB egyezett; inline read URL200, az eredeti GET SHA-256-ja egyezett a bemenettel. Kiadáskor kb.59–60s TTL;63s várás után a korábbi thumbnail URL ténylegesen403. |
| **T-TH-03: sérült kép.**41B PNG normál init/PUT/confirm; worker és külön retry. | **PASS:** eredeti ACTIVE, job FAILED/PROCESSOR_INPUT_INVALID, retryable=false, egy RELEASED/R0 attempt, nulla derived eredmény. Kézi retry409; original-preview jogosultság továbbra200. A sérült eredeti dekódolhatóságát ez nem állítja. Másik jó kép továbbra elérhető. |
| **T-TH-04: kvóta és külön retry.** Kizárólag az új B tesztfiók limitjét admin fixture-ként17316B-ra állítottam; quota.png feltöltés/confirm, majd új upload init. Limit vissza1GiB, két párhuzamos processing retry expectedRevision0; siker után replay1. | **PASS:** original used17316B/reserved0, thumbnail BLOCKED_QUOTA/DERIVED_QUOTA_EXCEEDED, nincs derived objektum. Új original init409. Két retry válasza202/200, mindkettő revision1; második generálási attempt után egy READY result, used17802B/reserved0, két objektum. SUCCEEDED replay200 no-op. A limitmódosítás teszt-fixture, nem megvalósított felhasználói kvóta-API. |
| **T-TH-05: duplikált kézbesítés/konkurens workerek.** Második valódi worker `compose run -d --no-deps --name cloudvault-thumbnail-verification-second thumbnail-worker`; friss kép és négy párhuzamos confirm-replay; ismételt poll és successful retry. | **PASS:** négy200 confirm, egy logikai job, egy generálási attempt, egy result; az A used35645B/öt objektum két egymást követő inventoryban változatlan. Sikeres retry200. Második konténer stop/rm megtörtént, volume-t nem töröltem. Ez nem fizikailag minden PUT-kérés megszámlálása. |
| **T-TH-06: valódi hard restart STORED ablakban.** Worker stop, restart.png confirm; worker start; DB-phase figyelés, SIGKILL; az új processz indulása és lease lejáratának kivárása. | **PASS a ténylegesen elkapott STORED pontra:**14:32:11.958 UTC RUNNING/STORED, egy attempt; lease14:33:41.084-ig él. Újraindítás után81s hátralévő lease-nél nincs takeover/fence-váltás.14:33:08-kor a58552B reservation még él, nincs finalization.14:33:41.795-re SUCCEEDED/PUBLISHED: továbbra egy generálási attempt és ugyanaz a candidate, producerFence1, publication/jobFence2. Egy result/charge, reserved0; nincs új candidate. |
| **T-TH-07: graceful restart kész eredményekkel.** `compose stop -t 45 thumbnail-worker`, majd `compose up -d thumbnail-worker`; előtte/utána DB/storage inventory. | **PASS az idle/completed esetre:** A used28614785B, hét objektum változatlan. Fizikai írás közbeni graceful abort/drain nem volt megfigyelve. |
| **T-TH-08: másik felhasználó/session.** B cookie-val A original-preview/thumbnail-url/status/retry; B kezdeti lista; B saját+idegen vegyes status batch; anonymous status. | **PASS:** négy idegen művelet404, kezdeti B lista üres, vegyes batch egészében404 részadat nélkül, anonymous status401. A sikeres status explicit11 mezős, nincs storage key. Ez nem az összes endpoint anonim/minden állapot kombinációjának runtime-tesztje. |
| **T-TH-09: valódi browser upload/galéria.** A tesztprofil file chooser browser.png → „Feltöltés indítása”, leállított worker; automatikus listafrissítés; kártya viewportba görgetése; worker start és status. | **RÉSZBEN PASS / elfogadás FAIL:** UI1/1 sikeres és öt kártya; DB ACTIVE/job, majd kész WebP. Várakozó, majd „Kiskép elkészült” szöveg látszik. **Thumbnail URL-kérés0, kártya img0**, manuális listafrissítés után is. Ez TH-01; az elkészült thumbnail backendbeli megléte nem bizonyítja megjelenítését. |
| **T-TH-10: nagy eredeti.** browser.png „Nagy előnézet” gomb; modal és kép teljes betöltése. | **PASS:** dialog open, eredeti kép naturalWidth1024/naturalHeight768, complete=true, crossorigin=anonymous, referrer=no-referrer; egy original-preview kérés, thumbnail-kérés továbbra0. Bezárás gomb működik. Escape/fókusz és thumbnail-image-error retry ebben a böngészős próbában nincs igazolva. |

### Záró DB/storage elszámolás

A DB file/result/attempt sorokat tulajdonos szerint hasonlítottam a MinIO `originals/<owner>/` és `derived/<owner>/` prefixeinek teljes listájához, valamint a tényleges HEAD/GET adatokhoz. A használt bájtok az ACTIVE eredetik + READY resultok összege, a foglalás az élő pending/attempt foglalások összege; nem csak UI-sikert ellenőriztem. Minden felsorolt objektumhoz volt elszámolt DB-azonosság. A két szintetikus fiókhoz összesen6 UPLOAD_CONFIRMED és5 PROCESSING_SUCCEEDED audit esemény tartozik.

| Fiók | ACTIVE original | READY result | Storage objektum | Object bytes = DB used | DB reserved |
|---|---:|---:|---:|---:|---:|
| A |5|4|9|28632587|0|
| B |1|1|2|17802|0|

A szintetikus adatok bizonyítékként megmaradtak; B limitje vissza1GiB. Az alkalmazás/PostgreSQL/MinIO és az első worker futva maradt; az ideiglenes második worker eltávolítva. A külön headless böngésző bezárva; tesztprofilja és a hozzáférést tartalmazó ideiglenes fájlok eltávolítva. Nincs repository/runtime kódjavítás és nincs új integration/e2e framework; a docs-változáshoz külön unit/build ismétlés nem szükséges.

### Talált hibák és nyitott kapuk

- **TH-01 – blokkoló galériahiba:** kész result + látható kártya mellett0 thumbnail-url kérés és0 kártyakép, manuális refresh után is. Javítás és ugyanezen verzióazonosított browser/DB/storage próba megismétlése szükséges. A gyökérok nincs igazolva; nem szűkítettem találgatással watcher/queue hibára.
- **TH-02 – hibás felületi szöveg:** sikeres upload után a UI még „Képfeldolgozás még nem érhető el.” üzenetet ad. A működő backenddel ellentmondásos; javításra vár.
- [ ] PREPARING/R0, WRITE_PENDING/PUT előtti és bizonytalan írás közbeni hard-stop pontok külön elkapása; ezekre a STORED-recovery eredménye nem általánosítható.
- [ ] Még élő régi worker késői eredménye új lease mellett; a SIGKILL-es próba nem ilyen versenyhelyzet.
- [ ] Hiányzó/sérült derived candidate recovery, closure-proof/cleanup és pozitív R-release; a mostani adapter proofkorlátja változatlan. A normál, igazolt STORED-adoption nem cleanup-release.
- [ ] Valódi thumbnail-image-error retry, >20 képes lapozás/polling-limit, rejtett lap/oldalelhagyás tényleges abortja, Escape/fókusz, processor-retry UI és külső UAT.
- [ ] OOM/CPU/pids limit kikényszerítési kísérlet, orientáció/animáció és EXIF-et tartalmazó bemenet; nem részei a mostani mérésnek.

### Képi bizonyíték

![1. ábra – Várakozó friss feltöltés és kész eredményű másik kártya](../assets/screenshots/thumbnail-waiting-2026-10-31.png)

*1. ábra: worker nélkül a browser.png „Kisképre várakozik”; a restart.png backendben kész, de a kártyaképe már itt is hiányzik.*

![2. ábra – Kész státusz, hiányzó thumbnail-képek](../assets/screenshots/thumbnail-gallery-defect-2026-10-31.png)

*2. ábra: mindkét látható kártyán „Kiskép elkészült”, mégsem jelenik meg kép; a network resource számláló0 thumbnail-url kérést igazolt.*

![3. ábra – A teljes eredeti megnyílik a nagy előnézetben](../assets/screenshots/thumbnail-original-preview-2026-10-31.png)

*3. ábra: az eredeti1024×768-as szintetikus kép valóban betöltött a modalban; ez független a hibás kártyathumbnailtől.*



A következő korábbi szakaszok az akkori unit/tervezett manuális állapotot őrzik; az új runtime-eredmény csak a fenti konkrét próbákra és megszakítási pontra vonatkozik.

## Thumbnail a galériakártyán – 2026-10-31

**Verzió:** `feature/gallery-thumbnails`, a `3a5a086` processing API-ra építve. **Környezet:** WSL/Linux Node22.23.2/npm10.9.8, Vitest5/Vue3.5, SSR template, fake timer/visibility adapter és mockolt fetch. Szintetikus UUID/JSON/URL; nincs valódi kép/HTTP/DB/MinIO vagy böngészős renderpróba.

**Ellenőrzés:** az első összevont `npm test` backend1042/1042 +helper2/2 PASS; frontend394 PASS/8 FAIL, összesen402 eset. A hibák: az array-alapú it.each a tömböt több argumentumra bontotta; a disabled CSS-osztály tévesen disabled attribútumnak számított; az SSR-re fordított SFC nem volt custom rendererrel mountolható. A két tesztelvárás javítva, a lifecycle-próba helyett a valódi állapotkezelő és a komponens által használt page-visibility adapter izolált unitja fut. A három érintett suite célzott újrafutása36/36 PASS; összesítve **1446 egyedi eset igazolt,56 új unit/template**. Ez nem hibátlan első teljes futás állítása. Workspace typecheck és build PASS.

| Unit/template helyzet | Elvárt és tényleges eredmény |
|---|---|
| Processing kliens strict batch/order/version/mezők, safe error/timeout/abort | PASS: credentialed no-store JSON, nincs nyers providerhiba, Retry-After kezelve; külön thumbnail-url végpont. |
| Látható kártyák,20 ID maximum,10s globális spacing, lassú kérés és több batch | PASS: egy in-flight read, összevonás/fairness, nincs fájlonkénti időzítő vagy kérésáradat. |
| Terminális állapot és olvasási hiba | PASS: NOT_SCHEDULED/SUCCEEDED/FAILED/BLOCKED_QUOTA/CANCELLED nem pollol; hibás batch kézi státusz-retry-t vár,429-et nem kerül meg. |
| Rejtett lap, listaeltávolítás és dispose | PASS: abort, késői válasz eldobás, időzítő/listener-takarítás; visszatéréskor csak szükséges read folytatódik. Adapter/state-unit, nem valódi navigációs DOM-próba. |
| Processor-retry dupla kattintás, elveszett válasz,409, keret/siker | PASS: egyszerre egy mutáció, azonos revision marad elveszett válaszra, csak kézi mutáció-retry; siker/keret/futó job nem generálódik újra. |
| Thumbnail/original képforrás és külön hibák | PASS: kártya thumbnail-cache, modal original-cache; várakozó/futó/hibás szöveg és külön status/processor/image retry, az eredeti gomb engedélyezett marad. |
| Közös fizikai URL-sor és memória | PASS: összesen4 aktív thumbnail/original kérés; queued abort eltávolít, aktív abort csak settlement után ad slotot. Invalidált/régi reply nem állít vissza URL-t, nincs automatikus image-error hurok. |

### Kézi böngészős thumbnail-elfogadás – NYITOTT

Minden pontnál azonosított commit, dátum/környezet, nem érzékeny bemenet, lépések, tényleges eredmény és titokmentes bizonyíték szükséges. Network URL/cookie/signed query ne kerüljön képre vagy naplóba.

- [ ] Új, például1024×768 PNG/JPEG feltöltése: kártyán kész statikus WebP thumbnail (maximum512px), nagy előnézetben eredeti. Escape/fókusz-visszaadás működik.
- [ ] Külön tesztkörnyezetben worker megállításával várakozó állapot, visszaindítás után feldolgozás/kész eredmény. A túl gyorsan lefutó RUNNING állapot nem megfigyelt → nem jelölhető igazoltnak.
- [ ] Kontrollált retryable processorhiba/kvótablokkolás: külön processor-retry gomb, nincs original-újrafeltöltés; eredeti nagy előnézet elérhető. DB/result/object/usage nem duplázódik; sikeres eredmény nem indítható újra.
- [ ] Thumbnail letöltési hiba/lejárt hozzáférés: külön kézi kép-retry, nincs folyamatos URL-megújítás; eredeti megnyílik. Status-hiba mellett a már betöltött lista megmarad.
- [ ] Több kép/lapozás/görgetés: maximum20 ID/status kérés, egy in-flight, kezdések közt legalább10s; közös maximum4 thumbnail/original URL-kérés. Nincs duplikált kártya.
- [ ] Rejtett lap és oldalelhagyás: status fetch abort és nincs további polling; visszatéréskor megfelelő folytatás. Logout/fiókváltás után korábbi account státusza/URL-je nem kerül elő; localStorage/sessionStorage nem tartalmaz hozzáférést.



## Processing status, thumbnail URL és kézi retry API – 2026-10-31

**Verzió:** `feature/processing-api`, a `7444945` worker-commitjára építve. **Környezet:** WSL/Linux Node22.23.2/npm10.9.8, Jest30.5.2/Prisma7.10.1; valódi API/state-service, mutexes/rollbackes izolált Prisma-port, mockolt storage, szintetikus UUID/metadata és fake clock. Nincs valódi HTTP/DB/MinIO indítás.

**Futtatás:** az első root `npm test` 787 backend +346 frontend +2 helper esetet sikeresen futtatott, de négy backend-suite TypeScript-hibával megállt: a safe hibát dobó arrow helper miatt a retry visszatérési típusa undefined-ot is megengedett. Deklarált never-visszatérésű függvényre javítva. A négy érintett suite stabil forráson célzott újrafutása **255/255 PASS,43.929s** (`processing-api`, `processing-http`, `file-preview`, `file-list`). Együtt **1390 egyedi teszteset igazolt**, ebből103 új (96 API/HTTP-unit,7 TTL-config). Ez külön futások összesítése, nem hibátlan teljes első kör állítása. Workspace typecheck és build PASS. Compose config --quiet,139 helyi dokumentumútvonal, credential- és diff-ellenőrzés PASS; konténer nem indult.

| Ellenőrzött unitcsoport | Elvárt és tényleges eredmény |
|---|---|
| Session/Origin route-guardok, strict JSON/body/query/UUID és batchhatár | PASS: meglévő session-guard, explicit Origin a POST-okon, 1–20 distinct canonical UUID; extra mező/duplikáció/coercion elutasítva. |
| Mindhárom API ownership/ACTIVE/MIME/current-version/build/source | PASS: idegen/hiányzó/pending/törölt404, saját unsupported415; az egész batch meghiúsul, nincs ID-részlet vagy részválasz. |
| Status projection, sorrend, csak publikált eredmény és cleanup warning | PASS: explicit safe mezők, nincs key/hash/owner/lease/URL, nincs scheduling vagy kvótamutáció; ismeretlen belső hibakód maszkolva. |
| Thumbnail HEAD, fixed inline/WebP, TTL és signing utáni újraellenőrzés | PASS: méret/MIME/READY/source/ownership eltérés vagy hibás/lejárt access nem adható vissza, nincs original-fallback vagy regenerálás. |
| Külön 60/60/10 perces user budget és bounded4096 identity map | PASS: független ablakok, másik user kerete külön, Retry-After és lejárat/kapacitás kezelve. |
| Valódi retry-CAS párhuzamos/lost-response és SUCCEEDED replay | PASS: egy202 nyertes, replay200, jövőbeli revision409; sikeres eredmény, régi reservation és attempt nem resetelődik. |
| Retry-keret, végleges hiba, restore és ellenőrzések közti állapotváltozás | PASS: két kézi ciklus/összesen9 generálás, nem retryable/futó/job nélküli állapot409; törlés/owner-váltás404. |
| Eredeti-preview és fájllista | PASS: meglévő regressziós suite-ok; szerződésük és frontendjük változatlan. |

### Valódi processing HTTP/DB/storage elfogadás – NYITOTT

Minden pontnál rögzítendő a tesztelt commit, dátum, környezet, szintetikus bemenet, lépések, elvárt/tényleges eredmény és titokmentes bizonyíték. Kiadott URL, cookie vagy storage key ne szerepeljen képen/naplóban.

- [ ] Friss PNG/JPEG feltöltés és ACTIVE confirm után saját cookie + pontos Origin mellett batch status; worker végén SUCCEEDED + WebP eredménymetaadat. Régi job nélküli kép NOT_SCHEDULED, nincs backfill.
- [ ] Másik user/hiányzó/pending/törölt fájl mindhárom API-n404; vegyes batch egészében404; session nélkül401. Saját unsupported kép415, nem kész thumbnail409.
- [ ] Kész thumbnail-url200: fixed inline thumbnail.webp/image/webp, valós képbájtok és legfeljebb konfigurált TTL. Lejárat után régi URL nem használható; eredeti-preview és lista továbbra működik.
- [ ] Kontrollált, külön tesztkörnyezetben előidézett retryable hiba vagy BLOCKED_QUOTA után azonos revision párhuzamos/elveszett válaszú retry-ja: egy202, replay200; DB-ben nincs duplikált result/usage. Sikeres job retry-ja200 no-op; jövőbeli revision és kimerült keret409.
- [ ] Valódi DB/storage hiba safe503; request ID/no-store és rate-limit429/Retry-After. Nincs raw provideradat. A worker restart/cgroup/OOM kapui az alábbi külön listában változatlanul nyitottak.






## Thumbnail-worker és fenced recovery – 2026-10-31

**Verzió:** `feature/thumbnail-worker`, a `728d276` confirm-hookra építve. **Környezet:** WSL/Linux Node22.23.2/npm10.9.8, Prisma7.10.1/Jest30.5.2, Sharp0.35.5 kis szintetikus PNG/WebP fixture előállításához. A worker/state/publication valódi application-service, de a DB/storage portok izolált double-ok, a processor mockolt. A korábbi külön processor-suite végzi a valódi native-dekódolás unitvizsgálatát.

**Első ellenőrzés:** root npm testben915 backend eset és346 frontend,2 helper PASS; az új recovery-suite mockjának TypeScript tuple-hibája miatt az egész parancs nem volt sikeres. Ezt fixture-típusjavítás követte. A célzott worker+recovery újrafutás42 PASS; a záróreview további cancel/restore és két-claim közti lease-race regressziója után a stabil végső célzott futás44/44 PASS (33.115s:24 recovery+20 worker). A módosult backend typecheck és build stabil forráson PASS; frontend typecheck/build korábban PASS. Összesített, külön futásokból igazolt helyi lefedés1287 egyedi eset (939 backend+346frontend+2helper),50 új unit; ez nem külön új teljes helyi futtatás. Az átfedő signature-változtatás miatt a backend build stabil forráson ismétlendő; az érintetlen frontend typecheck/build PASS. Ez nem egy hibátlan teljes helyi futás állítása.

| Unit-szituáció | Elvárt eredmény / ellenőrzési határ |
|---|---|
| Két worker és több egymásra hívott poll | Egy current claim/physical decoder-slot, egy PUT/result/charge/audit; nem memóriabeli flag a processzek közti jogosultság. |
| Régi worker decode-ja lease-takeover után fejeződik be | Késői eredmény nem publikál, nem ír második objektumot. |
| Heartbeat, megújítási hiba,60s attempt timeout, shutdown közbeni fizikai PUT | Abort, slot/drain megvárása; nincs új job I/O/drain közben, unknownR megmarad. |
| PREPARING crash, reservation commit/PUT előtt, WRITE_PENDING és STORED recovery | R0 lezárható; érvényes teljes candidate új fence alatt új PUT/R nélkül véglegesíthető; hiánynál régi R megmarad és új attempt sajátR-t igényel. |
| Sérült candidate hash/header, eltérő forrás, átmeneti derived-read hiba | Invalid candidate nem publikálható; transient probe ugyanazzal az R-rel retry, source-változás terminális. |
| Recovery publication DB-lépésenkénti rollback/lost-ack, exhausted generation budget | Egy result/charge; új recovery-fence nem módosít producerfence-et vagy total countot; valid candidate budgetvégén is véglegesíthető. |
| Két recovery/generation claim közti lease-expiry | Generation fallback nem retire-olhat adoptálható candidate-et; következő poll recovery. |
|3probe/ciklus és crash-only ismétlés,5s/30s, source delete/restore | Tartós keretek restartkor is; cleanup-blockolt candidate nem éled újra, restore explicit keretes retry. |
| Bounded derived adapterread, key/type/size/truncated/preabort | Maximum512KiB/10s conditionalread; változatlan unproven closure, nincs DELETE vagy pozitívR-release. |
| Compose config --quiet | **PASS**. Ez csak konfigurációvalidálás, nem image startup/cgroup/OOM vagy működő DB/storage bizonyíték. |

**Dokumentum- és konfigurációellenőrzés:**73 helyi link, dokumentumazonosságok, credential-scan, diff-check, container-entrypoint syntax és Compose config PASS. Alkalmazás/konténer indítás nem történt. A dokumentumszerkesztés két téves teljes másolását a diff alapján javítottuk.

### Valódi restart-próba – NYITOTT, nem végrehajtott

Minden sorhoz rögzítendő: commit/image, dátum, OS/Docker-verzió, szintetikus bemenetek, lépések, elvárt/tényleges DB+storage állapot és bizonyíték. Személyes médiát ne használj. A galéria még eredeti képet mutat, ezért a UI-siker önmagában nem thumbnail-evidence.

- [ ] Teljes Compose build/start: thumbnail-worker fut, backend elérhető; a worker cgroup512MiB/swap plafon,1CPU/64pids ténylegesen érvényes. A config PASS nem pipálja ki ezt.
- [ ] Új kis képköteg confirm után job QUEUED→RUNNING→SUCCEEDED; fájlonként egy DerivedObject, helyes hash/geometria/object-count és used/reserved. Régi job nélküli képekhez nem indul backfill.
- [ ] Graceful `docker compose stop -t 45 thumbnail-worker`, majd `docker compose up -d thumbnail-worker`: abort/drain után a poolok zárulnak, a már kész munka nem ismétlődik.
- [ ] Kontrollált hard stop: `docker compose kill -s SIGKILL thumbnail-worker`, majd `docker compose up -d thumbnail-worker`. Nem lejárt90s lease-t az új processz nem veszi át; lejárat után előrehalad.
- [ ] A PREPARING/R0, WRITE_PENDING/PUT előtti, sikeres PUT de DB-finalize előtti és STORED ablakot **ténylegesen megfigyelve** ismételt hard stop. Nem sikerült elkapni a fázist → marad NYITOTT. Meglevő jó candidate új publicationFence alatt adoptálható, nincs új PUT/charge; hiány/uncertain állapotnál régiR marad.
- [ ] Két workerreplika mellett egy logikai result és egyszeri charge; késői régi worker nem publikál. Konténerenként egy decoder-slot; összesített párhuzam a replikaszámmal nő.
- [ ] Storage/DB kiesés és helyreállás, korrupt kép és tényleges erőforrás/OOM eset: tartós keretek/backoff, eredeti továbbra ACTIVE; nincs nyers hiba/URL/key a logban.
- [ ] Végül a DB job/attempt/result/számlálók és MinIO objektumok tényleges egyeztetése: published bytes egyszerused, uncertain candidate-ek reserved. Ne nullázz fence-et/számlálót/proofot és ne törölj kötetet a próba sikeresnek láttatásához.

**Nyitott további kapuk:** provider write-closure és pozitívR fizikai cleanup-release; thumbnail/status/retry API és galéria-integráció. A fenti unitok és a korábbi SQL-schema verifier ezeket nem igazolják.


## Confirm → tartós thumbnail-job – 2026-10-31

**Verzió:** `feature/confirm-thumbnail-job`, alap `905abea` (merge-elt #37/#38/#39). **Környezet:** WSL/Linux, Node22.23.2/npm10.9.8, Jest30.5.2/Prisma7.10.1. Bemenet szintetikus1×1 PNG és JPEG/GIF/WebP signature-fixture; fake clock a korábbi2026-10-24-i upload-deadline körül, mockolt Prisma/storage portok. Nincs valódi DB/storage/worker indítás.

**Egyetlen összevont ellenőrzési kör:** `npm test` **1237 PASS** =889 backend (20suite)+346 frontend (16file)+2 container helper; backend172.989s,frontend4.05s. Az upload-confirm suite28 új unitot tartalmaz; külön előzetes célzott futás nem indult. `npm run typecheck` és `npm run build` mindkét workspace-re PASS (Prisma generation, Nest/Vite build).50 helyi link, credential-/diff-ellenőrzés és a README-edit megőrzése PASS.

| Lépés / bemenet | Elvárt és tényleges eredmény |
|---|---|
| Friss pending, támogatott kép → confirm | ACTIVE + receipt FINALIZED + reserved−B/used+B + UPLOAD_CONFIRMED audit + egy QUEUED thumbnail@1.0.0 közös commit: PASS. Csak két transaction (előolvasás és confirm), nincs nested enqueue-commit. |
| File/receipt/counter/job/audit bármely írása hibás, majd egészséges retry | Teljes rollback: pending/open/R=B/used0/job0/audit0; retry pontosan egy job/charge/audit: PASS. |
| Job mentése után átlépett confirmBy | Aktiválás, job és accounting együtt rollback, stabil lejárt receipt: PASS. |
| Három párhuzamos confirm és további replay | Egy job/verzió, egy charge/audit, minden siker ACTIVE: PASS a mutexes unit double-ban. |
| Commit utáni válasz elvész, új ConfirmService példány kér újra | ACTIVE+job tartósan a közös DB-double-ban; replay ugyanazt adja, új job/HEAD/charge nélkül: PASS. Ez nem tényleges processzkilövés. |
| Job FAILED / dekóderhibát dobna; ACTIVE replay | Eredeti ACTIVE és számlálók megmaradnak, jobhibát nem reseteli; process-hívás nincs: PASS. |
| Legacy ACTIVE job/receipt nélkül, régi lejárt confirmBy |200 no-op, nem backfill, nem konzultál jobtáblával/storage-dzsal: PASS. |
| Soft-deleted/expired/rejected/missing-object/invalid-content | Nincs új job vagy used-charge; pending foglalása megmarad: PASS. |
| JPEG/PNG/WebP/GIF és40MiB szabályos upload | QUEUED job; decoder32MiB-limit nem az eredeti confirm hibája, derived reservation még nincs: PASS. |
| Helper nem ACTIVE/törölt/nem kép/MIME-eltérő/null detektálás mellett | Nem ütemez; azonos meglévő logikai jobnál ugyanaz az id, nincs reset/duplikáció: PASS. |
| FilesModule state-factory és közös descriptor | Azonos processor-verzió/fingerprint; nincs automatikus decoder/processing worker provider: PASS. |

**Bizonyítékhatár:** a portok/mutex/rollback/lost-ack unitok nem igazolják a PostgreSQL izolációját, storage együttműködését vagy valódi crash-restartot. A tartósságot az implementáció egyetlen DB-tranzakcióra és meglévő unique/FK korlátokra alapozza. Valódi DB/MinIO/restart és a worker indítása külön kapu; régi képek batch backfillje nem futott. Nincs új séma/migráció, dependency, endpoint, frontend vagy CI-változás. A helyi README-edit megmaradt.


## Explicit processing jobok és derived elszámolás – 2026-10-30

**Verzió:** `feature/processing-state-service`, alap `fff8d19` (#37 tiszta processorra építve). **Környezet:** WSL Bash/Linux x64, Node22.23.2/npm10.9.8, Prisma7.10.1/Jest30.5.2; a már telepített Sharp0.35.5 kizárólag kis szintetikus WebP-fixture előállításához. A tesztportok in-memory Prisma/transaction- és storage-double-ok, valódi szerver vagy worker nélkül.

| Ellenőrzés / lépések | Elvárt és tényleges eredmény |
|---|---|
| `npm run test --workspace backend -- --runTestsByPath test/processing-state.spec.ts` | **PASS:53/53**,22.318s; tartós állapotgép izolált Prisma-porton. |
| `npm run test --workspace backend -- --runTestsByPath test/processing-publication.spec.ts` | **PASS:40/40**,28.852s;35 publisher-boundary és5 tényleges state+publisher kooperációs unit, külső I/O nélkül. |
| `npm test` | **PASS:1209** =861 backend (20suite)+346 frontend (16file)+2 container helper. Backend105.420s, frontend3.36s. |
| `npm run typecheck`, `npm run build` | **PASS**: Prisma generation, backend/frontend typecheck és Nest/Vite build. Nincs alkalmazásindítás/migrációdeploy. |
| Ugyanaz a saját ACTIVE eredeti/version több párhuzamos create/claim hívással | Egy logikai job/aktuális claim; owner, MIME/config/source/build eltérés elutasított; User→File→Job→Attempt locksorrend és DB-clock: PASS. |
| ExactR reservation replay, kvótahatár/+1, két job közös userkvótán és meglévő upload-foglalás mellett | Egy reservation, csak első commit PUT-jog; used+reserved+R korlát; BLOCKED_QUOTA nem ír/nem pollol: PASS. |
| Két publisher/finalize egyszerre, state-replay; result/attempt/job/user/audit minden írásánál DB-fault | Egy nyertes/result/charge/audit; hiba minden részét rollbackeli: PASS. A fixture mutex és rollback, nem PostgreSQL izolációs bizonyíték. |
| PUT létrehozza az objektum-double-t, majd elvész a válasz; következő attempt saját candidate-et publikál | Régi candidate R foglalása megmarad, új winner saját R-t used-ba könyvel;2 fizikai object-double,1 result,régi reserved+új used összeg helyes: PASS. |
| Finalize audit-DB-hiba, majd ismétlés | STORED candidate és R megmarad, result/used/audit rollback; ismétlés új PUT nélkül egyszer véglegesít: PASS. |
| Reservation/finalization commit sikerül, válasz elvész | Reservation után nincs vak PUT-jog (`pending`); finalization után ugyanaz a tartós winner no-op; nincs duplaírás/charge: PASS. |
| Hibás receipt/hash/size/MIME/ETag/HEAD, abort és failure-mentés DB-hibája | Safe kód, nincs raw provideradat, DELETE vagy pozitív R-release; fallback WRITE_PENDING foglalás megmarad: PASS. |
| Lease-expiry/heartbeat/commit közbeni lejárat, stale fence, mutable Claim/candidate átírása await közben | Régi jog nem éled újra, DB-óra dönt, elkülönített snapshotból történik a művelet: PASS. |
|5s/30s retry,3/ciklus9teljes claim,2kézi ciklus; expectedRetryRevision replay/future/concurrent | Korlátos monoton számlálók, ugyanaz a retry elveszett válasz és későbbi FAILED után sem költ új ciklust; SUCCEEDED no-op: PASS. |
| Cancel/restore és cleanup published/uncertain attempten | Inaktív parent CANCELLED, régi token invalid; restore explicit retry; R0 PREPARING zárható, pozitív R CLEANUP_BLOCKED, winner nem törölhető/charge nem vonható vissza: PASS. |

**Review/javítás:** a service belépéskor másolja/freeze-eli a Claim és candidate primitív mezőit; első review ezt hiányolta. A retry required expectedRetryRevision CAS/replay-t kapott; SOURCE_NOT_ACTIVE tényleges inaktív forrást igényel és CANCELLED-et képez. Publisherben csak ismert forráshiba kerül explicit fail-re, ismeretlen DB-commit nem kompenzálható. Mindegyik végső regresszió sikeres. Az első tesztfixture Jest-realm miatti Date-instanceof eltérését javítottuk; termékkódot nem lazítottunk a fixture kedvéért.

**Dokumentáció/biztonság:**55 helyi dokumentumlink és módosított fájl/frontend-bundle credential-scan PASS (secretértékek kiírása nélkül); `git diff --check` PASS. A README meglévő szerzői helyi módosítását a feladat nem érinti.

**Nyitott:** valódi PostgreSQL-lock/konkurencia/rollback és MinIO/S3 receipt/HEAD/conditional-write együttműködés; worker, automatikus confirm-hook, API/galéria-thumbnail, cgroup/OOM/restart. Full-read candidate adoption, hiteles provider write-closure és pozitív R fizikai cleanup-release még nincs. Az in-memory object-/DB-double állapotai nem valós infrastruktúra-evidence. A meglévő régi75 SQL-constraint eset nem ennek a service-nek a futási bizonyítéka. Nincs új migráció, függőség, integration/e2e keretrendszer vagy CI-módosítás.


## Tiszta thumbnail processor – 2026-10-29

**Verzió:** `feature/thumbnail-processor`, alap `899077b` (#35/#36 merge után), ennek a PR-nek a forrása. **Környezet:** WSL Bash/Linux x64, Node22.23.2/npm10.9.8, Sharp0.35.5/libvips8.18.7/libwebp1.6.0. Bemenetek futáskor előállított kis szintetikus képek; nincs személyes média, DB/storage vagy új integration/e2e suite.

| Ellenőrzés/lépés | Elvárt és tényleges eredmény |
|---|---|
| `npm run test --workspace backend -- --runTestsByPath test/thumbnail-boundary.spec.ts test/thumbnail-processor.spec.ts test/webp-output.spec.ts` | **PASS:107/107** (42 decoder,17 process-boundary,48 WebP-header),52.537s. Tényleges output újra-dekódolva; formátum/geometria/pixel/hash ellenőrzött. |
| `npm test` | **PASS:1116** =2 container helper +768 backend (18 suite) +346 frontend (16 file). Backend100.332s, frontend5.05s. |
| `npm run typecheck`, `npm run build` | **PASS**, Prisma generation és mindkét workspace. |
| Buildelt `backend/dist` explicit processorhívása16×8 RGBA PNG-vel, output Sharp-decode | **PASS**: CJS child és JSON policy a buildben,16×8 alpha WebP. Nem HTTP/worker vagy container-runtime próba. |
| JPEG/PNG/WebP/GIF; EXIF6/2, alpha, kicsi/nagy geometria, EXIF/ICC/XMP | Statikus WebP<=512×512, nincs felnagyítás, orientáció/tükrözés és metadata-strip: PASS. |
| GIF/WebP/APNG frame0, külön poster/default APNG | Első frame pixeladata; külön posteres változat safe UNSUPPORTED: PASS. Ez ismert v1 korlát. |
| Sérült/truncated/mismatch/unknown/path-like input,32MiB/40Mpixel/20000dim határ | Safe elutasítás; nincs tárolás/könyvelés: PASS. Nagy dimenzióhoz kis headerfixture, nem óriási raster. |
| Snapshot, immutable manifest, child args/env, abort/time/deadline/protocol overflow | Safe kódok, bounded IPC, SIGKILL után close-ra vár; foglalt példány elutasít: PASS izolált fake-child esetekben. Nem natív OOM/OS-sandbox bizonyíték. |
| Független WebP RIFF/VP8/VP8L/alpha/geometria/hash/protokoll vizsgálat | Valódi RGB/RGBA WebP elfogadott; metadata/animation/üres vagy hamis header/hibás méret elutasított: PASS. Nem második teljes pixeldekóder. |

**Review:** backend/security független ellenőrzés után a szülő saját WebP-header vizsgálatot kapott; az eredeti üres RIFF elfogadási rés regresszióval javítva. Az APNG default-raster és first-animation-frame eltérése valós fixture-rel igazolt; a külön posteres változat elutasítása explicit ADR-policy. A kezdeti stale fixture/matcher assertionök a végső107-es futás előtt javítva.

**Dokumentáció/biztonság:**78 helyi dokumentumlink, módosított fájlok és frontend-bundle rejtett credential-scan, `git diff --check`: PASS.

**Nyitott:** worker/cgroup memory/CPU/pids/OOM és restart; Debian natív runtime; job/DB/storage/kvóta/publikálás/recovery; HTTP/galéria thumbnail és user acceptance. A jelenlegi galéria változatlanul eredetit használ. Nincs automatikus indítás vagy tényleges derived output az objektumtárban.


## Thumbnail storage I/O adapter – 2026-10-29

**Verzió:** `feature/thumbnail-storage-io`, `06e4286` adatmodell után. **Környezet:** WSL Bash, Linux Node22.23.2/npm10.9.8, Jest és mockolt AWS SDK/Node Readable/fake timer. Nincs új dependency, Prisma/migráció, kvótakezelés, processor, worker vagy HTTP-végpont ebben az incrementben. A futó MinIO/application DB adatait a unitok nem érintették.

**Végrehajtott tesztek:** `npm test` **1009 PASS** =661 backend (15suite)+346 frontend+2 container helper. Az új storage-transfers.spec.ts **72 unitot** ad a korábbi937-hez. A fejlesztői célzott storage-futás127 PASS volt; a root review korai deadline-regresszióját tartalmazó külön új-suite69 PASS, majd további builder/source-allowlist regressziókkal a teljes futásban72 új eset PASS. A teljes workspace typecheck és build is PASS.

| Bemenet / unit ellenőrzés | Elvárt és tényleges eredmény |
|---|---|
| Original exact32MiB, kisebb configcap, plus-one/rossz numeric/head/ETag | Határ engedett, túlméret és hibás paraméter I/O előtt tiltott: PASS. |
| Full conditional Range/IfMatch;206/header/ETag/short/long/string/object response | Csak pontos bináris eredmény; fix buffer és minden kimeneten stream destroy: PASS. |
| Preabort, callerabort, stalled send/stream, késői body és monotonic deadline | Nincs preabort-I/O, teljes10s limit, késői read-body lezárul, timer/listener nem marad: PASS. |
| Derived exact512KiB/plus-one, input közbeni mutáció, SHA snapshot | Pontos méret, privát snapshot, checksum/body egyezik; hibás input nem ír: PASS. |
| Create-only PUT, no-store/WebP, HTTP200/ETag/checksum és409/412/503/403 | IfNoneMatch*, egy SDK-attempt, safe OBJECT_EXISTS/WRITE_CONFLICT/UNAVAILABLE; nincs retry/delete/release: PASS. |
| Canonical kulcs, végső newline/U+2028, source-MIME és derived-WebP, lifecycle | Hibás kulcs tiltott; upload/prefix/original-read derivedre tiltott; safe derived HEAD/delete/read-access; minden SDK-client egyszer zárul: PASS. |

**Review és javítás:** a JS regex `$` végső sortörés előtti illeszkedését teljes-string ellenőrzés zárja le, az original builderre is. A boundedOperation kezdeti deadline-ellenőrzése async wrapperbe került, így egy hosszú GC/scheduler szünetből eredő korai abort nem okoz figyeletlen cancellation-rejectiont. Mindkettő regresszióteszttel ellenőrzött; független review nem talált további blokkoló hibát.

**Bizonyítékhatár:** ezek SDK-command/stream unitok, nem valódi HTTP/MinIO/S3 conditional-write, checksum, socket abort vagy provider-hozzáférés bizonyítékok. ETag nem tartalomhash; a receipt SHA a snapshot hash-e. Teljes képvalidáció/ownership/current-fence és előzetesR reservation a későbbi meghívó feladata. A derived candidate teljes visszaolvasása/recovery-adoption még nincs ebben a portban. A writeClosureEvidence továbbra unproven; timeout/abort/409/412/hibás200-meta és fizikai DELETE önmagában nem jogosít kvóta-visszaadásra. A külön korábbi75 SQL-eset az adatmodell kísérlete, nem ennek a72 unitnak a része.


## Processor-adatmodell és migráció – 2026-10-29

**Verzió:** `feature/processing-data-model`, `6bfd746` szerződés után. **Környezet:** WSL Bash, Linux Node22.23.2/npm10.9.8, Prisma7.10.1 és eldobható PostgreSQL17.9 Docker-konténer. Az alkalmazás futó DB-je/volume-jai nem változtak. Csak a séma, új additív migráció, opt-in ellenőrző eszköz és dokumentáció készült; processor/worker/API nincs.

**Végrehajtott ellenőrzések:** Prisma validate és generate PASS; `npm run typecheck`, `npm test` (**937 PASS:589 backend+346 frontend+2 container helper**) és `npm run build` PASS. A `CLOUDVAULT_DOCKER_CLI='<helyi Windows Docker CLI>' node scripts/verify-processing-schema.mjs` külön, valódi PostgreSQL-en **75 constraint-esetet** ellenőrzött, ezek nem a937 unit részei és nem alkalmazás-integration/e2e tesztek.

| Kísérlet / bemenet | Elvárt és tényleges eredmény |
|---|---|
| Régi migrációk + szintetikus2user/4file, ACTIVE és PENDING8-byte foglalás, upload receipt/share/audit; új migrate deploy | Minden régi tábla rendezett teljes rekord-snapshotja és countere változatlan: PASS. Nincs backfill vagy jobindítás. |
| Új logikai job/result duplikálása, másik verzió és cross-owner/file/job/attempt/storageKey kombinációk | Duplicate tiltott, új verzió engedett, kevert ownership/key FK-val tiltott: PASS. |
| Hiányos NULL output/lease/proof/marker; rossz hash/MIME/size/dimenzió/counter/finite időpont; történetiR és proof nélküli release | A helyes soralak engedett, hibás alak23514; óvatlan parent-törlés23503 és eredeti kvóta-check megmarad: PASS. |
| Migrate diff/status upgrade DB-n; teljes lánc friss DB-n | Nincs Prisma által reprezentált strukturális drift; history aktuális, fresh deploy/parity: PASS. A CHECK-eket a különSQL-esetek fedik, nem a migrate diff. |
| Normál generált Prisma Client job/attempt create, createdAt/default-now és @updatedAt; rollback | Tényleges klienssel létrehozható, időbélyeg-korlát kompatibilis, tranzakció visszagörgetve: PASS. |
| Verifier lezárása | Saját --rm konténer és ideiglenes adatok eltávolítva, application DB untouched: PASS. |

**Javított teszt-fixture-ek:** az első owner-update próbát egy cascade-elt child CHECK hamarabb utasította el a célzott FK helyett; insert/clone fixture-rel különítettük el. A tesztcímkék aposztróf-escape-jét is javítottuk. Az újrafuttatás mind75 esetben PASS. A független sémareview nem talált blokkoló hibát; a javasolt normál Prisma timestamp-próba is lefutott.

**Bizonyíték:** `scripts/verify-processing-schema.mjs`, `backend/prisma/verification/processing-model.sql`, új migráció és a futások konzolkimenete. A fixture-ek nem valódi médiafeltöltések. A SQL CHECK/FK/unique soralak és relációazonosság igazolt; a parent ACTIVE/current-fence, monoton state transition, jobSUCCEEDED/result együttállás, fizikai storage-proof és User-counter összegek cross-row konzervációja későbbi service-feladat. Ez nem thumbnail/recovery/kvóta-service működési PASS, és a meglévő adatbázist nem migráltuk automatikusan.


## Első thumbnail-processor szerződés – 2026-10-29, csak dokumentáció

**Verzió:** `docs/thumbnail-processor-contract`, `2373620` alap után (alkalmazáskód továbbra is a `2e68506` merge állapota). **Környezet/módszer:** WSL Bash, meglévő docs és runtime-interface-ek olvasása, Sharp/Jimp/libvips elsődleges dokumentációjának ellenőrzése. Szerződés: ADR-016 + API/adatmodell/UX/security/quality és roadmap.

**Nem futtatott ellenőrzések:** Sharp-telepítés/PoC, új Prisma/migráció, képdekódolás, worker, API, quota/recovery és browser-próba. Nem készült dependency, kód, új teszt vagy működési PASS. A korábbi937 unit eredménye alább történeti adat, nem thumbnail-bizonyíték. A dokumentációs review a cleanup–adoption verseny kizárását és a generation-fence kontra cleanup-proof határt pontosította; a konkrét write-closure proof továbbra is implementációs kapu.

**Végrehajtott dokumentációs ellenőrzés:** csak Markdown-változások, `git diff --check`, 157 helyi fájlhivatkozás és19 új thumbnail-anchor ellenőrzése PASS. Ez nem thumbnail runtime-teszt.

**Nyitott elfogadási kapuk:** pontos dependency/codec és licencleltár; négyformátumos fixture-ek, frame/orientáció/metadata és erőforráslimitek; job/attempt/result/schema+egyediség; atomikus confirm, quota és retry/fence unitok; valós worker/DB/storage restart, ambiguous-write cleanup és galériaillesztés. Részletes lista a [tesztstratégiában](test_strategy.md#első-thumbnail-processor--tervezett-ellenőrzések-2026-10-29). A második metadata-processor és resumable-mérések későbbi feladatok. A lenti szerzői kézi galériapróbák eredeti képekre vonatkoznak.


## Feltöltés utáni összevont galériafrissítés – 2026-10-28

**Verzió:** `feature/gallery-upload-refresh`, `ee26d1b` képesgaléria-alap után. **Környezet:** WSL Bash, Linux Node 22.23.2/npm 10.9.8; izolált Jest/Vitest, fake időzítő és szintetikus kép/API-válasz. Nincs új backend/séma/dependency.

**Végrehajtott unit ellenőrzés:** `npm test` **937 PASS** = 589 backend + 346 frontend (16 fájl) + 2 container helper. A 14 új eset közül öt upload-wave, kilenc gallery-refresh/owner. A korábbi 923 teszt is PASS. A `npm run typecheck` és `npm run build` mindkét workspace-re PASS; 39 helyi dokumentációs link, `git diff --check` és a repó/frontend bundle credential-ellenőrzése is PASS. A célzott első frontend futás 345 PASS volt; az utána hozzáadott timer-race regresszió a teljes futásban PASS. Független review megtalálta az előre ütemezett frissítés + közben hibás lapozás versenyhelyzetét; a timer törlése és a pending jelzés újraellenőrzése javította.

| Unit lépés / bemenet | Elvárt és tényleges eredmény |
|---|---|
| Három párhuzamos fájl, késleltetett confirm; PUT már 100% | Confirm előtt nincs jelzés, a hullám végén egy jelzés: PASS. |
| Egy siker és egy hibás confirm; hibás fájl retry | Részleges siker egy jelzés, későbbi siker új jelzés, jó fájl nem kerül újraküldésre: PASS. |
| Minden confirm hibás, ACTIVE init-replay, késői confirm dispose után | Nincs új frissítési jelzés: PASS. |
| Húsz gyors jelzés; futó refresh vagy lapozás | Egy összevont új első oldal; futó kérés nem abortálódik; új cursorlánc és ID-dedupe: PASS. |
| Automatikus read-hiba/429; pending timer mellett hibás lapozás | Kártyák megmaradnak, nincs automatikus hibahurok, kézi retry és Retry-After: PASS. |
| Fiókváltás/oldalelhagyás | Régi owner jelzése elutasítva, timer törölve: PASS. |

**Bizonyíték:** `frontend/tests/upload-batch.spec.ts`, `gallery-refresh.spec.ts`, a módosított upload-template teszt és a teljes unit futás. Ezek izolált állapot-/template-próbák; a Vue-komponensek valódi browser/HTTP/DB/storage együttműködését nem igazolják.

### Kézi ellenőrzés – szerzői visszajelzés alapján sikeres, 2026-10-28

**Kapcsolódó verzió:** `main`, `2e68506` (#28–#32 merge-je után). **Végrehajtó:** a szakdolgozat szerzője. **Környezet:** Windows, helyi Docker Compose; frontend `http://127.0.0.1:5173`, backend `http://127.0.0.1:3000/api/v1`, PostgreSQL és MinIO. A szolgáltatások a hibakereséskor healthy állapotúak voltak, a migráció és bucket-init 0 kóddal fejeződött be. A böngésző pontos típusa/verziója, a képek neve/darabszáma és a tesztfiókok részletei nem kerültek rögzítésre. A futó konténerek commitazonosítóját külön nem olvastuk ki.

**Bizonyíték és eredmény:** a szerző ebben a beszélgetésben a hétpontos ellenőrzőlista után jelezte: „az elozo feladatok tesztelése sikers volt”. Az alábbi főfolyamatok ezért **PASS – szerző által jelentett** státuszúak; Codex nem hajtotta végre őket böngészőben. Ez saját fejlesztői kézi ellenőrzés, nem külső UAT. A sikeres galériapróbához nem érkezett külön képernyőkép vagy hálózati mérési jegyzőkönyv.

- [x] **Üres galéria:** üres állapot ellenőrzése – szerző által jelentett PASS.
- [x] **Több kép:** feltöltött képek és metaadatok megjelenítése – szerző által jelentett PASS.
- [x] **Lapozás:** További képek használata – szerző által jelentett PASS.
- [x] **Előnézet:** képek nagy előnézetének használata – szerző által jelentett PASS.
- [x] **Feltöltés utáni megjelenés:** sikeres feltöltés után automatikusan frissülő galéria – szerző által jelentett PASS.
- [x] **Oldalfrissítés:** a feltöltött képek újratöltés után is megjelennek – szerző által jelentett PASS.
- [x] **Másik felhasználó:** saját adatok elkülönítésének felületi ellenőrzése – szerző által jelentett PASS.

**Talált hiba és újrapróba:** a kezdőlap „A kapcsolat nem ellenőrizhető” állapotot mutatott. A szerző által bemásolt böngészőhiba szerint az oldal eredete `http://localhost:5173` volt, miközben az engedélyezett frontend-origin `http://127.0.0.1:5173`. A két név eltérő origin. Codex HTTP-próbája a megfelelő originnel 200/`status: ok` és megfelelő Access-Control-Allow-Origin választ, localhost originnel 403/ORIGIN_NOT_ALLOWED választ adott; Windowsból is 200 volt a helyes health-kérés. A ténylegesen kiszolgált frontend bundle API-címe is `http://127.0.0.1:3000/api/v1` volt. Megoldás: a teljes frontend megnyitása a konfigurált `127.0.0.1:5173` címen. Ezután a szerző sikeres tesztelést jelzett. Alkalmazáskód vagy CORS-engedélylista nem változott.

**Még külön bizonyítandó részletek:** a főfolyamatokra adott összesített visszajelzés önmagában nem igazolja az alábbi speciális negatív/mérési eseteket; ezek a korábbi részletes ellenőrzőlista nyitott részei maradnak:

- [ ] Preview-kérések tényleges párhuzamosságának mérése (max. négy), listafrissítési kérésáradat és duplikáció hiányának hálózati igazolása.
- [ ] Kényszerített kép-/lapozási hiba, lejárt URL, 429 és kézi retry, automatikus hibahurok nélkül.
- [ ] Jó és hibás fájl közös kötege, külön sikeres retry és confirm előtti megjelenés kizárása valódi backenddel.
- [ ] Teljes Tab/Shift+Tab/Enter/Space/Escape és fókusz-visszaadás részletes billentyűzetes jegyzőkönyve.
- [ ] Másik user ismert fájl-ID-jére közvetlen preview-kérés 404-e, valamint fiókváltás közbeni késői válaszok célzott vizsgálata.

Újabb futáskor a pontos verziót, dátumot, böngészőt, bemeneteket és tényleges eredményt a kapcsolódó bizonyítékkal együtt kell rögzíteni; cookie, signed URL és személyes adat nélkül. A korábbi unit/SSR-riportok alább az adott fejlesztési szelet akkori bizonyítékhatárát őrzik.


## Képes galéria és nagy előnézet – 2026-10-28

**Verzió:** `feature/gallery-image-previews`, `fbe77f0` metaadatgaléria-alap után. **Környezet:** WSL Bash, Linux Node 22.23.2/npm 10.9.8, Jest/Vitest izolált unit/SSR. Szintetikus fájl-ID, URL, válasz és idő; nincs új backend/séma/dependency vagy thumbnail.

**Eredmény:** `npm test` **923 PASS** = 589 backend + 332 frontend (15 fájl) + 2 container helper. A 42 új eset API/state/template. `npm run typecheck` és `npm run build` mindkét workspace-re PASS. Az első 429 teszt fixture-e túl korán feloldotta a többi kérést; a ténylegesen sorban várakozó kérést modellező javítás után PASS. Egy további eseményteszt-kísérlet nem futott a meglévő SSR fordítás mellett; elhagyva, nem számít bizonyítéknak.

| Lépés / bemenet | Elvárt és tényleges izolált eredmény |
|---|---|
| Láthatóság/megnyitás, több ID, ismételt demand | Csak szükséges kérés, max. négy; azonos ID dedupe, PASS. |
| API-hiba, img-error, lejárat és 429 | Külön biztonságos hiba, URL törlés, kézi retry/cooldown; nincs időzített hurok, PASS. |
| Retain, késői válasz/esemény, 401/unmount | Memóriaürítés és stale-védelem; abortált fizikai kérés korlátba számít, PASS. |
| Sikeres explicit refresh | Hibák újrapróbálhatók, jó kép nem törlődik, PASS. |
| Template/fókusz helper | Anonymous/no-referrer img, feliratok/loading/modal; showModal/close, scroll és visszatérő fókusz fake elemekkel PASS. |

**Bizonyíték:** `frontend/tests/preview-api.spec.ts`, `previews-state.spec.ts`, `preview-templates.spec.ts`; a korábbi galéria és upload unitok is PASS. Független frontend/security review után a terminális preview-hibák explicit frissítési útja javítva, regressziós teszttel.

**Határ:** nem történt valódi browser/DB/MinIO próba, képernyőkép vagy külső UAT. Külön manuálisan ellenőrizendő a lazy kép/CORS, nagy nézet Tab/Shift+Tab/Enter/Space/Escape és fókusz-visszaadás, offline/lejárt kép retry, fiókváltás. Eredeti képeket töltünk, a thumbnail processor és automatikus upload utáni listafrissítés még külön feladat. A lenti korábbi riportok az adott szelet akkori állapotát rögzítik.


## Saját képek metaadatgalériája – 2026-10-28

Verzió: `feature/gallery-metadata-ui`, a `fe2ef8b` preview backend után. Környezet: WSL Bash, Linux Node 22.23.2/npm 10.9.8, meglévő Vitest Node-környezet és izolált Vue SSR render. Backend, séma, dependency és preview végpont nem változott; nincs új integration/e2e runner.

**Unit:** `npm test` PASS: **589 backend** (14 suite) + **290 frontend** (12 fájl) + **2 container helper** = **881 eset**. A 70 új galéria API/state/template eset mellett az upload sikerüzenet meglévő tesztje a kézi frissítési útmutatóra frissült. A célzott 290-es frontend futás/typecheck is PASS volt. A végleges `npm run typecheck` és `npm run build` mindkét workspace-re PASS; 39 helyi dokumentációs link, git diff --check és a tényleges környezeti credentialök repó-/frontendbundle-ellenőrzése is PASS. Független frontend/security review nem talált blokkoló hibát.

| Bemenet/lépés | Elvárt és tényleges unit/template eredmény |
|---|---|
| Első/folytató GET /files, limit20 és opaque cursor | PASS: include/no-store/redirect error, JSON-only metadata, nincs body/preview/storage kérés |
| Hibás page/row, privát extra mező, nem ACTIVE vagy eltérő MIME, rossz UUID/dátum/méret | PASS: runtime sémaellenőrzés, biztonságos generikus hiba; raw body/URL nem kerül a UI-ba |
| Initial loading vs üres 200 | PASS: betöltési állapot, üres siker külön feltöltési linkkel, nincs korai üres státusz |
| Több oldal, ismételt ID-k és párhuzamos További képek kattintás | PASS: szerverrend megmarad, egy ID egy kártya, egyszerre egy folytatás |
| Lapozási hiba, majd retry | PASS: korábbi kártyák és cursor maradnak; pontosan az elbukott oldalt kéri újra |
| CURSOR_INVALID/ismétlődő nextCursor vagy sikertelen frissítés | PASS: nem folytatja a rossz/régi láncot, kártyák sikeres elsőoldalas frissítésig megmaradnak |
| Felülírt kérés, dispose, késői siker/401 | PASS: abort + generation védelem, régi válasz nem ír vissza adatot és nem indít új auth-callbacket |
| 401 és 429/Retry-After (szám/dátum/fallback) | PASS: 401 előtt listaürítés és callback, 429 alatt a frissítés sem kerüli meg a várakozást |
| SSR kártyák/loading/error/retry/disabled/üres | PASS: fájlnév escape, olvasható méret, time datetime és betöltött elemszám; nincs img/iframe/video/picture |

Az AccountPage a galériát és a feltöltőt user.id kulcshoz köti; a galéria 401 eseményére csak ugyanazon aktuális user esetén törli a profilt és navigál loginra. A template-tesztek izolált SSR-ek, onMounted nem indít bennük valódi hálózatot.

**Bizonyítékhatár:** nem történt valódi böngészős megnyitás, DOM-interakció/hydration, viewport/keyboard próba vagy a GET /files valódi DB-vel futtatott ellenőrzése. A teljes auth/lista UI → backend/DB elfogadás külön kapu. A kártyák most kizárólag metaadatok: képek betöltése, nagy előnézet és automatikus upload utáni frissítés még nincs. A korábbi szerzői sikeres feltöltési próba nem galéria-UAT.

## Eredeti kép előnézeti URL-je – 2026-10-27

Verzió: `feature/image-preview-url`, a `7fdea88` képlista-szelet után. Környezet: WSL Bash, Linux Node 22.23.2/npm 10.9.8, Prisma 7.10.1, Jest/Vitest izolált runnerek. Nincs frontend-, download-endpoint-, thumbnail-, séma- vagy dependency-változás; valódi DB/MinIO/browser próba nem történt.

**Unit:** `npm test` PASS: **589 backend** (14 suite) + **220 frontend** (9 fájl) + **2 container helper** = **811 eset**. Az új esetek: 76 file-preview unit és 1 inline storage-adapter unit, összesen 77. Az első célzott futásban az adapter 59 esete PASS volt, a preview suite a Jestből hiányzó Vitest-specifikus ExactlyOnceWith matcher miatt nem indult; Times(1)+With párosra javítva a teljes futás PASS. A végleges `npm run typecheck` és `npm run build` mindkét workspace-re PASS; 49 helyi dokumentációs link, git diff --check és a tényleges környezeti credentialök repó-/frontendbundle-ellenőrzése is PASS.

| Bemenet/lépés | Elvárt és tényleges unit eredmény |
|---|---|
| Saját/idegen/hiányzó/pending/törölt sor | PASS: mindkét metadata-query id+ownerId+ACTIVE feltételű; nem jogosult vagy nem aktív sor egységes 404, storage és típusvizsgálat előtt |
| JPEG/PNG/GIF/WebP, video/SVG/HTML/XML/JS/unknown, null/mismatch/config-disabled MIME | PASS: négy tényleges ellenőrzött képtípus; saját ACTIVE tiltott/missing/mismatch típus 415 PREVIEW_NOT_ALLOWED, kiterjesztés vagy storage Content-Type nem jogosít |
| HEAD null, provider/bucket/access hiba, 0/negatív/tört/unsafe/eltérő méret | PASS: bizonyított hiány 404, provider- és mérethiba 503, nincs presign/fallback vagy kvótamódosítás |
| Inline GetObjectCommand/no-store/MIME/UTF-8 név | PASS: meglévő adapterrel inline; filename*=UTF-8 percent-encoding, biztonságos ASCII fallback; nem tényleges HTTP-fejlécpróba |
| Config TTL 1/30/300/900, rövidebb adapterexpiry és HEAD-késleltetés | PASS: legfeljebb 300s a signing előtt számítva, a tényleges adapter-lejárat kerül a kétmezős response-ba |
| Lejárt/NaN/túlhosszú expiry, átadott Date-mutáció, végső DB-read alatti lejárat, hibás URL | PASS: 503 STORAGE_UNAVAILABLE és nincs visszaadott capability |
| Signing közben eltűnő/idegenné/pendingdé/töröltté váló sor vagy változó key/név/méret/MIME | PASS: végső recheck eldobja a már előállított URL-t; 404/415/503 a dokumentált ok szerint |
| Kezdeti/végső DB-hiba és presignhiba | PASS: generikus DATABASE_UNAVAILABLE/STORAGE_UNAVAILABLE, provideradat vagy URL nélküli nested error |
| UUID/query/body, 120/perc user-ablak, más user és külön listabudget, 4096-os kapacitás | PASS: szigorú 36-karakteres UUID (trailing newline tiltva), safe GET őrök, felfelé kerekített Retry-After és lejárati újrahasznosítás |
| Controller/module/filter | PASS: SessionGuard → FilePreviewGuard, GET és no-store; csak url/expiresAt publikus, nincs storage-/owner-metaadat az error bodyban |

Független backend/security review nem talált blokkoló hibát; a numerikus deadline a presignnek átadott Date módosításától is független. A service nem tart nyitott DB-tranzakciót a provider I/O alatt, és nincs file/usage/derived/audit írás. A megosztott FileIdPipe hosszellenőrzését az új UUID-regresszió fedi, a régi confirm/init/lista tesztek is sikeresek.

**Bizonyítékhatár:** a DB és provider doubles, illetve a mockolt signer parancsparaméterei unit bizonyítékok. Nem igazolják a valódi SQL/HTTP-fejléceket, MinIO GET/CORS-képbetöltést vagy egy már kiadott read URL azonnali revokációját. A capability a TTL alatt session nélkül is használható; logout nem vonja vissza. A frontend galéria/preview, letöltési endpoint, thumbnail/processor és teljes kézi DB/storage/browser elfogadás külön feladat.

## Saját képek listázása – GET /files, 2026-10-27

Verzió: `feature/list-own-images`, `4500045` main és a `fde61c1` dokumentált galériaszerződés után. Környezet: WSL Bash, Linux Node 22.23.2/npm 10.9.8, Prisma 7.10.1, Jest/Vitest izolált runnerek. Nincs frontend-/preview-/séma-/dependency-változás; valódi PostgreSQL/MinIO/HTTP próbát ez a futás nem végzett.

**Unit:** `npm test` PASS: **512 backend** (13 suite) + **220 frontend** (9 fájl) + **2 container helper** = **734 eset**. Ebből 83 új `backend/test/file-list.spec.ts` eset; előzetesen a 82-es célzott futás is PASS volt, majd külön plusz projekciós regresszió került be. A végleges `npm run typecheck` és `npm run build` mindkét workspace-re PASS; 48 helyi dokumentációs link, git diff --check és a tényleges környezeti credentialök repó-/frontendbundle-ellenőrzése is PASS.

| Bemenet/lépés | Elvárt és tényleges unit eredmény |
|---|---|
| Üres query, limit 1/20/100 és hibás/extra/ismételt query | PASS: default 20, szigorú kanonikus egész; hibás limit VALIDATION_ERROR 400, hibás cursor CURSOR_INVALID 400 |
| Base64url/UTF-8/JSON/v1/scope/UUID/UTC ezredmásodperc/max512 | PASS: hibás/hiányzó/extra mező, padding/padbit, érvénytelen dátum és trailing newline elutasítva; valid pozíció roundtrip pontos |
| Saját/idegen owner, ACTIVE/pending/törölt, kép/video, null/eltérő MIME | PASS: az egyetlen Prisma where owner+ACTIVE+allowlist+MIME-mezőegyezést tartalmaz, minden cursoros oldalon is |
| 105 képes statikus fixture, több azonos createdAt, 1/20/100-as oldalméret | PASS: teljes elvárt DESC sorrend kihagyás és ismétlés nélkül; cursor az utolsó visszaadott sorból, nem lookaheadből |
| Törölt horgony, oldalméretváltás, más user cursorja, üres/beyond-end/exact-limit oldal | PASS: stabil tuple-folytatás, nincs horgony-404 vagy owner-határ átlépés; üres 200 és null/false végjelzés |
| Hétmezős select és explicit mapper, túl bő DB-double válasz, BigInt határok | PASS: nincs owner/key/URL/receipt; méret biztonságos JSON szám, hibás/nem biztonságos érték nem kerekítődik csendben |
| DB-kivétel | PASS: DATABASE_UNAVAILABLE 503, generikus üzenet, nem hamis üres lista/provideradat |
| 60 user-kérés/perc, két user, ablakhatár és 4096-os mapkapacitás | PASS: külön ablak, 429 és felfelé kerekített Retry-After, lejárt bejegyzések újrahasznosítása |
| Controller/module metadata és globális filter | PASS: SessionGuard → FileListGuard, GET/no-store, user kizárólag sessionből; nested code/details/requestId és megőrzött Retry-After |

A CORS exposedHeaders konfiguráció Retry-After-rel bővült; valódi browser/CORS visszaolvasás nem történt. A service kizárólag Prisma+config függőséget kap, a listázás nem kér storage-hozzáférést és nem módosít foglalást/usage-ot. Független backend/security review nem talált blokkoló hibát.

**Bizonyítékhatár:** a query double a Prisma-paraméterek szerkezetét és determinisztikus modellezett szűrést/rendezést igazolja; nem helyettesíti a PostgreSQL-lekérdezés vagy a teljes Nest/HTTP/adatbázis-folyamat tényleges próbáját. A preview végpont, frontend galéria és valós SQL/browser elfogadás továbbra is külön feladat. Új integration/e2e suite nem készült.

## Szerzői kézi feltöltési próba – visszaigazolva 2026-10-27

**Eredmény: PASS a felületen megfigyelt sikeres feltöltésre, a szerző visszajelzése alapján.** A formátumkorrekció elkészülte után a szerző manuálisan tesztelte a feltöltést, és ezt jelezte: „sikeresen teszteltem a feltoltest”. Ez a korábbi, kizárólag unit/SSR és helyi fájl-előkészítési bizonyítékot pozitív kézi alkalmazáspróbával egészíti ki.

| Jegyzőkönyvi mező | Rögzített adat |
|---|---|
| Ellenőrző és bizonyíték | A szakdolgozat szerzője; közvetlen visszajelzés ebben a projektbeszélgetésben. Nem az AI saját böngészős futtatása és nem külső UAT. |
| Dátum | A visszajelzés dátuma 2026-10-27; külön tesztidőpont nem lett megadva. |
| Kapcsolódó verzió | Formátumjavítás: `9073970`, [PR #26](https://github.com/ngymarcy88/adattarolas-a-felhoben/pull/26). A ténylegesen tesztelt build/commit külön nem lett megadva; nem állítjuk, hogy már mainre merge-elt verzió. |
| Környezet | A szerző saját alkalmazáskörnyezete; böngészőverzió és indítási mód nem lett külön rögzítve. |
| Bemenet és előzmény | Képfeltöltés újrapróbálása a javítás után. Az előző hibajegy két JPEG-tartalmú, PNG-kiterjesztésű fájlra vonatkozott; az új próba pontos fájllistája/darabszáma nincs külön megerősítve. |
| Lépés, elvárt és tényleges eredmény | A feltöltési felület manuális kipróbálása; elvárt a sikeres feltöltés, ténylegesen a szerző sikeres feltöltést igazolt vissza. Részletes kattintássorozat vagy külön mezőnkénti megfigyelés nem került átadásra. |
| Képernyőkép | Ehhez a sikeres próbához új képernyőkép nem érkezett; a korábbi kép a javítás előtti hibát mutatja. |

**A 7. pont állapota: részben igazolt.** A pozitív kézi feltöltési út visszaigazolt. A közvetlen PostgreSQL-/MinIO-állapot, tényleges MIME/fájlnév, fájl-/audit-darabszám és pontos tárhelyelszámolás külön ellenőrzése még nincs e próba részeként dokumentálva. Hálózatmegszakítás/retry, ismételt confirm miatti duplikációmentesség, negatív fájlesetek és munkamenet-lejárat kézi próbájáról sem érkezett most eredmény; az ezekre meglévő unit bizonyíték külön szerepel lent. A teljes 7. pont és a cleanup fizikai release-proofja ettől nem zárult le.

## Tartalom alapján javított képformátum – 2026-10-27

Verzió: `fix/detect-upload-image-format`, `63b5331` main baseline és a `8fa3fd2` ágon merge-elt #25 UI átvezetése után. A #25 az előző feature ágba került, ezért a mainhez a UI-függőséget is be kellett emelni. Környezet: WSL Bash, Linux Node 22.23.2/npm 10.9.8, meglévő Jest/Vitest/TypeScript. Nincs új dependency, backend endpoint vagy migráció.

**Unit:** `npm test` PASS: 429 backend + 220 frontend + 2 container helper = **651 eset** (47 új frontend formátum/batch/template regresszió). A kezdeti 218-as frontend futás is PASS volt; a TS-ellenőrzésben a tesztfixture Uint8Array általános ArrayBufferLike típusa DOM BlobPart-hoz túl tág volt, ArrayBuffer-paraméterrel pontosítva. A végleges `npm run typecheck` és `npm run build` mindkét workspace-re PASS. A helyi Markdown-linkek és a tényleges környezeti credentialök repó-/frontendbundle-ellenőrzése is PASS.

| Bemenet/lépés | Elvárt és tényleges eredmény |
|---|---|
| JPEG/PNG/GIF87a/GIF89a/WebP VP8/VP8L/VP8X prefix, hiányos/ismeretlen/HTML/SVG/XML fejléc | PASS: négy támogatott MIME, ismeretlen tartalom init nélkül elutasítva |
| JPEG-bájtok PNG-névvel/browser MIME-mal | PASS: image/jpeg és .jpg név; változatlan bájt/méret/lastModified; eredeti File érintetlen |
| Érvényes PNG üres vagy hibás browser MIME-mal | PASS: tartalom alapján image/png, megfelelő név |
| Hiányzó/többszörös/hidden/nagybetűs suffix és 255 kódpontos Unicode név | PASS: típushelyes kiterjesztés, felső határ és Unicode-pár megőrzése |
| Slice/arrayBuffer spy, név-/mérethiba | PASS: legfeljebb 16 fejlécbájt; nem olvassuk a teljes forrást; lokális név-/mérethibánál fejléc és init sem indul |
| Ismeretlen init-kimenetel javított metadata után | PASS: ugyanaz a key/payload/File, nem ismételt fejléc-felismerés |
| Dispose vagy másik worker AUTH_REQUIRED válasza fejléc-olvasás közben | PASS: az olvasás után nem indul init, nincs hamis siker |
| Korrekciós notice HTML-szerű névvel | PASS: eredeti név + magyarázat, Vue escape |

**Helyi reprodukció az érintett két képpel:** a felhasználó által megadott két `.png` fájl tényleges tartalma JPEG/JFIF, egyenként 120396 bájt. A Vite SSR-rel betöltött valódi `prepareImage` függvény mindkettőt image/jpeg és megfelelő .jpg névvel adta vissza. A visszaadott teljes bájtsor `assert.deepEqual` szerint egyezett a forrással. Ez hálózat/DB/object-storage nélküli célzott regresszió: a képek csak helyben lettek olvasva, nem módosultak, nem kerültek a repóba vagy CI-fixture-be, és feltöltés nem történt. Reprodukció: az adott fájlt File-ként PNG MIME-mal átadni a prepareImage-nak, ellenőrizni a JPEG MIME-ot, .jpg suffixet és teljes byteazonosságot.

**Review/korlát:** a független review az új async header-read mellett egy session-race-et jelzett; init előtt új authRequired ellenőrzés és külön regresszió készült. A backend signature/MIME egyezést továbbra is szigorúan ellenőrzi, frontend-korrekcióval sem kerülhető meg. Magic number nem teljes dekódolás vagy sértetlenségi bizonyíték. A letöltési végpont és a 7. pont teljes böngészős/DB/MinIO tesztje továbbra is külön feladat; a helyes név most display/download metaadatként tárolható. A cleanup-proof és régi REJECTED foglalások kezelése nem változott.

## Első képköteg-felület – 2026-10-24

Verzió: `feature/batch-upload-ui`, a `893bd0c` confirm/cleanup commitra építve (függőség: PR #24). Környezet: WSL Bash, Linux Node 22.23.2/npm 10.9.8, meglévő workspace dependencyk, Vitest Node-környezet és Vue SSR template render. Nincs új dependency, adatmodell/migráció, backend endpoint vagy integration/e2e suite.

**Unit eredmény:** 429 backend + 173 frontend + 2 container helper = **604 sikeres eset**; 68 új frontend eset. A frontend kezdeti fixture-jét javítani kellett: a File konstruktor USVString-ként helyettesíti a pár nélküli surrogate-et, ezért a hibás Unicode-metaadatot közvetlen szintetikus objektummal ellenőrizzük. A típusellenőrzés két fejlesztés közbeni hibát jelzett (ES2022-ben nem deklarált isWellFormed, felesleges constructor-spy); a megoldás codepoint-alapú regexp, illetve a felesleges spy eltávolítása. A végleges `npm run typecheck` és `npm run build` mindkét workspace-re PASS; a frontend ismételt 173-as tesztfutása is PASS. A lokális Markdown-linkek és a valódi környezeti credentialök repó-/frontendbundle-ellenőrzése PASS.

| Bemenet és lépések | Elvárt és tényleges unit/template eredmény |
|---|---|
| Támogatott/nem támogatott MIME, üres/100 MiB/limit+1 méret, Unicode/útvonal/vezérlő fájlnév | PASS: helyi korai hiba; invalid fájl nem indít API-t, érvényes testvér továbbhalad |
| Több mint 20 fájl, ismételt picker-választás, három jó fájl két elakított PUT-tal | PASS: 20-as limit/dedupe, legfeljebb két aktív folyamat; a harmadik vár, majd elindul |
| API init/confirm request és szigorú response-ellenőrzés | PASS: include/no-store/redirect error, azonos init-kulcs; confirm body/Content-Type nélkül, csak saját ACTIVE válasz siker |
| Fake XHR File-küldés és 25%/100% progress | PASS: pontos két header, nincs kézi Content-Length/auth, cross-origin withCredentials=false; 100% után confirm állapot, nem korai siker |
| Init-timeout, elveszett PUT-válasz/412, átmeneti confirm-hiba | PASS: azonos key/fileId, előbb confirm; csak UPLOAD_NOT_READY és élő eredeti access után teljes resend |
| Lejárt/null access, ACTIVE init replay | PASS: korábbi siker confirmálható, kész fájl nem kerül újra PUT-ra; nincs credential-megújítás/új kvótafoglalás |
| 422/410/kvótahiba, 429 és Retry-After, ismeretlen/prototípuskulcs-hibakód | PASS: terminális/átmeneti különbség, biztonságos magyar üzenet, kézi késleltetett retry, nincs nyers provideradat |
| AUTH_REQUIRED, dispose aktív PUT közben, késői callback | PASS: további queued fájl nem indul, abort, nincs késői progress/siker vagy confirm |
| Vue SSR: üres picker, átvitel/confirm, siker+hiba, XSS-név, login/disabled | PASS: címkék, progress/status/alert, escape és külön fájlonkénti állapot |

**Független review:** nem talált blokkoló hibát; az error-whitelist `in` vizsgálata helyett Object.hasOwn és külön prototype-key regresszió került be. Az oldalhagyás/foglalásmegtartás és a teljes-file retry korlátja a UI-ban és a README/API/UX dokumentációban is szerepel.

**Böngészős korlát:** a beépített Node/browser-runtime környezeti inicializálási hibával leállt, a fallback Playwrightból hiányzik a Chrome; nem történt sikeres böngészős fájlkiválasztás vagy feltöltés. A tesztek mockolt logikát és SSR HTML-t igazolnak; nem bizonyítják a valódi CORS-t, browser által küldött content-length kikényszerítését vagy az objektum/kvóta tényleges együttműködését. **A 7. pont teljes kézi UI → API → DB/MinIO tesztriportja, képernyőképei és külső UAT továbbra is nyitott.** A jelenlegi cleanup proof-korlátja változatlan.

## Confirm és őrzött cleanup – 2026-10-24

Verzió: `feature/upload-confirm-cleanup`, a merge-elt initet tartalmazó `38cbd80` main után. Környezet: WSL Bash, Linux Node 22.23.2/npm 10.9.8, Prisma 7.10.1, PostgreSQL 17.9, Docker Linux engine 26.1.1 és a repóban rögzített MinIO-forrásbuild. Nincs új dependency, séma/migráció, frontend vagy integration/e2e suite.

**Automatikus ellenőrzés:** `npm test` PASS: 429 backend (12 suite) + 105 frontend (5 fájl) + 2 container-helper = **536 unit eset**. Az új confirm/cleanup/signature/guard/worker esetek száma 72. Workspace typecheck/build és Prisma-generálás PASS. A buildelt egyköteges cleanup CLI valódi AppModule-lal sikeresen lefutott: selected/released/blocked/retry/skip/failed mind 0, nem volt esedékes pending rekord a kontrollált fixture-ek eltávolítása után. A proof-függő release ág csak szintetikus, megbízható proof-fixture-rel unit tesztelt; **nem valós provider-bizonyíték és nem aktív produkciós képesség**.

**Helyi HTTP/DB/MinIO-próba:** az aktuális buildből valódi AppModule/NestFactory, request-ID middleware és globális filter indult véletlen loopback porton. Két szintetikus `.invalid` fiók, 2000 bájtos kvótával; véletlen UUID-k, memóriában tartott session-cookie-k és egy 68 bájtos 1×1 PNG volt a bemenet. A kliens tényleges presigned Blob PUT-ot küldött a privát MinIO-ba. A válaszok/tokenek/URL-ek nem kerültek logba vagy fájlba.

| Lépések | Elvárt és tényleges eredmény |
|---|---|
| Hiányzó Origin/session, hibás UUID, JSON body | PASS: 403/401/400/400 |
| Idegen és hiányzó fileId | PASS: mindkettő FILE_NOT_FOUND 404, nincs ownership-szivárgás |
| Confirm a PUT előtt | PASS: UPLOAD_NOT_READY 409, OPEN/foglalás megmarad |
| Valódi PNG PUT, majd hat egyidejű confirm | PASS: mind 200 ACTIVE, pontosan egy 68 bájtos reserved→used átvezetés és egy UPLOAD_CONFIRMED audit |
| Ismételt ACTIVE confirm | PASS: 200, nincs új könyvelés/audit |
| PNG-ként deklarált, azonos méretű ismeretlen tartalom | PASS: tartós 422 REJECTED, ismételve ugyanaz; foglalás megmarad |
| Cleanup a REJECTED műveletre proof nélkül | PASS: blocked, WRITE_CLOSURE_UNPROVEN és retry-idő; az objektum HEAD-del még jelen, reserved változatlan, writesClosedAt/release null |
| Szintetikus, már lejárt OPEN fixture | PASS: confirm 410 EXPIRED; cleanup blocked; az 1 bájtos foglalás megmarad |
| Kontrollált range-read hiba, majd egészséges retry | PASS: 503 UPLOAD_VERIFICATION_UNAVAILABLE és OPEN, majd sikeres 200 |
| Kontrollált audit-create hiba a valódi tranzakció utolsó lépésénél | PASS: 503 DATABASE_UNAVAILABLE; file PENDING/receipt OPEN és mindkét számláló változatlan; normál HTTP retry sikeres |

A reprodukció: működő helyi PostgreSQL/MinIO, alkalmazott commitolt migrációk és backend build mellett indítsd az API-t, két saját szintetikus userrel. Az API-szerződés szerinti initből kapott URL-re küldj Blob PUT-ot, majd body nélküli confirmot. Párhuzamossághoz hat egyidejű HTTP-kérés kell; a DB-ben ownerhez kötve ellenőrizd a FileObject/UploadOperation/User és audit darabszámot/állapotot. A hibás tartalom ugyanolyan hosszú, signature nélküli bájtsorozat. Az expiry-eset kizárólag saját fixture-en, konzisztens múltbeli t0/+5/+15 perces időkkel készült. A provider-/audit-hibák csak az ideiglenes harness saját service-példányába injektálva futottak. A harness nincs bekötve a unit/CI suite-ba. Végül minden ismert PUT befejeződését megvárva csak a saját szintetikus objektumok, sorok és auditok törlődtek; alkalmazásadat/volume nem. Ez a kontrollált fixture-takarítás nem általános cleanup-proof.

**Késleltetett PUT kísérlet:** külön véletlen objektumkulcson 2 másodperces presigned joggal indult HTTP PUT. A kliens az első 4 PNG-bájtot elküldte, majd 3 másodpercet várt; az URL lejárta után HEAD és DELETE indult. Egy másodperc múlva mindkettő még várt. A PUT maradékának elküldése után a PUT **200** lett; HEAD jelenlétet látott, DELETE sikerült, a végső objektum hiányzott. Következtetés: a lejárat nem zárja le a már elfogadott PUT-ot. A megfigyelt MinIO-zárolás egyetlen ismert kérésnél nem bizonyítja az összes lehetséges in-flight írás végét; ebből sem készült writesClosedAt. A próba csak saját kulcsot érintett és végül takarított.

**Review-javítások:** a REJECTED végső írásánál is ellenőrizni kell a közben elért határidőt: rollback után külön zárolt körben EXPIRED az eredmény. A success-ágnál ugyanilyen végső deadline és rollback védi a könyvelést. A mock SQL-tranzakció fixture ezért snapshotból visszaállítja a hibás callback módosításait; ez nem helyettesíti a fenti valós rollback-próbát. Leállításkor a worker AbortSignal-lel megszünteti a batch további elemeit, az aktuális fájl próbáját megvárja. Mindkettő új unit regresszióval ellenőrzött.

**Nyitott kapu:** a jelenlegi adapter nem állít elő megbízható íráslezárási bizonyítékot, ezért valós automatikus fizikai pending-delete/reservation-release még **blokkolt**. A cleanup őrzött mechanizmusa és retry-ja kész, a teljes 5. pont fizikai felszabadítási feltétele nincs lezárva. Receipt-pruning, aktív purge, browser-flow és teljes képintegritás/processor továbbra is külön feladat.

## Upload-init backend – 2026-10-24

Verzió: `feature/upload-init`, `6294b6e` main baseline utáni init-szelet; a PR commitjai adják a végleges kódot. Környezet: WSL Bash, Linux Node 22.23.2/npm 10.9.8, Prisma 7.10.1, meglévő helyi PostgreSQL 17.9 és MinIO, Docker Linux engine 26.1.1. Nincs új dependency vagy migráció.

Automatikus ellenőrzés: a teljes `npm test` 461 PASS (354 backend, 105 frontend, 2 container helper); három további határeset hozzáadása után az upload-init célzott újrafuttatása **74/74 PASS**. A végleges suite így 464 eset; a teljes végleges futást a PR CI-je ellenőrzi. A `npm run typecheck` és `npm run build` PASS mindkét workspace-re; a Prisma-generálás is sikeres. Nincs új telepítés/migráció.

A `backend/test/upload-init.spec.ts` unit esetei a szigorú DTO/headereket, NFC/codepoint-határt, Python hashlib-fix fingerprintet, guard-sorrendet és limitert, új initet/replay-t, BigInt-kvótát, párhuzamos győztes visszaolvasását, sign közbeni állapot-/határidőváltozást, tartós terminális ágakat és DB/presign/commit hibákat ellenőrzik. A filter-unit az új no-store hibafejlécet is ellenőrzi. Mockolt tranzakció önmagában nem bizonyít PostgreSQL rollbacket vagy sorzárolást.

**Kézi HTTP/DB-próba:** ideiglenes helyi harness az aktuálisan buildelt AppModule-t valódi NestFactory-val, request-ID middleware-rel és globális filterrel, véletlen loopback porton indította. Két saját szintetikus `.invalid` user, 150/1000 bájtos kvóta, 100 bájtos PNG-metaadat, véletlen owner/init UUID és a meglévő SessionService által csak memóriába kiadott cookie volt a bemenet. A frontend nem futott. Storage PUT nem történt, a presigned URL-ek/tokenek nem kerültek kimenetre vagy fájlba.

| Lépés | Elvárt és tényleges eredmény |
|---|---|
| Valódi Nest indítás és DB-csatlakozás | PASS a lenti bekötési javítás után |
| Hiányzó Origin/session, extra owner mező, SVG | PASS: rendre 403/401/400/415 |
| Hat egyidejű, azonos owner+kulcs kérés | PASS: egy 201 és öt 200, egy fileId/receipt, azonos URL-lejárat, pontosan 100 reserved és 0 used |
| Más payload ugyanazon kulccsal | PASS: IDEMPOTENCY_CONFLICT, új foglalás nélkül |
| Új kulcs, elégtelen kvóta; öt ilyen kérés párhuzamosan | PASS: QUOTA_EXCEEDED; a reserved változatlanul 100 |
| Más owner ugyanazzal a klienskulccsal | PASS: külön 201 és saját fájl/foglalás |
| Új service-példányból ugyanazon kulcs replay | PASS: ugyanaz a tartós fileId, nincs új foglalás; ez nem teljes folyamat-újraindítási próba |
| Kontrollált hiba a valódi DB-tranzakció file-create és receipt-create lépése között | PASS: DATABASE_UNAVAILABLE, PostgreSQL rollback; sem árva file, sem új reservation nem maradt |
| Másik tranzakció által tartott User-lock | PASS: 3s lokális SQL lock_timeout után 503 DATABASE_UNAVAILABLE, reserved változatlan |

A reprodukcióhoz indítsd a meglévő PostgreSQL-t, alkalmazd a commitolt migrációkat, buildeld a backendet. Az initet a fenti szintetikus bemenetekkel és a dokumentált cookie/Origin/JSON/Idempotency-Key fejlécekkel hívd; a válaszokat memóriában tartva ellenőrizd a státuszokat és a DB-ben a saját ownerhez tartozó counts/used/reserved értékeket. Párhuzamossághoz azonos időben indított hat HTTP-kérés kell. Rollbackhez kizárólag e próba service-példányában, a valódi transaction kliens receipt-create hívásánál injektálj hibát. A harness nincs a unit/CI suite-ba kötve. A próba vége minden elindított kérést megvárt, majd kizárólag saját szintetikus upload/file/user sorait távolította el. Mivel PUT nem történt és a jogok nem hagyták el a folyamatot, ez nem termék-cleanup vagy általános íráslezárási bizonyíték.

**Talált és javított hibák:** a független forrásreview megfelelőnek ítélte a guard-exportot, de a tényleges Nest indítás `UnknownDependenciesException` hibát jelzett: a FilesModule guardjához SessionService/AuthService export is kell. Ezt javítottuk. Az installed Nest forráskódja igazolta, hogy passthrough válasznál az alap POST 201 felülírhatja a kézzel beállított 200-at; ezért a controller explicit státusz+JSON választ küld. A tényleges párhuzamos HTTP-próba a 201/200 különbséget is igazolta. A DB-lock várakozás külön lokális SQL-határidőt kapott a Prisma timeout mellett.

A helyi Markdown-link/secret/diff ellenőrzés szintén sikeres.

**Nyitott:** confirm, magic-number, automatikus expiry/cleanup/release, valódi browser/file PUT, galéria és resumable import nem része ennek a szeletnek. A foglalás lejárattal nem szabadul fel. A `writesClosedAt` bizonyítási kapu továbbra is nyitott; az init és e szintetikus próba nem zárja le.

## Upload Prisma-séma és migráció – 2026-10-23

Verzió: `feature/upload-schema-migration`, `4be1b7c` main baseline utáni sémaszelet; a végleges kódot a PR commitjai azonosítják. A sémaszelet eredetileg mainről külön készült; a végső ellenőrzés előtt a #21-es adaptert tartalmazó `b20f14d` mainnel össze lett fésülve. Környezet: WSL Bash, Linux Node 22.23.2/npm 10.9.8, Prisma 7.10.1, Docker Linux engine 26.1.1 és a Compose PostgreSQL **17.9** service-e. Nem futott új integration/e2e suite vagy böngészőteszt; ez explicit kézi SQL-migrációpróba és meglévő unit regresszió.

| Ellenőrzés | Elvárt és tényleges eredmény |
|---|---|
| `npm run db:validate`, `npm run db:generate` | PASS: séma valid, kliens generálható |
| `npm test` | Első sémaszelet: 328 PASS; a #21-et tartalmazó friss main integrálása után **390 PASS** (2 helper + 283 backend + 105 frontend) |
| `npm run typecheck`, `npm run build` | PASS: mindkét workspace és Prisma-generálás |
| Új migráció friss, elkülönített sémán | PASS: a kezdeti és az upload-migráció együtt alkalmazható |
| Upgrade meglévő szintetikus user/ACTIVE fájl/share mellett | PASS: teljes sor-JSON összehasonlítás szerint minden korábbi adat változatlan |
| Dedupe, ownership és állapotkényszerek | PASS: a lent felsorolt 26 SQL-állítás elvárt eredménye teljesült |
| Legacy pending / orphan reservation | PASS: mindkét eset visszagörget; sor és foglalás megmarad, új tábla/enum nem marad |
| Normál helyi `npm run db:migrate`, majd ismétlés | PASS: migráció alkalmazva; ismételve nincs függő migráció. Az előzetes read-only ellenőrzés 0 pendinget és 0 nem nulla reserved számlálójú usert talált |
| `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | PASS: No difference detected. Ez nem vizsgálja a Prisma DSL-ben nem reprezentálható CHECK-eket; azokat a SQL-próba fedte |

Bemenet: csak szintetikus, `.invalid` emailes fiókok, UUID-k, 100 bájtos fájlmetaadat, 1000 bájtos kvóta, `v1:` + 64 hex fingerprint és rögzített UTC időpontok. Nincs bináris feltöltés vagy object-storage művelet. A SQL-próba ideiglenes helyi harnessből Docker `compose exec -T postgres` → `psql -X -v ON_ERROR_STOP=1` útvonalon futott, a konténer meglévő DB-azonosságával, credentialkiírás nélkül. A harness nincs bekötve npm/CI alá.

Reprodukciós lépések: hozz létre négy véletlen nevű, kizárólag a próbához tartozó PostgreSQL-sémát; minden kapcsolaton állítsd a `search_path`-ot erre. Alkalmazd a változatlan `20261018000100_initial_core/migration.sql`-t, majd a [20261023000100_upload_operations migrációt](../../backend/prisma/migrations/20261023000100_upload_operations/migration.sql). Az egyik séma üres, a másodikban meglévő aktív fájl/share, a harmadikban pending+100 reserved, a negyedikben fájl nélküli 100 reserved legyen a migráció előtt. Utóbbi kettőn a migráció hibája után külön kapcsolatról ellenőrizd a rollbacket. A validált sémán tranzakciós savepoint/PLpgSQL exception subtransaction alatt próbáld a negatív írásokat, ellenőrizve a tényleges SQLSTATE/constraint-et. Végül kizárólag e saját próbasémákat távolítsd el; alkalmazásadat vagy kötet nem törölhető.

A 26 PASS: friss lánc; aktív upgrade-adatmegőrzés; azonos owner+kulcs 23505; második file-operation 23505; más owner fájlja 23503; eltérő owner azonos init-kulccsal megengedett; nem v4 UUID; hibás UUID-variant; hibás fingerprint; OPEN closedAt-tal; REJECTED és EXPIRED null hibakóddal; FINALIZED hibakóddal; REJECTED expiry-kóddal; release bizonyíték nélkül; release a bizonyíték előtt; 24 óránál rövidebb receipt; infinity-bizonyíték; létrehozás előtti closedAt; file/user Restrict törlés; korábbi quota- és size-CHECK megtartása; szabályos finalized/rejected/released sorok; kétféle legacy-preflight rollback.

Az első Prisma-validálás az összetett one-to-one relációnál a teljes `(fileObjectId, ownerId)` unique kulcsot is megkövetelte; ezt a sémába és SQL-be is felvettük a külön `fileObjectId` unique mellé. Újabb validálás/generálás és független séma/SQL-review PASS. Ez nem új termékkövetelmény.

A végső 183 helyi Markdown-link, a tényleges credentialértékek repo/frontend-bundle ellenőrzése, `git diff --check` és a kezdeti SQL-migráció változatlansága PASS.

**Korlát:** a SQL sor-CHECK-ek nem igazolják a cross-row kvótakönyvelést, tranzakciós állapotátmenetet, fingerprint-képzést, automatikus pruningot vagy storage-quiescence-t. A `writesClosedAt` csak nullable bizonyítékmező; a migráció nem tölti ki. Init/confirm/cleanup és a következő üzleti unit tesztek külön lépések.

## MinIO/S3 storage adapter – 2026-10-23

Verzió: `feature/minio-storage-adapter`, a `4be1b7c` main baseline utáni adapterváltozás; a PR commitjai azonosítják a végleges kódot. Környezet: WSL Bash, Node 22.23.2/npm 10.9.8, Windows Docker Desktop Linux engine 26.1.1, a repóban rögzített MinIO `9e49d5e7a648f00e26f2246f4dc28e6b07f8c84a`, privát bucket és bucketre korlátozott alkalmazáscredential. Csak MinIO indult el; a próbához PostgreSQL, backend HTTP-szerver és frontend nem szükséges. Ez fejlesztői provider-próba, nem UAT vagy teljes user flow.

| Ellenőrzés / lépések | Elvárt / tényleges eredmény | Bizonyíték |
|---|---|---|
| `npm test`: container helper, backend, frontend | PASS: 2 + 283 + 105 = **390 unit teszt** | 9 Jest suite, 5 Vitest fájl; a runner exit 0 |
| `npm run typecheck` | PASS: Prisma generation és mindkét workspace | exit 0 |
| `npm run build` | PASS: Prisma generation, Nest build, frontend typecheck és Vite build | exit 0 |
| MinIO `compose up -d --wait minio`, majd `compose run --rm minio-init` | PASS: healthy service, privát bucket és scoped user | Windows Docker CLI; root `.env` nem került kimenetre |
| `node scripts/verify-storage.mjs` a backend build után | PASS: 11 megnevezett provider-ellenőrzés | A verziózott script determinisztikus állításai és PASS kimenete |

A script bemenete egy 68 bájtos szintetikus 1×1 PNG, négy véletlen `originals/<ownerUUID>/<fileUUID>` kulcs és az alkalmazáscredential. Ellenőrzések: hiányzó kulcs null; hiányzó/nem elérhető bucket nem null; automatikus Blob Content-Length mellett sikeres presigned PUT; ugyanazzal az URL-lel más bájtok feltöltése 412; HEAD és 8 bájtos If-Match range pontos egyezés; külön friss kulcsokon eltérő méret, módosított Content-Type, illetve hiányzó If-None-Match elutasítása és az objektumhiány ellenőrzése; aláírt download bájt-/disposition-egyezés; anonim GET 403; CORS OPTIONS 204, megfelelő origin, PUT és mindkét header. Végül a script minden saját kulcsát kétszer törli, és HEAD-del ellenőrzi a hiányt. Más kulcsot, bucketet és DB-rekordot nem töröl. A Compose-config validálása, `git diff --check`, 181 helyi Markdown-link és a valódi `.env` credentialértékek repo/frontend-bundle ellenőrzése is PASS.

A próba közben a kombinált hibás-header kérés 400-at adott a várt 403 helyett. A végleges próba külön vizsgálja a két headert, és mindkét szabályos 400/403 elutasítást elfogadja; sikeres objektum nem maradhat utánuk. A HEAD általános 404 válasza unit review során külön bucketellenőrzést kapott, így konfigurációs hiba nem igazolhat véletlenül objektumhiányt.

**Nyitott kapuk:** a HTTP preflight és Node Blob feltöltés nem tényleges böngészőteszt. AWS/OCI runtime nem volt elérhető. Az ETag nem checksum; a prefix nem teljes képintegritás. A már megkezdett PUT biztos lezárása/cleanup-verseny nincs bizonyítva (`writeClosureEvidence = 'unproven'`), ezért `writesClosedAt`, kvótafelszabadítás vagy a teljes upload készenléte ebből nem következik. A törléspróba csak a saját, már befejezett kérésekre bizonyít fizikai törlést. URL-lejárat, támadó párhuzamos PUT és böngészős viselkedés további célzott próba; init/confirm/cleanup/DB-accounting még nincs implementálva.

## GitHub Actions unit CI – 2026-10-22

Vizsgált változat: `feature/unit-test-ci`, `fe5887d` main baseline utáni CI-iteráció. A szerző külön engedélyezte a meglévő tesztek Actions-futtatását. A workflow az `.nvmrc` szerinti Node-ot, root lockfile-t, `npm ci`, `npm run db:generate`, majd `npm test` parancsokat használja Ubuntu 24.04 alatt. Nincs service container, valódi credential vagy deployment; a DATABASE_URL szintetikus, a generálás nem kapcsolódik DB-hez.

Statikus ellenőrzés: workflow YAML és trigger-set, read-only permission, teljes SHA-pinek PASS (PyYAML). Az action-referenciák a hivatalos repositoryk v6 Git-refjeivel összevetve helyesek. Független workflow/security review nem talált javítandó hibát. A Node `yaml` modul első próbán nem volt telepítve; a YAML-ellenőrzés a meglévő Python/PyYAML használatával sikerült, dependency telepítése nélkül.

A helyi Prisma-generálás CI=true és a workflow szintetikus DATABASE_URL értékével PASS. A helyi `CI=true DATABASE_URL=<szintetikus URL> npm test` PASS: 8 backend suite / 213 teszt és 5 frontend fájl / 93 teszt, összesen **306**, 0 failed/skipped. Környezet: WSL, Linux Node 22.23.2, npm 10.9.8; meglévő függőségek, újratelepítés nélkül. A tényleges GitHub-hosted futás külön ellenőrzés; a statikus konfiguráció vagy helyi siker önmagában nem sikeres CI-futás. **Tényleges GitHub-hosted CI: PASS.** [Tests #1 futás](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/39751340008), workflow-commit `0ea63bd`, job `Unit tests` (119732390430). A GitHub API alapján minden lépés sikeres: checkout, Node setup, tiszta `npm ci`, Prisma-generálás, `npm test` és post lépések. A run a [PR #19](https://github.com/ngymarcy88/adattarolas-a-felhoben/pull/19) pull_request eseményére indult; nincs kézi triggerre vagy main-pushra vonatkozó külön futtatási bizonyíték ebben a bejegyzésben. Ez a futás a workflow-kódot igazolja; az eredmény dokumentálása későbbi docs-commitot eredményezhet.

A helyi link/secret/diff ellenőrzés PASS (160 helyi hivatkozás a PR előtti állapotban). A unit suite nem integrációs/böngészős működési bizonyíték.

## Auth kézi ellenőrzése és újraindítás utáni belépés – 2026-10-20

**Eredmény: PASS a szerző által visszaigazolt folyamatokra.** Ellenőrző: a szakdolgozat szerzője, saját helyi gépén. Módszer: kézi böngészős használat, majd az alkalmazás újraindítása és ismételt belépés. Ez szerzői fejlesztői ellenőrzés, nem AI által végrehajtott teszt, automatizált e2e vagy külső UAT.

- Kapcsolódó fejlesztési változat: `feature/full-app-compose`, `39e212b` (jelszómegjelenítés és élő követelmények), [PR #17](https://github.com/ngymarcy88/adattarolas-a-felhoben/pull/17). A ténylegesen futó image commitját a szerző nem adta meg külön; ez a verziókapcsolat fejlesztési referencia, nem ellenőrzött image-azonosító.
- Környezet: a szerző Windows gépén futó helyi Docker Compose-alkalmazás és böngésző. A Docker Desktop/Compose és a böngésző pontos verziója nincs rögzítve.
- Bemenet: a szerző által korábban létrehozott fiók és a hozzá tartozó helyes belépési adatok. Email, jelszó, cookie és token nem kerül a riportba.
- Bizonyíték: a szerző beszélgetésbeli visszajelzése. Először működő alkalmazást és fióklétrehozást jelzett, majd a „belépés → védett fiókoldal → kijelentkezés, újraindítás után ismét belépés” ellenőrzésére kifejezetten azt válaszolta, hogy működik. Képernyőkép, parancskimenet és közvetlen DB-lekérdezés nem érkezett.

| Azonosító | Lépés | Elvárt eredmény | Tényleges eredmény | Minősítés |
|---|---|---|---|---|
| AUTH-M01 | Fiók létrehozása a regisztrációs felületen | Létrejön a később belépésre használható fiók | A szerző sikeres fióklétrehozást jelzett | PASS, szerzői visszajelzés |
| AUTH-M02 | Belépés helyes adatokkal | A felhasználó eljut a védett fiókoldalra | A szerző visszaigazolta a sikeres belépést és fiókoldalt | PASS, szerzői visszajelzés |
| AUTH-M03 | Kijelentkezés a fiókoldalról | A felhasználó kijelentkezik | A szerző a folyamat kijelentkezési lépését is működőnek jelezte | PASS, szerzői visszajelzés |
| AUTH-M04 | Újraindítás, majd ismételt belépés ugyanazzal a fiókkal | A fiók az újraindítás után is használható | A szerző visszaigazolta az ismételt belépést | PASS, szerzői visszajelzés |

**Következtetés:** a pozitív auth-alapfolyamat és a fiók újraindítás utáni használhatósága kézzel kipróbált, a szerző által visszaigazolt. Az ismételt belépés a fiók megmaradásának felhasználói szintű bizonyítéka; nem teljes adatbázis- vagy MinIO-adatmegőrzési vizsgálat.

Külön még nem igazolt: kijelentkezés után a `/app` közvetlen újranyitásának tiltása/átirányítása, hibás jelszó és lejárt munkamenet, cookie-attribútumok böngészős vizsgálata, közvetlen DB-rekord és storage-próbaobjektum megmaradása. A jelszó-UX-re kapott általános „működik” visszajelzés nem jelent minden karakterfeltétel, billentyűzet/fókusz vagy autocomplete külön dokumentált próbáját. Képernyőkép később csatolható, de ebben a bejegyzésben nincs nem létező képmelléklet. A teljes SZD2-1 mérföldkő ezzel önmagában nem zárul le.

## Jelszómegjelenítés és élő regisztrációs policy – 2026-10-20

Vizsgált változat: `feature/full-app-compose`, `4744c69` utáni auth-kiegészítés. Környezet: WSL/Linux Node 22.23.2, npm 10.9.8; szintetikus jelszó-fixture-ök, mockolt auth/perzisztencia, Vue SSR template-render. A szerző új összetételi szabályokat kért; a 15-ös minimumot a NIST-forrás ellenőrzése után megtartottuk. Ez nem teljes NIST-megfelelőségi állítás.

| Ellenőrzés | Tényleges eredmény |
|---|---|
| `npm test` | PASS: 2 container-helper + 221 backend + 105 frontend = **328 unit/template teszt**; 0 failed/skipped |
| `npm run build` | PASS: Prisma-generálás, NestJS, vue-tsc és Vite production bundle |
| Link/secret/diff ellenőrzés | PASS: 140 helyi Markdown-link, tényleges credential nincs a forrásban/frontend bundle-ben; whitespace ellenőrzés sikeres |
| FE/BE regisztrációs policy | PASS: min. 15 kódpont, Unicode nagybetű/számjegy/írásjel vagy szimbólum; külön hiányzó feltételek, whitespace/zero-width nem speciális karakter; kódolt Unicode és 1024 UTF-8 bájtos határ |
| Élő visszajelzés | PASS: közös reaktív formból minden követelmény állapota frissül; a javított jelszó elavult mezőhibája törlődik; érvénytelen jelszó nem jut az API-ig |
| Mutatás/Elrejtés | PASS: külön mezők, változatlan jelszó és nincs submit; rejtés beküldéskor/dispose-kor, pending/siker/dispose után nincs újra megjelenítés; SSR type és ARIA controls/pressed, élő szöveges követelménylista |
| Meglévő fiók kompatibilitása | PASS unit szinten: login rövid és az új összetételnek nem megfelelő meglévő jelszót is ellenőriz, nincs automatikus jelszócsere |
| Független frontend/backend security review | Javítandó hiba nincs; policyparitás, Unicode/bájtkorlát, titokéletciklus, accessibility átnézve |

A korábbi fióklétrehozás a szerző visszajelzése, nem az új policy böngészős elfogadása. Ez az iteráció nem tartalmaz új integration/e2e suite-ot, DB-migrációt vagy dependencyt. Kézi újrateszt: rebuild után régi fiókkal login, minden jelszómező mutatása/rejtése, hibás regisztrációs jelszónál a pontos hiányok, majd mind a négy feltételt teljesítő, egyező jelszóval új szintetikus fiók. Billentyűzet/fókusz és jelszókezelő-autocomplete browser-próba még szükséges; az SSR nem interaktív browser-bizonyíték.


## Szerzői indítási visszajelzés – 2026-10-20

A szerző a Compose-útmutató után azt jelezte: az alkalmazás működik, fiókot létrehozott. Ez saját gépes, felhasználó által jelentett indulási és regisztrációs siker; nem független AI-futtatás és nem külső UAT. Ennél a korábbi visszajelzésnél a pontos futó commit/image és a teljes auth-/újraindítási folyamat még nem volt külön visszaigazolva. A későbbi szerzői ellenőrzés eredményét a riport elején található „Auth kézi ellenőrzése és újraindítás utáni belépés” bejegyzés rögzíti. Az ezt követően készülő jelszópolicy/UX-módosításnak még nincs szerzői újratesztelési eredménye. A korábbi Docker-hiány az akkori AI-kísérlet állapotát írja le.


## Teljes alkalmazás Docker Compose-konfigurációja – 2026-10-20

Vizsgált változat: `feature/full-app-compose`, `197cdec` baseline utáni Compose-iteráció. Környezet: Windows/WSL2, Node 22.23.2, npm 10.9.8. Bemenet: meglévő generált lokális `.env` (értékei nem publikáltak), szintetikus URL-fixture kódolt jelszóval. A várt viselkedés: encoded credential/query megőrzése a konténeres hostcserénél, hibás konfiguráció elutasítása, explicit bind-address validálása, sikeres fordítás és Compose-séma.

| Ellenőrzés | Tényleges eredmény |
|---|---|
| Windows Docker CLI `compose config --quiet` | PASS, a gyökérbeli `docker-compose.yaml` automatikus felfedezésével; feloldott credential nem került kiírásra |
| `npm run test:container` | PASS: 2 Node builtin unit teszt; encoded password, schema és biztonságos hibakezelés |
| `npm run test --workspace backend` | PASS: 8 suite / 215 teszt; bind alapérték és 0.0.0.0 elfogadása, hibás/üres bind elutasítása |
| `npm run build` | PASS: Prisma Client generálás, NestJS fordítás, vue-tsc és Vite production bundle |
| Független Docker/security review | Blokkoló hiba nincs: függőségi kapuk, nem root runtime, secret-kizárás és Nginx SPA fallback átnézve |
| Link/secret ellenőrzés | PASS: 140 helyi Markdown-link; tényleges `.env` credential nincs a forrásban vagy ellenőrzött frontend bundle-ben |
| Teljes Docker image build / indulás | NEM FUTOTT: a Docker Server nem érhető el; a Windows CLI `docker_engine` named pipe hiányát jelzi |

A frontend viselkedése nem változott, frontend unit suite ebben az iterációban nem futott újra. A Compose-config és a host build nem igazolja az image-építést, Nginx runtime-ot vagy a szolgáltatások együttműködését. A health kapu liveness, nem folyamatos DB/storage readiness.

Kézi elfogadás működő Docker motorral: `node scripts/init-env.mjs`, `docker compose up -d --build --wait`, majd `docker compose ps -a`: négy futó/healthy service, db-migrate és minio-init Exited (0). Ellenőrizendő közvetlen /register, /login és /app betöltése, szintetikus regisztráció → belépés → védett profil → logout, tényleges DB-rekord/cookie, privát bucket és korlátozott storage-azonosság. `docker compose down` és ismételt indítás után a DB és a nem érzékeny storage próbaobjektum maradjon meg; `down -v` nélkül. Ez még nyitott saját fejlesztői ellenőrzés, nem UAT vagy tiszta másik gépes telepítési bizonyíték.


## Regisztrációs és belépési felület – 2026-10-19

Vizsgált változat: `feature/registration-ui`, a `dfeec7d` main baseline utáni űrlap-iteráció. Környezet: Windows/WSL2, Linux Node 22.23.2, npm 10.9.8. Szintetikus név/e-mail/jelszó, mockolt API és tényleges Vue reaktív form-kezelő; SSR template-render és memory router. A meglévő backend és sémája változatlan; nincs új dependency, integration/e2e suite vagy CI.

| Ellenőrzés | Tényleges eredmény |
|---|---|
| `npm run test --workspace frontend` | PASS: 5 suite / **93 teszt**, 0 failed/skipped; az előző 55 frontend esethez képest 38 új |
| `npm run typecheck --workspace frontend` | PASS; a build a végleges tesztek/template-ek típusait is újra ellenőrzi |
| `npm run build --workspace frontend` | PASS: vue-tsc és Vite production bundle |
| Független frontend/security review | Nincs javítandó észrevétel; backendhez illeszkedő mezők, pending/dupla-submit, megszakítás/jelszóürítés, success/no-auto-login és ARIA-kapcsolatok átnézve |
| Link/secret/diff ellenőrzés | PASS: 136 helyi Markdown-link, tényleges credential nincs a repóban/ellenőrzött frontend bundle-ben; `git diff --check` sikeres |
| Backend regresszió | A baseline backend kódja változatlan, ebben a kizárólag frontend-szeletben nem futott új backend tesztkör. Az előző 213 backend teszt külön, korábbi bizonyíték; nem állítunk frissen futott 306-os teljes kört |
| Valódi browser/DB-próba | **NEM FUTOTT:** a beépített browser Node REPL ismét `sandboxCwd`/URI környezeti hibát adott. A backend perzisztencia nem változott, a korábban hiányzó valós DB-/cookie-elfogadás továbbra is nyitott |

A form unit tesztek a tényleges két oldal által közösen használt állapotkezelőt hívják: pontos register/login paraméterek, helyi kötelező/név/Unicode/jelszó-bájthatár/megerősítés, meglévő rövid jelszó loginja, beküldés alatti pending és dupla-submit tiltás, 400/409/429/kiesés és váratlan hiba biztonságos üzenete, retry, megerősített regisztrációs siker, auto-login hiánya, jelszóürítés és dispose utáni késői siker/hiba/navigáció kizárása. Az API-klienst 201/409 és hibás 200/204 regisztrációs státuszra is vizsgáltuk; confirmation nem kerül a backendhez. A template-próbák valódi Vue SSR-renderrel ellenőrzik a regisztrációs mezőket, label/ARIA/hibakapcsolatot, loading státuszt és disabled attribútumokat, siker után az űrlap helyetti login linket. Minden végleges elvárás teljesült.

A kezdeti két loading-template assertion tévesen a Tailwind `disabled:` osztályokat is disabled attribútumnak számolta; a teszt valódi attribútumra szűkítve, a termékkód változtatása nélkül javult. Ez nem loading-funkcióhiba volt. Az SSR-próba továbbra sem interaktív browser/DOM bizonyíték.

Kézi elfogadás: kezdőlap → regisztráció; hiányzó/hibás mező és eltérő jelszó érthető javítása; lassú kérés alatt nincs dupla beküldés; 201 után siker és login link, automatikus belépés nélkül; 409-nél biztonságos foglalt-email üzenet; 429 és szerverkiesés után újrapróbálás. Jó login → szerveres session-check → saját profil; rossz login után biztonságos hiba és ürült jelszó. Ellenőrizendő a valódi DB-rekord, browser-cookie, tab/fókusz, natív email-validáció, mobil layout és oldalváltás alatti megszakítás. Ne használj valódi személyes adatot vagy publikálj jelszót/tokenes képernyőképet. Regisztrációs success nem email-verifikáció, a kliensvalidáció nem backend-jogosultság.


## Védett backend végpont és frontend útvonal – 2026-10-19

Vizsgált változat: `feature/protected-route`, a `d18cc7b` main baseline utáni útvonalvédelmi iteráció. Környezet: Windows/WSL2, Linux Node 22.23.2, npm 10.9.8. Szintetikus profilok/jelszavak, mockolt fetch/Prisma-függőségek, tényleges Vue Router memory history és Vue SSR template-render. A már létező `/api/v1/auth/me` valódi védett backend végpontját használjuk, nem hoztunk létre mesterséges példavégpontot. Nincs új dependency, migráció, integration/e2e vagy CI.

| Ellenőrzés | Tényleges eredmény |
|---|---|
| `npm run test --workspace backend` | PASS: 8 suite / **213 teszt**, 0 failed/skipped |
| `npm run test --workspace frontend` | PASS: 4 suite / **55 teszt**, 0 failed/skipped; együtt **268**, az előző 228-hoz képest 40 új eset |
| `npm run typecheck` | PASS: Prisma generate + backend/frontend typecheck; a végső frontend build a módosított template-tesztek típusait is ellenőrzi |
| `npm run build` | PASS: Prisma generate, Nest build, frontend vue-tsc + Vite production bundle |
| Független frontend/security review | Nincs javítást igénylő találat; backend guard, API-validáció, navigációs versenyek, cookie/token határ és lifecycle átnézve |
| Helyi dokumentumlink/secret/diff ellenőrzés | PASS: 137 helyi Markdown-link; tényleges lokális credential nem található a repóban vagy ellenőrzött frontend bundle-ben; whitespace check sikeres |
| Valós böngészős próba | **NEM FUTOTT:** a beépített browser Node REPL környezeti `sandboxCwd`/URI hibával megállt; fallback Playwright Chrome bináris hiányzik (`/opt/google/chrome/chrome`). Nem telepítettünk új browser- vagy tesztfüggőséget |
| Valós DB + böngészős auth-folyamat | Továbbra is nyitott; az előző auth-iterációban a Docker daemon nem volt elérhető, ebben a szeletben a perzisztencia nem változott |

Backend-regresszió: a tényleges controller `/auth/me` metódusán a SessionGuard marad; DB-user hiánya és DB-hiba esetén nincs attached user. A korábbi suite a JWT nélküli/hibás tokent és a tényleges DB-lookup paramétereit is védi. Frontend input/lépések: credentialed login/me/logout; váratlan/érzékeny mező vagy hibás válasz kizárása; 401/400/403/429/503, hálózati hiba, teljes request/body timeout és megszakított JSON-read; a logout csak 204-et fogad el. Router: közvetlen `/app`, hamis kliensprofil, 401 login, kiesés retry, újraellenőrzés és lejárati elutasítás; régi siker/hiba és megszakított navigáció nem állíthat vissza elavult profilt vagy redirectet. Vue template-render: belépőmezők/autocomplete, ellenőrzés alatti adatrejtés, escaped profil és retry link. Elvárt/tényleges eredmények a végleges tesztkörben minden esetben egyeznek.

A template-render **nem** igazol böngészős hydrationt, űrlap-interakciókat, tényleges cookie-tárolást, history/back viselkedést, layoutot vagy külső UAT-ot. A login/logout handler dupla-submit, jelszóürítés és hibás logout viselkedése kódreview-val ellenőrzött, interaktív browser-próba szükséges. Egy kezdeti custom-renderer tesztharness hibásan klienskomponensként mountolta a Vitest node módban SSR-re fordított SFC-ket; ezt helyes Vue SSR template-próbára cseréltük, nem termékkódhibaként kezeltük.

Kézi elfogadás a Quickstart és API-ból szintetikus fiók létrehozása után: cookie nélkül közvetlen `/app` → login; rossz jelszó → biztonságos hiba és ürült jelszó; jó login → ellenőrzés → saját profil; refresh/back és lejárt/törölt cookie → új szerveres ellenőrzés; backend kikapcsolva → adatmentes retry oldal, visszakapcsolva retry → profil; sikertelen logout maradjon javítható hiba, sikeres logout után `/app` ne nyíljon meg új belépés nélkül. Ellenőrizendő a mobil elrendezés, billentyűzet/fókusz, localStorage/sessionStorage tokenmentesség és HttpOnly JS-hozzáférés tiltása. Tétlen oldalon nincs session-polling vagy cross-tab szinkron; backend guard minden védett kérésnél kötelező. Token/PII ne kerüljön screenshotba vagy logba.


## Login/logout/me HttpOnly cookie – 2026-10-19

Vizsgált változat: `feature/cookie-auth`, a `452239f` main baseline utáni auth-iteráció. Környezet: Windows/WSL2, Linux Node 22.23.2, npm 10.9.8. Szintetikus felhasználók/jelszavak/JWT-k. Valós JWT-könyvtár és a meglévő password suite-ban valós scrypt; AuthService unit függőségei mockoltak. Nincs migráció, frontend auth, új integration/e2e suite vagy CI.

| Ellenőrzés | Tényleges eredmény |
|---|---|
| `npm run test --workspace backend` | PASS: 8 suite / **210 teszt**, 0 failed/skipped |
| `npm run test --workspace frontend` | PASS: **18 teszt**, 0 failed/skipped; összesen **228**, az előző 171-hez képest 57 új eset |
| `npm run typecheck --workspace backend` | PASS |
| `npm run build --workspace backend` | PASS |
| Link-, secret- és whitespace-ellenőrzés | PASS: 136 helyi Markdown-link; helyi credentialérték nem került repóba/frontend bundle-be; `git diff --check` sikeres |
| Független security/backend review | Nem talált blokkoló hibát; same-site/HTTPS és stateless logout korlátai az API/ADR-010-ben rögzítve |
| `npm audit --json` | 20 moderate, 0 high/critical; az érintett csomagok a Jest/coverage dev-tooling ágán vannak; jsonwebtoken és közvetlen runtime függőségei nem szerepelnek az advisory-listában. Nem általános biztonsági megfelelőségi bizonyíték, auditfix nem része e szeletnek |
| Licencek | Rögzített `jsonwebtoken@9.0.3`, `@types/jsonwebtoken@9.0.10`: MIT, package metadata alapján. Nincs külső auth-provider vagy adatküldés |
| Kézi HTTP smoke, buildelt tényleges AppModule | PASS: tényleges route/DTO/Origin/guard/scrypt/JWT és cookie response-headerek, **mockolt perzisztenciával**, DB-connect nélkül. Register → login → me → logout → cookie nélküli 401; egységes ismeretlen-user/rossz-jelszó hiba, no-store/HttpOnly/Lax/Path, tokenmentes JSON, idempotens logout, másolt token ADR szerinti replay-korlátja, hibás/dupla cookie, törölt user, DB-hiba/recovery és közös attempt-limit ellenőrizve. Nem valós DB-/browser-igazolás |
| Valós PostgreSQL-/browser-próba | **NEM FUTOTT:** Docker Server nem érhető el (`docker_engine` named pipe hiányzik); frontend auth nincs. A valós perzisztencia, böngészős cookie-tárolás/JavaScript-hozzáférés és production HTTPS környezet külön elfogadási kapu |

Unit-bemenetek és elvárt/tényleges ágak: pontos login DTO, shared email-normalizálás, változatlan jelszó és regisztrációs erősségtől külön login; HS256/issuer/audience/iat/exp/UUID/TTL, más kulcs/algoritmus, hiányzó claim, jövőbeli claim és lejárati határ elutasítása; túlméretes/dupla cookie és bearer figyelmen kívül hagyása; helyi/production cookie-opciók és azonos attribútumú clear; hibás jelszó/ismeretlen email azonos 401 és dummy verify; DB/KDF/sign hibák biztonságos kezelése; register/login közös párhuzamosság és felszabadítás; törölt DB-user 401; idempotens Origin-védett logout. Minden unit-elvárás teljesült. Tesztkód: `backend/test/cookie-auth.spec.ts`, módosított registration/environment/error tesztek.

Kézi következő próba: Quickstart és szintetikus regisztráció után az [API](../03_design/api.md#get-authme) curl-folyamata (200 login + cookie → 200 me → 204 logout → 401 me), valódi User rekorddal. Böngészőben igazolandó a credentials/include működése, HttpOnly miatti JS-olvashatatlanság, tárolási hely, same-site és production Secure/HTTPS; token ne kerüljön képernyőképbe, logba vagy localStorage-ba. Logout nem vonja vissza a korábban másolt JWT-t: ez elfogadott ADR-010 korlát, nem elvárt szerveroldali revokáció. Terhelési benchmark és külső UAT nem készült.


## Backend regisztráció – 2026-10-19

Vizsgált változat: `feature/backend-registration`, a `43f1827` main baseline utáni regisztrációs iteráció. Környezet: Windows/WSL2, Linux Node 22.23.2, npm 10.9.8. Szintetikus adatok, valós scrypt a korábbi password suite-ban; a regisztrációs unit suite Prisma/hash mockot használ. Nincs új npm-függőség, migráció vagy integration/e2e/CI suite.

| Ellenőrzés | Elvárt / tényleges eredmény |
|---|---|
| `npm test` | PASS: 7 backend suite / **153 backend + 18 frontend = 171 teszt**, 0 failed/skipped; az előző 109-hez képest 62 új eset |
| `npm run typecheck --workspace backend` | PASS |
| `npm run build --workspace backend` | PASS |
| Független backend/security review | A Prisma 7 adapter-specifikus unique meta kezelése javítva és unit tesztelve; ismételt review szerint nincs további blokkoló észrevétel |
| Kézi HTTP smoke, buildelt tényleges AppModule | PASS: loopback/ephemeral port, tényleges route/guard/DTO/scrypt; **mockolt Prisma-adattárolás**, startup DB-connect kihagyva. HTTP 201/400/403/409/429/503, safe usermezők, no-store, request ID, nincs Set-Cookie; hash visszaellenőrizve, 503 után új kérés sikeres. Ez nem valós DB-/CORS-/telepítési bizonyíték |
| Link- és secret-ellenőrzés; `git diff --check` | PASS: 135 helyi Markdown-link; helyi credentialérték nem került repóba/frontend bundle-be; whitespace check sikeres |
| Valós PostgreSQL-es regisztráció | **NEM FUTOTT:** a Windows Docker CLI Server nem érhető el (`docker_engine` named pipe hiányzik). Nincs állítás tényleges DB-írásról vagy DB-concurrency bizonyításáról |

Unit bemenetek/lépések: DTO-normalizálás, extra mezők/null/array/rossz típus, email/name/password határok, Unicode/vezérlőkarakter; Origin-hiány/eltérés; öt peer-próba után hatodik elutasítás, időablak lejárta és 1024 peerállapot telítése/felszabadítása; szerverkvóta és csak hash-t tartalmazó Prisma create; publikus response allowlist és ISO dátum; ismételt email P2002 (legacy és tényleges pg-adapter shape); egyidejű drága kérés elutasítása és minden hiba utáni kapacitás-felszabadítás; biztonságos HTTP-mapping és új config-határok. Elvárt eredmény minden pozitív/negatív ág szerint teljesült; tesztkód: `backend/test/registration.spec.ts`, `environment.spec.ts`, `http-exception.filter.spec.ts`.

Még kézzel ellenőrzendő: Docker/Quickstart után az [API](../03_design/api.md#post-authregister) curl példájával 201 és valós `User` rekord (normalizált email, scrypt hash, nulla used/reserved, szerverkvóta); ismétlés és párhuzamos azonos email nem készít második rekordot, 409 megfelelő; Origin nélkül 403; rossz input 400. Ne kerüljön valódi jelszó/hash vagy személyes adat screenshotba/logba. Nem készült terhelési benchmark, külső UAT, login/cookie, UI, audit vagy email-verifikáció.


## Jelszóhash/check szelet – 2026-10-19

Vizsgált változat: `feature/password-hashing`, a `63e1469` main baseline utáni PasswordService-iteráció. Környezet: Windows/WSL2, Node 22.23.2, npm 10.9.8. Szintetikus unit-jelszavak, valós scrypt `N=131072/r=8/p=1` profillal; a költség tesztben sem csökkentett. Nincs DB-/HTTP-művelet vagy új függőség.

| Ellenőrzés | Tényleges eredmény |
|---|---|
| Új password unit suite a teljes futtatásban | PASS: **35 teszt** |
| `npm test` | PASS: 6 backend suite / **91 backend + 18 frontend = 109 teszt**, 0 failed/skipped |
| `npm run typecheck --workspace backend` | PASS |
| `npm run build --workspace backend` | PASS |

A tesztek ellenőrzik a hash alakját/DB-mezőbe férését, a különböző saltokat, helyes/hibás jelszót, független Python `hashlib.scrypt` fixture elfogadását, whitespace és Unicode megőrzését, 72 bájton túli eltérést, ASCII/multibyte UTF-8 határokat, nem párosított surrogate és nem-string bemenet elutasítását. Malformed/unknown/eltérő költségű rekord nem indít KDF-et; a helyes alakú módosított digest elutasított. A randomforrás és scrypt hibái mockoltak, biztonságos kivételt adnak.

A végleges 35 esetet a teljes kör futtatta; a salt/digest végére tett sortörésre külön negatív esetek is vannak. A service nem logol, nem ír adatbázisba, nincs auth-végpontba kötve. A jelszóerősségi policy, dummy verify/enumeration-védelem, rate limit és párhuzamos terhelési mérés későbbi auth-feladat. Timing-benchmark, coverage, új integration/e2e vagy CI nem készült. Döntés és korlátok: [ADR-014](../02_architecture/adr/ADR-014-password-hashing.md).

## PR #10 review-javítás – 2026-10-19

Vizsgált változat: CloudVault 0.1.0, a `131e3cd` baseline utáni 415-hibamapping javítási iteráció. Környezet: Windows/WSL2, Node 22.23.2, npm 10.9.8. A korábbi scaffold baseline eredményei alább megmaradnak.

A Copilot-észrevétel helyes volt: a body-parser `charset.unsupported` és `encoding.unsupported` hibái nem Nest `HttpException` példányok; a filter korábban `500 INTERNAL_ERROR` választ adott. A javítás mindkettőt `415 UNSUPPORTED_MEDIA_TYPE` válaszra képezi, üres details és request ID mellett. A klienshibák nem kerülnek 5xx hibaként a loggerbe.

| Ellenőrzés | Tényleges eredmény |
|---|---|
| Két új regressziós eset a javítás előtt | 2 FAIL, 8 PASS: az elvárt 415 helyett 500; a hiba reprodukálva |
| `npm test` a javítás után | PASS: 56 backend és 18 frontend, összesen **74 unit teszt**, 0 failed/skipped |
| `npm run typecheck --workspace backend` | PASS |
| `npm run build --workspace backend` | PASS |
| Elkülönített NestJS HTTP-próba a buildelt filterrel | PASS: két nem támogatott charset/encoding kérés 415, biztonságos wrapper és egyező request ID; health 200 és hibás JSON 400 változatlan |

A HTTP-próba ideiglenes, adatbázis nélküli Nest-modult használt a tényleges HealthControllerrel, request-ID middleware-rel, filterrel és alapértelmezett body-parserrel; a próbaszerver utána leállt. A teljes lokális stack nem futott e review-javítás próbájánál: a Docker daemon nem volt elérhető.

Az új esetek a státuszkód mellett a hibakódot, a titokmentes választ, az üres details-t, a request ID-t és a 4xx logolásának hiányát ellenőrzik. A frontend forrása nem változott; új frontend build nem futott. Coverage-mérés, új integration/e2e suite vagy CI nem készült.

## Lokális technikai alap – 2026-10-19

Hatókör: scaffold, konfiguráció, health, hibakezelés, kezdeti adatbázisséma és lokális infrastruktúra. Auth, feltöltés, import és processor még nincs; ezek tesztelése nem tekinthető teljesítettnek.

Környezet: Windows/WSL2, Node 22.23.2, npm 10.9.8, Docker Engine 26.1.1 és Compose 2.27.0. PostgreSQL 17.9; a MinIO/mc rögzített forráscommitból épül (ADR-013). A gépen a WSL Docker-integráció nincs bekapcsolva: az infrastruktúra-próba a telepített Windows `docker.exe` CLI átmeneti PATH-wrapperével futott. A README normál `docker` parancsához az adott WSL-disztribúció Docker-integrációját engedélyezni kell. Globális Docker-beállítást nem módosítottunk.

## Automatikus unit és fordítási eredmények

| Parancs | Eredmény |
|---|---|
| `npm ci --no-audit --no-fund` | PASS: tiszta telepítés a root lockfile-ból, 802 csomag |
| `npm test` – backend Jest | PASS: 5 suite, 54 teszt; 0 failed/skipped |
| `npm test` – frontend Vitest | PASS: 1 fájl, 18 teszt; 0 failed/skipped |
| `npm run typecheck` | PASS: mindkét workspace |
| `npm run build` | PASS: NestJS és Vite production build |
| `npm run db:migrate:dev -- --help` | PASS: a Prisma súgóját adja, a kapcsolótovábbítás működik |

Összesen **72 unit teszt PASS**. Backend: konfiguráció, request ID, hibamaszkolás, health és mockolt Prisma-életciklus. Frontend: publikus API URL és health kliens, hibás válaszok és hálózati/abort hiba. A Vue komponens DOM-viselkedése nincs automatizáltan lefedve. Coverage nem lett mérve; integration/contract/e2e tesztkészlet és CI nincs bevezetve.

## Manuális infrastruktúra-ellenőrzés

Ezek egyszeri fejlesztői futtatási próbák, nem automatikus integration/e2e tesztkészlet és nem külső UAT.

| Próba | Eredmény |
|---|---|
| `npm run env:init`, majd ismételt futtatás és tartalomhash összevetése | PASS: létrehozás után a meglévő `.env` változatlan, credential nincs kiírva |
| Compose config validálás és `npm run infra:up` | PASS: PostgreSQL és MinIO healthy, forrásból épített szerver/kliens; privát bucket és app user elkészül |
| Ismételt MinIO-init | PASS: sikeres, a meglévő bucket megmarad |
| Anonymous bucket hozzáférés | PASS: HTTP 403 |
| App identity object PUT/GET/DELETE és tartalom-összevetés | PASS: ideiglenes próbaobjektum létrejött, olvasható volt és törölve lett |
| App identity admin-hozzáférés | PASS: megtagadva |
| Frontend origin MinIO CORS preflight | PASS: a konfigurált origin engedélyezett; a majdani upload-adatút külön validálandó |
| `npm run db:validate`, `npm run db:generate`, `npm run db:migrate` | PASS: schema valid, kliens generálva, egy migráció alkalmazva |
| Ismételt `npm run db:migrate` | PASS: nincs függő migráció |
| Prisma migrate diff az élő DB és schema között | PASS: `No difference detected` |
| Épített backend `npm run start --workspace backend` | PASS: elindult, Prisma PostgreSQL-kapcsolat sikeres |
| HTTP health, CORS, request ID és hibaválasz | PASS: health 200, engedélyezett credentialed origin; idegen origin 403; biztonságos 404/hibás JSON 400, érvénytelen request ID cseréje |
| `npm run dev:frontend` és HTML HTTP-próba | PASS: Vite elindult, HTML 200 és Vue entrypoint kiszolgálva; renderelt állapot nincs ellenőrizve |
| Repository Markdown-link, whitespace, ignore és secret ellenőrzés | PASS: minden vizsgált helyi link feloldódik, nincs diff whitespace-hiba; `.env`, generált kliens és build ignore-olt; valós helyi credential nincs repository-fájlban vagy frontend JS-bundle-ben |
| Nyolc negatív SQL-próba, rollbackelt tranzakcióban | PASS: negatív usage, kvótatúllépés, túlméretes fájl, ACTIVE detected MIME nélkül, hibás soft-delete dátumok, más owner megosztása, túl rövid expiry, hibás token hash mind elutasítva |

Az SQL-próba szintetikus adatot használt és rollbackelt; nincs valós személyes adat. A DB-constraint nem helyettesíti a későbbi szolgáltatásszintű authorizationt, tranzakciós kvótakezelést vagy lifecycle-teszteket.

## Böngészős ellenőrzés korlátja

A beépített böngésző Node REPL-je `sandboxCwd is not a local file URI` környezeti hibával nem indult. A külön Playwright böngésző sem indult, mert a hoston hiányzik a Chrome binary (`/opt/google/chrome/chrome`). Ezért vizuális/renderelt UI-ellenőrzés nem igazolt; a frontend API-kliensét unit tesztek és a futó Vite HTTP-próba ellenőrzi. Emberi teendő: a README frontend URL-jén a sikeres kapcsolat, az API leállításakor a hiba és az újraellenőrzés megtekintése.

## Függőségek és korlátok

A 2026-10-19-i `npm audit --omit=dev --json` eredménye **0 ismert sérülékenység**. A teljes audit **20 moderate, 0 high, 0 critical** érintettséget jelez egyetlen gyökérokból: a Jest/ts-jest fejlesztői lánc tranzitív `sprintf-js <=1.1.3` függőségének [DoS advisory-ja](https://github.com/advisories/GHSA-hp3w-g68c-fv3c). Nincs javított upstream sprintf-js verzió az ellenőrzött registry-metaadat szerint; az audit major downgrade javaslata nem került alkalmazásra. A tesztek nem fogadnak külső formátumsztringet. Új függőségfrissítéskor újra ellenőrizendő; a teljes audit nem tiszta.

A közvetlen dependency-verziók és npm-források lockfile-ban rögzítettek; a MinIO base image tagek nem digestre rögzítettek, a build nem bitazonos reprodukció. Container-image CVE- és teljes tranzitív licencaudit nem történt. Másik gépes telepítés és külső UAT továbbra is nyitott. A health csak liveness; a backend induláskor kapcsolódik PostgreSQL-hez, folyamatos readiness vagy storage adapter még nincs.

## A próba során javított hibák

- Az eredeti NestJS 12 ESM-függőségei nem futottak a választott CJS/Jest transzformációval. NestJS 11.2.7, Config 4.0.4 és CLI 11.0.24 mellett történik a végső ellenőrzés.
- Független review során javítva lett a gyökér `db:migrate:dev` script kapcsolótovábbítása; `--help` már a Prisma migrate dev súgóját adja.
- Két TypeScript-hiba (CORS callback paraméterek és teszt request cast) javítva lett.
- A kezdeti npm proxykapcsolat megszakadt; a projekt `.npmrc`-je és a lockfile publikus npm-registryt használ.
- A MinIO kliens image-e nem volt hozzáférhető; rögzített upstream forrásból épül a Docker multi-stage buildben.

## Kézi multipart szüneteltetés és folytatás – 2026-11-23

Helyi Docker Compose, PostgreSQL 17.9 és MinIO, alkalmazáscommit `d0a8509`. A felhasználói böngészős próba bemenete a szintetikus `multipart-xl.png` (87 492 143 bájt, 17 rész). A HAR részkéréseit feltöltésenként csoportosítva az egyik futásban a 12. rész szakadt meg, a másikban a 6. és a 10. rész. A megszakadt kérésekhez nem érkezett HTTP-státusz. A folytatás után csak ezek a részek indultak újra. A már 200-as választ kapott részekhez nem indult új PUT. Mindkét feltöltés sikeres megerősítéssel zárult. Ez a böngészőből indított szüneteltetés bizonyítéka. A restart, az objektumhash és a DB-kvóta egyezése e napló alapján nyitott.

Külön felhasználói észrevétel és képernyőképes bizonyíték, hogy az azonos méretű, eltérő tartalmú fájl újraválasztása tartalmi hibát adott. A helyes fájl kiválasztása után a gomb a visszaszámlálás végéig tiltva maradt. A beküldött HAR ezt a hibás újraválasztást nem tartalmazza. A nyers HAR a repón kívül marad.

### Kiinduló állapot és kézi esetek

A 2026. november 23-án 10:40-kor (Europe/Budapest) rögzített kiinduló állapotban mindkét tesztfióknál sikeres volt a regisztráció, a belépés és a munkamenet-ellenőrzés. Fiókonként 0 bájt volt a használt és lefoglalt hely, 1 GiB-os kvóta mellett. A vizsgált adatbázisban nem volt fájl, import vagy feldolgozási feladat. A MinIO-ban nem volt kész objektum vagy nyitott multipart feltöltés. A beállított részméret 5 242 880 bájt volt.

| Eset és lépés | Elvárt eredmény | Tényleges eredmény és bizonyíték |
|---|---|---|
| Normál feltöltés, `small.png` (12 420 bájt) | A kép feltöltése sikeresen lezárul. | **PASS, felhasználói visszajelzés:** a feltöltés sikerült. A megnyithatóságra és a tárolt objektum hashére ehhez az esethez nincs külön bizonyíték. |
| A nagy kép szüneteltetése aktív rész-PUT közben, majd folytatása | A sikeresen fogadott részek megmaradnak, a megszakadt rész és a hiányzó részek továbbmennek. | **PASS a vizsgált esetekben, HAR:** két külön 17 részes feltöltés, a 12., illetve a 6. és 10. rész megszakításával. Egyik futásban sem küldte újra a kliens a már sikeres részeket. Mindkét megerősítés HTTP 200 választ adott. |
| Azonos méretű, eltérő SHA-256 hashű kép kiválasztása szünetelő feltöltésnél | A rendszer a tartalmi eltérést jelzi és elutasítja a fájlt. | **PASS az elutasításra, képernyőkép:** a felület tartalmi eltérést jelzett. A helyes fájl kiválasztása után felesleges 60 másodperces visszaszámlálás maradt. A klienskód a hiányzó Retry-After fejléc alapértékét erre a hibára is alkalmazza. |
| `invalid-signature.png` és `truncated.png` feltöltése | Az érvénytelen fejlécre hiba jelenik meg. Az érvényes PNG-aláírású csonka fájl feltöltése a jelenlegi aláírás- és hash-ellenőrzés mellett sikerülhet. | **Megfigyelt eredmény, képernyőképek:** a hibás aláírású fájlt a felület elutasította, a csonka fájl feltöltését sikeresnek jelezte. A csonka fájl kisképét és nagy előnézetét külön kell ellenőrizni. |
| Kiskép megjelenése a feltöltés után | A felület az eredményt vagy a feldolgozási hibát jelzi. | **Részleges eredmény, képernyőkép:** a két 13,9 MiB-os kép kisképe elkészült, a két 83,4 MiB-os képnél sikertelen feldolgozás látszott. A késés mértéke és a hiba oka még ismeretlen. |

Nyitott az oldalfrissítés, az új belépés, a backend és MinIO újraindítása utáni folytatás, a tulajdonosi elkülönítés, a vegyes köteg fájlhibáinak elszigetelése, valamint az objektumhash és a végső DB/storage/kvótaegyezés. A két sikeres szüneteltetési próba nem helyettesíti a hálózati megszakítás külön ellenőrzését vagy a 10/50 képes mérést. A hibák a [későbbi UI-feladatoknál](../01_product/ux_flows.md#későbbi-ui-feladatok) követhetők.

## Javítás: azonnali folytatás a helyes fájl kiválasztása után – 2026-11-23

**Környezet:** a `fix/multipart-resume-cooldown` ág, `3e3e3ea` alapcommit, WSL Node 22.23.2/npm 10.9.8, helyi Docker Compose és Chromium. Az első böngészős futásnál a gomb a felület következő időzítéséig még tiltva maradt, mert a nulla várakozás időpontként került a sorba. A javított állapot külön jelöli, ha nincs várakozás.

**Böngészős újrateszt – PASS:** szintetikus tesztfiókkal elindítottuk a 17 részes, 87 492 143 bájtos PNG feltöltését. A második rész kérését a böngészőben visszatartottuk, majd a panelen szüneteltettük a feltöltést. Az azonos méretű, eltérő tartalmú PNG-re a szerver 409-et adott Retry-After nélkül, a panel jelezte a tartalmi eltérést. Az eredeti fájl kiválasztásakor a gomb azonnal engedélyezett volt. A folytatás ugyanarra az átvitelre 200-as választ kapott, és a panel sikeres feltöltést jelzett.

**Frontend ellenőrzések – PASS:** 458 Vitest eset, típusellenőrzést is tartalmazó build, Compose frontend build és health. Az automatizált esetek lefedik a tényleges Retry-After késleltetést, a fejléc nélküli 429-es alapvárakozást és a függőben lévő 202-es megerősítést. A böngészős próba a fájlújraválasztásra vonatkozott.

## Kiskép megjelenési ideje és a bemeneti korlát – 2026-11-23

**Környezet:** helyi Docker Compose, Chromium, PostgreSQL 17.9 és MinIO. A kiinduló frontend az 1-es javítás ága (`2afcaa7`), az új a `fix/thumbnail-feedback` frontend. A bemenet a két szintetikus PNG, egyenként feltöltve. A soridő a PostgreSQL-ben a job és az első attempt létrejötte közti idő, a feldolgozási idő az attempt létrejöttétől a job befejezéséig tart. A böngészős mérés a confirm HTTP 200 válaszától a kiskép dekódolásáig, nagy képnél a korlátjelzés megjelenéséig tartott.

| Bemenet és frontend | Soridő | Feldolgozás | Böngésző |
|---|---:|---:|---:|
| 13,9 MiB, 10 másodperces lekérdezés | 1 178 ms | 409 ms | 10 405 ms, kiskép megjelenik |
| 13,9 MiB, 5 másodperces lekérdezés | 793 ms | 396 ms | 5 775 ms, kiskép megjelenik |
| 83,4 MiB, 10 másodperces lekérdezés | 717 ms | 24 ms | 5 759 ms, általános hiba |
| 83,4 MiB, 5 másodperces lekérdezés | 230 ms | 16 ms | 870 ms, méretkorlátot jelző szöveg |

A nagy fájlnál a DB mindkét futásban végleges `PROCESSOR_INPUT_LIMIT` kódot adott. Az eredeti mindkét böngészős próbában megnyitható volt. A 32 MiB-os bemeneti határ a dekódolás előtt érvényesül. A kisebb kép feldolgozása mindkét alkalommal 0,5 másodpercen belül véget ért, a böngésző főleg a következő státuszlekérdezésre várt. A táblázat egy-egy érvényes mintát mutat. A megjelenési idő a worker és a kliens lekérdezési ciklusától függ. A kiinduló próbán egy ismétlés a korábbi azonos nevű kártyát mérte, ezt kizártuk.

A státuszlekérdezés egyszerre legfeljebb 20 látható kártyát kérdez le, egy aktív kéréssel és legalább 5 másodperc két indítás között. A terminális állapotoknál leáll. A gyorsítás a megjelenés idejét célozza, a worker és a dekóder erőforráskorlátai változatlanok.

**Záró ellenőrzés az 1-es javítást is tartalmazó ágon – PASS:** 459 frontendteszt, típusellenőrzés, build és egészséges Compose frontend. Chromiumban a kiskép 5 760 ms alatt jelent meg. A nagy kép kártyája a méretkorlátot jelezte, az eredeti megnyílt.

## Az üres galéria képválasztója – 2026-11-23

**Környezet:** a `fix/gallery-upload-picker` ág, `34c0fa3` alapcommit, helyi Docker Compose és Chromium, új fiók üres galériával. **PASS:** 1366×1050-es nézetben az egérkattintás, 390×640-es nézetben a Tab és Enter ugyanazt a többfájlos mezőt nyitotta meg. A fájlmező megkapta a fókuszt, a `small.png` bekerült a feltöltési sorba, és a „Feltöltés indítása” gomb elérhetővé vált. Az URL töredéke üres maradt, és egyik kiválasztás sem indított importkérést.

**Frontend ellenőrzések – PASS:** 459 Vitest eset, típusellenőrzés, build és Compose frontend health. Az üres állapot sablontesztje ellenőrzi, hogy a művelet le van tiltva, amikor a feltöltőpanel nem fogad új fájlt.

## Általános fájlok és előnézet – 2026-11-23

**Környezet:** `feature/general-file-storage`, `b523088` alapcommit, helyi Docker Compose, Chromium, PostgreSQL 17.9 és MinIO. Új szintetikus fiókok és fájlok.

- **Vegyes import – PASS:** egy feltöltési kötegben szintetikus HTML, hibás PNG-aláírású fájl, érvényes aláírású csonka PNG és normál PNG. Mind a négy fájl aktív lett. A HTML és a hibás aláírású fájl általános fájlként jelent meg. A csonka képnél a kártya és az előnézeti párbeszédablak sérült képet jelzett, a normál PNG kisképe és eredetije sikeresen megjelent.
- **Letöltés és tulajdonos – PASS:** a HTML böngészős letöltése az eredeti fájlnévvel indult. A MinIO válasza `application/octet-stream`, `attachment`, a letöltött bájtok egyeztek az eredetivel. Inline előnézet HTTP 415, munkamenet nélküli letöltés 401, másik fiók letöltési kérése 404.
- **Elszámolás – PASS:** négy aktív eredeti 12 569 bájt, kész származtatott eredmény 3 164 bájt, használt összesen 15 733 bájt, foglalt 0 bájt. Az általános fájlokhoz nulla képfeldolgozási feladat tartozott.
- **Folytatás újratöltés után – PASS:** a 10 485 769 bájtos általános fájl második részének kérését visszatartottuk, szüneteltettük a feltöltést, majd frissítettük az oldalt. Az import újbóli megnyitása és a fájl kiválasztása után csak a 2. és 3. részhez indult új PUT, a feltöltés befejeződött.

**Automatizált ellenőrzések – PASS az érintett tesztek ismétlése után:** 1 255 backend-, 461 frontend- és 3 segédteszt összesítve. Az első kör régi listaszűrési és címkeelvárást, hiányzó tesztkomponens-importot és általános kártyán megjelenő felesleges újrapróbálást tárt fel. A javítás után az érintett négy tesztfájl zöld lett. A teljes típusellenőrzés, a build és a Compose health ellenőrzése is sikerült.

## Folytatható feltöltés valós elfogadási próbái – 2026-11-23

**Környezet:** `main` `439b76a`, a futó Compose-kód faállapota egyezik az `f2f87fa` commitéval. Helyi Chromium, Docker Compose 2.27.0, Node 22.23.2, PostgreSQL 17.9 és MinIO, elkülönített szintetikus fiókok. A vizsgált alapértelmezett részméret 5 242 880 bájt.

| Próba | Elvárt eredmény | Tényleges eredmény és bizonyíték |
|---|---|---|
| Hálózat megszakítása a 2. rész küldése közben | Az első, már visszaigazolt rész megmarad. A félbemaradt rész újraküldhető. | **PASS a vizsgált esetben.** A 14 523 378 bájtos `multipart-large.png` első PUT-ja 200-at kapott. Feltöltési sebességkorlátozás mellett a 2. PUT indulása után a Chromium offline állapotba került, a kérés `net::ERR_ABORTED` jelzéssel állt le. Visszakapcsolás után csak a 2. és 3. rész ment fel. A MinIO-ból letöltött teljes fájl SHA-256 értéke egyezett a bemenetével. |
| Szüneteltetés és folytatás | Ugyanaz az átvitel folytatódik, a kész részek nem mennek újra. | **PASS, korábbi kézi Chromium/HAR-próba.** A [két 17 részes alkalmazáspróbában](#kézi-multipart-szüneteltetés-és-folytatás--2026-11-23) csak a megszakadt 6., 10. vagy 12. rész indult újra, a megerősítés mindkét alkalommal 200 volt. |
| Oldalfrissítés és fájl újraválasztása | Az import visszakereshető, a kész részek megmaradnak. | **PASS.** Az offline próba folytatása oldalfrissítés, a meglévő import megnyitása és az eredeti fájl kiválasztása után történt. Az 1. részt nem küldte újra, a fájl egyszer jelent meg a listában. Az [általános fájlos próbában](#általános-fájlok-és-előnézet--2026-11-23) külön futásban ugyanez teljesült. |
| Téves fájl újraválasztása | Azonos méretnél is elutasítja a más tartalmú fájlt. Az eredetivel folytatható ugyanaz a feltöltés. | **PASS, korábbi valós böngészős újrateszt.** Az [újraválasztás próbájában](#javítás-azonnali-folytatás-a-helyes-fájl-kiválasztása-után--2026-11-23) a téves fájl 409-et kapott, az eredeti azonnal folytatható volt, és sikeres lett a feltöltés. |
| Munkamenet hiánya és lejárt feltöltési URL | Bejelentkezés nélkül nincs folytatás. Új belépéssel folytatható ugyanaz az átvitel, a lejárt URL helyett kérhető új. | **PASS a jogosultságra és a linkmegújításra, valós HTTP.** Munkamenet nélkül a resume 401, új belépés után ugyanarra az átvitelre 200. A MinIO a ténylegesen lejárt rész-URL-t 403-mal elutasította. Az új URL-lel a PUT és a complete 200-at kapott. A munkamenet hiányát üres sütitárral vizsgáltuk. A JWT természetes lejárata és a lejárt link kliensoldali automatikus újrapróbálása ebben a futásban nem szerepelt. |
| Másik felhasználó importja és részei | A másik fiók nem fér hozzá, és nem kap rész-URL-t. | **PASS, valós HTTP.** Másik fiókból az import olvasása, az átvitel státusza, a resume és a rész-URL kérése egyaránt 404. |
| Eltérő hibájú fájlok egy kötegben | Az egyik fájl hibája mellett a többi feltöltése és feldolgozása továbbmegy. | **PASS.** Az üres fájl helyi validációja hibát jelzett. A csonka PNG feltöltése sikerült, csak a kisképe hibázott (`PROCESSOR_INPUT_INVALID`). A normál PNG feltöltése és kisképe elkészült. A böngészős fiók végén 3 aktív eredetit és 2 kész kisképet tartalmazott, beleértve a folytatott nagy képet. A PostgreSQL és a MinIO szerint 14 535 846 bájt eredeti + 82 404 bájt kiskép = 14 618 250 bájt használt hely, a foglalás nulla. |
| Ismételt complete és confirm | Ugyanaz az aktív fájl marad, dupla objektum, job, audit vagy kvótaterhelés nélkül. | **PASS, valós böngészőszintű HTTP, PostgreSQL és MinIO.** A `small.png` rendes feltöltése után mindkét végpontot még kétszer visszajátszottuk. Minden válasz 200 volt, végig ugyanaz az aktív fájl. A MinIO-ban egy eredeti (12 420 bájt) és egy kiskép (3 164 bájt) volt. A DB-ben egy sikeres átvitel, egy job és egy megerősítési auditbejegyzés maradt, 15 584 bájt használattal és nulla foglalással. A letöltött eredeti SHA-256 értéke egyezett. |

A lejárati HTTP-próba első utólagos confirm kérése PowerShellből 400-at adott. Ebben a szintetikus esetben a tárolói objektum elkészült, de az alkalmazásrekord függő maradt 12 420 bájt foglalással. Az esetet nem számítjuk sikeres megerősítésnek, és a foglalást nem oldottuk fel. A confirm és az ismétlés külön, a böngésző törzs nélküli kérésével sikerült a fenti esetben. A nyers kérési napló, a sütik és az aláírt URL-ek nem kerültek a repóba.

A szolgáltatások újraindítása alatti helyreállítás külön, az alábbi szakaszban szerepel. A teljes 10/50 képes összehasonlító mérés nyitott.

## Backend- és tárolóhibák utáni multipart helyreállítás – 2026-11-23

**Környezet:** `main` `439b76a`, helyi Docker Compose 2.27.0, Chromium, PostgreSQL 17.9 és MinIO. A próbák szintetikus fiókokat és fájlokat használtak. A backend és a MinIO újraindításakor megmaradtak a kötetek. Az elvesztett válaszokat egy külön, csak konténeren belüli loopbackre kötött backend és két tesztproxy idézte elő. Ezek a meglévő PostgreSQL-t és MinIO-t használták, és a próba végén leálltak.

| Próba | Elvárt eredmény | Tényleges eredmény és bizonyíték |
|---|---|---|
| Backend újraindítása részben feltöltött fájlnál | A tartós import és a tárolóban lévő rész megmarad. | **PASS.** A böngésző feltöltötte a 14 523 378 bájtos PNG első részét, majd a második rész előtt szüneteltettük a feltöltést. A `docker compose restart backend` után ugyanaz az átvitel `OPEN`, ugyanazzal az 1. kész résszel. |
| Valódi MinIO-kiesés és visszatérés | A kiesés kezelhető hibát ad. Visszatérés után a kész részt nem kell újraküldeni. | **PASS.** A leállított MinIO mellett az átvitel státusza HTTP 503, `STORAGE_UNAVAILABLE`. Újraindítása után az 1. rész listázható volt. Chromiumból, oldalfrissítés és fájlújraválasztás után csak a 2. és 3. rész ment fel. Ugyanaz a fájl lett aktív, a letöltött eredeti SHA-256 értéke megegyezett a bemenettel. |
| MinIO complete sikeres, de a backend nem kap választ | A backend bizonytalannak tartja az írást, ellenőrzi a kész objektumot és ugyanazt az átvitelt helyreállítja. | **PASS.** A tesztproxy a MinIO 200-as, sikeres CompleteMultipartUpload válaszát eldobta, mielőtt elérte a NestJS S3 kliensét. Az API 202-t és `COMPLETE_UNKNOWN` állapotot adott, később a státuszlekérés ugyanazt az objektumot `STORED` állapotba emelte. Az eredeti complete I/O `UNKNOWN` maradt, `settledAt` továbbra is üres. Nem keletkezett új complete művelet ehhez az átvitelhez. |
| Confirm sikeres, de a kliens nem kap választ | Az ismételt confirm ugyanazt az aktív fájlt adja vissza. | **PASS.** A második proxy eldobta a valódi 200-as confirm választ. Az új kérés 200-zal ugyanazt az aktív fájlt adta vissza, a letöltött bájtok hash-e egyezett. |
| Párhuzamos complete és confirm | A versengő kérések egyetlen aktív fájlt, egy jobot és egyszeri elszámolást eredményeznek. | **PASS.** A valódi HTTP-próbában, majd külön két azonos fiókú Chromium-lapról a párhuzamos complete 200/200, a confirm 200/202 választ adott. A végső confirm ugyanarra a fájlra 200. Mindkét sikeres fájlnál egy eredeti, egy feldolgozási feladat és egy megerősítési audit maradt a saját futásában. |
| Késői MinIO-válasz végleges megszakítás után | A régi válasz nem aktiválhatja a fájlt. A bizonytalan írás foglalása megmarad. | **PASS.** A MinIO sikeres complete válaszát a proxy visszatartotta, amíg a külön cancel kérés lezárta az átvitelt. A válasz ezután jutott el a backendhez. A complete és confirm 410, a letöltés 404 lett. A rekord `CANCELLED`, a takarítás `CLEANUP_BLOCKED`, a foglalás `HELD`. A 68 bájtos objektum fizikailag jelen maradt, és a foglalást megtartottuk. |
| Pontos részméret, felülírás elleni védelem és CORS | A hibás méretet és a felülírást a tároló elutasítja, a böngésző a sikeres rész ETag-jét látja. | **PASS.** Ugyanazzal az aláírt rész-URL-lel az egy bájttal rövidebb PUT 403, a pontos méretű PUT 200. A külön szintetikus storage-próbában a létező kulcsra történő complete `OBJECT_EXISTS` hibát adott, az eredeti bájtok megmaradtak. A MinIO CORS preflight 204, a kereszt eredetű PUT 200, az ETag Chromiumban olvasható volt. |

**DB/MinIO egyeztetés:** az újraindításokat és a kétlapos próbát tartalmazó fióknál 2 aktív eredeti (14 523 446 bájt), 2 feldolgozási feladat, 2 auditbejegyzés, 1 kész kiskép (79 240 bájt), összesen 14 602 686 bájt használt és 0 bájt foglalt hely. A proxypróbák fiókjában 2 aktív eredeti, 2 feladat és 2 auditbejegyzés maradt, 136 bájt használattal. A harmadik, megszakított objektum 68 bájtja foglalásban maradt. A 68 bájtos fejléc-érvényes próbaképet a thumbnail-dekóder elutasította. Ezekben az esetekben a mérés a feltöltés véglegesítésére és a tartós job létrehozására vonatkozott.

**Korlátok:** az újraindítás a már visszaigazolt első rész után történt. Az elvesztett tárolói ACK és a tényleges újraindítás külön forgatókönyvek voltak. Az import természetes lejáratát élő I/O közben nem vártuk ki. A késői cancel mellett kapott sikeres tárolói válasz nem bizonyítja az írások végleges lezárását, és nem ad alapot automatikus kvótafelszabadításra.

**Lejárati egységtesztek – PASS:** a `multipart-service.spec.ts` `expiry` szűrésével 3 eset ment át. Az időmodell szerint hash-ellenőrzés közben lejáró átvitel nem aktiválható, és a rész-URL megújítása nem hosszabbítja meg az importot. Ez elkülönül a valós MinIO-kiesési és cancel próbától.

## Kis képek folytatása – S3 és tus PoC, 2026-11-23

**Környezet:** CloudVault `main` `439b76a`, helyi Docker Compose, MinIO, PostgreSQL és WSL Node 22.23.2. A tus-próbához külön, csak helyi portra kötött, privát fájlalapú tárolót használó `tusproject/tusd:v2.10.3` konténer futott, `sha256:96c48f09e37eb61d9d9afb538e172aadd77c9feb0a29f11c43c521b7dc332286` image-digesttel. A konténer átmeneti kötetet használt, a próba után leállt és megszűnt. Nem kapott hozzáférést a CloudVault adatbázisához vagy bucketjéhez.

**Azonos bemenet és megszakítás:** az 1 229 603 bájtos `small-resume.png` mindkét, Node HTTP klienssel vezérelt próbában egyetlen adatküldésnek indult. A kliens 393 216 bájtos előtag után bontotta a kapcsolatot, a teljes kérés és a sikeres válasz előtt. Ez kizárólag a TCP-hiba előidézésére használt ellenőrző kliens, az S3 és a tus meglévő szabványos műveleteit használja.

| Mód | Megszakítás után igazolt bájt | Folytatás adatforgalma | Eredmény |
|---|---:|---:|---|
| CloudVault S3 multipart, egyetlen rész | 0 | 1 229 603 bájt | Ugyanaz az import véglegesíthető, a teljes rész újraküldődik. A MinIO-ból letöltött fájl SHA-256-ja egyezett. |
| tus 1.0 és fájlalapú tusd | 393 216 | 836 387 bájt | A HEAD a megszakítás után és a `docker restart --time 0` után is a 393 216-os pozíciót adta. A folytatás 204, a végső bájthely teljes méretű, a köteten tárolt fájl SHA-256-ja egyezett. |

A tus-próbában a régi pozícióra küldött PATCH 409-et kapott, a pozíció nem változott. A PoC mérethatárát túllépő POST 413, a letiltott GET 405 lett. Külön Chromium-próba is igazolta a CloudVault kisfájlos korlátját. Szüneteltetés után a kész bájtok száma nulla, a folytatás egyetlen PUT-jának Content-Length értéke 1 229 603 bájt volt. A böngésző kérésméret-telemetriája nullát adott, ezért az aláírt rész méretét, a tényleges Content-Length fejlécet és a kész objektumot ellenőriztük.

A kontrollált mintában a tus 393 216 bájttal kevesebb adatot küldött újra. Az adatforgalom itt a folytatás alkalmazásszintű fájlpayloadja, fejléc és TCP/TLS többlet nélkül. Ez az izolált próba a bájtfolytatást és a tárolási állapot restartját igazolja. A CloudVault-integráció, a böngészős Uppy tus út, a foglalás és a biztonságos takarítás külön elfogadást igényel. A 10/50 képes összehasonlítás továbbra is nyitott. [Mérési adatok](../assets/evidence/small-image-resume-poc-2026-11-23.json) · [Döntés és integrációs feltételek](../02_architecture/adr/ADR-017-direct-multipart-poc.md#kis-képek-folytatása--technikai-döntés-2026-11-23)

## Kis képes tus integráció – 2026-11-24

**Környezet és bemenet:** a `d0255e9` kiinduló verzióra épülő helyi tus próba, `20261124000100_tus_staging_poc` migráció, Docker Compose, PostgreSQL 17.9, MinIO, tusd 2.10.3, Chromium, WSL Node 22.23.2 és npm 10.9.8. Két szintetikus fiókkal a meglévő feltöltőpanelről indult az 1 229 603 bájtos `small-resume.png`. A Chromium feltöltést 128 KiB/s-ra korlátoztuk, és az első PATCH közben a panelen szüneteltettünk.

| Próba | Elvárt eredmény | Megfigyelt eredmény |
|---|---|---|
| Szüneteltetés, új munkamenet, oldalfrissítés, eredeti fájl újraválasztása | Ugyanaz az import és átvitel folytatódik a szerver által igazolt, pozitív offsetről. | **PASS.** Az első PATCH 0-ról indult. A szünet utáni HEAD 114 688 bájtot jelentett, kijelentkezve 401-et adott. Új belépés és oldalfrissítés után ugyanaz az import és átvitel 114 688-ról folytatódott. A sikeres PATCH 204, a hátralévő fájlpayload 1 114 915 bájt. |
| Tulajdonosi védelem | A másik aktív munkamenet nem fér hozzá az importhoz, a staginghez vagy a kész eredetihez. | **PASS.** Az idegen importlekérés, HEAD, PATCH, véglegesítés és letöltési URL kérése egyaránt 404. |
| MinIO eredeti és ismételt véglegesítés | A letöltött eredeti hash-egyező, és az ismételt véglegesítés egyszeri könyvelést eredményez. | **PASS.** A letöltött 1 229 603 bájt és a DB-ben rögzített hash egyezett a bemeneti SHA-256-tal (`605705f21176a72fdebdc7e55bb1a151f36438e635f4f53a4b184af2ff59990b`). A megismételt complete és confirm egyaránt 200. A foglalás 1 229 603 → 0 bájt, egy aktív eredeti és egy feldolgozási feladat maradt. A használat 1 387 017 bájt, ebből 1 229 603 az eredeti és 157 414 az egy kész kiskép. |
| Elveszett S3-részválasz | A bizonytalan írás idején megmarad a foglalás. Újrapróbáláskor a tárolóban már meglevő rész használható. | **PASS, egységteszt.** A tesztben az adapter elmentette a részt, majd válaszvesztést jelzett. A foglalás és a használt bájtok az adott hibaválasz után változatlanok maradtak. Újrapróbáláskor egy részírással és ismételt confirm után is egyszeri terheléssel zárult. Az eltérő SHA-256 külön egységtesztben blokkolta az S3-írást. |

Az alkalmazáspróba egy kis képre és helyi Compose-ra terjedt ki. A tus úton a tárolói válasz elvesztését szimulált adapterrel ellenőriztük. Az integrált staging szolgáltatás restartja, a pozitív takarítási bizonyíték és a 10/50 képes összehasonlítás nyitott. A mérést saját fejlesztői próbaként rögzítettük.

Az `npm test` 1 723 esetet futtatott sikeresen (1 258 backend, 462 frontend és 3 konténerkonfigurációs teszt). Az `npm run typecheck` és a helyi Compose backend/frontend image build is sikerült.

### Tusd és backend újraindítása, staging lezárása

**Verzió és környezet:** a #57-et tartalmazó `main` (`312fbbd`), a fenti Compose overlay, Chromium és PostgreSQL/MinIO. Külön szintetikus fiókkal és új importtal indult mindkét próba az 1 229 603 bájtos `small-resume.png` fájllal. A panelen az első PATCH közben szüneteltettünk, ellenőriztük a HEAD offsetjét, majd kijelentkeztünk. Az adott szolgáltatás kényszerített újraindítását a konténer `StartedAt` változása és a helyreállt HTTP-elérés igazolta. Új belépés és oldalfrissítés után ugyanazt az importot nyitottuk meg és az eredeti helyi fájlt választottuk ki.

| Külön futás | Újraindítás előtti és utáni HEAD | Következő PATCH | Véglegesítés |
|---|---:|---|---|
| `tus-staging` kényszerített újraindítása | 114 688 → 114 688 bájt | HTTP 204, 114 688-as offset, 1 114 915 hátralevő bájt | **PASS.** Az eredeti letölthető, a hash egyezik. |
| `backend` kényszerített újraindítása | 114 688 → 114 688 bájt | HTTP 204, 114 688-as offset, 1 114 915 hátralevő bájt | **PASS.** Az eredeti letölthető, a hash egyezik. |

Mindkét futásnál a MinIO-ból letöltött és a PostgreSQL-ben rögzített SHA-256 megegyezett a fenti bemeneti hash-sel. A megismételt complete és confirm 200-at adott, egyetlen aktív eredeti, egy feldolgozási feladat és egy kiskép keletkezett. A foglalás fiókonként 1 229 603-ról 0 bájtra csökkent. A használat fiókonként 1 387 017 bájt, ebből 1 229 603 az eredeti és 157 414 a kiskép.

**Integrált végleges megszakítás – PASS a jelenlegi megőrzési szabályra.** Egy harmadik import 114 688 megtartott bájtnál HTTP 202-vel `CANCELLED` lett. Ezután az alkalmazás HEAD és complete művelete 410-et, a letöltési URL kérése 404-et adott. A privát staging még elérhető volt az alkalmazáshálózaton, változatlan offsettel. PostgreSQL-ben `CLEANUP_BLOCKED`, 1 229 603 bájt foglalás, 0 használt bájt és 0 feldolgozási feladat maradt.

**Elkülönített staging-törlés – PASS a helyi tusd fájlokra.** Egy eldobható, azonos digestű tusd-konténerben engedélyeztük a termination műveletet. A kezdeti 65 536 bájtos PATCH 204-et adott. Egy második nyitott PATCH alatt a DELETE 204-et adott, a nyitott kapcsolat lezárult, a későbbi HEAD és PATCH 404-et kapott. A bináris és a `.info` fájl is hiányzott a konténer fájlrendszerén. Ez a normál válasz mellett megfigyelt helyi törlés. Az alkalmazáshoz tartozó írási kísérlet és MinIO-objektum lezárása, az elveszett törlési válasz kezelése és a foglalás biztonságos felszabadítása további bizonyítékot igényel.

A két újraindítás már szüneteltetett átvitelen történt. Az integrált konténerek adatkötetei megmaradtak. A biztonságos takarítás elfogadási feltételeit az [ADR-017](../02_architecture/adr/ADR-017-direct-multipart-poc.md#staging-takarítás-elfogadási-feltételei-2026-11-24) rögzíti. A több kis képes bővítés és a 10/50 képes összehasonlítás nyitott.

### Korai tus-takarítás helyi próbája

Kiinduló commit `99398d3`, a `20261124000200_tus_early_cleanup` additív migrációval. Helyi Docker Compose overlay, PostgreSQL 17.9, MinIO, tusd 2.10.3, Chromium és külön szintetikus fiókok. Bemenet a fenti, 1 229 603 bájtos `small-resume.png`; az első PATCH 114 688, tusd által igazolt bájtnál szünetelt.

| Próba | Elvárt eredmény | Megfigyelt eredmény |
|---|---|---|
| Végleges megszakítás a panelen az első MinIO-művelet előtt | Mindkét staging fájl eltűnik, és a foglalás egyszer szabadul fel. | **PASS.** A cancel és ismétlése 202. PostgreSQL `CANCELLED/VERIFIED`, `tus_pre_s3_v1` bizonyíték, 0 S3-szándék és 0 használt bájt. A foglalás 1 229 603-ról 0-ra csökkent. Mindkét útvonal `ENOENT`; a folytatás és véglegesítés 410, a letöltési URL 404. A felület jelezte a felszabadítást. |
| Takarítás tusd-kieséssel és backend-újraindítással | A foglalás megmarad kiesés alatt. Újraindítás után a lezárt importban kezdeményezett retry befejezi a takarítást. | **PASS.** Leállított tusd mellett a cancel 202, `CANCELLED/PENDING/HELD`; mindkét fájl megmaradt, 1 229 603 bájt foglalással. A backend kényszerített újraindítása és a tusd visszaindítása után az importból indított **Takarítás újrapróbálása** 202, `VERIFIED/RELEASED`, és a felület jelezte a felszabadítást. |
| Érvényes staging fájl véglegesítése | A halasztott S3-engedély után az eredeti feltölthető és egyszer könyvelhető. | **PASS.** Chromium HEAD 200, PATCH 204, complete/confirm 200. A MinIO-letöltés 1 229 603 bájtja megegyezett a forrás SHA-256 értékével. Megismételt complete és confirm után egy feldolgozási feladat, egy eredeti, 0 bájt foglalás és 1 387 017 bájt használat, benne a 157 414 bájtos kiskép. |
| Megszakítás és véglegesítés versenye | Ha a megszakítás nyer, nem indul MinIO-művelet. Ha az S3-szándék nyer, a foglalás megmarad. | **PASS, egységteszt.** A staging olvasását, illetve az S3 CREATE válaszát két külön esetben visszatartottuk. Az első esetben nulla S3-hívás és felszabadítás, a másodikban `CLEANUP_BLOCKED/HELD`, késői provider-azonosító, nulla részírás. |
| Elveszett törlési vagy létrehozási válasz | Ismeretlen azonosító vagy fennmaradt staging fájl mellett a foglalás megmarad. | **PASS, egységteszt.** Új service-példányon a DELETE és HEAD 404 mellett fennmaradó `.info` fájl blokkolta a felszabadítást. Ismétléskor mindkét fájl igazolt hiánya után egyszer oldódott fel a foglalás. Az elveszett tusd-létrehozási válasz és ismeretlen azonosító esetén megmaradt. |

Az újraindítási próba a tartós lezárás után, a staging törlése előtt szakította meg a takarítási folyamatot. Az elveszett már sikeres törlési válasz és a véglegesítés versenye egységtesztben szerepel. A már engedélyezett S3-írások utáni foglalásfelszabadítás nyitott.

Az egyik backend-restart után a böngésző tus HEAD kérése 502-t kapott az nginx upstream kapcsolódási hibája miatt. A beállítás a Docker DNS-en újra feloldja a backend címét. Az `nginx -t`, az azonos frontend-példányon át mért health backend-restart után, valamint a böngészős véglegesítési próba sikerült. A javítás utáni restart alatt a backend címe megmaradt.

WSL alatt az `npm test` mind az 1 729 tesztje (1 263 backend, 463 frontend, 3 konténerkonfigurációs teszt), az `npm run typecheck` és az `npm run build` sikerült.

### Sikeresen véglegesített tus staging takarítása

**Környezet és bemenet:** a `57a3510` kiinduló verzió, a `20261124000300_tus_success_cleanup` migráció, helyi Docker Compose overlay, PostgreSQL 17.9, MinIO és tusd 2.10.3. A próba a fent dokumentált, 1 229 603 bájtos `small-resume.png` fájlt használta. Az új feltöltés és az eredeti visszaolvasása az alkalmazás valódi HTTP-végpontjain keresztül történt.

| Próba | Megfigyelt eredmény |
|---|---|
| Korábban véglegesített feltöltés | **PASS.** Az induláskor mindkét staging fájl megvolt. A worker után mindkettő `ENOENT`, a `tusStageRemovedAt` rögzítve. Ismételt confirm és letöltés 200, egyező SHA-256. A használt hely 1 387 017, a foglalás 0 bájt maradt. |
| Tusd-kiesés és backend-újraindítás | **PASS.** Az új fájl valódi véglegesítése után leállítottuk a tusd szolgáltatást. A worker újrapróbálási időt rögzített, mindkét fájl és a staging hely megmaradt. A backend kényszerített újraindítása és a tusd visszaindítása után a következő esedékes futás mindkét fájl hiányát igazolta és beállította a markert. Az ismételt confirm és letöltés 200, a letöltött SHA-256 egyezett. A használt hely 1 387 017, a foglalás 0 bájt maradt. |
| Staging hely visszaadása, elveszett törlési válasz | **PASS, egységteszt.** A 32. foglalt hely mellett az új staging kezdeményezés elutasítást kapott. Igazolt staging törlés után elfogadta az új átvitelt. Elveszett válasz után a 404 mellett fennmaradó `.info` fájl blokkolta a markert. Új service-példányból mindkét fájl igazolt hiánya után a marker bekerült, és további ismétlésre nem indult törlési kérés. |

A két MinIO-letöltés SHA-256 értéke a bemenetével egyezett (`605705f21176a72fdebdc7e55bb1a151f36438e635f4f53a4b184af2ff59990b`). Fiókonként egy eredeti és egy feldolgozási feladat maradt. A több kis képes import és az összehasonlító mérés továbbra is külön feladat. A kiesési próba a törlés előtt szakította meg a futást. Az elveszett törlési válasz egységtesztben szerepel.

### Több kis kép tus útvonalának kiválasztása, 2026-11-27

A #60-as PR `14b400a` verziójára épülő változást helyi Docker Compose overlay alatt ellenőriztük. Egy új importban három szintetikus PNG-leírással, 1 024, 2 048 és 5 242 879 bájtos deklarált mérettel indítottunk átvitelt a valós HTTP API-n keresztül. Mindhárom init HTTP 201, az importlekérés HTTP 200 lett. A válasz három különböző átvitelazonosítót és három `tusStaged: true` jelzést adott. A próba átviteleit lezártuk, minden foglalás `RELEASED` lett.

Az egységteszt lefedi az 5 MiB-os határt, az általános fájl S3 útját és egy korábbi S3 átvitel változatlan azonosítóját és módját ismételt kéréskor. A panel tesztje három fájllal mind az S3, mind a tus útvonalon legfeljebb két egyidejű feltöltést ellenőriz. A 32 staging helyes korlát tesztje a már meglévő kapacitást és az igazolt törlés utáni újrafelhasználást ellenőrzi. A HTTP-próba az átvitelek létrehozására vonatkozik. A vegyes köteg megszakításos próbája és a telítettségnél automatikusan várakozó sor külön feladat.

### Vegyes köteg folytatása és fájlonkénti hibakezelés, 2026-11-27

**Környezet és bemenet:** #61 (`73206cd`), helyi Docker Compose overlay, Chromium, PostgreSQL és MinIO. Egy szintetikus fiók feltöltőpaneljén 64 KiB/s feltöltési limit mellett két érvényes kis PNG indult. A második képet a korábbi szintetikus PNG-ből egy PNG `tEXt` chunk beszúrásával állítottuk elő. A hibás újraválasztási minta ugyanakkora, eltérő tartalmú és eltérő SHA-256-ú fájl. A már megnyitott importhoz a helyes fájl kiválasztása után, a folytatás előtt hozzáadtuk a 14 523 378 bájtos `multipart-large.png` és a 48 bájtos `truncated.png` fájlt. A véglegesítéshez kikapcsoltuk a böngészős sávszélesség-korlátozást.

| Próba | Elvárt eredmény | Megfigyelt eredmény |
|---|---|---|
| Két aktív kis kép szüneteltetése és ugyanazon import megnyitása új belépés után | Mindkét előrehaladás a saját tus erőforráshoz tartozik. | **PASS.** Az első szünet után a HEAD 131 072, illetve 0 bájtot adott. A folytató PATCH-ek ezekről az értékekről indultak. A második szünet után a HEAD 393 216, illetve 131 072 bájtot adott. Kijelentkezés után az anonim HEAD 401 lett. |
| Azonos méretű téves újraválasztás egy kis képnél | Az eltérő tartalom blokkolt, a másik fájl folytatódik. | **PASS.** Lapfrissítés és új belépés után a téves fájl `409 TRANSFER_SOURCE_MISMATCH` választ kapott. Ehhez a sorhoz nulla PATCH indult, a HEAD továbbra is 131 072 bájt volt. A másik sor ugyanazzal az átviteli azonosítóval 393 216 bájtról folytatódott és véglegesült. |
| Helyes újraválasztás, nagy kép és csonka PNG ugyanabban az importban | A helyesen kiválasztott kis kép folytatódik, a nagy kép S3-on töltődik, a csonka kép feldolgozási hibája elszigetelt. | **PASS.** A második kis kép ugyanazzal az átviteli azonosítóval 131 072 bájtról folytatódott. A nagy képnél a három S3 rész került feltöltésre. Mind a négy átvitel `SUCCEEDED`, a letöltések HTTP 200-at adtak, és mind a négy SHA-256 egyezett. Három kiskép elkészült. Kizárólag a csonka kép kisképfeldolgozása lett `FAILED / PROCESSOR_INPUT_INVALID`. |

Az import négy fájlja 16 982 653 bájt eredetit és 394 068 bájt kisképet adott. A PostgreSQL 17 376 721 bájt használatot és 0 bájt foglalást mutatott. A két megszakítás a feltöltőpanel szüneteltető gombjával történt. Az első szüneteltetéskor az egyik böngészős folyamatjelző már mutatott előrehaladást, miközben a szerver HEAD még 0 bájtot igazolt. A folytatás bizonyítéka a HEAD és a PATCH fejléce. A telített staging várakozó sorának ellenőrzése külön feladat.

### Várakozás telített stagingnél, 2026-11-27

**Környezet:** a #62 (`cda9e29`) változatára épülő kód, helyi Docker Compose overlay, Chromium, PostgreSQL 17.9 és MinIO. Két szintetikus fiók átmeneti, feltöltés előtti foglalásokkal töltötte fel a rendelkezésre álló helyeket. Külön fiókból az 1 229 603 bájtos szintetikus `small-resume.png` képet indítottuk a panelen.

| Próba | Megfigyelt eredmény |
|---|---|
| Valódi kapacitáshatár és automatikus felvétel | **PASS.** A 32 közös hely telítettségénél az új init `503 TUS_STAGING_FULL`, `Retry-After: 5`. A panel várakozást jelzett, az import 0 elfogadott fájlt mutatott. Egy kontrollált foglalás megszüntetése után az automatikus újrapróbálás 201 lett. Az init kérések 5 023 ms különbséggel indultak, azonos kliensfájl-azonosítóval és idempotenciakulccsal. Az importban egy fájl jött létre. A sikeres próbafutás 30 kitöltő foglalása felszabadult. |
| Hash, ismételt véglegesítés és könyvelés | **PASS.** A MinIO-letöltés 200, 1 229 603 bájt, a SHA-256 egyezett a bemenetével. Az ismételt confirm 200-at adott. PostgreSQL-ben egy aktív eredeti, egy megerősítési audit és egy feldolgozási feladat, 0 bájt foglalás és 1 387 017 bájt használat maradt. A használat az eredetit és a 157 414 bájtos kisképet tartalmazta. |
| Staging hely visszaadása | **PASS.** A takarítási worker után mindkét staging fájl `ENOENT`, a `tusStageRemovedAt` marker rögzítve. A sikeres átvitel ezzel kikerült a foglalt staging helyek számlálásából. |
| Közös időzítő és független feltöltés | **PASS, egységteszt.** Két várakozó sor mellett a harmadik fájl véglegesült. A szerver által megadott várakozás előtt nem indult új kérés. Egyszerre csak egy kapacitáspróba futott, és szüneteltetés vagy a panel lezárása után az érintett sor nem próbálkozott újra. |

A várakozás kliensoldali. Az újratöltés előtti, szerverre fel nem vett sort helyben újra ki kell választani. Az első futásban a kapacitásra várás és az automatikus felvétel megtörtént, de egy visszafelé mozdult PostgreSQL-időérték miatt a manifest időrend-ellenőrzése hibát adott. A foglalás megmaradt, a lease lejárta után a státusz visszatért `OPEN` állapotba a már eltárolt 1 229 603 bájttal. A meglévő átvitel ismételt complete, confirm és letöltés művelete 200-at adott, a hash egyezett. A második teljes futás automatikusan véglegesült. A 10/50 képes összehasonlító mérés külön feladat.

### 10 képes összehasonlító próba, 2026-11-28

**Környezet:** CloudVault `main` `41fd543`, WSL Node 22.23.2 és helyi Docker Compose, azonos PostgreSQL 17.9, MinIO és thumbnail worker. A fájlonként újrakezdő mód az alap Compose egyrészes S3-útvonalát, a bájtpontos mód a tusd 2.10.3 overlayt használja. Futásonként új szintetikus fiók és üres import indult. A tus futások előtt legalább tíz szabad staging helyet ellenőriztünk.

**Bemenet és vágási pont:** a szintetikus `small-resume.png` alapján kilenc érvényes PNG készült egyedi `tEXt` chunkkal, a tizedik a forrás első 48 bájtja. Két párhuzamos feltöltési hely, egyenként 16 KiB-onként 10 ms várakozással. A megszakított esetben mindkét feltöltési hely első fájljánál 98 304 bájt után, a teljes kérés és a HTTP sikerjelzés előtt a kliens bontotta a kapcsolatot. A bontás előtt 120 ms-ot hagytunk a kiírt előtag továbbítására. A következő próbálkozás 1 000 ms múlva indulhatott. A tus kezdőpozícióját HEAD, az S3 eredményét a szerver által visszaolvasott kész részlista adta.

**Mérés:** a küldött és az újraküldött bájt kizárólag kliensoldali bináris fájlpayload, fejlécek és TCP-többlet nélkül. Az eredetik ideje az import létrehozásától az utolsó confirmig, a teljes idő az utolsó kisképfeladat végállapotának észleléséig tart. A letöltéses SHA-256 és a PostgreSQL-ellenőrzés ezután futott. Minden futás elvárása 10 letölthető, egyező eredeti, 9 kész kiskép, a csonka fájlnál elkülönített feldolgozási hiba és pontos kvóta.

A mérés a szokásos hitelesített HTTP-végpontokon és valós MinIO-kérésekkel futott. Az alábbi parancsok a novemberi, egy feldolgozós alkalmazás mérőszkriptjére vonatkoznak. A repó jelenlegi [mérőszkriptje](../../scripts/benchmark-upload-ten.mjs) mindkét feldolgozó eredményét ellenőrzi. WSL-ből, a repó gyökerében:

```bash
node scripts/benchmark-upload-ten.mjs restart interrupted ../szakdoga-data/resume-test-2026-11-23/small-resume.png restart-interrupted.json
# A tus módú futás előtt indítsd az alkalmazást a docker-compose.tus-poc.yaml kiegészítéssel.
node scripts/benchmark-upload-ten.mjs tus interrupted ../szakdoga-data/resume-test-2026-11-23/small-resume.png tus-interrupted.json
```

A zavartalan futáshoz az `interrupted` helyett `normal` adható. A kimenethez új fájlnevet adj. A mérés HTTP klienssel futott. A böngészős UI és a hálózati adapter teljes kiesése külön forgatókönyv. Az előfutás rövidebb feldolgozási megfigyelési ablaka az egyik feladatnál lejárt, ezért az előfutások ideje kimaradt az összehasonlításból. A mért futások azonos, 1 500 ms-os lekérdezési közökkel és 150 másodperces felső határral készültek.

**Eredmények:** két ismétlés módonként és forgatókönyvenként. Az eredetik és a teljes futás ideje másodpercben, az egyedi mérések sorrendjében szerepel.

| Feltöltési mód | Forgatókönyv | Eredetik ideje (s) | Teljes idő (s) | Kliens által küldött bájt / futás | Újraküldött bájt / futás |
|---|---|---:|---:|---:|---:|
| Újrakezdő S3 | Zavartalan | 6,767 / 6,541 | 21,891 / 21,679 | 11 066 709 | 0 |
| Újrakezdő S3 | Megszakított | 7,500 / 7,593 | 22,611 / 22,704 | 11 263 317 | 196 608 |
| Bájtpontos tus | Zavartalan | 7,046 / 6,725 | 20,661 / 20,333 | 11 066 709 | 0 |
| Bájtpontos tus | Megszakított | 7,908 / 7,849 | 23,020 / 22,958 | 11 066 709 | 0 |

Az S3 az első két fájlnál 0 bájt befejezett részt igazolt. A tus mindkét fájlnál 98 304 bájtot igazolt és onnan indult a folytatás. **A tus megszakított futásonként 196 608 bájt újraküldését kerülte el.** A megszakított futások teljes idejének átlaga S3-nál 22,658 s, tusnál 22,989 s. A minta kétszer ismételt helyi pilot, a teljes időben a két adatút és a kisképfeldolgozás ideje is benne van.

Mind a nyolc futásban tíz aktív eredeti lett, a MinIO-ból visszaolvasott SHA-256 értékek végig egyeztek, fájlonként egy megerősítési audit maradt. Kilenc kiskép elkészült, a csonka PNG kisképfeladata `PROCESSOR_INPUT_INVALID` hibával zárult. Fiókonként 11 066 709 bájt eredeti, 1 416 726 bájt kiskép, 12 483 435 bájt használt hely és 0 foglalás egyezett a PostgreSQL-ben.

A második tus ismétlés első indítása a fiókbeállításkor 429-et kapott. A szerver felvételi korlátja megmaradt, a mérőszkript az időmérés előtt várta ki. A worker-újraindítást későbbi kiadásjelölttel vizsgáltuk. [Bemeneti manifest és futásonkénti mérési adatok](../assets/evidence/upload-benchmark-ten-2026-11-28.json).

### 50 képes összehasonlító próba, 2026-11-28

**Környezet és bemenet.** A `41fd543` alkalmazáskód, a helyi Compose, a két feltöltési hely és a kapcsolat megszakításának paraméterei megegyeztek a 10 képes próbáéval. Minden futás ugyanazt a 49 különböző, érvényes szintetikus PNG-t és egy 48 bájtos csonka PNG-t kapta, új szintetikus fiókkal és üres importtal. Az 50-es futáshoz a fenti mérőparancs végére `50` kerül. A kisképállapotok lekérdezése 20, 20 és 10 fájlos csoportokban, 3,5 másodperces közökkel történt, legfeljebb az utolsó confirm utáni 240 másodperces megfigyelési ablakig.

**Várakozás.** A mérőszkript az elutasított kérések számát és az utánuk kivárt időt rögzítette. A 32 staging hely telítettségét az `503 TUS_STAGING_FULL`, az API kéréskorlátját a `429` jelezte. A kliens a `Retry-After` értékét követte. Ha a fejléc hiányzott, kapacitáshiánynál 5, kéréskorlátnál 60 másodpercet várt. Egy ok átfedő várakozási szakaszai egyszer szerepelnek az összegben. A két ok ideje átfedhet egymással és a másik feltöltési hely munkájával. A várakozás beleszámít a futásidőbe. Az ütemezett takarítás percenként legfeljebb négy véglegesített staging helyet szabadíthat fel. A complete és a confirm közös, fiókonként 20 kérés/perces keretet használ.

**Kiinduló állapot.** Mind a négy tus-futás előtt megvártuk, amíg az előző futás sikeres staging bejegyzései kikerülnek a kapacitás számlálásából. Egy korábbi foglalás megmaradt, így a tus-futások 31 szabad hellyel indultak. A futások közötti takarítás és a fiók létrehozása az időmérés előtt történt.

| Mód | Forgatókönyv | Ismétlés | Eredetik ideje (s) | Teljes idő (s) | Küldött bájt | Újraküldött bájt | Staging (s / 503) | API-limit (s / 429) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| S3 | Zavartalan | 1 | 388,909 | 399,493 | 60 251 909 | 0 | 0 / 0 | 322,435 / 20 |
| S3 | Zavartalan | 2 | 255,408 | 269,504 | 60 251 909 | 0 | 0 / 0 | 224,277 / 16 |
| S3 | Megszakított | 1 | 256,673 | 274,293 | 60 448 517 | 196 608 | 0 / 0 | 224,226 / 16 |
| S3 | Megszakított | 2 | 257,496 | 356,158 | 60 448 517 | 196 608 | 0 / 0 | 225,281 / 16 |
| tus | Zavartalan | 1 | 392,404 | 399,472 | 60 251 909 | 0 | 0 / 0 | 339,143 / 17 |
| tus | Zavartalan | 2 | 383,777 | 390,848 | 60 251 909 | 0 | 0 / 0 | 321,880 / 24 |
| tus | Megszakított | 1 | 685,546 | 696,133 | 60 251 909 | 0 | 0 / 0 | 441,388 / 22 |
| tus | Megszakított | 2 | 283,445 | 304,632 | 60 251 909 | 0 | 25,004 / 5 | 224,449 / 16 |

**Átvitel és kapacitás.** A két megszakított ismétlésben az S3 mindkét fájlnál 0 bájt kész részt jelzett, a tus HEAD mindkét fájlnál 98 304 bájtot igazolt. A tus ezért futásonként 196 608 bájt újraküldését kerülte el. A 32 helyes staging a második megszakított tus-futásban telt meg. Öt kapacitásjelzés és összesen 25,004 másodperc kivárása után a sor továbbhaladt. A másik három tus-futásban nem érkezett kapacitásjelzés. A 429 miatt mért kliensoldali várakozás 224,226 és 441,388 másodperc között alakult.

**Helyesség és értelmezés.** Mind a nyolc futásban 50 aktív eredeti, a MinIO-ból visszaolvasva a megfelelő bemenettel egyező SHA-256 értékkel, 49 kész kiskép és a csonka fájlnál elkülönített `PROCESSOR_INPUT_INVALID` hiba volt. A PostgreSQL minden futásban 50 feldolgozási feladatot, 49 származtatott objektumot és eredetinként egy megerősítési auditot mutatott. A 60 251 909 bájt eredeti és a 7 713 286 bájt kiskép összesen 67 965 195 bájt használatot adott, 0 bájt foglalással. Az egyik S3-futásban a képfeldolgozás tovább tartott, az első megszakított tus-futásban átmeneti `DATABASE_UNAVAILABLE` válaszok mellett folytatódott a véglegesítés. A két ismétlés és a megfigyelt várakozások alapján a futásidők erre a helyi környezetre vonatkoznak. A mérés HTTP-klienssel futott, a worker-újraindítás külön forgatókönyv. [Bemeneti manifest és futásonkénti mérési adatok](../assets/evidence/upload-benchmark-fifty-2026-11-28.json).
