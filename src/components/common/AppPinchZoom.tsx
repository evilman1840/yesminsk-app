import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { telegramService } from '../../services/telegram';

const MIN_SCALE = 1;
const MAX_SCALE = 2.4;
const SNAP_RESET_THRESHOLD = 1.06;

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

const touchDistance = (t1: Touch, t2: Touch) => {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
};

const isExcludedTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('[data-no-app-zoom], [class*="ymaps"], canvas'));
};

/**
 * Глобальный зум двумя пальцами (pinch-to-zoom) через JS.
 * Нужен для Telegram Mini App на Android, где встроенный WebView отключает стандартный браузерный зум.
 * При scale === 1 вообще не вешает CSS transform на #root, чтобы не мешать position: fixed и обычному скроллу.
 */
export const AppPinchZoom: React.FC = () => {
  const [zoomLabel, setZoomLabel] = useState<string | null>(null);
  const stateRef = useRef({ scale: 1, tx: 0, ty: 0 });
  const modeRef = useRef<'none' | 'pinch' | 'pan'>('none');
  const gestureRef = useRef({
    startDist: 0,
    startScale: 1,
    startTx: 0,
    startTy: 0,
    startMidX: 0,
    startMidY: 0,
    panStartX: 0,
    panStartY: 0
  });

  const applyTransform = (scale: number, tx: number, ty: number, animate = false) => {
    const root = document.getElementById('root');
    if (!root) return;

    const vw = window.innerWidth || 375;
    const vh = window.innerHeight || 700;
    const clampedScale = clamp(scale, MIN_SCALE, MAX_SCALE);

    if (clampedScale <= 1.001) {
      stateRef.current = { scale: 1, tx: 0, ty: 0 };
      if (animate) {
        root.style.transition = 'transform 180ms ease-out';
        root.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
        window.setTimeout(() => {
          if (stateRef.current.scale <= 1.001) {
            root.style.transition = '';
            root.style.transform = '';
            root.style.transformOrigin = '';
            root.style.willChange = '';
          }
        }, 190);
      } else {
        root.style.transition = '';
        root.style.transform = '';
        root.style.transformOrigin = '';
        root.style.willChange = '';
      }
      setZoomLabel(null);
      return;
    }

    const minTx = -(clampedScale - 1) * vw;
    const minTy = -(clampedScale - 1) * vh;
    const clampedTx = clamp(tx, minTx, 0);
    const clampedTy = clamp(ty, minTy, 0);

    stateRef.current = { scale: clampedScale, tx: clampedTx, ty: clampedTy };
    root.style.transformOrigin = '0 0';
    root.style.willChange = 'transform';
    root.style.transition = animate ? 'transform 180ms ease-out' : 'none';
    root.style.transform = `translate3d(${clampedTx}px, ${clampedTy}px, 0) scale(${clampedScale})`;
    setZoomLabel(`${clampedScale.toFixed(1)}×`);
  };

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (isExcludedTarget(e.target)) return;

      if (e.touches.length === 2) {
        const [t1, t2] = [e.touches[0], e.touches[1]];
        const dist = touchDistance(t1, t2);
        if (dist < 10) return;

        modeRef.current = 'pinch';
        gestureRef.current = {
          ...gestureRef.current,
          startDist: dist,
          startScale: stateRef.current.scale,
          startTx: stateRef.current.tx,
          startTy: stateRef.current.ty,
          startMidX: (t1.clientX + t2.clientX) / 2,
          startMidY: (t1.clientY + t2.clientY) / 2
        };
      } else if (e.touches.length === 1 && stateRef.current.scale > 1.02) {
        modeRef.current = 'pan';
        gestureRef.current = {
          ...gestureRef.current,
          panStartX: e.touches[0].clientX,
          panStartY: e.touches[0].clientY,
          startTx: stateRef.current.tx,
          startTy: stateRef.current.ty
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (modeRef.current === 'pinch' && e.touches.length === 2) {
        if (e.cancelable) e.preventDefault();
        const [t1, t2] = [e.touches[0], e.touches[1]];
        const dist = touchDistance(t1, t2);
        const g = gestureRef.current;
        if (g.startDist <= 0) return;

        const nextScale = clamp(g.startScale * (dist / g.startDist), MIN_SCALE, MAX_SCALE);
        const midX = (t1.clientX + t2.clientX) / 2;
        const midY = (t1.clientY + t2.clientY) / 2;
        const ratio = nextScale / g.startScale;

        const nextTx = midX - (g.startMidX - g.startTx) * ratio;
        const nextTy = midY - (g.startMidY - g.startTy) * ratio;

        applyTransform(nextScale, nextTx, nextTy, false);
      } else if (modeRef.current === 'pan' && e.touches.length === 1 && stateRef.current.scale > 1.02) {
        if (e.cancelable) e.preventDefault();
        const g = gestureRef.current;
        const dx = e.touches[0].clientX - g.panStartX;
        const dy = e.touches[0].clientY - g.panStartY;
        applyTransform(stateRef.current.scale, g.startTx + dx, g.startTy + dy, false);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        if (modeRef.current !== 'none' && stateRef.current.scale < SNAP_RESET_THRESHOLD) {
          applyTransform(1, 0, 0, true);
        }
        modeRef.current = 'none';
      } else if (e.touches.length === 1 && modeRef.current === 'pinch') {
        if (stateRef.current.scale > 1.02) {
          modeRef.current = 'pan';
          gestureRef.current = {
            ...gestureRef.current,
            panStartX: e.touches[0].clientX,
            panStartY: e.touches[0].clientY,
            startTx: stateRef.current.tx,
            startTy: stateRef.current.ty
          };
        } else {
          modeRef.current = 'none';
        }
      }
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', onTouchEnd);
      applyTransform(1, 0, 0, false);
    };
  }, []);

  if (!zoomLabel) return null;

  return createPortal(
    <div
      data-no-app-zoom
      className="fixed inset-x-0 top-0 z-[95] flex justify-center pointer-events-none"
      style={{ paddingTop: 'max(10px, var(--tg-safe-area-inset-top, env(safe-area-inset-top)))' }}
    >
      <button
        type="button"
        onClick={() => {
          telegramService.haptic('light');
          applyTransform(1, 0, 0, true);
        }}
        className="pointer-events-auto min-h-[38px] px-4 rounded-full bg-zine-ink text-zine-paper border border-zine-border shadow-zine-float text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
      >
        <span>🔍 {zoomLabel}</span>
        <span aria-hidden>·</span>
        <span>Сбросить</span>
      </button>
    </div>,
    document.body
  );
};
