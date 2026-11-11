# MPL/GLS jelzés a rendelési e-mailekben – 2026.11.11. v8

A v7 szállítási e-mail javítását kiegészíti a pénztárban már használt kis színes
MPL/GLS jelzéssel. A szállítási mód szövege mellett jelenik meg a vásárlói,
BIOM- és feladási értesítőben. Automatánál, csomagpontnál, postán maradónál és
házhozszállításnál is látható; személyes átvételnél nincs futárjelzés.

A jelzés e-mailbe épített, soron belül formázott HTML-szöveg: nincs külön
képbetöltés, külső URL vagy csatolmány. Az MPL három színét és a GLS kék
alapját a pénztár jelzéseivel egyezően használjuk. A szállítási mód teljes
szövege továbbra is olvasható. Ez színes szolgáltatójelzés, nem külső forrásból
betöltött hivatalos képfájl.

Módosított API-forrás: `src/mail/mail.service.ts`.
A `shippingMethodHtml` közös formázóval minden rendelési sablon ugyanazt használja.
A kiegészítő patch: `docs/api-email-carrier-badges-20261111.patch`.
A teljes előzmény és összevont API-forrás a v8 forrásmentésben van.

Ellenőrzés: sikeres Nest production build; 48/48 kapcsolódó e-mail- és
rendelésiadat-átadási teszt; 18 generált levél vizsgálata mockolt SMTP-vel;
böngészős vizuális ellenőrzés az igazi levélsablonokból készített előnézeten.
Élő levél, fizetés vagy rendelés nem keletkezett.

Telepítendő fájl:
`/Users/takacs-szabadostamara/Documents/biom-webshop/deploy-packages/biom-api-email-20261111-v8/BIOM-API-EMAIL-20261111-v8.zip`.
Az API projektmappájában kicsomagolás felülírással, majd Node.js alkalmazás
újraindítása szükséges. A webshop és az adatbázis nem igényel frissítést.
A csomag tartalmazza a v7 javításait és az összevont v6 minden API-funkcióját.

A munka továbbra is az összevont API-példányban történt:
`/Users/takacs-szabadostamara/Documents/biom-webshop/tmp/release-all-20261110/api-source`.
