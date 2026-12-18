"use client";

// 18/12/2026 (NAV, refonte 668) — UN comportement pour tous les menus de l'en-tête (Découvrir, Communauté, Aide, langue,
// Proposer mes services, cloche, compte, tiroir du téléphone) :
//   · ouverture au clic ET au clavier (Entrée, Espace, flèche bas → focus sur le 1er lien ; flèche haut → le dernier) ;
//   · dans le menu : flèches haut / bas, Début / Fin ;
//   · fermeture par Échap (focus rendu au déclencheur), clic extérieur, sortie du focus, changement de page ;
//   · aria-expanded + aria-controls sur le déclencheur ; le panneau reste dans le DOM (attribut hidden) pour que
//     aria-controls désigne toujours un élément réel.
// Motif « disclosure » (boutons + liens), pas role="menu" : un lecteur d'écran y lit de vrais liens.
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent, type ReactNode, type RefObject } from "react";

const FOCUSABLE = "a[href],button:not([disabled]),[tabindex]:not([tabindex='-1'])";

function items(panel: HTMLElement | null): HTMLElement[] {
  if (!panel) return [];
  return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
}

/** Un menu ouvrable : `inside` = éléments qui ne ferment pas le menu (déclencheur + panneau). */
export function useDisclosure668(inside: RefObject<HTMLElement>[], btn: RefObject<HTMLButtonElement>, panel: RefObject<HTMLElement>) {
  const [open, setOpen] = useState(false);
  const focusAt = useRef<"first" | "last" | null>(null);
  const pathname = usePathname();
  const insideRef = useRef(inside);
  insideRef.current = inside;

  const close = useCallback((refocus = false) => {
    setOpen(false);
    if (refocus) btn.current?.focus({ preventScroll: true });
  }, [btn]);

  // Changement de page : tout se referme.
  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const isInside = (n: Node | null) => !!n && insideRef.current.some((r) => r.current?.contains(n));
    const onDown = (e: PointerEvent) => { if (!isInside(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setOpen(false);
      btn.current?.focus({ preventScroll: true });
    };
    // Sortie du focus (Tab hors du menu). relatedTarget vide (clic sur une zone non focalisable, Safari) : c'est
    // pointerdown qui décide, sinon un clic sur un bouton du panneau le fermerait avant d'être reçu.
    const onFocusOut = (e: FocusEvent) => {
      const to = e.relatedTarget as Node | null;
      if (to && !isInside(to)) setOpen(false);
    };
    const onResize = () => setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusout", onFocusOut);
    window.addEventListener("resize", onResize);
    if (focusAt.current) {
      const list = items(panel.current);
      // Choix en cours (langue active) : le focus va sur lui plutôt que sur le premier.
      const chosen = list.find((el) => el.getAttribute("aria-current") === "true");
      (focusAt.current === "first" ? chosen || list[0] : list[list.length - 1])?.focus({ preventScroll: true });
      focusAt.current = null;
    }
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("resize", onResize);
    };
  }, [open, btn, panel]);

  /** Clavier sur le déclencheur. */
  const onTriggerKey = useCallback((e: RKeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || ((e.key === "Enter" || e.key === " ") && !open)) {
      e.preventDefault();
      focusAt.current = e.key === "ArrowUp" ? "last" : "first";
      if (open) {
        const list = items(panel.current);
        (e.key === "ArrowUp" ? list[list.length - 1] : list[0])?.focus({ preventScroll: true });
        focusAt.current = null;
      } else setOpen(true);
    } else if ((e.key === "Enter" || e.key === " ") && open) {
      e.preventDefault();
      setOpen(false);
    }
  }, [open, panel]);

  /** Clavier dans le panneau : flèches, Début, Fin. */
  const onPanelKey = useCallback((e: RKeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const list = items(panel.current);
    if (!list.length) return;
    e.preventDefault();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1
      : e.key === "ArrowDown" ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
    list[next]?.focus({ preventScroll: true });
  }, [panel]);

  return { open, setOpen, close, onTriggerKey, onPanelKey };
}

/** Menu déroulant ancré sous son déclencheur. */
export function Dropdown668({
  id,
  trigger,
  triggerClass,
  ariaLabel,
  title,
  panelClass = "",
  align = "left",
  testId,
  wrapClass = "relative",
  children,
}: {
  id: string;
  trigger: (open: boolean) => ReactNode;
  triggerClass: (open: boolean) => string;
  ariaLabel?: string;
  /** Info-bulle du déclencheur (ex. l'e-mail du compte, comme l'ancien en-tête). */
  title?: string;
  panelClass?: string;
  align?: "left" | "right" | "center";
  testId?: string;
  /** Classe du conteneur (« relative » par défaut ; « relative max-md:static » ancre le panneau sur l'en-tête au téléphone). */
  wrapClass?: string;
  children: (close: () => void, open: boolean) => ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const d = useDisclosure668([wrap], btn, panel);
  const pos = align === "right" ? "right-0" : align === "center" ? "left-1/2 -translate-x-1/2" : "left-0";
  return (
    <div ref={wrap} className={wrapClass} data-nav668-menu={testId || id}>
      <button
        ref={btn}
        type="button"
        id={`${id}-btn`}
        aria-expanded={d.open}
        aria-controls={`${id}-panel`}
        aria-label={ariaLabel}
        title={title}
        onClick={() => d.setOpen((v) => !v)}
        onKeyDown={d.onTriggerKey}
        className={triggerClass(d.open)}
      >
        {trigger(d.open)}
      </button>
      <div
        ref={panel}
        id={`${id}-panel`}
        hidden={!d.open}
        onKeyDown={d.onPanelKey}
        className={`nav668-pop absolute top-full z-[60] mt-2 ${pos} ${panelClass}`}
      >
        {children(() => d.close(false), d.open)}
      </div>
    </div>
  );
}

/** Petite flèche des déclencheurs. */
export function Chevron668({ open }: { open: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className={`shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}>
      <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
