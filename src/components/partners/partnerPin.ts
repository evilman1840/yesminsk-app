// Метка партнёра на карте: 3D-иконка, живая анимация (пар или искры), лучи и контрастная бирка скидки.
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
@keyframes gulyai-drip {
  0% { transform: translateY(0) scale(0.5); opacity: 0; }
  18% { transform: translateY(2px) scale(1); opacity: 1; }
  80% { transform: translateY(15px) scale(0.95); opacity: 1; }
  100% { transform: translateY(18px) scale(0.5); opacity: 0; }
}
@keyframes gulyai-rays { to { transform: translate(-50%, -50%) rotate(360deg); } }
@keyframes gulyai-glow {
  0%, 100% { opacity: 0.65; transform: translate(-50%, -50%) scale(0.94); }
  50% { opacity: 1; transform: translate(-50%, -50%) scale(1.06); }
}
@keyframes gulyai-bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3%); }
}
@keyframes gulyai-shadow {
  0%, 100% { transform: translateX(-50%) scaleX(1); opacity: 0.36; }
  50% { transform: translateX(-50%) scaleX(0.9); opacity: 0.24; }
}
.gulyai-partner-pin .gp-steam path { animation: gulyai-steam 3.2s ease-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
.gulyai-partner-pin .gp-steam path:nth-child(2) { animation-delay: 1.05s; }
.gulyai-partner-pin .gp-steam path:nth-child(3) { animation-delay: 2.1s; }
.gulyai-partner-pin .gp-sparks path { animation: gulyai-spark 2.4s ease-out infinite; transform-box: fill-box; transform-origin: 50% 50%; }
.gulyai-partner-pin .gp-sparks path:nth-child(2) { animation-delay: 0.8s; }
.gulyai-partner-pin .gp-sparks path:nth-child(3) { animation-delay: 1.6s; }
.gulyai-partner-pin .gp-drip-drop { animation: gulyai-drip 1.5s ease-in infinite; transform-box: fill-box; transform-origin: 50% 0%; }
.gulyai-partner-pin .gp-drip-drop.d2 { animation-delay: 0.75s; }
.gulyai-partner-pin:active .gp-bob { transform: scale(0.94); }
/* Светлая тема: чёткая подложка-контур и глубокая тень, чтобы 3D-фигурка не сливалась с картой */
.gulyai-partner-pin .gp-img {
  filter: drop-shadow(0 0 1.5px rgba(255,253,249,.95)) drop-shadow(0 5px 10px rgba(26,20,16,.4));
}
/* Тёмная тема: мягкое неоновое сияние вокруг 3D-фигурки и ярче ореол */
html.dark .gulyai-partner-pin[data-theme="emerald"] .gp-img {
  filter: drop-shadow(0 0 3px rgba(255,253,249,.65)) drop-shadow(0 0 10px rgba(52,211,153,.45)) drop-shadow(0 5px 10px rgba(0,0,0,.6));
}
html.dark .gulyai-partner-pin[data-theme="violet"] .gp-img {
  filter: drop-shadow(0 0 3px rgba(243,232,255,.8)) drop-shadow(0 0 12px rgba(192,132,252,.75)) drop-shadow(0 5px 10px rgba(0,0,0,.6));
}
html.dark .gulyai-partner-pin[data-theme="sky"] .gp-img {
  filter: drop-shadow(0 0 3px rgba(224,242,254,.85)) drop-shadow(0 0 12px rgba(56,189,248,.75)) drop-shadow(0 5px 10px rgba(0,0,0,.6));
}
html.dark .gulyai-partner-pin[data-theme="berry"] .gp-img {
  filter: drop-shadow(0 0 3px rgba(252,231,243,.85)) drop-shadow(0 0 12px rgba(236,72,153,.75)) drop-shadow(0 5px 10px rgba(0,0,0,.6));
}
html.dark .gulyai-partner-pin[data-theme="noir"] .gp-img {
  filter: drop-shadow(0 0 3px rgba(254,249,195,.9)) drop-shadow(0 0 12px rgba(250,204,21,.7)) drop-shadow(0 5px 10px rgba(0,0,0,.65));
}
html.dark .gulyai-partner-pin[data-theme="teal"] .gp-img {
  filter: drop-shadow(0 0 3px rgba(204,251,241,.88)) drop-shadow(0 0 12px rgba(45,212,191,.75)) drop-shadow(0 5px 10px rgba(0,0,0,.6));
}
html.dark .gulyai-partner-pin .gp-glow { opacity: 0.95; }
html.dark .gulyai-partner-pin .gp-rays { opacity: 0.9; }
@media (prefers-reduced-motion: reduce) {
  .gulyai-partner-pin * { animation: none !important; }
}
`;

const PIN_THEMES = {
  emerald: {
    badgeBg: '#15803D',
    badgeShadow: 'rgba(21,128,61,.5)',
    glow: 'radial-gradient(circle, rgba(34,197,94,.42) 0%, rgba(16,185,129,.2) 45%, rgba(16,185,129,0) 72%)',
    rays: 'repeating-conic-gradient(from 0deg, rgba(22,163,74,.38) 0deg 7deg, rgba(22,163,74,0) 7deg 22.5deg)',
    plaqueColor: '#4A2E1C',
  },
  violet: {
    badgeBg: '#7C3AED',
    badgeShadow: 'rgba(124,58,237,.55)',
    glow: 'radial-gradient(circle, rgba(192,132,252,.65) 0%, rgba(147,51,234,.28) 45%, rgba(147,51,234,0) 72%)',
    rays: 'repeating-conic-gradient(from 0deg, rgba(168,85,247,.46) 0deg 7deg, rgba(168,85,247,0) 7deg 22.5deg)',
    plaqueColor: '#3B0764',
  },
  sky: {
    badgeBg: '#0284C7',
    badgeShadow: 'rgba(2,132,199,.55)',
    glow: 'radial-gradient(circle, rgba(56,189,248,.65) 0%, rgba(14,165,233,.28) 45%, rgba(14,165,233,0) 72%)',
    rays: 'repeating-conic-gradient(from 0deg, rgba(56,189,248,.48) 0deg 7deg, rgba(56,189,248,0) 7deg 22.5deg)',
    plaqueColor: '#0C4A6E',
  },
  berry: {
    badgeBg: '#BE185D',
    badgeText: '#FFFFFF',
    badgeShadow: 'rgba(190,24,93,.55)',
    glow: 'radial-gradient(circle, rgba(244,114,182,.62) 0%, rgba(219,39,119,.26) 45%, rgba(219,39,119,0) 72%)',
    rays: 'repeating-conic-gradient(from 0deg, rgba(236,72,153,.46) 0deg 7deg, rgba(236,72,153,0) 7deg 22.5deg)',
    plaqueColor: '#500724',
  },
  noir: {
    badgeBg: '#18181B',
    badgeText: '#FDE047',
    badgeShadow: 'rgba(24,24,27,.6)',
    glow: 'radial-gradient(circle, rgba(250,204,21,.6) 0%, rgba(234,179,8,.25) 45%, rgba(234,179,8,0) 72%)',
    rays: 'repeating-conic-gradient(from 0deg, rgba(250,204,21,.48) 0deg 7deg, rgba(250,204,21,0) 7deg 22.5deg)',
    plaqueColor: '#27272A',
  },
  teal: {
    badgeBg: '#0D7A7A',
    badgeShadow: 'rgba(13,122,122,.55)',
    glow: 'radial-gradient(circle, rgba(45,212,191,.62) 0%, rgba(20,184,166,.26) 45%, rgba(20,184,166,0) 72%)',
    rays: 'repeating-conic-gradient(from 0deg, rgba(20,184,166,.46) 0deg 7deg, rgba(20,184,166,0) 7deg 22.5deg)',
    plaqueColor: '#064E3B',
  },
} as const;

export type PartnerPinTheme = keyof typeof PIN_THEMES;

/** Разметка метки для 3D-иконки размером s×s пикселей. Точка на карте = низ подставки */
export function partnerPinMarkup(
  s: number,
  withPlaque: boolean,
  effect: 'steam' | 'sparks' | 'drip' = 'steam',
  discountSide: 'left' | 'right' | 'bottom' = 'left',
  theme: PartnerPinTheme = 'emerald',
  plaqueY = 0.204,
  plaqueX = 0.645,
  shortLabelLen = 4,
  plaqueBox = false
): string {
  const r = (k: number) => Math.round(s * k);
  const t = PIN_THEMES[theme];
  const shortSize = shortLabelLen >= 6 ? Math.max(6.5, +(s * 0.088).toFixed(1)) : Math.max(8, r(0.105));
  const boxStyle = plaqueBox
    ? `background:linear-gradient(180deg,#EBC38D 0%,#CF9354 100%); border:1.5px solid #A86B32; border-radius:${Math.max(4, r(0.05))}px; padding:${Math.max(1.5, r(0.022))}px ${Math.max(4, r(0.05))}px; box-shadow:0 2px 0 #8A5220, 0 3px 6px rgba(0,0,0,.22); width:auto;`
    : `width:${r(withPlaque ? 0.4 : 0.42)}px;`;
  const plaque = withPlaque
    ? `<div style="position:absolute; left:${r(plaqueX)}px; top:${r(plaqueY)}px; ${boxStyle} transform:translate(-50%,-50%) rotate(14.5deg); text-align:center; line-height:1; color:${t.plaqueColor}; pointer-events:none; text-shadow:0 1px 0 rgba(255,255,255,.6);">
        <div style="font-family:'Caveat',cursive; font-weight:700; font-size:${Math.max(8, r(0.082))}px; line-height:0.95; white-space:nowrap;">$[properties.plaqueTop]</div>
        <div style="font-family:'Lora',Georgia,serif; font-weight:800; font-size:${Math.max(8, r(0.08))}px; line-height:1.05; letter-spacing:-0.02em; white-space:nowrap;">$[properties.plaqueBottom]</div>
      </div>`
    : `<div style="position:absolute; left:${r(plaqueX)}px; top:${r(plaqueY)}px; ${boxStyle} transform:translate(-50%,-50%) rotate(14.5deg); text-align:center; line-height:1; color:${t.plaqueColor}; pointer-events:none; text-shadow:0 1px 0 rgba(255,255,255,.65);">
        <div style="font-family:'Plus Jakarta Sans',-apple-system,sans-serif; font-weight:800; font-size:${shortSize}px; letter-spacing:${shortLabelLen >= 6 ? '-0.02em' : '0.02em'}; white-space:nowrap;">$[properties.shortLabel]</div>
      </div>`;

  const fx =
    effect === 'sparks'
      ? `<svg class="gp-sparks" viewBox="0 0 44 44" style="position:absolute; left:${r(0.18)}px; top:${r(-0.08)}px; width:${r(0.34)}px; height:${r(0.34)}px; overflow:visible; pointer-events:none; filter:drop-shadow(0 0 2px rgba(21,128,61,.65));">
          <path d="M12 18 L14 12 L16 18 L22 20 L16 22 L14 28 L12 22 L6 20 Z" fill="#FFD166"/>
          <path d="M30 14 L31.5 9 L33 14 L38 15.5 L33 17 L31.5 22 L30 17 L25 15.5 Z" fill="#FFFDF9"/>
          <path d="M22 30 L23 26 L24 30 L28 31 L24 32 L23 36 L22 32 L18 31 Z" fill="#34D399"/>
        </svg>`
      : `<svg class="gp-steam" viewBox="0 0 40 50" style="position:absolute; left:${r(0.26)}px; top:${r(-0.12)}px; width:${r(0.3)}px; height:${r(0.5)}px; overflow:visible; pointer-events:none; filter:drop-shadow(0 0 2px ${theme === 'violet' ? 'rgba(147,51,234,.75)' : 'rgba(60,40,25,.55)'});">
          <path d="M10 48 C 2 38, 16 32, 9 22 S 12 6, 8 0" fill="none" stroke="${theme === 'violet' ? 'rgba(243,232,255,.96)' : 'rgba(255,255,255,.95)'}" stroke-width="4" stroke-linecap="round"/>
          <path d="M21 48 C 13 38, 27 32, 20 22 S 23 6, 19 0" fill="none" stroke="${theme === 'violet' ? 'rgba(243,232,255,.96)' : 'rgba(255,255,255,.95)'}" stroke-width="4" stroke-linecap="round"/>
          <path d="M32 48 C 24 38, 38 32, 31 22 S 34 6, 30 0" fill="none" stroke="${theme === 'violet' ? 'rgba(243,232,255,.96)' : 'rgba(255,255,255,.95)'}" stroke-width="4" stroke-linecap="round"/>
        </svg>`;

  return `<div class="gulyai-partner-pin" data-theme="${theme}" style="position:relative; width:${s}px; height:${s}px; cursor:pointer; user-select:none; -webkit-tap-highlight-color:transparent;">
    <div class="gp-glow" style="position:absolute; left:50%; top:${r(0.55)}px; width:${r(1.12)}px; height:${r(1.12)}px; border-radius:50%; background:${t.glow}; animation:gulyai-glow 3.6s ease-in-out infinite; pointer-events:none;"></div>
    <div class="gp-rays" style="position:absolute; left:50%; top:${r(0.55)}px; width:${r(1.24)}px; height:${r(1.24)}px; border-radius:50%; background:${t.rays}; -webkit-mask:radial-gradient(circle, transparent 28%, #000 40%, transparent 70%); mask:radial-gradient(circle, transparent 28%, #000 40%, transparent 70%); animation:gulyai-rays 36s linear infinite; pointer-events:none;"></div>
    <div style="position:absolute; left:50%; bottom:${r(0.02)}px; width:${r(0.74)}px; height:${r(0.12)}px; border-radius:50%; background:radial-gradient(ellipse, rgba(43,38,35,.6), rgba(43,38,35,0) 70%); animation:gulyai-shadow 3s ease-in-out infinite; pointer-events:none;"></div>
    <div class="gp-bob" style="position:absolute; inset:0; animation:gulyai-bob 3s ease-in-out infinite; transition:transform .15s;">
      ${fx}
      <img class="gp-img" src="$[properties.cup]" alt="$[properties.name]" draggable="false" style="position:absolute; inset:0; width:${s}px; height:${s}px; pointer-events:none;" />
      ${effect === 'drip' ? `<svg viewBox="0 0 24 30" style="position:absolute; left:${r(0.46)}px; top:${r(0.56)}px; width:${r(0.16)}px; height:${r(0.2)}px; transform:translateX(-50%); overflow:visible; pointer-events:none;">
        <path d="M4 0 L20 0 L15 8 C14 9.5 10 9.5 9 8 Z" fill="#A61855"/>
        <path d="M7 0 L13 0 L11.5 7 L9.5 7 Z" fill="#D93B7A" opacity="0.55"/>
        <path class="gp-drip-drop" d="M12 7 C12 7 15 11.5 15 13.5 A3 3 0 1 1 9 13.5 C9 11.5 12 7 12 7 Z" fill="#2A1208" stroke="#6B3A22" stroke-width="0.8"/>
        <path class="gp-drip-drop d2" d="M12 7 C12 7 15 11.5 15 13.5 A3 3 0 1 1 9 13.5 C9 11.5 12 7 12 7 Z" fill="#2A1208" stroke="#6B3A22" stroke-width="0.8"/>
      </svg>` : ''}
      ${plaque}
      <span style="position:absolute; ${discountSide === 'bottom' ? `left:50%; bottom:${r(-0.08)}px; transform:translateX(-50%);` : discountSide === 'right' ? `right:${r(-0.02)}px; bottom:${r(0.06)}px;` : `left:${r(0.02)}px; bottom:${r(0.14)}px;`} padding:0 ${r(0.06)}px; height:${Math.max(17, r(0.185))}px; display:flex; align-items:center; border-radius:999px; background:${t.badgeBg}; border:2px solid #FFFDF9; color:${'badgeText' in t ? t.badgeText : '#fff'}; font-family:'Plus Jakarta Sans',-apple-system,sans-serif; font-weight:800; font-size:${Math.max(10, r(0.115))}px; box-shadow:0 3px 10px ${t.badgeShadow}; white-space:nowrap; pointer-events:none;">$[properties.discount]</span>
    </div>
  </div>`;
}
