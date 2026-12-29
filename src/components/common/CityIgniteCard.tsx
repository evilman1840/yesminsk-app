import { ui } from '../../i18n/translate';
import { cityProgress, invitationSettings } from '../../utils/cityCampaign';
import { track } from '../../analytics/runtime';
import React from 'react';
import { Sparkles } from 'lucide-react';
import type { CityStatus } from '../../types';
import { BELARUS_TEXTS as BT } from '../../texts/belarus';
import { telegramService } from '../../services/telegram';

export interface InvitationContext {
  status: CityStatus;
  userId: number;
  invited: number;
  coffee: boolean;
  matched: boolean;
  empty: boolean;
  complete: boolean;
  onChangeCity: () => void;
}

export const CityIgniteCard: React.FC<Partial<InvitationContext> & {
  compact?: boolean;
  onDismiss?: () => void;
}> = ({ status, compact = false, onChangeCity, userId = 0, invited, coffee, matched, empty, complete, onDismiss }) => {
  const settings = invitationSettings(userId);
  const [previous] = React.useState(() => status && settings.lastCount(status.cityId));
  React.useEffect(() => {
    if (compact || !status || !userId || !settings.due) return;
    settings.seen();
    settings.remember(status.cityId, status.cityCount);
    track('gulyai_invite_hint_seen');
  }, [compact, status, userId]);
  if (!status || (compact && (status.ignited || status.cityId === 'minsk'))) return null;
  const pct = Math.min(100, Math.max(8, Math.round((status.cityCount / Math.max(1, status.cityGoal)) * 100)));

  const handleShare = () => {
    telegramService.haptic('medium');
    onDismiss?.();
    telegramService.shareApp({
      cityId: status.cityId,
      cityName: status.cityName,
      cityCount: status.cityCount,
      cityGoal: status.cityGoal,
      ignited: status.ignited
    });
  };

  if (compact) {
    return (
      <div className="pointer-events-auto mx-3 p-3.5 rounded-zine bg-zine-cardElevated border border-zine-border shadow-zine-sm space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm2 font-bold text-zine-ink leading-snug">
            {BT.igniteTitle(status.cityName, status.cityCount, status.cityGoal)}
          </p>
        </div>
        <div className="h-1.5 w-full rounded-full bg-zine-card overflow-hidden">
          <div className="h-full rounded-full bg-zine-terracotta transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <p className="text-cap text-zine-inkMuted leading-tight">
            Видно соседей в радиусе {status.radiusKm} км
          </p>
          <button
            type="button"
            onClick={handleShare}
            className="shrink-0 min-h-11 px-3.5 rounded-full bg-zine-terracotta text-white text-xs font-bold whitespace-nowrap cursor-pointer active:scale-[0.97] transition-transform"
          >
            {BT.igniteBtn}
          </button>
        </div>
      </div>
    );
  }

  const { cityName, cityCount, cityGoal, cityId } = status;
  const { next, reached } = cityProgress(cityCount, cityGoal);
  const minsk = cityId === 'minsk';
  const gained = previous === undefined ? 0 : cityCount - previous;
  const title = minsk ? 'А вдруг твой будущий друг ещё про нас не знает?'
    : ui(cityName) + ', ' + (cityCount > 1 ? ui('вас уже') + ' ' + cityCount + '!' : ui('соберём первую компанию?'));
  const message = coffee ? 'Хочется на кофе? Позови тех, кто тоже ищет компанию.'
    : empty ? 'Пока рядом тихо. Твоя открытка может привести сюда соседей.'
    : matched ? 'У тебя уже есть взаимность! Помоги ещё кому-нибудь найти своих.'
    : complete ? 'Анкета готова. Помоги своим людям тебя найти!'
    : 'Один пост может познакомить людей из соседних домов.';
  const secondary = 'min-h-11 px-2 text-sm2 text-zine-inkMuted active:scale-[0.98]';
  return (
    <section className="p-4 rounded-zine bg-zine-cardElevated border border-zine-border space-y-3">
      <p className="text-xs text-zine-terracotta font-bold">Дружба в Беларуси начинается с тебя 💛</p>
      <h2 className="font-serif font-bold text-lead text-zine-ink">{ui(title)}</h2>
      {!minsk && next && <div className="space-y-2">
        <p className="text-sm2 text-zine-ink">{reached && (previous === undefined || previous < reached) ? 'Рубеж ' + reached + ' пройден! ' : ''}Давайте соберём {next}?</p>
        <progress aria-label="Участники города" className="w-full h-2 accent-zine-terracotta" value={cityCount} max={next} />
      </div>}
      {gained > 0 && <p className="text-sm2 text-zine-ink">С прошлой подсказки в городе ещё +{gained} 💛</p>}
      {!!invited && <p className="text-sm2 text-zine-ink">Регистраций по твоей ссылке {invited}. Спасибо 💛</p>}
      <p className="text-sm2 text-zine-inkMuted">{ui(message)} {minsk ? 'Можно позвать и в родной город.' : !status.ignited ? BT.igniteText(status.radiusKm) : ''}</p>
      <button type="button" onClick={handleShare} className="w-full min-h-12 rounded-zine-sm bg-zine-terracotta text-white font-bold flex items-center justify-center gap-2 active:scale-[0.98]">
        <Sparkles size={18} />Выбрать открытку
      </button>
      <div className="flex flex-wrap justify-between">
        {!status.ignited && onChangeCity && <button className={secondary} onClick={onChangeCity}>{BT.changeCityBtn}</button>}
        <button className={secondary} onClick={() => { telegramService.haptic('selection'); onDismiss?.(); }}>Позже</button>
        <button className={secondary} onClick={() => { telegramService.haptic('selection'); settings.toggle(true); onDismiss?.(); }}>Не напоминать</button>
      </div>
    </section>
  );
};
