// 664 (LEO, 13/12/2026) — LA PATTE HoPetSit des notifications : le dessin de la petite icône Android
// (frontend/android/app/src/main/res/drawable/ic_stat_notify.xml), blanche sur la couleur du profil. La même dans la
// bannière en direct et dans la liste des notifications.
import { AppIcon, type AppIconName } from "@/components/AppIcon";

const GRAD = { owner: ["#EC4417", "#CD2727"], sitter: ["#2967F9", "#1B50CC"], walker: ["#08AC4B", "#077A38"] } as const;

export function PawDisc664({ role = "owner", size = 40, icon }: { role?: "owner" | "sitter" | "walker"; size?: number; /** petit repère du type d'avis, posé en bas à droite */ icon?: AppIconName }) {
  const [a, b] = GRAD[role];
  const mini = Math.round(size * 0.46);
  return (
    <span className="relative block shrink-0" style={{ width: size, height: size }} aria-hidden="true" data-paw-664="">
      <span className="grid h-full w-full place-items-center rounded-[32%]" style={{ background: `linear-gradient(150deg, ${a}, ${b})` }}>
        <svg viewBox="0 0 24 24" width={Math.round(size * 0.7)} height={Math.round(size * 0.7)} fill="#fff">
          <path d="M12,11.2c-2.9,0 -6.1,3.3 -6.1,6.2c0,1.7 1.2,2.6 2.7,2.6c1.3,0 2.2,-0.7 3.4,-0.7s2.1,0.7 3.4,0.7c1.5,0 2.7,-0.9 2.7,-2.6C18.1,14.5 14.9,11.2 12,11.2z" />
          <path d="M3.4,10.2a1.8,2.3 0,1 0,3.6 0a1.8,2.3 0,1 0,-3.6 0z" />
          <path d="M7.4,6.0a1.9,2.5 0,1 0,3.8 0a1.9,2.5 0,1 0,-3.8 0z" />
          <path d="M12.8,6.0a1.9,2.5 0,1 0,3.8 0a1.9,2.5 0,1 0,-3.8 0z" />
          <path d="M17.0,10.2a1.8,2.3 0,1 0,3.6 0a1.8,2.3 0,1 0,-3.6 0z" />
        </svg>
      </span>
      {icon && (
        <span className="absolute grid place-items-center rounded-full bg-white" style={{ width: mini, height: mini, right: -mini * 0.22, bottom: -mini * 0.22, boxShadow: `0 0 0 1.5px ${b}` }}>
          <AppIcon name={icon} size={Math.round(mini * 0.68)} color={b} />
        </span>
      )}
    </span>
  );
}
export default PawDisc664;
