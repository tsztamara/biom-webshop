# Meta Pixel

Pixel ID: `1799146397903551`.

A `MetaPixelService` a marketing sütik elfogadása után tölti be a Meta szkriptjét.
A Süti beállítások gombbal a hozzájárulás bármikor módosítható.
Nincs hozzájárulást megkerülő noscript képpont. Nincs automatikus speciális egyeztetés vagy automatikus eseményfelismerés.

Események:
- PageView: sikeres Angular navigáció és hozzájárulás megadása.
- AddToCart: kosárba tett variánsok, darabszám és HUF érték.
- InitiateCheckout: nem üres kosárral megnyitott pénztár.
- Purchase: sikeres rendelési API-válasz után átutalás/utánvét esetén; kártyánál a meglévő sikeres SimplePay-visszatérési logika alapján. HUF végösszeg kedvezménnyel, szállítással és kezelési díjjal.

A kártyás mérés böngészős visszatérésen alapul, nem szerveroldali fizetésigazoláson. Ha a vevő nem tér vissza, az esemény elmaradhat. Rendelésszámonként helyi duplikációvédelem és Meta eventID működik. Hirdetésblokkoló vagy hálózati hiba miatt az eseményküldés elmaradhat.

Ellenőrzés:

```sh
npm test -- --watch=false --ts-config=tsconfig.meta-pixel.spec.json --include=src/app/services/meta-pixel.spec.ts
npm run build
```

Élesítés előtt a Fogyasztó Barát rendszerben kezelt tájékoztatókban is tüntessük fel a Meta marketingcélú adatkezelését. Ezek külső rendszerből töltődnek be, nem a helyi forrásból.
Élesítés után a Meta Eseménykezelő teszteseményeiben és a böngésző hálózati paneljén ellenőrizzük:
1. Friss böngészőben és elutasítás után nincs fbevents.js vagy facebook.com/tr kérés.
2. Elfogadás után PageView, majd kosárba helyezés és pénztárindítás megjelenik.
3. Sikeres vásárláskor a Purchase helyes HUF összeget tartalmaz; frissítés nem ismétli meg.
4. Megszakított/sikertelen fizetésnél nincs Purchase.
5. Visszavonás után további webshopesemények nem kerülnek elküldésre.

A helyi módosítások önmagukban nem frissítik a biomliszt.hu éles weboldalt.
