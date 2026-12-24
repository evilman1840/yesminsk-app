import type { EventCategory, MeetupCreateRequest } from '../types';

export type IdeaViewer = { gender?: string; age?: string | number; openToSerious?: boolean };
type Mood = 'friends' | 'personal' | 'fun' | 'serious' | 'hobby';
export type MeetupIdea = {
  id: number;
  mood: Mood;
  title: string;
  description: string;
  category: EventCategory;
  seats: number;
  gender?: 'female' | 'male';
  minAge?: number;
  maxAge?: number;
};

export const meetupIdeas: MeetupIdea[] = [
  { id: 1, mood: 'friends', category: 'restaurant', seats: 3, gender: 'female', minAge: 18, maxAge: 24,
    title: 'Ищу подруг до 25', description: 'Ищу подруг до 25. Девушки 18–24, давайте втроём сходим на пиццу и придумаем планы на пятницу.' },
  { id: 2, mood: 'friends', category: 'walk', seats: 2, gender: 'female',
    title: 'Хочу подругу в своём районе', description: 'Хочу подругу в своём районе. Чтобы можно было написать «Я за булочкой, пойдёшь?» и через пять минут встретиться.' },
  { id: 3, mood: 'personal', category: 'restaurant', seats: 4, gender: 'female',
    title: 'У всех подруг уже семьи', description: 'У всех моих подруг уже семьи. Девчонки, кто тоже вечно свободен в субботу вечером? Давайте на ужин.' },
  { id: 4, mood: 'friends', category: 'cafe', seats: 4, gender: 'female', minAge: 30,
    title: 'Мне 30+, заново ищу подруг', description: 'Мне 30+, и я заново ищу подруг. Давайте за кофе расскажем, как так получилось.' },
  { id: 5, mood: 'friends', category: 'cafe', seats: 4, gender: 'female',
    title: 'Хочу в девчачий чат, где встречаются', description: 'Хочу в девчачий чат, где правда встречаются. Давайте сначала на завтрак, а чат создадим за столом.' },
  { id: 6, mood: 'fun', category: 'cafe', seats: 4, gender: 'female',
    title: 'Нарядимся просто так?', description: 'Мне некому показать новое платье. Девчонки, нарядимся просто так и сходим на десерт?' },
  { id: 7, mood: 'friends', category: 'cafe', seats: 2, gender: 'female',
    title: 'Подруга, с которой можно молчать', description: 'Хочу подругу, с которой можно молчать. Берём по книге, садимся в кофейне и иногда делимся смешными строчками.' },
  { id: 8, mood: 'personal', category: 'cafe', seats: 4, gender: 'female',
    title: 'После декрета ищу подруг', description: 'После декрета растеряла подруг. Кто тоже хочет час поболтать о себе? Давайте на кофе без детей.' },
  { id: 9, mood: 'hobby', category: 'walk', seats: 4, gender: 'female',
    title: 'Стесняюсь фотографироваться', description: 'Стесняюсь фотографироваться при людях. Девушки, давайте на прогулке по очереди побудем друг другу фотографами?' },
  { id: 10, mood: 'friends', category: 'cafe', seats: 4, gender: 'female',
    title: 'Хочу научиться дружить с девушками', description: 'Хочу научиться дружить с девушками. Всегда была в компании парней. Кто пойдёт со мной на блинчики?' },
  { id: 11, mood: 'personal', category: 'walk', seats: 2,
    title: 'Хочу, чтобы меня тоже звали', description: 'Хочу, чтобы меня тоже звали. Сегодня зову на прогулку я. А в следующий раз, может, ты?' },
  { id: 12, mood: 'personal', category: 'restaurant', seats: 4,
    title: 'Друзья разъехались', description: 'Друзья разъехались. Хочу снова сидеть большой компанией за одним столом. Соберёмся на драники?' },
  { id: 13, mood: 'friends', category: 'sport', seats: 4, gender: 'male', minAge: 36,
    title: 'Ищу друга после 35', description: 'Ищу друга после 35. Мужики, у кого тоже остались одни рабочие чаты? Пойдём на бильярд.' },
  { id: 14, mood: 'friends', category: 'cafe', seats: 4,
    title: 'Хочу делиться хорошими новостями', description: 'Хочу с кем-то делиться хорошими новостями. Давайте за мороженым каждый похвастается хоть одной мелочью.' },
  { id: 15, mood: 'personal', category: 'walk', seats: 4,
    title: 'В выходные телефон молчит', description: 'На работе я со всеми дружу. А в выходные телефон молчит. Кто в субботу на рынок за вкусным?' },
  { id: 16, mood: 'friends', category: 'walk', seats: 2,
    title: 'Проще дружить по двое', description: 'Мне проще дружить по двое. Кто хочет пройтись вдоль Свислочи? Только дружба.' },
  { id: 17, mood: 'personal', category: 'boardgames', seats: 4,
    title: 'Я долго привыкаю к людям', description: 'Я долго привыкаю к людям. Может, сходим на одну и ту же викторину три четверга подряд?' },
  { id: 18, mood: 'friends', category: 'sport', seats: 4,
    title: 'Ищем друзей для нас двоих', description: 'Ищем друзей для нас двоих. Мы вдвоём и всё время вдвоём. Кто ещё вдвоём? Давайте вчетвером в боулинг.' },
  { id: 19, mood: 'fun', category: 'relax', seats: 4, minAge: 51,
    title: 'Мне за 50, хочу танцевать до утра', description: 'Мне за 50, а танцевать хочется до утра. Кто со мной на дискотеку? Для начала хотя бы до одиннадцати.' },
  { id: 20, mood: 'personal', category: 'walk', seats: 2,
    title: 'Мне не хватает своего человека', description: 'Мне не хватает своего человека в городе. Давай покажем друг другу по одному любимому месту в Минске?' },
  { id: 21, mood: 'personal', category: 'cafe', seats: 4,
    title: 'Скоро день рождения, а звать некого', description: 'У меня скоро день рождения, а звать некого. Кто разделит со мной торт в кофейне?' },
  { id: 22, mood: 'personal', category: 'walk', seats: 4,
    title: 'По воскресеньям мне одиноко', description: 'По воскресеньям к вечеру мне одиноко. Кто хочет каждое воскресенье гулять в шесть?' },
  { id: 23, mood: 'personal', category: 'boardgames', seats: 4,
    title: 'Ищу новых друзей после расставания', description: 'Мы расстались, и вся компания осталась там. Хочется новых лиц. Кто на настолки для новичков?' },
  { id: 24, mood: 'personal', category: 'walk', seats: 4,
    title: 'Хороший вечер за ноль рублей', description: 'У меня сейчас мало денег. Давайте устроим хороший вечер за ноль рублей. Я знаю красивый маршрут.' },
  { id: 25, mood: 'personal', category: 'boardgames', seats: 4,
    title: 'В новой компании я молчу', description: 'В новой компании я обычно молчу. Давайте соберём пазл в антикафе? Хотя бы будет понятно, куда деть руки.' },
  { id: 26, mood: 'fun', category: 'sport', seats: 4,
    title: 'Бегать две минуты, потом болтать', description: 'Стесняюсь своего темпа. Кто тоже хочет бегать по две минуты, а потом долго идти и болтать?' },
  { id: 27, mood: 'fun', category: 'bar', seats: 4,
    title: 'Вечеринка без алкоголя', description: 'Я не пью и скучаю по вечеринкам. Соберёмся вечером на безалкогольные коктейли и танцы?' },
  { id: 28, mood: 'personal', category: 'walk', seats: 2,
    title: 'Мне хочется выговориться', description: 'Мне хочется выговориться. Давай сделаем два круга по парку? Один говорит, второй слушает. Советы по запросу.' },
  { id: 29, mood: 'friends', category: 'cafe', seats: 4,
    title: 'На завтрак, где все впервые', description: 'Боюсь прийти туда, где все уже свои. Давайте на завтрак вчетвером. Условие одно, мы все впервые видимся.' },
  { id: 30, mood: 'personal', category: 'sport', seats: 4,
    title: 'Всегда прохожу мимо игр в парке', description: 'Я завидую компаниям, которые играют в парке. Кто тоже всегда проходит мимо? Я принесу фрисби.' },
  { id: 31, mood: 'serious', category: 'restaurant', seats: 2,
    title: 'Ужин вдвоём с серьёзными намерениями', description: 'Хочу на ужин вдвоём. Ищу серьёзные отношения. Давай выберем уютное место, где слышно друг друга?' },
  { id: 32, mood: 'serious', category: 'restaurant', seats: 6,
    title: 'Ужин на шестерых для тех, кто ищет пару', description: 'Ужин на шестерых для тех, кто ищет пару. Давайте закажем несколько блюд на всех и познакомимся без анкет по кругу.' },
  { id: 33, mood: 'serious', category: 'restaurant', seats: 2,
    title: 'Да, зову на свидание', description: 'Мне неловко называть это свиданием. Но да, зову на свидание. Я ищу серьёзные отношения. Как насчёт пасты в пятницу?' },
  { id: 34, mood: 'serious', category: 'cafe', seats: 2,
    title: 'Хочу однажды создать семью', description: 'Хочу встретить человека, с которым однажды будет семья. А для начала вместе выбрать, где самые вкусные сырники.' },
  { id: 35, mood: 'serious', category: 'restaurant', seats: 2, minAge: 41,
    title: 'Мне за 40, снова на свидание', description: 'Мне за 40, и я снова учусь ходить на свидания. Хочется серьёзных отношений. Давай начнём с ужина в субботу?' },
  { id: 36, mood: 'serious', category: 'cafe', seats: 2,
    title: 'Хочу детей в будущем', description: 'Я хочу детей в будущем. Если тебе это тоже важно, давай за кофе поговорим о том, как мы видим свою жизнь.' },
  { id: 37, mood: 'serious', category: 'restaurant', seats: 2,
    title: 'Хочу отношений без детей', description: 'Хочу серьёзных отношений без детей. Редко решаюсь сказать это сразу. Может, сходим в маленькую пиццерию?' },
  { id: 38, mood: 'serious', category: 'restaurant', seats: 2,
    title: 'У меня ребёнок. Хочу влюбиться снова', description: 'У меня есть ребёнок, и я хочу снова влюбиться. Ищу партнёра для жизни. Познакомимся за воскресным обедом?' },
  { id: 39, mood: 'serious', category: 'walk', seats: 2,
    title: 'Мне нужно время, чтобы влюбиться', description: 'Мне нужно время, чтобы влюбиться. Если ты тоже ищешь серьёзных отношений и любишь неспешные прогулки, пойдём в ботанический сад?' },
  { id: 40, mood: 'serious', category: 'walk', seats: 2,
    title: 'А если познакомиться в книжном?', description: 'Хочу однажды сказать «мы познакомились в книжном». Ищу серьёзные отношения. Выберем друг другу по книге и обсудим за чаем?' },
  { id: 41, mood: 'personal', category: 'walk', seats: 2,
    title: 'Встретишь меня после работы?', description: 'Хочу, чтобы меня кто-нибудь встретил после работы. Встретимся у метро и пройдёмся до центра?' },
  { id: 42, mood: 'fun', category: 'restaurant', seats: 3,
    title: 'Надоело ужинать под YouTube', description: 'Надоело ужинать под YouTube. Кто сегодня за столик на троих после работы? Просто поесть и поболтать.' },
  { id: 43, mood: 'hobby', category: 'cafe', seats: 4,
    title: 'В кафе с вязанием или скетчбуком', description: 'Мне неловко сидеть в кафе без дела. Кто возьмёт с собой вязание, скетчбук или кроссворд? Посидим за одним столиком.' },
  { id: 44, mood: 'fun', category: 'relax', seats: 4,
    title: 'Петь хочется, а голоса нет', description: 'Мне хочется петь, а голоса нет. Соберём караоке для тех, кто обычно только хлопает?' },
  { id: 45, mood: 'hobby', category: 'sport', seats: 4,
    title: 'Впервые в спортзал вместе', description: 'Боюсь первый раз зайти в спортзал. Кто тоже не знает, как включить дорожку? Давайте разбираться вместе.' },
  { id: 46, mood: 'hobby', category: 'cafe', seats: 4,
    title: 'Кому прочитать свои стихи?', description: 'Мечтаю, чтобы кто-то прочитал мои стихи. Принесём в кафе по одной своей странице? Можно читать с телефона.' },
  { id: 47, mood: 'fun', category: 'walk', seats: 4,
    title: 'Взрослые, сыграем в прятки?', description: 'Я всё ещё люблю играть в прятки. Взрослые, кто со мной в парк в воскресенье днём?' },
  { id: 48, mood: 'fun', category: 'walk', seats: 2,
    title: 'Хочу гулять с собакой, а собаки нет', description: 'Хочу выгулять собаку, а собаки нет. Кто возьмёт меня с собой на прогулку? Пакетики и кофе с меня.' },
  { id: 49, mood: 'fun', category: 'cafe', seats: 4,
    title: 'Четыре десерта на четверых', description: 'Вечно покупаю один и тот же десерт. Давайте вчетвером возьмём четыре разных и попробуем каждый по кусочку?' },
  { id: 50, mood: 'friends', category: 'cafe', seats: 4,
    title: 'Заведём свою традицию?', description: 'Хочу попасть на чью-нибудь старую добрую традицию. А давайте заведём свою? Каждое первое воскресенье месяца пробовать вафли в новой кофейне.' },
];

export function ideasFor(viewer: IdeaViewer, turn: number) {
  const age = Number(viewer.age);
  const known = viewer.gender === 'female' || viewer.gender === 'male';
  const pool = meetupIdeas.filter(idea =>
    (!known || !idea.gender || viewer.gender === idea.gender) &&
    (!idea.minAge || age >= idea.minAge) && (!idea.maxAge || age <= idea.maxAge) &&
    (idea.mood !== 'serious' || viewer.openToSerious));
  const pick = (mood: Mood, index = turn) => {
    const choices = pool.filter(x => x.mood === mood);
    return choices[index % choices.length];
  };
  // Одна личная записка, одна дружеская, одна весёлая и одно увлечение или знакомство.
  const fourth = !viewer.openToSerious ? pick('hobby')
    : turn % 3 === 2 ? pick('hobby', Math.floor(turn / 3))
    : pick('serious', turn - Math.floor(turn / 3));
  return turn % 2 ? [pick('fun'), pick('friends'), fourth, pick('personal')]
    : [pick('friends'), pick('personal'), pick('fun'), fourth];
}

export function ideaRequest(idea: MeetupIdea, viewer: IdeaViewer): MeetupCreateRequest {
  return {
    source: 'feed', presetTitle: idea.title, presetDescription: idea.description,
    presetCategory: idea.category, presetMaxParticipants: idea.seats, presetWelcomesSolo: true,
    presetGender: viewer.gender === idea.gender ? idea.gender : undefined,
    presetAgeMin: idea.gender ? idea.minAge : undefined, presetAgeMax: idea.maxAge,
  };
}
