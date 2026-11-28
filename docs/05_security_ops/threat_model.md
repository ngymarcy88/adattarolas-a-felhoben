# Threat model

**Részben implementált: scrypt (ADR-014), register/login/logout/me, HttpOnly JWT-cookie (ADR-010), szerveresen ellenőrzött frontend fiókútvonal; a további termékkontrollok tervezettek.**

## Hatókör

A modell a tervezett Browser SPA, stateless NestJS API, PostgreSQL, privát MinIO/S3 és opcionális külső MI-provider közötti adatfolyamokat vizsgálja. A mitigációk célállapotok; tényleges hatásukat későbbi kód, unit teszt, configuration review és manuális verifikáció bizonyítja.

## Védendő eszközök

- felhasználói fiók és hitelesítési állapot;
- privát kép- és videóobjektum;
- ownership, lifecycle és fájlmetadata;
- `usedStorageBytes` és `reservedStorageBytes` konzisztenciája;
- raw share token és presigned capability URL;
- audit és request trace integritása;
- opcionális MI-feldolgozásra átadott kép és suggestion provenance;
- storage, database, JWT és későbbi provider secretek.

## Trust boundary-k

1. Browser ↔ Backend API.
2. Browser ↔ Object storage presigned URL-lel.
3. Backend API ↔ PostgreSQL.
4. Backend API ↔ Object storage adapteren keresztül.
5. Backend API ↔ opcionális külső MI-provider.
6. Fejlesztői környezet ↔ repository és environment secret.

## Fenyegetések és mitigációk

| ID | STRIDE | Fenyegetés | Hatás | Tervezett mitigáció | Tervezett verification |
|---|---|---|---|---|---|
| T-01 | Spoofing | Credential stuffing vagy user enumeration loginon | Fiókátvétel, email-létezés szivárgása | Jelszóhash, generic `INVALID_CREDENTIALS`, rate-limit konfiguráció, audit outcome secret nélkül | Auth unit teszt, abuse review |
| T-02 | Spoofing/Tampering | JWT lopása vagy módosítása | Jogosulatlan API-hozzáférés | Egyórás aláírt JWT `HttpOnly`, `SameSite=Lax`, production `Secure`; nincs localStorage/refresh Core-ban | Cookie/token unit teszt, browser review |
| T-03 | Tampering | CSRF state-changing cookie-auth kérésen | Upload/delete/share user nevében | `SameSite=Lax`, kötelező explicit Origin allowlist, wildcard CORS tiltás; topology változásnál ADR | Origin/CORS unit/config review |
| T-04 | Information disclosure | IDOR más user fájl-ID-jával | Privát metadata vagy objektum kiszivárgása | Minden use case-ben owner check; más user és nem létező file egységes `404 FILE_NOT_FOUND` | Negatív ownership unit teszt |
| T-05 | Information disclosure | Presigned URL logba, auditba vagy analyticsbe kerül | Ideiglenes storage-hozzáférés | URL redaction és tiltott mezők; rövid, 5 perces TTL | Log/audit fixture review |
| T-06 | Tampering/Elevation | Hamis extension/MIME vagy aktív tartalom feltöltése | Stored XSS, hibás preview | 100 MB limit, pontos allowlist, `HEAD`, bounded range magic-number validáció, unsafe inline tiltás | Validation és disposition unit teszt |
| T-07 | Denial of service | Párhuzamos init kvótatúlfoglalást okoz | Storage-kimerítés | Tranzakciós `reservedStorageBytes`, concurrency guard, per-user rate limit | Concurrent reservation unit teszt |
| T-08 | Denial/Tampering | Abandoned vagy invalid objektum orphan marad | Fizikai storage és quota drift | 15 perces pending expiry, object existence/delete ellenőrzés, retry metadata, reservation csak bizonyított cleanup után oldható | Cleanup success/failure unit teszt |
| T-09 | Tampering | Confirm retry kétszer könyvel usage-ot | Hibás kvóta, negatív reservation | Idempotens state transition és exactly-once counter transfer | Ismételt/párhuzamos confirm unit teszt |
| T-10 | Information disclosure | Share token adatbázisból vagy brute force-szal megszerezhető | Publikus file access | 32 random byte base64url token, csak SHA-256 hash, kötelező 1 óra–7 nap expiry, egységes invalid hiba | Token/hash/expiry unit teszt |
| T-11 | Information disclosure | Soft-deleted file régi share-linkje újra él restore után | Váratlan publikus hozzáférés | Soft delete törli/érvényteleníti az összes meglévő share-linket; restore után új link kell | Delete/restore/share unit teszt |
| T-12 | Repudiation | Fontos state/security műveletnek nincs nyoma | Hibakeresés és felelősség nem követhető | Append-only alap AuditEvent request ID-val és allowlistelt metadata-val | Audit event unit teszt |
| T-13 | Information disclosure | Audit/log érzékeny adatot tartalmaz | Credential, PII vagy content leak | Közös redaction; tiltott mezők; nem érzékeny resource referenciák | Secret pattern és fixture review |
| T-14 | Denial of service | Nagy lista vagy instabil lapozás | API/DB terhelés, hibás UX | Cursor pagination default 20/max 100, indexelt `createdAt + id` | Pagination unit és query review |
| T-15 | Information disclosure | MI-provider képet megtart vagy más célra használ | Privacy, licenc és vendor kockázat | MVP+ go/no-go provider retention/region/terms review; explicit user trigger; adatminimalizálás | Privacy review, provider contract evidence |
| T-16 | Elevation/Privacy | Arcfelismerés vagy érzékeny profilalkotás | Biometrikus/szenzitív károkozás | Kifejezetten tiltott scope, human-in-the-loop, output validation és provider policy | Scope/test/manual review |
| T-17 | Tampering | MI-javaslat automatikusan kanonikus adattá válik | Hibás vagy káros metadata | Külön suggestion entity; accept/edit/reject; jóváhagyás nélküli apply tiltott | AI state unit teszt |
| T-18 | Denial of service | MI-provider kiesése core hibát okoz | Alaprendszer használhatatlan | Adapter és külön MVP+ modul; `AI_UNAVAILABLE`; core use case-ek nem függnek tőle | Failure isolation unit teszt |
| T-19 | Information disclosure | Secret kerül commitba vagy AI-promptba | Credential kompromittálódás | `.gitignore`, placeholder `.env.example`, secret scan, prompt szabályok | Repo/prompt review |

## Security invariánsok

- A browser nem tárol storage credentialt.
- Presigned URL nem authorization helyettesítő; kiadás előtt backend döntés szükséges.
- `used + reserved <= limit` minden commitált állapotban.
- Nem aktív file nem kaphat új preview/download/share URL-t.
- Soft delete után korábbi share token végleg érvénytelen; restore nem reaktiválja.
- MI-provider nélkül a hat Core MVP story teljesíthető.

## Nyitott go/no-go kapuk

- Jelszóhash-primitív: ADR-014 szerint beépített scrypt, új dependency nélkül; unit tesztelt. Regisztráció: 15 kódpontos minimum, 1024 bájtos maximum, explicit szerzői döntés szerint nagybetű/számjegy/speciális karakter kötelező (nem NIST által előírt összetétel), szigorú DTO/Origin, közvetlen peer 5/60s (legfeljebb 1024 állapot), egy közös drága register/login művelet/folyamat, nincs várósor. Konzervatív lokális korlátok, nem terhelési bizonyíték. A 409 felfedheti a fiók létezését (API-tradeoff). Kompromittáltjelszó-blokklista, email-verifikáció, többprocesszes limiter/proxy-policy, terhelésmérés, audit, valós DB- és browser-elfogadás még nyitott. Login generikus hibája és hiányzó user dummy scryptje implementált; nincs teljes requestidő-azonossági állítás. JWT HS256 fix issuer/audience, UUID subject, iat/exp/TTL és public DB-user ellenőrzés implementált; cookie HttpOnly/Lax és production Secure, same-site HTTPS topológiát feltételez. Nincs refresh vagy logout utáni korábban másolt token-revokáció; ADR-010 elfogadott korlát.
- Rate-limit számértékek futtatási baseline alapján.
- Production domain/topológia változása esetén cookie/CSRF ADR felülvizsgálata.
- MI-provider régió, retention, tréningfelhasználás, DPA/licenc és költség.
- Purge worker/queue és reconciliation csak Later döntéssel.

## Review ütemezés

A threat model minden auth-, storage-, sharing-, lifecycle-, AI- vagy deployment döntésnél frissítendő. Runtime nélkül a mitigációk nem jelölhetők teljesítettnek.


## Frontend útvonalvédelmi szelet – 2026-10-19

A `/app` belépését minden védett navigációkor backend `/auth/me` igazolja; a SessionGuard változatlanul JWT- és DB-user ellenőrzést végez. A frontend csak UX-határ, nem API-jogosultság. Nincs tárolt token/login flag; a memóriabeli publikus profil navigációkor ürül, késői válasz nem írhatja felül az újabbat. Ellenőrzés alatt nincs profil-render, a név/email Vue szöveginterpolációval jelenik meg. 401 és átmeneti kiesés külön állapot. Nincs tetszőleges return URL vagy redirect-követés az API-kliensben; login mindig belső account route-ra vezet. Logout csak sikeres szerverválasz után állít UI-sikert.

A tétlen oldal profilja nincs folyamatosan újraellenőrizve; a backend következő kérését továbbra is saját guard védi. Valós böngészős cookie-kezelés, history/back és sessionlejárati UI-próba még nyitott; a unit/template bizonyíték nem helyettesíti. MFA, cross-tab auth-sync, login audit és token-revokáció nem került be. A regisztrációs UI már implementált: kliensvalidáció csak UX, a backend változatlanul autoritatív; jelszómegerősítés nem kerül requestbe, duplikált submit tiltott, elküldött kísérlet/dispose után jelszók törlődnek, késői válasz nem navigál. A 409 account-enumeration tradeoff a meglévő API-szerződésből változatlan.

## Thumbnail worker – tervezett védelem, 2026-10-29

[ADR-016](../02_architecture/adr/ADR-016-thumbnail-processing.md); nincs még implementált védelem/worker. Támadó bemenet lehet támogatott signature mögötti sérült kép, decompression bomb, extrém dimenzió/animáció, EXIF/GPS vagy decoder exploit. Explicit négyformátumos decoder-allowlist, buffer-only input, szigorú warning-policy és korlátozott frame/bytes/pixel/dimenzió/output szükséges. A külön worker cgroup és killable child a natív erőforráshatár; Promise.race/heapflag önmagában nem elég. A gyermeknek nincs secret vagy user-URL/path; Sharp/libvips codec-update/version-manifest ellenőrzés szükséges.

Forgatott képnél orientáció előbb pixelekre kerül, utána minden metadata elvész; nincs GPS/XMP log vagy feldolgozás külső image-szolgáltatónál. Az immutable candidate-ek ugyanabban a privát storage-ban vannak, kliens nem választhat kulcsot. Derived URL csak owner/ACTIVE/READY és rövid TTL után; elveszett capability a TTL-ig él.

A lease nem S3 write-fence. Külön attempt key, pontos előzetes reservation, DB-publication fence, source/hash/type és végső owner-check együtt kell. A cleanup-claim irreverzibilisen kizárja az adoptiont. Timeout, crash, HEAD404 és DELETE200 önmagában nem ad bizonyítékot a foglalás felszabadítására. A retry kerete, user-kvóta és rate limit védi a feldolgozási útvonalat. A képadat-feldolgozó csak adatbázis-eredményt menthet aktuális fence mellett, kifejezetten engedélyezett mezőkkel. Az eredmény az aktív forrás tulajdonosának elérhető. [Adatvédelmi szerződés](privacy_licensing.md).

### Implementált thumbnail-storage I/O határ – 2026-10-29

A storage adapter bounded full original-read és create-only derived-write védelme már létezik: szigorú teljes-key (sortörések nélkül),32MiB/512KiB cap, ETag/size/range,10s/caller-abort, immutable snapshot/checksum és egy SDK-write-attempt. Nem dekóder/ownership/DB-fence ellenőrzés. A derived WebP olvasási MIME fix, eredeti upload-allowlist változatlan. Távoli írás abortja/time-outja nem proof; nincs automatikus delete vagy reservation release. A unitok a command/stream és safe-error határt igazolják; valódi provider/closure/recovery külön kapu.


### Tiszta thumbnail transzformáció, 2026-10-29

Implementált: 32MiB snapshot, négy bufferdecoder allowlist, pixel/dimension/channel limitek, strict warning-kezelés, metadata-stripping, bounded statikus output, safe IPC és 15s kill/close. A szülő csak verzióazonos, hash- és WebP-header/geometria-validált outputot fogad. A decoder környezete scrubbed, stderr eldobott; nincs DB/S3-kliens vagy user URL/path input. **Nem OS-sandbox**: a child örökölt OS-user jogosultságát és hálózatát ez nem korlátozza. A 128MiB V8 heap nem natív memóriakorlát; worker cgroup512MiB/CPU/pids és OOM/restart még nyitott. Nincs automatikus/untrusted HTTP bekötés, processort hívó szolgáltatás még nem készült.


### Tartós processing service – 2026-10-30

Explicit belső service (HTTP-bekötés nélkül) minden mutációnál owner/ACTIVE/source/policy/current-fence/lease ellenőrzést végez. User-first locksorrend közös a feltöltési kvótával; a candidate-írás csak commitolt pontos R után történhet, immutable attempt-kulccsal. Párhuzamos ismétlés nem új write-jog, a winner és audit egyszeri. A publisher calleradatokat await előtt másol, storage SDK-t nem használ közvetlenül. Unknown commit/PUT/HEAD kimenet nem bizonyít hiányt vagy lezárást; nem hív DELETE-t, pozitív R megmarad. A belső source/hash/claim adatot frontendtől elfogadni tilos. Worker/OS-erőforrásvédelem/provider write-closure és valódi DB/storage együttműködés ellenőrzése nyitott.


### Thumbnail-worker futási határ – 2026-10-31

A frissen confirmált untrusted képeket a külön, ugyanazon backend image-es worker dekódolja; a HTTP API nem indít dekódert. USER node, Compose512MiB RAM/swap/1CPU/64pids,1slot és bounded child/input/output/attempt működés van konfigurálva. Ez nem teljes OS-/hálózati sandbox; a child környezetszűrése sem vonja vissza az OS-user fájl-/processzjogait. Tényleges cgroup/OOM próba még nyitott.

A generation/recovery DB-fence a storage-írást nem állítja meg; késői PUT esetén a régi R megmarad. Full-read hash/size/type/source ellenőrzés és új publicationFence kell az adoptionhöz; blokkolt candidate nem éleszthető újra. Nincs generált closure-proof vagy pozitívR-release. A shutdown előbb abortál/drainel, majd zárja az adaptert/DB-t; log csak rögzített event/code.

## Multipart control plane – tervezett, 2026-11-01

A [multipart szerződés](../03_design/api.md#multipart-képimport--tervezett-szerződés-2026-11-01) célvédelem, nem a PoC-ban igazolt termékbiztonság. Cookie-session/Origin/owner minden üzleti műveletnél, idegen/hiányzó egységes404; a kliens nem választhat keyt, uploadId-t, geometriát, kvótát vagy complete-manifestet. Csak pontos részre/méretre, rövid életű UploadPart jogot kap. Create/List/Complete/Abort kizárólag adapteren keresztüli backendművelet. MinIO CORS, pontos Content-Length kötelező aláírása és create-only complete kompatibilitása még igazolandó kapu; sikertelen támogatásra nincs gyengébb fallback. 2026-11-02: a meglévő app identity bucketre ListBucketMultipartUploads, kizárólag originals/* prefixre ListMultipartUploadParts/AbortMultipartUpload jogot kapott a minio-initben; runtime ellenőrzése nyitott; root credential nem kerül a termékbe.

- **Részcsere/eltérő fájl:** immutable geometria, friss teljes ListParts, backend által lezárt manifest, teljesfájl-SHA és signature a confirm előtt; ETag nem checksum. A client-hash nem tartalmi biztonsági szűrő, a tényleges MIME-allowlist megmarad.
- **Késői rész/complete, split-brain:** rövid grant + konzervatív kiadási nyilvántartás; DB-lease/fence csak az adoptiont védi, S3 I/O-t nem állít meg. Cancel/expiry előbb végleg kizárja a publikálást. A fizikailag később keletkezett eredmény marad foglalt cleanup-jelölt, nem látható média.
- **Dupla charge/orphan create:** tartós intent dispatch előtt; unknown nem új nem-idempotens create. Közös owner/init/clientFileId dedupe és egyszeri reservation; confirm állapot/audit/job/used együtt commitol. Ismeretlen takarítás HELD+CLEANUP_BLOCKED, nem hamis proof.
- **Jogosultság- és forgalomkorlát:** logout nem vonja vissza a presigned URL-t; új login csak ugyanazon owner/deadline mellett folytat. A két kliens-PUT és API rate limit nem storage oldali kemény concurrency-limit; rosszindulatú capability-újrafelhasználás/provider-terhelés külön go/no-go. URL/credential/providerazonosság nem tartós browser adat és nem logolható.

Az Uppy6 PoC közvetlen complete-ja nem felel meg automatikusan e control plane-nek; a támogatott kliensillesztés és meglévő cookie-auth megőrzése implementáció előtti kapu, nem új saját protokoll felhatalmazása.


2026-11-02 backend: Session/Origin/owner/állapot és short-lived part grant implementált; grant-high-watermark commitol a signer előtt, a válasz előtti fence/revision/deadline ellenőrzés eldobja a késői jogot. A verifier maximum100MiB-ot streamel60s alatt, nem teljes fájlbufferrel; a multipart session-discovery exact-key és bounded. A recovery nem módosít régi UNKNOWN I/O-t pozitív closure-ra. Explicit cancel után sincs reservation release vagy automatikus törlés. E kontrollok unit és külön DB-komponens bizonyítéka nem helyettesíti a tényleges provider/CORS/size/late-write próbát.


2026-11-03 Uppy6 bridge (ADR-018): Companion csak same-origin `/api` proxyval; minden route SessionGuard+Sec-Fetch-Site:same-origin, POST/DELETE pontos Origin-check. GET signra cross-site cookie sem elég. Virtuális transferUUID-k, sem storage key, sem provider uploadId; a részlista csak e compatibility route-on ad opaque ETaget a könyvtárnak. Friss backend manifest, ACTIVE/quota/job tranzakció változatlan. Library DELETE csak owner-ellenőrzött detach, a terminális cancel külön explicit API. Uppy minden loggere kikapcsolt, nincs Golden Retriever vagy tartós File/URL/credential; offline/elhagyás abort. Nginx API proxy nem proxyzza a MinIO bináris forgalmat. Valódi proxy-cookie/CORS/ETag és interruption vizsgálat külön elfogadási kapu, amíg nincs végrehajtva.
