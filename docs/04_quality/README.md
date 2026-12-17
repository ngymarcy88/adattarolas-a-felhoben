# CloudVault – tesztek és mérések

A [tesztstratégia](test_strategy.md#a-kiadásjelölt-eseteinek-ismétlése) az ismétlés lépéseit, a [tesztriport](test_report.md) az adott verzión megfigyelt eredményeket tartalmazza. A [dokumentációs index](../00_index.md) a helyi kipróbáláshoz ad útmutatót.

## Mit ellenőriz a CI?

A [Tests munkafolyamat](../../.github/workflows/tests.yml) külön ellenőrzi a lintet, a formázást, az egységteszteket és a backend–frontend buildet. A [futás összesítőjéből](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/workflows/tests.yml) a sikeres build csomagja a megőrzési időn belül letölthető. A névben a commit SHA és a futási kísérlet száma szerepel. A [függőségi audit](../../.github/workflows/dependency-audit.yml) külön fut.

A [helyi parancsok](../../README.md) közül az `npm test` a futtatósegéd, a backend (Jest) és a frontend (Vitest) tesztjeit indítja. A valós szolgáltatásokat és a böngészőt igénylő próbák külön futnak.

## A december 17-i újrapróba

A [részletes jegyzőkönyv](test_report.md#a-feltöltés-és-a-vendégoldal-újratesztelése--2026-12-17) az `1fd936f` verzión végzett Chrome-próbát, a vendéghozzáférés megszűnését és a Kuka lapozását rögzíti. A húsz kis fájlt tartalmazó kontrollköteg négy kézi folytatással fejeződött be. Az emberi résztvevők próbája még nyitott.

## A december 8-i kiadásjelölt

Az [aa064a9 verzió 30 kiválasztott esete](test_report.md#a-kiadásjelölt-30-tesztesetének-összesítése--2026-12-08) a teljes tesztkészlet egy részét fedi le.

| Szint | Eredmény | Ellenőrzés és ismételhetőség |
|---|---:|---|
| U01–U18 | 18/18 | Helyi egységtesztek és [azonos verziójú CI](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/48110098877). |
| I01–I06 | 6/6 | [PostgreSQL, MinIO, tus és worker](test_report.md#hat-integrációs-eset-visszaellenőrzése--2026-12-08). Az I02, I04 és I05 repóparanccsal ismételhető. A többihez a lépések érhetők el. |
| E01–E06 | 6/6 | [Chrome-próbák](test_report.md#hat-böngészős-eset-visszaellenőrzése--2026-12-08) a folytatástól a videóig és a kvótasávig. A helyi futtatók helyett a repó az ismétlés menetét közli. |

A [december 9-i célzott újrapróba](test_report.md#feltöltési-visszajelzések-böngészős-újrapróbája--2026-12-09) az eredeti fájl újbóli kiválasztását és a feldolgozási hibákat vizsgálta. Az `f7d77e7` felületen az üres sor lezárásakor a várakozó JPEG 0%-on maradt. A megszakított PNG 327 680 bájtról folytatódott. Ezek fejlesztői ellenőrzések. A független emberi próba eredménye még hiányzik.

## Mit mutatnak a mérések?

- **Újraküldött adatok, `41fd543`.** A [10 képes](../assets/evidence/upload-benchmark-ten-2026-11-28.json) és [50 képes](../assets/evidence/upload-benchmark-fifty-2026-11-28.json) kísérletben két párhuzamos átvitelt szakítottak meg. Megszakított futásonként az S3 útvonalon összesen 196 608 bájtot kellett újraküldeni, tus mellett 0 bájtot. Ebből általános sebességelőnyre nem lehet következtetni.
- **Worker újraindítása, `595d79c`.** A [négy futás](../assets/evidence/upload-benchmark-worker-restart-2026-12-04.json) 120 eredetijéből 116 kapott kisképet és képadatot. Kötegenként egy csonka kép szerepelt. A [helyreállítási riport](test_report.md#köteg-közbeni-worker-újraindítás-a-kiadásjelölten--2026-12-04) külön követi a már kész és a megszakított feladatot.
- **Üzemeltetés.** A [Compose-visszaállítás](test_report.md#compose-verzióvisszaváltás-és-mentésből-helyreállítás--2026-12-08) helyi környezetben történt. A [metrikák leírása](../05_security_ops/observability.md) az API 5xx-hibaarányát, a p95 válaszidőt és a sikeres véglegesítések számát ismerteti.

A korábbi mérések a megjelölt verziókra vonatkoznak. A későbbi alkalmazásverzió teljes újramérését csak új futási eredménnyel lehet igazolni.
