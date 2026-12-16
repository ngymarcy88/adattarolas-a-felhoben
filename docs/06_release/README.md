# Kiadás és visszaállítás

## Azonosított build

A `062c8c8c7774270c886925d82ecc23a6938dbf3e` commit a CI alább hivatkozott, ellenőrzött buildje. Az egységteszt, a build, a lint és a formátum-ellenőrzés sikeres. A ZIP-ben a `BUILD_COMMIT.txt`, a `backend/dist/` és a `frontend/dist/` található. Az artifact 30 napig érhető el. A telepítéshez a pontos Git-commitból a Docker Compose állítja össze az image-eket, a konfigurációt és az adatbázis környezetét. [CI-futás](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/48036682856) · [Buildcsomag](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/48036682856/artifacts/16155423648) · [Helyi parancsok](../../README.md#helyi-ellenőrzések-és-build)

## Adott verzió telepítése

1. Jegyezd fel a kiadási és az utolsó működő commit teljes SHA-ját, az alkalmazott Compose-fájlokat és a projekt nevét. Meglévő környezet frissítésénél tartsd meg ugyanazt a projektnevet, konfigurációt és köteteket. Először nézd át a két commit közötti migrációkat és konfigurációs változásokat.
2. Meglévő adatoknál a váltás előtt állítsd le az írásokat. Készíts azonos állapothoz tartozó PostgreSQL- és MinIO-mentést, tus használatakor a staging-kötetről is. A mentéshez tartsd meg elkülönítve a visszaállításhoz szükséges konfigurációt. A mentés olvashatóságát és a visszaállítás menetét külön környezetben ellenőrizd. Azonos telepítés frissítésekor a korábbi stack leállításához ugyanazokat a Compose-fájlokat használd.
3. Tiszta checkoutban válts a kiválasztott commitra, és indítsd a stacket. A parancsokat a repó gyökerében futtasd a tus kiegészítéssel. A Docker előkészítését a Quickstart ismerteti [Linuxhoz](../../README.md#linux-docker-engine-nel), [macOS-hez Colimával](../../README.md#macos-colimával) és [Windows alatt WSL-hez](../../README.md#windows-és-wsl). Új telepítésnél az env-inicializáló létrehozza a konfigurációt, meglévőnél megőrzi.

```bash
release_sha=062c8c8c7774270c886925d82ecc23a6938dbf3e
git fetch origin
git switch --detach "$release_sha"
git rev-parse HEAD
node scripts/init-env.mjs
docker compose -p cloudvault -f docker-compose.yaml -f docker-compose.tus-poc.yaml config --quiet
docker compose -p cloudvault -f docker-compose.yaml -f docker-compose.tus-poc.yaml up -d --build --wait
docker compose -p cloudvault -f docker-compose.yaml -f docker-compose.tus-poc.yaml ps -a
```

A `db-migrate` alkalmazza a függő Prisma-migrációkat. A `db-migrate` és a `minio-init` sikeres kilépési kódja 0. Ellenőrizd a szolgáltatások állapotát és az API health-válaszát, majd szintetikus fiókkal a belépést, egy kép feltöltését, a kisképet, a képadatokat és az eredeti letöltését. A normál indítás és az elkülönített telepítés korábbi próbáit a tesztriport rögzíti. [Quickstart](../../README.md#quickstart--teljes-alkalmazás-docker-compose-zal) · [Tesztriport](../04_quality/test_report.md)

## Visszaállítás az előző verzióra

A forráskód visszaváltása után az adatbázisban alkalmazott migrációk megmaradnak. A Prisma `migrate deploy` a függő migrációkat alkalmazza. A sikeres kilépési kód önmagában kevés a régi alkalmazás és az új séma kompatibilitásának igazolására. [Prisma Migrate v7](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/development-and-production)

1. Állítsd le az írásokat és a workert. Őrizd meg a hibás kiadás azonosítóját, a mentéseket és a redaktált migrációs naplót. Tekintsd át a két commit migrációs és sémaeltéréseit, majd ellenőrizd a ténylegesen alkalmazott migrációkat az adatbázis `_prisma_migrations` táblájában. A migráció mellett nézd meg az új alkalmazás által létrehozott fájl-, import- és feldolgozási állapotokat is.
2. **Ha az előző verzió kompatibilis a jelenlegi sémával és adatállapottal**, állítsd le a jelenlegi stacket a használt Compose-fájlokkal, kötetek törlése nélkül. Válts az előző teljes SHA-ra a `git switch --detach "$previous_sha"` paranccsal, ahol a `previous_sha` az előkészítéskor feljegyzett commit. Indítsd újra a telepítési parancsokkal, ugyanazzal a projektnévvel és a verzióhoz ellenőrzött konfigurációval. Ellenőrizd a migrációs állapotot, a meglévő fájlok megnyithatóságát, a kvótát és a folyamatban maradt importok állapotát. Ezután ismételd meg a szintetikus próbát.
3. **Ha a séma vagy az adatállapot nem kompatibilis, illetve egy migráció részben futott le**, tartsd zárva az írásokat. Válassz kipróbált előre javító migrációt, vagy állítsd helyre a kiadás előtti PostgreSQL-, MinIO- és szükség esetén tus-mentést egy külön projekt üres köteteibe, eltérő hostportokon. A visszaállított környezetet az előző verzióval ellenőrizd. Éles átváltás előtt rendezd a mentés óta létrejött változásokat, mert azok a korábbi állapotban nem jelennek meg. A `migrate resolve` csak a migrációs előzményt jelöli, ezért a tényleges SQL- és adatállapot rendezését előbb igazolni kell. [Prisma v7 helyreállítási útmutató](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/patching-and-hotfixing)

A két CI-commitcsoport között a Prisma-migrációs fájlok és a séma változatlanok. Ez a konkrét kiadás forrásszintű ellenőrzése. A mentésből visszaállítás helyi próbája az `e0b6dd9` és az `aa064a9` verziópáron sikeres volt. [A visszaállítás tesztriportja](../04_quality/test_report.md#compose-verzióvisszaváltás-és-mentésből-helyreállítás--2026-12-08) [Incidens-runbook](../05_security_ops/runbook.md)

### Helyi Compose-mentés és helyreállítás

Ezzel az eljárással leállított helyi Compose-példány teljes névvel ellátott kötetei menthetők. A PostgreSQL, a MinIO és a tusd ugyanahhoz az állapothoz tartozzon. Rögzítsd a futó infrastruktúra-image-ek azonosítóit, és a fizikai visszaállításhoz ugyanazokat az image-eket használd. A mentéshez tartozó konfigurációt és hozzáférési adatokat védett helyen őrizd.

1. Az eredeti projektben az indításkor használt Compose-fájlokkal futtasd a `docker compose … stop` parancsot. A kötetek mentése előtt ellenőrizd a `docker ps` kimenetében, hogy a projekthez tartozó összes konténer leállt. A `docker volume inspect` Compose-projektcímkéje egyezzen a mentendő projekttel.
2. Futtasd az alábbi Bash-parancsokat mindhárom kötethez. A `source_volume` a pontos forráskötet, az `archive` a hozzá rendelt tar-fájl útvonala. A mentést bináris adatfolyamként kezeld. Az archívumlistában lehetnek belső objektumazonosítók, ezért az ellenőrzés kimenetét irányítsd el.

```bash
docker run --rm --entrypoint tar -v "$source_volume:/snapshot:ro" postgres:17.9-bookworm \
  -C /snapshot -cpf - . > "$archive"
tar -tf "$archive" >/dev/null
sha256sum "$archive" > "$archive.sha256"
```

3. A visszaállítási projektet az előző alkalmazásverzióhoz tartozó Compose-leírással és kizárólag neki szánt környezettel készítsd elő a `docker compose … create --no-build` paranccsal. A célprojektnek saját kötetek kellenek. A konténereket hagyd leállítva. Ha a két környezet egyszerre fut, külön loopback portokra és azokhoz igazított konfigurációra van szükség.
4. Ellenőrizd a célkötet Compose-projektcímkéjét, majd mindegyik archívumot a saját, üres célkötetébe csomagold ki. A `target_volume` a pontos célkötet.

```bash
sha256sum --check "$archive.sha256"
docker run --rm -i --entrypoint /bin/sh -v "$target_volume:/snapshot" postgres:17.9-bookworm \
  -ec 'test -z "$(ls -A /snapshot)" && tar --numeric-owner -xpf - -C /snapshot' < "$archive"
```

5. Indítsd el a visszaállított projektet az előző verzióra azonosított image-ekkel. Ellenőrizd a migrációk állapotát, az API-n olvasott kvótát, a képadatokat és a MinIO-ból letöltött eredeti és kiskép ellenőrzőösszegét. Ha a mentésben aktív tus átvitel volt és még érvényes, ellenőrizd a visszakapott offsetet és a folytatás utáni fájlhash-t.

A mentési időpont után keletkezett változásokat külön kell felmérni. A migrációt nem visszafelé futtatjuk. A külön projekt a mentéskori adatállapotból indul.

## További átadási anyagok

A demómenetet, a kiadási megjegyzéseket és az önértékelést az átadásra kiválasztott verzióhoz kell lezárni. A futtatási, mérési és elfogadási bizonyítékok a tesztriportban követhetők.
