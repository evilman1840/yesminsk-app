import { ui } from '../../i18n/translate';
import React from 'react';
import { GameSummary, GameLobby, GameView, SeaLobby } from '../../games/types';
import { DrawLobby } from '../../games/drawTypes';
import { DRAW_TEXTS as DT } from '../../texts/draw';
import { SEA_TEXTS as ST } from '../../texts/sea';
import { TRACTOR_TEXTS as TT } from '../../texts/tractors';
import { GAME_TEXTS as T } from '../../texts/games';
import { telegramService } from '../../services/telegram';
import { TractorPreview } from './TractorPreview';

/**
 * Меню «Игры»: на первом месте — «Крестики-Нолики на вопрос» (повод познакомиться и перейти в чат),
 * дальше — «Нарисуй!», «Морской бой» и «Трактор в Минске».
 * Вместо холодных маленьких цифр («0 ищут», «3 играли сегодня») показываем живые крючки игры и подсвечиваем реальный онлайн, когда ждут партию.
 */
export const GamesHub: React.FC<{
  topSlot?: React.ReactNode;
  summary: GameSummary | null;
  lobby: GameLobby | null;
  mine: GameView[];
  boardArt: React.ReactNode;
  onFive: () => void;
  onTractor: () => void;
  seaLobby: SeaLobby | null;
  seaArt: React.ReactNode;
  onSea: () => void;
  drawLobby: DrawLobby | null;
  drawArt: React.ReactNode;
  onDraw: () => void;
}> = ({ topSlot, summary, lobby, boardArt, onFive, onTractor, seaLobby, seaArt, onSea, drawLobby, drawArt, onDraw }) => {
  const tr = summary?.tractor;
  const fiveWaiting = (lobby?.searching ?? 0) > 0;
  const open = (fn: () => void) => () => {
    telegramService.haptic('light');
    fn();
  };
  return (
    <main className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 flex flex-col gap-3 [&>*]:shrink-0">
      {topSlot}

      <GameCard
        featured
        onClick={open(onFive)}
        art={
          <div className="absolute inset-0 flex items-center justify-center bg-zine-mustard/10">
            <div className="flex items-center gap-3 px-4">
              {boardArt}
              <div className="max-w-[148px] -rotate-2 rounded-zine-sm bg-zine-paper px-3 py-2 border border-zine-terracotta/40 shadow-zine-sm">
                <span className="block font-hand font-bold text-[20px] leading-5 text-zine-terracotta">{T.hubSticker}</span>
                <span className="mt-0.5 block text-[12px] leading-4 text-zine-inkMuted">☕ Обычное · 💭 Личное · 🌶 Острое</span>
              </div>
            </div>
          </div>
        }
        badge={
          fiveWaiting ? (
            <span className="h-6 px-2.5 rounded-full bg-zine-terracotta text-white text-cap font-bold flex items-center gap-1.5 shadow-zine-sm">
              <span className="w-2 h-2 rounded-full bg-white game-live-dot" />
              {T.hubBadgeWaiting}
            </span>
          ) : (
            <span className="h-6 px-2.5 rounded-full bg-zine-cardElevated border border-zine-terracotta/45 text-cap font-bold text-zine-terracotta flex items-center gap-1.5 shadow-zine-sm">
              {T.hubLive}
            </span>
          )
        }
        title={T.title}
        hint={T.hubHint}
        stats={[
          fiveWaiting
            ? { value: `🔥 ${lobby!.searching}`, label: T.hubSearching, tone: 'text-zine-terracotta', small: true }
            : { value: '10×10', label: T.hubPillarBoard, small: true },
          { value: T.hubPillarTopicsVal, label: T.hubPillarTopics, tone: 'text-zine-terracotta', small: true },
          { value: T.hubPillarChatVal, label: T.hubPillarChat, tone: 'text-zine-sage', small: true }
        ]}
      />

      <GameCard
        onClick={open(onDraw)}
        art={<div className="absolute inset-0 flex items-center justify-center bg-zine-mustard/10">{drawArt}</div>}
        badge={
          drawLobby?.unseenReady ? (
            <span className="h-6 px-2.5 rounded-full bg-zine-terracotta text-white text-cap font-semibold flex items-center">
              🔔 {drawLobby.unseenReady} готов
            </span>
          ) : (
            <span className="h-6 px-2.5 rounded-full bg-zine-cardElevated border border-zine-sage/40 text-cap font-semibold text-zine-sage flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-zine-sage" />
              С живыми людьми из ГУЛЯЙ!
            </span>
          )
        }
        title={DT.title}
        hint={DT.cardHint}
        stats={[
          drawLobby && drawLobby.activeChains > 0
            ? { value: String(drawLobby.activeChains), label: DT.hubInWay, tone: 'text-zine-sage', small: true }
            : { value: '25 сек', label: 'на свой ход', small: true },
          { value: '4 шага', label: 'рисунок и догадка', small: true },
          drawLobby && (drawLobby.totalPlayers ?? 0) >= 25
            ? { value: String(drawLobby.totalPlayers), label: DT.hubPlayers, small: true }
            : { value: 'Комикс', label: 'смеёмся вместе', small: true }
        ]}
      />

      <GameCard
        onClick={open(onSea)}
        art={<div className="absolute inset-0 flex items-center justify-center bg-zine-sky/10">{seaArt}</div>}
        badge={<span className="h-6 px-2.5 rounded-full bg-zine-terracotta text-white text-cap font-semibold flex items-center">{ST.badgeNew}</span>}
        title={ST.title}
        hint={ST.cardHint}
        stats={[
          seaLobby && seaLobby.searching > 0
            ? { value: `🔥 ${seaLobby.searching}`, label: ST.hubSearching, tone: 'text-zine-terracotta', small: true }
            : { value: '10×10', label: 'поле боя', small: true },
          { value: '10', label: 'кораблей во флоте', small: true },
          seaLobby && seaLobby.playing > 0
            ? { value: String(seaLobby.playing), label: ST.hubPlaying, tone: 'text-zine-sage', small: true }
            : { value: '1 на 1', label: 'с людьми и ботом', small: true }
        ]}
      />

      <GameCard
        onClick={open(onTractor)}
        art={<TractorPreview className="absolute inset-0" />}
        badge={<span className="h-6 px-2.5 rounded-full bg-zine-terracotta text-white text-cap font-semibold flex items-center">{TT.badgeNew}</span>}
        title={TT.title}
        hint={TT.cardHint}
        stats={[
          { value: 'До 3', label: 'побед в матче', small: true },
          tr && tr.best > 0
            ? { value: `${tr.best} с`, label: TT.statBest, small: true }
            : { value: 'Минск', label: 'стела и Свислочь', small: true },
          !tr
            ? { value: '…', label: TT.hubLeader, small: true }
            : tr.day.top[0]
              ? { value: tr.day.top[0].name, label: tr.day.top[0].me ? TT.hubLeaderMe : TT.hubLeader, tone: 'text-zine-terracotta', small: true }
              : { value: '🏆 №1', label: TT.hubLeaderNone, small: true }
        ]}
      />
    </main>
  );
};

const GameCard: React.FC<{
  featured?: boolean;
  onClick: () => void;
  art: React.ReactNode;
  badge: React.ReactNode;
  title: string;
  hint: string;
  stats: { value: string; label: string; tone?: string; small?: boolean }[];
}> = ({ featured = false, onClick, art, badge, title, hint, stats }) => (
  <button
    onClick={onClick}
    className={`shrink-0 w-full flex flex-col text-left rounded-zine bg-zine-cardElevated shadow-zine-sm overflow-hidden cursor-pointer active:scale-[0.99] transition-transform ${
      featured ? 'border-2 border-zine-terracotta/55' : 'border border-zine-border'
    }`}
  >
    {/* Картинка — постоянной высоты: карточек три, меню прокручивается, и сжимать её нельзя */}
    <div className="relative h-[156px] shrink-0 overflow-hidden">
      {art}
      <div className="absolute left-3 top-3">{badge}</div>
    </div>
    <div className="px-4 pt-2.5 pb-2">
      <div className="font-serif font-bold text-title text-zine-ink">{title}</div>
      <div className="text-sm2 text-zine-inkMuted leading-5">{hint}</div>
    </div>
    <div className="grid grid-cols-3 border-t border-zine-border">
      {stats.map((s, i) => (
        <div key={i} className={`px-1.5 py-2 text-center min-w-0 ${i ? 'border-l border-zine-border' : ''}`}>
          <div className={`font-serif font-bold leading-6 tabular-nums truncate ${s.small ? 'text-body' : 'text-lead'} ${s.tone || 'text-zine-ink'}`}>{ui(s.value)}</div>
          <div className="text-[12px] leading-4 text-zine-inkMuted">{s.label}</div>
        </div>
      ))}
    </div>
  </button>
);
