import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import handler, {renderPrivacyHtml} from '../api/bridge.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('bridge sends categories only, no invitation, claim, arbitrary UTM, referrer or path',async t=>{
 const events=[];
 process.env.POSTHOG_PROJECT_TOKEN='phc_'+'a'.repeat(30);
 process.env.POSTHOG_HOST='https://eu.i.posthog.com';
 t.mock.method(globalThis,'fetch',async(_,opts)=>{events.push(JSON.parse(opts.body));return {ok:true}});
 for(const url of ['/inv_123456789','/i/123456789','/c/secret','/go?startapp=inv_123456789&utm_campaign=secret&utm_source=secret','/privacy'])
  await handler({url,headers:{'user-agent':'Mozilla/5.0',accept:'text/html',referer:'https://secret.invalid'}},{setHeader(){},end(){}});
 assert.equal(events.length,4);
 assert.doesNotMatch(JSON.stringify(events),/secret|123456789|inv_|utm_|gulyai.app\//);
 assert.equal(events[0].properties.start_app_type,'invite');
});
test('font files are local and main image scanning stays disabled',()=>{
 const pages=read('index.html')+renderPrivacyHtml()+read('api/bridge.js');
 assert.doesNotMatch(pages,/fonts\.googleapis|fonts\.gstatic/);
 assert.doesNotMatch(read('src/screens/ProfileFormScreen.tsx'),/photoHasFace|faceDetect|showNoFace/);
 const css=read('public/fonts/local.css');
 for(const name of ['Caveat','Lora','Plus Jakarta Sans']) assert.ok(css.includes(name));
 for(const [,file] of css.matchAll(/url\(\.\/(.*?)\)/g)) assert.ok(existsSync(new URL('../public/fonts/'+file,import.meta.url)));
});
test('privacy and cookies use a static page before the Telegram bridge',()=>{
 const { rewrites }=JSON.parse(read('vercel.json'));
 for(const path of ['/privacy','/cookies']){
  assert.equal(rewrites.find(rule=>[path,'/:path+'].includes(rule.source))?.destination,'/privacy.html');
 }
 assert.doesNotMatch(renderPrivacyHtml(),/<script/i);
});
