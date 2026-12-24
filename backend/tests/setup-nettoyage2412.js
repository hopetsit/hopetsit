// 24/12/2026 (BOB) — le NETTOYAGE de fin (afterAll : couper la base en mémoire) avait 5 s par défaut. Quand plusieurs bases
// s'arrêtent en même temps il les dépasse, et un fichier dont tous les tests sont verts sort en rouge (vu sur notifPerson610 puis
// adminVerificationResend607). Sans délai précisé, afterAll a 60 s. Les tests, eux, gardent leur délai : rien n'est masqué.
const afterAllJest = global.afterAll;
global.afterAll = (fn, delai) => afterAllJest(fn, delai === undefined ? 60000 : delai);
