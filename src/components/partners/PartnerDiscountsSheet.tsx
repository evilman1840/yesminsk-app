import React, { useState } from 'react';
import { ChevronRight, MapPin, Ticket } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { telegramService } from '../../services/telegram';
import { track } from '../../analytics/runtime';
import { PARTNERS, type Partner, partnerOpenState } from './partners';
import { PartnerSheet } from './PartnerSheet';

interface PartnerDiscountsSheetProps {
  onClose: () => void;
  onCreateEventAtPartner?: (partner: Partner) => void;
}

/** Раздел «Скидки для своих»: все партнёры ГУЛЯЙ! со скидками и быстрым переходом к купону */
export const PartnerDiscountsSheet: React.FC<PartnerDiscountsSheetProps> = ({
  onClose,
  onCreateEventAtPartner
}) => {
  const [selected, setSelected] = useState<Partner | null>(null);

  const openPartner = (partner: Partner) => {
    telegramService.haptic('light');
    track('gulyai_partner_opened', { screen: 'places', partner_id: partner.id });
    setSelected(partner);
  };

  return (
    <>
      <BottomSheet onClose={onClose} title="Скидки для своих">
        <div className="px-4 pb-[max(24px,env(safe-area-inset-bottom))] space-y-4">
          <div className="rounded-zine bg-zine-terracotta/10 border border-zine-terracotta/20 px-4 py-3 flex items-start gap-3">
            <Ticket size={18} className="text-zine-terracotta shrink-0 mt-0.5" aria-hidden />
            <p className="text-[13px] leading-snug text-zine-ink">
              Места друзей ГУЛЯЙ!, где рады своим. Открой любое заведение и покажи купон на кассе до оплаты - удобно, когда зовёшь кого-то на кофе или встречу.
            </p>
          </div>

          {PARTNERS.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm2 text-zine-inkMuted">
                Пока здесь пусто, но скоро появятся уютные места со скидками для своих.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 rounded-full bg-zine-terracotta text-white text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer"
              >
                Вернуться на карту
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {PARTNERS.map((partner) => {
                const openState = partnerOpenState(partner);
                return (
                  <button
                    key={partner.id}
                    type="button"
                    onClick={() => openPartner(partner)}
                    className="w-full p-4 rounded-zine bg-zine-cardElevated border border-zine-border shadow-zine flex items-center gap-3.5 text-left active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-zine-bg border border-zine-border/70 flex items-center justify-center shrink-0 overflow-hidden">
                      <img
                        src={partner.cup}
                        alt={partner.name}
                        className="w-12 h-12 object-contain select-none"
                        draggable={false}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-zine-inkMuted truncate">
                          {partner.kind}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-zine-terracotta text-white text-[12px] font-extrabold leading-none shrink-0 shadow-xs">
                          {partner.discount.value}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-baseline gap-1.5 min-w-0">
                        <h3 className="font-serif text-[16px] font-bold text-zine-ink leading-snug truncate">
                          {partner.name}
                        </h3>
                      </div>

                      <p className="mt-0.5 text-[13px] font-medium text-zine-ink leading-snug line-clamp-2">
                        {partner.discount.what}
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-zine-inkMuted">
                        <span className="inline-flex items-center gap-1 min-w-0 truncate">
                          <MapPin size={12} className="shrink-0 text-zine-terracotta" aria-hidden />
                          <span className="truncate">
                            {partner.address}
                            {partner.addressHint ? ` · ${partner.addressHint}` : ''}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              openState.open ? 'bg-emerald-500' : 'bg-zine-inkMuted/45'
                            }`}
                            aria-hidden
                          />
                          <span>{openState.open ? 'Открыто' : 'Закрыто'}</span>
                        </span>
                      </div>
                    </div>

                    <ChevronRight size={18} className="text-zine-inkMuted shrink-0" aria-hidden />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </BottomSheet>

      {selected && (
        <PartnerSheet
          partner={selected}
          onClose={() => setSelected(null)}
          onCreateMeetup={
            onCreateEventAtPartner
              ? () => {
                  const chosen = selected;
                  setSelected(null);
                  onClose();
                  onCreateEventAtPartner(chosen);
                }
              : undefined
          }
        />
      )}
    </>
  );
};
