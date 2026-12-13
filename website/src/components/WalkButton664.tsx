"use client";

// 664 (LEO, 13/12/2026 — design de Daniel, « Bouton Balade en direct — Premium ») — SEULE l'apparence du bouton Balade de
// la barre de droite de /map change : même place, même disque (38 px), même zone de toucher (44 px), même action. Tout est
// dessiné dans le repère du prototype (bouton 76, cadran 104) puis ramené à la taille réelle par le facteur D / 76.
//   • Le cadran (verre + 60 graduations) a SA place (52 px) : 6 px avec les boutons voisins, 4 px avec l'étiquette, rien ne se
//     chevauche (retouche de BOB).
//   • Couleurs, dégradés et ombres = la maquette de Daniel EXACTEMENT (13/12 : « c'est lui »), y compris les deux teintes que
//     la règle « aucun gris » refuserait (secondes #A9B8AE, point hors ligne #7E8F86) : exceptions nommées, limitées à ce
//     fichier, dans scripts/test-zerogris1112.mjs.
//   • À partir de 60 px : la maquette complète (médaillon, statut au milieu, chrono dessous). En dessous — la seule taille
//     du site aujourd'hui, 38 px —, « EN DIRECT » ferait 4 px de haut (mesuré), illisible : le statut est porté par
//     l'étiquette qui existe déjà sous le bouton, en or sur vert ; la patte et le chrono occupent le disque.
//   • Réduction des animations du système : tout ce qui tourne en boucle s'arrête.
import { useEffect, useId, useState } from "react";

const C = 52;
const TICKS = Array.from({ length: 60 }, (_, i) => {
  const a = ((i * 6 - 90) * Math.PI) / 180;
  const major = i % 5 === 0;
  const r1 = major ? 41.5 : 44;
  const n = (v: number) => Math.round(v * 100) / 100;
  return { i, major, x1: n(C + r1 * Math.cos(a)), y1: n(C + r1 * Math.sin(a)), x2: n(C + 48.5 * Math.cos(a)), y2: n(C + 48.5 * Math.sin(a)) };
});
const SECS = "#A9B8AE";
const OFF_DOT = "#7E8F86";
const FONT = "'Plus Jakarta Sans', Poppins, Inter, system-ui, sans-serif";

export const WALK_CSS_664 = `
@keyframes hps-w-breathe{0%,100%{opacity:.45;transform:scale(.96)}50%{opacity:.9;transform:scale(1.06)}}
@keyframes hps-w-ping{0%{transform:scale(1);opacity:.75}100%{transform:scale(2.6);opacity:0}}
@keyframes hps-w-blink{0%,49%{opacity:1}50%,100%{opacity:.25}}
@keyframes hps-w-sweep{0%{transform:translateX(-160%) rotate(22deg)}55%,100%{transform:translateX(320%) rotate(22deg)}}
@keyframes hps-w-step{0%,100%{transform:translateY(0)}50%{transform:translateY(-1px)}}
.hps-walk{-webkit-tap-highlight-color:transparent}
.hps-walk-disc{transition:transform .2s cubic-bezier(.2,.8,.2,1),box-shadow .2s;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -6px 12px rgba(0,0,0,.45),0 0 0 1px rgba(227,194,126,.5),0 6px 14px -4px rgba(0,0,0,.65)}
.hps-walk:hover .hps-walk-disc{transform:translateY(-1px);box-shadow:inset 0 1px 0 rgba(255,255,255,.26),inset 0 -6px 12px rgba(0,0,0,.45),0 0 0 1px rgba(227,194,126,.8),0 8px 16px -4px rgba(0,0,0,.7),0 0 18px rgba(110,231,168,.25)}
.hps-walk:active .hps-walk-disc{transform:scale(.96);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),inset 0 -4px 8px rgba(0,0,0,.5),0 0 0 1px rgba(227,194,126,.6),0 3px 8px -3px rgba(0,0,0,.6)}
.hps-walk:focus-visible{outline:none}.hps-walk:focus-visible .hps-walk-disc{outline:4px solid #FFF3D6;outline-offset:3px}
@media (prefers-reduced-motion: reduce){.hps-walk *{animation:none!important;transition:none!important}}
`;

const pad = (n: number) => String(n).padStart(2, "0");

export function WalkButton664({ live, startedAt, size = 38, tap = 44, title, status, aria, onClick }: {
  live: boolean;
  /** Départ de la balade (horloge du navigateur, ms) ; null = en direct sans heure de départ connue. */
  startedAt: number | null;
  size?: number;
  tap?: number;
  title: string;
  /** « En direct » / « Hors ligne » : écrit DANS le disque à partir de 60 px. */
  status: string;
  /** Phrase pour le lecteur d'écran, selon l'état et la durée. */
  aria: (m: number | null, s: number | null) => string;
  onClick: () => void;
}) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const running = live && startedAt != null;
  const [now, setNow] = useState(() => Date.now());
  // Une seconde = un trait du cadran. Aucun minuteur quand il n'y a rien à compter.
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const iv = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(iv);
  }, [running, startedAt]);
  const total = running ? Math.max(0, Math.floor((now - (startedAt as number)) / 1000)) : null;
  const m = total == null ? null : Math.floor(total / 60);
  const s = total == null ? null : total % 60;
  const k = size / 76;
  const small = size < 60; // place réelle du site : voir l'en-tête
  const digits = small ? 23 : 17;
  const dial = Math.round(104 * k);
  return (
    // Place du cadran entier ; 3 px + la marge interne du voisin (3 px) = 6 px. La zone de toucher, elle, ne change pas.
    <span className="grid shrink-0 place-items-center" style={{ width: dial, height: dial, marginTop: 3 }} data-walk-dial-664="">
    <button type="button" onClick={onClick} aria-label={aria(m, s)} title={title} aria-pressed={live || undefined} className="hps-walk relative grid shrink-0 place-items-center" style={{ width: tap, height: tap }} data-walk-btn-664={live ? "live" : "off"}>
      <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2" style={{ width: 104, height: 104, transform: `translate(-50%, -50%) scale(${k})` }}>
        {live && <span className="absolute rounded-full" style={{ inset: -6, background: "radial-gradient(circle, rgba(110,231,168,.45) 0%, rgba(110,231,168,.12) 50%, rgba(110,231,168,0) 72%)", filter: "blur(6px)", animation: "hps-w-breathe 3.4s ease-in-out infinite" }} />}
        <span className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle at 50% 35%, rgba(22,48,36,.78) 0%, rgba(8,22,15,.72) 100%)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", boxShadow: "0 0 0 1px rgba(227,194,126,.35), 0 8px 18px rgba(8,30,20,.28), 0 2px 5px rgba(8,30,20,.22)" }} />
        <svg width={104} height={104} viewBox="0 0 104 104" className="absolute inset-0 overflow-visible">
          {TICKS.map((t) => {
            const cur = s != null && t.i === s;
            const lit = s != null && t.i <= s;
            return <line key={t.i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} strokeLinecap="round" stroke={cur ? "#FFF3D6" : lit ? "#E3C27E" : t.major ? "rgba(227,194,126,.4)" : "rgba(255,255,255,.16)"} strokeWidth={cur ? 1.9 : t.major ? 1.4 : 0.9} style={{ transition: "stroke .35s ease", filter: cur ? "drop-shadow(0 0 2.5px rgba(255,220,150,.95))" : undefined }} />;
          })}
        </svg>
        <span className="hps-walk-disc absolute flex flex-col items-center justify-center overflow-hidden rounded-full" style={{ left: 14, top: 14, width: 76, height: 76, background: "radial-gradient(120% 120% at 30% 12%, #2C6E4D 0%, #133F2C 42%, #081A12 100%)", fontFamily: FONT }}>
          <span className="absolute rounded-full" style={{ top: 2, left: "17%", width: "66%", height: "44%", background: "linear-gradient(180deg, rgba(255,255,255,.16) 0%, rgba(255,255,255,0) 100%)" }} />
          {live && <span className="absolute" style={{ top: "-25%", left: 0, width: "34%", height: "150%", background: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.1) 50%, rgba(255,255,255,0) 100%)", animation: "hps-w-sweep 6s ease-in-out infinite" }} />}
          <span className="relative grid place-items-center rounded-full" style={{ width: small ? 28 : 20, height: small ? 28 : 20, background: "radial-gradient(circle at 40% 30%, rgba(246,227,180,.18) 0%, rgba(227,194,126,.05) 100%)", boxShadow: "inset 0 0 0 1px rgba(227,194,126,.55), 0 3px 6px rgba(0,0,0,.35)" }}>
            <svg width={small ? 19 : 12} height={small ? 19 : 12} viewBox="0 0 24 24" style={{ display: "block", animation: live ? "hps-w-step 1.2s ease-in-out infinite" : undefined }}>
              <defs><linearGradient id={`w${gid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F6E3B4" /><stop offset="1" stopColor="#C9A45C" /></linearGradient></defs>
              <g fill={live ? `url(#w${gid})` : "rgba(227,194,126,.55)"}>
                <path d="M12 11.2c-3 0-5.6 2.8-5.6 5.4 0 1.9 1.4 2.9 3 2.9 1 0 1.7-.5 2.6-.5s1.6.5 2.6.5c1.6 0 3-1 3-2.9 0-2.6-2.6-5.4-5.6-5.4z" />
                <ellipse cx="5.2" cy="9.6" rx="1.9" ry="2.3" transform="rotate(-18 5.2 9.6)" />
                <ellipse cx="18.8" cy="9.6" rx="1.9" ry="2.3" transform="rotate(18 18.8 9.6)" />
                <ellipse cx="9" cy="5.4" rx="1.9" ry="2.4" transform="rotate(-8 9 5.4)" />
                <ellipse cx="15" cy="5.4" rx="1.9" ry="2.4" transform="rotate(8 15 5.4)" />
              </g>
            </svg>
          </span>
          {!small && (
            <span className="relative flex items-center whitespace-nowrap uppercase" style={{ gap: 3, marginTop: 4, fontSize: 8, fontWeight: 800, letterSpacing: ".6px", color: "#E3C27E", lineHeight: 1 }} data-walk-status-664="">
              <span className="relative inline-block rounded-full" style={{ width: 6, height: 6, background: live ? "#6EE7A8" : OFF_DOT, boxShadow: live ? "0 0 5px rgba(110,231,168,.85)" : undefined }}>
                {live && <span className="absolute inset-0 rounded-full" style={{ background: "#6EE7A8", animation: "hps-w-ping 1.6s cubic-bezier(0,0,.2,1) infinite" }} />}
              </span>
              {status}
            </span>
          )}
          <span className="relative flex items-baseline" style={{ marginTop: small ? 4 : 3, lineHeight: 1, fontSize: m != null && m > 99 ? digits - 4 : digits, fontWeight: 700, letterSpacing: "-.6px", fontVariantNumeric: "tabular-nums", textShadow: "0 1px 4px rgba(0,0,0,.4)" }} data-walk-chrono-664="">
            <span style={{ color: "#F7F3EA" }}>{m == null ? "--" : pad(m)}</span>
            <span style={{ color: "#E3C27E", margin: "0 .5px", animation: running ? "hps-w-blink 1s steps(1) infinite" : undefined }}>:</span>
            <span style={{ color: SECS }}>{s == null ? "--" : pad(s)}</span>
          </span>
        </span>
      </span>
    </button>
    </span>
  );
}

/** L'étiquette sous le bouton (même place, mêmes mots qu'avant) : le statut du prototype, lisible, en or sur vert. */
export function WalkLabel664({ live, text }: { live: boolean; text: string }) {
  return (
    <span className="relative z-[1] inline-flex items-center gap-[3px] whitespace-nowrap rounded-full px-[5px] py-[2.5px] text-[9.5px] font-extrabold leading-none" style={{ marginTop: 4, marginBottom: 3 /* + 3 px de marge interne du bouton suivant = 6 */, background: "#0E2E20", color: "#F0D79B", boxShadow: "0 0 0 1px rgba(227,194,126,.5)", fontFamily: FONT }} data-walk-label-664="">
      <span aria-hidden="true" className="hps-walk relative inline-block h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: live ? "#6EE7A8" : OFF_DOT, boxShadow: live ? "0 0 5px rgba(110,231,168,.85)" : undefined }}>
        {live && <span className="absolute inset-0 rounded-full" style={{ background: "#6EE7A8", animation: "hps-w-ping 1.6s cubic-bezier(0,0,.2,1) infinite" }} />}
      </span>
      {text}
    </span>
  );
}
