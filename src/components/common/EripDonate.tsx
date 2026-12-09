import React, { useEffect, useId, useRef, useState } from 'react';
import { DONATE_COPY, ERIP_PHONE } from '../../config/donate';
import { telegramService } from '../../services/telegram';

const account = DONATE_COPY.find(item => item.method === 'erip')?.copy;

export const EripDonate: React.FC<{ copied: string | null; onCopy: (value: string) => void }> = ({ copied, onCopy }) => {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const detailsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      detailsRef.current?.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={() => {
          telegramService.haptic('selection');
          setOpen(value => !value);
        }}
        className="w-full min-h-14 rounded-zine-sm border border-zine-terracotta font-bold text-zine-terracotta active:scale-[0.98] transition-transform"
      >
        <span className="block">Поддержать через ЕРИП</span>
        <span className="block text-cap font-medium">Альфа-Банк · по номеру телефона</span>
      </button>
      <div id={detailsId} ref={detailsRef} hidden={!open} className="scroll-mt-3">
        {open && (
          <div className="mt-2 space-y-2 rounded-zine-sm bg-zine-card p-4 text-sm2 text-zine-ink">
            <p>
              В приложении своего банка открой ЕРИП → Банковские, финансовые услуги → Банки, НКФО.
            </p>
            <p>Выбери <b>Альфа-Банк</b> → <b>Пополнение счёта</b>.</p>
            <p>Введи номер телефона <b className="select-text">{ERIP_PHONE}</b> и сумму в рублях.</p>
            <button type="button" onClick={() => onCopy(ERIP_PHONE)} className="min-h-11 w-full rounded-zine-sm border border-zine-terracotta font-bold text-zine-terracotta active:scale-[0.98] transition-transform">
              {copied === ERIP_PHONE ? 'Номер скопирован ✓' : 'Скопировать номер'}
            </button>
            {account && (
              <details>
                <summary className="min-h-11 cursor-pointer py-3 text-zine-inkMuted">Перевести по номеру счёта</summary>
                <p className="break-all select-text">{account}</p>
                <button type="button" onClick={() => onCopy(account)} className="min-h-11 text-zine-terracotta underline">
                  {copied === account ? 'Счёт скопирован ✓' : 'Скопировать счёт'}
                </button>
              </details>
            )}
          </div>
        )}
      </div>
    </>
  );
};
