import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { usePlus } from '../../plus/context';
import { telegramService } from '../../services/telegram';

export type SetMarker = (visible: boolean, resumeProfile?: boolean) => Promise<void>;
type Settings = { isProfileActive?: boolean; mapHidden?: boolean };

export function MapVisibility({ user, onChange }: { user: Settings; onChange: SetMarker }) {
  const { hidden } = usePlus();
  const paused = user.isProfileActive === false;
  const visible = !paused && !hidden && !user.mapHidden;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const update = async () => {
    if (saving || hidden) return;
    telegramService.haptic('selection');
    setSaving(true);
    setError(false);
    try {
      // Для старой невидимки отдельное явное действие. Маркер при этом остаётся скрытым.
      await onChange(paused ? false : !visible, paused);
      telegramService.haptic('success');
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  const locked = paused || hidden;
  const message = hidden ? 'Инкогнито скрывает и метку, и анкету в «Людях». Чтобы изменить это, выключи инкогнито в ГУЛЯЙ+.'
    : paused ? 'Ты по-прежнему в режиме невидимки. Можно вернуть анкету в «Люди», оставив метку скрытой.'
    : visible ? 'Метка видна. Если её скрыть, анкета останется в «Людях».'
    : 'На карте тебя не видно. Анкета осталась в «Людях».';
  const content = <>
    <span className={'grid h-10 w-10 shrink-0 place-items-center rounded-full ' +
      (visible ? 'bg-zine-sage/15 text-zine-sage' : 'bg-zine-plum/10 text-zine-plum')}>
      {visible ? <Eye size={21} aria-hidden /> : <EyeOff size={21} aria-hidden />}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block font-serif text-lead font-bold">{locked ? 'Анкета скрыта' : 'Метка на карте'}</span>
      <span className="mt-1 block text-cap text-zine-inkMuted">{message}</span>
    </span>
  </>;
  const layout = 'flex items-start w-full gap-3 text-left';
  return <section className="p-4 rounded-zine bg-zine-card border border-zine-border text-left text-zine-ink" aria-busy={saving}>
    {locked ? <div className={layout}>{content}</div> :
      <button type="button" className={layout + ' min-h-12 transition-transform enabled:active:scale-[0.98]'}
        role="switch" aria-checked={visible} aria-label="Видимость метки на карте" disabled={saving} onClick={update}>
        {content}
        <span aria-hidden className={'mt-1 h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors ' + (visible ? 'bg-zine-sage' : 'bg-zine-inkMuted')}>
          <span className={'block h-6 w-6 rounded-full bg-zine-cardElevated shadow motion-safe:transition-transform ' + (visible ? 'translate-x-5' : '')} />
        </span>
      </button>}
    {paused && !hidden && <button type="button" disabled={saving} onClick={update}
      className="w-full mt-3 min-h-12 rounded-zine-sm text-sm2 font-bold p-2 text-zine-paper bg-zine-ink transition-transform active:scale-[0.98]">
      {saving ? 'Сохраняю…' : 'Показать только в «Людях»'}
    </button>}
    {error && <p role="alert" className="text-sm2 text-zine-danger mt-2">Не получилось сохранить. Попробуй ещё раз.</p>}
  </section>;
}
