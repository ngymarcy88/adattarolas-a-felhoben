# Observability: alap és célállapot

**Implementált alap: publikus API-liveness, request ID és minimális biztonságos 5xx-log. Az API 5xx-hibaaránya, a kiválasztott végpontok p95 válaszideje és a sikeres feltöltések száma mérhető. Az alábbi további metrikák és az általános requestlog tervezettek.**

A tényleges build/unit/kézi ellenőrzési eredmények a [tesztriportban](../04_quality/test_report.md) találhatók; az implementált kód önmagában nem telepítési bizonyíték.

## Cél

A későbbi rendszer legyen diagnosztizálható anélkül, hogy credentialt, capability URL-t, fájltartalmat vagy szükségtelen személyes adatot tenne naplóba vagy metrikacímkébe. Konkrét logging/metrics stack még nincs kiválasztva.

## Request ID

- Minden API-kérés kap vagy validáltan átvesz request ID-t.
- Implementált: az ID megjelenik a `X-Request-Id` response headerben és nested hibaválaszban; generikus 5xx-logban is. Általános requestlog és audit-eseményírás még nincs.
- A request ID átlátszatlan, nem tartalmaz user- vagy fájladatot.
- A kliens user-facing hibánál megjelenítheti támogatási referenciaként.

## Strukturált logmezők célállapota

A scaffold 5xx-logja csak `event`, `requestId`, `status`, `code` mezőt ad át a Nest loggernek; raw kivételt nem naplóz. Biztonságos indulási hibajelzés is van. Az alábbi további logmezők és események még tervezettek.

Engedélyezett minimum:

- timestamp;
- severity;
- event name;
- request ID;
- route template és HTTP status;
- duration;
- actor/resource átlátszatlan referencia, csak szükség esetén;
- normalizált error code;
- state transition neve;
- cleanup/AI operation outcome, raw providerüzenet nélkül.

Tiltott:

- password vagy password hash;
- JWT és cookie value;
- raw share token;
- presigned URL vagy query stringje;
- storage/database/provider credential;
- file content vagy teljes fájlnév szükségtelenül;
- raw MI input/output;
- email, token vagy file ID nagy kardinalitású metric labelként.

## Mért API-hibaarány

A backend folyamatonként 60 másodperces gyűjtési ablakban számolja a befejezett `/api/v1` válaszokat:

- `completedRequests` az összes befejezett válasz, a `/api/v1/health` és az OPTIONS kérések nélkül. A befejezés a HTTP-válasz `finish` eseménye. A megszakadt, befejezetlen válaszok és a reverse proxy saját válaszai kívül esnek a mérésen.
- `serverErrors` az ugyanebbe az ablakba tartozó 500–599 válaszok száma. A 4xx válaszok a nevezőbe tartoznak.
- `errorRate` a két számláló hányadosa 0 és 1 között. Például 1 darab 5xx négy befejezett válaszból 0,25 (25%).

Az eredmény a backend naplójában `http_request_error_rate` eseményként jelenik meg. A payload az esemény nevét és a három számot tartalmazza. Az üres ablak kimarad. Szabályos leállításkor az utolsó részablak is naplózható, a számlálók folyamat-újraindításkor nulláról indulnak. Több ablak vagy példány hibaarányához a számlálókat kell összeadni, majd újra elosztani. Az egyes ablakok arányainak egyszerű átlaga más eredményt adhat.

## Mért API-válaszidő (p95)

A backend a `GET /api/v1/files`, `GET /api/v1/storage/usage` és `GET /api/v1/files/:fileId/preview-url` 2xx válaszait méri. A mérés monoton órával az API middleware-be érkezéstől a válasz `finish` eseményéig tart. A kliens hálózati ideje, az előnézeti URL mögötti objektum átadása és a sikertelen vagy megszakadt válaszok kívül esnek ezen a mérésen. A sikertelen befejezett válaszok továbbra is szerepelnek a fenti hibaarányban.

Az `http_request_latency` naplóesemény mezői az állandó útvonalsablon (`route`), a mintaszám (`samples`), a p95 (`p95Ms`) és a 10 másodpercnél hosszabb minták száma (`overflowSamples`). A 60 másodperces ablakhoz route-onként egy milliszekundumos, korlátos hisztogram tartozik. A p95 az a legkisebb felső határ, amelyhez az ablak mintáinak legalább 95%-a tartozik. A kerekítés miatt az érték legfeljebb 1 ms-mal nagyobb az adott minta idejénél. Ha a p95 a 10 000 ms feletti tartományba esik, a `p95Ms` értéke `null`, és az esemény az overflow számlálójával jelzi a mérési határ túllépését.

A naplóban útvonalsablon szerepel, fájlazonosító és query string nélkül. A p95 folyamatonként és ablakonként értendő. Külön p95 értékek átlagából nem számítható összesített p95.

## Mért sikeres feltöltés-véglegesítések

Az `upload_confirmed_total` a sikeresen véglegesített fájlobjektumok száma az adatbázis megőrzött auditeseményei alapján. Egy fájl egyszer számít, ha az `AuditEvent` táblában `UPLOAD_CONFIRMED` eseménye van `FILE_OBJECT` erőforrástípussal. A single PUT és a folytatható feltöltés ugyanazon tranzakcióban írja ezt az eseményt, amelyik aktívvá teszi a fájlt. A függő és az elutasított feltöltés, az ismételt confirm és a Kukából visszaállítás nem növeli a számlálót. Egy korábban sikeres, később törölt fájl továbbra is szerepel benne, amíg az auditeseménye megvan.

A mérés a repó gyökeréből, a futó helyi Compose-projekt PostgreSQL-szolgáltatásán hajtható végre WSL Bashból. Ha a példány más projektnévvel, env fájllal vagy Compose-fájlokkal indult, a parancsban add meg ugyanazokat az opciókat.

```bash
docker compose exec -T postgres sh -c \
  'exec psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < scripts/measure-upload-confirmations.sql
```

A lekérdezés csak olvasható tranzakcióban fut, és egy JSON-sort ad vissza az eseménynévvel és a `confirmedUploads` egész számmal. Azonos adatbázison két mérés különbsége mutatja az időközben commitolt véglegesítéseket. Adatbázis-visszaállítás vagy az audit-előzmény törlése megszakítja az összehasonlíthatóságot.

## Tervezett metrikák

| Metrika | Típus | Címkék | Cél |
|---|---|---|---|
| `http_requests_total` | counter | route template, method, status class | Forgalom és hibaarány |
| `upload_init_total` | counter | outcome | Init siker/hiba |
| `upload_confirm_total` | counter | outcome | Confirm, validation és idempotens retry |
| `pending_uploads_expired` | gauge | nincs user label | Cleanup backlog |
| `cleanup_attempts_total` | counter | outcome, safe error category | Cleanup megbízhatóság |
| `storage_usage_bytes` | gauge | environment, nem user | Aggregált kapacitástrend; user usage nem label |
| `share_validation_total` | counter | outcome | Invalid/expired trend raw token nélkül |
| `audit_write_failures_total` | counter | safe event category | Evidence-kiesés |
| `ai_suggestions_total` | counter | outcome, provider key ha jóváhagyott | Opcionális MVP+ fallback és hibaarány |

Konkrét bucketek, thresholdok és alert szabályok csak futtatási baseline után rögzíthetők.

## Health és readiness

- Implementált publikus `GET /api/v1/health`: minimális `{"status":"ok"}`. Ez liveness: nem futtat dependency probe-ot. A Prisma induláskor nyit kapcsolatot, de későbbi PostgreSQL-/MinIO-kiesés nem feltétlenül változtatja meg a health választ.
- Nem ad hostnevet, bucketet, connection stringet vagy részletes dependency hibát.
- Későbbi belső readiness külön jelezheti PostgreSQL/MinIO elérhetőséget, de nem publikus diagnosztikai dump.
- MI-provider nem része a Core MVP readiness feltételének.

## Tervezett alert-jelöltek

- tartós 5xx/error-rate emelkedés;
- expired pending vagy cleanup retry backlog növekedése;
- reservation/usage reconciliation eltérés;
- storage/database dependency elérhetetlenség;
- audit write failure;
- auth failure hirtelen növekedése;
- opcionális MI provider failure, amely csak MVP+ alert és nem core outage.

Alert küszöbérték csak baseline, környezet és false-positive review után állítható be.

## Audit és operational log különbsége

- AuditEvent domain/security esemény és hosszabb távú bizonyíték.
- Operational log rövid távú diagnosztikai esemény.
- Ugyanaz a tiltott adat egyikbe sem kerülhet.
- Audit UI nincs Core MVP-ben; audit read endpoint sem publikus.

## Verifikáció

- Unit teszt error response és request ID propagációra.
- Unit teszt audit/log payload allowlistre.
- Célzott secret/token/URL minta keresés fixture-ökön és későbbi logmintán.
- Failure scenario ellenőrzés a runbook szerint.
- Az 5xx-hibaarány [működő környezetben mért eredménye](../04_quality/test_report.md#api-5xx-hibaarány-működő-környezetben--2026-12-08). A három fő API-művelet [p95 mérési eredménye](../04_quality/test_report.md#a-fő-api-műveletek-p95-válaszideje--2026-12-08) külön próbából származik.
- A sikeres véglegesítések [mérési eredményét](../04_quality/test_report.md#sikeres-feltöltés-véglegesítések-számlálása--2026-12-08) a single PUT és a tus próbája igazolta.
