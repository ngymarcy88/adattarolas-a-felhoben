# Privacy és licensing

**Tervezett állapot – nem implementált funkcionalitás.**

## Jelenlegi állapot

A repository technikai scaffoldot, package manifesteket és verziózott kezdeti sémát tartalmaz. Production adatot és valódi felhasználói médiát nem tartalmaz; az indítási próba szintetikus adatot használ. A root lockfile a dependency-verziók forrása. Az alábbi termék-adatkezelési kapuk továbbra is tervezettek, nem kész adatkezelési tájékoztató.

## Tervezett adatleltár

| Adatkategória | Példa | Cél | Megőrzési irány |
|---|---|---|---|
| Fiókadat | email, displayName, password hash | Auth és tulajdonosi elkülönítés | Fiók-életciklus; végleges törlés külön Later döntés |
| Médiaobjektum | kép vagy rövid videó | Felhasználói storage szolgáltatás | Aktív állapot vagy soft delete után későbbi purge |
| Fájlmetadata | név, MIME, méret, state, időpontok | Lista, validation és lifecycle | FileObject életciklus |
| Kvótametadata | used, reserved, limit | Quota enforcement és dashboard | User rekord életciklus |
| Share metadata | token hash, expiry, resource reference | Időkorlátos publikus hozzáférés | Expiry vagy soft-delete invalidálás; későbbi cleanup policy |
| Audit | actor/resource reference, action, request ID | Security és hibakeresés | Konkrét időtartam implementáció előtt döntendő |
| MI-javaslat | normalizált tags/description, status, provenance | Opcionális human-in-the-loop metadata | MVP+ privacy döntés; raw input/output nem tárolható logban |

## Adatminimalizálás

- Storage key nem kerül publikus API-válaszba.
- Eredeti fájlnév csak display/download célra használható.
- Audit metadata allowlistelt; raw token, URL, content és credential tiltott.
- Share tokenből csak SHA-256 hash tárolható.
- MI-providerhez csak explicit kéréshez szükséges kép és minimális kontextus továbbítható.
- Provider response-ból csak normalizált javaslat, státusz és minimális provenance tárolható.
- Arcfelismerés, biometria és érzékeny profilalkotás tiltott, nem Later roadmap.

## Retention és törlés

- User soft delete után a file 30 napig visszaállítható; ez restore-határ, nem fizikai törlési SLA.
- Soft-deleted file továbbra is kvótát foglal.
- Automatizált retention purge Later scope; bevezetése előtt idempotencia, retry és runbook szükséges.
- Pending upload alapértelmezett teljes lejárata 15 perc; cleanup csak object absence vagy sikeres delete után old reservationt.
- Soft delete az aktuális share-linkeket végleg invalidálja; restore után új link kell.
- User account, audit, expired share és MI-suggestion konkrét retention időtartama nincs elfogadva; production indulás előtt kötelező döntés.

## Opcionális MI-provider go/no-go

Provider kiválasztása előtt dokumentálandó:

- szolgáltató, régió és alfeldolgozók;
- input/output retention és törlési lehetőség;
- felhasználja-e a szolgáltató tréningre az adatot, és kikapcsolható-e;
- adatátviteli és hozzáférési feltételek;
- modell- és API-verzió bizonyíthatósága;
- licenc, felhasználási feltételek és outputjogok;
- költség-, rate-limit- és service availability kockázat;
- arcfelismerés/szenzitív inference technikai és policy tiltása.

E kapu hiányában az MVP+ funkció nem implementálható és valós képet nem szabad külső providerhez küldeni.

## Dependency licensing baseline

A telepített közvetlen npm-függőségek verzióit a root lockfile és a két workspace package manifestje rögzíti. A 2026-10-19-i lockfile-metaadat ellenőrzés közvetlen függőségei az alábbiak; az audit eredménye a [tesztriportban](../04_quality/test_report.md) található; a teljes tranzitív licencek és egy későbbi kiadás feltételeinek review-ja nem zárul le pusztán a scaffold elkészültével.

| Közvetlen npm-csomagcsoport | Licenc a lockfile szerint | Szerep |
|---|---|---|
| NestJS 11.2.7, Config 4.0.4 | MIT | Backend runtime |
| Prisma Client/adapter/CLI 7.10.1 | Apache-2.0 | ORM és adatbázis tooling |
| reflect-metadata 0.2.2, RxJS 7.8.2 | Apache-2.0 | Backend runtime |
| dotenv 17.3.1 | BSD-2-Clause | Lokális konfiguráció |
| jsonwebtoken 9.0.3, @types/jsonwebtoken 9.0.10 | MIT | Helyi HS256 JWT-aláírás/verifikáció; típus dev-only, nincs külső auth-provider vagy adatküldés |
| Vue 3.5.44, Router 4.6.4 | MIT | Frontend runtime |
| Vite 8.3.4, plugin-vue 6.0.10, Tailwind/plugin 4.3.3 | MIT | Frontend build |
| Jest 30.5.2, ts-jest 29.4.6, Vitest 5.0.5 | MIT | Unit tooling |
| Nest CLI 11.0.24, vue-tsc 3.3.13, közvetlen @types csomagok | MIT | Fejlesztői tooling |
| TypeScript 5.9.3 | Apache-2.0 | Fordító |

A pontos csomagneveket, eltérő `@types/node` verziókat és forrás-URL-eket a két manifest és a lockfile tartalmazza. Ez metaadatleltár, nem teljes tranzitív licencaudit.

A MinIO szerver és inicializáló kliens AGPL-3.0 licencű upstream forrásból Dockerben épül; pontos commitjuk az `infra/minio/Dockerfile` fájlban rögzített. Upstream források: [MinIO](https://github.com/minio/minio), [mc](https://github.com/minio/mc). Ezek lokális szolgáltatások, nem böngészőbe csomagolt könyvtárak. Publikálás/terjesztés és cloud üzemeltetés előtt a licencek, forráselérhetőség és karbantartottság külön felülvizsgálandó. A saját repository licence még nincs kijelölve. A scaffold nem küld alkalmazásadatot külső MI-providerhez.

Dependency hozzáadásakor rögzítendő:

- név, pontos verzió és közvetlen/transitív státusz;
- licenc és forrás URL/repository;
- felhasználási szerep;
- ismert security advisory és karbantartottság;
- adatot továbbít-e külső félnek;
- elfogadó review dátuma.

## Dokumentációs és AI-tartalom

- Promptba nem kerülhet valós secret, token, személyes adat vagy privát fájl.
- AI által generált szöveget és kódot emberi review és verifikáció nélkül nem lehet késznek tekinteni.
- Külső forrásból átvett szöveg, diagram vagy kód eredetét és licencét dokumentálni kell.
- A Prompt Log nem helyettesíti a dependency/licenc leltárt.

## Production előtti kötelező döntések

- adatkezelési tájékoztató és jogalap;
- account deletion és export policy;
- audit/share/suggestion retention;
- backup és restore adatkezelése;
- konkrét dependency licencek;
- esetleges MI-provider teljes privacy/licensing go/no-go.

## Storage SDK – 2026-10-23

Az adapter közvetlen dependencyjei `@aws-sdk/client-s3` és `@aws-sdk/s3-request-presigner` 3.1156.0, Apache-2.0 licenccel; a root lockfile rögzíti a feloldást. Az SDK normál helyi használatban kizárólag a konfigurált MinIO-val kommunikál; nem szükséges AWS-fiók. Presigned URL hozzáférési képesség, nem naplózható. A kézi storage-próba kizárólag szintetikus képet és véletlen UUID-kat használ. A telepítés npm auditja 0 ismert sérülékenységet jelzett; ez nem teljes tranzitív licenc- vagy image-audit.

## Thumbnail és Sharp – tervezett, 2026-10-29

A [választott ADR-016](../02_architecture/adr/ADR-016-thumbnail-processing.md) helyi Sharp/libvips feldolgozást ír elő, nincs médiaátadás külső providernek. A thumbnail user-owned derived tartalom, ugyanazon privát bucket/owner/lifecycle és used/reserved kvóta alatt. EXIF/GPS/XMP/IPTC és eredeti ICC nem másolható a kimenetbe/logba; orientáció a pixelekre kerül. A thumbnailhez szükséges width/height/hash műszaki adat, nem az első metadata-extraction termékfunkciója. Fájlnevet/útvonalat/raw decoderhibát nem adunk a childnak vagy a publikus statusnak. Public read capability rövid életű, kizárólag memóriában kezelendő.

[Sharp licence](https://github.com/lovell/sharp/blob/main/LICENSE) Apache-2.0; a [libvips upstream](https://www.libvips.org/) LGPL-2.1-or-later. Ez nem a teljes natív codec-csomag licencleltára: konkrét telepítési PR-ben verziók, tranzitív/bundled licencek, notice-ok és terjesztett image tartalma ellenőrizendő. A [Sharp installation](https://sharp.pixelplumbing.com/install/) platformfüggő binárisokat és megosztott npm-lockfile kockázatot dokumentál; Linux/WSL npm és a container build ellenőrzése külön kapu. Az eredeti tervezési körben nem volt dependency; az explicit implementációs kör telepített leltára alább szerepel; a natív kód/resource limit és codec-frissítés ellenőrzése még nyitott.


### Telepített thumbnail dependency leltár – 2026-10-29

A root lockfile pontosan `sharp@0.35.5`-öt rögzít (Apache-2.0), a vizsgált WSL Linux x64 build libvips8.18.7/libwebp1.6.0; a `@img/sharp-linux-x64@0.35.5` Apache-2.0, `@img/colour@1.1.0` MIT. A `@img/sharp-libvips-linux-x64@1.3.4` csomag licence **LGPL-3.0-or-later**; upstream libvips LGPL-2.1-or-later, a bundle a later-version klauzulával LGPLv3-at használ. Nem kizárólag Apache-licencű függőségi lánc.

A telepített native csomag README-jének bundled licencei: fribidi/glib/libexif/libheif/librsvg/libvips/pango/proxy-libintl LGPLv3; cairo MPL1.1; aom BSD2+AOM Patent License1.0; highway BSD3, libarchive/libimagequant BSD2; libwebp New BSD; mozjpeg zlib/IJG/BSD3; fontconfig/freetype/libtiff saját BSD-like, libpng saját libpng licence; cgif/expat/harfbuzz/lcms/libffi/libnsgif/libultrahdr/libxml2/pixman MIT; zlib-ng zlib. Pontos notice-ok a telepített csomag README/LICENSE és a [sharp-libvips buildforrás](https://github.com/lovell/sharp-libvips) szerint őrzendők; terjesztett image/natív binary notice-, forrás- és újralinkelési kötelezettségét kiadás előtt ellenőrizni kell. Debian-image runtime és végső terjesztési licenccsomag még nyitott.

A feldolgozás helyi workerben történik. A kisképből a bemeneti metaadatok kimaradnak. A külön képadat-feladat a pixelméret mellett csak az EXIF DateTimeOriginal időpontot tartja meg, időzóna nélkül. A képadatok a saját aktív fájl tulajdonosának jelennek meg. A nyers EXIF, GPS és egyéb tagek nem kerülnek a képadat-eredménybe, az auditba vagy a logba. A letöltött eredeti fájl a saját beágyazott metaadatait is tartalmazza.


## Függőségi audit a CI-ban

A [Dependency security workflow](../../.github/workflows/dependency-audit.yml) a main ágra nyitott PR-okon, a main pushainál és kézzel indítva fut. Az npm a gyökérbeli lockfile alapján készíti a két jelentést. Az eredmény és a csomagláncok a GitHub Actions naplójában láthatók.

- Az `npm run audit:production` megmutatja a produkciós függőségek jelentését. A találatok súlyossága ebben a lépésben tájékoztató jellegű.
- Az `npm run audit:dependencies` a teljes függőségi fát vizsgálja. Bármely magas vagy kritikus találat hibás státuszt ad, a mérsékelt és alacsony találatok megjelennek a jelentésben. A backend Docker image jelenleg a teljes függőségi telepítésből készül, így a fejlesztői függőségek is számítanak.

Az auditálás sikertelensége, például a registry hibája, hibás CI-státuszt ad. A vizsgálat npm-csomagokra terjed ki. A konténer alapimage, az operációs rendszer csomagjai és a MinIO külön vizsgálat tárgyai. [Az npm audit működése](https://docs.npmjs.com/cli/v10/commands/npm-audit/)

### Első vizsgálat – 2026-12-08

Az `ac59f94` lockfile-ja alapján a produkciós jelentés 8 érintett csomagot mutatott (1 mérsékelt, 6 magas, 1 kritikus). A teljes jelentésben 28 érintett csomag volt (21 mérsékelt, 6 magas, 1 kritikus). Egy számolt csomag több advisoryt kaphat, és a közvetítő csomagok is megjelenhetnek.

| Jelzés | Érintettség és javítási út |
|---|---|
| `cross-spawn@7.0.6` | A Prisma eszközláncában a `foreground-child` húzza be. A kritikus advisory Windows-folyamatindításhoz kötődik. A projekt dokumentált környezete Linux/WSL. A többi cross-spawn jelzést is figyelembe véve a `7.1.1` fér bele a szülő által megadott tartományba. [Kritikus advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) · [A 7.1.1-es javítás](https://github.com/advisories/GHSA-w3gc-668g-rf8f) |
| `@nestjs/platform-express@11.2.7` és `multer@2.4.0` | A platformadapter közvetlen függőség, a multer az adapter csomagjában van jelen. Az aktuális feltöltési út az objektumtárolót és a tus szolgáltatást használja. Az npm a platformadapter `11.2.12`-es verzióját ajánlja, amely `multer@2.5.0`-t hoz. Az adapter frissítését a NestJS-csomagokkal együtt kell ellenőrizni. [Multer advisory](https://github.com/advisories/GHSA-q7qp-rjg7-q26m) |
| `body-parser@2.3.0` | Az Express függősége, a backend HTTP bemenetfeldolgozásához kapcsolódik. A javított `2.4.0` belefér az Express által megadott tartományba. [Body-parser advisory](https://github.com/advisories/GHSA-27r3-jxmh-p828) |
| `effect@3.20.0`, `@prisma/config` és `prisma` | A Prisma konfigurációs csomagja pontos verzióra rögzíti az Effectet. Az Effect javított verziója `3.22.1`. A vizsgálatkor a legfrissebb Prisma config még `3.20.0`-t rögzített, az npm kényszerített javítása Prisma 6-ra váltást ajánlott. A javítás a Prisma verziókorlátjának feloldását vagy külön tesztelt felülbírálást igényel. [Effect advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw) |
| `fast-uri@3.1.8` | A Prisma eszközláncában az Ajv húzza be. A javított `3.1.9` belefér az Ajv megadott tartományába. [Fast-uri advisory](https://github.com/advisories/GHSA-w74x-v6f9-j3xg) |

Az npm jelentése a függőségi érintettséget igazolja. A konkrét sérülékeny működés elérhetőségét az alkalmazásban külön kell ellenőrizni. Ezzel a lockfile-lal a teljes audit helyben 1-es kóddal tért vissza, a produkciós jelentés 0-val.

### A blokkoló találatok javítása – 2026-12-08

A NestJS Express adapter `11.2.12`-re frissült, így a Multer `2.5.0`-ra váltott. A szülőcsomagok meglévő verziótartományán belül a lockfile a `body-parser@2.4.0`, `cross-spawn@7.1.2`, `fast-uri@3.1.9` és `terser@5.51.4` verziókra frissült. Az `effect@3.22.1` felülbírálása csak az `@prisma/config@7.10.1` függőségére vonatkozik. A Prisma főverziója és az adatbázisséma változatlan. A felülbírálás eltávolítható, ha a Prisma kiadása már javított Effect-verziót használ. [Prisma upstream követés](https://github.com/prisma/orm/issues/31125)

A frissített lockfile helyi auditja a produkciós függőségeknél **0 találatot** adott. A teljes vizsgálat **19 mérsékelt, 0 magas és 0 kritikus** besorolást adott, így a magas küszöb 0 kilépési kóddal teljesült. A fennmaradó jelzések a Jest és a Nest CLI eszközláncában lévő `glob` és `minimatch` csomagokra vezethetők vissza. Ezek javítása külön eszközlánc-frissítést és kompatibilitási ellenőrzést igényel. A küszöb a teljes lockfile-on változatlanul érvényes.

### Függőségi javítás – 2026-12-16

A [#85 első auditja](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/runs/49917160509) 20 mérsékelt és 1 kritikus találatot jelzett. A frontend a [Vite fejlesztői szerverét érintő jelzés](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) miatt 8.3.4-ről 8.3.8-ra frissült. A lockfile a semver érintett példányait 6.3.2-re és 7.8.6-ra emeli.

A Nest CLI 11.0.24 pontosan a glob 13.0.6-ot kéri, és a Jest eszközláncában is régebbi verziók szerepelnek. A gyökérben a glob feloldását 14.0.9-re, a test-exclude 7.0.2 közvetlen minimatch függőségét 11.0.13-ra rögzítettük. Mindkét felülbírálás átlépi a szülő által kért főverziót. A CLI, Jest vagy test-exclude frissítésekor vizsgáld meg, hogy a két szabály elhagyható-e. Ellenőrizd a tiszta telepítést, a függőségi fát, a fájlkiválasztást, a teszteket, a buildet és mindkét auditot.

WSL alatt Node 22.23.2 és npm 10.9.8 mellett mindkét audit 0 találatot jelzett. A küszöb változatlan. A test-exclude szinkron és aszinkron fájlkiválasztása ugyanazt a 26 TypeScript-fájlt adta a frontend forráskönyvtárából.
