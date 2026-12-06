import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Dices, Flag, RotateCcw, Trash2 } from 'lucide-react';
import { api, serverUrl } from '../../services/api';
import { telegramService } from '../../services/telegram';
import { useBackButton } from '../../hooks/useTelegram';
import { useOpenUser } from '../../context/openUser';
import { BottomSheet } from '../ui/BottomSheet';
import { DrawComic, DrawLobby, DrawTurn } from '../../games/drawTypes';
import { DRAW_TEXTS as DT } from '../../texts/draw';

const COLORS = [
  { id: 'ink', hex: '#2B2623', label: 'Чернила' },
  { id: 'terracotta', hex: '#D95C3C', label: 'Терракота' },
  { id: 'mustard', hex: '#E2A03F', label: 'Горчица' },
  { id: 'sage', hex: '#5B7B68', label: 'Шалфей' },
  { id: 'sky', hex: '#3B729E', label: 'Небо' }
] as const;

const STAMPS = ['👀', '🕶️', '👑', '🔥', '💦', '❤️', '💥'] as const;

type Stroke =
  | { type: 'path'; color: string; size: number; points: { x: number; y: number }[] }
  | { type: 'stamp'; emoji: string; x: number; y: number };

type ScreenMode = 'home' | 'turn' | 'sent' | 'comic';

/** Дурацкая иллюстрация для карточки в «Играх» и фоном на главной «Нарисуй!» */
export const DrawArt: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 220 156" className={className} aria-hidden="true">
    <path d="M46 56 Q34 26 58 38" fill="none" stroke="rgb(var(--c-mustard))" strokeWidth="5" strokeLinecap="round" />
    <path d="M122 50 Q142 22 116 36" fill="none" stroke="rgb(var(--c-mustard))" strokeWidth="5" strokeLinecap="round" />
    <ellipse cx="88" cy="80" rx="44" ry="37" fill="rgb(var(--c-mustard) / 0.16)" stroke="rgb(var(--c-ink))" strokeWidth="4.5" />
    <circle cx="73" cy="72" r="9" fill="#FFFDF9" stroke="rgb(var(--c-ink))" strokeWidth="2.5" />
    <circle cx="75" cy="72" r="3.8" fill="rgb(var(--c-ink))" />
    <circle cx="104" cy="70" r="11" fill="#FFFDF9" stroke="rgb(var(--c-ink))" strokeWidth="2.5" />
    <circle cx="101" cy="70" r="4.2" fill="rgb(var(--c-ink))" />
    <path d="M76 98 Q88 89 102 99" fill="none" stroke="rgb(var(--c-terracotta))" strokeWidth="4.5" strokeLinecap="round" />
    <rect x="136" y="92" width="36" height="38" rx="7" fill="rgb(var(--c-terracotta) / 0.22)" stroke="rgb(var(--c-terracotta))" strokeWidth="4" />
    <path d="M172 101 Q186 101 186 112 Q186 122 172 122" fill="none" stroke="rgb(var(--c-terracotta))" strokeWidth="4" />
    <path d="M148 82 Q144 70 152 62 M160 82 Q156 70 164 62" fill="none" stroke="rgb(var(--c-ink-muted))" strokeWidth="3.5" strokeLinecap="round" />
  </svg>
);

const HeroDoodle: React.FC = () => (
  <svg
    viewBox="0 0 180 160"
    className="pointer-events-none absolute -right-2 -bottom-2 w-[155px] h-[138px] opacity-20 text-zine-ink"
    aria-hidden="true"
  >
    <path d="M35 52 Q24 22 48 34" fill="none" stroke="rgb(var(--c-mustard))" strokeWidth="5" strokeLinecap="round" />
    <path d="M112 46 Q132 18 106 32" fill="none" stroke="rgb(var(--c-mustard))" strokeWidth="5" strokeLinecap="round" />
    <ellipse cx="78" cy="76" rx="44" ry="38" fill="none" stroke="currentColor" strokeWidth="5" />
    <circle cx="63" cy="68" r="9" fill="currentColor" />
    <circle cx="65" cy="68" r="4" fill="rgb(var(--c-paper))" />
    <circle cx="94" cy="66" r="11" fill="currentColor" />
    <circle cx="91" cy="66" r="4.5" fill="rgb(var(--c-paper))" />
    <path d="M66 94 Q78 84 92 96" fill="none" stroke="rgb(var(--c-terracotta))" strokeWidth="4.5" strokeLinecap="round" />
    <rect x="122" y="92" width="34" height="36" rx="6" fill="none" stroke="rgb(var(--c-mustard))" strokeWidth="4.5" />
    <path d="M156 100 Q170 100 170 112 Q170 122 156 122" fill="none" stroke="rgb(var(--c-mustard))" strokeWidth="4.5" />
    <path d="M132 82 Q128 70 136 62 M144 82 Q140 70 148 62" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
  </svg>
);

async function buildSharePng(comic: DrawComic): Promise<Blob | null> {
  try {
    const canvas = document.createElement('canvas');
    const W = 900;
    const H = 680;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#D95C3C';
    ctx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('ГУЛЯЙ! · МИНСК РИСУЕТ', 44, 56);

    const lastGuess = comic.steps[comic.steps.length - 1]?.text || 'Смешной финал';
    ctx.fillStyle = '#2B2623';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText(`Было: «${comic.prompt.slice(0, 34)}»`, 44, 108);
    ctx.fillStyle = '#D95C3C';
    ctx.fillText(`Стало: «${lastGuess.slice(0, 34)}»`, 44, 152);

    const drawings = comic.steps.filter((s) => s.kind === 'draw' && s.image).slice(0, 2);
    const loadImg = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    for (let i = 0; i < drawings.length; i++) {
      const boxX = 44 + i * 416;
      const boxY = 186;
      const boxW = 396;
      const boxH = 380;
      ctx.fillStyle = '#FFFDF9';
      ctx.strokeStyle = '#E8DFD5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 24);
      ctx.fill();
      ctx.stroke();

      const img = await loadImg(drawings[i].image!);
      if (img) {
        ctx.drawImage(img, boxX + 12, boxY + 12, boxW - 24, boxH - 52);
      }
      ctx.fillStyle = '#6B635C';
      ctx.font = '600 18px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(`🎨 ${drawings[i].firstName}`, boxX + 18, boxY + boxH - 16);
    }

    ctx.fillStyle = '#6B635C';
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('Сыграй с Минском: t.me/yesminsk_app_bot', 44, H - 36);

    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  } catch {
    return null;
  }
}

export const DrawGame: React.FC<{
  initialComicId?: string;
  onExit: () => void;
  onPhaseChange?: (phase: 'menu' | 'game') => void;
}> = ({ initialComicId, onExit, onPhaseChange }) => {
  const openUser = useOpenUser();
  const [mode, setMode] = useState<ScreenMode>('home');
  const [lobby, setLobby] = useState<DrawLobby | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [turn, setTurn] = useState<DrawTurn | null>(null);
  const [comic, setComic] = useState<DrawComic | null>(null);
  const [revealed, setRevealed] = useState(2);
  const [sentInfo, setSentInfo] = useState<{ stepsCount: number; maxSteps: number } | null>(null);

  // Состояние холста
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const [color, setColor] = useState<string>(COLORS[0].hex);
  const [eraser, setEraser] = useState(false);
  const [activeStamp, setActiveStamp] = useState<string | null>(null);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [timer, setTimer] = useState(30);

  // Угадывание
  const [guessText, setGuessText] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [toast, setToast] = useState('');
  const [shareOpen, setShareOpen] = useState(false);

  const showToast = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => setToast((cur) => (cur === text ? '' : cur)), 2600);
  }, []);

  const loadLobby = useCallback(async () => {
    setLoading(true);
    setLoadErr('');
    try {
      const data = await api.drawLobby();
      setLobby(data);
    } catch {
      setLoadErr(DT.loadErr);
    } finally {
      setLoading(false);
    }
  }, []);

  const openComic = useCallback(async (id: string, showAll = false) => {
    setBusy(true);
    setErrMsg('');
    try {
      const data = await api.drawGet(id);
      setComic(data);
      setRevealed(showAll ? data.steps.length : Math.min(2, data.steps.length));
      setMode('comic');
    } catch (e: any) {
      showToast(e?.message || 'Комикс пока ещё собирается');
    } finally {
      setBusy(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadLobby();
    if (initialComicId) {
      openComic(initialComicId, false);
    }
  }, [initialComicId, loadLobby, openComic]);

  useEffect(() => {
    onPhaseChange?.(mode === 'home' ? 'menu' : 'game');
  }, [mode, onPhaseChange]);

  const handleBack = useCallback(() => {
    telegramService.haptic('light');
    if (mode === 'turn' && turn) {
      api.drawRelease(turn.chainId);
      setTurn(null);
      setMode('home');
      loadLobby();
      return;
    }
    if (mode !== 'home') {
      setMode('home');
      setShareOpen(false);
      loadLobby();
      return;
    }
    onExit();
  }, [mode, turn, onExit, loadLobby]);

  useBackButton(handleBack);

  // Таймер рисования
  useEffect(() => {
    if (mode !== 'turn' || turn?.kind !== 'draw') return;
    setTimer(30);
    const id = setInterval(() => {
      setTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [mode, turn?.chainId, turn?.kind]);

  // Перерисовка холста
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, 0, rect.width, rect.height);

    for (const s of strokesRef.current) {
      if (s.type === 'stamp') {
        ctx.font = '36px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.emoji, s.x, s.y);
        continue;
      }
      if (s.points.length < 2) {
        ctx.beginPath();
        ctx.fillStyle = s.color;
        ctx.arc(s.points[0].x, s.points[0].y, s.size / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
    }
  }, []);

  // Инициализация размеров холста
  useEffect(() => {
    if (mode !== 'turn' || turn?.kind !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    redrawCanvas();
  }, [mode, turn?.chainId, turn?.kind, redrawCanvas]);

  const drawingRef = useRef(false);
  const currentStrokeRef = useRef<Extract<Stroke, { type: 'path' }> | null>(null);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const pt = { x: e.clientX - r.left, y: e.clientY - r.top };
    setHasDrawn(true);
    setErrMsg('');

    if (activeStamp) {
      telegramService.haptic('light');
      strokesRef.current.push({ type: 'stamp', emoji: activeStamp, x: pt.x, y: pt.y });
      redrawCanvas();
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const stroke: Extract<Stroke, { type: 'path' }> = {
      type: 'path',
      color: eraser ? '#FFFDF9' : color,
      size: eraser ? 18 : 6,
      points: [pt]
    };
    currentStrokeRef.current = stroke;
    strokesRef.current.push(stroke);
    redrawCanvas();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !currentStrokeRef.current || !canvasRef.current) return;
    e.preventDefault();
    const r = canvasRef.current.getBoundingClientRect();
    currentStrokeRef.current.points.push({ x: e.clientX - r.left, y: e.clientY - r.top });
    redrawCanvas();
  };

  const onPointerUp = () => {
    drawingRef.current = false;
    currentStrokeRef.current = null;
  };

  const handleTakeTurn = async () => {
    telegramService.haptic('medium');
    setBusy(true);
    setErrMsg('');
    try {
      const next = await api.drawTake();
      strokesRef.current = [];
      setHasDrawn(false);
      setEraser(false);
      setActiveStamp(null);
      setColor(COLORS[0].hex);
      setGuessText('');
      setTurn(next);
      setMode('turn');
    } catch (e: any) {
      showToast(e?.message || 'Не получилось подобрать ход');
    } finally {
      setBusy(false);
    }
  };

  const handleReroll = async () => {
    if (!turn || turn.stepIdx !== 0) return;
    telegramService.haptic('light');
    try {
      const res = await api.drawReroll(turn.chainId);
      setTurn({ ...turn, prompt: res.prompt });
    } catch {
      /* оставляем прежнее */
    }
  };

  const handleSubmit = async () => {
    if (!turn || busy) return;
    setErrMsg('');

    if (turn.kind === 'draw') {
      if (!hasDrawn || !canvasRef.current) {
        setErrMsg(DT.drawEmptyErr);
        telegramService.haptic('error');
        return;
      }
      setBusy(true);
      try {
        // Ужимаем до 480px для быстрой отправки
        const out = document.createElement('canvas');
        out.width = 480;
        out.height = 440;
        const octx = out.getContext('2d');
        if (octx) {
          octx.fillStyle = '#FFFDF9';
          octx.fillRect(0, 0, out.width, out.height);
          octx.drawImage(canvasRef.current, 0, 0, out.width, out.height);
        }
        let dataUrl = out.toDataURL('image/webp', 0.8);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = out.toDataURL('image/png');
        }
        const res = await api.drawSubmit(turn.chainId, { image: dataUrl });
        telegramService.haptic('success');
        setTurn(null);
        if (res.finished && res.comic) {
          setComic(res.comic);
          setRevealed(Math.min(2, res.comic.steps.length));
          setMode('comic');
        } else {
          setSentInfo({ stepsCount: res.stepsCount || 1, maxSteps: res.maxSteps || 4 });
          setMode('sent');
        }
      } catch (e: any) {
        setErrMsg(e?.message || 'Не получилось отправить рисунок');
        telegramService.haptic('error');
      } finally {
        setBusy(false);
      }
      return;
    }

    const clean = guessText.trim();
    if (clean.length < 2) {
      setErrMsg(DT.guessEmptyErr);
      telegramService.haptic('error');
      return;
    }
    setBusy(true);
    try {
      const res = await api.drawSubmit(turn.chainId, { text: clean });
      telegramService.haptic('success');
      setTurn(null);
      if (res.finished && res.comic) {
        setComic(res.comic);
        setRevealed(Math.min(2, res.comic.steps.length));
        setMode('comic');
      } else {
        setSentInfo({ stepsCount: res.stepsCount || 2, maxSteps: res.maxSteps || 4 });
        setMode('sent');
      }
    } catch (e: any) {
      setErrMsg(e?.message || 'Не получилось отправить догадку');
      telegramService.haptic('error');
    } finally {
      setBusy(false);
    }
  };

  const handleReact = async (stepIdx: number, emoji: string) => {
    if (!comic) return;
    telegramService.haptic('light');
    try {
      const updated = await api.drawReact(comic.id, stepIdx, emoji);
      setComic(updated);
    } catch {
      /* тихо */
    }
  };

  const handleVote = async (stepIdx: number, authorName: string) => {
    if (!comic) return;
    telegramService.haptic('success');
    try {
      const updated = await api.drawVote(comic.id, stepIdx);
      setComic(updated);
      showToast(`Корона улетела! ${authorName} получит сообщение от бота 🏆`);
    } catch (e: any) {
      showToast(e?.message || 'Не получилось проголосовать');
    }
  };

  const handleReport = async () => {
    if (!comic) return;
    telegramService.haptic('warning');
    await api.drawReport(comic.id, 0);
    showToast(DT.reportDone);
    setMode('home');
    loadLobby();
  };

  const handleOpenThreads = () => {
    if (!comic) return;
    telegramService.haptic('medium');
    const lastGuess = comic.steps[comic.steps.length - 1]?.text || 'Смешной финал';
    const shareUrl = serverUrl(`/share/draw/${comic.id}`);
    const text = `Мы в ГУЛЯЙ! нарисовали: «${comic.prompt}» → а в конце вышло «${lastGuess}» 😂 Попробуй тоже!`;
    const intent = `https://www.threads.net/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`;
    telegramService.openLink(intent);
    setShareOpen(false);
  };

  const handleSaveCard = async () => {
    if (!comic) return;
    telegramService.haptic('medium');
    const blob = await buildSharePng(comic);
    if (!blob) {
      showToast('Не получилось собрать картинку');
      return;
    }
    const file = new File([blob], `gulyai-comic-${comic.id.slice(-5)}.png`, { type: 'image/png' });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Комикс из ГУЛЯЙ!' });
        setShareOpen(false);
        return;
      } catch {
        /* fallback к скачиванию */
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('Картинка сохранена! Можно кидать прямо в Threads 🖼');
    setShareOpen(false);
  };

  const readyUnseen = lobby?.myComics.find((c) => c.unseen);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-zine-paper relative">
      {/* Шапка */}
      <header className="shrink-0 flex items-center gap-2 px-4 pt-3 pb-2 border-b border-zine-border/70">
        <button
          onClick={handleBack}
          aria-label="Назад"
          className="w-11 h-11 rounded-2xl bg-zine-cardElevated border border-zine-border flex items-center justify-center text-zine-ink active:scale-95 transition-transform"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="font-serif font-bold text-title text-zine-ink truncate">{DT.title}</div>
        </div>
        {mode === 'turn' && turn?.kind === 'draw' && (
          <span className="px-3 py-1 rounded-full bg-zine-terracotta/15 text-zine-terracotta text-sm font-bold tabular-nums">
            ⏱ {timer > 0 ? `${timer} сек` : 'Дорисовывай!'}
          </span>
        )}
      </header>

      {/* Контент */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 pb-safe flex flex-col gap-4">
        {mode === 'home' && (
          <>
            {/* Тёмная карточка с дурацким фоном */}
            <div className="reel-night shrink-0 relative overflow-hidden rounded-[24px] p-4 bg-zine-paper border border-zine-border text-zine-ink">
              <HeroDoodle />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zine-sage/20 text-zine-sage text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-zine-sage animate-pulse" />
                    {DT.liveInWay(lobby?.activeChains || 0)}
                  </span>
                  <span className="font-hand text-xl text-zine-mustardInk">{DT.heroTag}</span>
                </div>
                <h2 className="font-serif font-bold text-[22px] leading-tight mt-2 mb-1.5">
                  {DT.heroTitle}
                </h2>
                <p className="text-sm text-zine-inkMuted leading-snug m-0">
                  {DT.heroSub}
                </p>
              </div>
            </div>

            {/* Понятная инструкция 2×2 */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { em: '🎨', t: DT.how1Title, s: DT.how1Sub },
                { em: '🤔', t: DT.how2Title, s: DT.how2Sub },
                { em: '✏️', t: DT.how3Title, s: DT.how3Sub },
                { em: '😂', t: DT.how4Title, s: DT.how4Sub }
              ].map((step) => (
                <div
                  key={step.t}
                  className="p-3 rounded-2xl bg-zine-cardElevated border border-zine-border flex items-start gap-2"
                >
                  <span className="text-lg leading-none shrink-0">{step.em}</span>
                  <div className="text-xs leading-snug text-zine-ink">
                    <span className="font-bold">{step.t}</span> {step.s}
                  </div>
                </div>
              ))}
            </div>

            {/* Баннер готового комикса */}
            {readyUnseen && (
              <button
                onClick={() => openComic(readyUnseen.id, false)}
                className="w-full p-4 rounded-2xl border-2 border-zine-mustard bg-zine-mustard/15 text-left flex items-center justify-between gap-3 active:scale-[0.98] transition-transform"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-zine-mustardInk">{DT.readyTitle}</div>
                  <div className="font-bold text-base text-zine-ink truncate">
                    «{readyUnseen.prompt}» → «{readyUnseen.lastGuess || '…'}»
                  </div>
                  <div className="text-xs text-zine-inkMuted">{DT.readyOpen}</div>
                </div>
                <span className="text-xl shrink-0">→</span>
              </button>
            )}

            {/* Главная кнопка */}
            <button
              onClick={handleTakeTurn}
              disabled={busy}
              className="w-full min-h-[52px] rounded-2xl bg-zine-terracotta text-white font-bold text-base shadow-zine-sm active:scale-[0.98] transition-transform disabled:opacity-60"
            >
              {busy ? DT.takingTurn : DT.takeTurn}
            </button>

            {/* Состояние загрузки / ошибки / список комиксов */}
            {loading && !lobby && (
              <div className="flex flex-col gap-2.5">
                <div className="h-16 rounded-2xl bg-zine-card animate-pulse" />
                <div className="h-16 rounded-2xl bg-zine-card animate-pulse" />
              </div>
            )}

            {loadErr && !lobby && (
              <div className="p-4 rounded-2xl bg-zine-card border border-zine-border text-center flex flex-col gap-3">
                <div className="text-sm text-zine-inkMuted">{loadErr}</div>
                <button
                  onClick={loadLobby}
                  className="min-h-[44px] px-4 rounded-xl bg-zine-cardElevated border border-zine-border font-semibold text-sm text-zine-ink"
                >
                  {DT.retry}
                </button>
              </div>
            )}

            {lobby && (
              <div className="flex flex-col gap-2 pb-4">
                <div className="font-serif font-bold text-base text-zine-ink">{DT.myComicsTitle}</div>
                {lobby.myComics.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-zine-card border border-zine-border text-sm text-zine-inkMuted">
                    {DT.myComicsEmpty}
                  </div>
                ) : (
                  lobby.myComics.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => (c.status === 'finished' ? openComic(c.id, !c.unseen) : showToast('Комикс ещё в пути по Минску!'))}
                      className="w-full p-3.5 rounded-2xl bg-zine-cardElevated border border-zine-border text-left flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
                    >
                      <div className="min-w-0">
                        {c.status === 'finished' ? (
                          <>
                            <div className="font-bold text-sm text-zine-ink truncate">
                              «{c.prompt}» → «{c.lastGuess || '…'}»
                            </div>
                            <div className="text-xs text-zine-inkMuted truncate">
                              {c.authors.join(', ')}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="font-bold text-sm text-zine-ink">
                              {DT.inProgressBadge(c.stepsCount, c.maxSteps)}
                            </div>
                            <div className="text-xs text-zine-inkMuted">
                              Ждём, пока остальные доделают свои ходы
                            </div>
                          </>
                        )}
                      </div>
                      <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-full bg-zine-card text-zine-inkMuted">
                        {c.status === 'finished' ? (c.unseen ? '🔔 Новый' : 'Открыть') : '⏳'}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </>
        )}

        {/* Экран рисования */}
        {mode === 'turn' && turn?.kind === 'draw' && (
          <div className="flex-1 flex flex-col gap-2.5 pb-1">
            <div className="shrink-0 p-3 rounded-2xl bg-zine-cardElevated border border-zine-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs text-zine-inkMuted">{DT.drawHint}</div>
                <div className="font-serif font-bold text-lg text-zine-ink leading-snug mt-0.5">
                  «{turn.prompt}»
                </div>
              </div>
              {turn.stepIdx === 0 && (
                <button
                  onClick={handleReroll}
                  aria-label="Другое задание"
                  className="w-11 h-11 shrink-0 rounded-xl bg-zine-card border border-zine-border flex items-center justify-center text-zine-ink active:scale-95"
                >
                  <Dices className="w-5 h-5" />
                </button>
              )}
            </div>

            <div className="flex-1 min-h-[250px] max-h-[340px] relative w-full rounded-[20px] border-2 border-zine-border bg-[#FFFDF9] overflow-hidden touch-none">
              <canvas
                ref={canvasRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                className="w-full h-full block touch-none cursor-crosshair"
              />
              {!hasDrawn && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4 text-[#B4A99D] font-hand">
                  <span className="text-2xl">{DT.canvasHint1}</span>
                  <span className="text-xl">{DT.canvasHint2}</span>
                </div>
              )}
            </div>

            {/* Палитра и инструменты */}
            <div className="shrink-0 flex items-center justify-between gap-2 p-2 rounded-2xl bg-zine-card border border-zine-border">
              <div className="flex items-center gap-2">
                {COLORS.map((c) => {
                  const active = !eraser && !activeStamp && color === c.hex;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        telegramService.haptic('light');
                        setColor(c.hex);
                        setEraser(false);
                        setActiveStamp(null);
                      }}
                      aria-label={c.label}
                      style={{ backgroundColor: c.hex }}
                      className={`w-8 h-8 rounded-full border-2 transition-transform ${
                        active ? 'scale-110 border-zine-ink ring-2 ring-zine-cardElevated' : 'border-zine-border'
                      }`}
                    />
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    telegramService.haptic('light');
                    setEraser((v) => !v);
                    setActiveStamp(null);
                  }}
                  aria-label="Ластик"
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center text-base ${
                    eraser ? 'border-zine-terracotta bg-zine-terracotta/15' : 'border-zine-border bg-zine-cardElevated'
                  }`}
                >
                  🧽
                </button>
                <button
                  onClick={() => {
                    telegramService.haptic('light');
                    strokesRef.current.pop();
                    if (strokesRef.current.length === 0) setHasDrawn(false);
                    redrawCanvas();
                  }}
                  aria-label="Отменить"
                  className="w-9 h-9 rounded-xl border border-zine-border bg-zine-cardElevated flex items-center justify-center text-zine-ink"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    telegramService.haptic('light');
                    strokesRef.current = [];
                    setHasDrawn(false);
                    redrawCanvas();
                  }}
                  aria-label="Очистить"
                  className="w-9 h-9 rounded-xl border border-zine-border bg-zine-cardElevated flex items-center justify-center text-zine-ink"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 7 наклеек на холст с понятным пояснением */}
            <div className="shrink-0 p-2 rounded-2xl bg-zine-cardElevated border border-zine-border flex flex-col gap-1.5">
              <div className="text-xs font-bold text-zine-inkMuted">{DT.stampsHint}</div>
              <div className="grid grid-cols-7 gap-1.5">
                {STAMPS.map((st) => (
                  <button
                    key={st}
                    onClick={() => {
                      telegramService.haptic('light');
                      const next = activeStamp === st ? null : st;
                      setActiveStamp(next);
                      setEraser(false);
                      if (next) showToast(`Тыкни на холст, чтобы шлёпнуть ${next}`);
                    }}
                    aria-label={`Наклейка ${st}`}
                    className={`min-h-[38px] rounded-xl border text-lg flex items-center justify-center active:scale-95 transition-transform ${
                      activeStamp === st
                        ? 'border-zine-terracotta bg-zine-terracotta/15 scale-105'
                        : 'border-zine-border bg-zine-card'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {errMsg && <div className="text-sm font-semibold text-zine-danger text-center">{errMsg}</div>}
          </div>
        )}

        {/* Экран угадывания чужого рисунка */}
        {mode === 'turn' && turn?.kind === 'guess' && (
          <div className="flex flex-col gap-4 pb-4">
            {turn.prevAuthor && (
              <div className="text-sm text-zine-inkMuted">
                Рисунок от <span className="font-bold text-zine-ink">{turn.prevAuthor.firstName}</span>
                {turn.prevAuthor.areaName ? ` · ${turn.prevAuthor.areaName}` : ''}
              </div>
            )}

            <div className="w-full rounded-[22px] border-2 border-zine-border bg-[#FFFDF9] overflow-hidden flex items-center justify-center min-h-[240px]">
              {turn.prevImage && (
                <img src={turn.prevImage} alt="Чужой рисунок" className="w-full h-auto max-h-[300px] object-contain" />
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-zine-ink">{DT.guessTitle}</label>
              <input
                type="text"
                maxLength={60}
                value={guessText}
                onChange={(e) => {
                  setGuessText(e.target.value);
                  setErrMsg('');
                }}
                placeholder={DT.guessPlaceholder}
                className="field"
              />
            </div>

            {errMsg && <div className="text-sm font-semibold text-zine-danger text-center">{errMsg}</div>}

            <button
              onClick={handleSubmit}
              disabled={busy}
              className="w-full min-h-[52px] rounded-2xl bg-zine-terracotta text-white font-bold text-base shadow-zine-sm active:scale-[0.98] transition-transform disabled:opacity-60 mt-auto"
            >
              {busy ? DT.sendingTurn : DT.sendTurn}
            </button>
          </div>
        )}

        {/* Ход отправлен */}
        {mode === 'sent' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-8">
            <div className="text-6xl">🚀</div>
            <h2 className="font-serif font-bold text-2xl text-zine-ink m-0">{DT.sentTitle}</h2>
            <p className="text-sm text-zine-inkMuted max-w-[300px] m-0 leading-relaxed">{DT.sentSub}</p>
            {sentInfo && (() => {
              const left = Math.max(1, sentInfo.maxSteps - sentInfo.stepsCount);
              const leftText = left === 1 ? 'остался последний человек!' : `ждут ещё ${left} человека из ГУЛЯЙ!`;
              return (
                <span className="px-3.5 py-1.5 rounded-full bg-zine-card border border-zine-border text-xs font-bold text-zine-inkMuted">
                  Твой ход готов · {leftText}
                </span>
              );
            })()}
            <div className="w-full flex flex-col gap-2.5 mt-4">
              <button
                onClick={handleTakeTurn}
                disabled={busy}
                className="w-full min-h-[52px] rounded-2xl bg-zine-terracotta text-white font-bold text-base active:scale-[0.98]"
              >
                {DT.sentMore}
              </button>
              <button
                onClick={() => {
                  setMode('home');
                  loadLobby();
                }}
                className="w-full min-h-[48px] rounded-2xl bg-zine-cardElevated border border-zine-border font-bold text-sm text-zine-ink active:scale-[0.98]"
              >
                {DT.sentBack}
              </button>
            </div>
          </div>
        )}

        {/* Экран раскрытия готового комикса */}
        {mode === 'comic' && comic && (
          <div className="flex flex-col gap-3.5 pb-6">
            <div className="reel-night rounded-[22px] p-4 bg-zine-paper border border-zine-border text-zine-ink">
              <div className="text-xs font-bold text-zine-mustardInk">{DT.comicReadyBadge}</div>
              <h2 className="font-serif font-bold text-xl mt-1 mb-0.5">{DT.comicTitle}</h2>
              <div className="text-xs text-zine-inkMuted">{DT.comicSub}</div>
            </div>

            {/* Исходное задание */}
            <div className="p-4 rounded-2xl bg-zine-cardElevated border border-zine-border text-center">
              <div className="text-xs font-bold text-zine-inkMuted mb-1">🎲 Исходное задание</div>
              <div className="font-serif font-bold text-lg text-zine-ink">«{comic.prompt}»</div>
            </div>

            {/* Шаги участников */}
            {comic.steps.slice(0, revealed).map((s) => (
              <div key={s.idx} className="p-4 rounded-2xl bg-zine-cardElevated border border-zine-border flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      if (!s.isMe) {
                        telegramService.haptic('light');
                        openUser(s.telegramId);
                      }
                    }}
                    className="flex items-center gap-2.5 min-w-0 text-left"
                  >
                    {s.avatar ? (
                      <img src={s.avatar} alt={s.firstName} className="w-9 h-9 rounded-full object-cover shrink-0 border border-zine-border" />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-zine-terracotta/20 text-zine-terracotta font-bold text-sm flex items-center justify-center shrink-0">
                        {s.firstName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-zine-ink truncate">
                        {s.firstName}
                        {s.isMe ? ' (это ты!)' : s.age ? `, ${s.age}` : ''}
                      </div>
                      <div className="text-xs text-zine-inkMuted truncate">
                        {s.areaName ? `${s.areaName} · ` : ''}
                        {s.kind === 'draw' ? 'нарисовал(а)' : 'угадал(а) так'}
                      </div>
                    </div>
                  </button>

                  {!s.isMe && (
                    <button
                      onClick={() => {
                        telegramService.haptic('light');
                        openUser(s.telegramId);
                      }}
                      className="min-h-[36px] px-3 rounded-full bg-zine-card border border-zine-border text-xs font-bold text-zine-ink shrink-0 active:scale-95"
                    >
                      {DT.waveBtn}
                    </button>
                  )}
                </div>

                {s.kind === 'draw' && s.image ? (
                  <div className="w-full rounded-2xl border border-zine-border bg-[#FFFDF9] overflow-hidden flex items-center justify-center">
                    <img src={s.image} alt={`Рисунок ${s.firstName}`} className="w-full h-auto max-h-[250px] object-contain" />
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-zine-card font-serif font-bold text-base text-center text-zine-ink">
                    «{s.text}»
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    {s.reactions.map((r) => (
                      <button
                        key={r.emoji}
                        onClick={() => handleReact(s.idx, r.emoji)}
                        className={`min-h-[34px] px-2.5 rounded-full border text-xs font-bold flex items-center gap-1 active:scale-95 ${
                          r.picked
                            ? 'border-zine-terracotta bg-zine-terracotta/15 text-zine-ink'
                            : 'border-zine-border bg-zine-card text-zine-inkMuted'
                        }`}
                      >
                        <span>{r.emoji}</span>
                        {r.count > 0 && <span>{r.count}</span>}
                      </button>
                    ))}
                  </div>
                  {comic.topStepIdx === s.idx && s.votes > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-zine-mustard/20 text-zine-mustardInk text-xs font-extrabold">
                      {DT.bestBadge}
                    </span>
                  )}
                </div>
              </div>
            ))}

            {revealed < comic.steps.length ? (
              <button
                onClick={() => {
                  telegramService.haptic('light');
                  setRevealed((n) => n + 1);
                }}
                className="w-full min-h-[52px] rounded-2xl bg-zine-terracotta text-white font-bold text-base active:scale-[0.98]"
              >
                {DT.revealNext(revealed + 1, comic.steps.length)}
              </button>
            ) : (
              <>
                {/* Голосование за самый смешной шаг */}
                <div className="p-4 rounded-2xl bg-zine-card border border-zine-border flex flex-col gap-2.5">
                  <div>
                    <div className="font-bold text-sm text-zine-ink">{DT.voteTitle}</div>
                    <div className="text-xs text-zine-inkMuted">{DT.voteSub}</div>
                  </div>
                  <div className="flex flex-col gap-2">
                    {comic.steps
                      .filter((s) => !s.isMe)
                      .map((s) => {
                        const voted = comic.myVote === s.idx;
                        return (
                          <button
                            key={s.idx}
                            onClick={() => handleVote(s.idx, s.firstName)}
                            className={`w-full min-h-[46px] px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 active:scale-[0.98] ${
                              voted
                                ? 'border-zine-mustard bg-zine-mustard/15 text-zine-ink'
                                : 'border-zine-border bg-zine-cardElevated text-zine-ink'
                            }`}
                          >
                            <span className="truncate">
                              {s.kind === 'draw' ? `🎨 Рисунок · ${s.firstName}` : `💬 «${s.text}» · ${s.firstName}`}
                            </span>
                            <span className="text-base shrink-0">{voted ? '👑' : '🏆'}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Кнопки действий в финале */}
                <div className="flex flex-col gap-2.5">
                  <button
                    onClick={handleTakeTurn}
                    disabled={busy}
                    className="w-full min-h-[52px] rounded-2xl bg-zine-terracotta text-white font-bold text-base active:scale-[0.98]"
                  >
                    {DT.sentMore}
                  </button>
                  <button
                    onClick={() => {
                      telegramService.haptic('light');
                      setShareOpen(true);
                    }}
                    className="w-full min-h-[48px] rounded-2xl bg-zine-cardElevated border border-zine-border font-bold text-sm text-zine-ink active:scale-[0.98]"
                  >
                    {DT.shareThreadsBtn}
                  </button>
                  <button
                    onClick={handleReport}
                    className="min-h-[40px] text-xs font-semibold text-zine-inkMuted flex items-center justify-center gap-1.5"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    {DT.reportBtn}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* Закреплённая кнопка отправки на экране рисования — всегда видна на любом телефоне */}
      {mode === 'turn' && turn?.kind === 'draw' && (
        <div className="shrink-0 px-4 pt-2 pb-safe bg-zine-paper border-t border-zine-border/70">
          <button
            onClick={handleSubmit}
            disabled={busy}
            className="w-full min-h-[50px] rounded-2xl bg-zine-terracotta text-white font-bold text-base shadow-zine-sm active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {busy ? DT.sendingTurn : DT.sendTurn}
          </button>
        </div>
      )}

      {/* Нижняя шторка «Поделиться в Threads» */}
      {shareOpen && comic && (
      <BottomSheet onClose={() => setShareOpen(false)} title={DT.shareSheetTitle}>
          <div className="flex flex-col gap-3 pb-2">
            <div className="p-3 rounded-2xl border border-zine-border bg-[#FAF7F2] text-[#2B2623] flex flex-col gap-2">
              <div className="text-[11px] font-extrabold text-[#D95C3C]">ГУЛЯЙ! · МИНСК РИСУЕТ</div>
              <div className="font-serif font-bold text-sm leading-snug">
                Было: «{comic.prompt}» → Стало: «{comic.steps[comic.steps.length - 1]?.text || '…'}» 😂
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {comic.steps
                  .filter((s) => s.kind === 'draw' && s.image)
                  .slice(0, 2)
                  .map((d) => (
                    <div key={d.idx} className="rounded-xl border border-[#E8DFD5] bg-[#FFFDF9] p-1 h-24 flex items-center justify-center">
                      <img src={d.image!} alt={d.firstName} className="w-full h-full object-contain" />
                    </div>
                  ))}
              </div>
              <div className="text-[11px] text-[#6B635C] text-center">t.me/yesminsk_app_bot</div>
            </div>
            <div className="text-xs text-zine-inkMuted text-center">{DT.shareSheetNote}</div>
            <button
              onClick={handleOpenThreads}
              className="w-full min-h-[50px] rounded-2xl bg-zine-terracotta text-white font-bold text-sm active:scale-[0.98]"
            >
              {DT.shareOpenThreads}
            </button>
            <button
              onClick={handleSaveCard}
              className="w-full min-h-[46px] rounded-2xl bg-zine-cardElevated border border-zine-border font-bold text-sm text-zine-ink active:scale-[0.98]"
            >
              {DT.shareSavePng}
            </button>
          </div>
      </BottomSheet>
      )}

      {/* Тост */}
      {toast && (
        <div className="fixed left-4 right-4 bottom-6 z-50 px-4 py-3 rounded-2xl bg-[#2B2623] text-[#FAF7F2] text-sm font-semibold text-center shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};
