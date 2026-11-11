# Átvételi pont teljes címe a rendelési e-mailekben – 2026.11.11. v9

A v8 teljes összevont API-kiadására épül. A futárlogók és szolgáltatónevek megmaradnak.
A vásárlói, BIOM- és feladási e-mail közös formázója az átvételi pontnál kiírja:
- szolgáltató és szállítási mód;
- kiválasztott pont neve;
- pont azonosítója (ha a rendelésben szerepel);
- külön „Átvételi pont címe” felirat alatt irányítószám, település, utca és házszám.

A pont címe a rendeléskor mentett pickupPoint mezőből, illetve korábbi MPL
rendelésnél a parcelLocker.point mezőből olvasható. Nem a vásárló számlázási címe.
Az új rendelések számítási/validációs lépése eddig is kötelezővé tette a pont
azonosítóját, nevét és teljes címét mind MPL, mind GLS esetén; ezt most külön
regressziós tesztek is ellenőrzik.

Korábbi rendelésnél, ha csak azonosító maradt elmentve, az e-mail nem mutat
kitalált címet, hanem egyértelműen jelzi a hiányzó adatot. Az ilyen régi cím
ellenőrzése továbbra is szükséges feladás előtt. Külső címtárból történő
utólagos adatpótlás nem része ennek a módosításnak.

Módosított futó API-forrás: src/mail/mail.service.ts.
A két módosított teszt: src/mail/order-shipping.spec.ts és
src/shipping/shipping-calculator.spec.ts.
Ellenőrzés: sikeres production build; 17 tesztcsomag, 208/208 teszt sikeres.
Élő rendelés, fizetés, levélküldés vagy adatbázis-módosítás nem történt.

Telepítés: a BIOM-API-EMAIL-20261111-v9.zip közvetlenül az API projektmappájában
kicsomagolandó felülírással, majd az API Node.js alkalmazás újraindítandó.
A webshop és az adatbázis nem igényel frissítést; a .env és uploads/ megmarad.
A forrás és a teljes összevont API továbbra is az alábbi munkapéldányból készül:
/Users/takacs-szabadostamara/Documents/biom-webshop/tmp/release-all-20261110/api-source.
