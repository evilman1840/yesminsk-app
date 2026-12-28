const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');
const out = mkdtempSync(join(tmpdir(), 'gulyai-card-'));
process.on('exit', () => rmSync(out, { recursive: true, force: true }));
execFileSync(process.execPath, [
  'node_modules/typescript/bin/tsc',
  'src/announcements/cardSession.ts',
  '--outDir',
  out,
  '--module',
  'commonjs',
  '--target',
  'es2022',
  '--skipLibCheck'
]);
const { CardSession } = require(join(out, 'cardSession.js'));
test('one claim survives interrupted rendering and an overlapping mount', async () => {
  const card = new CardSession();
  let calls = 0;
  const send = async () => {
    calls++;
    return true;
  };
  assert.deepEqual(await Promise.all([card.claim(send), card.claim(send)]), [true, true]);
  assert.equal(card.start(500), 16000);
  card.pause(1500);
  card.pause(20000);
  assert.equal(card.pendingOrClaimed, true);
  assert.equal(await card.claim(send), true);
  assert.equal(card.start(25000), 15000);
  assert.equal(calls, 1);
  card.finish();
  assert.equal(await card.claim(send), false);
  assert.equal(card.pendingOrClaimed, false);
});
test('no flash after reading and no replay after another device claimed', async () => {
  const card = new CardSession();
  await card.claim(async () => true);
  card.start(0);
  card.pause(15000);
  assert.equal(await card.claim(async () => true), false);
  const other = new CardSession();
  assert.equal(await other.claim(async () => false), false);
  assert.equal(other.pendingOrClaimed, false);
});
test('opening the destination during a pending claim cancels display', async () => {
  const card = new CardSession();
  const result = card.claim(async () => true);
  card.finish();
  assert.equal(await result, false);
});
