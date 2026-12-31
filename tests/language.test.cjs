const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const data = buildSync({stdin:{contents:`
  export * from './src/i18n/language';
  export * from './src/i18n/translate';
  export * from './src/i18n/eventLabels';
  export * from './src/i18n/catalog';
  export * from './src/config/belarusCities';
  export * from './src/texts/legal';`,resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs'});
const target={exports:{}};
new Function('module','require',data.outputFiles[0].text)(target, require);
const {setLanguage,ui,dateLocale,cityTaglineOf,searchBelarusCities,BELARUS_CITIES,catalog,TERMS,PRIVACY}=target.exports;
test('switches both ways without modifying search IDs',()=>{
  assert.equal(ui('Мой профиль'),'Мой профиль');
  setLanguage('be');
  assert.equal(ui('Мой профиль'),'Мой профіль');
  assert.equal(ui('ГУЛЯЙ'),'ГУЛЯЙ');
  assert.equal(dateLocale(),'be-BY');
  assert.equal(cityTaglineOf('Минск'),'ТАК! МІНСК');
  assert.equal(cityTaglineOf('Борисов'),'ТАК! БАРЫСАЎ');
  assert.equal(searchBelarusCities('Барысаў')[0].name,'Борисов');
  assert.ok(BELARUS_CITIES.every(c=>c.nameBe));
  setLanguage('ru');
  assert.equal(cityTaglineOf('Минск'),'ДА! МИНСК');
});
test('UI slots, legal numbers and contact handles are preserved',()=>{
  setLanguage('be');
  const slots=s=>(s.match(/\{\d+\}/g)||[]).sort();
  for(const [ru,be] of Object.entries(catalog)) assert.deepEqual(slots(ru),slots(be),ru);
  const tokens=s=>(s.match(/@[a-z_0-9]+|\d+|gulyai\.app|PostHog|Anthropic|Gemini|Telegram/gi)||[]).sort();
  for(const doc of [TERMS,PRIVACY]) for(const s of [doc.intro,...doc.sections.flatMap(c=>c.text)]){
    assert.notEqual(ui(s),s,s.slice(0,40));
    assert.deepEqual(tokens(ui(s)),tokens(s),s.slice(0,40));
  }
});
test('the private switch is hidden until the server grants language access',()=>{
  const {applyLanguageSettings,languageAvailable,getLanguage}=target.exports;
  for (const me of [{},{isAdmin:true,language:'be'},{isAdmin:false,language:'be'}]) {
    applyLanguageSettings(me);
    assert.equal(languageAvailable(),false);
    assert.equal(getLanguage(),'ru');
  }
  applyLanguageSettings({isAdmin:true,languageAvailable:true,language:'be'});
  assert.equal(languageAvailable(),true);
  assert.equal(getLanguage(),'be');
  for (const language of ['be','ru','be']) {
    applyLanguageSettings({isAdmin:false,languageAvailable:true,language});
    assert.equal(languageAvailable(),true);
    assert.equal(getLanguage(),language);
  }
  assert.equal(ui('Карта'),'Карта');
  assert.equal(ui('Открыть карту'),'Адкрыць карту');
  assert.equal(ui('На карте'),'На карце');
  assert.equal(ui('Донат'),'Данат');
  assert.equal(ui('Твой пластырь от Ани'),'Твой пластыр ад Ганны');
  assert.equal(ui('Пройди 2-мин интервью с Аней'),'Прайдзі двуххвіліннае сумоўе з Ганнай');
  assert.equal(ui('онлайн на карту'),'анлайн на карту');
  applyLanguageSettings({isAdmin:false,languageAvailable:false,language:'be'});
  assert.equal(languageAvailable(),false);
  assert.equal(getLanguage(),'ru');
});
test('cover dates and sport levels switch together, preserving custom text',()=>{
  const {coverTime,eventBadge}=target.exports;
  setLanguage('be');
  assert.equal(coverTime(0,'20:00'),'Сёння, 20:00');
  assert.equal(coverTime(1,'09:15'),'Заўтра, 09:15');
  assert.equal(eventBadge('🟡 Сквош · любой уровень'),'🟡 Сквош · любы ўзровень');
  assert.equal(eventBadge('🏓 Настольный теннис · для новичков'),'🏓 Настольны тэніс · для пачаткоўцаў');
  const custom={sport:'other',sportCustom:'Свой клуб · любой уровень',level:'casual'};
  assert.equal(eventBadge('🏅 Свой клуб · любой уровень · играем для себя',custom),'🏅 Свой клуб · любой уровень · гуляем для сябе');
  assert.equal(eventBadge('🎒 Сегодня · любой уровень'),'🎒 Сегодня · любой уровень');
  assert.equal(ui('Пластырь: Сегодня. Нажми, чтобы открыть ценности и границы'),'Пластыр: Сегодня. Націсні, каб убачыць каштоўнасці і межы');
  assert.equal(ui('Карточка «'+ui('Мой вайб')+'» видна'),'Картка «Мой настрой» бачная');
  setLanguage('ru');
  assert.equal(coverTime(0,'20:00'),'Сегодня, 20:00');
  assert.equal(eventBadge('🟡 Сквош · любой уровень'),'🟡 Сквош · любой уровень');
});

test('reviewer copy is shown only in Belarusian and keeps the selected terminology',()=>{
  setLanguage('be');
  assert.equal(ui('Поставить статус'),'Прызначыць статус');
  assert.equal(ui('Вы на связи!'),'Вы на сувязі!');
  assert.equal(ui('＋ Предложить своё'),'＋ Прапанаваць сваё');
  assert.equal(ui('Донат проекту'),'Падтрымаць ГУЛЯЙ! данатам');
  assert.equal(ui('Статус снят с карты'),'Статус прыбраны з карты');
  setLanguage('ru');
  assert.equal(ui('Вы на связи!'),'Вы на связи!');
});

test('address one reader directly and keep the plural for pairs and groups',()=>{
  setLanguage('be');
  assert.equal(ui('Геолокация не поддерживается вашим браузером'),'Твой браўзер не падтрымлівае геалакацыю');
  assert.equal(ui('Статус видно на карте и в анкете. Заполни одну строку или обе.'),'Статус відаць на карце і ў анкеце. Запоўні адзін радок ці абодва.');
  assert.equal(ui('Пишите, когда оба нажали «Пообщаться»'),'Калі вы абое націснулі «Камунікаваць», можаш напісаць');
  assert.equal(ui('Вас 3 из 5. Ещё 2, и бот предложит время и место'),'Вас 3 з 5. Яшчэ 2, і бот прапануе час і месца');
  setLanguage('ru');
  assert.equal(ui('Геолокация не поддерживается вашим браузером'),'Геолокация не поддерживается вашим браузером');
});
