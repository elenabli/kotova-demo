// Aja: npm test  (tai: node --test)
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('./scheduler.js');

function cancel(visitId, state = S.createState()) {
  const r = S.cancelVisit(state, visitId);
  return { state: r.state, gapId: r.gapId };
}

test('peruutus luo vapautuneen ajan ja käynti merkitään perutuksi', () => {
  const { state, gapId } = cancel('a2');
  const gap = state.gaps.find((g) => g.id === gapId);
  assert.equal(gap.cleanerId, 'anna');
  assert.equal(S.fmtTime(gap.start), '10.00');
  assert.equal(state.visits.find((v) => v.id === 'a2').status, 'cancelled');
});

test('samaa käyntiä ei voi perua kahdesti', () => {
  const { state } = cancel('a2');
  assert.throws(() => S.cancelVisit(state, 'a2'), S.SchedulerError);
});

test('paras ehdotus huomioi ajomatkat ja asiakkaan aikatoiveen', () => {
  const { state, gapId } = cancel('a2');
  const best = S.suggestionsFor(state, gapId).candidates[0];
  assert.equal(best.job.customer, 'Korhonen');
  // Edellinen käynti päättyy 9.30 Kalliossa, ajo Töölöön 15 min.
  assert.equal(S.fmtTime(best.start), '9.45');
  assert.ok(best.start < 12 * 60, 'aamupäivätoive');
});

test('liian pitkä työ hylätään ja syy kerrotaan', () => {
  const { state, gapId } = cancel('a2');
  const r = S.suggestionsFor(state, gapId).rejected.find((x) => x.job.customer === 'Rautio');
  assert.match(r.reason, /Tarvitsee 4 h/);
});

test('lemmikkikotia ei ehdoteta allergiselle siivoojalle', () => {
  const { state, gapId } = cancel('h2');
  const res = S.suggestionsFor(state, gapId);
  assert.ok(!res.candidates.some((c) => c.job.pet));
  assert.match(res.rejected.find((x) => x.job.customer === 'Lindqvist').reason, /eläinallergia/);
});

test('asiakas hyväksyy: työ siirtyy kalenteriin eikä sitä ehdoteta enää', () => {
  let { state, gapId } = cancel('a2');
  state = S.sendOffer(state, gapId, 'j1').state;
  state = S.replyOffer(state, gapId, true).state;
  const filled = state.visits.find((v) => v.kind === 'filled');
  assert.equal(filled.customer, 'Korhonen');
  assert.equal(state.gaps.find((g) => g.id === gapId).status, 'filled');
  const other = S.cancelVisit(state, 'h2');
  assert.ok(!S.suggestionsFor(other.state, other.gapId).candidates.some((c) => c.job.id === 'j1'));
});

test('asiakas kieltäytyy: seuraava ehdotus nousee eikä samaa tarjota uudelleen', () => {
  let { state, gapId } = cancel('a2');
  state = S.sendOffer(state, gapId, 'j1').state;
  state = S.replyOffer(state, gapId, false).state;
  const res = S.suggestionsFor(state, gapId);
  assert.notEqual(res.candidates[0].job.id, 'j1');
  assert.ok(res.rejected.some((x) => x.job.id === 'j1' && /kieltäytyi/.test(x.reason)));
});

test('avoimen tarjouksen aikana ei voi lähettää toista', () => {
  let { state, gapId } = cancel('a2');
  state = S.sendOffer(state, gapId, 'j1').state;
  assert.throws(() => S.sendOffer(state, gapId, 'j3'), /avoin tarjous/);
});

test('samaa työtä ei tarjota kahteen aikaan yhtä aikaa', () => {
  let { state, gapId } = cancel('a2');
  state = S.sendOffer(state, gapId, 'j1').state;
  const other = S.cancelVisit(state, 'h2');
  const res = S.suggestionsFor(other.state, other.gapId);
  assert.ok(!res.candidates.some((c) => c.job.id === 'j1'));
});

test('kun mikään ei mahdu, tarjotaan seuraavan käynnin aikaistusta', () => {
  let { state, gapId } = cancel('p2');
  const res = S.suggestionsFor(state, gapId);
  assert.equal(res.candidates.length, 0);
  const f = res.fallbacks.find((x) => x.kind === 'pullForward');
  assert.equal(f.customer, 'Rantanen');
  state = S.pullForward(state, gapId).state;
  const moved = state.visits.find((v) => v.id === 'p3');
  assert.equal(S.fmtTime(moved.start), '10.15');
  assert.equal(moved.end - moved.start, 180, 'kesto säilyy');
});

test('työtä ei ehdoteta määräajan jälkeiselle päivälle', () => {
  const { state, gapId } = cancel('11a2'); // perjantai 11.12.
  const res = S.suggestionsFor(state, gapId);
  assert.ok(!res.candidates.some((c) => c.job.customer === 'Rautio'));
  assert.match(res.rejected.find((x) => x.job.customer === 'Rautio').reason, /viimeistään ke 9.12./);
});

test('eri päivien käynnit eivät vaikuta toisiinsa', () => {
  const { state, gapId } = cancel('a2'); // tiistai
  const res = S.suggestionsFor(state, gapId);
  assert.equal(S.fmtTime(res.interval.start), '9.30');
  assert.equal(S.fmtTime(res.interval.end), '13.45');
});

test('viikolla on valmiiksi yksi peruutus torstaina', () => {
  const s = S.createState();
  assert.equal(s.gaps.length, 1);
  assert.equal(s.gaps[0].date, '2026-12-10');
});

test('jokaisella asiakkaalla on oma osoite, sama asiakas samassa osoitteessa', () => {
  const s = S.createState();
  const byAddress = new Map();
  for (const x of [...s.visits, ...s.jobs]) {
    assert.ok(x.address, 'osoite puuttuu');
    const owner = byAddress.get(x.address);
    assert.ok(!owner || owner === x.customer, `${x.address}: ${owner} ja ${x.customer}`);
    byAddress.set(x.address, x.customer);
  }
});

test('siirtovaihtoehdot: oletuksena oma siivooja, ajat mahtuvat ajomatkoineen', () => {
  const s = S.createState();
  const own = S.moveOptions(s, 'a2', false);
  assert.ok(own.length > 0);
  assert.ok(own.every((o) => o.cleanerId === 'anna'));
  assert.ok(!own.some((o) => o.date === '2026-12-08' && o.start === 600), 'nykyinen aika ei ole vaihtoehto');
  const all = S.moveOptions(s, 'a2', true);
  assert.ok(all.some((o) => o.cleanerId !== 'anna'));
});

test('siirto: käynti uuteen aikaan ja vanha aika vapautuu täytettäväksi', () => {
  let s = S.createState();
  const slot = S.moveOptions(s, 'a2', false).find((o) => o.date === '2026-12-09');
  const r = S.moveVisit(s, 'a2', slot);
  s = r.state;
  const v = s.visits.find((x) => x.id === 'a2');
  assert.equal(v.date, '2026-12-09');
  assert.equal(v.end - v.start, 180, 'kesto säilyy');
  const gap = s.gaps.find((g) => g.id === r.gapId);
  assert.equal(gap.date, '2026-12-08');
  assert.equal(gap.reason, 'moved');
  assert.equal(S.suggestionsFor(s, gap.id).candidates[0].job.customer, 'Korhonen');
});

test('siirto varattuun aikaan estetään', () => {
  const s = S.createState();
  assert.throws(() => S.moveVisit(s, 'a2', { date: '2026-12-08', cleanerId: 'anna', start: 8 * 60 }), /ei ole enää vapaa/);
});

test('ajoaika on symmetrinen ja vähintään 5 min', () => {
  assert.equal(S.driveMinutes('kallio', 'toolo'), S.driveMinutes('toolo', 'kallio'));
  assert.equal(S.driveMinutes('kamppi', 'kamppi'), 5);
});
