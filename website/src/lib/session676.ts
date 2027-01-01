// 676 (LEO, 01/01/2027) — ACCÈS COUPÉ : le mot de passe a été changé sur un autre appareil, le serveur répond 401 SESSION_REVOKED.
// La session de CE navigateur est oubliée partout (avant : la moitié des pages restaient ouvertes, vides, avec le nom en haut), et
// une page de l'espace membre mène à la connexion, puis revient où l'on était. Pur : testé par scripts/test-conv676.mjs.

/** Pages qui n'ont de sens que connecté. Ailleurs (accueil, villes, candidats par lien, confirmation d'une demande), la page reste. */
const MEMBER = /^\/(dashboard|bookings|chat|profile|boutique|pawpoints|friends|family|invoices|pets|sitter-setup|search|map|walk|wallet|subscription|book|pay|posts\/?$|posts\/create)(\/|$)/;

export const isRevoked676 = (status: number, data: unknown): boolean => status === 401 && !!data && typeof data === "object" && (data as { code?: unknown }).code === "SESSION_REVOKED";
/** Où aller : la connexion avec le retour (`acces=coupe` : la page dit pourquoi), ou null (rester). */
export const revokedHref676 = (path: string, search: string): string | null => (MEMBER.test(path) ? `/login?redirect=${encodeURIComponent(path + search)}&acces=coupe` : null);
