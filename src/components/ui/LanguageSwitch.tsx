import React, { useState } from 'react';
import { toast } from 'sonner';
import { setLanguage, useLanguage, type Language } from '../../i18n/language';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';

export function LanguageSwitch({ draft = false, disabled = false }: { draft?: boolean; disabled?: boolean }) {
  const language = useLanguage();
  const [saving, setSaving] = useState(false);
  async function choose(next: Language) {
    if (disabled || saving || language === next) return;
    telegramService.haptic('selection');
    setSaving(true);
    try {
      if (!draft && (await api.setLanguage(next)).language !== next) throw new Error();
      setLanguage(next);
    } catch {
      telegramService.haptic('error');
      toast.error(language === 'be' ? 'Не ўдалося змяніць мову. Паспрабуй яшчэ раз' : 'Не удалось сменить язык. Попробуй ещё раз');
    } finally {
      setSaving(false);
    }
  }
  return (
    <div role="group" aria-label={language === 'be' ? 'Мова' : 'Язык'} aria-busy={saving}
      onPointerDown={event => event.stopPropagation()}
      className="flex items-center rounded-full bg-zine-card border border-zine-border">
      {(['ru', 'be'] as const).map(code => (
        <button key={code} type="button" lang={code} aria-label={code === 'ru' ? 'Русский' : 'Беларуская'}
          aria-pressed={language === code} disabled={disabled || saving} onClick={() => choose(code)}
          className={`min-w-[44px] min-h-[44px] px-2 rounded-full text-xs font-bold transition-transform active:scale-[0.98] disabled:opacity-60 ${language === code ? 'bg-zine-ink text-zine-paper' : 'text-zine-inkMuted'}`}>
          {code === 'ru' ? 'РУ' : 'БЕЛ'}
        </button>
      ))}
    </div>
  );
}
