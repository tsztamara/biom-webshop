# GLS élesítés – 2026.11.10.

Közös kiadási ág: `release/all-features-20261110`. A GLS, workshopok és a többi fejlesztés együtt szerepelnek a [teljes kiadásban](../release-all-features-20261110.md). Az alábbi felmérési rész a fejlesztés kezdeti állapotát is dokumentálja.

A jelenlegi díjszámítást a [v6 kiadás](../release-carrier-tariffs-20261110.md) rögzíti: az MPL eredeti díjai és a GLS új díjtáblája külön működnek. Az alábbi 2800–4400 Ft-os házhozszállítási és 1800–2500 Ft-os pontdíjak a GLS-re vonatkoznak. Az MPL házhoz 18 kg felett 4100 Ft/csomag, pont/automata/posta 1500 Ft/csomag; az eredeti MPL házhozszállítási határ 30 kg, a GLS-é 27 kg.

## Elkészült frontend

`npm start` fejlesztői konfigurációban (alapból 4200-as port; ebben a munkamenetben 4207) a pénztár három fő opciót mutat: házhozszállítás, átvételi pont és személyes átvétel. Házhozszállításnál külön választható az MPL és a GLS; a képernyőn a megadott súlysávok szerinti díj jelenik meg. A személyes átvétel meglévő működése változatlan.

A jelenlegi ügyféldíjak a kapott táblázatok szerint: házhozszállítás 0–3 kg 2 800 Ft, 4–9 kg 3 300 Ft, 10–14 kg 3 600 Ft, 15–19 kg 3 850 Ft, 20–24 kg 4 100 Ft, 25–27 kg 4 400 Ft; csomagautomata 0–5 kg 1 800 Ft, 6–30 kg 2 400 Ft; csomagpont/Postán maradó 0–5 kg 1 900 Ft, 6–30 kg 2 500 Ft. A pont- és automatás csomagok maximuma 30 kg/csomag; efölött a pénztár a várható csomagszám alapján többszörözi a szállítási díjat. A házhozszállítási tábla felső súlysávja 27 kg, ezért e fölött 27 kg-os csomaghatárral számolunk.

Az átvételi pont nézet egy közös térképen kezeli az MPL Postán maradó, MPL csomagpont, MPL automata, GLS csomagpont és GLS automata pontokat. A térkép MapLibre GL JS-alapú, OpenStreetMap rasztercsempékkel: egérrel és érintéssel húzható, nagyítható és kicsinyíthető. A találati lista 80 pontra korlátozott, a térképen 60 marker látható a böngésző teljesítménye miatt. Kiválasztás után megjelenik a szolgáltató, a ponttípus, a név, a teljes cím és az azonosító. Az MPL keresés a meglévő API-t, a GLS keresés a nyilvános magyar pontlistát használja.

Az API a rendelés mentése és a SimplePay indítása előtt a friss termékárakból és súlyokból újraszámolja a díjat, a csomagszámot és az utánvét kezelési díját. A kiválasztott pont kötelező adatait és a szolgáltató/típus összhangját is ellenőrzi.

Production konfigurációban `GLS_PREVIEW_ENABLED=true`. A GLS nem előnézeti blokkolóként, hanem rendelhető szállítási módként jelenik meg; a szerver a kliens által küldött szállítási összeget nem tekinti hitelesnek.

Külön, kosár nélküli ellenőrző nézet: `/gls-elonezet`. A pénztárban használt komponens önálló Angular-komponensként fut, ezért a GLS widget vagy custom element betöltése nem része az integrációnak.

## Felmérés

- Webshop: `src/app/pages/checkout/checkout.ts` és `.html`, `services/checkout.ts`, `models/checkout-form.ts`. A meglévő módok: személyes átvétel, MPL automata, posta/postaPont, házhozszállítás. A jelenlegi díjak és utánvét az MPL-hez tartoznak; GLS-hez nem másolhatók át.
- A helyi pénztár a terméksúlyt összegzi, majd `ceil(összsúly/korlát)` alapján becsül csomagszámot (házhoz 27 kg, pont/automata 30 kg). A pont- és automatás díj csomagonként kerül felszámításra.
- API: `/Users/takacs-szabadostamara/Documents/biom-inventory/flour-inventory-api`. `OrdersService.withCurrentPrices()` az adatbázisból frissíti az árat és súlyt, de a szállítási és utánvétdíjat jelenleg a kérésből veszi. GLS előtt ezeket szerveren kell számolni.
- `prisma/schema.prisma`: `Order.checkoutPayload Json?` már létezik. `OrdersService.saveCheckoutPayload()` nyers SQL-lel ment; az új szállítási pillanatkép ide kerülhet, induláskor új adatbázisoszlop nélkül. A valós adatbázis és generált Prisma-kliens összhangját kiadás előtt ellenőrizni kell.
- `CheckoutController.sendOrderEmails()` és a SimplePay indulási útja külön belépési pont. Mindkettőnek ugyanazt a GLS-ellenőrzést és árazást kell használnia; a mostani SimplePay-kuponjavítás külön feladat marad.
- `MailService` szállítási formázói jelenleg csak a meglévő módokat és az MPL `parcelLocker` szerkezetét ismerik. Vevői és bolti e-mail, valamint újraküldés is módosítandó.
- Admin: `/Users/takacs-szabadostamara/Documents/biom-inventory/flour-inventory-admin`. `models/order.model.ts` és `pages/orders/orders.html` jelenleg nem tartalmaz szállítási modellt/blokkot. Új, típusos szállítási adat kell az API-válaszba, névvel, GLS-azonosítóval, teljes címmel, csomagolással és díjakkal.
- Mindhárom repóban más munkák helyi módosításai vannak. Ezeket nem állítottuk vissza. Az új ágra a munkakönyvtár meglévő módosításai is átkerültek; ez nem jelent külön GLS-commitot. Az API szerveroldali díjkalkulátora ebben a kiadásban elkészült, az admin felület külön feladat.

## További, külön feladatként kezelendő integrációk

1. Ha később automatikus címkenyomtatás kell, a MyGLS szerződéses API-kapcsolata külön integrációként építendő ki.
2. Adminoldali, típusos GLS-szállítási blokk és címkenyomtatási előkészítés külön feladat.

## Csomagolás: tisztázandó döntések

Az össztömeg önmagában nem igazol csomagszámot. Például egy elképzelt 30 kg-os korlátnál három 16 kg-os, nem osztható kiszerelés három csomag; a `ceil(48/30)` kettőt adna. Ez szemléltetés, nem GLS-korlát.

Szükséges a kiszerelések tényleges szállítási súlya (a `db` egységű termékeknél is), csomagolás önsúlya, doboz-/zsákméretek, egybe csomagolhatóság, a nagy zsákok külön kezelése és a célpont szerinti korlátok. Tömeg hiányában nem szabad 0 kg-mal számolva engedélyezni GLS-t. A termékegység nem bontható fel automatikusan. Nem ismert méret vagy nem kezelhető csomagolás esetén a GLS-opció maradjon tiltott. Többcsomagos utánvét elosztásához üzleti szabály kell.

Az aktív GLS-szerződés, az engedélyezett szolgáltatások és a szerződéses háttérfeltételek továbbra is egyeztetés alatt állnak. A vásárlói díjak és a 30 kg-os pont/automata szabály ebben a kiadásban frontend- és backendoldalon is érvényesülnek.

## Kiadás és ellenőrzés

A `deploy-packages/biom-simplepay-kupon-20261016/TELEPITES.txt` és `biom-workshop-gift-cards-20261013/TELEPITES.txt` alapján a kiadás cPaneles csomagfeltöltés, API-újraindítással. Helyi változtatás nem telepít. A korábbi csomagok más funkciókat is tartalmaznak; nem használhatók vakon GLS-kiadásként. A frontend jelenleg éles API-címet használ: próbarendelés helyett mockolt teszt szükséges.

Üzemeltetés után ellenőrizendő: MPL regresszió; házhoz/pont/automata mindhárom út; rossz vagy típusidegen pont; hálózati hiba; határértékek, 27/30 kg-os és többcsomagos kosár; kupon/ingyenesség/utánvét; átutalás és SimplePay azonos végösszeg; vevői/bolti levél és újraküldés; mobil térképhasználat. MyGLS kézi próbacímke csak végleges üzleti adatokkal.

## Hivatalos források

Ellenőrizve: 2026.10.22. A [GLS magyar integrációs oldala](https://gls-group.com/HU/hu/webshop-integracio/) külön kezeli a MyGLS-t, API-t és térképet. A [nyilvános magyar pontlista](https://map.gls-hungary.com/data/deliveryPoints/hu.json) tényleges válaszán az `items`, `id`, `type`, `contact` és `location` mezők ellenőrizve. Az adatforrás súly-/méret- és szerződéses tarifát nem helyettesít. Az MPL-pontokhoz a webshop meglévő pontkereső API-ja maradt a forrás.

## Elvégzett ellenőrzések

Az összevont kiadás szabványos Angular production buildből készült. A korábbi `134` hibát a natív LMDB-cache okozta; a `npm run build:release` CI módban ezt kikapcsolja. A kézi `ngc` + esbuild fallbacket ez a kiadás már nem használja.

Az elkülönített tesztfuttatás korábbi környezetben:

```sh
NG_BUILD_MAX_WORKERS=2 npx ng test --watch=false --ts-config=tsconfig.gls.spec.json --include='src/app/components/gls-preview/gls-preview.spec.ts' --include='src/app/pages/checkout/checkout-shipping.spec.ts'
```

A `npm run test:release` a production feature kapcsolókkal 56 sikeres funkcionális frontendtesztet futtat. A közös API-kiadásban 109 sikeres teszt ellenőrzi a szállítást, SimplePayt, workshopokat, ajándékkártyákat és kuponokat.
