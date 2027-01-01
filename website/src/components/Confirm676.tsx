"use client";

// 676 — une confirmation courte, à la couleur du rôle (même allure que « On change de profil ? »).
import { Tenu677 } from "@/components/Tenu677";
import { useEffect, useRef } from "react";

export function Confirm676({ role, title, lines, yes, no, busy, onYes, onNo }: { role: "owner" | "sitter" | "walker"; title: string; lines: string[]; yes: string; no: string; busy?: boolean; onYes: () => void; onNo: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); if (!busy) onNo(); }} data-confirmer-676=""
      className={`k-${role} m-auto w-[min(420px,calc(100vw-32px))] rounded-[28px] bg-white p-5 text-left text-ink backdrop:bg-[#210702]/50`}>
      <h2 className="font-display text-[20px] font-bold leading-snug">{title}</h2>
      {lines.filter(Boolean).map((l) => <p key={l} className="mt-2 text-[15px] leading-relaxed"><Tenu677 text={l} /></p>)}
      <button type="button" disabled={busy} className="k667-btn mt-4" onClick={onYes} data-oui-676="">{yes}</button>
      <button type="button" disabled={busy} className="mx-auto mt-1 block min-h-[48px] px-4 text-[15px] font-bold" onClick={onNo}>{no}</button>
    </dialog>
  );
}
