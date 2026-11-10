# Egyesített kiadás – 2026. november 10.

Ez a v5 összevonás történeti leírása. Az MPL és GLS szétválasztott díjait
a [v6 javítás](release-carrier-tariffs-20261110.md) tartalmazza; kiadáshoz azt használd.

Kiadási ág: `release/all-features-20261110`.

## Források és az ágak összevetése

A GitHub friss lekérése után a webshop `main` és `feature/gls-shipping-preparation`
ágai egyaránt a `503af7c` commitra mutattak. Az API/admin repókban csak `main`
és `origin/main` volt, további munkafák nélkül. A frissebb fejlesztések helyi,
még nem commitolt fájlokban és korábbi kiadási/staging másolatokban szerepeltek.
A kiadás ezeket együtt rögzíti; nem különböző buildfájlok összemásolásából készült.

A webshopot nyolc workshop-, ajándékkártya- és Meta-forrásmásolattal vetettük össze.
A workshopkód megvolt, a megjelenést a production `WORKSHOPS_ENABLED=false`
kapcsoló rejtette el. A kiadásban a workshop és a GLS kapcsoló is aktív.

## Együtt megőrzött funkciók

- Workshopok menü, főoldali ajánló, részletek, jelentkezés, férőhelyek és határidő.
- Workshopfizetés, ajándékkártyák, postázás, megajándékozotti e-mail és termékkép.
- Három szállítási kategória, MPL/GLS, közös térkép és váltható listanézet.
- Súlyalapú tarifák, több csomag, magyar pénztári telefonszám-ellenőrzés.
- Szerveroldali termékár-, kupon-, szállítási díj- és SimplePay-végösszeg-számítás.
- Meta-hozzájárulás és vásárlásmérés, utánvétes és kártyás visszatérés.
- Kenyérlelke oldal és nyereményjáték API; az API modulja a korábbi munkapéldányból hiányzott.
- E-mailhez kötött kupon, kampányjogosultság és e-mailenként egyszeri kuponhasználat.
- Meglévő admin workshop-, ajándékkártya-, rendelés- és kuponkezelés.

A nyereményjáték forrása az augusztus 18-i forrásmentésből származik,
az augusztus 23-i kiadással összevetve. A kuponok kampányfeltétele és egyszeri
beváltása az augusztus 23-i kiadásból lett visszaillesztve az újabb, augusztus 26-i
e-mail-korlátozás és a jelenlegi GLS/SimplePay-számítás mellé.

## Build és ellenőrzés

A korábbi Angular-build összeomlását a natív LMDB build-cache okozta.
A `build:release` a szabványos Angular production buildet futtatja CI módban,
amely kikapcsolja ezt a cache-t. A linker, a stílusfordítás és a chunkok generálása
az Angular saját buildfolyamatában történik.

```sh
npm run build:release
npm run test:release
```

- Webshop: production build sikeres; 6 tesztfájl, 56 sikeres teszt.
- API: Nest build sikeres; 15 tesztcsomag, 109 sikeres teszt.
- Admin: Angular production build sikeres.
- Böngészőben: workshopajánló, Workshopok menü, aktuális workshop/jelentkezés,
  terméklista, kosár és MPL/GLS 2800 Ft házhozszállítás 2 kg-nál megjelenik.
- A frontendteszt ellenőrzi, hogy MPL/GLS esetén 2 kg-nál 2800 Ft, 27 kg-nál
  4400 Ft kerül a SimplePay-indítási kérésbe. Az API külön újraszámolja az összeget.
- A régi, generált tesztsablonok helyett a kiadás ellenőrzése a fenti célzott
  funkcionális teszteket futtatja. Az általános teljes tesztkészlet nincs igazolva.
- Éles vásárlás, e-mail, jelentkezés vagy adatbázis-módosítás nem történt.

## Telepítés

A `1-WEBOLDAL-WORKSHOP-GLS-20261110-v5.zip` közvetlenül az `index.html`
mappájába bontandó ki. A webshop mellett az `admin/` mappát is tartalmazza.
A meglévő `uploads/`, környezeti beállítások és más tárhelyadatok megmaradnak.

A `2-API-TELJES-20261110-v5.zip` közvetlenül az API projekt gyökerébe való.
A `dist/` mappa már kibontva szerepel benne, nincs belső `dist.zip`.
Az ismert cPanel-indítási fájl `dist/src/main.js`; a `dist/main.js` kompatibilis
indítófájlt is mellékeljük. Az API újraindítása szükséges.

A csomag tartalmazza az összevont Prisma-sémát, migrációkat és a hozzá generált
Prisma-klienst a jelenlegi tárhelyhez szükséges Linux engine-nel. A korábban
kézi SQL-lel már alkalmazott migrációkat nem szabad újra vakon futtatni.
Ha a workshopok/ajándékkártyák és a korábbi kampánykupon már telepítve vannak,
ez az összevonás nem igényel új adatbázis-módosítást.

A `FORRASOK.zip` a közös webshop-, API- és adminforrás ellenőrizhető mentése;
nem publikus webgyökérbe való. A kiadás feltöltése külön lépés, a helyi csomag
elkészítése önmagában nem módosítja az éles oldalt.

A webshop forrása a fenti kiadási ágon szerepel. Az API/admin eredeti munkapéldányát
az automatikus jóváhagyási ellenőrzés által jelzett, még nem mentett változtatások
miatt nem írtuk felül. A frissen egyesített API-forrás hiteles példánya a
`FORRASOK.zip` `api/` mappája és a helyi `tmp/release-all-20261110/api-source/`.
Egy következő API-build ebből az összevont forrásból készüljön.
