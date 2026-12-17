# API-szerződés

### Képadatok

`GET /files/:fileId/processing/image-metadata` az aktív kép tulajdonosának adja vissza a `fileId`, `processorKey`, `processorVersion`, `state`, `retryable`, `retryRevision` és `result` mezőket. Siker esetén az eredmény `{width,height,capturedAt}`, más állapotban `null`. A `capturedAt` hiányában `null`, különben az EXIF szerinti helyi idő ISO formában, időzónajelölés nélkül. Korábbi kép job nélkül `NOT_SCHEDULED`, másik fiók vagy törölt kép 404, általános fájl 415.

`POST /files/:fileId/processing/image-metadata/retry` a kiskép retry `expectedRetryRevision` szabályát követi, és a képadat-feladatot érinti. Mindkét végpont `no-store`, meglévő auth- és terhelésvédelemmel. A megosztási adatút nem szolgálja ki ezt az eredményt.

**Részben implementált szerződés: health, register/login/logout/me, upload-init/confirm, GET /files és preview-url létezik; a többi végpont tervezett.**

A scaffold `GET /api/v1/health` végpontja, CORS-konfigurációja, request ID-ja és generikus hibakerete implementált. A regisztráció, login/logout/me is implementált; a `POST /api/v1/files/uploads/init` is implementált; a confirm, a GET /files lista és a preview-url is implementált; a további file-, share- és MI-endpoint terv; import-/processing-kiegészítésük későbbi szerződésfeladat. Futási ellenőrzés: [tesztriport](../04_quality/test_report.md).

A belső MinIO/S3 adapter már implementált; ez nem publikus endpoint. Az init authorizationja, kvótafoglalása és tartós replay-je implementált; a confirm is implementált; a cleanup csak igazolt íráslezárás mellett törölhet és oldhat fel foglalást; az in-flight íráslezárás bizonyítása nyitott.

## Hatókör és alapelvek

- Implementált API prefix: `/api/v1`; helyi alapcím: `http://127.0.0.1:3000/api/v1`.
- A kliens és az API JSON-t használ, kivéve a böngésző és az object storage közötti presigned bináris adatforgalmat.
- Minden időpont UTC ISO 8601 formátumú, minden azonosító átlátszatlan UUID.
- A bájtértékek nem negatív egész számok.
- A frontend `credentials: include` módban hívja a cookie-auth endpointokat.
- Az alábbi táblában a health, a négy auth sor, az upload-init/confirm, GET /files és preview-url implementált; a többi endpoint tervezett. Megvalósításkor a controller- és DTO-szerződést e dokumentummal együtt kell frissíteni. OpenAPI-generálás még nincs.

## Hitelesítés, Origin és CORS

A `Core MVP` alapértelmezetten egyórás JWT access tokent használ `HttpOnly`, `SameSite=Lax` cookie-ban. Productionben a cookie `Secure`; a JWT nem kerül response bodyba vagy `localStorage`-ba. Refresh-token flow nincs.

A register/login/logout végpontokon a backend ellenőrzi az `Origin` headert az explicit frontend-origin allowlisthez. Hiányzó vagy nem engedélyezett Origin elutasítandó. A CORS-konfiguráció:

- csak explicit frontend origint enged;
- engedélyezi a credential küldést;
- nem használ wildcard origint credentiallel;
- csak a szükséges metódusokat és headereket engedi.

Az ADR-010 szerinti `SameSite=Lax` és a szigorú Origin-ellenőrzés együtt adja a Core MVP CSRF-védelmét; külön CSRF-token nincs. Ha későbbi deployment topológia további CSRF-token mechanizmust vagy eltérő cookie-policyt igényel, azt implementáció előtt ADR-módosítással kell jóváhagyni.

A jelenlegi scaffold a konfigurált `FRONTEND_PUBLIC_URL` origint credentiallel engedi, az eltérő Origint `403 ORIGIN_NOT_ALLOWED` hibával utasítja el. Origin nélküli kérést a publikus health eléréséhez enged. A register/login/logout külön Origin-guardja a hiányzó Origint is tiltja; az upload-init már ugyanilyen Origin-védelmet és SessionGuardot használ. A válaszok `X-Request-Id` és `Retry-After` headere CORS-on keresztül is olvasható. Register és login közös peer-guardot és külön explicit DTO-pipe-ot használ; logout Origin-guardot, `/me` JWT+DB-user guardot kapott. Az upload-init őrei sorrendben Origin → aktuális session/user → fejlécek/rate limit; utána a DTO következik. A GET /files SessionGuard → FileListGuard (60/perc/user) sorrendet és FileListQueryPipe-ot használ; nem követel Origint, a globális CORS változatlanul szűr. A preview-url SessionGuard → FilePreviewGuard (120/perc/user) és FileIdPipe védelmet használ. A további termékvégpontok még nincsenek.

## Endpoint-összefoglaló

| Metódus és útvonal | Fázis | Auth | Cél |
|---|---|---|---|
| `POST /auth/register` | **Implementált Core-szelet** | publikus + Origin | Fiók létrehozása |
| `POST /auth/login` | **Implementált Core-szelet** | publikus + Origin | JWT-cookie kiadása |
| `POST /auth/logout` | **Implementált Core-szelet** | Origin; cookie törölhető hiányzó/lejárt állapotban is | Auth-cookie törlése |
| `GET /auth/me` | **Implementált Core-szelet** | cookie | Aktuális felhasználó |
| `POST /files/uploads/init` | **Implementált init-szelet** | owner cookie + Origin + Idempotency-Key | Egyszeri pending/foglalás és rövid presigned PUT |
| `POST /files/{fileId}/confirm` | **Implementált confirm-szelet** | owner cookie + Origin | Idempotens storage-validáció és aktiválás |
| `GET /files` | **Implementált képlista-szelet** | owner cookie | Saját ACTIVE képek cursor-lapozott metaadatlistája |
| `GET /files/trash` | Core MVP | owner cookie | Visszaállítható saját fájlok cursor-lapozott listája |
| `GET /files/{fileId}` | Core MVP | owner cookie | Saját fájl biztonságos metaadata |
| `GET /files/{fileId}/preview-url` | **Implementált előnézet** | owner cookie | Jogosított eredeti kép vagy videó rövid életű inline URL-je |
| `GET /files/{fileId}/download-url` | Core MVP | owner cookie | Rövid életű attachment download URL |
| `DELETE /files/{fileId}` | Core MVP | owner cookie + Origin | Soft delete |
| `POST /files/{fileId}/restore` | Core MVP | owner cookie + Origin | Restore a 30 napos retention alatt |
| `GET /storage/usage` | Core MVP | cookie | Used, reserved, limit és elérhető kvóta |
| `POST /files/{fileId}/share-links` | Core MVP | owner cookie + Origin | Lejáró publikus share token létrehozása |
| `GET /shares/{token}/details` | Core MVP | publikus | Megosztott eredeti neve, mérete és a megosztás lejárata |
| `GET /shares/{token}` | Core MVP | publikus | Share token validálása és rövid read URL |
| `GET /health` | **Implementált scaffold** | publikus | Minimális API-liveness válasz |
| `POST /files/{fileId}/ai-metadata-suggestions` | MVP+ | owner cookie + Origin | Explicit kép-javaslat indítása |
| `GET /ai-metadata-suggestions/{suggestionId}` | MVP+ | owner cookie | Saját javaslat állapotának lekérése |
| `POST /ai-metadata-suggestions/{suggestionId}/accept` | MVP+ | owner cookie + Origin | Javaslat elfogadása vagy szerkesztett elfogadása |
| `POST /ai-metadata-suggestions/{suggestionId}/reject` | MVP+ | owner cookie + Origin | Javaslat elutasítása |

Nincs tervezett publikus audit endpoint vagy audit UI. Share-link revoke, access limit és analitika `Later`.

## Közös reprezentációk

### User

```json
{
  "id": "018f4f35-20de-7a9c-a05a-6c5c9d4f1c31",
  "email": "user@example.test",
  "displayName": "Teszt Felhasználó",
  "createdAt": "2026-07-12T10:00:00.000Z"
}
```

### FileObject

A response soha nem tartalmaz `storageKey` értéket.

```json
{
  "id": "018f4f35-20de-7a9c-a05a-6c5c9d4f1c32",
  "originalName": "nyaralas.jpg",
  "mimeType": "image/jpeg",
  "detectedMimeType": "image/jpeg",
  "sizeBytes": 2457600,
  "status": "ACTIVE",
  "createdAt": "2026-07-12T10:05:00.000Z",
  "deletedAt": null,
  "purgeAfter": null
}
```

### Cursor oldal

```json
{
  "items": [],
  "nextCursor": null,
  "hasNextPage": false
}
```

A cursor átlátszatlan a kliens számára, a `createdAt + id` rendezési kulcsot kódolja, és nem tartalmazhat profilt, credentialt vagy storage-adatot; a rendezési fájlazonosító és időpont a publikus metaadatlista mezői. A rendezés `createdAt DESC, id DESC`. A `limit` defaultja 20, maximuma 100; a tartományon kívüli érték validációs hiba.

## Auth

### `POST /auth/register`

Request:

```json
{
  "email": "user@example.test",
  "displayName": "Teszt Felhasználó",
  "password": "Example-only-test-password1!"
}
```

**Implementált:** `201 Created`, `Cache-Control: no-store`, bodyban kizárólag `user: { id, email, displayName, createdAt }`. A jelszó/hash, quota BigInt, token vagy cookie nem kerül a válaszba. Nem jelentkeztet be automatikusan. A frontend `/register` ezt a végpontot hívja: a jelszómegerősítés helyben ellenőrzött és nem API-mező. Sikeres 201 után visszajelzést/login linket mutat, 409 esetén biztonságosan jelzi a foglalt e-mailt; loading és inputhibák frontend unit/template teszteltek.

- Kötelező pontosan három string mező: `email`, `displayName`, `password`; extra mező (például kvóta vagy hash), array/null és hibás típus elutasított. Saját Nest DTO-pipe van; class-validator nincs a meglévő függőségek között, új függőség nem került be.
- Email: trim + lowercase az egész címre; legfeljebb 254 karakter, ASCII dot-atom local part (legfeljebb 64), ponttal tagolt domain, legfeljebb 63 karakteres címkék. Quoted local part, SMTPUTF8, egycímkés domain nem támogatott. A case-insensitive alkalmazásazonosító tudatos szabály; plus-tag/dot összevonás nincs. A login ugyanezt a közös normalizálást használja. Email-tulajdonlás ellenőrzése nincs.
- Display name: trim, 1–100 Unicode-kódpont; vezérlőkarakter és nem párosított surrogate elutasított. Nem HTML; megjelenítéskor a frontendnek szövegként kell kezelnie.
- Jelszó: legalább 15 Unicode-kódpont, legfeljebb 1024 UTF-8 bájt; a 15 karakteres minimum MFA nélküli alkalmazáshoz az [OWASP útmutatóra](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) támaszkodik. A 2026-10-20-i explicit szerzői kérés szerint új regisztrációnál kötelező legalább egy Unicode nagybetű (`Lu`), decimális számjegy (`Nd`) és írásjel vagy szimbólum (`P`/`S`). Például `!`, `@`, `#`; a szóköz és a láthatatlan elválasztó önmagában nem speciális karakter, emoji szimbólumként elfogadott. Whitespace/Unicode továbbra is engedélyezett, nincs trim, normalizálás vagy csonkolás. A frontend mező alatti lista élőben jelzi mind a négy feltételt. A [jelenlegi NIST-ajánlás](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/) alátámasztja a 15-ös minimumot egyfaktoros jelszónál, de nem ír elő karakterkeverést: az összetétel itt felhasználó által kért projektszabály, nem NIST-megfelelőség. Kompromittáltjelszó-blokklista még nincs; ez nem teljes jelszóbiztonsági megfelelőségi állítás.
- Hash: ADR-014 scrypt. A Prisma egyetlen `user.create` művelete, a unique email index és a DB defaultok adják a létrehozás atomikusságát. Nincs read-then-write duplikációellenőrzés. A Prisma 7 pg adapter strukturált constraint hibája és a korábbi `meta.target` alak is kezelt. Ugyanaz a normalizált email nem írható be kétszer.
- Kezdőkvóta: `DEFAULT_USER_STORAGE_LIMIT_BYTES`, default 1073741824 (1 GiB), pozitív JS safe integer; a szerver BigIntté alakítja. Meglévő `.env` mellett is működik a default; nincs credentialcsere vagy sémamódosítás. A kliens nem választhat kvótát; used/reserved a DB defaultja szerint nulla.
- Kötelező `Origin`: pontosan a konfigurált `FRONTEND_PUBLIC_URL`; hiányzó, `null`, eltérő host/séma/port `403 ORIGIN_NOT_ALLOWED`. Health továbbra is publikus Origin nélkül. Ez böngészős forrásvédelem, nem klienshitelesítés.
- Kezdeti lokális abuse-védelem: közvetlen socket-peer szerint 5 próbálkozás/60 másodperces ablak (a validációs és sikertelen kérések is számítanak), legfeljebb 1024 peerrekord; telített táblán új peer `429`, lejárt állapot újrahasznosítható. `X-Forwarded-For` nem megbízható, proxytrust nincs. Register és login közös ötpróbás peer-ablakot használ. Egyszerre egy regisztrációs vagy login hash/DB-művelet futhat folyamatonként, várósor nincs; foglaltság `503 SERVICE_UNAVAILABLE`. Minden kimeneti ág felszabadítja a kapacitást.

Hibák a közös wrapperben, `details: {}`: `400 VALIDATION_ERROR`, `403 ORIGIN_NOT_ALLOWED`, `409 EMAIL_ALREADY_EXISTS`, `429 RATE_LIMITED`, `503 SERVICE_UNAVAILABLE` (foglalt hash-kapacitás, hash- vagy DB-hiba); a parser hibái külön 400/413/415. A 409 létező fiókot jelezhet: ez a meglévő regisztrációs szerződés vállalt tradeoffja; a login egységes hibát ad. Nincs nyers input/query/stack/logolt jelszó. Auditírás, UI és valós DB-/browser-elfogadás még nincs.

Szintetikus request a Quickstart után (a példa body nem valódi credential):

```bash
curl -i http://127.0.0.1:3000/api/v1/auth/register \
  -H 'Origin: http://127.0.0.1:5173' \
  -H 'Content-Type: application/json' \
  --data '{"email":"user@example.test","displayName":"Teszt User","password":"Example-only-test-password1!"}'
```

Elvárt: 201 és a fenti publikus user, ismétléskor 409; Origin nélkül 403; rövid jelszóval 400. A unit eredmények és a még hiányzó valós PostgreSQL-próba a [tesztriportban](../04_quality/test_report.md) vannak.

### `POST /auth/login`

Request:

```json
{
  "email": "user@example.test",
  "password": "Example-only-test-password1!"
}
```

**Implementált siker:** `200 OK`, `Cache-Control: no-store`, bodyban kizárólag `user: { id, email, displayName, createdAt }`. A `cloudvault_access` JWT csak `Set-Cookie`-ban kerül ki: HttpOnly, SameSite=Lax, Path=/api/v1, Domain nélkül; productionben Secure, maxAge a TTL-lel egyezik. `JWT_EXPIRES_IN` 1s–24h, default 1h; a konfiguráció egész s/m/h/d jelölést fogad el, a könyvtár numerikus másodpercet kap.

Pontosan két string mező kötelező, extra mező elutasított. Email a regisztrációval azonos shared trim+lowercase/ASCII szabály. Jelszó 1–1024 UTF-8 bájt, jól formált Unicode; nincs trim/normalizálás/csonkolás, és login nem alkalmazza az új regisztráció minimumhossz- és karakterösszetételi szabályait. Rossz input `400 VALIDATION_ERROR`; helyes alakú ismeretlen email és hibás jelszó ugyanaz a `401 INVALID_CREDENTIALS`, üres details-szel. Ismeretlen usernél is valódi scrypt verify fut dummy rekorddal; teljes requestidő-azonosság nincs állítva. Siker előtt nincs Set-Cookie. Origin kötelező, hiánya/eltérése 403; közös register/login peer-korlát 429, foglaltság vagy DB/KDF/sign hiba 503, belső részletek nélkül.

A frontend `/login` űrlapja ezt a végpontot hívja; siker után `/app`-ra navigál és új `/me` ellenőrzést kér. Frontend/backend same-site topológiát igényel; productionben HTTPS szükséges. Cookie-s kérésnél `credentials: include`. Token nem kerül JSON-ba vagy localStorage-ba. Nincs refresh, automatikus hosszabbítás vagy minden eszközről kijelentkeztetés.

### `POST /auth/logout`

**Implementált siker:** `204 No Content`, üres body, `Cache-Control: no-store`. Cookie törlése ugyanazzal a Path/host-only/HttpOnly/SameSite/Secure opcióval, lejárati törlő headerrel. Origin kötelező, hiányzó/tiltott Origin 403; hiányzó, lejárt vagy hibás cookie mellett is 204, így a kliens el tudja takarítani. Nincs DB-hívás vagy drága KDF. Ez pontosítja a korábbi cookie+Origin tervet: a törléshez nem kell érvényes token.

Stateless korlát: a korábban másolt JWT a saját lejáratáig továbbra is érvényes; a logout a böngésző cookie-ját törli, nem ad szerveroldali revokációt (ADR-010).

### `GET /auth/me`

**Implementált siker:** `200 OK`, `Cache-Control: no-store`, bodyban a közös publikus `user`. Nem újítja meg a tokent. A SessionGuard csak az egyértelmű `cloudvault_access` cookie-t olvassa; Authorization bearer nem támogatott. JWT: kizárólag HS256 + helyes aláírás, fix `iss=cloudvault`, `aud=cloudvault-api`, UUID `sub`, kötelező egész `iat`/`exp`, nem jövőbeli iat, még élő exp és legfeljebb konfigurált élettartam. Üres/dupla/hibás/túl hosszú auth-cookie, érvénytelen aláírás/algoritmus/claim és lejárat `401 AUTH_REQUIRED`.

Ez a frontend `/app` útvonalának védett backend végpontja; külön példavégpont nem szükséges. A frontend guard közvetlen megnyitáskor és minden új védett navigáción lekéri; 401 loginra, átmeneti hiba külön retry oldalra vezet, adatmegjelenítés előtt. A guard ezután DB-ből public selecttel újra lekéri a usert: megszűnt user 401, DB-hiba 503. Így a JWT nem egy elavult profil-cache; hash, kvóta és más belső adat nem kerül válaszba. GET-ként nem követel Origint; a globális CORS az explicit eltérő Origint továbbra is tiltja, same-site cookie és DB/token-ellenőrzés kötelező.

Kézi auth-próba a regisztráció után (szintetikus adatokkal, a cookie-jar hozzáférést adó token, ne commitold/ne publikáld):

```bash
curl -i -c /tmp/cloudvault-auth.cookies http://127.0.0.1:3000/api/v1/auth/login \
  -H 'Origin: http://127.0.0.1:5173' -H 'Content-Type: application/json' \
  --data '{"email":"user@example.test","password":"Example-only-test-password1!"}'
curl -i -b /tmp/cloudvault-auth.cookies http://127.0.0.1:3000/api/v1/auth/me
curl -i -b /tmp/cloudvault-auth.cookies -c /tmp/cloudvault-auth.cookies \
  -H 'Origin: http://127.0.0.1:5173' -X POST http://127.0.0.1:3000/api/v1/auth/logout
curl -i -b /tmp/cloudvault-auth.cookies http://127.0.0.1:3000/api/v1/auth/me
rm -f /tmp/cloudvault-auth.cookies
```

Elvárt sorrend: 200 + cookie, 200 + user, 204 + törlés, 401. A terminál kimenete Set-Cookie-t tartalmazhat, ezért ne másold screenshotba/logba. A futtatási bizonyíték és korlátok a tesztriportban.

<a id="upload--első-képfeltöltési-szelet-tervezett"></a>

## Upload – első képfeltöltési szelet

**2026-10-24: az init és confirm implementált; a cleanup őrzött és retry-képes, de a jelenlegi adapter íráslezárási bizonyítéka hiányzik, ezért fizikai felszabadításra még nem képes. A frontend tervezett.** Ez az SZD2-2 előkészítése: egy init egy képet foglal, egy egyszeri presigned PUT után confirm következik. A teljes Core MVP videótámogatása és a kötelező SZD2 folytatható kötegimport ennél tágabb cél; az első szelet nem helyettesíti őket. Processor, thumbnail, import/session adatmodell és migráció külön feladat.

### Közös jogosultság és reprezentáció

- Teljes útvonalak: `POST /api/v1/files/uploads/init`, `POST /api/v1/files/{fileId}/confirm`.
- Mindkettő meglévő HttpOnly JWT-cookie-t, aktuális DB-felhasználót és a konfigurált frontenddel pontosan egyező `Origin` headert igényel. Előbb Origin-/auth-ellenőrzés, utána input és owner/state vizsgálat. Tiltott/hiányzó Origin `403 ORIGIN_NOT_ALLOWED`; elfogadott Origin mellett hiányzó/lejárt/invalid session `401 AUTH_REQUIRED`.
- `ownerId`, storage key, bucket, státusz, kvóta, detektált MIME és határidő mindig szerveroldali adat. A kliens ezeket nem választhatja meg. Confirmnál idegen és hiányzó file egységes `404 FILE_NOT_FOUND`; hibás UUID-alak `400 VALIDATION_ERROR`, létezésvizsgálat nélkül.
- Backend-válasz `Cache-Control: no-store`, valamint `X-Request-Id`; hibánál a közös nested wrapper és ebben a szeletben `details: {}`. Storage credential, nyers providerhiba és külön `storageKey` mező nincs az API-válaszban. A presigned URL természeténél fogva tartalmazhat object pathot, ezért maga is hozzáférést adó titok, nem naplózható metaadat.
- A `FileObject` reprezentáció mérete ennél a fájlméretkorlátnál biztonságos JSON egész szám; pending `detectedMimeType: null`. A pending fájl nem látszik aktív galériában, nem preview-zható, nem tölthető le és nem osztható meg.

### `POST /files/uploads/init`

Headerek: `Content-Type: application/json`, `Origin`, cookie és kötelező `Idempotency-Key`. Utóbbi a kliens által egyszer generált UUIDv4; nem auth-token. A kliens ugyanazon fájlkísérlet hálózati retry-jánál ugyanazt küldi, szándékos új feltöltéshez új kulcsot generál.

Request, pontosan három mezővel:

```json
{
  "originalName": "nyaralas.jpg",
  "mimeType": "image/jpeg",
  "sizeBytes": 2457600
}
```

| Mező | Első szelet validációja |
|---|---|
| `originalName` | Jól formált Unicode string; külső whitespace trim és NFC-normalizálás után 1–255 kódpont. Üres, `.`/`..`, útvonal-elválasztó (`/`, `\`), C0/C1 vezérlőkarakter és bidi-vezérlő U+202A–U+202E/U+2066–U+2069 elutasított. Nem basename-kivágással javítjuk a beküldött útvonalat. Csak megjelenítési/letöltési név, storage key nem ebből készül. |
| `mimeType` | Pontosan `image/jpeg`, `image/png`, `image/webp` vagy `image/gif`, kisbetűsen, paraméter nélkül; a szerver konfigurációja ezt tovább szűkítheti. Video, HTML, SVG, JavaScript, XML és ismeretlen típus nem része ennek a képszeletnek. |
| `sizeBytes` | Pozitív, biztonságos JSON egész szám, numerikus string nélkül; legfeljebb a konfigurált `MAX_UPLOAD_BYTES`, abszolút plafon **104857600 bájt = 100 MiB** (régebbi dokumentumokban „100 MB”). Nulla/tört/negatív/rossz típus `400`; plafon feletti méret `413`. |

Extra mező, hibás típus vagy hiányzó/hibás idempotenciakulcs `400 VALIDATION_ERROR`; névhiba `400 INVALID_FILE_NAME`; nem engedett deklarált MIME `415 UNSUPPORTED_MEDIA_TYPE`. A kiterjesztés nem igazolja a tartalmat. Init még nem olvassa a fájlt, ezért nem állíthatja, hogy ténylegesen kép vagy dekódolható.

**Új művelet feldolgozása:** a backend előkészíti a még ki nem adott presigned műveletet, majd egy DB-tranzakcióban atomikusan foglalja a `(owner, init-művelet, Idempotency-Key)` azonosságot, ellenőrzi a kvótát, létrehozza a pending rekordot és növeli a reservationt. A kvótafeltétel `used + reserved + size <= limit`; az egyenlőség megengedett. Párhuzamos kéréseknél user-szintű szerializálás vagy feltételes atomikus update szükséges; külön SELECT és későbbi UPDATE nem elegendő. A válaszban PUT-jog csak sikeres commit után adható ki.

Rollbacknél sem új fájl, sem foglalás, sem sikeres műveletazonosság nem marad. A validáció/kvóta miatt elutasított, nem commitolt kérés kulcsa nem foglalt; a payload-konfliktus szabálya csak megőrzött sikeres műveletre érvényes. Előzetes presign-hibánál nincs kiadott URL és új foglalás. Ismeretlen kimenetelű commit/HTTP-timeout esetén a kliens **azonos kulccsal** kérdez újra; nem feltételezheti, hogy az init biztosan meghiúsult.

**Első siker: `201 Created`.** Az alábbi t0=10:00 példában az URL öt percig, a confirm tizenöt percig él:

```json
{
  "file": {
    "id": "018f4f35-20de-7a9c-a05a-6c5c9d4f1c32",
    "status": "PENDING_UPLOAD",
    "originalName": "nyaralas.jpg",
    "mimeType": "image/jpeg",
    "detectedMimeType": null,
    "sizeBytes": 2457600,
    "confirmBy": "2026-10-20T10:15:00.000Z"
  },
  "upload": {
    "method": "PUT",
    "url": "https://object-storage.example.test/synthetic-presigned-value",
    "expiresAt": "2026-10-20T10:05:00.000Z",
    "headers": {
      "Content-Type": "image/jpeg",
      "If-None-Match": "*"
    }
  }
}
```

Az URL szintetikus példa. A `headers` a ténylegesen alkalmazandó storage-headerek explicit listája. A `Content-Type` és `If-None-Match` értékei az aláíráshoz/feltételhez kötöttek: kihagyásuk vagy módosításuk storage-oldali elutasítást kell okozzon, különben az adatút nem felel meg a szerződésnek. Az `If-None-Match: *` aláírt, create-only PUT-védelem a jelenlegi adapter implementált védelme, amelyet a helyi HTTP/MinIO-próba igazolt (tesztriport). Valódi browser-ellenőrzés és a késői in-flight írások lezárása még nyitott kapu: az init nem old fel foglalást, a teljes upload-életciklus nincs kész.

### Init idempotencia és hálózati retry

| Eset | Válasz és hatás |
|---|---|
| Azonos owner + kulcs + normalizált név/MIME/méret, pending, URL még él | `200 OK`, ugyanaz a `file.id`, foglalás és eredeti két határidő. A PUT URL újra aláírható ugyanarra a célra, **legfeljebb az eredeti abszolút lejáratig**; nincs új fájl vagy új foglalás. |
| Megőrzött sikeres kulcs, eltérő normalizált payload | `409 IDEMPOTENCY_CONFLICT`, nincs változás. A kulcs nem fájltartalom-hash és nem duplikáltképfelismerés. |
| Párhuzamos azonos init | Egyetlen művelet és foglalás jöhet létre; a második a győztes commitját követően replay. Ha ezt nem lehet határidőn belül feloldani: `503 DATABASE_UNAVAILABLE`, ugyanazon kulccsal retry; nincs második rekord. |
| Pending, PUT URL lejárt, de `now < confirmBy` | `200 OK`, ugyanaz a pending `file`, `upload: null`; a már feltöltött objektumra confirm kérhető. A replay nem újítja meg az upload-jogot. |
| Saját fájl már `ACTIVE` | `200 OK`, aktuális aktív `file`, `upload: null`; nincs ismételt PUT vagy könyvelés. |
| Határidős/invalid/cleanupra lezárt művelet | `410 UPLOAD_EXPIRED`, illetve a korábbi tartalmi végkód: `413 FILE_TOO_LARGE` vagy `422 UPLOAD_VALIDATION_FAILED`; nincs újraélesztés vagy új foglalás. |
| Saját fájl később soft-deleted | `409 RESOURCE_STATE_CONFLICT`; init replay nem restore. |

A normalizált payload-azonosság és a sikeresen létrehozott init tartós, újraindítást túlélő nyilvántartást igényel. **A kezdeti migrációt egy új UploadOperation-migráció egészíti ki**; az `UploadOperation`, egyediség, terminális receipt és megőrzés pontos szerződése az [első upload-adatmodellben](data_model.md#első-képfeltöltés-adatmodell-szerződése--2026-10-23) szerepel. A Prisma-séma/migráció implementált; az init service implementált, a confirm service is implementált, a cleanup release-kapuja továbbra is nyitott. A sikeres művelet azonosságát legalább t0+24 óráig, és ezen túl is minden élő upload-jog, függő írás és lezáratlan cleanup megszűnéséig meg kell őrizni. A megőrzés nem növeli a PUT/confirm határidejét és nem őrizhet presigned URL-t. A garantált minimumablakon túl a kliens nem használhat újra régi kulcsot; egy kitakarított kulcs újrafelhasználására nincs deduplikációs garancia. Nem létező/idegen `fileId` publikus státuszából műveletazonosság nem következtethető ki; a belső receipt ownerhez kötött.

### Bináris PUT és implementáció előtti storage-kapuk

1. A browser közvetlenül a **publikusan, a böngészőből elérhető** storage URL-re küldi a kiválasztott teljes `File`/`Blob` tartalmát. A szerveroldali `minio:9000` cím nem browser-cím; az aláírt URL hostját nem szabad utólag szövegcserével módosítani. A két cím adapter-konfigurációja külön feladat.
2. Nem küld backend-cookie-t/JWT-t, nem használ tartós storage credentialt; a storage kérés credential-módja `omit`. A MinIO CORS csak az explicit frontend origint, a szükséges PUT/headereket engedje; a browsernek szükséges `ETag` header olvashatósága külön beállítandó. A CORS nem authorization és nem véd egy nem böngészős támadótól.
3. A kiadott jog csak egy szerveroldali véletlen kulcsra, egy privát bucketre és a rögzített feltételekre szólhat. A deklarált méret **storage-oldali kikényszerítését** is igazolni kell (például a ténylegesen aláírt, provider által ellenőrzött content-length révén). A böngésző a `Content-Length` értékét maga állítja; az API nem utasítja tiltott header kézi beállítására. A confirmkori méretellenőrzés önmagában nem védi a fizikai tárhelyet a túlméretes PUT-tól. Ha a kiválasztott adapter/browser kombináció nem képes kikényszeríteni, a szükséges adatútmódosítást előbb külön meg kell tervezni, nem szabad a korlátot garantáltnak nevezni.
4. Az aktívvá tett, ellenőrzött objektumot a régi PUT-jog nem módosíthatja. Az aláírt create-only feltétel megkerülhetetlenségét és a párhuzamos PUT-ok kezelését igazolni kell. A `HEAD` és a range-read ugyanazt a változatlan objektumot ellenőrizze; változó objektum aktiválása tilos. A [S3 presigned dokumentáció](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html) szerint egy szokásos URL újra felhasználható és a meglévő kulcs felülírható; a rövid lejárat ezért nem helyettesíti a védelmet. Az [S3 conditional write](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html) a vizsgálandó create-only megoldás elsődleges forrása; ez nem bizonyítja automatikusan a helyi MinIO működését.
5. A storage 2xx válasza csak a bináris művelet sikere; utána confirm kell. Bizonytalan PUT-kimenetelnél előbb confirm, nem új init. A create-only `412` azt is jelentheti, hogy az előző PUT már sikerült; önmagában nem végleges alkalmazáshiba. Átmeneti storage/network hibánál a teljes fájl újraküldése csak az eredeti URL-időablakon belül, ugyanarra a pending műveletre megengedett. Végleges invalid tartalom nem írható át ugyanazon művelet alatt.
6. A storage saját HTTP/XML hibateste nem a backend JSON error wrapperje. A frontend nem mutat nyers providerüzenetet/URL-t, és nem talál ki belőle backend-domainkódot. Ellenőrzött állapotért confirm vagy az owner fájlmetaadata kérhető; lejárt, befejezetlen átvitelnél új művelet és új foglalás kell, a régi nem tűnik el automatikusan.

### `POST /files/{fileId}/confirm`

A kérésnek **nincs bodyja**, és nem fogad kliensoldali méret-, MIME-, hash-, storage key- vagy státuszállítást. Body nélküli POST-hoz `Content-Type` nem kötelező; nem üres body `400 VALIDATION_ERROR`. `Idempotency-Key` itt nem szükséges: az owner + `fileId` a művelet azonossága.

1. Origin, JWT/aktuális user, UUID és ownership ellenőrzés.
2. Saját `ACTIVE` fájl esetén azonnal `200` no-op; a régi `confirmBy` lejárata ilyenkor nem hiba. Saját `SOFT_DELETED` fájl `409 RESOURCE_STATE_CONFLICT`; confirm nem restore.
3. Tartalmi hibával már lezárt pending nem validálható újra; az eredeti terminális ok szerinti `413 FILE_TOO_LARGE` vagy `422 UPLOAD_VALIDATION_FAILED` marad érvényes. Egyéb pending esetén `now >= confirmBy` már `410 UPLOAD_EXPIRED`, akkor is, ha az objektum jelen van. Cleanup által lefoglalt vagy lezárt művelet nem versenyezhet aktiválással.
4. `HEAD`: létezés és tényleges méret; határ előtt hiányzó objektum `409 UPLOAD_NOT_READY`. Provider-access-denied/timeout nem tekinthető hiánynak. A tényleges méretnek pozitívnak, a deklarálttal azonosnak és a konfigurált limiten belülinek kell lennie. Túllépés `413 FILE_TOO_LARGE`; egyéb méreteltérés `422 UPLOAD_VALIDATION_FAILED`.
5. Bounded range-read és magic-number detektálás. A detektor az első 16 bájtot vizsgálja; az adapter If-Match feltételt és pontos range-választ követel; korlátlan teljes letöltés nem fallback. A detektált típusnak a fenti kép-allowlisten kell lennie és egyeznie kell a deklarált MIME-mal. Ismeretlen, hiányos signature vagy eltérés `422`. A storage metadata `Content-Type` önmagában nem bizonyíték; `ETag` nem hitelesített end-to-end checksum.
6. A `HEAD` és range alapján ellenőrzött objektum változatlanságának biztosítása után egy DB-tranzakció újból ellenőrzi a pending/cleanup állapotot és a határidőt, majd feltételesen `ACTIVE`-vá teszi a fájlt, elmenti a detektált MIME-ot és **ugyanannyi** bájtot visz át a reservedből a usedba. Az aktiválás, mindkét számláló, UPLOAD_CONFIRMED audit és az alkalmas ACTIVE kép verziózott thumbnail-jobja együtt commitol/rollbackel (implementált confirm-hook,2026-10-31). Jobmentési DB-hiba503 és teljes rollback, nem elveszíthető commit utáni memóriabeli esemény. A tranzakció közben elért határidő már nem aktiválható.
7. Két párhuzamos confirmnál legfeljebb egy könyvelhet; a vesztes az aktuális állapot újraolvasásával ugyanazt az aktív fájlt adja vissza, vagy a közben lezárt/lejárt művelet stabil hibáját. DB-hibánál `503 DATABASE_UNAVAILABLE`, retry ugyanarra a `fileId`-ra. Sikeresen aktivált fájl API-timeout után is no-opként kérdezhető újra.

**Első és ismételt siker: `200 OK`, `{"file": <aktuális ACTIVE FileObject>}`**, a fent definiált, storage key és PUT URL nélküli reprezentációval. A siker a tárolási és típusvalidáció lezárása, **nem thumbnail-/processor-siker**. A magic number nem bizonyítja egy teljes kép sértetlenségét/dekódolhatóságát vagy malware-mentességét; a későbbi dekódolási/processor-hibát külön kell kezelni. A négy formátum szűk szignatúra-detektora implementált, teljes dekóder és új függőség nélkül; processor-végpont és derived kvóta továbbra is külön feladat.

### Lejárat, invalid tartalom és cleanup

- A szerver UTC ideje az irányadó: t0 az első sikeres init rögzített időpontja, `upload.expiresAt = t0 + 5 perc`, `confirmBy = t0 + 15 perc` alapértékkel. Config szűkítheti a PUT TTL-t; a fix confirm-határ ettől nem nő. Retry/replay egyik határt sem tolja ki. A PUT-jog a providercredential lejárata miatt ennél rövidebb is lehet; az API ténylegesen vállalható lejáratot adjon.
- `expiresAt <= now < confirmBy`: új PUT-jog nincs, de a már jelen lévő objektum még confirmálható. `now >= confirmBy`: pending már nem aktiválható. A 15 perc után beküldött sikeres storage-válasz sem írja ezt felül.
- `422`/`413` tartalmi elutasítás terminális a műveletre; ugyanarra a kulcsra nem fogadunk javított tartalmat. A cleanupig fennmaradó pending nem jelent újraaktiválható állapotot. E logikai lezárás tartós jelölése a tervezett UploadOperation REJECTED/EXPIRED állapota; cleanup utáni release-jelző mellett is megmarad az eredeti 413/422/410 ok. Ezek már létező Prisma-enumok; az állapotátmeneteket végző service még nem implementált.
- Érvényes, de még nem látható objektum `409` és átmeneti `HEAD`/range hiba `503 UPLOAD_VERIFICATION_UNAVAILABLE`: nincs aktiválás vagy reservation-release; a határidőn belüli confirm retry megengedett. A kliens korlátozott, növekvő késleltetéssel próbálkozzon, egyszerre egy confirmmal/fájllal; `429` esetén tartsa be a `Retry-After` headert, ha van.
- Cleanup és confirm ugyanazon tartós műveletért versengő állapotátmenetek: a cleanupnak előbb kizárólagosan le kell zárnia az aktiválhatóságot. Az `ACTIVE` állapotba már átment fájlt pending cleanup nem törölheti. Állapotlezárás és számlálóváltozás DB-szinten legyen egyszeri; object delete és DB-tranzakció nem közös atomikus művelet, ezért részhiba utáni retry kötelező.
- Foglalás csak akkor oldható fel, ha a foglalt bájtokhoz tartozó objektum bizonyítottan hiányzik/sikeresen törölték, **és a már kiadott feltöltési jogból nem keletkezhet későbbi objektum**. Az URL lejárta vagy egy pillanatnyi `HEAD 404` önmagában nem igazolja ezt: lejárat előtt megkezdett PUT és delete versenyezhet. A használt storage in-flight írásainak lezárási/korlátozási bizonyítéka az adapter implementációja előtti nyitott kapu. Korai invalid cleanup sem nyithatja meg újraírásra a kulcsot élő jog mellett. Bizonytalanságnál a reservation és cleanup-nyilvántartás megmarad; nincs hamis „felszabadult tárhely” válasz.
- Delete-, állapotmentési vagy cleanup-hibánál a foglalás megmarad és újrapróbálható. A hiba külső válasza nem ígéri a cleanup befejezését. Lezárt művelet idempotencia-receiptje a foglalás felszabadulása után is a fenti megőrzési ablakig él, hogy a kliens retry-ja ne indítson új fájlt.

### Első szelet hibaválaszai és kliensreakció

Az init/confirm által használt alábbi hibák implementáltak; a további fájlműveletek hibái tervezettek. `details: {}`; a táblázat a stabil kódra épülő reakciót rögzíti, nem providerüzenetet.

| HTTP | Kód | Mikor / kliensreakció |
|---:|---|---|
| 400 | `INVALID_REQUEST` / `VALIDATION_ERROR` | Hibás JSON / mező, UUID, body vagy init-kulcs; javítani kell, változatlan vak retry nem segít. |
| 400 | `INVALID_FILE_NAME` | A megadott név nem elfogadható; másik név/fájl szükséges. |
| 401 | `AUTH_REQUIRED` | Login szükséges; új session után a pending művelet ugyanazon init-kulccsal/fileId-val csak eredeti határidején belül folytatható. Saját ACTIVE confirm ettől függetlenül továbbra is no-op. |
| 403 | `ORIGIN_NOT_ALLOWED` | Hiányzó/eltérő Origin; konfiguráció/kérés javítása, nem storage-retry. |
| 404 | `FILE_NOT_FOUND` | Hiányzó vagy nem saját fájl azonos válasza; idegen fájl állapotáról nincs információ. |
| 409 | `IDEMPOTENCY_CONFLICT` | Ugyanahhoz a kulcshoz más normalizált payload; eredeti kérés ismétlése vagy tudatos új művelet új kulccsal. |
| 409 | `QUOTA_EXCEEDED` | Az új foglalás nem fér el; a kérés nem hozott létre új fájlt/foglalást. |
| 409 | `UPLOAD_NOT_READY` | Pending objektum még nincs a storage-ban; PUT bizonytalan kimenetele után confirm retry a határig. |
| 409 | `RESOURCE_STATE_CONFLICT` | Saját fájl nem megfelelő állapotú; soft-deleted fájlt nem aktivál újra. |
| 410 | `UPLOAD_EXPIRED` | Lejárt/határidő miatt lezárt pending; új feltöltési kísérlet új kulccsal, régi cleanup külön marad. |
| 413 | `FILE_TOO_LARGE` | Fájlméretplafon túllépése, nem a kis JSON-body méretkorlátja; confirmnál cleanup szükséges. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Init MIME nem támogatott ebben a képszeletben. |
| 422 | `UPLOAD_VALIDATION_FAILED` | Terminális tartalmi/méretazonossági hiba; nincs aktív fájl és automatikus ugyanazon-művelet PUT retry. |
| 429 | `RATE_LIMITED` | Useralapú init/confirm és összes drága storage-verifikáció korlátja; konkrét kezdeti értékek implementáció előtt rögzítendők, a byte-kvóta önmagában nem request-limit. |
| 503 | `STORAGE_UNAVAILABLE` | Presign/storage infrastruktúrahiba; init retry ugyanazzal a kulccsal. |
| 503 | `UPLOAD_VERIFICATION_UNAVAILABLE` | HEAD/range átmeneti hiba vagy objektumazonosság nem igazolható; confirm retry, reservation változatlan. |
| 503 | `DATABASE_UNAVAILABLE` | Átmeneti DB-/konkurenciahiba; ugyanaz a kulcs/fileId, nem új foglalás. |
| 500 | `INTERNAL_ERROR` | Ismeretlen hiba, biztonságos generikus válasz és request ID. |

### Implementált első frontend-illesztés – 2026-10-24

A `/app` képfeltöltő panel legfeljebb 20 fájlt, két párhuzamos munkafolyamatot kezel. Fájlonként memóriában megtartott UUIDv4 az init Idempotency-Key; az első sikeres init fileId-ja a confirm azonossága. A kliens a változatlan File méretét, a legfeljebb 16 fejlécbájtból felismert MIME-t és az ehhez illesztett trim+NFC feltöltési nevet küldi; a backend validációja marad az irányadó. API fetch: credentials include, no-store, redirect error, 10 másodperces időkorlát a body olvasására is; confirm body és Content-Type nélkül.

A teljes File külön originre menő XHR PUT-tal kerül a kapott URL-re, kizárólag Content-Type/If-None-Match headerekkel, withCredentials=false és 120 másodperces kliens időkorláttal. Content-Length-et a browser állít. A frontenddel azonos storage origin tiltott: XHR ott withCredentials=false esetén is használna same-origin cookie-kat ([XHR standard](https://xhr.spec.whatwg.org/#the-withcredentials-attribute)). Az upload progress nem storage- vagy alkalmazásoldali sikerbizonyíték ([XHR upload](https://xhr.spec.whatwg.org/#the-upload-attribute)); csak ACTIVE confirm után kész a sor. Nyers XML/providertext, URL és credential nem jelenik meg/logolódik; File/capability nincs tartós browser-storage-ban.

Nincs automatikus újrafoglalás. Bizonytalan init ugyanazzal a kulccsal ismételhető; bármely megkísérelt PUT után előbb confirm következik, ideértve a 412-t és hálózati hibát. Csak UPLOAD_NOT_READY után, élő eredeti joggal indulhat új teljes PUT. Lejárt/null upload mellett is előbb confirm ellenőrzi a korábbi sikert. Az átmeneti hiba kézi retry-t kap növekvő 1–30 másodperces várakozással; 429 legalább 60 másodperc és a CORS-on át olvasható Retry-After szerinti hosszabb várakozás. AUTH_REQUIRED megállítja az új sorok indítását.

A köteg állapota oldalmemória; navigáció után nem állítható vissza, a reservation nem oldódik fel. Ez nem tartós import-szerződés vagy valódi resume. Az API nem kap új batch/resume/renew/cancel végpontot. A felület teljes valós böngészős/DB/storage próbája és a 7. pont tesztriportja még nyitott.

### Első szelet és a későbbi valódi folytatható import határa

| Első képfeltöltési szerződés | Kötelező későbbi SZD2-kiegészítés |
|---|---|
| Egy init-kulcs → egy fájl és foglalás; teljes fájl egy PUT-ban. | Tartós import-, fájl- és transfer-session azonosság, több fájl koordinációja és korlátozott párhuzamosság. |
| Init/confirm retry nem könyvel kétszer; hálózati PUT-retry elölről küldhet. | Megszakadt fájl a ténylegesen átvett bájtoktól folytatódik, kész fájlok újraküldése nélkül. |
| Fix rövid PUT-jog és fix confirm-határ; nincs renew/resume/cancel endpoint. | Backend által jogosított folytatás, session-/credential-megújítás, retry/cancel/expiry és részleges adatok cleanupja. |
| Magic-number validált eredeti, processor-siker ígérete nélkül. | Verziózott thumbnail és metadata processor, tartós job/result, független retry és worker-restart recovery; eredeti/derived kvóta és lifecycle. |
| Nem szolgáltat batch-progress vagy import-level idempotencia garanciát. | Per-file progress/részleges hiba, import-level dedupe, ellenőrzött hálózati megszakítás és újraküldöttbájt-mérés. |

A 2026-11-01-i [ADR-017](../02_architecture/adr/ADR-017-direct-multipart-poc.md) elkülönített Uppy S3 multipart PoC-t rögzít; a termékintegráció célját a lentebbi multipart szerződés részletezi. A kis képek fájlon belüli resume-ja továbbra nyitott, a tus erre külön alternatíva. A jelenlegi single-PUT API/adatmodell változatlan működő baseline; a multipart import/transfer séma, service és UI még nem implementált. A thumbnail külön szerződés szerint már implementált, az ismeretlen írások cleanup/release bizonyítási kapuja továbbra nyitott.

## Fájllista és lifecycle

### `GET /files?cursor={cursor}&limit={limit}` – implementált képlista

**Implementált backend és metaadatgaléria-kliens, unit/template tesztekkel; képek frontend-betöltése és nagy előnézete is implementált.** Teljes helyi URL: `GET http://127.0.0.1:3000/api/v1/files`. Body nincs. Cookie/session + aktuális DB-user ellenőrzés kötelező; a frontend `credentials: include` módot használ. GET-ként hiányzó Origin megengedett, explicit eltérő Originre a közös CORS 403-at ad. Siker és hiba egyaránt `Cache-Control: no-store`.

**Szűrés:** a lista az aktuális `ownerId` és az `ACTIVE` állapot alapján szűr. A `detectedMimeType` egyezik a `mimeType` értékével. A JPEG, PNG, WebP, GIF, MP4 és WebM az aktuális `ALLOWED_MIME_TYPES` beállítással metszve listázható. Az általános fájlok `application/octet-stream` típussal szerepelnek. Más tulajdonos, státusz vagy MIME nem adható meg query-paraméterrel.

| Query | Szabály |
|---|---|
| `limit` | Opcionális, alapérték 20; 1–100 közötti egész, csak kanonikus decimális szöveg (nincs előjel, tört, szóköz vagy vezető nulla). Üres/ismételt/rossz típus vagy tartomány: 400 VALIDATION_ERROR. |
| `cursor` | Első oldalon elhagyandó. Később a változatlan `nextCursor` küldendő URL-kódolva. Üres/ismételt, 512 karakternél hosszabb vagy hibás token: 400 CURSOR_INVALID. |

Ismeretlen query-mező 400 VALIDATION_ERROR; nincs offset/page/ownerId paraméter. A szerver auth után validál. Példa: `GET /api/v1/files?limit=20`; a következő kérés ugyanezzel a limittel `cursor=<előző nextCursor>`.

**Cursor v1 és lekérdezés:** kanonikus, padding nélküli base64url kódolású UTF-8 JSON, kizárólag `v:1`, `scope:"active-images-v1"`, `createdAt` és `id` mezőkkel. Az időpont érvényes, kanonikus UTC ISO 8601, ezredmásodperces pontossággal, 0001–9999 közötti évvel; az id kanonikus kisbetűs UUID. Rossz kódolás/JSON/alak, extra/hiányzó mező, ismeretlen verzió/scope, hibás dátum vagy UUID: CURSOR_INVALID. A kliens nem értelmezi vagy állítja elő a tokent. Ez nem aláírt vagy titkosított capability: érvényes szerkezetű módosítása legfeljebb más lapozási pozíciót jelent, jogosultságot nem ad. A server soha nem fogad owner/szűrő/SQL utasítást cursorból.

A rendezés `createdAt DESC, id DESC`, az adatbázis timestamp/UUID összehasonlításával. Folytatáskor a kötelező owner/state/type szűrés mellett: `createdAt < cursor.createdAt OR (createdAt = cursor.createdAt AND id < cursor.id)`. A cursor horgonyrekordját nem kell megkeresni; közbeni törlése nem 404 és nem akadály. Másik sessionből származó token sem oldja fel a saját-owner szűrést. Legfeljebb `limit+1` rekord olvasandó; az extra sor csak lookahead. `nextCursor` az utolsó **visszaadott** sorból készül, ha van extra rekord.

**200 OK:** kizárólag `items`, `nextCursor`, `hasNextPage`. Az alábbi szintetikus példa egy teljes, egyképes oldal:

```json
{
  "items": [{
    "id": "018f4f35-20de-7a9c-a05a-6c5c9d4f1c32",
    "originalName": "kep.jpg",
    "mimeType": "image/jpeg",
    "detectedMimeType": "image/jpeg",
    "sizeBytes": 120396,
    "status": "ACTIVE",
    "createdAt": "2026-10-27T10:00:00.000Z"
  }],
  "nextCursor": null,
  "hasNextPage": false
}
```

| Válaszmező | Szabály |
|---|---|
| `items` | 0–limit elem. Elemenként pontosan a fenti hét mező: id UUID, validált display/download név, két egyező kép-MIME, pozitív biztonságos egész bájtméret, ACTIVE státusz és UTC createdAt. Ez külön galéria-reprezentáció, nem a teljes Prisma-rekord. |
| `nextCursor` | Nem üres string pontosan akkor, ha hasNextPage=true; egyébként null. Nem a lookahead sorra mutat. |
| `hasNextPage` | Boolean, a limit+1 eredményből; nincs totalCount vagy becsült összes képszám. |

Üres első vagy folytatási oldal: `{"items":[],"nextCursor":null,"hasNextPage":false}`, **nem 404**. Nincs storageKey/bucket/ownerId, receipt, audit, quota, upload URL, preview URL vagy processor mező; a lista nem hívja a storage adaptert és nem függ a MinIO rendelkezésre állásától. Presigned URL csak külön jogosított preview kérésből adható.

A `createdAt` az upload init időpontja, nem confirm-idő; rendezési értéke nem módosul finalizáláskor. Változatlan adathalmaznál nincs kihagyás vagy ismétlés. Nincs snapshot-ígéret: közben aktivált/törölt kép, módosult allowlist vagy új feltöltés befolyásolhatja a folytatást. Frissítés/sikeres confirm után új első oldal és új lapozási lánc indul; a kliens ID szerint deduplikál. A limit oldalak között változhat, a cursor kizárólag pozíciót hordoz.

**Implementált hibák:** 400 VALIDATION_ERROR/CURSOR_INVALID; 401 AUTH_REQUIRED; 403 ORIGIN_NOT_ALLOWED; 429 RATE_LIMITED; 503 DATABASE_UNAVAILABLE/SERVICE_UNAVAILABLE; 500 INTERNAL_ERROR. A SessionGuard aktuális-user DB-hibája a meglévő 503 SERVICE_UNAVAILABLE, a listázó service DB-hibája 503 DATABASE_UNAVAILABLE. A nested error wrapper és `details:{}` közös, raw SQL/cursor/provideradat nélkül. Kezdeti abuse limit: 60 listakérés/perc/user, egy app-példány memóriájában; ez nem elosztott védelem. 429-nél a hátralévő ablakot jelző Retry-After másodpercben, CORS-on olvashatóan küldendő. Egy DB-hiba nem ad hamis üres listát.

### `GET /files/trash?cursor={cursor}&limit={limit}`

Csak saját `SOFT_DELETED`, még visszaállítható fájlokat ad. A retentionből kifutott elem nem állítható vissza akkor sem, ha a `Later` purge még nem futott le.

A Kuka ugyanazt a lapozási borítékot adja, mint a fájllista. Az elemek státusza `SOFT_DELETED`, és tartalmazzák a `deletedAt` és `purgeAfter` időpontokat. A rendezés `createdAt DESC, id DESC`.

### `GET /files/{fileId}`

Csak a tulajdonos számára ad biztonságos fájlmetaadatot. Nem ad `storageKey`-t, presigned URL-t vagy másik felhasználó létezését felfedő részletet.

### `DELETE /files/{fileId}`

`ACTIVE → SOFT_DELETED`, `deletedAt` és 30 nappal későbbi `purgeAfter` beállításával. Ugyanabban az adatbázis-tranzakcióban a fájl meglévő `ShareLink` rekordjai törlődnek és a nem terminális feldolgozások publikálási joga megszűnik. Siker: `200 OK`, bodyban a törölt `file`. Egy már Kukában lévő fájl ismételt törlése ugyanazt a határidőt adja vissza. A művelet nem módosít usage számlálót.

### `POST /files/{fileId}/restore`

A tulajdonos `purgeAfter` előtt állíthatja vissza a fájlt. Siker: `200 OK`, `SOFT_DELETED → ACTIVE`. Usage számláló nem változik. A korábbi megosztások érvénytelenek maradnak. Saját, már nem visszaállítható fájlra `409 RESTORE_NOT_ALLOWED`, idegen vagy hiányzó fájlra `404 FILE_NOT_FOUND` jár.

Az automatizált retention purge nem része ennek az API-verziónak; `Later`.

## Preview és download

### `GET /files/{fileId}/preview-url` – implementált eredeti képelőnézet

**Implementált backend-szelet, unit tesztekkel; a galéria ezt a végpontot használja a képekhez és a nagy előnézethez.** Példakérés: `GET /api/v1/files/018f4f35-20de-7a9c-a05a-6c5c9d4f1c32/preview-url`; nincs body vagy query-paraméter. Cookie/session + aktuális DB-user szükséges; Origin/CORS és no-store szabálya a GET /files-ével egyezik. Hibás UUID/ismeretlen query 400 VALIDATION_ERROR.

Az MP4 és WebM előnézete ugyanazt a tulajdonosi végpontot használja. A böngésző az eredeti fájl rövid életű URL-jét a natív videólejátszóban, külön storage originről, `crossorigin=anonymous` beállítással éri el. Lejátszási hiba esetén új előnézeti URL kérhető, vagy az eredeti letölthető.

1. Metaadat-lekérés kizárólag `id + aktuális ownerId + ACTIVE` szerint. Hiányzó, idegen, saját pending vagy soft-deleted fájl egységes **404 FILE_NOT_FOUND**, típus-/storage-ellenőrzés és presign nélkül. Az idegen fájl típusa/állapota nem szivároghat 415/503 válasszal sem.
2. A JPEG, PNG, WebP, GIF, MP4 és WebM az aktuális `ALLOWED_MIME_TYPES` beállítással metszve használható inline előnézetként. A `detectedMimeType` értéke egyezik a deklarált típussal. Saját aktív fájlnál hiányzó vagy eltérő detektálás és tiltott típus esetén a válasz **415 PREVIEW_NOT_ALLOWED**. SVG, HTML, JavaScript, XML és általános fájl letöltésként érhető el.
3. A meglévő adapterrel HEAD igazolja az objektum jelenlétét; bizonyított hiány **404 FILE_NOT_FOUND**, provider/access/bucket hiba **503 STORAGE_UNAVAILABLE**. A tényleges méretnek egyeznie kell a mentett pozitív mérettel; eltérésnél 503 STORAGE_UNAVAILABLE, URL nélkül. Nem végzünk új teljes letöltést/dekódolást. A hiány/hiba nem írja át a file státuszát vagy a kvótaszámlálókat.
4. Signing után második id+ownerId+ACTIVE DB-lekérdezés és MIME-ellenőrzés történik. Az owner/ACTIVE feltétel elvesztése 404; az eredeti storageKey/név/méret/MIME megváltozása 503 STORAGE_UNAVAILABLE, az újonnan tiltott típus 415. Az elkészült URL ilyenkor nem kerül a válaszba. Nincs providerhíváson át tartott DB-lock vagy tranzakció. A meglévő createReadAccess adapter az eredeti objektumhoz ad presigned GET-et; nincs publikus bucket vagy nyers, tartós storage link.

**200 OK, kizárólag url és expiresAt:**

```json
{
  "url": "https://object-storage.example.test/synthetic-presigned-image",
  "expiresAt": "2026-10-27T10:05:00.000Z"
}
```

A URL szintetikus példa. TTL a kiadáskor legfeljebb **300 másodperc**; a PRESIGNED_URL_TTL_SECONDS és a providercredential hátralévő élettartama tovább rövidítheti. A lejárat az adapter által ténylegesen vállalt abszolút UTC idő; a service külön numerikus deadline-hoz ellenőrzi, így a presignnek átadott Date módosítása sem hosszabbíthatja meg; a válaszig lejárt jogot nem adunk ki sikeresen (503 STORAGE_UNAVAILABLE). Nincs kliensoldali host-/query-átírás. A response és a storage GET Cache-Control-ja no-store; a storage Content-Type a validált detectedMimeType, Content-Disposition inline, biztonságos filename/UTF-8 filename* az adapterrel. A generikus ASCII fallback lehet `download`; a validált UTF-8 név hordozza a formátumhoz igazított display nevet.

A signed URL a TTL alatt birtoklással használható capability: a storage GET nem kér API-cookie-t. Logout/oldalhagyás nem vonja vissza a már kiadott jogot; későbbi soft delete sem garantál azonnali visszavonást a korábban kiadott URL-re. Új URL mindig új owner/state ellenőrzést igényel. URL, query-token és storage key nem kerülhet logba, tartós browser-storage-ba vagy a lista response-ba. A frontend csak memóriában tartja, külön storage originre mutató image src-ként használja crossorigin=anonymous és referrerpolicy=no-referrer mellett; a storage GET CORS-nak a frontend origint engednie kell (nem credentiales kérés); storage-kéréshez nem ad API Authorization headert, nem illeszt HTML-t/iframe-et a válaszból.

**Implementált hibák:** 400 VALIDATION_ERROR; 401 AUTH_REQUIRED; 403 ORIGIN_NOT_ALLOWED; 404 FILE_NOT_FOUND; 415 PREVIEW_NOT_ALLOWED; 429 RATE_LIMITED; 503 DATABASE_UNAVAILABLE/STORAGE_UNAVAILABLE/SERVICE_UNAVAILABLE; 500 INTERNAL_ERROR (SERVICE_UNAVAILABLE a meglévő session-user ellenőrzés átmeneti hibája). Mindegyik nested error, details:{} és no-store; nincs raw URL, key vagy providerhiba. Kezdeti user-limit 120 preview-URL kérés/perc, külön a listalimiter ablakától, egy app-példányban; 429 Retry-After headere CORS-on olvasható legyen. Presignhibánál nincs fallback nyilvános URL-re.

**Első szelet határa:** az eredeti képet adja kártyához és nagy előnézethez. Nincs új thumbnail, méretezés, EXIF-kinyerés, job/result/processor mező vagy thumbnail endpoint. Az előnézeti URL kiadása nem indít feldolgozást és nem változtat used/reserved kvótát. A későbbi thumbnail processor saját verziózott eredmény-, ownership-, kvóta- és lifecycle-szerződést igényel; nem lesz állandó publikus URL.


A FilesController útvonala SessionGuard → FilePreviewGuard sorrendet és a közös, szigorúan 36 karakteres FileIdPipe-ot használja. Query/body vagy nem nulla content-length/transfer-encoding nem megengedett. A külön preview-limiter 120/perc/user, legfeljebb 4096 élő userablakkal; a Retry-After a már implementált CORS-on olvasható. A read URL parse-olható http(s), username/password/fragment nélküli; a válaszig lejárt, érvénytelen vagy a kért deadline-nál hosszabb adapterválasz 503 STORAGE_UNAVAILABLE. Csak url/expiresAt tér vissza. Valódi DB/MinIO/browser elfogadás még külön ellenőrzés.

### `GET /files/{fileId}/download-url`

Owner- és `ACTIVE` state-check után rövid életű read URL-t ad `Content-Disposition: attachment` és normalizált fájlnév beállítással.

Példaválasz:

```json
{
  "url": "https://object-storage.example.test/presigned-read-value",
  "expiresAt": "2026-07-12T10:20:00.000Z"
}
```

A preview- és download-URL TTL-je 5 perc. A két URL külön kérésből, eltérő response-dispositionnel készül.

## Storage usage

### `GET /storage/usage`

```json
{
  "usedStorageBytes": 2457600,
  "reservedStorageBytes": 0,
  "storageLimitBytes": 1073741824,
  "availableStorageBytes": 1071284224
}
```

`availableStorageBytes = max(storageLimitBytes - usedStorageBytes - reservedStorageBytes, 0)`. Soft-deleted, fizikailag létező objektum a used értékben marad. Used csak sikeres confirmkor nő és későbbi igazolt purge után csökken.

A végpont a munkamenethez tartozó felhasználó meglévő PostgreSQL-számlálóit olvassa. A fiókoldal a tárhelyadatokat feltöltés közben és látható oldalon időszakosan frissíti.

## Megosztás

### `POST /files/{fileId}/share-links`

Request:

```json
{
  "expiresAt": "2026-07-13T10:00:00.000Z"
}
```

Csak owner és `ACTIVE` fájl engedélyezett. Siker: `201 Created`. Soft delete-kor a rekord végleg törlődik, ezért restore után a usernek új linket kell létrehoznia.

```json
{
  "id": "018f4f35-20de-7a9c-a05a-6c5c9d4f1c33",
  "shareUrl": "https://frontend.example.test/share/raw-one-time-token",
  "expiresAt": "2026-07-13T10:00:00.000Z"
}
```

A raw token 32 kriptográfiailag véletlen bájt base64url kódolása, és csak a létrehozási válaszban, illetve a felhasználónak átadott URL-ben létezik. Adatbázisba a token SHA-256 hash-e kerül. A kötelező lejárat a létrehozástól számított minimum 1 óra, maximum 7 nap.

### `GET /shares/{token}/details`

A vendégoldal megnyitásakor süti nélkül hívható. A válasz kizárólag `{originalName, sizeBytes, expiresAt}`. A méret egész bájt, az ISO 8601 UTC időpont a megosztás lejárata. A lekérdezés nem állít ki letöltési URL-t. A letöltéshez külön feloldás szükséges.

Mindkét publikus végpont a token lenyomatát, a határidőt és a tulajdonoshoz kapcsolt fájl aktív, töröletlen állapotát ellenőrzi. Az érvénytelen, lejárt vagy visszavont link egységesen `404 SHARE_LINK_INVALID_OR_EXPIRED` választ ad. Mindkét útvonalra a publikus kéréskorlát, a `Cache-Control: no-store` és a `Referrer-Policy: no-referrer` vonatkozik.

### `GET /shares/{token}`

Cookie nélkül hívható. A backend a token hashét, lejáratát és az `ACTIVE` fájlállapotot ellenőrzi, majd 5 perces read URL-t ad. Invalid, lejárt és nem aktív fájlhoz tartozó token ugyanazt a publikus `SHARE_LINK_INVALID_OR_EXPIRED` választ adja.

A publikus válasz `{url, expiresAt}`. A read URL letöltésre szolgál, és legfeljebb a link lejártáig érvényes. Aláírás után a kiszolgáló ismét ellenőrzi a linket. A már kiadott objektumtároló-jog a saját lejáratáig használható. A létrehozás és a publikus feloldás válasza `no-store`, a megosztási oldal és a feloldás `no-referrer` beállítást kap.

## Opcionális MI-metaadat-javaslat

Az alábbi endpointok `MVP+` státuszúak. Hiányuk vagy hibájuk nem érintheti a Core MVP endpointokat.

### `POST /files/{fileId}/ai-metadata-suggestions`

Csak owner, `ACTIVE` állapotú, támogatott képhez, explicit felhasználói műveletből hívható. Videó elutasítandó. Tervezett siker: `202 Accepted`, bodyban a `PENDING` suggestion. Automatikus upload utáni providerhívás tilos.

### `GET /ai-metadata-suggestions/{suggestionId}`

Csak a kérő owner számára adja a `PENDING | READY | ACCEPTED | REJECTED | FAILED` állapotot, a `READY` javasolt címkéit/leírását és minimális provenance adatát. Raw provider-válasz nem része az API-nak.

### `POST /ai-metadata-suggestions/{suggestionId}/accept`

A `READY` javaslat változatlan vagy szerkesztett elfogadása:

```json
{
  "tags": ["tájkép", "nyár"],
  "description": "Nyári tájkép."
}
```

Csak e kifejezett kérés módosíthatja a kanonikus fájlmetaadatot. Siker: `200 OK`, status `ACCEPTED`.

### `POST /ai-metadata-suggestions/{suggestionId}/reject`

Request body nem szükséges. Siker: `200 OK`, status `REJECTED`; fájlmetaadat nem változik.

Provider timeout vagy hiba `FAILED` suggestiont vagy `AI_UNAVAILABLE` hibát eredményezhet, de nem módosíthatja és nem teheti elérhetetlenné a fájlt. Arcfelismerés, biometrikus azonosítás és érzékeny tulajdonság következtetése tiltott, nem későbbi roadmap.

## Health

`GET /health` (`GET /api/v1/health`) implementált publikus válasza `200 OK`:

```json
{
  "status": "ok"
}
```

A health liveness jelzés: a futó API válaszol. Induláskor a Prisma kapcsolatot nyit, de a health hívás nem ellenőrzi újra a PostgreSQL vagy MinIO aktuális elérhetőségét. Publikus válasz nem nevez meg dependency hostot, credentialt, bucketet, adatbázist vagy belső hibát. Részletes readiness/diagnosztika csak későbbi, védett operációs felületen tervezhető.

## Authorization és existence-hiding

- Védett fájl-, share-create-, lifecycle- és MI-művelethez authentication, ownership és megfelelő resource state szükséges.
- Puszta UUID ismerete nem ad hozzáférést.
- Nem tulajdonolt és nem létező védett fájl ugyanazt a `404 FILE_NOT_FOUND` választ adja, így a válasz nem fedi fel, melyik eset történt.
- A publikus share-validáció minden invalid állapotot ugyanazzal a hibával kezel.
- Az audit belsőleg rögzítheti a döntés eredményét, de nem tárolhat raw tokent, URL-t vagy fájltartalmat.

## Hibaválasz

Minden hiba a [hibakezelési szerződés](error_handling.md) nested wrapperét használja:

```json
{
  "error": {
    "code": "UPLOAD_VALIDATION_FAILED",
    "message": "A feltöltött fájl nem támogatott.",
    "details": {},
    "requestId": "req_01J2EXAMPLE"
  }
}
```

## Abuse prevention

Különösen a register, login, upload init, share-validáció és opcionális MI-request igényel rate limitet és visszaélés-figyelést. A regisztráció fenti fix korlátai konzervatív, kód- és unit-review-val ellenőrzött lokális védőkorlátok, nem mért kapacitásértékek; ez felváltja a korábbi, minden számértéket méréshez kötő tervet. Terhelési baseline és többprocesszes/proxy-s környezethez közös rate-limit store, topológiai review és mért konfiguráció később szükséges. A processz újraindítása nullázza a számlálókat; több processz szorozza a korlátot. A limiter nem általános hálózati DoS-védelem. A register/login limit közös. Logout csak Origin-checket használ és nem fogyaszt KDF-kapacitást. A többi endpoint korlátja továbbra is tervezett. A rate limit nem használhat raw emailt, tokent vagy presigned URL-t metrikacímkeként.

## Upload-init implementációs részletek – 2026-10-24

A `FilesController` az authból kapott ownerrel hívja a service-t. Az új init válasza 201, az azonos művelet replay-je 200; a válasz és minden HTTP-hiba `Cache-Control: no-store`. A JSON Content-Type kötelező (`application/json`, opcionális UTF-8 charset); a UUIDv4 kulcs kisbetűsre normalizált. Nincs új dependency, séma vagy migráció.

A service az előzetesen ki nem adott URL-t DB-záron kívül készíti elő, majd ugyanabban a Prisma-tranzakcióban zárolja a User sort, ellenőrzi a kvótát BigInt aritmetikával, létrehozza a fájlt/receiptet és növeli a reservedet. Meglévő műveletnél User → FileObject → UploadOperation zárolás és újraolvasás történik. Külső presign után a zárolt állapot-/határidő-ellenőrzés ismét kötelező; konkurens új init vesztesének URL-je nem adható vissza. A szolgáltatás az adapter tényleges lejáratát tárolja, nem hosszabbít replaykor. A PostgreSQL tranzakcióban lokális lock_timeout 3s, statement_timeout 4s; Prisma maxWait és transaction timeout 5s. Konkurencia-/DB-hiba 503, nem új művelet.

Az OPEN receipt confirm-határidején elért replay tartósan EXPIRED-re zár, és csak a commit után ad 410-et; sem used, sem reserved nem változik. A végleges 413/422/410 és az ACTIVE/SOFT_DELETED replay ágak új storage-aláírás nélkül működnek. A későbbi cleanup-kiegészítés már sweepert futtat; a proof nélküli kvótafelszabadítás továbbra is tiltott.

Kezdeti visszaélésvédelem: hitelesített userenként 30 init/replay kérés / 60s, legfeljebb 4096 élő limiter-bejegyzéssel. Telített limitertábla vagy túllépés 429. Ez folyamatonkénti, újrainduláskor törlődő védelem, nem elosztott kvóta; a tartós bájtfoglalást a DB külön garantálja. A confirm már használható a sikeres PUT után.

## Confirm és cleanup implementáció – 2026-10-24

A `POST /api/v1/files/{fileId}/confirm` az Origin → aktuális cookie/session → bodyless/rate guard → UUID → ownership sorrendet követi. Nem igényel JSON Content-Type-ot vagy Idempotency-Key-t. Üres POST támogatott; minden pozitív Content-Length, Transfer-Encoding és parsed body (az üres JSON objektum is) 400. A kezdeti limiter 60 kérés/user/perc, legfeljebb 4096 élő bejegyzéssel, folyamatonként. Siker és ACTIVE replay egyaránt explicit 200, no-store.

A service előbb zároltan ellenőrzi az owner/állapot/határidőt, majd SQL-záron kívül HEAD és ETag-hez kötött, maximum 16 bájtos prefixolvasás történik. A MIME-ot a szignatúra és a konfiguráció alapján ellenőrzi; a provider Content-Type-ja nem bizonyíték. A végső User → FileObject → UploadOperation tranzakció újraellenőrzi a friss állapotot és a változatlan méret/MIME/key/művelet/deadline adatokat. Egyetlen commit aktivál, FINALIZED-re zár, reservedből used-ba könyvel és `UPLOAD_CONFIRMED` auditot ír. Nincs automatikus processorindítás. ACTIVE replay receipt nélkül is működik, storage-I/O és új audit nélkül.

Szignatúra-/mérethiba tartós REJECTED 413/422, átmeneti HEAD/range hiba 503 és OPEN marad. Hiányzó objektum határidő előtt 409. A provider-I/O vagy az utolsó DB-írás alatt elért határidőnél a frissebb terminális állapot dönt; a még nyitott művelet EXPIRED 410-re zár. SQL-rollback és új ellenőrzés akadályozza meg a késői aktiválást/hibakódot.

A cleanup belső worker, nincs nyilvános cleanup-végpont. Percenként legfeljebb 50 esedékes pending műveletet vizsgál, egy folyamatban átfedés nélkül. Az OPEN lejár, a REJECTED ok változatlan. Hiányzó/jövőbeli `writesClosedAt` esetén **nincs HEAD vagy DELETE**, a reservation és objektum megmarad; `cleanupLastErrorCode = WRITE_CLOSURE_UNPROVEN`, kezdetben 60s, duplázódó, maximum 1h retry-idő kerül mentésre. A current adapter ezt a bizonyítékot nem állítja elő: URL-lejáratból vagy 404-ből a worker sem gyártja le.

Csak korábban, megbízható backend/storage-tényből rögzített íráslezárás után érhető el a védett delete/absence/egyszeri release ág. A bizonyítékmezőhöz nincs admin/user setter. Az ág unit tesztjei szintetikus bizonyítékot használnak; ez nem valós provider-proof. Aktív/finalizált vagy már released fájl kimarad, objecthiba retry-t és változatlan foglalást jelent. A release tranzakció ismét ellenőrzi a bizonyítékot és az objektumazonosságot, egyetlen lépésben módosítva a reservedet és release-jelzőt. Receipt-pruning és aktív fájl purge nincs. Leállításkor új batch/fájl nem indul, az aktuális fájl próbájának végét megvárja.

Operátori egyköteges futtatás: `npm run uploads:cleanup`, aggregált számlálókkal. A jelenlegi proof nélküli pendingeknél a blocked kimenet elvárt, nem sikeres fizikai takarítás.

## Kliensoldali formátumkorrekció – 2026-10-27

Az init HTTP-szerződése változatlan. A frontend név/méret után, init előtt csak az első 16 bájtot olvassa, az ADR-008 négy szűk signature-jével egyező osztályozással. A browser MIME üres/hibás értéke és az eltérő kiterjesztés nem elutasítási ok, ha a fejléc támogatott képet jelez. JPEG esetén `.jpg`/`.jpeg`, más típusnál a saját kiterjesztése marad; eltérő/hiányzó suffix kanonikus `.jpg`/`.png`/`.gif`/`.webp` lesz. A stem szükség esetén Unicode-kódpontok mentén rövidül a 255-ös névhatárig. A korábbi veszélyesnév-validáció nincs megkerülve.

A File új név/MIME-metaadatot kap változatlan bájtokkal/mérettel/lastModified-dal; az eredeti kliensfájl érintetlen. Ez a korrigált példány és az init payload cache-elt, ezért egy hálózati init-retry nem változtat a fingerprinten ugyanazon kulcs mellett. A UI az eredeti kiválasztott nevet és a korrekciós jelzést is mutatja. Olvasási hiba helyi FILE_READ_FAILED, ismeretlen fejléc helyi UNSUPPORTED_MEDIA_TYPE: egyik sem indít API-kérést vagy foglalást; FILE_READ_FAILED nem új backend hibakód. A fejléc olvasása után is újra ellenőrizzük a dispose/session állapotot.

A backend az új deklarációt sem tekinti hitelesnek: confirmnál saját tárolóolvasással továbbra is egyezést követel. Közvetlen API-kliens téves MIME-deklarációja továbbra is 422. A korrekció nem konvertálás, teljes dekódolás vagy végleges sértetlenségi bizonyíték.

## Metaadatgaléria frontend-illesztése – implementált, 2026-10-28

A `frontend/src/api/gallery.ts` kizárólag GET /files-t kér, limit=20 és a változatlan nextCursor átadásával: credentials include, no-store, redirect error, 10s timeout a JSON-body végéig és caller abort. A válasz pontos hárommezős oldala és hétmezős ACTIVE kép-projekciója runtime ellenőrzött; privát extra mezők, hibás dátum/méret/MIME/UUID/oldal elutasított. A kliens a cursor tartalmát nem dekódolja és nem képez sajátot; csak nem üres, legfeljebb 512-es URL-safe tokenként továbbítja. A frontend nem kér ownerId-t és nem végez storage/preview kérést.

`gallery/state.ts` egy folyamatban lévő folytatást enged; a lapozási hiba nem változtatja az items/current cursor értékét, a retry ugyanazt a pozíciót használja. Dedupe ID szerint az első példányt tartja meg, a szerver sorrendjében. Ismétlődő nextCursor vagy CURSOR_INVALID új elsőoldalas frissítést igényel. A frissítés sikerig megtartja a kártyákat, de érvényteleníti a korábbi lánc folytatását; sikerkor teljesen új listát/cursorláncot fogad. A 429 olvasható Retry-After szerint tilt új hívást, hiányzó/hibás headernél 60s; nincs automatikus polling vagy retry.

A `GalleryPanel` a védett `/app` oldalon, user.id-hez kötött példányban indul. 401-kor a lista/cursor ürül, a szülő azonos user esetén törli a session profilt és loginra navigál. Az abort/generation védelem eldobja a késői választ, unmount üríti a memóriabeli listát. Fájlnevek szövegként escape-eltek. A képes előnézet alább implementált; thumbnail továbbra sincs; automatikus confirm utáni frissítés alább implementált.

## Képes galéria frontend-illesztése – implementált, 2026-10-28

`api/preview.ts` külön kliens: body nélküli GET, credentials include, no-store, redirect error és tíz másodperces timeout. Csak a két szerződéses mezőt fogadja el; jövőbeli kanonikus UTC lejáratot és abszolút HTTP(S) URL-t ellenőriz, userinfo/fragment és frontenddel azonos origin nélkül. A signed URL-t nem módosítja vagy naplózza. A storage GET anonymous CORS/no-referrer; storage-cookie nélkül történik, megfelelő provider-CORS szükséges.

`gallery/previews.ts` fiókhoz kötött memóriabeli sor, legfeljebb négy fizikai URL-kéréssel (az abortált, de még le nem zárt kérés is beleszámít). Csak látható kártya vagy explicit megnyitás igényel URL-t. Azonos ID folyamatban levő kérése közös a kártyának és a dialógusnak. A már betöltött kép nem tűnik el pusztán lejáratkor; új megnyitáskor lejárt URL helyett új jogot kér. Nincs időzített megújítás. A kép load-error törli az URL-t és kézi retry-t kér, nem találgat HTTP-státuszt az img eseményéből. A 404/415 terminális az adott próbában; sikeres explicit listafrissítés érvényteleníti a hibás bejegyzéseket. A 429 közös cooldown és kézi retry, nem időzített újraindítás. Láthatósági API nélkül explicit kattintás a fallback.

401, eltűnt fájl, accountváltás vagy unmount törli az érintett memóriát; abort és bejegyzésazonosság/verzió védi a késői API-/képeseményeket. Az oldalhagyás nem revokálja a már kiadott capability-t. A nagy nézet natív modális dialog, felirattal, close-fókusszal, Escape cancel eseménnyel és visszaadott fókusszal; thumbnail/processor/download nem készült.

### Feltöltés → lista érvénytelenítése – implementált, 2026-10-28

Nincs új backend-végpont vagy DTO. Az upload-kliens azonos fileId/ACTIVE confirm-sikeréből a köteg a futó hullám végén egy completionVersion jelzést képez. PUT-siker, PENDING vagy hibás confirm nem jelzés; ACTIVE init-replay nem új confirm és nem jelzés. Részleges siker és későbbi sikeres retry támogatott. UploadPanel ownerId-s eseménye → AccountPage aktuális-owner ellenőrzés → GalleryPanel refreshVersion → gallery.requestRefresh.

A 300 ms-os összevonás egy függő elsőoldalas olvasást tart; futó lista/folytatás végét megvárja, nem abortálja feltöltésenként. Sikeres refresh cseréli az elemeket és a cursorláncot, ID-dedupe megmarad. Kézi refresh elfogyasztja a már ütemezett jelzést. Bármely olvasási hibára a függő automatikus kérések törlődnek; 429 Retry-After alatt új jelzés sem indít kérést, nincs automatikus cooldown-retry. Kézi retry marad. Dispose törli a timert és a késői eredményeket; 401-re a meglévő session-ürítés érvényes. A preview URL-ek tárolási/lejárati szabálya változatlan.

## Első thumbnail-processor API – implementált, 2026-10-31

**A három végpont implementált, unit tesztekkel; valódi HTTP/DB/MinIO elfogadás még nyitott.** A tiszta Processor/ThumbnailProcessor már implementált, de csak explicit bináris transzformáció; a state-service már a FilesModule confirm-hookját szolgálja ki, de processort/publishert/worker loopot a confirm nem indít. A séma/migráció önmagában nem indít feldolgozást; az új confirm-hook kizárólag tartós jobot ment. A [képpolicy és Sharp-választás](../02_architecture/adr/ADR-016-thumbnail-processing.md), illetve [job/attempt/result és derived kvóta](data_model.md#első-thumbnail-processor--tervezett-szerződés-2026-10-29) az irányadó. Az első kiadásban csak `thumbnail@1.0.0` fut; image-metadata későbbi processor. Meglévő GET /files hétmezős válasza, cursorja és eredeti preview-url válasza változatlan; új storage key/URL nem kerül a listába.

### Indítás és a confirm határa

**A tartós enqueue-hook és a külön Compose-worker implementált,2026-10-31; a confirm nem vár a workerre.**

Új, támogatott ACTIVE confirm ugyanazon DB-tranzakcióban tartós thumbnail-jobot hoz létre, vagy ugyanazt az egyedi jobot találja. A confirm 200-as válasza továbbra is az eredeti tárolási sikerét jelenti; nem vár decoderre, thumbnailre vagy derived kvótára. Sikertelen confirm nem indít jobot, ACTIVE replay nem dupláz. Feature előtti ACTIVE képek automatikus backfillje külön későbbi feladat; státuszuk NOT_SCHEDULED, új kép feltöltésével tesztelhető a teljes szelet. Thumbnailhiba/kvótahiány mellett az eredeti ACTIVE és eredeti-preview elérhető marad.

### `POST /files/processing/status` – implementált, összevont olvasás

Cookie/session + aktuális DB-user + szokásos pontos Origin-ellenőrzés. A POST itt read-only batch-lekérdezés, nem indít jobot vagy kvótafoglalást. Content-Type application/json, strict body; példakérés:

```json
{"fileIds":["10000000-0000-4000-8000-000000000001"]}
```

`fileIds`: 1–20 különböző UUID, extra mező/duplikáció/rossz alak 400 VALIDATION_ERROR; kicsi body-limit az általános keret szerint. Csak saját ACTIVE, egyező és engedélyezett tényleges kép-MIME-jú eredetik; ha bármely ID idegen, hiányzó, pending vagy soft-deleted, az egész kérés egységes 404 FILE_NOT_FOUND, nincs részválasz vagy konkrét hibás ID.

200 válasz: `{items:[...]}` a kért ID-k sorrendjében. Elemenként pontosan: `fileId`, `processorKey`, `processorVersion`, `state`, `retryRevision`, `attemptCount`, `nextAttemptAt`, `errorCode`, `retryable`, `result`, `cleanupPending`. `processorKey=thumbnail`, `processorVersion=1.0.0`; NOT_SCHEDULED esetén is ez az aktuális policy szerepel, attemptCount/retryRevision0 és result/error/date null. `state`: NOT_SCHEDULED vagy a dokumentált job-állapot. `result`: null vagy `{id,mimeType:"image/webp",sizeBytes,width,height,createdAt}`, csak publikált READY eredményből. `attemptCount` a generálási próbák teljes száma0..9; recovery-probe nem user-triggerelt új generálás. Az attemptCount generálási maximuma9, a külön recovery-probe kerete az adatmodellben szerepel. UTC dátumok/null; bájtok biztonságos pozitív JSON egészek. Nincs owner, bucket/key, SHA, ETag, fence, leaseOwner, provider message vagy URL. `cleanupPending` csak pozitív, még nem véglegesített/felszabadított ORPHANED vagy CLEANUP_BLOCKED attempt-foglalásra igaz, a normál futó foglalásra nem; logikai figyelmeztetés: job-siker mellett is maradhat külön foglalás egy vesztes/uncertain candidate miatt. `retryable` csak a jelenleg engedélyezett kézi átmenetet jelenti; nem következik pusztán a state-ből.

A státusz végpont nem jelent állandó pollingot. Implementált galéria-illesztés: látható kártyák legfeljebb20 ID-s batchben, nemterminális állapotban legkorábban 5 másodpercenként; legfeljebb egy in-flight status read, rejtett lapon/oldalelhagyáskor stop, 429-re Retry-After. NOT_SCHEDULED/SUCCEEDED/FAILED/BLOCKED_QUOTA/CANCELLED nem pollol végtelenül. Eredeti/metaadatgaléria önállóan működik status-hibánál is.

### `GET /files/{fileId}/thumbnail-url` – implementált olvasási jog

Body/query nélkül, szigorú UUID; session és aktuális owner/ACTIVE/source ellenőrzés minden kiadásnál. Idegen/hiányzó/pending/soft-deleted eredeti: egységes404 FILE_NOT_FOUND. Saját támogatott ACTIVE eredeti, de nincs READY thumbnail:409 THUMBNAIL_NOT_READY (ideértve NOT_SCHEDULED, várakozó, hibás és kvótablokkolt jobot). Saját ACTIVE nem engedélyezett típus:415 PREVIEW_NOT_ALLOWED. A meglévő original-preview ettől független marad; nincs észrevétlen original-fallback ezen a végponton.

Csak a publikált result immutable kulcsából, HEAD/size/MIME és végső DB owner/ACTIVE/result/fingerprint újraellenőrzés után adható URL. Hiányzó vagy eltérő READY objektum503 PROCESSING_UNAVAILABLE, nem újragenerálás mellékhatással. Pontosan `{url,expiresAt}` response, ugyanúgy biztonságos inline/no-store read access az adapterből. Filename szerveres `thumbnail.webp`, MIME image/webp; nincs feltöltő által adott disposition vagy content type. Központi `THUMBNAIL_PREVIEW_TTL_SECONDS` / `thumbnailPreviewTtlSeconds` default60s (30..300); tényleges expiry legfeljebb ennek, a meglévő presignedUrlTtlSeconds értéknek és300s-nak a minimuma, lejárt hozzáférés nem adható ki. Más storage-origin, anonymous CORS/no-referrer img, URL csak kliensmemóriában és nem naplózható. Session/logout/soft delete a már kiadott URL-t nem revokálja azonnal.

### `POST /files/{fileId}/processing/thumbnail/retry` – implementált külön retry

Cookie/session/aktuális user + pontos Origin szükséges. Strict body: `{"expectedRetryRevision":0}`, nemnegatív egész0..2, extra mező és ismeretlen query400 VALIDATION_ERROR. A revisiont a status válasz adja; a kliens ugyanazt küldi elveszett válasz újrapróbálásakor. Nem választhat processor-verziót, priorityt vagy outputparamétert. Idegen/hiányzó/pending/soft-deleted eredeti404; saját unsupported415 PREVIEW_NOT_ALLOWED.

User → original → job tranzakciós ellenőrzés: csak FAILED/retryable, BLOCKED_QUOTA vagy restore utáni CANCELLED indítható, ha a forrás megfelelő és retryRevision<2. Current revisionnel CAS növeli a revisiont, új ciklus QUEUED, cycleAttemptCount0 és recoveryProbeCount0, totalAttemptCount és korábbi attempt/reservation/result nem törlődik. Ez202 `{fileId,processorKey,processorVersion,state,retryRevision}`; nem garantál kvótát vagy azonnali sikert.

A jövőbeli revision ellenőrzése megelőzi a SUCCEEDED no-op szabályt: expectedRetryRevision > current revision esetén409. Egyébként kisebb, már alkalmazott revision visszajátszása200 ugyanilyen aktuális projekciót ad, új ciklus/attempt/foglalás nélkül. Jelenlegi vagy korábbi revisionnel SUCCEEDED job200 no-op, sikeres result nem íródik újra. Jövőbeli revision, nem retryable hiba, még futó/sorban álló aktuális revision, hiányzó job vagy kimerült keret409 PROCESSING_RETRY_NOT_ALLOWED. Ugyanazon revision párhuzamos kéréseiből egy nyer, a másik már replay. Nincs original újrafeltöltés vagy más processor reset. Hiányzó NOT_SCHEDULED régi kép ezzel nem backfill-elhető.

### Implementált közös válaszvédelem és hibák

Mindhárom végpont success/error `Cache-Control: no-store`, meglévő nested error wrapper és X-Request-Id, üres details; szolgáltatói hiba/URL/stack nélkül. Auth401 AUTH_REQUIRED, explicit Origin403 ORIGIN_NOT_ALLOWED; auth infrastruktúrahiba503 SERVICE_UNAVAILABLE, processing DB/storage503 PROCESSING_UNAVAILABLE. Per-user limitek külön: status60 kérés/perc (batchenként egy), thumbnail-url60/perc, retry10/perc, bounded limiter-tár a meglévő mintával. 429 RATE_LIMITED + Retry-After, frontend nincs automatikus retry-hurok. Mindegyik limiter külön 4096 aktív felhasználós tárat használ; telítettségkor is 429-et ad. Auth/ownership, limiter, strict paraméterek és CAS-kimenet unit tesztelt.

Processorhibák a sikeres status200 `errorCode` mezőjében jelennek meg, nem a confirm HTTP-hibái. Kódjaikat és retry-politikájukat a [hibakatalógus](error_handling.md#thumbnail-processing--implementált-api-hibák-2026-10-31) rögzíti. Az ismeretlen tárolt hibakód PROCESSING_UNAVAILABLE-ra, belső STORAGE_* kód PROCESSING_STORAGE_UNAVAILABLE-ra vetül; nyers hiba nem kerül a válaszba. A projekció csak az aktuális processor-verzió/build és forrásazonosság adatait használja; azonos verzió eltérő buildje/forrása 503. Saját ACTIVE, de tiltott tényleges képtípus mindhárom végponton 415. Valódi HTTP-működési evidence még nyitott; a fájllista és az eredeti-preview szerződése változatlan.

## Thumbnail storage adapter I/O – implementált belső port, 2026-10-29

**Nem új HTTP API és nem processor.** A meglévő ObjectStorage portot az S3StorageAdapter bővíti; nincs SDK-hívás az üzleti rétegben. Auth/ownership, original állapot, source/policy, claim/fence, előzetes kvótafoglalás és teljes képtartalom-validáció továbbra a későbbi meghívó felelőssége. Az adapter önmagában nem hoz létre DB-jobot/resultot és nem bizonyítja, hogy a bájtok valóban érvényes thumbnailt alkotnak.

| Portművelet | Implementált szerződés |
|---|---|
| `readOriginal(key, expectedHead, maxBytes, signal?)` | Csakcanonical original key; pozitív safe integer expected.size/maxBytes, expected.size<=maxBytes<=min(config.maxUploadBytes,33554432), quoted safe ETag. GET Range0..size−1 és IfMatch; csak206/exact ContentRange/ContentLength/ETag és pontosanannyi bináris byte fogadható. Egy fix méretű buffer, nincs korlátlan chunklista vagy whole-body helper. Visszatérés Uint8Array, nincs részleges siker |
| `writeDerived({key,bytes,signal?})` | Canonical derived key, Uint8Array1..524288 byte; privát snapshot még await előtt, fiximage/webp/no-store, exact ContentLength/IfNoneMatch*/SHA-256 Base64 requestchecksum. Külön maxAttempts1 kliens, nincs rejtett SDK-write-retry. Csak200 + valid quoted ETag és egyező checksum (ha a provider visszaadja) siker. `DerivedWriteReceipt={sizeBytes,contentType:'image/webp',etag,sha256}`; sha256 lowerhex a tényleges snapshotról, nem DB DerivedObject |

A10s deadline a transport sendet és olvasásnál az egész streamet lefedi. Caller preabort nem indít I/O-t; futó abort/timeout UNAVAILABLE, nem szivárog reason/provideradat. Promise-race akkor is lezárja a hívást, ha egy hibás transport nem reagál az abortSignalra; a valódi távoli írás végének ez továbbra sem bizonyítéka. Monoton időellenőrzés chunkonként; timer/caller-listener/stream lezárás minden kimeneten. Későn érkező GET-body abort után destroy; késői PUT-success nem változtatja a korábbi hibát sikerré. A natív képfeldolgozó erőforráshatára nincs ebben a portban.

`derivedStorageKey(ownerId,fileId,jobId,attemptId)` csak pontos kisbetűs UUID-kből épít útvonalat. Validatorok teljes stringet ellenőriznek (végső newline/U+2028 sem elfogadott), nem fogadnak el nevet, URL-t, queryt, traversal-t vagy tetszőleges prefixet. A kulcsalak nem ownership-ellenőrzés. `head`, `deleteObject`, `createReadAccess` original és derived keyt is elfogad; derived read-presign kizárólag image/webp, az eredeti-upload MIME-listájától külön, biztonságos filename/disposition és meglévő TTL mellett. `createUploadAccess`, `readPrefix` és `readOriginal` original-only marad; a frontend nem kap derived PUT-jogot.

Read412/416 OBJECT_CHANGED, write412 OBJECT_EXISTS, write409 WRITE_CONFLICT; nincs automatikus felülírás, retry, reconciliation vagy DELETE. Más transport/abort/timeout safe UNAVAILABLE; hibás méret/header/body/successmeta INVALID_RESPONSE; rossz argumentum INVALID_ARGUMENT még I/O előtt. A412 nem sikeres job/result-publication: később össze kell vetni a korábbi candidate-et a tartós attempttel. A writehiba/timeout/hibás successmeta akár már létező objektumot is jelenthet, így nem jogosít quota-release-re.

A fizikai DELETE és writeClosureEvidence=unproven jelentése változatlan. Az adapter jelenleg **nem ad teljes derived-readet**, így a dokumentált recovery-adoption teljes bájt/hash-ellenőrzése még külön adapterlépést igényel. Nincs real-MinIO/S3/worker teszt ebben a unit-szeletben. Az [AWS PutObject](https://docs.aws.amazon.com/AmazonS3/latest/API/API_PutObject.html) és [conditional-write szerződés](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html) támasztja alá a create-only/412/409 mappinget; a kompatibilis provider tényleges viselkedése külön ellenőrizendő.


### Processing service implementációs határ – 2026-10-30

A belső state/publication service már explicit létrehozhat tartós jobot, claimet és candidate-et, tranzakciósan foglalhat/finalizálhat derived bájtokat. **Ez nem aktiválja a fenti tervezett HTTP végpontokat:** nincs controller/guard/DTO/confirm-hook vagy automatikus indítás ebben a szeletben. A meglévő upload/confirm/GET /files és eredeti-preview API változatlan. A Claim/fence/candidate/source-evidence belső típusok, nem kliens által megadható API-bemenetek; storage key, hash és lease-token nem publikus projekció.


### Implementált confirm → thumbnail-job – 2026-10-31

A friss PENDING_UPLOAD→ACTIVE átmenetben a ProcessingStateService `enqueueConfirmedFile(tx,file)` metódusa a meglévő confirm-tranzakciót használja (User→FileObject→UploadOperation, utána ProcessingJob). Nincs külön/nested transaction vagy commit utáni esemény. Saját ACTIVE, deletedAt=null, egyező deklarált/detektált JPEG/PNG/WebP/GIF és konfigurációs allowlist-metszet alkalmas. A jobazonosság owner/file/processorKey/processorVersion, a sémában meglévő unique constraint és ugyanazon User/File lock mellett. Azonos meglévő jobot megtart, nem resetel.

Az ACTIVE replay az enqueue előtt visszatér, jobhiba vagy eltérő worker build sem módosítja a már sikeres eredeti választ. Régi ACTIVE kép job nélkül is no-op; nincs utólagos backfill. A confirm válaszmezői változatlanok; nincs benne job/key/fingerprint. A QUEUED job és az eredeti állapota commit után tartós, ezért a válasz elvesztése vagy következő processzindulás nem igényel új jobbeszúrást.

A hook csak DB-szándékot ment. Nem hív processort/storage write-ot, nem foglal derived bájtot, nem vár thumbnailre és nem indít workert. Decoderhibás vagy32MiB-nál nagyobb, de uploadként szabályos eredeti ACTIVE marad; a későbbi feldolgozó külön FAILED állapota nem a confirm hibája. Új processing/status/thumbnail végpont továbbra sincs. Az atomikusság miatt a jobot tároló adatbázis elérhetetlensége a még nem aktivált pending confirmot is visszagörgeti.


### Worker implementációs határ – 2026-10-31

A confirm tartós QUEUED jobját most külön, ugyanazon backend image-ből induló ThumbnailWorker fogyasztja; a HTTP confirm továbbra sem vár dekódolásra. Nincs új státusz-/thumbnail-/retry végpont vagy API-mező, nincs automatikus legacy backfill. A háttérszerep DB-claimet/fence-et, bounded I/O-t, egy decoder-slotot és keretes restart recoveryt használ. Belső token/evidence/key nem API-input. A galéria jelenleg eredeti-preview-t használ; a thumbnail DB/storage eredményét a későbbi olvasási slice teszi elérhetővé.

A readDerived adapterport teljes, feltételes WebP-olvasást ad maximum512KiB/10s korláttal és caller aborttal, exact Range/ContentLength/ETag/EOF ellenőrzéssel. Ezt csak a jogosított recovery használja; nem ad klienscapabilityt, nem ír/lazít kvótát és nem gyárt write-closure bizonyítékot.


## Thumbnail galéria-illesztés – implementált, 2026-10-31

A kártya csak SUCCEEDED + result esetén kér thumbnail-url-t; az eredeti preview-url kizárólag a nagy előnézethez tartozik. A két cache memóriabeli, közös négyes fizikai URL-kéréslimittel. A processing kliens strict response/identity/version validációt végez, status maximum20 ID-s batch, globálisan legalább 5 másodperc a státuszlekérések indítása között, egyszerre egy aktív lekéréssel. Terminális állapot nem pollol; rejtett oldal/dispose abort és stale-válasz eldobás. Hiba után kézi status-retry, processor-retry külön revision-CAS művelet, automatikus mutáció-retry nélkül. Elveszett válaszra ugyanaz a beadott revision marad. A HTTP backend, lista és original-preview szerződése nem változott. Részletes UX: [thumbnail-állapotok](../01_product/ux_flows.md#thumbnail-állapotok--implementált-2026-10-31). Valódi böngészős elfogadás még nyitott.

## Multipart képimport – tervezett szerződés, 2026-11-01

**Státusz (2026-11-02): az adatmodell, storage adapter és backend multipart service/HTTP API implementált; a frontend-illesztés2026-11-03-án az ADR-018 szerint elkészült, automatikus multipart-cleanup még nincs.** A [PoC/ADR-017](../02_architecture/adr/ADR-017-direct-multipart-poc.md) kész részek megtartását igazolta, nem teljes importot. Ez a szakasz a multipart célállapot kanonikus API-ja; az első single-PUT szakaszt nem írja visszamenőleg át. A [tartós modell](data_model.md#multipart-import-és-transfer--tervezett-2026-11-01) és [hibák](error_handling.md#multipart--tervezett-hibák-2026-11-01) együtt értelmezendők. Minden út `/api/v1` alatti.

### Biztonsági és konfigurációs alapok

- Minden alkalmazásvégpont SessionGuardot és ownerhez kötött DB-szűrést igényel; mutációnál kötelező az engedélyezett Origin is. Idegen/hiányzó import, transfer vagy szülőfájl egységes404, hibás UUID400; nincs provider-lekérdezés ownership előtt. UUIDv4 `Idempotency-Key` a lent jelzett létrehozásoknál kötelező. A nem felsorolt body/query mezők tiltottak. Credentiallel végzett JSON API-hívások, `Cache-Control: no-store`, közös safe error/request ID keret.
- Az init név/MIME/méret validációja megegyezik az első képszelettel: JPEG/PNG/WebP/GIF, pozitív egészméret, legfeljebb `MAX_UPLOAD_BYTES` és abszolút100MiB. A processor szigorúbb inputkorlátai ettől megmaradnak. A kötelező `contentSha256`64 lowercase hex; a kliens által deklarált teljesfájl-hash, amelyet confirmkor a backend streamelve újraszámol. Nem kiterjesztés- vagy ETag-alapú ellenőrzés.
- Implementált szerverkonfiguráció: `MULTIPART_PART_SIZE_BYTES=5242880` (5..16MiB, egész MiB); `MULTIPART_URL_TTL_SECONDS=120` (30..300); `MULTIPART_SESSION_TTL_SECONDS=86400` (1..24h); `MULTIPART_MAX_FILES_PER_IMPORT=50` (1..50). Az értékek központilag validáltak, a `.env.example` és Compose backend konfiguráció részei. Az import és minden gyermeke az import létrehozásakor rögzített határidővel jár le; új fájl hozzáadása nem hosszabbítja azt.
- A transzfer indulásakor rögzített részméret későbbi konfigurációváltozáskor sem változhat. `partCount=ceil(sizeBytes/partSizeBytes)`; részek1-től folytonosan, mindegyik pontosan a számított mérettel, az utolsó lehet5MiB alatti. A kliens nem kérhet saját részméretet vagy további részt. V1-ben a multipartként indított kis kép is egyetlen rész: **annak megszakítása teljes újraküldést jelent**, nem teljesült intra-file resume.
- Klienslimit: két aktív fájl, fájlonként egy rész-PUT, összesen legfeljebb két rész-PUT; importonként legfeljebb egy in-flight státuszkérés, közös minimum2s indításköz és az aktív legfeljebb két transfer körforgó frissítése; nincs külön fájlonkénti timer. Háttérben nincs polling, navigációkor abort. Ez együttműködő kliens korlátja, nem presigned URL-ekkel kikényszerített storage-concurrency garancia. Állapotolvasási hiba kézi retry-t kap; nincs korlátlan hibapolling.
- API-keretek/user/perc: import-create10, file-init60, part-sign120, resume20, complete/confirm20, cancel20, olvasás60; túllépés429+Retry-After. Maximum5 élő import/user; processzen belüli limiter nem elosztott terhelésvédelem. Provider-oldali request/connection limitek és CORS/Content-Length megkerülhetetlenség külön integrációs kapuk.

### Erőforrások és publikus mezők

Az import egy tulajdonoshoz kötött, legfeljebb50 elfogadott fájlbejegyzésből álló tartós gyűjtő. Nem bináris konténer és nem közös tranzakció minden fájlra: egyik fájl hibája nem zárja le a többit. A validáció/kvóta miatt még el nem fogadott init nem hoz létre bejegyzést; ilyen helyi sor újratöltés után újból kiválasztandó. A szerver csak az elfogadott bejegyzések számáról állíthat sikert, nem ismeretlen helyi fájlokról.

| Reprezentáció | Pontos mezők |
|---|---|
| Import | `id`, `state` (`OPEN`/`EXPIRED`), `createdAt`, `expiresAt`, `acceptedFileCount`; nincs automatikus teljes-import sikerállapot. |
| Importbejegyzés | `clientFileId`, `fileId`, `originalName`, `mimeType`, `sizeBytes`, `transfer`; a kliensazonosító UUIDv4, importon belül egyedi. |
| Transfer | `id`, `state`, `revision`, `partSizeBytes`, `partCount`, `expiresAt`, `completedBytes`, `partsObservedAt`, `parts` (`partNumber`,`sizeBytes` párok), `cleanupState`, `reservationState`, `lastErrorCode` (nullable publikus allowlist). |
| Állapotértékek | `CREATING`, `CREATE_UNKNOWN`, `OPEN`, `SEALING`, `COMPLETING`, `COMPLETE_UNKNOWN`, `STORED`, `CONFIRMING`, `SUCCEEDED`, `REJECTED`, `CANCELLED`, `EXPIRED`. |
| Takarítás / reservation | `cleanupState`: `NOT_REQUIRED`/`PENDING`/`CLEANUP_BLOCKED`/`VERIFIED`; `reservationState`: `HELD`/`CONVERTED_TO_USED`/`RELEASED`. A cleanup és az átvitel állapota külön dimenzió. |

A DTO-k nem adnak vissza storage keyt, bucketet, provider uploadId-t, ETaget, fingerprintet, ownerId-t, lease/fence-et vagy presigned URL-t. A `parts` csak storage által igazolt teljes részekből áll; `completedBytes` ezek összege, nem XHR progress és nem used-könyvelés. Az adat a `partsObservedAt` szerinti megfigyelés; korábbi snapshot nem sikerbizonyíték. CREATING/CREATE_UNKNOWN alatt nincs igazolt rész:0 és üres lista, `partsObservedAt:null`. Az importoldal beágyazott transferadata legutóbbi megfigyelés, nem fájlonkénti automatikus storage-listázás; a GET /transfers a friss részlista útja. Függő részfeltöltés részleges prefixe nem látható. Storage-kieséskor nem adható régi cache új megfigyelésként.

### Indítás és visszakeresés

| Végpont | Request | Siker / replay |
|---|---|---|
| `POST /imports` | `{}` + Idempotency-Key; nincs kliens-owner vagy határidő. |201 `{import:Import}`; azonos owner/kulcs/body replay200 ugyanazzal az id-val és deadline-nal. Nincs kvótafoglalás vagy storage-hívás. |
| `GET /imports?cursor=...&limit=20` | Limit1..50, validált ownerhez/lekérdezéshez kötött opaque keyset cursor. |200 `{items:Import[],nextCursor:string|null}`; `createdAt DESC,id DESC`, újra bejelentkezve/frissítés után is visszakereshető. Lejárt, még őrzött import is listázható. |
| `GET /imports/{importId}?cursor=...&limit=20` | Limit1..50, cursor az importhoz és ownerhez kötve. |200 `{import:Import,items:Importbejegyzés[],nextCursor:string|null}`; `ordinal ASC,id ASC`, nincs snapshotgarancia az oldalak között. |
| `POST /imports/{importId}/files` | `{clientFileId,originalName,mimeType,sizeBytes,contentSha256}` + Idempotency-Key, extra mező tiltott. |201 `{item:Importbejegyzés}` az új DB-műveletre; replay200 ugyanarra. A transfer lehet CREATING;201 nem bizonyít storage-sikert.50 elfogadott bejegyzés után409 IMPORT_FILE_LIMIT. |
| `GET /transfers/{transferId}` | Body/query nélkül. |200 `{transfer:Transfer}`; nyitott saját sessionnél teljes, adapteren belül lapozott ListParts. Terminális állapot is200, nem új foglalás. Átmeneti storage/DB hiba503, nincs részleges saját/idegen adat. |

Import-create/file-init egyező replay-je megőrzött terminális vagy lejárt rekordot is200-ként ad vissza, jogkiadás és új reservation nélkül; lejárt importba **új** file-init410. A GET importállapota a határidő alapján is EXPIRED, akkor is, ha a sweeper még nem írta át a tárolt sort. A dedupe előbb a meglévő HTTP-kulcsot ellenőrzi, annak konfliktusa nem kerülhető meg egy clientFileId-val.

A file-init egyetlen User→Import→FileObject→UploadOperation→Transfer tranzakcióban ellenőrzi a dedupét és `used+reserved+size<=limit` feltételt, majd egyszer hoz létre pending fájlt, műveletet, transfer-intentet és növeli a reservedet. Azonos clientFileId és azonos tartalom új HTTP-kulccsal is az eredeti bejegyzést adja; eltérő tartalom vagy megőrzött kulcs más payloadja409 IDEMPOTENCY_CONFLICT. A pontos fingerprint és megőrzés a multipart adatmodellben található. Az elfogadott init azonossága akkor is megmarad, ha a következő storage-lépés meghiúsul. Nem állítható rá a régi single-PUT szabály, hogy minden503 biztosan reservation nélküli rollback.

CreateMultipartUpload csak a tartós intent commitja után indulhat, egy kizárólag e transzferhez tartozó véletlen kulccsal, szerveroldali azonosító metadatával. A provider uploadId-t előbb tartósan menteni kell; rész-URL csak utána adható. A nem idempotens create SDK-hívásnál nincs vak automatikus retry. Elveszett válasz vagy crash: CREATE_UNKNOWN, ugyanazon transfer recoveryje és reservationje; pontos kulcs alapján kereshető a storage-művelet. Nem indítunk második create-ot ugyanarra a kulcsra, és nem találunk ki sikeres uploadId-t. A tartós intentet bounded recovery is feldolgozhatja, nem kizárólag elveszhető processzmemória-esemény.

### Részek aláírása, folytatás és sessionmegújítás

`POST /transfers/{transferId}/parts/{partNumber}/sign`: pontos body `{}`. Csak OPEN, még élő saját transfer, PENDING_UPLOAD fájl és a számított1..partCount rész engedett.200 `{partNumber,sizeBytes,url,headers,expiresAt}`; a backend választja a key/uploadId/részszám és pontos Content-Length értékét. A szükséges aláírt headerek a válaszban szerepelnek, böngészőből tiltott Content-Length-et a Blob alapján a browser állítja. Az URL legfeljebb120s és soha nem élhet túl a session határidején; válasz előtt ismételt állapot-/deadline-/fence-ellenőrzés szükséges. Az aláírás kiadásának abszolút határideje konzervatívan tartósan nyilvántartandó **a capability visszaadása előtt**. A signer kulcsot, méretet vagy lejáratot nem fogad el a klienstől.

A már storage-ban kész részre409 PART_ALREADY_UPLOADED; a kliens újraolvassa a státuszt. Azonos még hiányzó rész ismételt signja nem új feltöltés/foglalás és nem változtatja a geometriát; nincs idempotenciakulcs-igénye vagy bitazonos URL-garanciája. Egy késve befejeződő korábbi kérés versenye továbbra lehetséges. Közvetlen storage-hibából a kliens nem jeleníthet meg XML/providertextet vagy URL-t; bizonytalan PUT után először státuszt olvas, és csak valóban hiányzó részt küld újra. A PUT vagy Uppy storage-success jelzése nem jelent ACTIVE fájlt; a galéria csak sikeres ACTIVE confirm után frissülhet, a meglévő összevont frissítéssel.

`POST /transfers/{transferId}/resume`: `{sizeBytes,contentSha256}`.200 `{transfer:Transfer}`, ha a saját OPEN session él és az input változatlan; eltérés409 TRANSFER_SOURCE_MISMATCH. Másik fázisban409 TRANSFER_STATE_CONFLICT, lejárat után410 UPLOAD_EXPIRED. Véglegesítési bizonytalanságot státusz/recovery old fel, nem új PUT. Az endpoint nem teremt új provider uploadId-t, nem nullázza a részeket, nem foglal újra és nem hosszabbítja az importot. URL-t nem ad: a státusz alapján szükséges részek külön signolhatók.

Az auth session és a transfer session külön:401 után megáll az új sign/mutáció; a felhasználó normál login után ugyanazon ownerként folytathat az eredeti deadline-ig. Nincs új refresh-token stratégia. Korábban kiadott storage URL-t a kijelentkezés nem von vissza, ezért rövid életű és alkalmazásoldalon lezárható a publikálás. Oldalfrissítés után GET /imports és az eredeti fájl újraválasztása szükséges; méret+teljes SHA-256 igazolja az azonosságot, a név/mtime önmagában nem. URL, credential, fájltartalom és provider session-azonosság nem tárolható tartós browser storage-ban.

### Complete és confirm külön határa

`POST /transfers/{transferId}/complete`: pontos body `{}`, nincs kliens által beküldött ETag-/részlista vagy providerazonosító. A backend friss ListParts alapján ellenőrzi az összes pontos részszámot, méretet és a deklarált teljesméretet. Hiányzó/eltérő részeknél409 UPLOAD_PARTS_INCOMPLETE, OPEN marad, complete-hívás nem indul. Többlet/érvénytelen rész esetén409 TRANSFER_PARTS_INVALID és őrzött hibás lezárás; nincs tetszőleges részhalmazból épített kisebb objektum.

A backend CAS/lease/fence védelemmel SEALING-re vált, tiltja az új sign/resume-ot, teljes részlistát újraellenőriz és tartós, rendezett PartNumber+ETag+Size manifestet rögzít. Ha e második ellenőrzésnél hiányzik rész, csak még ki nem adott complete és változatlan fence/élő állapot mellett térhet vissza OPEN-be409-cel; terminális döntést nem ír felül. Már kiadott complete után nincs manifestcsere vagy ilyen visszalépés. A tárolási complete csak ebből indulhat; annak SDK-hívásai az adapterben maradnak. Az immutable, kizárólag ehhez a transferhez rendelt objektumkulcs mellett create-only complete (`If-None-Match: *`) kompatibilitását is igazolni kell a rögzített MinIO/SDK-val; nincs feltétel nélküli felülírásra visszaesés. Ezt a PoC még nem bizonyította. A böngésző **nem kap presigned Create/List/Complete/Abort jogot**, csak UploadPartot. Emiatt egy korábbi rész-URL birtokosa sem aktiválhat vagy finalizálhat önállóan.

Első siker200 `{transfer:Transfer}` STORED állapottal; ez még PENDING_UPLOAD és HELD reservation. Függő vagy ismeretlen complete202 ugyanilyen DTO-val, `Retry-After:2`, állapot COMPLETING/COMPLETE_UNKNOWN; ismételt complete ugyanazt a műveletet figyeli/egyezteti, nem hoz létre újat. STORED/CONFIRMING/SUCCEEDED replay200/202 az aktuális fázis szerint, új storage-írás és charge nélkül. A deadline vagy cancellation alatt győztes terminális döntés nem kerülhető meg késői200-zal.

A HTTP200 providerheader önmagában nem siker: az adapternek a teljes SDK-választ és a200-ba ágyazott hibát is kezelnie kell. Timeout/NoSuchUpload nem bizonyít sem sikert, sem hiányt. Recovery ugyanazon key/uploadId/manifest alapján, teljes objektumazonosság-/méret-/hash-ellenőrzéssel egyeztet. Biztosan még létező session és dokumentáltan retry-safe művelet esetén ugyanaz a manifest bounded módon ismételhető; ismeretlen kimenetelnél nincs új create/key/foglalás. ETag nem tartalomhash. Ha a storage-eredmény nem dönthető el: COMPLETE_UNKNOWN, foglalás megtartva, sem ACTIVE, sem pozitív release nem állítható.

A meglévő `POST /files/{fileId}/confirm` transport alapján dispatch-el: single-PUT marad a jelenlegi szerződésen; multipart csak a saját STORED műveletet validálhatja. A backend rögzített objektumazonossághoz kötött HEAD és legfeljebb MAX_UPLOAD_BYTES méretű,60000ms teljes határidejű streaming hash/prefix-read segítségével pontos méretet, teljes SHA-256-ot és tényleges kép-szignatúrát ellenőriz. Ez nem teljes dekódolási ígéret. A teljes fájlt nem kell memóriába gyűjteni. A régi16 bájtos validáció önmagában nem elég a multipart tartalomazonossághoz. Reader-timeout átmeneti503: nincs ACTIVE vagy reservation-release.

Confirm200: a meglévő aktív FileObject reprezentáció; egyetlen tranzakció ACTIVE/FINALIZED/SUCCEEDED állapotot, detektált MIME-ot, **egyszer** reserved→used átvezetést, upload-auditot és az adott thumbnail-verzió egyetlen tartós jobját menti. Nem vár processzorra, nem indít metadata-processort a későbbi implementáció előtt. Konkurens confirm/lost commit-response ugyanazt a végállapotot adja új könyvelés nélkül; saját ACTIVE replay storage-hívás nélkül200, soft-deleted409. Incomplete transfer409 UPLOAD_NOT_READY; folyamatban levő bounded confirm202 `{transfer:Transfer}`+Retry-After2, a sikerre a kliens ugyanazon fileId-val kérdez újra. Bizonytalan DB-commit után sem lehet új uploadot automatikusan indítani.

### Megszakítás, lejárat és késői műveletek

`POST /transfers/{transferId}/cancel`: `{}`. A User/File/Operation/Transfer tranzakció előbb visszafordíthatatlanul CANCELLED-re zár, fence-et emel és kizár minden későbbi confirm/adoptiont, majd aszinkron/bounded abort/cleanup következik.202 `{transfer:Transfer}` a függő/blocked cleanupra; ismétlés ugyanezt adja új abort-generáció vagy foglalás nélkül. Igazolt lezárás és takarítás után200 RELEASED. SUCCEEDED/ACTIVE cancel409 TRANSFER_STATE_CONFLICT; az eredeti külön lifecycle-műveletben törölhető, nem pending-aborttal. REJECTED/EXPIRED saját műveletnél cancel ugyanannak a cleanupnak a200/202 állapotát adja, az első terminális okot nem írja felül.

`now>=expiresAt` azonnal tiltja az új upload-jogot/complete-ot/pending confirmot, akkor is, ha a sweeper még nem futott; előbb tartós EXPIRED döntés, utána cleanup. Nincs automatikus határidő-hosszabbítás vagy már futó confirmnak garantált türelmi idő. Korábban sikeresen ACTIVE fájlra ez nem vonatkozik. GET továbbra200 terminális DTO, a tiltott új művelet410. Új tudatos feltöltés új file/key/transfer/receipt és új reservation; a régi, még HELD reservation közben beleszámít a kvótába.

Abort204/NoSuchUpload, URL-lejárat, XHR abort, lease-vesztés, üres ListParts vagy HEAD404 **külön-külön nem release-proof**. Régi part-PUT vagy complete később is befejeződhet; abort szükség esetén ismételhető, de az alkalmazásban már lezárt transfer nem aktiválható újra. Késői storage-siker izolált, továbbra accounted objektum/part, nem új publikált fájl. Cleanup előbb irreverzibilisen kizárja a publikálást/adoptiont, majd attempt-specifikus pozitív íráslezárási bizonyíték és a végleges objektum **valamint minden multipart maradék** igazolt hiánya/takarítása kell a reservation egyszeri levonásához. Mindkettő tartós bizonyítéka nélkül CLEANUP_BLOCKED+HELD. A jelenlegi adapter `unproven`; a dokumentáció nem ad neki új proof-képességet.

### Uppy-illesztési kapu és átmeneti single-PUT

A PoC Uppy6.3.0 `signRequest` útja közvetlen storage ListParts/Complete-ot is használ. A fenti owner-guardos JSON control plane és backend-complete ezért **nem tekinthető változtatás nélkül illeszthetőnek**. Frontend-implementáció előtt igazolni kell meglévő könyvtár támogatott publikus adapter/callback útját cookie-auth, állapotlekérdezés és backend-véglegesítés mellett. Ha a rögzített verzió ezt nem támogatja, külön kliensválasztási ADR/pontosított PoC szükséges; nincs automatikus downgrade, új Companion, saját átviteli protokoll vagy rejtett authváltás. A typed JSON üzleti API nem írja át az S3 bináris protokollt.

A termék böngészős felülete jelenleg kizárólag a régi single-PUT init/confirmot használja. Az új út külön import API alatt készülhet; a meglévő pending műveletek a saját változatlan deadline-jukig a régi úton maradnak. Egy fájlkísérlet nem vált transportot, ugyanazt az init-kulcsot nem lehet multipartként más payloadra újrahasználni. Váratlan multipart hiba esetén nincs automatikus single-PUT fallback/újrafoglalás. A későbbi cutover explicit frontend-/backend-integráció és migráció után történhet; ez a backend-szelet nem teszi meg. A kis képek teljes újraküldését a UI és a dolgozat is korlátként nevezi meg.

### Implementált belső multipart storage port – 2026-11-02

A `S3StorageAdapter` most `initiateMultipart`, `createMultipartPartAccess`, `listMultipartParts`, `completeMultipart`, `abortMultipart` metódusokat ad a `MultipartStorage`/`ObjectStorage` porton. **Belső portok**: az új MultipartService hívja őket; saját HTTP-/kvótalogikát az adapter nem tartalmaz. A hívó adja a szerveroldali eredeti kulcsot és immutable geometriát; az adapter nem ellenőriz ownert, DB-fázist, lease/fence-et vagy teljes import-deadline-t. A későbbi service-nek kell ezeket ellenőriznie és a jogkiadást tartósan nyilvántartania.

- Korlátok: JPEG/PNG/WebP/GIF a konfigurált allowlist metszetében; legfeljebb min(MAX_UPLOAD_BYTES,100MiB),5..16MiB egész-MiB részméret,1..ceil(size/partSize) részszám. Csak canonical `originals/{ownerUUID}/{fileUUID}` kulcs; a provider uploadId kontrollkarakter/whitespace nélküli, legfeljebb2048 ASCII karakter. A create szerveroldali transfer/méret/részméret metadatát állít, nem állít tartalmi validációt.
- Part URL: csak UploadPart, rögzített key/uploadId/partNumber és pontos aláírt Content-Length. A browser a Blob alapján állítja a tiltott kézi Content-Length headert; az adapter nem ad ilyet a `headers` objektumba. Az abszolút lejáratot lefelé kerekíti, legfeljebb a közös presigned TTL és300s; a cél API120s alapértékét és transfer-deadline capjét a későbbi caller választja. Késve visszatérő/le nem járt URL és10s-os teljes signer-deadline ellenőrzött. Nyers URL nem naplózódik.
- ListParts: minden oldalt egy10s-os deadline/signal fog össze; pontos Bucket/Key/UploadId, rendezett egyedi részszám, méret/ETag és előrehaladó string marker kötelező. Teljes, legfeljebb20 kész részből álló listát ad, rések megengedettek; hiányos/hurokban maradó/idegen válaszra nincs részleges siker. Az ETag átlátszatlan, nem teljesfájl-hash. Az üres lista nem closure-proof.
- Complete: előzetesen másolt, pontos teljes rendezett manifest, `If-None-Match:*`, egy SDK-kísérlet. Az adapter nem listáz újra és nem zár DB-fázist: a seal/friss storage-manifest/caller-fence továbbra service-feladat.200-as header önmagában nem siker; SDK-fault vagy hibás identity/ETag/version válasz bizonytalan kimenetel. Csak opaque ETag/optional version tér vissza, nem verifikált SHA-256 vagy ACTIVE állapot. Nincs feltétel nélküli fallback, új create, automatikus abort/adoption vagy teljesfájl-hashként kezelt multipart checksum.
- Create/Complete/Abort: külön `maxAttempts:1` write client,10s-os teljes határidő, caller abort és késői válasz eldobása. `MultipartMutationError.outcome=not-started` a dispatch előtti megszakításnál, `unknown` minden dispatch utáni hiba/timeout esetén. A sikeres abort is csak `{writeClosureEvidence:'unproven'}`. Ismételt NoSuchUpload safe hiba, nem „objektum nincs” és nem release. A create szándékosan nem idempotens: második explicit hívás új sessiont hozhat létre; a durable create-intent/dedupe a MultipartService felelőssége.

A valós MinIO create-only Complete, Content-Length/CORS, szerepkörengedélyek és hibaszemantikák integrációs ellenőrzése továbbra külön kapu; a mostani unit/valódi lokális signer nem provider-bizonyíték. A service-illesztés további két belső portot ad: `findMultipartUploads` pontos kulcsra, legfeljebb10×100-as oldal és100 saját session; `verifyMultipartObject` HEAD metadata/transfer/méret/részméret, feltételes GET, maximum100MiB-os stream SHA-256/prefix és60s közös határidő. Ezek minden SDK-hívása is az adapterben marad. A régi single-PUT és a működő alkalmazás adatútja változatlan.


### Multipart service végrehajtási határ – implementált, 2026-11-02

A fenti kilenc import/transfer út és a meglévő fájl-confirm transport-dispatch implementált. Az új JSON POST-ok pontos bodyt és application/json Content-Type-ot várnak; a meglévő confirm továbbra üres POST, JSON body nélkül. Minden mutáció Origin → Session → bounded limiter sorrendű; az olvasás Session + limiter. A limiter folyamatonként legfeljebb4096 ablakot tart, nem elosztott védelem. A complete és multipart confirm ugyanazt a20/perc keretet fogyasztja, a confirm meglévő60/perc őrével együtt.

Minden állapotváltás User→Import→File→Operation→Transfer zárolással és DB-clock újraolvasással történik; a külső I/O zárakon kívül fut. A90s lease és monoton fence a DB-publikálást védi. CREATE intent legfeljebb egyszer dispatch-elhető; elveszett válasz után csak pontos kulcs szerinti egyértelmű session adoptálható, nulla/több találat CREATE_UNKNOWN marad. Már kiadott intent discoveryje init-replay vagy transfer GET kérésre fut; intent nélküli CREATING indításához init-replay szükséges.

Complete előtt SEALING kizárja az új jogokat, majd egy friss teljes ListParts ellenőrzésből ugyanazon tranzakció sealeli a manifestet és menti a COMPLETE intentet. Lejárt, még nem sealelt lease OPEN-re visszaállítható; kiadott complete után a manifest változatlan. Bizonytalan complete-nál előbb teljes metadata/hash/signature-egyeztetés; igazolt objektum STORED-be adoptálható, ettől a korábbi I/O UNKNOWN marad, nem kap kitalált settledAt értéket. Csak hiányzó végleges objektum és azonos friss teljes manifest mellett ismételhető ugyanazon uploadId complete-ja, legfeljebb3 tartós kísérlettel. Recovery-backoff2s-tól30s-ig, a retry-budget restartkor sem nullázódik.

A recovery **kérésvezérelt** (GET transfer / complete replay / confirm replay), nincs új worker, timer vagy automatikus cleanup. A CONFIRMING lease lejárta után ugyanazon fileId confirmja folytat; ACTIVE replay receipt nélkül is200. Végső commitban friss deadline/fence és teljes hash/típusellenőrzés mellett ACTIVE+FINALIZED+SUCCEEDED+counters+audit+thumbnail-job együtt commitol/rollbackel. A thumbnail-feldolgozásra nem vár.

Cancel előbb visszafordíthatatlanul lezár és fence-et emel, utána legfeljebb az első explicit bounded abortot várja meg. Minden ilyen terminális kimenet HELD+CLEANUP_BLOCKED,202; ebben a szeletben nincs RELEASED/pozitív cleanup ág. Üres friss ListParts GET esetén a megfigyelési idő a válaszban szerepel; az importba ágyazott üres snapshot konzervatívan null lehet. A böngészős Uppy6-illesztés2026-11-03-as szerződése alább található; valós multipart/provider/restart elfogadás külön nyitott kapu.


## Uppy6 frontend és kompatibilitási adapter – 2026-11-03

Az explicit felhasználói döntés alapján az [ADR-018](../02_architecture/adr/ADR-018-uppy6-companion-bridge.md) feloldja a korábbi Uppy-illesztési kaput: a meglévő NestJS szolgál ki egy szűk Companion-kompatibilis JSON adaptert, nincs külön Companion processz vagy S3/XML-emuláció. A termék feltöltőpanelje a pinned Uppy6.3.0-t használja. A régi single-PUT API a már meglévő kísérletek kompatibilitása miatt megmarad; automatikus fallback és transportváltás nincs.

Same-origin `/api` proxy kötelező a Vite/nginx frontendből, mert a könyvtár Companion fetch hívásai same-origin cookie-kat használnak. Minden alábbi út session+owner ellenőrzött és `Sec-Fetch-Site: same-origin` fejlécet követel; eltérő, megadott Origin403. POST/DELETE a megszokott pontos OriginGuardot is használja. A GET signer így sem ad jogot cross-site kéréseknek. A régi JSON API guardjai és projekciói változatlanok, storage credential nem kerül a browserbe.

| Út `/api/v1/uppy` alatt | Végrehajtás / válasz |
|---|---|
| POST `/s3/multipart` | `{filename:transferUUID,type:mime,metadata:{}}`; csak előzetesen létrehozott saját transferhez csatlakozik, nem foglal új kvótát.200 `{key:transferUUID,uploadId:transferUUID}` OPEN-nél, függő állapot409. Mindkét mező virtuális alkalmazásazonosság, nem storage key/provider uploadId. |
| GET `/s3/multipart/{id}?key={id}` | Friss, teljes storage-részlista után200 `[{PartNumber,ETag}]`; kizárólag ez az adapter adja az Uppy számára szükséges opaque ETaget. ETag nem hash vagy capability. Nem kerül a normál JSON transfer/lista DTO-ba. Állapot/snapshot-verseny409. |
| GET `/s3/multipart/{id}/{partNumber}?key={id}` | Saját OPEN transferhez a meglévő tartós grant- és fence-védett sign;200 `{url}`. A pontos Content-Length a signature része, a browser a Blob alapján állítja; nincs kliens által választott key/uploadId. |
| POST `/s3/multipart/{id}/complete?key={id}` | Bounded `{parts:[{PartNumber,ETag}]}` kompatibilitási input, legfeljebb20 rész. A kliensmanifestet a backend eldobja; a meglévő service friss ListParts alapján sealel/véglegesít. STORED/SUCCEEDED200 `{key:id,location:frontendOrigin+'/app'}`; ez a location nem hozzáférési URL. Függő complete409 UPLOAD_NOT_READY + Retry-After2, nincs félreérthető202 library-success. Külön ACTIVE confirm kötelező. |
| DELETE `/s3/multipart/{id}?key={id}` | **Detach**,204: aktuális session/ownership ellenőrzés, nincs provider abort, állapot-/kvótaváltás. Uppy pause/destroy után a szerveres folytatás megmarad. Tudatos terminális cancel a meglévő POST `/transfers/{id}/cancel`. |

Query/body extra mező és virtuális key/ID eltérés400; hibás UUID400, idegen/hiányzó transfer404, jogosulatlan403/401; az üzleti/storage hibák a megszokott safe wrapperben térnek vissza. A meglévő userenkénti limiterkereteket használja, nem új korlátlan adatút. Siker no-store; nyers providerhiba/secret/key nincs a válaszban.

A Vue panel két globális workerrel, workerenként egy Uppy-példánnyal és egymást követő részekkel dolgozik. Az immutable szerveres partSize határozza meg a chunkokat. A könyvtár friss ListParts alapján kihagyja a kész részeket; részleges ACK-vesztésnél saját bounded hálózati retryja újraküldhet egy bizonytalan részt, ezért nulla payload-ismétlés minden hálózati fault mellett nem ígéret. Kézi pause az aktív kérést abortálja, offline/page leave szintén megállítja a helyi munkát. Nincs reconnectből induló UI-resume vagy végtelen státuszpolling. A canonical status/resume hívások sorosak, minimum2s startközzel;429 esetén a már elindított köteg közösen kivárja a Retry-After időt. Az érintett fájl legfeljebb ötször folytatódik automatikusan, ugyanazzal az import-, fájl- és átviteli azonosítóval. Ha az Uppy általános átviteli hibát jelez, a kliens a szerver státusza alapján ellenőrzi a kész részeket. Teljes átvitel esetén a meglévő véglegesítési API-val folytatja, amely megőrzi a 429 jelzését és a Retry-After értéket. A keret elfogyása után kézi folytatás kérhető. A szüneteltetés az időzített folytatást is leállítja.

Oldalfrissítéskor GET imports és explicit importválasztás, legfeljebb3 item-oldal; successful sor nem töltődik újra és önmagában nem küld galériaeseményt. Hiányos OPEN sorhoz az eredeti helyi fájl újraválasztása, méret/tényleges MIME és teljes SHA-256 → backend resume szükséges. A fájlnév/mtime önmagában nem azonosság. Teljes részlista/STORED/CONFIRMING esetén a backend véglegesíthet helyi fájl nélkül. CREATE_UNKNOWN/nem dispatch-elt init a stabil clientFileId és ellenőrzött payload replay-jével egyeztethető. File/hash/URL/credential kizárólag privát memóriában; nincs localStorage/IndexedDB/GoldenRetriever, minden Uppy logger kikapcsolva. Csak a saját fájlhoz kapott ACTIVE confirm-siker jelöl UI-sikert, és fájlonként jelzi a galériának a változást. A galéria a közeli jelzéseket összevonja. Az import gombján a szerver által már felvett fájlok száma frissül a felvétel vagy az import megnyitása után. A kis képek5MiB alatti teljesrész-retry korlátja továbbra nyitott.

### Általános fájlok a folytatható importban

A multipart import a korábbi képtípusok mellett `application/octet-stream` típusú általános fájlt fogad be. Ez tárolási osztályozás, nem tartalomtípus-azonosítás. A méret, a biztonságos név, a stabil fájlazonosító, a kvótafoglalás, a tárolt méret és a teljes SHA-256 egyezése általános fájlnál is kötelező. A képként kezdeményezett feltöltésnél a szerver továbbra is ellenőrzi a képszignatúrát. Az általános fájlhoz nincs inline előnézet vagy képfeldolgozás. A listában a típus és az ellenőrzött tárolási osztály egyaránt `application/octet-stream`.

A `video/mp4` és `video/webm` feltöltése a meglévő közvetlen S3 multipart útvonalat használja. A feltöltési korlát 100 MiB, illetve az ennél kisebb konfigurált maximum. A szerver a már létező feltételes teljes hash-olvasás közben vizsgálja a konténert. MP4 esetén a márkajelölés, a legfeljebb 1 MiB-os `moov` blokk videósávja és a médiaadat jelenléte szükséges. A `moov` a médiaadat után is következhet. WebM esetén a WebM `DocType`, a videósáv és az első Cluster fejléce a fájl első 256 KiB-jában szükséges. Az ellenőrzés a konténer és a videósáv azonosítására szolgál. A képkockák dekódolását a böngésző végzi. Hibás vagy eltérő konténer deklarált videónál `UPLOAD_VALIDATION_FAILED`, a fájl aktiválása nélkül. Az általános fájlként tárolt régi videók osztályozása megmarad. A videóhoz nem keletkezik képfeldolgozási feladat.

A `GET /files/{fileId}/download-url` csak a bejelentkezett tulajdonos aktív fájljához ad rövid életű hozzáférést. A válasz alakja a preview-url válaszával egyezik. A tároló a fájlt `application/octet-stream` és `Content-Disposition: attachment` fejléccel küldi, kódolt, biztonságos eredeti fájlnévvel. Idegen, törölt vagy még függő fájlhoz nem adható letöltési URL. A meglévő képes single-PUT init szerződése változatlan.

### Helyi kis képes tus próba

Opt-in, helyi konfigurációban az import minden új, 5 MiB-nál kisebb támogatott képe saját `tusStaged: true` átvitelt kap. A meglévő átvitelek a rögzített módjukkal folytatódnak. A 32 staging hely az importok között közös. A meglévő resume méret- és SHA-256-ellenőrzése után az alkalmazás a `POST /tus/{transferId}/prepare`, majd a tulajdonoshoz kötött szabványos `HEAD/PATCH /tus/{transferId}` útvonalat használja. A kliens az offsetet a HEAD-válaszból olvassa, és az import alapján talál vissza ugyanahhoz a fájlhoz. A böngésző nem kap tusd erőforrás-azonosítót vagy S3 rész-URL-t ehhez az átvitelhez.

A `prepare` üres JSON objektumot fogad és `200 { "ready": true }` választ ad. A `HEAD` és `PATCH` a `Tus-Resumable: 1.0.0` fejlécet használja. A `HEAD` válasz az `Upload-Length` és `Upload-Offset` fejléceket adja. A `PATCH` bináris teste `application/offset+octet-stream` típusú, ismert hosszal. Siker esetén `204` és az új `Upload-Offset`, párhuzamos vagy elavult offsetű tárolói kérésnél `409`. A mutációk a meglévő Origin-ellenőrzés és a tulajdonosonkénti limit alatt futnak.

A `POST /tus/{transferId}/complete` ellenőrzi a teljes staging fájl méretét, hashét és szignatúráját, majd a meglévő S3 part/complete útba vezeti. Az eredeti confirm véglegesíti az aktív állapotot, a kvótát, az auditot és a feldolgozási feladatot. A próba nem enged automatikus módváltást vagy foglalásfelszabadítást bizonytalan kimenet után.

Az új tus átvitel staging közben `OPEN`-ként jelenik meg, az első MinIO műveletet a sikeres staging-ellenőrzés engedélyezi. A meglévő `POST /transfers/{id}/cancel` először tartósan kizárja a folytatást és a véglegesítést. Ha az S3-létrehozás még nem volt engedélyezve, elvégzi a staging takarítását. A `PENDING` állapot és a `HELD` foglalás mellett a tulajdonos megismételheti a cancel kérést, például szolgáltatás-újraindítás után. `VERIFIED` és `RELEASED` csak igazolt takarítás után tér vissza. A korábban indult vagy már engedélyezett S3-műveleteknél a meglévő blokkolt takarítási út érvényes.

Sikeres confirm után a meglévő takarítási worker a helyi tus staging másolatot aszinkron törli. A véglegesítés válasza és a letöltés a hiteles eredetire épül. Az ellenőrzött staging-törlés helyet ad vissza a próba staging keretébe. A felhasználói kvóta értékét a staging-törlés nem módosítja.

Ha mind a 32 staging hely foglalt, az új tus-átvitel létrehozása `503 TUS_STAGING_FULL` és `Retry-After: 5` választ ad. A tranzakció visszagörgeti az új fájlt és foglalást. A panel ugyanazzal a kliensfájl-azonosítóval és idempotenciakulccsal próbálkozik újra, közös időzítővel és egyszerre legfeljebb egy kapacitáspróbával. Közben a többi fájl betöltheti a két aktív helyet. Szüneteltetés, kijelentkezés, offline állapot vagy oldalváltás megszakítja a kliensoldali várakozást. A szerveren még létre nem jött sor újratöltés után ismételt helyi kiválasztást igényel.
