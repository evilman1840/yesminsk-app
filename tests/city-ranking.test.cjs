const {test} = require('node:test')
const assert = require('node:assert/strict')
const {buildSync} = require('esbuild')
const {runInNewContext} = require('node:vm')
const code = buildSync({entryPoints:['src/utils/ranking.ts'],bundle:true,write:false,format:'cjs',platform:'node'}).outputFiles[0].text
const target = {exports:{}}
runInNewContext(code, {module:target})
const {localCards,ordered,position,weeklyCard} = target.exports
const places = ['Минск','Гродно','Гомель','Брест','Зельва'].map((name,i) => ({
  name,id:['minsk','grodno','gomel','brest','zelva'][i],count:[6020,39,1,0,8][i],
  joined:[123,35,1,0,1][i],goal:i===4?10:15,score:[50,24,null,null,null][i]
}))
test('Weekly ties, separate Minsk and hidden small-town scores',()=>{
 const rows = ordered(places,0)
 assert.equal(rows.length,3)
 assert.equal(position(rows,2,0),2)
 assert.equal(ordered(places,1).length,1)
 assert.equal(ordered(places,2)[0].name,'Зельва')
 const card = weeklyCard({towns:places,asOf:'2026-12-15T06:00:00Z'})
 assert.equal(card.lines.length,3)
 assert.ok(!card.text.includes('123'))
})
test('Only own singleton gets the optional personal invitation',()=>{
 const personal = own=>localCards(places[2],places,own).some(c=>c.text.includes('я тут пока без компании'))
 assert.equal(personal(true),true)
 assert.equal(personal(false),false)
 assert.ok(localCards(places[4],places,false).some(c=>c.title.includes('ещё 2')))
 assert.ok(localCards(places[3],places,false).some(c=>c.text.includes('Гродно')))
})
