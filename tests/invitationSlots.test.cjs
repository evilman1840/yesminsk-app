const {test} = require('node:test');
const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
function load(path) {
  const built = buildSync({entryPoints:[path],bundle:true,format:'cjs',platform:'node',write:false});
  const mod = {exports:{}};
  new Function('module',built.outputFiles[0].text)(mod);
  return mod.exports;
}
const {ideasFor,ideaRequest,meetupIdeas} = load('src/texts/meetupIdeas.ts');
const {invitationAt,pickReelWishes,reelSlotAfter} = load('src/utils/invitationSlots.ts');

test('После каждых пяти обычных карточек, без вставок в короткой ленте',()=>{
  const slots = Array.from({length:26},(_,i)=>reelSlotAfter(i));
  assert.deepEqual(slots.flatMap((s,i)=>s === null ? [] : [[i+1,s]]),[[5,0],[10,1],[15,2],[20,3],[25,4]]);
});
test('Кофе и кино только при наличии желающих, без повтора группы или доски',()=>{
  const coffee = {kind:'coffee',count:3,includesMe:false,timeWindow:'week'};
  const cinema = {...coffee,kind:'cinema'};
  const own = {...coffee,includesMe:true,count:1};
  const missingPlace = {...cinema,placeId:'missing'};
  for(const rows of [[],[coffee],[cinema],[coffee,cinema]]) {
    const pool=pickReelWishes([...rows,own,missingPlace]);
    let turn=0;
    for(let i=0;i<12;i++){
      const {wish,turn:index}=invitationAt(i,pool);
      assert.equal(wish,rows.find(w=>i===(w.kind==='coffee'?1:3)));
      if(!wish) assert.equal(index,turn++);
    }
  }
});
test('Все 50 идей достижимы, без повторов внутри доски, с учётом возраста, пола и намерений',()=>{
  const ids=new Set();
  for(const gender of ['male','female','not_specified'])
  for(const age of [18,24,25,30,36,41,51])
  for(const openToSerious of [false,true])
  for(let turn=0;turn<60;turn++){
    const ideas=ideasFor({gender,age,openToSerious},turn);
    assert.equal(new Set(ideas.map(i=>i.id)).size,4);
    assert.equal(ideas.filter(i=>i.mood==='personal').length,1);
    for(const i of ideas){
      ids.add(i.id);
      if(gender!=='not_specified' && i.gender) assert.equal(i.gender,gender);
      if(!openToSerious) assert.notEqual(i.mood,'serious');
      assert.ok(age >= (i.minAge || 18) && age <= (i.maxAge || 99));
    }
  }
  assert.equal(ids.size,50);
});
test('Девушки до 25, число мест и настройки для незаполненной анкеты',()=>{
  const req=ideaRequest(meetupIdeas[0],{gender:'female',age:23});
  assert.deepEqual([req.presetGender,req.presetAgeMin,req.presetAgeMax,req.presetMaxParticipants],['female',18,24,3]);
  assert.equal(ideaRequest(meetupIdeas[0],{}).presetGender,undefined);
  assert.equal(ideaRequest(meetupIdeas[30],{}).presetMaxParticipants,2);
});
