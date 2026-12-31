// «⚡ Могу сейчас»: кнопка и шторка в «Людях»
const peopleWord = (n: number) => {
  const m100 = Math.abs(n) % 100;
  const m10 = m100 % 10;
  if (m100 >= 11 && m100 <= 14) return 'человек';
  if (m10 >= 2 && m10 <= 4) return 'человека';
  return 'человек';
};

export const WANT_NOW_TEXTS = {
  label: 'Могу встретиться сейчас',
  hintTitle: 'Могу встретиться сейчас',
  hintSub: 'жми: поднимет твою анкету',
  activeHintTitle: 'Могу сейчас · включено',
  activeHintSub: (left: string, untilTime: string) => `ещё ${left} · до ${untilTime}`,
  onLabel: (time: string) => `Могу сейчас, до ${time}`,
  infoTitle: '⚡ Могу встретиться сейчас',
  infoLead: 'На аватарке загорится ⚡, а твоя анкета поднимется в начало «Людей», чтобы тебе было проще написать.',
  durationTitle: 'До скольки ты на связи',
  updateDurationTitle: 'Продлить или сменить время',
  turnOnWith: (ctaTime: string) => `⚡ Включить ${ctaTime}`,
  updateWith: (ctaTime: string) => `Обновить время (${ctaTime})`,
  turnedOnToast: (untilTime: string) => `⚡ Статус включён до ${untilTime}`,
  turnedOffToast: 'Статус «Могу сейчас» выключен',
  notNow: 'Не сейчас',
  onTitle: '⚡ Ты сейчас на связи',
  onText: (time: string) => `Статус включён до ${time}: твоя анкета в начале «Людей», люди рядом видят, что можно встретиться.`,
  turnOff: 'Выключить статус',
  nearbyReady: (count: number, isOn: boolean) =>
    isOn
      ? `Кроме тебя сейчас на связи ещё ${count} ${peopleWord(count)}`
      : `Сейчас готовы выбраться ${count} ${peopleWord(count)} рядом`,
  nearbyEmpty: 'Пока рядом никто не включил молнию. Зажги её, чтобы твоя анкета встала самой первой!',
  showNearby: 'Показать ›',
  showAllPeople: 'Показать всех',
  filterPill: 'Свободны сейчас',
  hiddenTitle: 'Сейчас тебя не видно',
  hiddenText: 'Сейчас твоей анкеты нет в «Людях». Проверь настройки видимости в «Я». Метку на карте можно оставить скрытой.',
  openProfile: 'Открыть анкету',
  error: 'Не удалось изменить статус'
};
