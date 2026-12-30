const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const result = buildSync({
  stdin: { contents: "export { loadFilters, saveFilters, filterQuery, applyPeopleFilters, countActiveFilters, DEFAULT_FILTERS } from './src/components/people/PeopleFilters';", resolveDir: process.cwd() },
  bundle: true, write: false, platform: 'node', format: 'cjs', define: { 'import.meta.env': '{}' }
});
const target = {exports:{}};
let saved;
const storage = { getItem:()=>saved, setItem:(_,data)=>{saved=data;} };
new Function('module','require','localStorage',result.outputFiles[0].text)(target, require, storage);
const {loadFilters,saveFilters,filterQuery,applyPeopleFilters,countActiveFilters,DEFAULT_FILTERS} = target.exports;
const me = {preferredGender:'female',preferredAgeRange:{min:24,max:37}};
const users = [{gender:'male',age:30},{gender:'female',age:24},{gender:'female',age:40},{gender:'female',age:37}];
const match = f => applyPeopleFilters(users,f,me).map(u=>u.age);

test('profile defaults use exact ages and gender, manual settings are independent',()=>{
  assert.deepEqual(filterQuery(DEFAULT_FILTERS),{myPrefs:'1'});
  assert.deepEqual(match(DEFAULT_FILTERS),[24,37]);
  const all = {...DEFAULT_FILTERS,genderFromProfile:false};
  assert.deepEqual(filterQuery(all),{myPrefs:'1',gender:'all'});
  assert.deepEqual(match(all),[30,24,37]);
  const anyAge = {...DEFAULT_FILTERS,ageFromProfile:false};
  assert.deepEqual(filterQuery(anyAge),{myPrefs:'1',ages:'all'});
  assert.deepEqual(match(anyAge),[24,40,37]);
  const manual = {...all,ageFromProfile:false,ages:['36-49']};
  assert.deepEqual(filterQuery(manual),{gender:'all',ages:'36-49'});
  assert.deepEqual(match(manual),[40,37]);
  assert.equal(countActiveFilters(manual,me),2);
  saveFilters(manual);
  assert.deepEqual(loadFilters(),manual);
});
test('existing settings keep manual choices and respect former opt-out',()=>{
  saved=JSON.stringify({useMyPrefs:true,gender:'male',ages:[]});
  assert.deepEqual(match(loadFilters()),[30]);
  saved=JSON.stringify({useMyPrefs:true,gender:'all',ages:['36-50']});
  assert.deepEqual(match(loadFilters()),[40,37]);
  saved=JSON.stringify({useMyPrefs:false,gender:'all',ages:[]});
  assert.deepEqual(match(loadFilters()),[30,24,40,37]);
  assert.equal(countActiveFilters(loadFilters(),{}),0);
});

test('age boundaries, legacy selection and exact profile range',()=>{
  const rows=[17,18,45,46,49,49.5,50,51,99,100,2020].map(age=>({age}));
  const ages=f=>applyPeopleFilters(rows,f,{preferredAgeRange:{min:18,max:45}}).map(u=>u.age);
  assert.deepEqual(ages(DEFAULT_FILTERS),[18,45]);
  saved=JSON.stringify({ages:['36-50']});
  assert.deepEqual(ages(loadFilters()),[45,46,49]);
  assert.deepEqual(ages({...DEFAULT_FILTERS,ageFromProfile:false,ages:['50+']}),[50,51,99]);
  assert.deepEqual(ages({...DEFAULT_FILTERS,ageFromProfile:false}),[18,45,46,49,50,51,99]);
});
