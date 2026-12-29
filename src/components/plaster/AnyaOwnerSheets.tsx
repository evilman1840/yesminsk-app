import { ui } from '../../i18n/translate';
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { AnyaPlasterOwn, PlasterTabKey, UserProfile } from '../../types';
import { api } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { useBackButton } from '../../hooks/useTelegram';
import { AnyaPlasterOverlay, PhoenixWingIcon } from './AnyaPlasterOverlay';

/**
 * Попап №1 для участников, у которых уже собран авто-пластырь по заполненной анкете.
 * Показывает их собственное фото с готовым 3D-пластырем и цветными закладками.
 */
export const PlasterWelcomeSheet: React.FC<{
  avatarUrl: string;
  plaster: AnyaPlasterOwn;
  onInspectOwn: () => void;
  onLater: () => void;
  onRemovePlaster: () => void;
}> = ({ avatarUrl, plaster, onInspectOwn, onLater, onRemovePlaster }) => {
  const [removing, setRemoving] = useState(false);
  useBackButton(onLater);

  return createPortal(
    <div
      className="fixed inset-0 z-[82] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onLater}
      role="dialog"
      aria-modal="true"
      aria-label="Мы создали пластырь для твоей анкеты"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border flex flex-col overflow-hidden shadow-2xl"
        style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="w-10 h-1 rounded-full bg-zine-border mx-auto mt-2.5 shrink-0" />
        <div className="flex-1 overflow-y-auto px-4 pt-2 pb-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-full bg-zine-terracotta/12 text-zine-terracotta text-cap font-extrabold">
              🎁 Новое в ГУЛЯЙ! · Уже готово
            </span>
            <button
              type="button"
              onClick={onLater}
              aria-label="Закрыть"
              className="w-9 h-9 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="relative rounded-zine overflow-hidden bg-zine-card aspect-[4/4.2] shadow-md">
            <img
              src={avatarUrl}
              alt="Твоё фото"
              className="w-full h-full object-cover object-[center_22%]"
            />
            <AnyaPlasterOverlay
              plaster={plaster}
              compact
              onOpenTab={() => onInspectOwn()}
            />
          </div>

          <div>
            <h2 className="font-serif font-bold text-[19px] leading-snug">
              Мы собрали пластырь и закладки на твоё фото!
            </h2>
            <p className="mt-1 text-sm2 text-zine-inkMuted">
              Твоя анкета уже заполнена, поэтому мы создали пластырь с твоим вайбом и ценностями. Конечно, можешь отредактировать!
            </p>
          </div>

          <div className="rounded-zine-sm bg-zine-card border border-zine-border p-3 space-y-1.5 text-sm2">
            <p>🩹 <b>Почему пластырь:</b> одна живая фраза вместо анкеты-резюме сразу цепляет своих людей.</p>
            <p>🔖 <b>Цветные закладки:</b> подскажут твой ритм и куда тебя позвать вместо неловкого «привет».</p>
            <p>
              ✨ <b>Хочешь глубже:</b> за 2-мин диалог с Аней добавишь к имени значок открытости{' '}
              <PhoenixWingIcon size={16} /> с крылом.
            </p>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('medium');
                onInspectOwn();
              }}
              className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
            >
              Посмотреть свой пластырь{'\u00A0'}→
            </button>
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                onLater();
              }}
              className="w-full min-h-[44px] rounded-zine-sm bg-zine-card border border-zine-border text-zine-ink font-bold text-sm2 active:scale-[0.98] transition-transform cursor-pointer"
            >
              Посмотрю позже
            </button>
            <button
              type="button"
              disabled={removing}
              onClick={async () => {
                telegramService.haptic('warning');
                setRemoving(true);
                await onRemovePlaster();
                setRemoving(false);
              }}
              className="w-full min-h-[38px] text-cap font-bold text-zine-inkMuted underline cursor-pointer"
            >
              {removing ? 'Убираем пластырь...' : 'Убрать пластырь с моего фото'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

/**
 * «Моя анкета со стороны» + «Настройка пластыря»:
 * владелец может посмотреть каждую карточку глазами гостей, поменять фразу,
 * переключиться на запасную, скрыть/показать любую карточку или весь пластырь и пройти 2-мин интервью.
 */
export const PlasterManageSheet: React.FC<{
  me: UserProfile;
  plaster: AnyaPlasterOwn;
  onUpdated: (next: AnyaPlasterOwn) => void;
  onPreviewCard: (tab: PlasterTabKey) => void;
  onStartInterview: () => void;
  onClose: () => void;
}> = ({ me, plaster, onUpdated, onPreviewCard, onStartInterview, onClose }) => {
  const [phrase, setPhrase] = useState(plaster.plasterPhrase);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  useBackButton(onClose);

  const savePatch = async (patch: Parameters<typeof api.updateMyPlaster>[0], msg: string) => {
    setSaving(true);
    setStatusMsg('');
    try {
      const res = await api.updateMyPlaster(patch);
      if (res.ok && res.anyaPlaster) {
        onUpdated(res.anyaPlaster);
        setPhrase(res.anyaPlaster.plasterPhrase);
        telegramService.haptic('success');
        setStatusMsg(msg);
      }
    } catch (e: any) {
      setStatusMsg(e?.message || 'Не удалось сохранить');
    } finally {
      setSaving(false);
    }
  };

  const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
  const isDirty = phrase.trim() !== plaster.plasterPhrase.trim() && phrase.trim().length >= 4;

  const cardRows: {
    key: PlasterTabKey;
    icon: string;
    label: string;
    exists: boolean;
    visible: boolean;
    patchKey: 'vibeVisible' | 'unmaskedVisible' | 'keyVisible';
  }[] = [
    {
      key: 'vibe',
      icon: '✨',
      label: 'Мой вайб',
      exists: Boolean(plaster.vibe?.title || plaster.vibe?.body),
      visible: plaster.vibe?.visible !== false,
      patchKey: 'vibeVisible'
    },
    {
      key: 'unmasked',
      icon: '🩹',
      label: 'Я без маски',
      exists: Boolean(plaster.unmasked?.include && plaster.unmasked?.title),
      visible: plaster.unmasked?.visible !== false,
      patchKey: 'unmaskedVisible'
    },
    {
      key: 'key',
      icon: '🗝',
      label: 'Ключ ко мне',
      exists: Boolean(plaster.key?.title || plaster.key?.body),
      visible: plaster.key?.visible !== false,
      patchKey: 'keyVisible'
    }
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Мой пластырь и закладки"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] bg-zine-paper text-zine-ink rounded-t-[28px] border-t border-zine-border flex flex-col overflow-hidden shadow-2xl"
        style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="w-10 h-1 rounded-full bg-zine-border mx-auto mt-2.5 shrink-0" />
        <header className="px-4 pt-2 pb-2 flex items-center justify-between gap-2 shrink-0">
          <div>
            <p className="text-cap font-bold text-zine-inkMuted uppercase tracking-wide">Моя анкета со стороны</p>
            <h3 className="font-serif font-bold text-title">Настройка пластыря</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="w-10 h-10 rounded-full bg-zine-card text-zine-inkMuted flex items-center justify-center cursor-pointer"
          >
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3.5">
          {/* Превью собственного фото с пластырем */}
          <div className="relative rounded-zine overflow-hidden bg-zine-card aspect-[4/3.7]">
            <img
              src={me.avatarUrl}
              alt={me.firstName}
              className={`w-full h-full object-cover object-[center_24%] ${plaster.hiddenByOwner ? 'opacity-70' : ''}`}
            />
            {!plaster.hiddenByOwner ? (
              <AnyaPlasterOverlay
                plaster={{ ...plaster, plasterPhrase: phrase || plaster.plasterPhrase }}
                compact
                onOpenTab={(tab) => onPreviewCard(tab)}
              />
            ) : (
              <div className="absolute inset-x-4 bottom-3 rounded-xl bg-black/70 text-white px-3 py-2 text-center text-sm2 font-semibold">
                Пластырь сейчас скрыт с твоей анкеты
              </div>
            )}
          </div>

          {/* 1-строчная панель быстрых действий */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onPreviewCard('vibe')}
              className="min-h-[44px] rounded-zine-sm bg-zine-cardElevated border border-zine-border text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer"
            >
              👀 Карточки глазами гостей
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void savePatch(
                  { hiddenByOwner: !plaster.hiddenByOwner },
                  plaster.hiddenByOwner ? 'Пластырь возвращён на фото' : 'Пластырь скрыт с анкеты'
                )
              }
              className="min-h-[44px] rounded-zine-sm bg-zine-card border border-zine-border text-sm2 font-bold active:scale-[0.98] transition-transform cursor-pointer"
            >
              {plaster.hiddenByOwner ? '✨ Вернуть пластырь' : '🙈 Убрать пластырь'}
            </button>
          </div>

          {/* Редактирование фразы на пластыре */}
          <div className="rounded-zine bg-zine-cardElevated border border-zine-border p-3.5 space-y-2">
            <div className="flex items-center justify-between text-cap font-bold text-zine-inkMuted">
              <span>Фраза на пластыре</span>
              <span className={phrase.length > 38 ? 'text-zine-terracotta' : ''}>
                {countWords(phrase)} сл. · {phrase.length}/38 симв.
              </span>
            </div>
            <input
              type="text"
              maxLength={44}
              value={phrase}
              onChange={(e) => setPhrase(e.target.value.replace(/—/g, '-'))}
              className="w-full min-h-[44px] px-3 rounded-xl bg-zine-paper border border-zine-border font-serif font-bold italic text-[15px] text-zine-ink"
            />
            {isDirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void savePatch({ plasterPhrase: phrase }, 'Фраза на пластыре сохранена')}
                className="w-full min-h-[44px] rounded-xl bg-zine-terracotta text-white font-bold text-sm2 active:scale-[0.98] cursor-pointer"
              >
                {saving ? 'Сохраняем...' : 'Сохранить фразу'}
              </button>
            )}
            {plaster.phraseAlternates?.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-cap font-semibold text-zine-inkMuted">Или выбери запасной вариант:</p>
                {plaster.phraseAlternates.map((alt) => (
                  <button
                    key={alt}
                    type="button"
                    disabled={saving}
                    onClick={() => void savePatch({ plasterPhrase: alt }, 'Поставили выбранную фразу')}
                    className="w-full text-left min-h-[40px] px-3 py-2 rounded-xl bg-zine-card border border-dashed border-zine-border text-sm2 font-semibold text-zine-ink active:scale-[0.98] cursor-pointer"
                  >
                    ⇄ {alt}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Управление видимостью каждой закладки + просмотр глазами гостей */}
          <div className="rounded-zine bg-zine-cardElevated border border-zine-border p-3.5 space-y-2">
            <p className="text-cap font-bold text-zine-inkMuted uppercase tracking-wide">Карточки ценностей и границ</p>
            {cardRows.filter((r) => r.exists).map((row) => (
              <div
                key={row.key}
                className="flex items-center justify-between gap-2 rounded-xl bg-zine-paper border border-zine-border px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => onPreviewCard(row.key)}
                  className="flex-1 min-h-[36px] text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="text-sm2 font-bold">
                    {row.icon} {ui(row.label)}
                  </span>
                  <span className="text-cap font-bold text-zine-terracotta whitespace-nowrap">Смотреть{'\u00A0'}→</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void savePatch(
                      { [row.patchKey]: !row.visible },
                      row.visible ? `Карточка «${ui(row.label)}» скрыта` : `Карточка «${ui(row.label)}» видна`
                    )
                  }
                  className={`shrink-0 h-8 px-2.5 rounded-full text-cap font-bold cursor-pointer ${
                    row.visible
                      ? 'bg-zine-sage/18 text-zine-sage border border-zine-sage/35'
                      : 'bg-zine-card text-zine-inkMuted border border-zine-border'
                  }`}
                >
                  {row.visible ? '✓ Видна' : '🔒 Скрыта'}
                </button>
              </div>
            ))}
          </div>

          {/* Призыв на 2-минутное интервью с Аней (для значка открытости с крылом) */}
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              onClose();
              onStartInterview();
            }}
            className="w-full rounded-zine bg-zine-cardElevated border border-zine-terracotta/45 p-3.5 flex items-center gap-3 text-left text-zine-ink active:scale-[0.98] transition-transform cursor-pointer"
          >
            <img
              src="/anya-plaster/anya-avatar.webp"
              alt="Аня"
              className="w-10 h-10 rounded-full object-cover border border-zine-terracotta shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-[13.5px] text-zine-ink leading-tight whitespace-nowrap truncate">
                {plaster.hasOpennessWing ? 'Обновить интервью с Аней' : 'Пройди 2-мин интервью с Аней'}
              </p>
              <p className="text-cap text-zine-inkMuted leading-snug mt-0.5">
                {plaster.hasOpennessWing
                  ? <>Значок открытости <PhoenixWingIcon size={16} /> уже возле твоего имени</>
                  : <>Раскроешь себя для своих людей и получишь значок <PhoenixWingIcon size={16} /> возле имени</>}
              </p>
            </div>
            <span className="text-zine-terracotta font-extrabold text-lg shrink-0">→</span>
          </button>

          {statusMsg && <p className="text-center text-sm2 font-bold text-zine-sage">{ui(statusMsg)}</p>}
        </div>
      </div>
    </div>,
    document.body
  );
};

/**
 * Нативная карточка-открытка прямо в ленте «Люди» (после 2-й анкеты) для участников без пластыря.
 */
export const PlasterInFeedCard: React.FC<{
  onStartInterview: () => void;
  onDismiss: () => void;
}> = ({ onStartInterview, onDismiss }) => (
  <div className="h-full w-full snap-start snap-always p-3 flex flex-col overflow-y-auto">
    <div className="my-auto rounded-zine bg-zine-cardElevated border border-zine-border overflow-hidden shadow-zine-sm shrink-0">
      <img
        src="/anya-plaster/launch-infeed-card.webp"
        alt=""
        className="w-full aspect-[16/9] object-cover block"
      />
      <div className="p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <img
            src="/anya-plaster/anya-avatar.webp"
            alt="Аня"
            className="w-7 h-7 rounded-full object-cover border border-zine-terracotta shrink-0"
          />
          <span className="font-hand text-[22px] leading-none text-zine-terracotta">
            ✨ Аня поможет раскрыть тебя без резюме
          </span>
        </div>
        <h3 className="font-serif font-bold text-[19px] leading-snug text-zine-ink">
          Хочешь такой же пластырь и закладки на своё фото?
        </h3>
        <p className="text-sm2 text-zine-inkMuted">
          По обычным тегам людям непросто решиться написать первыми. Ответь Ане текстом на пару вопросов за 2 минуты:
        </p>
        <div className="rounded-xl bg-zine-card p-3 space-y-1.5 text-sm2 text-zine-ink">
          <p>🩹 <b>Живой пластырь на фото</b> с твоим характером (сможешь менять любое слово).</p>
          <p>🗝 <b>3 цветные закладки</b> и открытка, куда тебя лучше позвать вместо сухого «привет».</p>
          <p>
            <PhoenixWingIcon size={16} /> <b>Значок открытости с крылом</b> возле твоего имени в ленте.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('medium');
            onStartInterview();
          }}
          className="w-full min-h-[48px] rounded-zine-sm bg-zine-terracotta text-white font-bold text-body whitespace-nowrap active:scale-[0.98] transition-transform cursor-pointer"
        >
          Собрать свой пластырь за 2 мин{'\u00A0'}→
        </button>
        <button
          type="button"
          onClick={() => {
            telegramService.haptic('light');
            onDismiss();
          }}
          className="w-full min-h-[40px] text-sm2 font-semibold text-zine-inkMuted cursor-pointer"
        >
          Пока просто листаю анкеты
        </button>
      </div>
    </div>
  </div>
);
