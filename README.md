# Adattárolás a felhőben – CloudVault

S3-kompatibilis objektumtárolóra épülő személyes médiafájl-kezelő BSc szakdolgozati projekt.

## Jelenlegi állapot

Elkészült a **lokális technikai alap**: Vue/Vite frontend, NestJS backend, validált konfiguráció, PostgreSQL–MinIO Docker Compose és a négy alapentitás Prisma-sémája/kezdeti migrációja. A kezdőoldal a backend liveness végpontját ellenőrzi. A backend regisztráció (`POST /api/v1/auth/register`) elkészült: validált adatok, scrypt hash, szerveroldali kezdőkvóta, Origin- és kezdeti terhelésvédelem; JWT/cookie kiadása nélkül. A login/logout és az aktuális user (`GET /api/v1/auth/me`) HttpOnly JWT-cookie-val is implementált, unit tesztekkel. A fiókoldalon működik a galéria, az időkorlátos megosztás és a Kuka. A kis képek bájtpontos folytatása a Quickstartban megadott tus overlayjel érhető el. A frontend `/register` és `/login` űrlapja mezőhibákkal, loading/disabled állapottal, biztonságos hibaüzenetekkel és sikeres regisztrációs visszajelzéssel, valamint a `/app` védett fiókútvonal is implementált; minden belépéskor a backend `/auth/me` végpontját ellenőrzi, külön loading/401/elérhetetlenségi állapottal. A health válasza nem folyamatos DB/storage readiness-vizsgálat. Az auth végpontok pontos request/response és hibaszerződése az [API-ban](docs/03_design/api.md#post-authregister) található; a pozitív auth-folyamat szerzői visszaigazolását a tesztriport rögzíti; a részletes negatív auth-, cookie- és közvetlen DB-ellenőrzés még szükséges.

Az első uploadhoz az `UploadOperation` Prisma-modell és SQL-migráció is elkészült: tartós dedupe-azonosság, állapotok és foglaláslezárási mezők. A `POST /api/v1/files/uploads/init` már implementált: cookie+Origin, szigorú képmetaadat-validáció, tartós Idempotency-Key, atomikus kvótafoglalás és rövid create-only PUT URL. Új művelet 201, azonos replay 200; A `POST /api/v1/files/{fileId}/confirm` már ellenőrzi a méretet és képszignatúrát, egyszer aktivál és könyvel; a `/app` oldalon többfájlos feltöltőfelület is van. A `GET /api/v1/files` már cursor-lapozva adja a saját ACTIVE képek metaadatait; az eredeti képhez a `GET /api/v1/files/{fileId}/preview-url` is implementált; a `/app` oldalon metaadatkártyás galéria is van; képes és nagy eredeti-előnézet is van. A cleanup íráslezárási bizonyíték nélkül megtartja az objektumot/foglalást.

A backend S3/MinIO adaptere is implementált: create-only presigned PUT, HEAD, korlátozott feltételes range-read, törlés és biztonságos read URL. Ez belső infrastruktúra; az init/confirm API elkészült, a felület implementált, a teljes böngészős folyamat tényleges próbája még nyitott.

A kötelező SZD2 cél a teljes alkalmazás, a folytatható kötegelt képimport, két verziózott processor és restart recovery, valamint összehasonlító mérés/UAT és dolgozat. A részletes import-/metadata-processing szerződés és átviteli technológia kiválasztása külön feladat; a termék-MI opcionális.

## Előfeltételek

Válaszd ki a gépedhez tartozó előkészítést, majd folytasd a [közös indítással](#közös-indítás). A felhasználói próbához a kis képek folytatását is támogató **tus** változatot válaszd.

- [Linux Docker Engine-nel](#linux-docker-engine-nel)
- [macOS Colimával](#macos-colimával)
- [Windows és WSL](#windows-és-wsl)

### Közös követelmények

- Node.js 22.23.2 (`.nvmrc`) az egyszeri env-generáláshoz. npm 10 vagy újabb csak a helyi Node fejlesztési/tesztelési módhoz kell. A `package.json` kompatibilis Node 24 ágat is enged.
- Git, Linux-konténereket futtató Docker, Docker Compose v2.20 vagy újabb és Buildx.
- Szabad lokális 3000, 5173, 5432, 9000 és 9001 port; internet az első dependency/image/source letöltéshez.

A MinIO a biztonsági javítást tartalmazó, pontos upstream commitból épül, mert ez a kiadás forrásként érhető el. A buildhez nem kell helyi Go-telepítés; Docker végzi. Az első `docker compose up -d --build --wait` több perc lehet, a későbbi indítás cache-elt. Ez lokális fejlesztői környezet, nem cloud deployment. Részletek: [ADR-013](docs/02_architecture/adr/ADR-013-local-foundation.md).

### Linux Docker Engine-nel

Telepítsd a [Docker Engine-t a disztribúciódhoz tartozó útmutató szerint](https://docs.docker.com/engine/install/). A Docker CLI mellett a Compose és a Buildx bővítmény is kell. Például Ubuntu alatt az [Ubuntu telepítési útmutató](https://docs.docker.com/engine/install/ubuntu/#install-using-the-apt-repository) szerinti hivatalos Docker APT-tároló beállítása után, systemd-t használó gépen:

```bash
sudo apt update
sudo apt install git docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl start docker
docker version
```

Ha a kliens nem éri el a Docker socketet, ellenőrizd a szolgáltatást a `systemctl status docker` paranccsal és a [felhasználói hozzáférést](https://docs.docker.com/engine/install/linux-postinstall/). A `docker` csoport rendszergazdai szintű jogosultságot ad. A további parancsok működő, saját felhasználóval elérhető Docker-környezetet feltételeznek.

### macOS Colimával

A [Colima](https://colima.run/docs/installation/) Linux virtuális gépében fut a Docker Engine. A parancsokat a Mac termináljában add ki. [Homebrew](https://brew.sh/) és Git mellett az első telepítéshez futtasd:

```bash
brew install colima docker docker-compose docker-buildx
```

Ha nincs megfelelő Node.js a gépen, a 22-es ágat Homebrew-val is telepítheted. A második sor az aktuális terminálban teszi elérhetővé.

```bash
brew install node@22
export PATH="$(brew --prefix node@22)/bin:$PATH"
```

Indítsd el az alapértelmezett Colima-profilt Docker futtatókörnyezettel. A 4 virtuális CPU és 8 GiB memória [példabeállítás](https://github.com/abiosoft/colima#customizing-the-vm) a forrásból fordított MinIO-hoz. A gép erőforrásaihoz igazíthatod. Meglévő Docker-profilnál elég a `colima start`.

```bash
colima start --runtime docker --cpu 4 --memory 8
colima status
docker context ls
```

Az alapértelmezett profilhoz a `colima` Docker-környezet tartozik. Ha másik aktív, az aktuális terminálban az `export DOCKER_CONTEXT=colima` paranccsal választhatod ki. A korábbi Docker Desktop-kötetek külön környezetben maradnak.

Ha a `docker compose version` vagy a `docker buildx version` ismeretlen parancsot jelez, tedd elérhetővé a hiányzó bővítményt a [Colima telepítési leírása](https://colima.run/docs/installation/) szerint. Ezek a parancsok meglévő fájlt vagy hivatkozást nem írnak felül.

```bash
mkdir -p "$HOME/.docker/cli-plugins"
for plugin in docker-compose docker-buildx; do
  target="$HOME/.docker/cli-plugins/$plugin"
  if [ ! -e "$target" ] && [ ! -L "$target" ]; then
    ln -s "$(brew --prefix "$plugin")/bin/$plugin" "$target"
  fi
done
```

### Windows és WSL

Indítsd el a Docker Desktopot Linux-konténerekkel, engedélyezd az adott WSL-disztribúció integrációját, majd WSL Bashból folytasd.

## Quickstart – teljes alkalmazás Docker Compose-zal

### Közös indítás

Új telepítésnél klónozd a repót. Meglévő példánynál lépj a projekt gyökerébe, ahol a `docker-compose.yaml` található.

```bash
git clone https://github.com/ngymarcy88/adattarolas-a-felhoben.git
cd adattarolas-a-felhoben
```

Ellenőrizd a verziókat. A `docker version` kimenetében a **Server** résznek is meg kell jelennie. Ha az [nvm](https://github.com/nvm-sh/nvm) már telepítve van, a projekt gyökerében az `nvm install` és az `nvm use` a `.nvmrc` szerinti Node-verziót választja ki.

```bash
git rev-parse HEAD
node --version
docker version
docker compose version
docker buildx version
```

A fiókoldal **Tárhely** szakasza a használt, foglalt és teljes kvótát mutatja. Egy fájl előnézetéből lejáró megosztási link készíthető, illetve a fájl a Kukába helyezhető. A **Kuka** szakaszból 30 napig visszaállítható a fájl. A korábbi megosztási linkek érvényüket vesztik, az eredeti és a már elkészült kiskép addig is beleszámít a használt tárhelybe.

A repository gyökerében, az első indítás előtt:

```bash
node scripts/init-env.mjs
```

Ez véletlen lokális credentialökkel hozza létre az ignore-olt `.env` fájlt, kiírásuk nélkül. Meglévő fájlt nem ír felül; a szükséges mezőket az `.env.example` mutatja. Ehhez Node kell, de helyi dependency-telepítés nem szükséges.

Válassz **egy** indítási módot. A későbbi állapotlekérdezéshez és leállításhoz is ugyanazokat a Compose-fájlokat használd.

**Folytatható kis képek és felhasználói próba** (tus):

```bash
docker compose -f docker-compose.yaml -f docker-compose.tus-poc.yaml config --quiet
docker compose -f docker-compose.yaml -f docker-compose.tus-poc.yaml up -d --build --wait
docker compose -f docker-compose.yaml -f docker-compose.tus-poc.yaml ps -a
```

**Alapkonfiguráció** (S3, tus nélkül):

```bash
docker compose up -d --build --wait
docker compose ps -a
```

### Ellenőrzés

A Compose felépíti a képeket és elindítja a PostgreSQL-t, MinIO-t, NestJS backendet és a buildelt Vue frontendet kiszolgáló Nginxet. A `db-migrate` egyszeri service alkalmazza a meglévő Prisma-migrációkat, a `minio-init` biztosítja a privát bucketet és az alkalmazásjogosultságot. A backend csak mindkettő sikeres lefutása után indul, a frontend megvárja a backend health-jelzését. Az egyszeri service-ek `Exited (0)` állapota normális. Nem kell külön `npm ci`, migráció vagy két dev terminál.

A `thumbnail-worker` mindkét konfigurációban a kisképet és a képadatokat dolgozza fel. A tus változatnál a `tus-staging` szolgáltatásnak is futnia kell.

Az elfogadási próbában regisztrálj külön tesztfiókot, tölts fel egy nem érzékeny képet, nyisd meg a galériában, és ellenőrizd a kisképet és a képadatokat. [Telepítési és worker-próba](docs/04_quality/test_report.md#köteg-közbeni-worker-újraindítás-a-kiadásjelölten--2026-12-04)

A backend a konténerben `0.0.0.0:3000` címen figyel; a host felől minden publikált port csak `127.0.0.1` címen érhető el. A DB URL kódolt hitelesítő adatai és adatbázisneve megmaradnak, csak a belső cím lesz `postgres:5432`. A backend belső storage-címe `http://minio:9000`. A böngészős API-cím továbbra is a host címe, nem a Docker-service neve. A frontendbe kizárólag a publikus `VITE_API_BASE_URL` kerül buildkor; credential és `.env` nem kerül a képek build contextjébe.

Nyisd meg a [frontend kezdőoldalát](http://127.0.0.1:5173). A „Regisztráció” link a `/register` űrlapra vezet: név, e-mail, legalább 15 karakteres, nagybetűt, számjegyet és speciális karaktert tartalmazó jelszó és megerősítés. A mező alatti lista gépelés közben jelzi a teljesült és hiányzó feltételeket; a jelszómezők Mutatás/Elrejtés gombbal rendelkeznek. A backend is ellenőrzi az új regisztráció szabályait; a meglévő fiókok belépése változatlan. Siker után a visszajelzésből lépj a `/login` oldalra; nincs automatikus beléptetés. A „Saját fiók” (`/app`) munkamenet nélkül szintén a loginra vezet. Kipróbáláshoz használj szintetikus adatokat. Belépés után fiókadatok, kijelentkezés és a „Fájlok feltöltése” panel, saját fájlgaléria és tárhelyhasználat jelenik meg. A [health endpoint](http://127.0.0.1:3000/api/v1/health) válasza `{"status":"ok"}`. Azonos hostot használj a frontend és backend URL-ben; `localhost` és `127.0.0.1` keverése CORS/cookie eltérést okoz. Egyedi port esetén az `.env` URL-jeit, portját és a Compose/Vite portbeállítását együtt módosítsd.

A MinIO konzol a [9001-es porton](http://127.0.0.1:9001) érhető el a helyi `.env` `MINIO_ROOT_*` értékeivel. A backend külön `S3_*` alkalmazásazonosságot kap, kizárólag a privát buckethez; a SPA csak `VITE_API_BASE_URL` publikus konfigurációt olvas. Valós AWS/OCI-fiók nem szükséges.

### Leállítás az adatok megtartásával

A tus változathoz:

```bash
docker compose -f docker-compose.yaml -f docker-compose.tus-poc.yaml down
```

Az alapkonfigurációhoz:

```bash
docker compose ps -a
docker compose logs --tail=100 backend frontend db-migrate minio-init
docker compose down
```

macOS-en ezután a `colima stop` paranccsal a virtuális gépet is leállíthatod, ha más konténer már nem használja. Következő alkalommal indítsd el a `colima start` paranccsal, ellenőrizd a Docker-környezetet, majd ugyanabban a projektkönyvtárban ismételd meg a választott indítást.

A névvel ellátott kötetek megmaradnak. A `docker compose down -v` adatot töröl, ezért nem része az alap leállításnak. Már inicializált adatbázis mellett a `.env` jelszavának cseréje önmagában nem módosítja a DB-felhasználó jelszavát.

## Videó feltöltése, lejátszása és letöltése

A CloudVault új feltöltésnél az MP4 (`.mp4`) és a WebM (`.webm`) videókonténert támogatja. Fájlonként legfeljebb 100 MiB tölthető fel, a szerver ennél kisebb határt is beállíthat. Feltöltéskor a szerver a tényleges tartalmat ellenőrzi. Az átnevezés önmagában nem alakítja át a fájlt.

1. A **Saját fiók** oldalon a **Fájlok feltöltése** panelen válaszd ki a videót, majd kattints a **Feltöltés indítása** gombra.
2. Sikeres feltöltés után a saját galériában kattints a videó kártyáján a **Videó lejátszása** gombra. A megnyíló előnézetben indítsd el a böngésző lejátszóját.
3. Az előnézetben az **Eredeti fájl letöltése** gombbal mentheted az eredeti videót. Ha a böngésződ nem tudja lejátszani a videó kodekjét, az eredeti fájl továbbra is letölthető. A korábban általános fájlként tárolt videóknál a fájl részleteiből érhető el a letöltés.

A böngészős próba H.264 kódolású MP4 és VP8 kódolású WebM mintával sikerült Chrome-ban. A lejátszás a videó kodekjétől és a böngésző támogatásától függ. [Böngészős tesztriport](docs/04_quality/test_report.md#videós-és-képes-böngészős-visszaellenőrzés-13)

## Opcionális fejlesztés helyi Node dev szerverekkel

Ha hot reload kell, állítsd le a teljes alkalmazást (`docker compose down`), majd csak a két infrastruktúra-service-t indítsd; a kötetek megmaradnak:

```bash
npm ci
docker compose up -d --build --wait postgres minio
docker compose run --build --rm minio-init
npm run db:generate
npm run db:migrate
```

Ezután két külön terminálban: `npm run dev:backend` és `npm run dev:frontend`. A hoston futó backendhez az `.env` `BACKEND_HOST=127.0.0.1`, `DATABASE_URL` és `S3_ENDPOINT` lokális hostcímei használatosak. A meglévő `infra:*` npm-parancsok infrastruktúra-segédek; az elsődleges teljes indítás a fenti közvetlen Compose-parancs.

## Helyi ellenőrzések és build

```bash
npm ci
npm run db:validate
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

A build és typecheck először generálja a Prisma Clientet. A tesztek izolált Jest/Vitest unit tesztek, nem igényelnek futó PostgreSQL-t vagy MinIO-t. A beépített konfigurációs értékek validálása és a Prisma-parancsok futtatása a Quickstart szerint létrehozott `.env`-et igényli. Valós legutóbbi eredmények: [tesztriport](docs/04_quality/test_report.md).

Épített backend indítása: `npm run start --workspace backend`. Frontend build megtekintése: `npm run preview --workspace frontend`. Migrációk normál alkalmazása `npm run db:migrate` (Prisma migrate deploy); új fejlesztői migráció generálása később `npm run db:migrate:dev -- --name <name>`. Destruktív reset nem Quickstart lépés.

## Automatikus tesztek és build (GitHub Actions)

A [Tests workflow](.github/workflows/tests.yml) a `main` ágra nyitott pull requesteken, a `main` pushainál és kézi indításkor fut. A jobok az `.nvmrc` szerinti Node-verziót és a gyökérbeli lockfile-t használja az `npm ci` telepítéshez.

- **Unit tests**. Prisma Client generálás és az `npm test` futtatása.
- **Backend and frontend build**. A gyökérbeli `npm run build` generálja a Prisma Clientet, majd felépíti mindkét workspace-t.

A teszt és a build státusza külön látható a pull request Checks fülén. A Prisma-generálás szintetikus `DATABASE_URL` értékkel fut, adatbázis-kapcsolat nélkül. Új commit megszakítja az azonos PR korábbi futását. A kötelező merge-kapuhoz külön GitHub branch protection/ruleset beállítás szükséges.

A sikeres build után a GitHub Actions futás **Artifacts** részében 30 napig letölthető a `cloudvault-build-<commit-sha>-<futási-kísérlet>` csomag. A ZIP a `backend/dist/` és a `frontend/dist/` kimenetét, valamint a `BUILD_COMMIT.txt` fájlt tartalmazza. Pull request esetén az azonosító a GitHub által összeállított és ténylegesen buildelt merge commit SHA-ja. A futtatási környezetet a fenti Docker Compose Quickstart állítja össze.

A `062c8c8` commiton a build, az egységteszt, a lint és a formátum-ellenőrzés sikeres volt. Az ellenőrzött csomag belső SHA-ja egyezik a `main` commitjával. [Ellenőrzött CI-futás](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/48036682856) · [Buildcsomag](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/48036682856/artifacts/16155423648) · [Kiadás és visszaállítás](docs/06_release/README.md)

## Lint és formátum

A gyökérből futtasd az `npm run lint` és az `npm run format:check` parancsot. A formátum javításához használható az `npm run format`. Az ellenőrzés az alkalmazáskódra, a tesztekre és az itt karbantartott JavaScript-szkriptekre terjed ki. A generált Prisma-kódot és buildkimenetet kihagyja.

A GitHub Actions ugyanezeket a parancsokat futtatja, külön **Lint** és **Format check** jobban.

## Függőségi audit

Helyben az `npm run audit:production` mutatja a produkciós függőségeket, az `npm run audit:dependencies` pedig a teljes lockfile-t ellenőrzi. Az utóbbi magas vagy kritikus találatnál hibát ad. A két jelentés a GitHub Actions **Dependency audit** jobjában is elérhető. [Audit és javítási dokumentáció](docs/05_security_ops/privacy_licensing.md#függőségi-audit-a-ci-ban)

## Hibaelhárítás

- **Docker daemon nem érhető el:** indítsd el Docker Desktopot; WSL-ben ellenőrizd a disztribúció Docker-integrációját és a `docker version` Server részét.
- **Konfiguráció hibás:** az üzenet csak változóneveket ír ki. Egyeztesd `.env.example`-lel, ne másolj credentialt hibajegybe vagy naplóba.
- **Backend nem indul:** `docker compose ps -a` és `docker compose logs --tail=100 db-migrate backend minio-init`; ellenőrizd a service-ek sikerét és a szabad lokális portokat. Sikertelen migráció után javítsd az okot, majd ismételd az indítást; ne töröld a köteteket.
- **A frontend nem éri el az API-t:** a frontend buildjekor érvényes `VITE_API_BASE_URL` és `FRONTEND_PUBLIC_URL` egyezzen a használt hosttal. Publikus frontend-konfiguráció változtatása után új build kell: `docker compose up -d --build --wait`. A helyi Vite dev szervert elég újraindítani.
- **MinIO-init újrafuttatás:** `docker compose run --build --rm minio-init`; idempotensen biztosítja a privát bucketet és az alkalmazásjogosultságot. A hozzáférési adatok nem kerülnek logba.

A szerző 2026-10-20-án működő indulást és sikeres fióklétrehozást jelzett. A szerzői belépés/védett fiókoldal/kijelentkezés és újraindítás utáni ismételt belépés eredménye a tesztriportban rögzítve van. A részletes negatív auth-, cookie-, DB/storage- és jelszó-UX próbák külön kapuk. Az AI korábbi saját Docker-próbáját a nem elérhető motor blokkolta. A sikeres Compose-config ellenőrzés nem helyettesíti a build/indítás és a regisztráció → login → védett oldal → logout valós DB-s próbáját. Részletek: [tesztriport](docs/04_quality/test_report.md), [ADR-015](docs/02_architecture/adr/ADR-015-full-app-compose.md).

## Stack és struktúra

Vue 3 / Vite / TypeScript / Tailwind CSS / Vue Router; NestJS / Prisma / PostgreSQL; helyben MinIO. Egy npm workspace és gyökérbeli lockfile van, almappákban nincs külön install vagy lockfile. Nincs Pinia vagy integration/e2e tesztkörnyezet; A GitHub Actions külön jobban futtatja az egységteszteket és a buildet.

```text
/
├── AGENTS.md, SKILL.md   # munkaszabályok és témavezetői célok
├── package.json         # npm workspace és gyökérparancsok
├── docker-compose.yaml  # teljes lokális alkalmazás, migráció és bucket-init
├── Dockerfile           # backend és frontend build/runtime célok
├── scripts/             # credentialt nem kiíró env inicializálás
├── infra/minio/         # rögzített upstream build és alkalmazáspolicy
├── backend/             # NestJS, Prisma schema/migrations és Jest unit tesztek
├── frontend/            # Vue/Vite és API-layer unit tesztek
└── docs/                # szakdolgozati tervek és ellenőrzési bizonyítékok
```

Belépési pontok: [dokumentációs index](docs/00_index.md), [terv](docs/plan.md), [mérföldkövek](docs/milestones.md), [API](docs/03_design/api.md), [adatmodell](docs/03_design/data_model.md), [AI-naplók](docs/07_ai/ai_manifest.md). A részletes dokumentáció a megvalósított alapot és a tervezett termékfunkciókat külön jelöli.

## Upload-séma migráció

A normál `docker compose up -d --build --wait` a `db-migrate` service-en keresztül alkalmazza a `20261023000100_upload_operations` migrációt is. Hoston futó Node-fejlesztésnél a szokásos `npm run db:migrate` használandó. Nincs volume-reset vagy új credential.

A migráció írásblokkoló User → FileObject zárolással, egyetlen tranzakcióban fut; korábbi `PENDING_UPLOAD` sor vagy bármely nem nulla `reservedStorageBytes` esetén biztonságosan leáll. Nem talál ki régi idempotenciakulcsot és nem enged el foglalást. Ilyenkor az érintett állományokat és a storage-állapotot külön, kézzel jóváhagyott rendezésnek kell tisztáznia; a hiba miatt ne töröld az adatbázist vagy a köteteket.

Ha a Prisma hibás migrációként rögzítette ezt a leállást, csak az ok rendezése **és a teljes SQL-rollback ellenőrzése után** jelöld visszagörgetettnek a `prisma migrate resolve --rolled-back 20261023000100_upload_operations` paranccsal (a backend workspace-ben), majd ismételd a normál deployt. A resolve önmagában nem javít adatot, és nem jogosít az ellenőrzés megkerülésére. A sémában nem leírt SQL CHECK-eket őrizd meg későbbi migrációknál is.

## Storage adapter kézi ellenőrzése

Az `S3_ENDPOINT` a backend által elérhető cím (Compose-ban `http://minio:9000`); az `S3_PUBLIC_ENDPOINT` a böngésző által elérhető origin (helyben `http://127.0.0.1:9000`). Hiányzó publikus változó host fejlesztésben az endpointot örökli; Compose külön állítja. Az aláírt URL hostját utólag átírni tilos. Távoli gépen a publikus címet és a CORS-origint is a valós eléréshez kell igazítani.

Működő MinIO és lefuttatott `minio-init`, root `.env`, valamint telepített workspace dependencyk mellett:

```bash
npm run storage:verify
```

Ez explicit kézi provider-próba, nem része az `npm test`/CI futásnak. Backend build után szintetikus PNG-t tölt fel véletlen kulcsokra, ellenőrzi a tiltott felülírást, méret/header módosításának elutasítását, HEAD/range/download, bucket-hozzáférés és CORS működését; végül csak a saját próbaobjektumait törli. A parancs nem módosít DB-t vagy kvótát, és nem naplóz hozzáférési URL-t. Az in-flight PUT-ok biztos lezárását és a valódi böngészős uploadot nem bizonyítja. Részletek: [tesztriport](docs/04_quality/test_report.md).

A backend feltöltési API-ja init → presigned PUT → body nélküli confirm sorrendben használható az [API-szerződés](docs/03_design/api.md) alapján, szintetikus fejlesztői adatokkal. Confirm után a tárhely egyszer kerül reservedből used-ba; a signature-ellenőrzés nem teljes képdekódolás. A feltöltőfelület és az eredeti képeket megjelenítő galéria nagy előnézettel implementált.

A háttér-cleanup percenként legfeljebb 50 esedékes műveletet vizsgál. Azonnali, egyköteges operátori futtatás host Node-környezetből, a szokásos `.env`, dependencyk és futó PostgreSQL/MinIO mellett:

```bash
npm run uploads:cleanup
```

A parancs build/generálás után csak aggregált eredményt ír. A jelenlegi adapter nem tudja bizonyítani a korábbi in-flight PUT-ok végét: ilyen műveleteknél `blocked` és `WRITE_CLOSURE_UNPROVEN` várható, az objektum és a foglalás megmarad, növekvő retry-idővel. Ez nem sikeres fizikai cleanup. Ne töltsd ki kézzel a `writesClosedAt` mezőt, ne nullázd a számlálókat és ne töröld a köteteket a kapu megkerülésére. Új protokoll/adapteres bizonyítás külön döntés; a worker nem állítja elő ezt a tényt lejáratból vagy HEAD 404-ből.

## Kis képköteg feltöltése – első UI-szelet

Belépés után a `/app` oldalon válassz legfeljebb 20 JPEG/PNG/WebP/GIF képet (legfeljebb 100 MiB/fájl; a szerver szigoríthat), majd kattints a **Feltöltés indítása** gombra. Legfeljebb két fájl fut párhuzamosan. Fájlonként előkészítés, átviteli százalék, ellenőrzés, siker vagy magyar hiba látható. A 100%-os átvitel még nem siker: az alkalmazás csak az ACTIVE confirm után jelzi késznek a fájlt. Egy hibás fájl nem állítja le a többit.

Átmeneti hibánál a fájl saját **Újrapróbálás** gombja rövid, növekvő várakozás után használható; 429-nél legalább 60 másodperc. Ugyanaz az init-kulcs/fileId marad, bizonytalan PUT után először confirm történik, és csak hiányzó objektumnál, élő eredeti joggal indulhat új teljes PUT. Kész fájlt a retry nem küld újra. Terminális tartalom-/típus-/méret-/lejárati hibánál nincs vak retry. Munkamenet-lejárat leállítja az új fájlok indítását, a felület login linket ad.

A köteg memóriában, egyetlen megnyitott oldalon él; legfeljebb 20 sor, ugyanazon kiválasztott fájl ismételt hozzáadását kihagyja. Frissítés/navigáció után nincs helyi állapot-visszaállítás; a korábbi reservation nem szűnik meg ettől. A futó kéréseket komponenselhagyáskor megszakítjuk, de ez nem bizonyítja a szerver/storage írásainak végét. Nincs cancel endpoint, processor vagy bájtszintű resume. A teljes kézi UI → DB/storage ellenőrzés a 7. pont feladata.

A storage PUT XHR-rel ad átviteli progress-t, `withCredentials=false` mellett, a frontendtől eltérő storage originre; ugyanazon origint elutasítja, mert ott ez a beállítás nem zárná ki a cookie-t. Az API cookie-s kérései ettől elkülönülnek. Capability/File csak memóriában marad, nem kerül renderelt sorba vagy localStorage-ba.

### Eltérő kiterjesztésű képek kezelése

A feltöltés indításakor a frontend legfeljebb 16 fejlécbájtból ismeri fel a JPEG/PNG/GIF/WebP típust; a böngésző MIME-jelzése és a kiterjesztés nem döntő. Például JPEG-tartalmú `kep.png` automatikusan `kep.jpg` feltöltési nevet és `image/jpeg` típust kap, a sorban magyarázó jelzéssel. A bájtok, méret és a helyi fájl változatlanok; nem történik konvertálás. A helyes `.jpg`/`.jpeg` és más támogatott kiterjesztés megmarad (kis-/nagybetűtől függetlenül). Hiányzó vagy hibás kiterjesztés javítható; az új név legfeljebb 255 Unicode-kódpont.

A név-/méretellenőrzés a fejléc olvasása előtt történik, ismeretlen fejlécnél nincs init/kvótafoglalás. A korrigált metaadat ugyanazon init-kulcs mellett retry során is változatlan. A backend továbbra is saját HEAD/signature ellenőrzést végez és a deklarált/detektált eltérést elutasítja. A felismerés nem teljes képdekódolás. A javított display/download név `originalName`-ként tárolódik; a letöltési végpont továbbra is külön feladat.

## Saját képek listája – backend-szelet

Bejelentkezett cookie-val a `GET /api/v1/files?limit=20` a saját ACTIVE, ellenőrzött JPEG/PNG/WebP/GIF metaadatait adja; a konfiguráció tovább szűkítheti. A következő oldal a kapott nextCursorral kérhető. A limit 1–100, alapértéke 20; sorrend createdAt DESC/id DESC. A lista hét nyilvános mezőt ad, storage key és signed URL nélkül, MinIO-hívás nélkül. Per-user 60 kérés/perc; 429-nél Retry-After. Részletek: [API](docs/03_design/api.md#fájllista-és-lifecycle). A végpont unit tesztelt, a valós SQL/HTTP és a galéria/előnézet felületi elfogadása külön kapu.

## Eredeti kép előnézeti URL-je – backend-szelet

A `GET /api/v1/files/{fileId}/preview-url` bejelentkezett cookie-val csak saját ACTIVE, ellenőrzött JPEG/PNG/WebP/GIF eredeti képhez ad rövid presigned GET-et. A storage HEAD és a méret ellenőrzése után inline/no-store fejlécekkel írja alá, majd újra ellenőrzi az owner/állapot/MIME és metaadatok változatlanságát. Csak url és expiresAt tér vissza, legfeljebb 300 másodperces (konfiguráció/provider által rövidíthető) lejárattal. A már kiadott jog a TTL alatt session nélkül is használható; logout nem vonja vissza.

Hiányzó/idegen/pending/törölt fájl 404, saját ACTIVE nem támogatott tényleges típus 415, storage/presign hiba 503; nincs publikus fallback URL. Nincs quota/file update, download endpoint, thumbnail vagy frontend-megjelenítés ebben a szeletben. A végpont és az inline adapterparaméterek unit teszteltek; a valós DB/MinIO/browser próba külön kapu. [API](docs/03_design/api.md#preview-és-download).

## Saját képek metaadatgalériája

Belépés után a `/app` oldalon a **Képgaléria** a GET /files első húsz elemét kéri le. Kártyánként fájlnév, olvasható méret és a böngésző helyi időzónájában megjelenített létrehozási idő látható. A **További képek** gomb cursorral lapoz; a meglévő kártyák loading/hiba közben is megmaradnak, az ismételt ID-k nem kapnak új kártyát. Üres lista feltöltési linket, hiba magyar üzenetet és kézi újrapróbálást ad. Érvénytelen/ismétlődő cursornál frissítés az első oldaltól indul, nem folytatja a régi láncot. 429-nél a Retry-After várakozás a frissítésre is érvényes.

A **Lista frissítése** új első oldalt kér; sikerig a korábbi kártyák megmaradnak, sikerkor lecserélődnek. Sikeres ACTIVE confirm után a köteg leürülésekor automatikus frissítés indul, részleges siker esetén is. A párhuzamos sikerek egy jelzést adnak; a galéria 300 ms-os ablakban összevonja a jelzéseket és megvárja a futó lekérést. Az első oldal új cursorláncot kezd, nem fűzi az új fájlokat a régi lapokhoz. Hiba/429 esetén nincs automatikus újrapróbálási hurok; a Lista frissítése használható. A kliens állapota fiókonként/komponensenként memóriában él, 401-kor ürül és a loginra vezet; unmount/új kérés figyelmen kívül hagyja a régi választ. Nincs localStorage-cache. A képes előnézet működését a következő bekezdés írja le. A unit/template ellenőrzés eredménye a [tesztriportban](docs/04_quality/test_report.md) szerepel; teljes böngészős/DB elfogadás külön kapu.

### Képek és nagy előnézet

A látható kártyák a preview-url végponttal kérnek eredeti képet, legfeljebb négy párhuzamos URL-kéréssel. Kattintás vagy Enter/Space nagy, natív dialógust nyit; Escape és Bezárás visszaadja a fókuszt a nyitógombnak (eltűnt kártyánál a lista frissítésének). A natív modális dialógus a fókuszt a megnyitott nézetben tartja.

A signed URL csak memóriában él, nem kerül naplóba vagy tartós tárolóba; a storage GET külön originre, anonymous CORS és no-referrer mellett megy. A kép hibája külön üzenetet és kézi újrapróbálást ad. Nincs időzített URL-megújítás vagy automatikus hibahurok; 429 esetén kivárjuk a Retry-After értékét. A sikeres kézi listafrissítés feloldja a korábbi preview-hibákat, de megtartja a használható képeket. IntersectionObserver nélkül csak megnyitásra indul kérés. Ez eredeti kép, nem thumbnail; nagy fájlok eredeti méretben töltődnek. A valódi böngészős CORS/kép/keyboard elfogadás még ellenőrizendő.

## Első thumbnail-processor – explicit belső transzformáció

A 2026-10-29-i [ADR-016](docs/02_architecture/adr/ADR-016-thumbnail-processing.md) Sharpot választ: eredeti JPEG/PNG/WebP/GIF-ből statikus, aránytartó maximum512×512 WebP, felnagyítás és bemeneti metadata nélkül. Az animációból csak az első frame készül el; nagy előnézet továbbra is eredeti. A [tervezett API](docs/03_design/api.md#első-thumbnail-processor-api--implementált-2026-10-31) és [adatmodell](docs/03_design/data_model.md#első-thumbnail-processor--tervezett-szerződés-2026-10-29) tartós verziózott jobot, bounded worker/retry/recoveryt és derived kvótát ír le. Sharp 0.35.5 és az explicit hívható közös Processor/ThumbnailProcessor implementált. Bounded bináris inputból maximum512×512,512KiB WebP-t és hash/geometria/build metaadatot ad; nincs DB/storage-hozzáférése. A confirm már tartós jobot ment; a külön thumbnail-worker az alábbi Compose-szerepben fut. Új thumbnail/status HTTP-végpont nincs. A külön posteres APNG v1-ben nem támogatott, a default-frame-zero változat igen. A processor-adatmodell külön migrációja már elkészült. A metadata-processor későbbi szelet, az ambiguous-write cleanup proofja továbbra is külön kapu. A jelenlegi galéria eredeti képeket használ.

### Processor-adatmodell – implementált alap, 2026-10-29

A [séma és új migráció](docs/03_design/data_model.md#adatbázis-és-későbbi-service-közötti-határ--2026-10-29) hozzáadja a ProcessingJob/ProcessingAttempt/DerivedObject táblákat, tartós version/fence/retry/proof/reservation mezőkkel, compound ownership FK-kkal és egyedi logikai eredménnyel. Nincs automatikus job vagy képgenerálás; a meglévő API változatlan. Normál indításkor a meglévő migrációs út alkalmazza; nincs backfill vagy kvótamódosítás.

Külön opt-in migrációellenőrzés (nem a normál unit/CI része): előbb `npm run db:generate` és `npm run build --workspace backend`, majd `node scripts/verify-processing-schema.mjs`. A verifier csak egy friss, véletlen nevű, loopback-portos PostgreSQL-konténert indít a már helyben meglévő postgres:17.9-bookworm image-ből; végül eltávolítja saját konténerét/ideiglenes adatait. A projekt adatbázisát/volume-jait nem érinti, alkalmazáscredentialt nem használ. Docker Server és Linux Node/npm kell; nincs új tesztdependency vagy CI-service. Windows CLI fallback esetén: `CLOUDVAULT_DOCKER_CLI='/mnt/c/Program Files/Docker/Docker/resources/bin/docker.exe' node scripts/verify-processing-schema.mjs`. A valódi constraint-esetek nem helyettesítik a későbbi processor/worker/API és job/könyvelési próbákat.

### Thumbnail storage I/O – implementált adapter, processor nélkül

A storage adapter `readOriginal` művelete teljes, ETag-hez kötött range-olvasást végez legfeljebb `min(MAX_UPLOAD_BYTES,32 MiB)` méretben, előre allokált bufferrel. A `writeDerived` maximum512 KiB bájtot ír fix WebP/no-store metaadattal, pontos hosszal, SHA-256 checksum és `If-None-Match: *` feltétellel. Külön SDK-kliens egyetlen írási próbálkozást enged. Mindkettő teljes10s határidőt és caller abortot kezel; stream hiba/timeout esetén lezárul, későn érkező GET-body sem marad nyitva.

A canonical derived kulcs `derived/<owner>/<file>/<job>/<attempt>.webp`; csak szerveres kisbetűs UUID-azonosítókból készül. HEAD/delete/read-presign már kezeli ezt a prefixet, derived read MIME csakWebP. Browser-upload/prefix-read továbbra csakoriginalra használható. Nincs új HTTP-végpont, decoder, job/worker vagy kvótakezelés; az adapter nem igazol ownershipöt vagy előzetes reservationt. Írási timeout/409/412/hibás success-válasz után nincs automatikus retry/törlés/release; az eredményt későbbi orchestrationnek kell rendeznie. `writeClosureEvidence=unproven` változatlan. A derived candidate recoveryhez szükséges teljes derived-visszaolvasás még külön bővítés. Valódi provider/worker/browser próba nem része a unit-bizonyítéknak.


## Thumbnail worker és restart recovery – 2026-10-31

A worker az újonnan megerősített képeknél külön képadat-feladatot is feldolgoz ugyanabban az egyhelyes ütemezésben. A kép nagy előnézetében látszik a nyers pixelméret és az elérhető EXIF-készítési idő. Az eredmény csak a tulajdonosnak elérhető. A hozzá tartozó PostgreSQL-migrációt a Compose `db-migrate` service-e alkalmazza. A korábban feltöltött képekhez automatikusan nem indul új feladat. [API-szerződés](docs/03_design/api.md#képadatok)

A teljes `docker compose up -d --build --wait` már a `thumbnail-worker` szolgáltatást is indítja ugyanabból a backend image-ből, új queue nélkül. A HTTP backend importált ProcessingModule-ja csak service-eket biztosít; a decoder a külön worker szerepben fut. Normál host `dev:backend` indítás nem indít processing workert. Az image/volume migrációkat a meglévő db-migrate lépés alkalmazza.

V1-ben processzenként egy job/decoder,2s poll,15s heartbeat,60s attempt és90s DB-lease van. A Compose512MiB RAM+swap plafont,1CPU-t és64PID-et konfigurál,45s leállási türelmi idővel. Ezek konfigurált korlátok; a tényleges cgroup/OOM/restart próba még nyitott. Több workerreplikát ugyanaz a DB-fence véd, nem memóriabeli flag.

```bash
docker compose ps -a
docker compose logs --tail=100 thumbnail-worker
docker compose stop -t 45 thumbnail-worker
docker compose up -d thumbnail-worker
```

A worker először a lejárt candidate helyreállítását próbálja: teljes bounded original+derived read, ETag/size/type/SHA/WebP-header egyezés, új recovery fence, egyszeri finalization új PUT/foglalás nélkül. Nem lejárt lease nem vehető át. Hiányzó/sérült candidate irreverzibilisen CLEANUP_BLOCKED, régi R megmarad; új generálás csak saját kulccsal és új foglalással. Külön recovery-probe keret3/ciklus,5s/30s backoff; generation továbbra3/ciklus,9összesen és2kézi új ciklus. FAILED/BLOCKED_QUOTA/CANCELLED job nem indul újra magától.

A megerősített képekhez tartósan ütemezett thumbnail keletkezhet; régi job nélküli képek backfillje nincs. A galériakártya kész thumbnailt mutat, a nagy előnézet eredetit. Várakozó/futó/hibás állapot, külön kézi processor-retry és kép-retry, összevont20 ID/10s státuszlekérdezés és közös négyes memory-only URL-sor implementált; rejtett lap/oldalelhagyás megszakítja a státuszlekérést. Proof nélküli cleanup továbbra nem töröl és nem szabadít pozitív foglalást. A valódi restart ellenőrzőlistája a [tesztriportban](docs/04_quality/test_report.md) nyitott; a unitok nem helyettesítik ezt. A worker csak rögzített safe event/code üzenetet naplóz, kulcsot, képet vagy nyers hibát nem.

A thumbnail URL alapérvényessége `THUMBNAIL_PREVIEW_TTL_SECONDS=60` (30..300s), ténylegesen legfeljebb a közös presigned TTL. A három jogosított processing API szerződése az [API-dokumentációban](docs/03_design/api.md#első-thumbnail-processor-api--implementált-2026-10-31) található.

## Elkülönített multipart PoC (opt-in)

Ez külön Vue/Uppy mérőoldal és saját ideiglenes MinIO-példány, nem az alkalmazás feltöltőútja. Döntés és korlátok: [ADR-017](docs/02_architecture/adr/ADR-017-direct-multipart-poc.md); tényleges eredmények: [tesztriport](docs/04_quality/test_report.md#multipart-poc--2026-11-01). Nem olvas `.env`-et, nem kapcsolódik az alkalmazás adatbázisához vagy bucketjéhez. Root `npm ci` után a PoC dev-függőségei is rendelkezésre állnak; nincs külön lockfile vagy workspace-install.

Szükséges egy WSL-en futtatható MinIO-bináris. A futtatott próba a `infra/minio/Dockerfile` rögzített forráscommitját használta. Elkülönített forrásbuild, megfelelő Go toolchainnel (a forrás go.mod-ja legalább Go1.24-et/toolchain1.24.8-at kér; ez kizárólag a PoC natív buildjének előfeltétele):

```bash
# Üres, erre a célra választott ideiglenes könyvtárban, nem a projektben:
git init /tmp/cloudvault-minio-poc-src
git -C /tmp/cloudvault-minio-poc-src remote add origin https://github.com/minio/minio.git
git -C /tmp/cloudvault-minio-poc-src fetch --depth=1 origin 9e49d5e7a648f00e26f2246f4dc28e6b07f8c84a
git -C /tmp/cloudvault-minio-poc-src checkout --detach FETCH_HEAD
(cd /tmp/cloudvault-minio-poc-src && go build -trimpath -o /tmp/cloudvault-minio-poc .)

# Ismét a projekt gyökeréből:
npm run poc:multipart -- --minio-binary=/tmp/cloudvault-minio-poc --report=/tmp/cloudvault-multipart-result.json
```

A READY üzenet után nyisd meg a `http://127.0.0.1:5180/?auto=1` címet. Az 5180/19000/19001 port legyen szabad. A két szintetikus képet a program készíti el; ne adj meg saját fájlt vagy valódi credentialt. Előbb tényleges Node HTTP-részfeltöltést szakít meg, majd a Vue-oldal új Uppy-példánya standard S3 ListParts alapján folytatja. Az eredmény tartalmazza a PUT-részszámokat, payload-bájtszámokat és teljesfájl-hasheket, hozzáférési URL-ek nélkül. Sikeres végén automatikus takarítás/leállás; Ctrl+C vagy 10 perc timeout FAIL eredménnyel zár. Hiba esetén a riportot és az elkülönített adatkönyvtárat vizsgáld; a kísérlet nem bizonyít alkalmazáskvóta-felszabadítást. A futás nem része az `npm test`/CI-nak.

## Multipart adatmodell ellenőrzése (opt-in)

A multipart/import Prisma-séma, backend service/API és az Uppy6 frontend-illesztés elkészült; a régi single-PUT API kompatibilitási út marad. A [modell](docs/03_design/data_model.md#multipart-séma-és-migráció--implementált-2026-11-01) tartós import-, transfer-, rész-/manifest- és I/O-azonosságot ír le. A régi cleanup a multipart sorokat kihagyja; ez nem új multipart-cleanup implementáció.

A meglévő sémapróba `--multipart` módban külön, automatikusan eltávolított PostgreSQL17.9 konténert használ; nem az alkalmazás adatbázisát. A Docker Server legyen elérhető, és a `postgres:17.9-bookworm` image legyen helyben (ha hiányzik: `docker pull postgres:17.9-bookworm`). Rootból, aktuális generált/built backenddel:

```bash
npm run db:generate
npm run build --workspace backend
node scripts/verify-processing-schema.mjs --multipart
# WSL-integráció hiányában csak az utolsó parancs alternatívája:
CLOUDVAULT_DOCKER_CLI='/mnt/c/Program Files/Docker/Docker/resources/bin/docker.exe' node scripts/verify-processing-schema.mjs --multipart
```

Upgrade/fresh-schema és SQL/ORM ellenőrzés, nem alkalmazás-e2e, tényleges multipart feltöltés vagy provider closure-proof. A `--multipart` nélküli mód a processing-fixture-t ellenőrzi a legfrissebb sémával; a verifier támogatott legfrissebb migrációja szándékosan explicit.

## Multipart storage adapter (belső port)

A storage adapter öt multipart művelete implementált: indítás, pontos méretű rövid rész-URL, teljes lapozott részlista, create-only véglegesítés és abort. Az új multipart import/transfer HTTP-végpontok a MultipartService-en keresztül hívják ezeket; a böngészős Uppy6-illesztést az alábbi dátumozott szakasz írja le. A [belső szerződés](docs/03_design/api.md#implementált-belső-multipart-storage-port--2026-11-02) és a [hibák](docs/03_design/error_handling.md#multipart-adapter-belső-hibák--implementált-2026-11-02) külön rögzítik a nem-idempotens create-ot és a bizonytalan kimenetelt. Az ETag nem teljesfájl-hash; abort/NoSuchUpload nem kvótafelszabadítás. A `storage:verify` régi single-PUT próbája ezeket még nem fedi; a multipart unitok nem MinIO-integrációs bizonyítékok.


## Multipart backend API (2026-11-02)

A [multipart szerződés](docs/03_design/api.md#multipart-service-végrehajtási-határ--implementált-2026-11-02) import/transfer végpontjai implementáltak, cookie/session és mutációknál Origin ellenőrzéssel. A frontend JSON import/transfer API-t és az Uppy6 compatibility adaptert használja; nincs automatikus multipart-cleanup vagy kvótafelszabadítás. A recovery kérésvezérelt. Beállítások a `.env.example` négy `MULTIPART_*` változójában; minden új import a létrehozáskor rögzített határidővel dolgozik. Az alkalmazás MinIO policyja bucket szintű multipart discoveryt és csak originals prefixre part-list/abort jogot kap; a módosított init alkalmazásához a következő Compose build/start során a minio-initet is újra kell futtatni, volume-törlés nélkül.

Opt-in DB-komponenspróba, már buildelt backenddel és elérhető Docker Serverrel:

```bash
node scripts/verify-processing-schema.mjs --multipart-service
```

Ugyanaz a külön PostgreSQL17.9 konténeres upgrade/fresh/schema ellenőrző, majd valódi service/Prisma/job/accounting próba szintetikus storage-porttal; az alkalmazás DB-jét és bucketjét nem használja. Windows Docker fallbackhez a fent dokumentált `CLOUDVAULT_DOCKER_CLI` használható. Nem valós multipart feltöltés vagy restart-elfogadás.


## Folytatható képköteg a felületen (Uppy6)

A termék feltöltőpanelje Uppy6.3.0-val, a meglévő NestJS service Companion-kompatibilis adapterével dolgozik ([döntés](docs/02_architecture/adr/ADR-018-uppy6-companion-bridge.md)). Azonos frontend originről induló `/api` kérésekhez a Vite proxy a `BACKEND_PUBLIC_URL` felé (alap127.0.0.1:3000), a Compose nginx a belső backend:3000 felé továbbít. Ez szükséges a Companion cookie-authjához; a bináris részek továbbra közvetlen MinIO PUT-ok. A canonical FRONTEND_PUBLIC_URL címen nyisd meg az alkalmazást. A konfigurált eredeti JSON API base érvényben marad.

Kiválasztás → indítás; legfeljebb két kép párhuzamosan. Szüneteltetés megőrzi a kész részeket; folytatás kézi. Újratöltés/login után Importok frissítése → import megnyitása → szükség esetén eredeti fájl kiválasztása → Folytatás/állapotellenőrzés. Méret és teljes tartalomhash alapján ellenőrzi ugyanazt a fájlt. A már kész eredetit/részeket a friss szerverállapot szerint kihagyja; a félbemaradt rész újraküldődik.5MiB alatti kép egyetlen része teljesen újraküldhető. A külön Végleges megszakítás terminális, a foglalás bizonyított takarításig megmaradhat. Nincs automatikus multipart cleanup.

A futó állapot és a helyi File objektum nem böngészőtárolóban él; újranyitáskor helyi újraválasztás szükséges lehet. A galéria kizárólag ACTIVE confirm után frissül. A valós böngészős/proxy/MinIO próbák tényleges állapota a meglévő tesztriportban szerepel; a unitból nem következik runtime elfogadás. A történeti korábbi szakaszok single-PUT-only állapotát ez a dátumozott beillesztés váltja fel.

### Kis képes tus próba Docker Compose-zal

A környezet inicializálása után a helyi próba a külön Compose-fájllal kapcsolható be:

```bash
docker compose -f docker-compose.yaml -f docker-compose.tus-poc.yaml up -d --build --wait
```

Az importban minden 5 MiB-nál kisebb, támogatott JPEG, PNG, WebP és GIF kép saját tus átvitelt kap. A panel egyszerre legfeljebb két fájlt tölt fel. Szüneteltetés és új belépés után nyisd meg ugyanazt az importot, válaszd ki az eredeti fájlokat, majd indítsd a folytatást. A tus szerver fájlonként adja meg az eltárolt bájtok számát. A többi fájl és az alap Compose-konfiguráció az S3 útvonalat használja.

A privát tusd a tartós `tus-staging-data` kötetre ír. A backend csak olvasási hozzáférést kap ehhez a kötethez. A próba 32 staging helyre korlátozott. A MinIO-művelet előtti végleges megszakításkor az alkalmazás megpróbálja letakarítani a staging fájlokat és felszabadítani a foglalást. A függő megszakítási takarítás újrapróbálható az importból. Sikeres véglegesítés után a meglévő worker percenként, legfeljebb négy átvitelen próbálkozik a staging másolat törlésével. Mindkét esetben az ellenőrzött törlés ad vissza egy staging helyet. A próba közben a kötetet tartsd meg. A böngészős mérés és a MinIO/PostgreSQL ellenőrzés a [tesztriportban](docs/04_quality/test_report.md#kis-képes-tus-integráció--2026-11-24) található.

Telített stagingnél a kis kép a **Várakozás szabad feltöltési helyre** állapotba kerül. Az alkalmazás a megnyitott panelen automatikusan próbálkozik újra, miközben más fájlok feltöltése folytatódhat. Újratöltés után a szerverre még fel nem vett várakozó fájlt ismét ki kell választani.
