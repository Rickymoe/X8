# X8: sykkelturen (kort plan, første versjon)

## Hva og hvorfor
En egen side som spilles som en film når man scroller. Turen og opplevelsen er
i sentrum. Den ender ved en kafé der sykkelen settes fra seg.

## Turen
1. Hero: kveld. En parkert sykkel, noen få hus og en gatelykt.
2. Kameraet går rundt sykkelen og nærmer seg setet.
3. Du sitter på: styret nederst i bildet, veien foran.
4. Du sykler en rolig gate med hus og lykter.
5. Kafé med varmt lys. Du kommer fram, og sykkelen står parkert utenfor.

Scroll opp spoler tilbake.

## Med og ikke med
- Med: enkle former, kveldslys, pc og mobil, korte tekster underveis.
- Ikke med i første versjon: folk, biler, lyd, ekte steder eller kartdata.
- Mislykket hvis: turen hakker, man blir svimmel, eller sykkelen ikke ligner.

## Valg av løsning
- **A. Ekte 3D med three.js (valgt av Ricky, «begynne enkelt»).** Fri kameraføring
  og lett å justere. Enklere stil enn foto.
- B. Egen tegnemotor som i spiraltrappen (X3). Ingen bibliotek, men sykkel og
  gate blir strevsomt og stivt.
- C. Ferdig video som scrollen spoler i. Mer fotorealistisk, men koster
  kreditter, er tung å laste og vanskelig å endre.

## Teknikk (mitt valg)
- Ren HTML, CSS og JavaScript uten byggesteg, mappen `Koding/X8`.
- three.js 0.188.0 (MIT) lagret lokalt i `vendor/`, ingen CDN ved visning.
- Alle 3D-former lages i kode. Ingen nedlastede modeller eller bilder.
- Scrollposisjonen (0–1) styrer én kamerabane gjennom hele filmen.
- Redusert bevegelse: fem stillbilder med tekst i stedet for kjøring.
- Uten WebGL: tittel og tekst vises uten scene.

## Overlatt til bygger
Farger, husformer, tekster, lengden på scrollen og farten.

## Ikke avklart
Navn på kaféen og tittel på siden. Plassholdere brukes til Ricky bestemmer.

## Tillegg: skilt og hodedreining (godkjent av Ricky)
Tre skilt med midlertidig tekst, annenhver side. Blikket dreier mot skiltet og
farten senkes mens man leser. Man kan i tillegg dra sidelengs for å se seg om
(±60°), og blikket går tilbake når man slipper. Samme tekst finnes som vanlig
HTML for skjermlesere og uten 3D. Redusert bevegelse viser skiltene som stillbilder.

Valg: bare automatisk (enklest, ingen frihet), bare dra (mange oppdager det
ikke), eller begge (valgt).

Endret 2026-12-28: Ricky syntes den tvungne hodedreiningen ble irriterende. Blikket er nå rett frem, skiltene står ved veikanten og vender mot syklisten, og man drar selv for å se seg om. På smale skjermer vises skiltteksten også i en boks.
