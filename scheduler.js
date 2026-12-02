/*
 * Siivoojien vuorokalenteri – aikataululogiikka.
 * Puhtaita funktioita: jokainen toiminto ottaa tilan ja palauttaa uuden tilan.
 * Toimii sekä selaimessa (window.Scheduler) että Nodessa (require).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Scheduler = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY = '2026-12-08';
  const DAY_START = 8 * 60;
  const DAY_END = 17 * 60;
  const NOON = 12 * 60;
  // Kilometrikorvaukset maksetaan ajosta, joten pitkä siirtymä syö täytön hyödyn.
  // Raja koskee ajoa työhön ja siitä seuraavaan kohteeseen yhteensä.
  const MAX_DRIVE_ROUND_TRIP = 60;

  // Karkeat koordinaatit kilometreinä Helsingin keskustasta.
  const DISTRICTS = {
    kallio: { name: 'Kallio', x: 1.5, y: 2 },
    toolo: { name: 'Töölö', x: -1, y: 1.5 },
    kamppi: { name: 'Kamppi', x: -0.5, y: 0 },
    lauttasaari: { name: 'Lauttasaari', x: -3.5, y: -0.5 },
    munkkiniemi: { name: 'Munkkiniemi', x: -4, y: 3 },
    pasila: { name: 'Pasila', x: 0.5, y: 3.5 },
    arabia: { name: 'Arabianranta', x: 3, y: 4.5 },
    herttoniemi: { name: 'Herttoniemi', x: 6, y: 2.5 },
    tapiola: { name: 'Tapiola', x: -9, y: 1 },
    leppavaara: { name: 'Leppävaara', x: -8, y: 6 },
    tikkurila: { name: 'Tikkurila', x: 5, y: 13 },
  };

  // Kuvitteelliset osoitteet: oikea kadunnimi kaupunginosasta, keksitty numero.
  const STREETS = {
    kallio: ['Fleminginkatu', 'Helsinginkatu', 'Vaasankatu'],
    toolo: ['Runeberginkatu', 'Topeliuksenkatu', 'Museokatu'],
    kamppi: ['Fredrikinkatu', 'Lapinlahdenkatu', 'Malminkatu'],
    lauttasaari: ['Lauttasaarentie', 'Isokaari', 'Melkonkatu'],
    munkkiniemi: ['Munkkiniemen puistotie', 'Laajalahdentie', 'Huopalahdentie'],
    pasila: ['Ratapihantie', 'Maistraatinportti', 'Radiokatu'],
    arabia: ['Arabiankatu', 'Kaj Franckin katu', 'Hämeentie'],
    herttoniemi: ['Siilitie', 'Hiihtäjäntie', 'Linnanrakentajantie'],
    tapiola: ['Itätuulenkuja', 'Tapiolantie', 'Kauppamiehentie'],
    leppavaara: ['Leppävaarankatu', 'Hevosenkenkä', 'Säterinkatu'],
    tikkurila: ['Asematie', 'Tikkurilantie', 'Lummetie'],
  };
  /**
   * Osoitekirja: sama asiakas saa aina saman osoitteen, eri asiakkaat eri osoitteet.
   * Jokainen createState() luo oman kirjansa, joten moduulissa ei ole muuttuvaa tilaa.
   */
  function makeAddressBook() {
    const byCustomer = new Map();
    const used = new Set();
    return function addressFor(customer, district) {
      const key = customer + '|' + district;
      if (byCustomer.has(key)) return byCustomer.get(key);
      let h = 0;
      for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const street = STREETS[district][h % STREETS[district].length];
      let n = (h >>> 4) % 38 + 2;
      while (used.has(`${street} ${n}`)) n += 1;
      const address = `${street} ${n}`;
      byCustomer.set(key, address);
      used.add(address);
      return address;
    };
  }

  /** Arvioitu ajoaika minuutteina, pyöristetty 5 minuuttiin. */
  function driveMinutes(a, b) {
    if (a === b) return 5;
    const A = DISTRICTS[a];
    const B = DISTRICTS[b];
    const roadKm = Math.hypot(A.x - B.x, A.y - B.y) * 1.3;
    return Math.max(5, Math.round((6 + roadKm * 2.2) / 5) * 5);
  }

  const roundUp15 = (m) => Math.ceil(m / 15) * 15;

  const DAYS = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];

  // Muiden arkipäivien vakiokäynnit: [alku, loppu, asiakas, kaupunginosa].
  const WEEK = {
    '2026-12-07': {
      anna: [['8.00', '10.30', 'Kivelä', 'kallio'], ['11.00', '13.30', 'Aalto', 'pasila']],
      hilla: [['8.30', '11.30', 'Jokinen', 'arabia'], ['12.00', '14.00', 'Peltonen', 'kallio'], ['14.30', '16.30', 'Laaksonen', 'herttoniemi']],
      saga: [['8.00', '10.00', 'Turunen', 'lauttasaari'], ['10.45', '13.45', 'Leinonen', 'tapiola']],
      pinja: [['8.30', '11.00', 'Heino', 'tikkurila'], ['11.30', '14.00', 'Saarinen', 'tikkurila'], ['14.30', '16.00', 'Mattila', 'tikkurila']],
    },
    '2026-12-09': {
      anna: [['8.00', '11.00', 'Räsänen', 'toolo'], ['11.30', '13.00', 'Ojala', 'kamppi']],
      hilla: [['8.00', '10.30', 'Lindholm', 'pasila'], ['11.00', '13.30', 'Halonen', 'arabia'], ['14.00', '16.00', 'Kettunen', 'kallio']],
      saga: [['8.30', '11.00', 'Mustonen', 'tapiola'], ['11.45', '14.15', 'Vesterinen', 'lauttasaari'], ['14.45', '16.45', 'Sundström', 'kamppi']],
      pinja: [['8.00', '10.30', 'Pitkänen', 'tikkurila'], ['11.00', '13.00', 'Tuominen', 'tikkurila']],
    },
    '2026-12-10': {
      anna: [['8.30', '11.30', 'Laine', 'kallio'], ['12.00', '14.30', 'Seppälä', 'toolo'], ['15.00', '16.30', 'Huttunen', 'kamppi']],
      hilla: [['8.00', '10.00', 'Rantala', 'herttoniemi'], ['10.30', '13.30', 'Manninen', 'arabia'], ['14.00', '16.30', 'Koivisto', 'pasila']],
      saga: [['8.00', '11.00', 'Söderholm', 'munkkiniemi'], ['11.30', '13.30', 'Nyström', 'toolo'], ['14.15', '16.15', 'Holm', 'tapiola']],
      pinja: [['8.30', '11.30', 'Vainikainen', 'tikkurila'], ['12.00', '14.00', 'Hyvönen', 'tikkurila'], ['14.30', '16.30', 'Kemppainen', 'tikkurila']],
    },
    '2026-12-11': {
      anna: [['8.00', '10.00', 'Nurmi', 'kamppi'], ['10.30', '13.30', 'Wikström', 'toolo'], ['14.00', '16.00', 'Lahtinen', 'kallio']],
      hilla: [['8.30', '11.00', 'Ahola', 'pasila'], ['11.30', '14.30', 'Kärkkäinen', 'arabia']],
      saga: [['8.00', '10.30', 'Forsman', 'lauttasaari'], ['11.00', '13.00', 'Blomqvist', 'kamppi'], ['13.45', '16.15', 'Granström', 'tapiola']],
      pinja: [['8.00', '11.00', 'Ikonen', 'tikkurila'], ['11.30', '13.30', 'Lindroos', 'tikkurila'], ['14.00', '16.00', 'Partanen', 'tikkurila']],
    },
  };

  const CITY = { tapiola: 'Espoo', leppavaara: 'Espoo', tikkurila: 'Vantaa' };
  const KEYS = ['Avain toimistolla', 'Avainsäilö, koodi tekstiviestissä', 'Asiakas kotona'];
  const FREQ = ['Joka viikko', 'Joka toinen viikko', 'Joka toinen viikko', 'Kerran kuussa'];
  const NOTES = ['', '', 'Ovikoodi tekstiviestissä', 'Imuri ja moppi asiakkaalta', 'Kengät pois eteisessä', 'Parkkipaikka pihalla, vieraspaikka 3'];
  const HOURLY_EUR = 52;

  /** Varauksen lisätiedot (kuvitteellisia, mutta samalle asiakkaalle aina samat). */
  function bookingDetails(customer, district, minutes) {
    let h = 7;
    for (const ch of customer) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
    return {
      apartment: `${'ABC'[h % 3]} ${(h >>> 3) % 40 + 1}`,
      city: CITY[district] || 'Helsinki',
      keyAccess: KEYS[(h >>> 5) % KEYS.length],
      frequency: FREQ[(h >>> 7) % FREQ.length],
      notes: NOTES[(h >>> 9) % NOTES.length],
      customerPhone: `+358 50 555 0${String(100 + (h % 900)).padStart(3, '0')}`,
      priceEur: Math.round((minutes / 60) * HOURLY_EUR),
    };
  }

  function createState() {
    const addressFor = makeAddressBook();
    const v = (id, cleanerId, start, end, customer, district, service, date = DAY) => ({
      id, date, cleanerId, start: toMin(start), end: toMin(end), customer, district, service,
      address: addressFor(customer, district), status: 'scheduled', kind: 'regular',
      ...bookingDetails(customer, district, toMin(end) - toMin(start)),
    });
    const others = [];
    for (const [date, byCleaner] of Object.entries(WEEK)) {
      for (const [cleanerId, list] of Object.entries(byCleaner)) {
        list.forEach(([a, b, customer, district], i) => {
          others.push(v(`${date.slice(8)}${cleanerId[0]}${i + 1}`, cleanerId, a, b, customer, district, 'Ylläpitosiivous', date));
        });
      }
    }
    let s = buildState(v, others, addressFor);
    // Torstaille on jo tullut yksi peruutus, joka odottaa täyttöä.
    s = cancelVisit(s, '10s2').state;
    return s;
  }

  function buildState(v, others, addressFor) {
    return {
      seq: 1,
      cleaners: [
        { id: 'anna', name: 'Anna', fullName: 'Anna Kivinen', zone: 'kallio', phone: '+358 40 555 0101', petsOk: true },
        { id: 'hilla', name: 'Hilla', fullName: 'Hilla Ström', zone: 'pasila', phone: '+358 40 555 0102', petsOk: false },
        { id: 'saga', name: 'Saga', fullName: 'Saga Berg', zone: 'tapiola', phone: '+358 40 555 0103', petsOk: true },
        { id: 'pinja', name: 'Pinja', fullName: 'Pinja Ollila', zone: 'tikkurila', phone: '+358 40 555 0104', petsOk: true },
      ],
      visits: [
        v('a1', 'anna', '8.00', '9.30', 'Laine', 'kallio', 'Ylläpitosiivous'),
        v('a2', 'anna', '10.00', '13.00', 'Laura Virtanen', 'toolo', 'Ylläpitosiivous'),
        v('a3', 'anna', '13.45', '16.00', 'Nieminen', 'kamppi', 'Ylläpitosiivous'),
        v('h1', 'hilla', '8.30', '11.00', 'Mäkinen', 'pasila', 'Ylläpitosiivous'),
        v('h2', 'hilla', '11.45', '14.45', 'Heikkinen', 'arabia', 'Ylläpitosiivous'),
        v('h3', 'hilla', '15.15', '16.45', 'Lehtonen', 'herttoniemi', 'Ylläpitosiivous'),
        v('s1', 'saga', '8.00', '10.30', 'Salo', 'tapiola', 'Ylläpitosiivous'),
        v('s2', 'saga', '11.15', '13.15', 'Koskinen', 'leppavaara', 'Ylläpitosiivous'),
        v('s3', 'saga', '14.00', '16.30', 'Järvinen', 'munkkiniemi', 'Ylläpitosiivous'),
        v('p1', 'pinja', '8.00', '10.00', 'Ahonen', 'tikkurila', 'Ylläpitosiivous'),
        v('p2', 'pinja', '10.30', '12.00', 'Hakala', 'tikkurila', 'Ylläpitosiivous'),
        v('p3', 'pinja', '12.30', '15.30', 'Rantanen', 'tikkurila', 'Ylläpitosiivous'),
        ...others,
      ],
      // Joustavat työt, jotka odottavat sopivaa aikaa.
      jobs: [
        job(addressFor, 'j1', 'Korhonen', 'toolo', 'Ikkunanpesu', 150, 189, 'am', '2026-12-11'),
        job(addressFor, 'j2', 'Lindqvist', 'kamppi', 'Joulusiivous', 180, 165, null, '2026-12-18', 'koira'),
        job(addressFor, 'j3', 'Laine', 'kallio', 'Lisäsiivous: keittiö ja uuni', 120, 110, null, '2026-12-15', null, 'anna'),
        job(addressFor, 'j4', 'Rautio', 'lauttasaari', 'Muuttosiivous', 240, 290, null, '2026-12-09'),
        job(addressFor, 'j5', 'Salminen', 'tapiola', 'Ikkunanpesu', 120, 150, 'pm', '2026-12-12'),
        job(addressFor, 'j6', 'Kinnunen', 'pasila', 'Kertasiivous', 90, 85, 'am', '2026-12-10', 'kissa'),
        job(addressFor, 'j7', 'Vainio', 'herttoniemi', 'Ikkunanpesu', 150, 175, 'am', '2026-12-14'),
      ],
      gaps: [],
    };
  }

  function job(addressFor, id, customer, district, service, durationMin, priceEur, pref, deadline, pet, regularCleanerId) {
    return {
      id, customer, district, address: addressFor(customer, district), service, durationMin,
      ...bookingDetails(customer, district, durationMin), priceEur, frequency: 'Kertatilaus', keyAccess: 'Asiakas kotona',
      pref: pref || null, deadline, pet: pet || null, regularCleanerId: regularCleanerId || null,
      status: 'open',
    };
  }

  function toMin(hhmm) {
    const [h, m] = hhmm.split('.').map(Number);
    return h * 60 + m;
  }

  class SchedulerError extends Error {}

  const clone = (s) => JSON.parse(JSON.stringify(s));
  const findGap = (s, id) => {
    const g = s.gaps.find((x) => x.id === id);
    if (!g) throw new SchedulerError('Vapautunutta aikaa ei löytynyt.');
    return g;
  };

  /**
   * Siivoojan varatut jaksot: käynnit, odottavat tarjoukset ja muut avoimet aukot.
   * Avoin aukko varaa oman aikansa, jotta kahden peruutuksen täytöt tai siirto eivät mene
   * päällekkäin. Aukossa ei ole sijaintia (district: null), joten sen rajalla ei lasketa ajoa.
   */
  function busyItems(s, cleanerId, date, exceptGapId, exceptVisitId) {
    const items = s.visits
      .filter((v) => v.cleanerId === cleanerId && v.date === date && v.status === 'scheduled' && v.id !== exceptVisitId)
      .map((v) => ({ start: v.start, end: v.end, district: v.district, visit: v }));
    for (const g of s.gaps) {
      if (g.cleanerId !== cleanerId || g.date !== date || g.id === exceptGapId || g.status !== 'open') continue;
      if (g.offer) {
        const j = s.jobs.find((x) => x.id === g.offer.jobId);
        items.push({ start: g.offer.start, end: g.offer.start + j.durationMin, district: j.district });
      } else {
        items.push({ start: g.start, end: g.end, district: null });
      }
    }
    return items.sort((a, b) => a.start - b.start);
  }

  /** Ajo naapurijaksosta; aukon tai päivän reunalla ajoa ei ole. */
  const driveFrom = (item, district) => (item && item.district ? driveMinutes(item.district, district) : 0);
  const driveTo = (district, item) => (item && item.district ? driveMinutes(district, item.district) : 0);

  /** Siivoojan päivän vapaat jaksot naapurikäynteineen. */
  function freeIntervals(s, cleanerId, date, exceptGapId, exceptVisitId) {
    const items = busyItems(s, cleanerId, date, exceptGapId, exceptVisitId);
    const out = [];
    for (let i = 0; i <= items.length; i++) {
      const prev = items[i - 1] || null;
      const next = items[i] || null;
      const start = prev ? prev.end : DAY_START;
      const end = next ? next.start : DAY_END;
      if (end > start) out.push({ start, end, prev, next });
    }
    return out;
  }

  /** Vapaa jakso, joka osuu eniten peruttuun käyntiin. */
  function freeInterval(s, gap) {
    let best = null;
    for (const iv of freeIntervals(s, gap.cleanerId, gap.date, gap.id)) {
      const overlap = Math.min(iv.end, gap.end) - Math.max(iv.start, gap.start);
      if (overlap > 0 && (!best || overlap > best.overlap)) best = { ...iv, overlap };
    }
    return best;
  }

  /**
   * Vapaat ajat, joihin käynnin voi siirtää tällä viikolla.
   * Oletuksena vain oma siivooja; muiden siivoojien ajat erikseen pyydettäessä.
   */
  function moveOptions(s, visitId, includeOthers) {
    const v = s.visits.find((x) => x.id === visitId);
    if (!v || v.status !== 'scheduled') throw new SchedulerError('Käyntiä ei voi siirtää.');
    const dur = v.end - v.start;
    const cleanerIds = includeOthers ? s.cleaners.map((c) => c.id) : [v.cleanerId];
    const slots = [];
    for (const date of DAYS) {
      for (const cleanerId of cleanerIds) {
        for (const iv of freeIntervals(s, cleanerId, date, null, v.id)) {
          const driveIn = driveFrom(iv.prev, v.district);
          const driveOut = driveTo(v.district, iv.next);
          const earliest = roundUp15(iv.start + driveIn);
          const latest = Math.floor((iv.end - driveOut - dur) / 15) * 15;
          if (latest < earliest) continue;
          const starts = latest - earliest >= 60 ? [earliest, latest] : [earliest];
          for (const start of starts) {
            // Saman päivän aika, joka menee päällekkäin nykyisen kanssa, ei ole siirto.
            if (date === v.date && start < v.end && start + dur > v.start) continue;
            slots.push({ date, cleanerId, start, end: start + dur, ownCleaner: cleanerId === v.cleanerId });
          }
        }
      }
    }
    return slots.sort((a, b) => (a.date + String(a.start).padStart(4, '0')).localeCompare(b.date + String(b.start).padStart(4, '0')));
  }

  /** Mihin aikaan työ mahtuisi tähän väliin, tai miksi ei mahdu. */
  function placeJob(s, gap, interval, j) {
    const cleaner = s.cleaners.find((c) => c.id === gap.cleanerId);
    const driveIn = driveFrom(interval.prev, j.district);
    const driveOut = driveTo(j.district, interval.next);
    let start = roundUp15(interval.start + driveIn);
    const latestEnd = interval.end - driveOut;
    if (j.deadline < gap.date) {
      return { ok: false, reason: `Pitää tehdä viimeistään ${fmtDate(j.deadline)}` };
    }
    if (j.pet && !cleaner.petsOk) {
      return { ok: false, reason: `Kotona ${j.pet}, ${cleaner.name}lla eläinallergia` };
    }
    if (j.pref === 'pm') start = Math.max(start, NOON);
    if (j.pref === 'am' && start >= NOON) {
      return { ok: false, reason: 'Asiakas toivoo aamupäivää' };
    }
    if (start + j.durationMin > latestEnd) {
      const avail = Math.max(0, latestEnd - start);
      if (j.pref === 'pm' && roundUp15(interval.start + driveIn) + j.durationMin <= latestEnd) {
        return { ok: false, reason: 'Asiakas toivoo iltapäivää' };
      }
      return { ok: false, reason: `Tarvitsee ${fmtDur(j.durationMin)}, aikaa ajomatkojen jälkeen ${fmtDur(avail)}` };
    }
    if (driveIn + driveOut > MAX_DRIVE_ROUND_TRIP) {
      return { ok: false, reason: `Liikaa ajoa (${driveIn + driveOut} min edestakaisin)` };
    }
    return { ok: true, start, end: start + j.durationMin, driveIn, driveOut };
  }

  function daysBetween(a, b) {
    return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  }

  /**
   * Ehdotukset vapautuneeseen aikaan.
   * Pisteytys: täyttöaste 45, ajomatka 25, kiireellisyys 20, oma vakioasiakas 10.
   */
  function suggestionsFor(s, gapId) {
    const gap = findGap(s, gapId);
    const cleaner = s.cleaners.find((c) => c.id === gap.cleanerId);
    const interval = freeInterval(s, gap);
    const freed = gap.end - gap.start;
    const candidates = [];
    const rejected = [];
    if (interval) {
      for (const j of s.jobs) {
        if (j.status !== 'open') continue;
        if (gap.declined.includes(j.id)) {
          rejected.push({ job: j, reason: 'Asiakas kieltäytyi jo tästä ajasta' });
          continue;
        }
        if (s.gaps.some((g) => g.offer && g.offer.jobId === j.id)) {
          rejected.push({ job: j, reason: 'Ehdotettu jo toiseen aikaan' });
          continue;
        }
        const p = placeJob(s, gap, interval, j);
        if (!p.ok) {
          rejected.push({ job: j, reason: p.reason });
          continue;
        }
        const daysLeft = daysBetween(gap.date, j.deadline);
        const fill = Math.min(1, j.durationMin / freed);
        const drive = 1 - Math.min(1, (p.driveIn + p.driveOut) / 60);
        const urgency = daysLeft <= 3 ? 1 : daysLeft <= 7 ? 0.5 : 0;
        const own = j.regularCleanerId === cleaner.id ? 1 : 0;
        const score = Math.round(fill * 45 + drive * 25 + urgency * 20 + own * 10);
        const reasons = [
          j.durationMin >= freed
            ? 'Täyttää koko vapautuneen ajan'
            : `Täyttää ${fmtDur(j.durationMin)} vapautuneesta ${fmtDur(freed)}:sta`,
        ];
        if (p.driveIn || p.driveOut) {
          const parts = [];
          if (p.driveIn) parts.push(`${p.driveIn} min tänne`);
          if (p.driveOut) parts.push(`${p.driveOut} min seuraavaan`);
          reasons.push('Ajo ' + parts.join(', '));
        }
        if (own) reasons.push(`${cleaner.name}n vakioasiakas`);
        if (j.pref === 'am') reasons.push('Toivoo aamupäivää');
        if (j.pref === 'pm') reasons.push('Toivoo iltapäivää');
        if (urgency === 1) reasons.push(`Tehtävä viimeistään ${fmtDate(j.deadline)}`);
        if (j.pet) reasons.push(`Kotona ${j.pet}`);
        candidates.push({ job: j, start: p.start, end: p.end, score, reasons });
      }
    }
    candidates.sort((a, b) => b.score - a.score);

    const fallbacks = [];
    if (candidates.length === 0) {
      const nextVisit = interval && interval.next && interval.next.visit;
      if (nextVisit) {
        const newStart = interval.prev
          ? roundUp15(interval.prev.end + driveFrom(interval.prev, nextVisit.district))
          : Math.max(DAY_START, gap.start);
        if (newStart <= nextVisit.start - 30) {
          fallbacks.push({ kind: 'pullForward', visitId: nextVisit.id, customer: nextVisit.customer, from: nextVisit.start, to: newStart, gain: nextVisit.start - newStart });
        }
      }
      fallbacks.push({ kind: 'otherUse' });
    }
    return { gap, cleaner, interval, freed, candidates, rejected, fallbacks };
  }

  // ---- Toiminnot ----

  function cancelVisit(state, visitId) {
    const s = clone(state);
    const v = s.visits.find((x) => x.id === visitId);
    if (!v) throw new SchedulerError('Käyntiä ei löytynyt.');
    if (v.status !== 'scheduled') throw new SchedulerError('Käynti on jo peruttu.');
    v.status = 'cancelled';
    const gap = openGap(s, v, 'cancelled');
    return { state: s, gapId: gap.id };
  }

  function openGap(s, v, reason) {
    const gap = {
      id: 'g' + s.seq++, date: v.date, cleanerId: v.cleanerId, start: v.start, end: v.end,
      customer: v.customer, district: v.district, visitId: v.id, reason,
      status: 'open', offer: null, declined: [], filledVisitId: null, resolution: null,
    };
    s.gaps.push(gap);
    return gap;
  }

  /** Asiakas siirtää käynnin: käynti uuteen aikaan, vanha aika vapautuu täytettäväksi. */
  function moveVisit(state, visitId, slot) {
    const s = clone(state);
    const v = s.visits.find((x) => x.id === visitId);
    if (!v || v.status !== 'scheduled') throw new SchedulerError('Käyntiä ei voi siirtää.');
    const ok = moveOptions(s, visitId, true).some((o) =>
      o.date === slot.date && o.cleanerId === slot.cleanerId && o.start === slot.start);
    if (!ok) throw new SchedulerError('Valittu aika ei ole enää vapaa. Valitse toinen aika.');
    const gap = openGap(s, v, 'moved');
    const dur = v.end - v.start;
    v.movedNote = `siirretty, oli ${fmtDate(v.date)} ${fmtTime(v.start)}`;
    v.date = slot.date;
    v.cleanerId = slot.cleanerId;
    v.start = slot.start;
    v.end = slot.start + dur;
    return { state: s, gapId: gap.id, visit: v };
  }

  function sendOffer(state, gapId, jobId) {
    const s = clone(state);
    const gap = findGap(s, gapId);
    if (gap.status !== 'open') throw new SchedulerError('Tämä aika on jo käsitelty.');
    if (gap.offer) throw new SchedulerError('Tähän aikaan on jo avoin tarjous. Kirjaa asiakkaan vastaus ensin.');
    const c = suggestionsFor(s, gapId).candidates.find((x) => x.job.id === jobId);
    if (!c) throw new SchedulerError('Työ ei enää mahdu tähän aikaan. Ehdotukset on päivitetty.');
    gap.offer = { jobId, start: c.start };
    return { state: s };
  }

  function replyOffer(state, gapId, accepted) {
    const s = clone(state);
    const gap = findGap(s, gapId);
    if (gap.status !== 'open' || !gap.offer) throw new SchedulerError('Tähän aikaan ei ole avointa tarjousta.');
    const j = s.jobs.find((x) => x.id === gap.offer.jobId);
    if (accepted) {
      const id = 'f' + s.seq++;
      s.visits.push({
        id, date: gap.date, cleanerId: gap.cleanerId, start: gap.offer.start, end: gap.offer.start + j.durationMin,
        customer: j.customer, district: j.district, address: j.address, service: j.service,
        apartment: j.apartment, city: j.city, keyAccess: j.keyAccess, frequency: j.frequency,
        notes: [j.pet ? `Kotona ${j.pet}` : '', j.notes].filter(Boolean).join(' · '), customerPhone: j.customerPhone,
        status: 'scheduled', kind: 'filled', priceEur: j.priceEur,
      });
      j.status = 'booked';
      gap.status = 'filled';
      gap.filledVisitId = id;
    } else {
      gap.declined.push(j.id);
    }
    gap.offer = null;
    return { state: s, job: j };
  }

  function pullForward(state, gapId) {
    const s = clone(state);
    const gap = findGap(s, gapId);
    if (gap.status !== 'open') throw new SchedulerError('Tämä aika on jo käsitelty.');
    if (gap.offer) throw new SchedulerError('Tähän aikaan on avoin tarjous. Kirjaa asiakkaan vastaus ensin.');
    const f = suggestionsFor(s, gapId).fallbacks.find((x) => x.kind === 'pullForward');
    if (!f) throw new SchedulerError('Seuraavaa käyntiä ei voi aikaistaa.');
    const v = s.visits.find((x) => x.id === f.visitId);
    const dur = v.end - v.start;
    v.start = f.to;
    v.end = f.to + dur;
    v.movedNote = `aikaistettu ${fmtTime(f.from)} → ${fmtTime(f.to)}`;
    gap.status = 'resolved';
    gap.resolution = `${f.customer} aikaistettu`;
    return { state: s, fallback: f };
  }

  function markOtherUse(state, gapId) {
    const s = clone(state);
    const gap = findGap(s, gapId);
    if (gap.status !== 'open') throw new SchedulerError('Tämä aika on jo käsitelty.');
    if (gap.offer) throw new SchedulerError('Tähän aikaan on avoin tarjous. Kirjaa asiakkaan vastaus ensin.');
    gap.status = 'resolved';
    gap.resolution = 'Muu käyttö';
    return { state: s };
  }

  // ---- Muotoilu ----

  function fmtTime(m) {
    return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
  }
  function fmtDur(m) {
    const h = Math.floor(m / 60);
    const r = m % 60;
    if (h === 0) return `${r} min`;
    return r === 0 ? `${h} h` : `${h} h ${r} min`;
  }
  const WEEKDAYS = ['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'];
  function fmtDate(iso) {
    const d = new Date(iso + 'T12:00:00Z');
    return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()}.${d.getUTCMonth() + 1}.`;
  }

  return {
    DAY, DAYS, DAY_START, DAY_END, DISTRICTS, SchedulerError,
    createState, driveMinutes, suggestionsFor, moveOptions,
    cancelVisit, moveVisit, sendOffer, replyOffer, pullForward, markOtherUse,
    fmtTime, fmtDur, fmtDate,
  };
});
