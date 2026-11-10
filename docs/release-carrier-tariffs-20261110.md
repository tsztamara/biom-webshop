# v6: külön MPL- és GLS-díjtábla

Ez a kiadás a teljes v5 csomag MPL-díjregresszióját javítja. A workshopok,
ajándékkártyák, admin, kuponok és a többi összevont funkció megmarad.

Az eredeti MPL-díjak hiteles forrása a webshop `503af7c` commitjában lévő
`src/app/pages/checkout/checkout.ts`. A felhasználó megerősítette, hogy
18 kg felett az MPL házhozszállítás díja 4100 Ft volt.

| MPL házhozszállítás súlya | Díj csomagonként |
| --- | ---: |
| 0–2 kg | 1950 Ft |
| 2 kg felett, 5 kg-ig | 2200 Ft |
| 5 kg felett, 10 kg-ig | 2250 Ft |
| 10 kg felett, 15 kg-ig | 2350 Ft |
| 15 kg felett, 18 kg-ig | 2450 Ft |
| 18 kg felett | 4100 Ft |

MPL átvételi pont, automata és postán maradó: az eredeti 1500 Ft/csomag.
Az MPL házhozszállítás eredeti csomaghatára 30 kg. A pont/automata esetében
a korábban kért 30 kg-os szabály marad.

A GLS díjtáblája külön marad: házhoz legfeljebb 3/9/14/19/24/27 kg-ig
2800/3300/3600/3850/4100/4400 Ft, 27 kg-os csomaghatárral.
GLS automata 5 kg-ig 1800 Ft, fölötte 2400 Ft; GLS csomagpont
5 kg-ig 1900 Ft, fölötte 2500 Ft, 30 kg-os csomaghatárral.
A jelenlegi többcsomagos díjszámítás továbbra is csomagonként számol.

A két futár kártyája külön bemeneti árat kap. A kártyákon a teljes, csomagszámmal
felszorzott ár jelenik meg akkor is, ha éppen a másik futár van kiválasztva.
A rendelési összesítő és a szerveroldali SimplePay-díj a kiválasztott futárt követi.

Ellenőrzés:

- Webshop production build sikeres; 64 frontendteszt sikeres.
- API Nest build sikeres; 156 API-teszt sikeres (154 díj-, fizetési és egyéb
  funkcionális teszt, valamint 2 kosáremlékeztető-regresszió).
- Valódi OrdersService és SimplePayService együtt tesztelve, mockolt adatbázissal
  és fizetési hálózati kéréssel: MPL/GLS, 19/27/28 kg és a teljes HUF végösszeg.
- MPL határok: 18 kg → 2450 Ft; 18,01/19/27/28/30 kg → 4100 Ft;
  30,01 kg → 2 csomag, 8200 Ft.
- Böngészőben 26 kg-nál MPL 4100 Ft, GLS 4400 Ft; a futárváltás az összesítőt
  is frissíti, a Workshopok menü megmarad.
- Éles fizetés vagy rendelés nem történt.

Telepítés: az új v6 weboldal- és API-csomag egyaránt szükséges.
A weboldal ZIP a publikus `index.html` mellé, az API ZIP az API projekt gyökerébe
kerül, majd API-újraindítás szükséges. A csomag az összevont API-forrást is menti;
az eredeti, másik helyi API-munkapéldány nincs felülírva.
