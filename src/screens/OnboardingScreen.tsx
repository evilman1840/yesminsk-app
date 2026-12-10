import React, { useRef, useState } from 'react';
import { LegalCheckboxes, LegalSheet, LegalKind } from '../components/common/Legal';
import { LEGAL_UI } from '../texts/legal';
import { HeartHandshake, ShieldCheck, Cake } from 'lucide-react';
import { telegramService } from '../services/telegram';
import { Logo } from '../components/ui/Logo';
import { useMainButton } from '../hooks/useTelegram';

interface OnboardingScreenProps {
  onAgree: () => Promise<void>;
}

// Что внутри — главные акценты: люди и живые встречи
const FEATURES = [
  {
    emoji: '👋',
    color: 'bg-zine-mustard/15',
    title: 'Люди рядом',
    text: 'Найди человека по душе для тёплого общения по взаимной симпатии'
  },
  {
    emoji: '🗓',
    color: 'bg-zine-terracotta/10',
    title: 'Сходки',
    text: 'Кофе, прогулки, настолки: прийти в одиночку и оказаться среди единомышленников'
  }
];

// Правила — коротко, но обязательно
const RULES = [
  { Icon: Cake, text: 'Только 18+. Заметили кого-то младше? Пожалуйтесь на анкету' },
  { Icon: HeartHandshake, text: 'Дружеское общение по умолчанию, а большее только по взаимному согласию' },
  { Icon: ShieldCheck, text: 'Метка на карте смещена на 500-800 м, где ты живёшь, никто не узнает' }
];

/**
 * Первый экран для новичка: о чём приложение и два правила
 */
export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onAgree }) => {
  const [choices, setChoices] = useState({ terms: false, privacy: false });
  const [highlight, setHighlight] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [doc, setDoc] = useState<LegalKind | null>(null);
  const choicesRef = useRef<HTMLDivElement>(null);
  const checked = choices.terms && choices.privacy;
  const tryAgree = async () => {
    if (busy) return;
    if (!checked) {
      setHighlight(true);
      choicesRef.current?.scrollIntoView({ block: 'nearest' });
      telegramService.haptic('error');
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await onAgree();
    } catch {
      setFailed(true);
      telegramService.haptic('error');
    } finally {
      setBusy(false);
    }
  };
  const hasNativeAgree = useMainButton({
    text: 'Выходим гулять!',
    onClick: tryAgree,
    enabled: !busy,
    loading: busy,
    active: !doc
  });
  return (
  <div className="flex flex-col h-full w-full bg-zine-paper overflow-y-auto px-6 pt-7">
    <Logo size="lg" withTagline />

    <h1 className="mt-6 font-serif font-bold text-display text-zine-ink">Чтобы в&nbsp;Минске не&nbsp;было одиноко</h1>
    <p className="mt-2 text-lead text-zine-inkMuted">Знакомься один на&nbsp;один или приходи на&nbsp;живые встречи.</p>

    <div className="mt-5 space-y-3">
      {FEATURES.map(({ emoji, color, title, text }) => (
        <div key={title} className="flex gap-4 items-center">
          <div className={`w-12 h-12 rounded-zine-sm flex items-center justify-center shrink-0 text-[24px] leading-none ${color}`}>{emoji}</div>
          <div className="min-w-0">
            <h3 className="text-lead font-bold text-zine-ink">{title}</h3>
            <p className="text-body text-zine-inkMuted">{text}</p>
          </div>
        </div>
      ))}
    </div>

    <p className="mt-3.5 flex gap-2 items-start text-sm2 text-zine-inkMuted">
      <span className="shrink-0 leading-5" aria-hidden="true">📍</span>
      <span>Плюс подборка мест по настроению, чтобы не гадать, куда пойти</span>
    </p>

    <div className="mt-5 p-4 rounded-zine bg-zine-card space-y-2.5">
      {RULES.map(({ Icon, text }) => (
        <p key={text} className="flex gap-3 items-start text-sm2 text-zine-ink">
          <Icon size={20} className="shrink-0 mt-0.5 text-zine-terracotta" />
          <span>{text}</span>
        </p>
      ))}
    </div>

    {/* Кнопка всегда видна внизу: в Telegram — нативная MainButton, в браузере — своя */}
    <div ref={choicesRef} className="mt-auto pt-5 pb-4">
      <LegalCheckboxes
        choices={choices}
        onChange={(kind, value) => setChoices((previous) => ({ ...previous, [kind]: value }))}
        onOpen={setDoc}
        highlight={highlight}
        disabled={busy}
      />
      {highlight && !checked && <p role="alert" className="mt-1.5 text-sm2 font-semibold text-zine-danger">{LEGAL_UI.needConsent}</p>}
      {failed && <p role="alert" className="mt-1.5 text-sm2 font-semibold text-zine-danger">{LEGAL_UI.failed}</p>}
    </div>
    <div className="pb-6">
      {!hasNativeAgree && (
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          telegramService.haptic('medium');
          tryAgree();
        }}
        className="w-full h-14 rounded-zine-sm bg-zine-terracotta active:bg-zine-terracottaHover text-white text-lead font-bold shadow-zine active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
      >
        Выходим гулять!
      </button>
      )}
    </div>
    {doc && <LegalSheet kind={doc} onClose={() => setDoc(null)} />}
  </div>
);
};
