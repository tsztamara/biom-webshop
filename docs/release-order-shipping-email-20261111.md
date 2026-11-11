# Rendelési e-mailek: MPL és GLS – 2026.11.11.

Az összevont 2026.11.10. v6 kiadás API-jára épülő javítás.

A vásárlói rendelés-visszaigazolás, a BIOM rendelési értesítője és a feladásról
szóló e-mail a mentett szolgáltatóval nevezi meg a szállítási módot:
„MPL házhozszállítás”, „GLS házhozszállítás”, illetve szolgáltatónként
„csomagautomata”, „csomagpont” vagy „MPL postán maradó”.
A GLS pont neve és címe a jelenlegi `pickupPoint` mezőből olvasható;
a régi `parcelLocker.point` mező is támogatott.
Az újraküldés és a SimplePay utáni visszaigazolás a mentett rendelés adatait használja.
A személyes átvétel megnevezése változatlan. A szolgáltatóválasztás előtti
rendelések MPL-ként szerepelnek; teljesen hiányzó szállítási adatokból
nem következtetünk futárra a feladási levélben.

Módosított API-források:
- `src/mail/mail.service.ts`
- `src/orders/orders.service.ts`

Új regressziós tesztek:
- `src/mail/order-shipping.spec.ts`: 30 eset, tényleges generált levél-HTML vizsgálata.
- `src/orders/order-shipping-email.spec.ts`: 14 eset, mentett adatok átadása.

Ellenőrzés: sikeres Nest production build; 200/200 célzott API-teszt,
beleértve a tarifákat, SimplePay-t, kuponokat, workshopokat és ajándékkártyákat.
Élő levélküldés, fizetés vagy adatbázis-módosítás nem történt.
A webshop/admin build és az MPL/GLS díjtáblák nem változtak.

Az API forrásának munkapéldánya:
`/Users/takacs-szabadostamara/Documents/biom-webshop/tmp/release-all-20261110/api-source`.
Az eredeti biom-inventory API munkapéldányát nem írjuk felül.
Az új csomag és a teljes frissített forrásmentés:
`/Users/takacs-szabadostamara/Documents/biom-webshop/deploy-packages/biom-api-email-20261111-v7/`.

Telepítés: a `BIOM-API-EMAIL-20261111-v7.zip` közvetlenül az API projektmappájába
csomagolandó ki felülírással, utána a Node.js alkalmazás újraindítandó.
Az indítófájl `dist/src/main.js`; `dist/main.js` kompatibilis indító is van.
Ehhez a javításhoz nem kell webshopfájlt vagy adatbázist frissíteni.
A meglévő `.env` és `uploads/` megmarad.
