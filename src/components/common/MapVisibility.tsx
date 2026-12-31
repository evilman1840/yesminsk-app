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

  return <section className="p-4 rounded-zine-sm bg-zine-card border border-zine-border text-left">
    <button type="button" className="flex items-center w-full min-h-[48px] text-left gap-3 transition-transform enabled:active:scale-[0.98]"
      role="switch" aria-checked={visible} aria-label="Видимость на карте" disabled={saving || paused || hidden}
      onClick={update}>
      {visible ? <Eye size={24} className="text-zine-sage shrink-0" /> : <EyeOff size={24} className="text-zine-plum shrink-0"/>}
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-sm2 text-zine-ink">Видимость на карте</span>
        <span className="block mt-1 text-cap text-zine-inkMuted">
          {hidden ? 'Включено инкогнито. Тебя нет на карте и в «Людях».'
            : paused ? 'Анкета по-прежнему скрыта и на карте, и в «Людях».'
            : visible ? 'Метка видна. Можно бесплатно скрыть её и остаться в «Людях».'
            : 'Метка скрыта. В «Людях» твою анкету по-прежнему видно.'}
        </span>
      </span>
      <span aria-hidden className={'shrink-0 rounded-full text-cap font-bold px-3 py-1 ' + (visible ? 'bg-zine-sage text-white' : 'bg-zine-paper text-zine-inkMuted')}>
        {saving ? '…' : visible ? 'Вкл' : 'Выкл'}
      </span>
    </button>
    {hidden && <p className="text-cap text-zine-inkMuted mt-2">Чтобы изменить видимость, выключи инкогнито в ГУЛЯЙ+.</p>}
    {paused && !hidden && <button type="button" disabled={saving} onClick={update}
      className="w-full mt-3 min-h-[46px] rounded-zine-sm text-sm2 font-bold p-2 text-zine-terracotta bg-zine-paper transition-transform active:scale-[0.98]">
      Показать в «Людях» без метки
    </button>}
    {error && <p role="alert" className="text-sm2 text-zine-danger mt-2">Не получилось сохранить. Попробуй нажать ещё раз.</p>}
  </section>;
}
