const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
const out=mkdtempSync(join(tmpdir(),'gulyai-analytics-test-'));
process.on('exit',()=>rmSync(out,{recursive:true,force:true}));

execFileSync(process.execPath,['node_modules/typescript/bin/tsc','src/analytics/core.ts','src/analytics/inbox.ts','--outDir',out,'--module','commonjs','--target','es2022','--skipLibCheck']);
const {ActivityTracker}=require(join(out,'core.js'));
const {InboxVisit}=require(join(out,'inbox.js'));
let n=0; const uuid=()=>`00000000-0000-4000-8000-${String(++n).padStart(12,'0')}`;
function fixture(){let time=100000;const batches=[];const t=new ActivityTracker(async es=>batches.push(es),()=>time,uuid);return {t,batches,advance:ms=>time+=ms,events:()=>batches.flat()};}

function inboxFixture(t) {
  const events = [];
  const target = { closest: () => null, contains: el => el === target, getBoundingClientRect: () => ({ top: 0, left: 0, width: 375, height: 630 }) };
  let intersect, mutate, visibility, overlay = false;
  const api = {
    IntersectionObserver: class { constructor(cb) { intersect = cb; } observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { constructor(cb) { mutate = cb; } observe() {} disconnect() {} },
    document: {
      visibilityState: 'visible', elementFromPoint: () => overlay ? {} : target,
      addEventListener: (_, cb) => { visibility = cb; }, removeEventListener: () => {}
    },
    window: {
      requestAnimationFrame: cb => setTimeout(cb, 16), cancelAnimationFrame: id => clearTimeout(id),
      setTimeout: (cb, ms) => setTimeout(cb, ms), clearTimeout: id => clearTimeout(id)
    }
  };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const before = Object.fromEntries(Object.keys(api).map(k => [k, global[k]]));
  Object.assign(global, api);
  t.after(() => Object.assign(global, before));
  return {
    events, target, tick: ms => t.mock.timers.tick(ms),
    visit: () => new InboxVisit((event, props) => { events.push([event, props]); return true; }),
    threshold: ratio => intersect([{ target, isIntersecting: ratio > 0, intersectionRatio: ratio }]),
    cover: value => { overlay = value; mutate(); },
    hide: value => { api.document.visibilityState = value ? 'hidden' : 'visible'; visibility(); }
  };
}

test('inbox counts a visible visit even when empty, once per entry including re-entry', t => {
  const f = inboxFixture(t);
  const visit = f.visit();
  const stop = visit.start(f.target);
  f.cover(true);
  f.tick(100);
  assert.equal(f.events.length, 0);
  f.cover(false);
  stop();
  const cleanup = visit.start(f.target); // React StrictMode
  f.tick(100);
  cleanup();
  const leave = f.visit().start(f.target);
  f.tick(100);
  leave();
  assert.deepEqual(f.events.map(([name]) => name), ['gulyai_inbox_viewed', 'gulyai_inbox_viewed']);
});

test('inbox requires 500 continuous ms at 60%, resets on cover or background and never sends the local key', t => {
  const f = inboxFixture(t);
  const visit = f.visit();
  const unregister = visit.register(f.target, 87654);
  const leave = visit.start(f.target);
  f.threshold(0.59);
  f.tick(600);
  for (const hide of [f.hide, f.cover, blocked => f.threshold(blocked ? 0.59 : 0.6)]) {
    f.threshold(0.6);
    f.tick(499);
    hide(true);
    f.tick(600);
    hide(false);
    assert.equal(f.events.length, 1);
  }
  f.tick(500);
  unregister();
  visit.register(f.target, 87654);
  f.threshold(1);
  f.tick(600);
  assert.deepEqual(f.events, [
    ['gulyai_inbox_viewed', { screen: 'people' }],
    ['gulyai_inbox_card_seen', { screen: 'people' }]
  ]);
  leave();
});

test('removed cards and callbacks queued before leaving the inbox cannot count as views', t => {
  const f = inboxFixture(t);
  const visit = f.visit();
  const leave = visit.start(f.target);
  const unregister = visit.register(f.target, 1);
  f.threshold(1);
  f.tick(300);
  unregister();
  f.tick(300);
  visit.register(f.target, 2);
  f.threshold(1);
  leave();
  f.threshold(1);
  f.tick(600);
  assert.deepEqual(f.events, [['gulyai_inbox_viewed', { screen: 'people' }]]);
});
test('disabled analytics sends nothing',async()=>{const f=fixture();f.t.click('profile_save');f.advance(10000);await f.t.flush();assert.equal(f.events().length,0);});
test('attributes active time to old tab and excludes idle/background',async()=>{const f=fixture();f.t.configure(true);f.advance(10000);f.t.setScreen('people');f.advance(90000);f.t.setVisible(false);f.advance(300000);await f.t.flush();assert.deepEqual(f.events().filter(e=>e.event==='gulyai_screen_active').map(e=>[e.properties.screen,e.properties.active_ms]),[['map',10000],['people',60000]]);});
test('deduplicates exposure within a visit, then records next visit',async()=>{const f=fixture();f.t.configure(true);f.t.impression('profile_save');f.t.impression('profile_save');f.t.click('profile_save');f.t.setScreen('profile');f.t.impression('profile_save');await f.t.flush();assert.equal(f.events().filter(e=>e.event==='gulyai_element_seen').length,2);assert.equal(f.events().filter(e=>e.event==='gulyai_element_clicked').length,1);});
test('retry preserves event UUID and does not block user actions',async()=>{let count=0;const sent=[];const t=new ActivityTracker(async es=>{sent.push(es);if(++count===1)throw Error('offline')},()=>100000,uuid);t.configure(true);await t.flush();await t.flush();assert.equal(sent[0][0].id,sent[1][0].id);});
test('background start records view only when visible',async()=>{const f=fixture();f.t.setVisible(false);f.t.configure(true);await f.t.flush();assert.equal(f.events().length,0);f.t.setVisible(true);await f.t.flush();assert.equal(f.events().filter(e=>e.event==='gulyai_screen_viewed').length,1);});
test('long idle starts a fresh session',async()=>{const f=fixture();f.t.configure(true);f.advance(31*60000);f.t.interaction();await f.t.flush();const views=f.events().filter(e=>e.event==='gulyai_screen_viewed');assert.equal(views.length,2);assert.notEqual(views[0].session_id,views[1].session_id);});

test('tags the measured layout and distinguishes badge exposure without counting re-renders', async () => {
  const f = fixture();
  f.t.configure(true);
  f.t.impression('nav_menu', false);
  f.t.impression('nav_menu', true);
  f.t.impression('nav_menu', true);
  f.t.click('nav_menu', true);
  f.t.click('menu_places');
  await f.t.flush();
  const events = f.events();
  assert.ok(events.every(e => e.properties.navigation_layout === 'drawer_v1'));
  const menu = events.filter(e => e.properties.element === 'nav_menu');
  assert.deepEqual(menu.map(e => [e.event, e.properties.has_badge]), [
    ['gulyai_element_seen', false], ['gulyai_element_seen', true], ['gulyai_element_clicked', true]
  ]);
  assert.ok(events.some(e => e.event === 'gulyai_element_clicked' && e.properties.element === 'menu_places'));
});

test('tags new meetup clicks without tagging impressions or other buttons', async () => {
  const meetupId = '0123456789abcdef01234567';
  const f = fixture();
  f.t.configure(true);
  f.t.click('meetup_join', undefined, meetupId);
  f.t.click('meetup_join');
  f.t.click('nav_meetups', undefined, meetupId);
  await f.t.flush();
  const tagged = f.events().filter(e => e.properties.meetup_id);
  assert.deepEqual(tagged.map(e => [e.event, e.properties.element, e.properties.meetup_id]), [
    ['gulyai_element_clicked', 'meetup_join', meetupId],
  ]);
});

test('only six navigation impressions span visits, while clicks, views and time stay intact', async () => {
  const f = fixture();
  const nav = ['nav_map', 'nav_people', 'nav_meetups', 'nav_games', 'nav_menu', 'nav_avatar'];
  f.t.configure(true);
  for (const screen of ['map', 'people', 'map']) {
    f.t.setScreen(screen);
    for (const element of nav) f.t.impression(element);
    f.t.impression('nav_places');
    f.t.impression('meetup_join');
    f.t.click('nav_people');
    f.advance(2000);
  }
  await f.t.flush();
  const props = name => f.events().filter(e => e.event === name).map(e => e.properties);
  assert.deepEqual(props('gulyai_element_seen').map(p => p.element),
    [...nav, 'nav_places', 'meetup_join', 'nav_places', 'meetup_join', 'nav_places', 'meetup_join']);
  for (const event of ['gulyai_element_clicked', 'gulyai_screen_viewed', 'gulyai_screen_active']) {
    assert.deepEqual(props(event).map(p => p.screen), ['map', 'people', 'map']);
  }
  assert.deepEqual(props('gulyai_screen_active').map(p => p.active_ms), [2000, 2000, 2000]);
});

test('menu keeps each badge state once per session and resets on re-enable', async () => {
  const f = fixture();
  f.t.configure(true);
  f.t.impression('nav_menu', false);
  f.t.setScreen('people');
  f.t.impression('nav_menu', true);
  f.t.click('nav_menu', false);
  f.t.setVisible(false);
  f.t.setVisible(true);
  f.t.impression('nav_menu', true);
  f.advance(31 * 60000);
  f.t.click('nav_menu', true);
  await f.t.flush();
  f.t.configure(false);
  f.t.configure(true);
  f.t.impression('nav_menu', true);
  await f.t.flush();
  const seen = f.events().filter(e => e.event === 'gulyai_element_seen');
  assert.deepEqual(seen.map(e => e.properties.has_badge), [false, true, true, true]);
  assert.notEqual(seen[1].session_id, seen[2].session_id);
  assert.deepEqual(f.events().filter(e => e.event === 'gulyai_element_clicked').map(e => e.properties.has_badge), [false, true]);
});

for (const hour of [21, 24]) {
  test('navigation reach resets at ' + hour + ':00 UTC without a new session', async () => {
    const f = fixture();
    f.advance(hour * 3600000 - 100000 - 1);
    f.t.configure(true);
    f.t.impression('nav_avatar');
    f.advance(1);
    f.t.impression('nav_avatar');
    f.t.impression('nav_avatar');
    await f.t.flush();
    const seen = f.events().filter(e => e.event === 'gulyai_element_seen');
    assert.equal(seen.length, 2);
    assert.equal(seen[0].session_id, seen[1].session_id);
  });
}
