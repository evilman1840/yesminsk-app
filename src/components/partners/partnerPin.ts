// Метка партнёра на карте: 3D-иконка, живая анимация (пар или искры), лучи и бирка скидки.
// Разметка уходит в шаблон Яндекс Карт ($[properties.*] подставляет сама карта),
// поэтому всё на inline-стилях и CSS-анимациях без React.

export const PARTNER_PIN_CSS = `
@keyframes gulyai-steam {
  0% { transform: translateY(10%) scaleX(0.9); opacity: 0; }
  25% { opacity: 0.95; }
  100% { transform: translateY(-55%) scaleX(1.25); opacity: 0; }
}
@keyframes gulyai-spark {
  0% { transform: translateY(8px) scale(0.4); opacity: 0; }
  30% { opacity: 1; }
  100% { transform: translateY(-22px) scale(1.1); opacity: 0; }
}
@keyframes gulyai-rays { to { transform: translate(-50%, -50%) rotate(360deg); } }
@keyframes gulyai-glow {
  0%, 100% { opacity: 0.55; transform: translate(-50%, -50%) scale(0.94); }
  50% { opacity: 0.9; transform: translate(-50%, -50%) scale(1.04); }
}
@keyframes gulyai-bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3%); }
}
@keyframes gulyai-shadow {
  0%, 100% { transform: translateX(-50%) scaleX(1); opacity: 0.32; }
  50% { transform: translateX(-50%) scaleX(0.9); opacity: 0.22; }
}
.gulyai-partner-pin .gp-steam path { animation: gulyai-steam 3.2s ease-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
.gulyai-partner-pin .gp-steam path:nth-child(2) { animation-delay: 1.05s; }
.gulyai-partner-pin .gp-steam path:nth-child(3) { animation-delay: 2.1s; }
.gulyai-partner-pin .gp-sparks path { animation: gulyai-spark 2.4s ease-out infinite; transform-box: fill-box; transform-origin: 50% 50%; }
.gulyai-partner-pin .gp-sparks path:nth-child(2) { animation-delay: 0.8s; }
.gulyai-partner-pin .gp-sparks path:nth-child(3) { animation-delay: 1.6s; }
.gulyai-partner-pin:active .gp-bob { transform: scale(0.94); }
@media (prefers-reduced-motion: reduce) {
  .gulyai-partner-pin * { animation: none !important; }
}
`;

/** Разметка метки для 3D-иконки размером s×s пикселей. Точка на карте = низ подставки */
export function partnerPinMarkup(
  s: number,
  withPlaque: boolean,
  effect: 'steam' | 'sparks' = 'steam',
  discountSide: 'left' | 'right' = 'left'
): string {
  const r = (k: number) => Math.round(s * k);
  const plaque = withPlaque
    ? `<div style="position:absolute; left:${r(0.645)}px; top:${r(0.19)}px; width:${r(0.35)}px; transform:translate(-50%,-50%) rotate(13deg); text-align:center; line-height:1; color:#4A2E1C; pointer-events:none; text-shadow:0 1px 0 rgba(255,240,215,.55); overflow:hidden;">
        <div style="font-family:'Caveat',cursive; font-weight:700; font-size:${Math.max(8, r(0.088))}px; line-height:0.92; white-space:nowrap;">$[properties.plaqueTop]</div>
        <div style="font-family:'Lora',Georgia,serif; font-weight:800; font-size:${Math.max(8, r(0.094))}px; line-height:1.05; letter-spacing:0.01em; white-space:nowrap;">$[properties.plaqueBottom]</div>
      </div>`
    : `<div style="position:absolute; left:${r(0.645)}px; top:${r(0.195)}px; width:${r(0.35)}px; transform:translate(-50%,-50%) rotate(13deg); text-align:center; line-height:1; color:#4A2E1C; pointer-events:none; text-shadow:0 1px 0 rgba(255,240,215,.6);">
        <div style="font-family:'Plus Jakarta Sans',-apple-system,sans-serif; font-weight:800; font-size:${Math.max(8, r(0.115))}px; letter-spacing:0.03em; white-space:nowrap;">$[properties.shortLabel]</div>
      </div>`;

  const fx =
    effect === 'sparks'
      ? `<svg class="gp-sparks" viewBox="0 0 44 44" style="position:absolute; left:${r(0.18)}px; top:${r(-0.08)}px; width:${r(0.34)}px; height:${r(0.34)}px; overflow:visible; pointer-events:none; filter:drop-shadow(0 0 2px rgba(217,92,60,.6));">
          <path d="M12 18 L14 12 L16 18 L22 20 L16 22 L14 28 L12 22 L6 20 Z" fill="#FFD166"/>
          <path d="M30 14 L31.5 9 L33 14 L38 15.5 L33 17 L31.5 22 L30 17 L25 15.5 Z" fill="#FFFDF9"/>
          <path d="M22 30 L23 26 L24 30 L28 31 L24 32 L23 36 L22 32 L18 31 Z" fill="#F29F3D"/>
        </svg>`
      : `<svg class="gp-steam" viewBox="0 0 40 50" style="position:absolute; left:${r(0.26)}px; top:${r(-0.12)}px; width:${r(0.3)}px; height:${r(0.5)}px; overflow:visible; pointer-events:none; filter:drop-shadow(0 0 1.5px rgba(110,70,40,.55));">
          <path d="M10 48 C 2 38, 16 32, 9 22 S 12 6, 8 0" fill="none" stroke="rgba(255,255,255,.95)" stroke-width="4" stroke-linecap="round"/>
          <path d="M21 48 C 13 38, 27 32, 20 22 S 23 6, 19 0" fill="none" stroke="rgba(255,255,255,.95)" stroke-width="4" stroke-linecap="round"/>
          <path d="M32 48 C 24 38, 38 32, 31 22 S 34 6, 30 0" fill="none" stroke="rgba(255,255,255,.95)" stroke-width="4" stroke-linecap="round"/>
        </svg>`;

  return `<div class="gulyai-partner-pin" style="position:relative; width:${s}px; height:${s}px; cursor:pointer; user-select:none; -webkit-tap-highlight-color:transparent;">
    <div style="position:absolute; left:50%; top:${r(0.55)}px; width:${r(1.05)}px; height:${r(1.05)}px; border-radius:50%; background:radial-gradient(circle, rgba(242,178,74,.75) 0%, rgba(242,178,74,.28) 45%, rgba(242,178,74,0) 70%); animation:gulyai-glow 3.6s ease-in-out infinite; pointer-events:none;"></div>
    <div style="position:absolute; left:50%; top:${r(0.55)}px; width:${r(1.2)}px; height:${r(1.2)}px; border-radius:50%; background:repeating-conic-gradient(from 0deg, rgba(226,140,63,.38) 0deg 7deg, rgba(226,140,63,0) 7deg 22.5deg); -webkit-mask:radial-gradient(circle, transparent 28%, #000 40%, transparent 70%); mask:radial-gradient(circle, transparent 28%, #000 40%, transparent 70%); animation:gulyai-rays 36s linear infinite; pointer-events:none;"></div>
    <div style="position:absolute; left:50%; bottom:${r(0.02)}px; width:${r(0.74)}px; height:${r(0.12)}px; border-radius:50%; background:radial-gradient(ellipse, rgba(43,38,35,.55), rgba(43,38,35,0) 70%); animation:gulyai-shadow 3s ease-in-out infinite; pointer-events:none;"></div>
    <div class="gp-bob" style="position:absolute; inset:0; animation:gulyai-bob 3s ease-in-out infinite; transition:transform .15s;">
      ${fx}
      <img src="$[properties.cup]" alt="$[properties.name]" draggable="false" style="position:absolute; inset:0; width:${s}px; height:${s}px; pointer-events:none; filter:drop-shadow(0 3px 6px rgba(43,38,35,.25));" />
      ${plaque}
      <span style="position:absolute; ${discountSide === 'right' ? `right:${r(-0.02)}px; bottom:${r(0.06)}px;` : `left:${r(0.02)}px; bottom:${r(0.14)}px;`} padding:0 ${r(0.055)}px; height:${Math.max(17, r(0.185))}px; display:flex; align-items:center; border-radius:999px; background:#D95C3C; border:2px solid #FFFDF9; color:#fff; font-family:'Plus Jakarta Sans',-apple-system,sans-serif; font-weight:800; font-size:${Math.max(10, r(0.115))}px; box-shadow:0 3px 8px rgba(217,92,60,.4); white-space:nowrap; pointer-events:none;">$[properties.discount]</span>
    </div>
  </div>`;
}
