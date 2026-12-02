import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';
import { useBackButton } from '../../hooks/useTelegram';
import { telegramService } from '../../services/telegram';

interface PhotoLightboxProps {
  photos: string[];
  index?: number;
  alt?: string;
  onIndexChange?: (index: number) => void;
  onClose: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function touchDistance(t1: Touch, t2: Touch): number {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  photos,
  index = 0,
  alt = 'Фото',
  onIndexChange,
  onClose,
}) => {
  const safeInitialIndex = clamp(index, 0, Math.max(0, photos.length - 1));
  const [currentIndex, setCurrentIndex] = useState(safeInitialIndex);
  const [scale, setScale] = useState(1);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const [dismissY, setDismissY] = useState(0);
  const [swipeX, setSwipeX] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);
  const [showChrome, setShowChrome] = useState(true);
  const [showHint, setShowHint] = useState(true);

  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const lastTouchEndAtRef = useRef(0);

  const transformRef = useRef({ scale: 1, tx: 0, ty: 0 });
  transformRef.current = { scale, tx, ty };

  const indexRef = useRef(currentIndex);
  indexRef.current = currentIndex;

  useBackButton(onClose);

  useEffect(() => {
    setCurrentIndex(clamp(index, 0, Math.max(0, photos.length - 1)));
  }, [index, photos.length]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowHint(false), 2500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (scale > 1.05) {
      setShowHint(false);
    }
  }, [scale]);

  const getRenderedImageSize = useCallback(() => {
    const stage = stageRef.current;
    const img = imgRef.current;
    const stageW = stage?.clientWidth || window.innerWidth;
    const stageH = stage?.clientHeight || window.innerHeight;
    const natW = img?.naturalWidth || 0;
    const natH = img?.naturalHeight || 0;

    if (natW > 0 && natH > 0) {
      const fit = Math.min(stageW / natW, stageH / natH);
      return {
        stageW,
        stageH,
        baseW: natW * fit,
        baseH: natH * fit,
      };
    }

    return {
      stageW,
      stageH,
      baseW: img?.clientWidth || stageW,
      baseH: img?.clientHeight || stageH,
    };
  }, []);

  const isPointInsideImage = useCallback(
    (clientX: number, clientY: number) => {
      const stage = stageRef.current;
      if (!stage) return true;
      const rect = stage.getBoundingClientRect();
      const { baseW, baseH } = getRenderedImageSize();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const halfW = baseW / 2;
      const halfH = baseH / 2;
      return (
        clientX >= cx - halfW &&
        clientX <= cx + halfW &&
        clientY >= cy - halfH &&
        clientY <= cy + halfH
      );
    },
    [getRenderedImageSize],
  );

  const resetZoom = useCallback(() => {
    setScale(1);
    setTx(0);
    setTy(0);
  }, []);

  const goTo = useCallback(
    (next: number) => {
      if (photos.length <= 1) return;
      const wrapped = (next + photos.length) % photos.length;
      setCurrentIndex(wrapped);
      onIndexChange?.(wrapped);
      setScale(1);
      setTx(0);
      setTy(0);
      setSwipeX(0);
      setDismissY(0);
      telegramService.haptic('selection');
    },
    [onIndexChange, photos.length],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goTo(indexRef.current - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goTo(indexRef.current + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goTo, onClose]);

  const clampTranslation = useCallback(
    (nextTx: number, nextTy: number, nextScale: number) => {
      if (nextScale <= 1.01) {
        return { tx: 0, ty: 0 };
      }
      const { stageW, stageH, baseW, baseH } = getRenderedImageSize();

      const maxX = Math.max(0, (baseW * nextScale - stageW) / 2);
      const maxY = Math.max(0, (baseH * nextScale - stageH) / 2);

      return {
        tx: clamp(nextTx, -maxX, maxX),
        ty: clamp(nextTy, -maxY, maxY),
      };
    },
    [getRenderedImageSize],
  );

  const zoomAtPoint = useCallback(
    (clientX: number, clientY: number, targetScale: number) => {
      const clampedScale = clamp(targetScale, MIN_SCALE, MAX_SCALE);
      if (clampedScale <= 1.02) {
        resetZoom();
        return;
      }
      const stage = stageRef.current;
      const rect = stage?.getBoundingClientRect();
      const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
      const px = clientX - cx;
      const py = clientY - cy;

      const { scale: curScale, tx: curTx, ty: curTy } = transformRef.current;
      const ratio = clampedScale / curScale;
      const rawTx = px - (px - curTx) * ratio;
      const rawTy = py - (py - curTy) * ratio;
      const clamped = clampTranslation(rawTx, rawTy, clampedScale);

      setScale(clampedScale);
      setTx(clamped.tx);
      setTy(clamped.ty);
    },
    [clampTranslation, resetZoom],
  );

  // Обработка касаний (pinch-to-zoom, pan, swipe-to-dismiss, double-tap, single-tap)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    type Mode = 'none' | 'pan' | 'pinch' | 'dismiss' | 'swipe';
    let mode: Mode = 'none';
    let startTime = 0;
    let startX = 0;
    let startY = 0;
    let startTx = 0;
    let startTy = 0;
    let lastTouchX = 0;
    let lastTouchY = 0;
    let lastSwipeX = 0;
    let lastDismissY = 0;

    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let pinchStartTx = 0;
    let pinchStartTy = 0;
    let pinchStartMidX = 0;
    let pinchStartMidY = 0;

    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let singleTapTimer: number | null = null;

    const clearSingleTapTimer = () => {
      if (singleTapTimer !== null) {
        window.clearTimeout(singleTapTimer);
        singleTapTimer = null;
      }
    };

    const initSingleTouch = (t: Touch) => {
      startTime = Date.now();
      startX = t.clientX;
      startY = t.clientY;
      lastTouchX = t.clientX;
      lastTouchY = t.clientY;
      startTx = transformRef.current.tx;
      startTy = transformRef.current.ty;
      lastSwipeX = 0;
      lastDismissY = 0;
      mode = transformRef.current.scale > 1.02 ? 'pan' : 'none';
    };

    const initPinch = (t1: Touch, t2: Touch) => {
      clearSingleTapTimer();
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      pinchStartDist = touchDistance(t1, t2);
      pinchStartScale = transformRef.current.scale;
      pinchStartTx = transformRef.current.tx;
      pinchStartTy = transformRef.current.ty;
      pinchStartMidX = (t1.clientX + t2.clientX) / 2 - cx;
      pinchStartMidY = (t1.clientY + t2.clientY) / 2 - cy;
      mode = 'pinch';
      setDismissY(0);
      setSwipeX(0);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        setIsInteracting(true);
        initPinch(e.touches[0], e.touches[1]);
        return;
      }
      if (e.touches.length === 1) {
        setIsInteracting(true);
        initSingleTouch(e.touches[0]);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        if (mode !== 'pinch') {
          initPinch(e.touches[0], e.touches[1]);
          return;
        }
        if (pinchStartDist <= 0) return;

        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = touchDistance(e.touches[0], e.touches[1]);
        const nextScale = clamp(pinchStartScale * (dist / pinchStartDist), 0.85, 4.5);
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - cx;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - cy;

        const ratio = nextScale / pinchStartScale;
        const rawTx = midX - (pinchStartMidX - pinchStartTx) * ratio;
        const rawTy = midY - (pinchStartMidY - pinchStartTy) * ratio;

        setScale(nextScale);
        setTx(rawTx);
        setTy(rawTy);
        return;
      }

      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      lastTouchX = t.clientX;
      lastTouchY = t.clientY;
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (Math.hypot(dx, dy) > 8) {
        clearSingleTapTimer();
      }

      if (mode === 'pan' || transformRef.current.scale > 1.02) {
        e.preventDefault();
        mode = 'pan';
        const clamped = clampTranslation(startTx + dx, startTy + dy, transformRef.current.scale);
        setTx(clamped.tx);
        setTy(clamped.ty);
        return;
      }

      if (mode === 'none') {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx) && dy > 0) {
          mode = 'dismiss';
        } else if (Math.abs(dx) > Math.abs(dy) && photos.length > 1) {
          mode = 'swipe';
        } else {
          return;
        }
      }

      if (mode === 'dismiss') {
        e.preventDefault();
        const nextDismiss = Math.max(0, dy);
        lastDismissY = nextDismiss;
        setDismissY(nextDismiss);
      } else if (mode === 'swipe') {
        e.preventDefault();
        lastSwipeX = dx;
        setSwipeX(dx);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        const clampedScale = clamp(transformRef.current.scale, MIN_SCALE, MAX_SCALE);
        const clampedPos = clampTranslation(transformRef.current.tx, transformRef.current.ty, clampedScale);
        transformRef.current = { scale: clampedScale, tx: clampedPos.tx, ty: clampedPos.ty };
        setScale(clampedScale);
        setTx(clampedPos.tx);
        setTy(clampedPos.ty);
        initSingleTouch(e.touches[0]);
        return;
      }

      if (e.touches.length > 0) return;
      lastTouchEndAtRef.current = Date.now();
      setIsInteracting(false);

      if (mode === 'pinch' || mode === 'pan') {
        const cur = transformRef.current;
        if (cur.scale <= 1.03) {
          resetZoom();
        } else {
          const finalScale = clamp(cur.scale, MIN_SCALE, MAX_SCALE);
          const clampedPos = clampTranslation(cur.tx, cur.ty, finalScale);
          setScale(finalScale);
          setTx(clampedPos.tx);
          setTy(clampedPos.ty);
        }

        if (mode === 'pan') {
          const elapsed = Date.now() - startTime;
          const moved = Math.hypot(lastTouchX - startX, lastTouchY - startY);
          if (elapsed < 260 && moved < 12) {
            const now = Date.now();
            if (now - lastTapTime < 280 && Math.hypot(lastTouchX - lastTapX, lastTouchY - lastTapY) < 40) {
              clearSingleTapTimer();
              lastTapTime = 0;
              resetZoom();
              telegramService.haptic('light');
            } else {
              lastTapTime = now;
              lastTapX = lastTouchX;
              lastTapY = lastTouchY;
              clearSingleTapTimer();
              singleTapTimer = window.setTimeout(() => {
                setShowChrome((v) => !v);
                singleTapTimer = null;
              }, 260);
            }
          }
        }
        mode = 'none';
        return;
      }

      if (mode === 'dismiss') {
        const elapsed = Math.max(1, Date.now() - startTime);
        const velocity = lastDismissY / elapsed;
        if (lastDismissY > 95 || (lastDismissY > 45 && velocity > 0.45)) {
          telegramService.haptic('light');
          onClose();
        } else {
          setDismissY(0);
        }
        mode = 'none';
        return;
      }

      if (mode === 'swipe') {
        const elapsed = Math.max(1, Date.now() - startTime);
        const velocity = Math.abs(lastSwipeX) / elapsed;
        if (Math.abs(lastSwipeX) > 65 || (Math.abs(lastSwipeX) > 28 && velocity > 0.4)) {
          goTo(lastSwipeX < 0 ? indexRef.current + 1 : indexRef.current - 1);
        } else {
          setSwipeX(0);
        }
        mode = 'none';
        return;
      }

      // Короткий тап при 1x: двойной приближает, одиночный по фону закрывает, по фото прячет/показывает кнопки
      const elapsed = Date.now() - startTime;
      const moved = Math.hypot(lastTouchX - startX, lastTouchY - startY);
      if (elapsed < 260 && moved < 12) {
        const now = Date.now();
        const tapX = lastTouchX;
        const tapY = lastTouchY;
        if (now - lastTapTime < 280 && Math.hypot(tapX - lastTapX, tapY - lastTapY) < 40) {
          clearSingleTapTimer();
          lastTapTime = 0;
          zoomAtPoint(tapX, tapY, DOUBLE_TAP_SCALE);
          telegramService.haptic('light');
        } else {
          lastTapTime = now;
          lastTapX = tapX;
          lastTapY = tapY;
          clearSingleTapTimer();
          singleTapTimer = window.setTimeout(() => {
            singleTapTimer = null;
            if (!isPointInsideImage(tapX, tapY)) {
              telegramService.haptic('light');
              onClose();
            } else {
              setShowChrome((v) => !v);
            }
          }, 260);
        }
      }
      mode = 'none';
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.18 : 0.85;
      zoomAtPoint(e.clientX, e.clientY, transformRef.current.scale * factor);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    el.addEventListener('touchcancel', onTouchEnd, { passive: false });
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      clearSingleTapTimer();
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [clampTranslation, goTo, isPointInsideImage, onClose, photos.length, resetZoom, zoomAtPoint]);

  // Мышь на компьютере: перетаскивание в зуме и двойной клик
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; startTx: number; startTy: number }>({
    active: false,
    startX: 0,
    startY: 0,
    startTx: 0,
    startTy: 0,
  });

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 || scale <= 1.02) return;
    e.preventDefault();
    setIsInteracting(true);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startTx: tx,
      startTy: ty,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const clamped = clampTranslation(dragRef.current.startTx + dx, dragRef.current.startTy + dy, scale);
    setTx(clamped.tx);
    setTy(clamped.ty);
  };

  const handleMouseUp = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsInteracting(false);
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (scale > 1.05) {
      resetZoom();
    } else {
      zoomAtPoint(e.clientX, e.clientY, DOUBLE_TAP_SCALE);
    }
  };

  const handleStageClick = (e: React.MouseEvent) => {
    // Синтетический click после touch уже обработан в onTouchEnd
    if (Date.now() - lastTouchEndAtRef.current < 500) return;
    if (scale <= 1.02 && !isPointInsideImage(e.clientX, e.clientY)) {
      onClose();
    }
  };

  if (photos.length === 0) return null;

  const backdropAlpha = clamp(0.96 - dismissY / 380, 0.4, 0.96);
  const currentPhoto = photos[currentIndex] || photos[0];
  const isZoomed = scale > 1.05;

  return createPortal(
    <div
      data-no-app-zoom
      className="fixed inset-0 z-[80] overflow-hidden select-none"
      style={{
        backgroundColor: `rgba(12, 10, 9, ${backdropAlpha})`,
        touchAction: 'none',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Просмотр фото"
    >
      {/* Область фотографии на весь экран */}
      <div
        ref={stageRef}
        className={`absolute inset-0 flex items-center justify-center overflow-hidden ${isZoomed ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDoubleClick={handleDoubleClick}
        onClick={handleStageClick}
      >
        <img
          ref={imgRef}
          src={currentPhoto}
          alt={photos.length > 1 ? `${alt} (${currentIndex + 1} из ${photos.length})` : alt}
          draggable={false}
          className="w-full h-full object-contain pointer-events-none select-none"
          style={{
            transform: `translate3d(${tx + swipeX}px, ${ty + dismissY}px, 0) scale(${scale})`,
            transformOrigin: 'center center',
            transition: isInteracting ? 'none' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'transform',
          }}
        />
      </div>

      {/* Верхняя панель поверх фото с safe-area */}
      <div
        className={`absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pb-6 bg-gradient-to-b from-black/60 via-black/30 to-transparent transition-opacity duration-200 ${
          showChrome ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        style={{
          paddingTop:
            'calc(var(--tg-safe-area-inset-top, env(safe-area-inset-top, 0px)) + var(--tg-content-safe-area-inset-top, 0px) + 10px)',
        }}
        onTouchStart={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          {photos.length > 1 && (
            <span className="px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-sm text-white text-micro font-medium tabular-nums">
              {currentIndex + 1} / {photos.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isZoomed && (
            <button
              type="button"
              onClick={() => {
                telegramService.haptic('light');
                resetZoom();
              }}
              aria-label="Сбросить масштаб"
              className="h-11 px-3.5 rounded-full bg-white/15 backdrop-blur-sm text-white text-micro font-medium flex items-center gap-1.5 active:scale-[0.97] transition-transform"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{scale.toFixed(1)}x</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              telegramService.haptic('light');
              onClose();
            }}
            aria-label="Закрыть фото"
            className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-sm text-white flex items-center justify-center active:scale-[0.97] transition-transform"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Нижняя панель поверх фото с безопасным отступом */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-4 pt-6 bg-gradient-to-t from-black/55 via-black/25 to-transparent transition-opacity duration-200 ${
          showChrome ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        style={{
          paddingBottom: 'max(16px, var(--tg-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))',
        }}
        onTouchStart={(e) => e.stopPropagation()}
      >
        {photos.length > 1 && (
          <div className="w-full max-w-sm flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goTo(currentIndex - 1)}
              aria-label="Предыдущее фото"
              className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-sm text-white flex items-center justify-center active:scale-[0.97] transition-transform"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 px-2">
              {photos.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Фото ${i + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    i === currentIndex ? 'w-5 bg-white' : 'w-2 bg-white/40'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => goTo(currentIndex + 1)}
              aria-label="Следующее фото"
              className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-sm text-white flex items-center justify-center active:scale-[0.97] transition-transform"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {!isZoomed && (
          <p
            className={`text-micro text-white/75 text-center transition-opacity duration-300 ${
              showHint ? 'opacity-100' : 'opacity-0 pointer-events-none h-0 overflow-hidden'
            }`}
          >
            Разведи пальцы или нажми дважды, чтобы приблизить
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
};
