# CloudVault – dokumentációs index

A 2026. december 17-i áttekintés alapja a [1fd936f alkalmazásverzió](https://github.com/ngymarcy88/adattarolas-a-felhoben/tree/1fd936fcc6ad4f76cfec5a82cc1b1b3cec6d348c). A korábbi mérések saját verziószámmal szerepelnek a [minőségügyi összefoglalóban](04_quality/README.md).

## Kipróbálás helyben

1. Kövesd a [README Quickstartját](../README.md). A kis képek bájtpontos folytatásához az alap Compose-fájl mellé válaszd a [tus kiegészítést](../docker-compose.tus-poc.yaml).
2. Regisztrálj külön tesztfiókot. Indíts kötegben két 5 MiB alatti PNG-t. Lassított kapcsolaton szüneteltesd a nagyobbat, frissítsd az oldalt, nyisd meg a korábbi importot, majd válaszd ki újra az eredeti fájlt. A folytatás a szerver által igazolt pozícióból indul.
3. A galériában ellenőrizd a kisképet, a képadatokat és az eredeti letöltését. A két feldolgozó külön tartós feladatot kap. A tárolás sikere mellett a feldolgozás hibája is megjelenhet. MP4 és WebM esetén a tulajdonos az eredetit játszhatja le, ha a böngésző támogatja a kodeket.
4. Figyeld meg a használt, foglalt és teljes tárhelyet. Készíts időkorlátos megosztást. Külön privát ablakban ellenőrizd a nevet, a méretet és a lejáratot, majd töltsd le a fájlt. Tulajdonosként helyezd a fájlt a Kukába, majd állítsd vissza. A Kuka megőrzi a kvótaterhelést. A 30 napon belüli visszaállítás után új megosztási link kell.

## Ellenőrzés és üzemeltetés

- [Tesztek és mérések](04_quality/README.md) · [Tesztriport](04_quality/test_report.md) · [CI-futások](https://github.com/ngymarcy88/adattarolas-a-felhoben/actions/workflows/tests.yml)
- [Buildcsomag, telepítés és verzió-visszaváltás](06_release/README.md) · [Üzemeltetési kézikönyv](05_security_ops/runbook.md) · [Metrikák](05_security_ops/observability.md)
- [Fenyegetések](05_security_ops/threat_model.md) · [Adatvédelem és licencek](05_security_ops/privacy_licensing.md)

## Követelmények és szerződések

A [terv](plan.md) és a [mérföldkövek](milestones.md) a fejlesztés céljait és történetét rögzítik. A megvalósítás ellenőrzéséhez az adott verzió tesztriportját használd.

- [API](03_design/api.md) · [Adatmodell és életciklus](03_design/data_model.md) · [Hibakezelés](03_design/error_handling.md) · [Követelmények és tesztek kapcsolata](03_design/traceability.md)
- [MI-eszközök a fejlesztésben](07_ai/ai_manifest.md) · [Feladatnapló](07_ai/prompt_log.md) · [Ellenőrzési napló](07_ai/verification_log.md)

## Termékdokumentumok

- [Termékvízió](01_product/vision.md)
- [Core MVP scope contract](01_product/scope_contract.md)
- [Capability map](01_product/capability_map.md)
- [Termékmetrikák](01_product/metrics.md)
- [Fő UX-folyamatok](01_product/ux_flows.md)

## Architektúra és döntések

- [C4 Context](02_architecture/c4_context.md)
- [C4 Container](02_architecture/c4_container.md)
- [C4 Component](02_architecture/c4_component.md)
- [Quality Attributes](02_architecture/quality_attributes.md)
- [ADR-index](02_architecture/adr/README.md)

## Kéziratarchívum

A [novemberi kézirat](thesis_draft.md), a [PDF v2](../CloudVault_szakdolgozat_draft_v2.pdf) és a [PDF v1](../CloudVault_szakdolgozat_draft_v1.pdf) korábbi munkaváltozatok. A leadási példány külön készül.
