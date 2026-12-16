import React from 'react';
import { Sparkles } from 'lucide-react';
import type { CityStatus } from '../../types';
import { getSavedUserCity } from '../../config/belarusCities';
import { telegramService } from '../../services/telegram';
import { BottomSheet } from '../ui/BottomSheet';

const buildHelpSteps = (isMinsk: boolean) => [
  {
    emoji: '🗺',
    title: 'Карта и Аня',
    text: 'На карте видно людей рядом, их «Планы на сегодня» облачками и ближайшие встречи (а кнопкой сверху можно открыть «🇧🇾 Вся Беларусь»). В углу карты живёт Аня: она подскажет, с чего начать и кто рядом разделяет твои интересы.'
  },
  {
    emoji: '🗓',
    title: 'Сходки и «🙋 Хочу сходить»',
    text: 'Записывайся на готовые прогулки, кофе и настолки (туда спокойно приходят по одному!) или собери свою встречу за минуту. Нет подходящей? Нажми «🙋 Хочу сходить»: когда совпадут 3 человека, бот сам предложит вам время.'
  },
  {
    emoji: '👋',
    title: 'Люди, приветы и чаты',
    text: 'Во вкладке «Люди» листай анкеты, подстраивай фильтры и передавай привет 👋. При взаимном 👋 откроется личный чат прямо здесь и кнопка «👯 Пойдём на сходку вместе». У каждой сходки тоже есть свой общий чат.'
  },
  {
    emoji: '💬',
    title: 'Планы на сегодня и «⚡ Хочу сейчас»',
    text: 'Нажми на свою аватарку справа вверху и напиши короткий статус облачком на карте (куда зовёшь сегодня), или включи молнию ⚡ в «Людях», если можешь выбраться в ближайшие 3 часа.'
  },
  {
    emoji: '📍',
    title: 'Места по настроению',
    text: isMinsk
      ? 'В левом меню ☰ → «Места по настроению» собраны уютные точки для встреч. Выбирай под своё настроение, сохраняй в закладки и предлагай любимые места!'
      : 'В левом меню ☰ → «Места по настроению» вы сами собираете любимые точки своего города. Добавляй уютные кофейни, парки и антикафе (лучше со ссылкой из Яндекс Карт), они сразу появятся у всех земляков!'
  },
  {
    emoji: '🧭',
    title: 'Меню ☰ слева и профиль справа',
    text: 'Слева в ☰ лежат «Подобрано для тебя», входящие приветы, чаты, твои сходки и новости от Миши. Справа по твоей аватарке открываются анкета, интересы и настройки комфорта.'
  },
  {
    emoji: '❤️',
    title: 'Дружба, отношения и границы',
    text: 'Основа ГУЛЯЙ! - дружба и живые компании, но в анкете можно отметить и поиск отношений («❤️ Серьёзные отношения» или «🔥 Без обязательств»). Эти отметки увидят только те, кто выбрал то же самое. Если человек ищет только дружбу, важно бережно уважать его границы.'
  },
  {
    emoji: '🛡',
    title: 'Приватность и комфорт',
    text: 'Твоя метка на карте всегда смещена на 500-800 м (точный адрес никто не видит), можно выбрать комфортный пол и возраст компании или включить режим невидимки.'
  }
];

/**
 * «Как это работает»: актуальный гид по ГУЛЯЙ! + отдельный блок для городов, которые сейчас зажигаются.
 */
export const HelpSheet: React.FC<{
  cityStatus?: CityStatus | null;
  onClose: () => void;
}> = ({ cityStatus, onClose }) => {
  const savedCity = getSavedUserCity();
  const isMinsk = cityStatus ? cityStatus.cityId === 'minsk' : savedCity.isMinsk;
  const isUnignited = Boolean(cityStatus && !cityStatus.ignited && cityStatus.cityId !== 'minsk');
  const pct = isUnignited && cityStatus
    ? Math.min(100, Math.max(8, Math.round((cityStatus.cityCount / Math.max(1, cityStatus.cityGoal)) * 100)))
    : 0;
  const steps = buildHelpSteps(isMinsk);

  const handleShareCity = () => {
    if (!cityStatus) return;
    telegramService.haptic('medium');
    onClose();
    telegramService.shareApp({
      cityId: cityStatus.cityId,
      cityName: cityStatus.cityName,
      cityCount: cityStatus.cityCount,
      cityGoal: cityStatus.cityGoal,
      ignited: cityStatus.ignited
    });
  };

  return (
    <BottomSheet title="Как это работает" onClose={onClose}>
      <div className="space-y-5">
        {isUnignited && cityStatus && (
          <section className="p-4 rounded-zine bg-zine-terracotta/10 border border-zine-terracotta/30 space-y-3">
            <div>
              <p className="font-serif font-bold text-lead text-zine-ink leading-snug">
                🔥 Сейчас зажигаем {cityStatus.cityName}: вас {cityStatus.cityCount} из {cityStatus.cityGoal}
              </p>
              <div className="mt-2 h-2 w-full rounded-full bg-zine-card overflow-hidden">
                <div className="h-full rounded-full bg-zine-terracotta transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>

            <div className="space-y-2 text-sm2 text-zine-ink leading-relaxed">
              <p>
                <b>📡 Видно соседей в радиусе {cityStatus.radiusKm} км.</b> Пока в городе набираются первые {cityStatus.cityGoal} человек, мы показываем людей и встречи пошире вокруг тебя, чтобы рядом не было пусто.
              </p>
              <p>
                <b>☕ Первую встречу можно собрать уже втроём.</b> Не обязательно ждать {cityStatus.cityGoal} участников: отметь в «Сходках» → «🙋 Хочу сходить» (например, на кофе или прогулку). Как только совпадут 3 человека, бот сам предложит вам удобное время.
              </p>
              <p>
                <b>📍 Любимые места добавляете вы сами.</b> В меню ☰ → «Места по настроению» добавь классную кофейню, антикафе или парк (лучше со ссылкой из Яндекс Карт), и точка сразу появится в городе.
              </p>
            </div>

            <p className="text-cap text-zine-inkMuted leading-relaxed">
              Поделись ссылкой со знакомыми или выложи готовый пост в Threads: по твоей ссылке земляки попадут сразу на карту твоего города, а на отметке {cityStatus.cityGoal} бот позовёт всех на первую общую встречу!
            </p>

            <button
              type="button"
              onClick={handleShareCity}
              className="w-full min-h-[46px] px-4 rounded-zine-sm bg-zine-terracotta text-white text-sm2 font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
            >
              <Sparkles size={17} className="shrink-0" aria-hidden />
              <span>Позвать земляков / пост для Threads</span>
            </button>
          </section>
        )}

        <div className="space-y-4">
          {isUnignited && (
            <h4 className="text-sm2 font-bold text-zine-ink">Как устроено приложение</h4>
          )}
          {steps.map((step) => (
            <div key={step.title} className="flex gap-3.5">
              <span className="w-12 h-12 shrink-0 rounded-zine-sm bg-zine-card flex items-center justify-center text-[24px]">{step.emoji}</span>
              <div>
                <p className="text-body font-bold text-zine-ink">{step.title}</p>
                <p className="text-sm2 text-zine-inkMuted mt-0.5 leading-relaxed">{step.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="mt-6 w-full h-12 rounded-zine-sm bg-zine-terracotta text-white text-body font-bold active:scale-[0.98] transition-transform cursor-pointer"
      >
        Понятно
      </button>
    </BottomSheet>
  );
};
