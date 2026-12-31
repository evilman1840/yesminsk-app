const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const bundle = buildSync({
  entryPoints: ['src/plus/giftPreview.ts'], bundle: true, write: false, platform: 'node', format: 'cjs'
});
const target = {exports: {}};
new Function('module', bundle.outputFiles[0].text)(target);
const { newGiftPreview, updateGiftPreview } = target.exports;
const start = Date.UTC(2026, 11, 31, 12);
const hour = 3600000;
const end = start + 168 * hour;

test('a fresh gift starts with a full week of Plus, no owner or club privileges', () => {
  const gift = newGiftPreview(start);
  assert.equal(gift.owner, false);
  assert.equal(gift.level, 'plus');
  assert.equal(Date.parse(gift.expiresAt), end);
  const request = updateGiftPreview(gift, { op: 'notify', tier: 'club', value: true }, start);
  assert.equal(request.requested, true);
  assert.equal(request.level, 'plus');
  assert.equal(request.interest, false);
  const look = updateGiftPreview(request, { op: 'look', look: { material: 'tram', badge: true } }, start);
  const seal = updateGiftPreview(look, { op: 'look', look: { material: 'kraft', badge: true } }, start);
  assert.deepEqual(seal.look, { material: 'tram', badge: true });
  assert.deepEqual(gift, newGiftPreview(start));
});

test('a preview can hide the card and cannot boost it while hidden', () => {
  const boost = updateGiftPreview(newGiftPreview(start), { op: 'boost' }, start);
  assert.equal(Date.parse(boost.boostUntil), start + 2 * hour);
  assert.equal(updateGiftPreview(boost, {op: 'boost'}, start + hour), boost);
  const hidden = updateGiftPreview(boost, { op: 'hide', value: true }, start + hour);
  assert.equal(hidden.boostUntil, null);
  assert.equal(hidden.hidden, true);
  assert.equal(updateGiftPreview(hidden, {op: 'boost'}, start + hour), hidden);
});

test('unused placement returns, and neither a boost nor a reload extends the week', () => {
  const boost = updateGiftPreview(newGiftPreview(start), { op: 'boost' }, start);
  const again = updateGiftPreview(boost, { op: 'refresh' }, start + 2 * hour);
  assert.equal(again.boostNext, null);
  const last = updateGiftPreview(again, { op: 'boost' }, end - hour);
  assert.equal(Date.parse(last.boostUntil), end);
  assert.equal(updateGiftPreview(last, { op: 'refresh' }, end), null);
});
