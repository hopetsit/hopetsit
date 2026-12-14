"use client";

// 14/12/2026 (BOB, demande de Daniel : « améliore ces ronds et les 3 ronds proprio, sitter et promeneur, un truc plus
// fun avec notre identité ») — la scène autour du chiot, sur le premier écran de l'accueil (dès 1024 px).
//
// Tout reprend le dessin du logo : aplats de la charte, gros contour brun #210702, aucun relief, aucun reflet.
//   · le rond = un soleil festonné qui tourne très lentement ;
//   · des empreintes marchent autour du chiot, l'une après l'autre ;
//   · les trois profils = trois « autocollants » penchés, chacun avec son repère de carte (la forme du logo) à la
//     couleur du profil. Ils se cliquent : propriétaire → le formulaire, gardien et promeneur → devenir gardien ;
//   · un os, une balle et un cœur, posés autour.
// Le chiot lui-même n'est jamais modifié. « Moins d'animations » → tout est immobile.

import Link from "@/components/SiteLink";
import { Mascotte } from "@/components/Logo";

const INK = "#210702";
const CREAM = "#FDF6EE";
const PAW = "M12 11.2c-2.9 0-6.1 3.3-6.1 6.2 0 1.7 1.2 2.6 2.7 2.6 1.3 0 2.2-.7 3.4-.7 1.2 0 2.1.7 3.4.7 1.5 0 2.7-.9 2.7-2.6C18.1 14.5 14.9 11.2 12 11.2z";
const PawShape = () => (
  <>
    <path d={PAW} />
    <ellipse cx="4.9" cy="10.2" rx="1.8" ry="2.3" /><ellipse cx="9.2" cy="5.9" rx="1.9" ry="2.5" />
    <ellipse cx="14.8" cy="5.9" rx="1.9" ry="2.5" /><ellipse cx="19.1" cy="10.2" rx="1.8" ry="2.3" />
  </>
);

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Soleil festonné : un cercle dont le bord ondule (n vagues). Calculé une fois, arrondi : même dessin serveur / navigateur. */
function scallop(radius: number, wave: number, n: number): string {
  const steps = n * 12;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = radius + wave * Math.cos(n * a);
    d += `${i ? "L" : "M"}${r1(250 + r * Math.cos(a))} ${r1(250 + r * Math.sin(a))}`;
  }
  return d + "Z";
}
const SUN = scallop(222, 11, 16);

/** Empreintes posées en rond, une patte à gauche, une patte à droite, tournées dans le sens de la marche. */
const STEPS = Array.from({ length: 14 }, (_, i) => {
  const deg = -100 + i * (360 / 14);
  const a = (deg * Math.PI) / 180;
  const r = i % 2 ? 190 : 206;
  return { x: r1(250 + r * Math.cos(a)), y: r1(250 + r * Math.sin(a)), rot: r1(deg + 180), i };
});

type Role = "owner" | "sitter" | "walker";
const FILL: Record<Role, string> = { owner: "#F5551A", sitter: "#2B6AFD", walker: "#09B950" };

/** Repère de carte à la couleur du profil, dessiné comme le logo (contour brun épais, formes pleines crème). */
function RolePin({ role }: { role: Role }) {
  return (
    <svg viewBox="0 0 64 76" aria-hidden="true" className="h-full w-auto overflow-visible">
      <path d="M32 4C16.500 4 5 15.500 5 30.500c0 16.500 15.500 24 22.700 37.200 1.900 3.500 6.700 3.500 8.600 0C43.500 54.500 59 47 59 30.500 59 15.500 47.500 4 32 4z" fill={FILL[role]} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      {role === "owner" && (
        <g fill={CREAM} transform="translate(15.500 12.500) scale(1.38)"><PawShape /></g>
      )}
      {role === "sitter" && (
        <>
          <path d="M16.500 30.500 32 16.500l15.500 14V43a3 3 0 0 1-3 3h-25a3 3 0 0 1-3-3z" fill={CREAM} stroke={CREAM} strokeWidth="3" strokeLinejoin="round" />
          <path d="M32 42c-5.600-3.800-8-6.500-8-9.600 0-2.300 1.700-3.900 3.900-3.900 1.700 0 3.200.9 4.100 2.400.9-1.500 2.400-2.400 4.100-2.400 2.200 0 3.900 1.600 3.900 3.900 0 3.100-2.400 5.800-8 9.600z" fill="#FC4076" />
        </>
      )}
      {role === "walker" && (
        <g stroke={CREAM} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="34.500" cy="15.500" r="4.600" fill={CREAM} stroke="none" />
          <path d="M33 24l-3 11 6.500 5 1.500 8M30 35l-3 7-5.500 5M33 24l-8.500 4.500-1.500 6M33 24l5.500 6 6 1.500" />
        </g>
      )}
    </svg>
  );
}

function RoleSticker({ role, label, className, tilt, delay, href, onClick }: {
  role: Role; label: string; className: string; tilt: number; delay: number; href?: string; onClick?: () => void;
}) {
  const inner = (
    <span className="hps-sticker" style={{ ["--tilt" as string]: `${tilt}deg`, animationDelay: `${delay}s` }}>
      <span className="hps-sticker-pin"><RolePin role={role} /></span>
      <span className="whitespace-nowrap">{label}</span>
    </span>
  );
  const cls = `absolute z-[2] rounded-full ${className}`;
  return href
    ? <Link href={href} onClick={onClick} className={cls} data-scene-role-1412={role}>{inner}</Link>
    : <button type="button" onClick={onClick} className={cls} data-scene-role-1412={role}>{inner}</button>;
}

export function HeroScene1412({ labels, sitterHref, onOwner, onRole }: {
  labels: Record<Role, string>;
  sitterHref: string;
  /** Propriétaire : remonte au formulaire du premier écran. */
  onOwner: () => void;
  onRole?: (role: Role) => void;
}) {
  return (
    <div className="relative mx-auto aspect-square w-full" data-scene-1412="">
      <svg viewBox="0 0 500 500" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
        <path className="hps-sun" d={SUN} fill="#FF8F4A" />
        <circle cx="250" cy="250" r="172" fill="#FFB27A" />
        {STEPS.map((s) => (
          <g key={s.i} transform={`translate(${s.x} ${s.y}) rotate(${s.rot}) scale(1.16) translate(-12 -12)`}>
            <g className="hps-step" fill={CREAM} style={{ animationDelay: `${r1(s.i * 0.32)}s` }}><PawShape /></g>
          </g>
        ))}
        {/* os */}
        <g transform="translate(428 398) rotate(-24)"><g className="hps-toy" style={{ animationDelay: "-1.2s" }}>
          <path d="M-22-9c-3-9-17-8-17 2 0 4 2 6 4 7-2 1-4 3-4 7 0 10 14 11 17 2h44c3 9 17 8 17-2 0-4-2-6-4-7 2-1 4-3 4-7 0-10-14-11-17-2z" fill={CREAM} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        </g></g>
        {/* balle */}
        <g transform="translate(126 46)"><g className="hps-toy" style={{ animationDelay: "-2.4s" }}>
          <circle r="22" fill="#FFB83F" stroke={INK} strokeWidth="6" />
          <path d="M-18-10C-6-6-6 8-16 15M18-10C6-6 6 8 16 15" fill="none" stroke={CREAM} strokeWidth="5" strokeLinecap="round" />
        </g></g>
        {/* cœur */}
        <g transform="translate(414 62) rotate(12)"><g className="hps-toy" style={{ animationDelay: "-.4s" }}>
          <path d="M0 22C-16 11-25 2-25-9c0-8 6-14 13-14 5 0 9 3 12 7 3-4 7-7 12-7 7 0 13 6 13 14C25 2 16 11 0 22z" fill="#FC4076" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        </g></g>
      </svg>
      <Mascotte size={460} alt="HoPetSit" className="absolute left-[9%] top-[8%] z-[1] h-[82%] w-[82%]" />
      <RoleSticker role="owner" label={labels.owner} className="-left-[16%] top-[19%] xl:-left-[12%] xl:top-[21%]" tilt={-6} delay={0} onClick={() => { onRole?.("owner"); onOwner(); }} />
      <RoleSticker role="sitter" label={labels.sitter} className="-right-[13%] top-[47%] xl:-right-[10%] xl:top-[45%]" tilt={5} delay={-1.6} href={sitterHref} onClick={() => onRole?.("sitter")} />
      <RoleSticker role="walker" label={labels.walker} className="bottom-[7%] -left-[3%]" tilt={-4} delay={-3.1} href={sitterHref} onClick={() => onRole?.("walker")} />
    </div>
  );
}

export default HeroScene1412;
