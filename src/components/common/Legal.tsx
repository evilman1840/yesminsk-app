import { ui } from '../../i18n/translate';
import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { telegramService } from '../../services/telegram';
import { LEGAL_DATE, TERMS, PRIVACY, LEGAL_UI as T, LegalDoc } from '../../texts/legal';

export type LegalKind = 'terms' | 'privacy';
const DOCS: Record<LegalKind, LegalDoc> = { terms: TERMS, privacy: PRIVACY };

/**
 * Текст документа в шторке
 */
export const LegalSheet: React.FC<{ kind: LegalKind; onClose: () => void }> = ({ kind, onClose }) => {
  const doc = DOCS[kind];
  return (
    <BottomSheet title={doc.title} onClose={onClose}>
      <p className="text-sm2 text-zine-inkMuted">{ui(doc.intro).replace(LEGAL_DATE, ui(LEGAL_DATE))}</p>
      {doc.sections.map((s) => (
        <section key={s.title} className="mt-5">
          <h3 className="text-body font-bold text-zine-ink">{s.title}</h3>
          {s.text.map((t, i) => (
            <p key={i} className="mt-1.5 text-sm2 text-zine-ink">
              {t}
            </p>
          ))}
        </section>
      ))}
      <button onClick={onClose} className="mt-6 w-full h-12 rounded-zine-sm bg-zine-card text-body font-semibold text-zine-ink cursor-pointer">
        {T.close}
      </button>
    </BottomSheet>
  );
};

export const LegalCheckboxes: React.FC<{
  choices: Record<LegalKind, boolean>;
  onChange: (kind: LegalKind, checked: boolean) => void;
  onOpen: (kind: LegalKind) => void;
  highlight?: boolean;
  disabled?: boolean;
}> = ({
  choices,
  onChange,
  onOpen,
  highlight,
  disabled
}) => (
  <div className="space-y-2">
    {(['terms', 'privacy'] as const).map((kind) => (
      <div
        key={kind}
        className={`flex items-center rounded-zine-sm bg-zine-card ${highlight && !choices[kind] ? 'ring-2 ring-zine-danger' : ''}`}
      >
        <label className="flex min-h-[44px] flex-1 items-start gap-2.5 py-2.5 pl-3 text-sm2 text-zine-ink cursor-pointer">
          <input
            type="checkbox"
            checked={choices[kind]}
            disabled={disabled}
            onChange={(event) => {
              onChange(kind, event.target.checked);
              telegramService.haptic('selection');
            }}
            className="mt-0.5 h-5 w-5 shrink-0 accent-zine-terracotta cursor-pointer"
          />
          {kind === 'terms' ? T.termsChoice : T.privacyChoice}
        </label>
        <button
          type="button"
          onClick={() => onOpen(kind)}
          disabled={disabled}
          className="min-h-[44px] shrink-0 px-2.5 text-sm2 font-semibold text-zine-terracotta underline underline-offset-2 cursor-pointer active:scale-[0.98] transition-transform"
        >
          {kind === 'terms' ? T.termsLink : T.privacyLink}
        </button>
      </div>
    ))}
  </div>
);

/**
 * Для тех, кто зарегистрировался до документов: принять новую редакцию. Закрыть без принятия нельзя
 */
export const LegalUpdateOverlay: React.FC<{ onAccept: (choices: Record<LegalKind,boolean>) => Promise<void>; onDecline: () => Promise<void> }> = ({ onAccept, onDecline }) => {
  // Отказаться так же просто, как согласиться: удалить аккаунт (отзыв согласия)
  const [isDeclining, setIsDeclining] = useState(false);
  const [choices, setChoices] = useState({ terms: false, privacy: false });
  const checked = choices.terms && choices.privacy;
  const [highlight, setHighlight] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState<LegalKind | null>(null);

  const accept = async () => {
    if (!checked) {
      setHighlight(true);
      telegramService.haptic('error');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAccept(choices);
      telegramService.haptic('success');
    } catch {
      setError(T.failed);
    } finally {
      setBusy(false);
    }
  };

  const decline = async () => {
    setBusy(true);
    setError(null);
    try {
      await onDecline();
    } catch {
      setError(T.failed);
      setBusy(false);
    }
  };

  if (isDeclining) {
    return (
      <div className="fixed inset-0 z-40 bg-black/50 flex items-end justify-center">
        <div className="w-full max-w-md bg-zine-paper rounded-t-zine px-5 pt-6 pb-8">
          <h2 className="font-serif font-bold text-title text-zine-ink">{T.declineTitle}</h2>
          <p className="mt-2 text-body text-zine-inkMuted">{T.declineText}</p>
          {error && <p className="mt-2 text-sm2 font-semibold text-zine-danger">{error}</p>}
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button onClick={() => setIsDeclining(false)} disabled={busy} className="h-12 rounded-zine-sm bg-zine-card text-body font-semibold text-zine-ink cursor-pointer">
              {T.declineBack}
            </button>
            <button onClick={decline} disabled={busy} className="h-12 rounded-zine-sm bg-zine-danger text-white text-body font-bold flex items-center justify-center cursor-pointer">
              {busy ? <Loader2 size={20} className="animate-spin" /> : T.declineConfirm}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 bg-black/50 flex items-end justify-center">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-zine-paper rounded-t-zine px-5 pt-6 pb-8">
        <h2 className="font-serif font-bold text-title text-zine-ink">{T.updatedTitle}</h2>
        <p className="mt-2 text-body text-zine-inkMuted">{T.updatedText}</p>
        <div className="mt-4">
          <LegalCheckboxes
            choices={choices}
            onChange={(kind, checked) => setChoices((previous) => ({ ...previous, [kind]: checked }))}
            onOpen={setDoc}
            highlight={highlight}
            disabled={busy}
          />
        </div>
        {highlight && !checked && <p className="mt-2 text-sm2 font-semibold text-zine-danger">{T.needConsent}</p>}
        {error && <p className="mt-2 text-sm2 font-semibold text-zine-danger">{error}</p>}
        <button
          onClick={accept}
          disabled={busy}
          className={`mt-4 w-full h-14 rounded-zine-sm text-lead font-bold flex items-center justify-center cursor-pointer ${
            checked ? 'bg-zine-terracotta text-white' : 'bg-zine-card text-zine-inkMuted'
          }`}
        >
          {busy ? <Loader2 size={22} className="animate-spin" /> : T.accept}
        </button>
        <button onClick={() => setIsDeclining(true)} disabled={busy} className="mt-2 w-full h-11 text-sm2 font-semibold text-zine-inkMuted cursor-pointer">
          {T.decline}
        </button>
      </div>
      {doc && <LegalSheet kind={doc} onClose={() => setDoc(null)} />}
    </div>
  );
};
