# Siivoojien vuorokalenteri

Peruutukset ja siirrot hoituvat fiksusti.

**Demo:** https://elenabli.github.io/kotova-demo/

Minidemo työnjohdolle: kun asiakas peruu kotisiivouksen, siivoojan päivään jää aukko. Kalenteri ehdottaa siihen jonossa odottavaa työtä, joka mahtuu aikaan ajomatkoineen, ja vie ehdotuksen asiakkaalle hyväksyttäväksi.

Kaikki tiedot ovat kuvitteellisia. Demo ei ole yhteydessä mihinkään järjestelmään, eikä viestejä lähetetä.

## Käynnistys

Ei asennuksia eikä build-vaihetta.

- **Demo:** avaa `index.html` selaimessa.
- **Testit:** `npm test` (Node 18 tai uudempi, ei riippuvuuksia).

## Ongelma

Vakioasiakkaat muodostavat siivoojan päivän. Kun yksi heistä peruu (esimerkiksi flunssan tai matkan takia), päivään jää 1,5–3 tunnin aukko. Sen täyttäminen käsin on hidasta: työnjohdon pitää tietää, mikä jonossa oleva työ mahtuu juuri siihen väliin. Silloin on huomioitava ajomatkat, asiakkaan aikatoive ja esimerkiksi siivoojan eläinallergia. Usein aukko jää tyhjäksi. Siivooja menettää tunteja ja yritys myyntiä, ja alle viiden päivän muutokset hoidetaan puhelimessa, mikä kuormittaa asiakaspalvelua.

## Työnkulku

1. Asiakas peruu tai siirtää käynnin. Demossa muutos tehdään klikkaamalla käyntiä kalenterissa. Siirrossa näytetään oman siivoojan vapaat ajat tällä viikolla ajomatkoineen, ja tarvittaessa myös muiden siivoojien ajat.
2. Käynnin vanha aika muuttuu kalenterissa vapautuneeksi ajaksi, ja kalenterin alla näytetään kolme parasta ehdotusta. Jokaisessa ehdotuksessa näkyy aika, ajomatkat ja syyt.
3. Työnjohto lähettää ehdotuksen asiakkaalle tekstiviestinä.
4. Asiakas vastaa kyllä tai ei. Demossa vastaus simuloidaan napeilla. Kyllä-vastauksella työ siirtyy siivoojan kalenteriin.

## Poikkeustilanteet

- **Asiakas kieltäytyy:** seuraava ehdotus nousee kärkeen, eikä samaa työtä tarjota uudelleen tähän aikaan.
- **Mikään ei mahdu:** demo ehdottaa seuraavan käynnin aikaistamista tai ajan kirjaamista muuhun käyttöön, kuten laatukäyntiin, perehdytykseen tai lyhyempään päivään.
- **Siivoojalla eläinallergia:** lemmikkikotia ei ehdoteta, ja syy näkyy listassa ”Muut jonon työt”.
- **Liikaa ajoa:** työtä ei ehdoteta, jos ajoa tulisi yli tunti edestakaisin. Kilometrikorvaukset syövät muuten täytön hyödyn.
- **Päällekkäisyydet:** samaa työtä ei voi tarjota kahteen aikaan, eikä samaan aikaan voi lähettää toista tarjousta ennen vastausta.
- **Siirto varattuun aikaan:** jos valittu aika ei ole enää vapaa, siirto estetään ja vaihtoehdot päivitetään.
- **Omalla siivoojalla ei vapaata:** muiden siivoojien ajat saa näkyviin, ja ne on merkitty siivoojan nimellä.
- **Määräaika:** työtä ei ehdoteta päivälle, joka on sen määräajan jälkeen.
- **Kaksi aukkoa samana päivänä:** jokainen avoin aukko varaa oman aikansa, joten toisen aukon täyttö tai siirto ei mene sen päälle.
- **Jo käsitelty aika:** täytettyä tai muuhun käyttöön kirjattua aikaa ei voi käsitellä uudelleen.

Kokeile tiistaina: Annan klo 10 käynti (peruttu aika täyttyy), Pinjan klo 10.30 käynti (mikään ei mahdu) ja Hillan klo 11.45 käynti (eläinallergia). Torstaina odottaa valmiiksi yksi peruutus.

## Näkymät

- **Päivä:** siivoojat riveinä, aika vasemmalta oikealle. Rivillä näkyy siivoojan kotialue ja työaika. Aukon täyttäminen tapahtuu tässä näkymässä, koska tunnit ja ajomatkat näkyvät vain päivätasolla. Päivävalitsimen punainen piste kertoo täyttämättömästä ajasta.
- **Viikko:** siivoojat riveinä ja päivät ma–pe sarakkeina. Työnjohto näkee yhdellä silmäyksellä, missä aukkoja on. Päivän otsikosta pääsee kyseisen päivän päivänäkymään.
- **Varauksen tiedot** näkyvät kalenterin alla: osoite ja rappu, siivooja ja puhelin, palvelu ja avaimen haku, asiakas ja puhelin, toistuvuus, hinta ja lisätiedot. Avainkuvake kortissa kertoo, että siivooja tarvitsee avaimen (toimistolta tai avainsäilöstä).
- Kuukausinäkymää ei tehty, koska se ei auttaisi tähän tehtävään.

## Tärkeimmät valinnat

- **Kalenteri on itse tuote.** Kaikki tapahtuu siinä, ja käynnin tila näkyy suoraan kortin ulkoasusta (varattu, vapautunut, ehdotettu, täytetty). Kortissa osoite on ensisijainen tieto, koska siivooja ja työnjohto ajattelevat kohteita osoitteina. Erillistä asiakasportaalia, viestilokia tai tunnuslukuja ei ole, koska ne eivät auta täyttämään aukkoa.
- **Ehdotuksen perustelut selkokielellä** (”Ajo 15 min tänne”, ”Annan vakioasiakas”). Pisteluku jää näkyvistä, koska työnjohtaja tekee päätöksen syiden eikä numeron perusteella.
- **Pisteytys** (`scheduler.js`): täyttöaste 45, ajomatka 25, kiireellisyys 20 ja siivoojan oma vakioasiakas 10. Viimeinen tukee periaatetta, että kotiin tulee aina sama siivooja.
- **Täyttö saa käyttää myös siivoojan muuta vapaata aikaa.** Ehdotettu työ voi alkaa ennen peruttua aikaa tai jatkua sen yli, kunhan se mahtuu siivoojan vapaaseen jaksoon ajomatkoineen. Täyttöaste lasketaan perutun ajan pituudesta.
- **Logiikka erillään käyttöliittymästä.** `scheduler.js` sisältää puhtaita funktioita, jotka ottavat tilan ja palauttavat uuden. Se toimii sekä selaimessa että Nodessa, joten sen voi testata ilman selainta.
- **Ei kehyksiä eikä riippuvuuksia.** Demo avautuu suoraan tiedostosta, ja koodi on helppo lukea.

## Testaus

- `scheduler.test.js` sisältää 23 yksikkötestiä: peruutus, siirto ja siirtovaihtoehdot, ajomatkojen ja aikatoiveen huomiointi, liian pitkä työ, eläinallergia, määräaika, päivien erillisyys, hyväksyntä, kieltäytyminen, rinnakkaiset tarjoukset, aikaistus, ajoaikojen symmetria sekä katselmoinnissa löytyneet tapaukset (kaksi aukkoa samana päivänä, jo käsitellyn ajan suojaus, lisätietojen säilyminen ja osoitteiden toistettavuus).
- Käyttöliittymän kaikki polut on käyty läpi: päivän ja näkymän vaihto, peruutus, siirto (myös varattuun aikaan), ehdotus, kieltäytyminen, hyväksyntä, aikaistus, muu käyttö ja alkutilaan palautus.
- Asettelu on tarkistettu Chromella puhelimen leveydellä (390 px) ja työpöydällä: sivu ei vieri sivusuunnassa, vaan vain kalenteri vierii omassa laatikossaan.

## Rajaukset ja keskeneräiset asiat

- Demossa on yksi viikko ja neljä siivoojaa. Ehdotukset haetaan vain saman päivän aukkoon. Jatkossa työ voitaisiin ehdottaa viikon parhaaseen aukkoon kerralla. Oikeassa järjestelmässä peruutukset tulisivat asiakkaalta tai asiakaspalvelusta.
- Ajoajat on arvioitu suoraan etäisyydestä. Tuotannossa käytettäisiin reittipalvelua, esimerkiksi Google Routes- tai HSL-rajapintaa.
- Tekstiviestien lähetys ja vastausten vastaanotto (esimerkiksi SMS-palvelun webhook) puuttuvat. Demossa vastaus annetaan napeilla.
- Asiakkaan aikaistuksen hyväksyntää ei kysytä erikseen.
- Kaikilla siivoojilla on sama työaika 8.00–17.00. Oikeassa järjestelmässä työvuorot olisivat henkilökohtaisia, lounastauon pitäisi mahtua päivään, eikä työ saisi jatkua vuoron yli.
- Avaimen noutoaikaa ja siivoojien työaikasaldoja ei lasketa aikatauluun.
- Tila ei tallennu, joten sivun uudelleenlataus palauttaa alkutilan.
