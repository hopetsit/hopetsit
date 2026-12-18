// 26/10/2026 (LEO, 2610) — tests du module pur lib/pawmap2610.ts et du rond sélectionné « épinglé » de pawmapEdge622.
// 10/11/2026 (LEO, build 639) — cas de DESSIN réécrits aux valeurs des pastilles v2 (32 px pleine couleur,
// halos, point « disponible aujourd'hui », bulle claire) ; les cas de LOGIQUE sont inchangés.
//   node scripts/test-pawmap2610.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const load = (rel) => ts.transpileModule(fs.readFileSync(path.join(here, "..", "src", "lib", rel), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const url = (js) => "data:text/javascript;base64," + Buffer.from(js).toString("base64");
const m = await import(url(load("pawmap2610.ts")));
const layoutUrl = url(load("pawmapLayout607.ts"));
const edge = await import(url(load("pawmapEdge622.ts").replace(/from "\.\/pawmapLayout607"/g, `from "${layoutUrl}"`)));

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("OK    " + name); };

ok("couleurs 667 (pack « trois rôles » de l'app, carte seulement) : #E53715 / #255BE0 / #058547, halos #215DEB / #FC4076 / #FF86A9, disponible #21C162", () => {
  assert.equal(m.ROLE_2610.owner.color, "#E53715"); assert.equal(m.ROLE_2610.owner.light, "#FD6D1C");
  assert.equal(m.ROLE_2610.sitter.color, "#255BE0"); assert.equal(m.ROLE_2610.sitter.light, "#468CFF");
  assert.equal(m.ROLE_2610.walker.color, "#058547"); assert.equal(m.ROLE_2610.walker.light, "#10AB63");
  assert.equal(m.BOOST_2610, "#215DEB"); assert.equal(m.FOLLOW_2610, "#FC4076"); assert.equal(m.FRIEND_2610, "#FF86A9");
  assert.equal(m.AVAILABLE_2610, "#21C162");
  assert.equal(m.GOLD_2610, "#FFC83D"); assert.equal(m.GOLD_ICON_2610, "#703400"); assert.equal(m.LIVE_2610, "#F85F1B");
  assert.equal(m.PIN_2610, 32);
});

ok("pastille 1 rôle (667) : 32 px pleine couleur, liseré blanc 2,5 + ombre brune, icône AU TRAIT 19 centrée, ombre au sol", () => {
  const h = m.profilePinHtml2610({ roles: ["sitter"] });
  assert.match(h, /^<div data-pin-2610=""  style="position:relative;width:32px;height:32px;transform-origin:50% 50%;">/);
  assert.match(h, /data-disc-2610="" style="position:absolute;inset:0;border-radius:50%;background:#255BE0;box-shadow:0 0 0 2\.5px #fff,0 2px 5px 2px rgba\(72,33,23,\.32\);"/);
  assert.match(h, /left:6\.5px;top:6\.5px;width:19px;height:19px;"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="#fff" stroke-width="2\.2"/);
  assert.match(h, /data-ground-2610="" style="position:absolute;left:7px;top:29px;width:18px;height:6px/);
  assert.doesNotMatch(h, /data-(chips|price-bubble|boost|follow|friend|wave|rocket|heart|crown|available|live|online|verified|seltail)-2610/);
});

ok("multi-rôle : camembert dans le disque, icône « animaux », mini-pastilles 12 px (écart 3, haut à 27) pour chaque rôle", () => {
  const h = m.profilePinHtml2610({ roles: ["sitter", "walker"] });
  assert.match(h, /data-disc-2610="" style="position:absolute;inset:0;border-radius:50%;overflow:hidden;/);
  assert.equal((h.match(/<path d="M 16 16 L /g) || []).length, 2);
  assert.match(h, /data-chips-2610="" style="position:absolute;left:50%;top:27px;transform:translateX\(-50%\);display:flex;gap:3px;"/);
  assert.equal((h.match(/width:12px;height:12px;border-radius:50%;background:#(255BE0|058547)/g) || []).length, 2);
  const h3 = m.profilePinHtml2610({ roles: ["owner", "sitter", "walker"] });
  assert.equal((h3.match(/<path d="M 16 16 L /g) || []).length, 3);
  assert.equal((h3.match(/width:12px;height:12px;border-radius:50%;background:#(E53715|255BE0|058547)/g) || []).length, 3);
});

ok("couronne 667 : 16 px or haut-droite (-7,5/-7,5), point direct 7 px bas-droite (-1/-1) pulsé 1,8 s", () => {
  const h = m.profilePinHtml2610({ roles: ["owner"], premium: true, live: true });
  assert.match(h, /data-crown-2610="" style="[^"]*right:-7\.5px;top:-7\.5px;width:16px;height:16px;background:#FFC83D/);
  assert.match(h, /data-live-2610="" style="position:absolute;right:-1px;bottom:-1px;width:7px;height:7px;border-radius:50%;background:#F85F1B;[^"]*animation:hps2610-pulse 1\.8s/);
});

ok("point « disponible aujourd'hui » : 8 px #21C162 bas-gauche, UNIQUEMENT si availableDot === true et rôle gardien/promeneur", () => {
  const on = m.profilePinHtml2610({ roles: ["sitter"], availableDot: true });
  assert.match(on, /data-available-2610="" style="position:absolute;left:-1px;bottom:-1px;width:8px;height:8px;border-radius:50%;background:#21C162;box-shadow:0 0 0 1\.5px #fff;"/);
  assert.match(m.profilePinHtml2610({ roles: ["walker"], availableDot: true }), /data-available-2610/);
  // champ absent (ancien serveur), false, ou valeur « vraie » qui n'est pas true : pas de point
  for (const v of [undefined, null, false, 1, "true"]) assert.doesNotMatch(m.profilePinHtml2610({ roles: ["sitter"], availableDot: v }), /data-available-2610/);
  // jamais sur un propriétaire seul
  assert.doesNotMatch(m.profilePinHtml2610({ roles: ["owner"], availableDot: true }), /data-available-2610/);
  // multi-rôle avec un rôle prestataire : point remonté au-dessus des mini-pastilles
  assert.match(m.profilePinHtml2610({ roles: ["owner", "walker"], availableDot: true }), /data-available-2610="" style="position:absolute;left:-3px;bottom:9px/);
});

ok("bulle de prix : RIEN tant que la pastille n'est pas sélectionnée ; sélection = ×1,18 + pointe 9 px + bulle à 38 px", () => {
  const prices = [{ role: "sitter", amount: "20 €", unit: "/jour" }];
  const off = m.profilePinHtml2610({ roles: ["sitter"], prices });
  assert.doesNotMatch(off, /data-price-bubble-2610/); assert.doesNotMatch(off, /data-seltail-2610/);
  const h = m.profilePinHtml2610({ roles: ["sitter"], prices, selected: true });
  assert.match(h, /data-selected-2610=""/);
  assert.match(h, /transform:scale\(1\.18\)/);
  assert.match(h, /data-seltail-2610="" style="position:absolute;left:11\.5px;top:25\.5px;width:9px;height:9px;border-radius:2px;background:#255BE0;transform:rotate\(45deg\)/);
  // pointe de la bulle à 21 px au-dessus du centre : 16 + 21 + 1 (demi-diagonale rognée) = 38 depuis le bas
  assert.equal(m.BUBBLE_BOTTOM_2610, 38);
  assert.match(h, /data-price-bubble-2610="" style="position:absolute;left:50%;bottom:38px/);
  // multi-rôle sélectionné : pas de pointe de sélection (les mini-pastilles occupent le bas)
  assert.doesNotMatch(m.profilePinHtml2610({ roles: ["sitter", "walker"], selected: true }), /data-seltail-2610/);
});

ok("bulle v2 : pilule CLAIRE 28 px, pastille d'icône 20 en dégradé, 13/800 + 9,5/600, séparateur 1×14, pointe 11 px, note 16 px", () => {
  const h = m.priceBubbleHtml2610([{ role: "sitter", amount: "20 €", unit: "/jour" }, { role: "walker", amount: "12 €", unit: "/balade" }], 30, { rating: "4.8" });
  assert.match(h, /data-bubble-2610="" style="position:relative;z-index:1;display:flex;align-items:center;height:28px;padding:0 4px;border-radius:999px;background:#FFFFFF;box-shadow:inset 0 0 0 1px rgba\(106,29,4,\.07\);"/);
  assert.match(h, /width:20px;height:20px;border-radius:50%;background:linear-gradient\(135deg,#468CFF,#255BE0\)/);
  assert.match(h, /width:20px;height:20px;border-radius:50%;background:linear-gradient\(135deg,#10AB63,#058547\)/);
  assert.match(h, /font-size:13px;font-weight:800;color:#210702/);
  assert.match(h, /font-size:9\.5px;font-weight:600;color:#7C4833/);
  assert.equal((h.match(/data-bubble-sep-2610/g) || []).length, 1);
  assert.match(h, /data-tail-2610="" style="[^"]*width:11px;height:11px;border-radius:3px;background:#FFFFFF;transform:rotate\(45deg\);margin-top:-5\.5px;"/);
  assert.match(h, /data-bubble-rating-2610="" style="[^"]*height:16px;[^"]*background:#FFA721/);
  assert.match(h, /color:#452300;">4\.8</);
  assert.match(h, /bottom:30px/);
  // la passe de collision décale la pilule par `translate` : elle ne porte ni translate ni animation
  const pill = h.match(/data-bubble-2610="" style="([^"]*)"/)[1];
  assert.doesNotMatch(pill, /translate|animation/);
  // sans note : pas de pastille de note ; sombre : fond #250903, texte #FFEDE0
  const d = m.priceBubbleHtml2610([{ role: "owner", amount: "30 €", unit: "" }], 39, { dark: true });
  assert.doesNotMatch(d, /data-bubble-rating-2610/);
  assert.match(d, /background:#250903/); assert.match(d, /color:#FFEDE0/);
  assert.doesNotMatch(d, /hps2610-bub/); // pas d'apparition animée sans `pop`
  assert.match(m.priceBubbleHtml2610([{ role: "owner", amount: "30 €", unit: "" }], 39, { pop: true }), /animation:hps2610-bub \.28s/);
});

ok("groupe : 32 px, fond blanc (sombre #250903), anneau 3,3 partagé par rôle, nombre 13/800 ; « dès X » masqué par défaut", () => {
  const h = m.clusterHtml2610({ counts: { sitter: 5, owner: 5, walker: 4 }, total: 14 });
  assert.match(h, /data-cluster-2610=""  style="position:relative;width:32px;height:32px;"/);
  assert.match(h, /background:#FFFFFF;box-shadow:0 0 0 \.5px rgba\(106,29,4,\.25\),0 1px 3px rgba\(106,29,4,\.35\)/);
  assert.equal((h.match(/stroke-width="3\.3"/g) || []).length, 3);
  assert.match(h, /font:800 13px/);
  assert.doesNotMatch(h, /data-cluster-from-2610/);
  // un seul rôle : anneau plein (un cercle), pas d'arc
  const one = m.clusterHtml2610({ counts: { walker: 3 }, total: 3 });
  assert.equal((one.match(/stroke-width="3\.3"/g) || []).length, 1);
  const d = m.clusterHtml2610({ counts: { sitter: 1 }, total: 2, dark: true, fromLabel: { from: "dès", amount: "25 €/jour", role: "sitter" } });
  assert.match(d, /background:#250903/);
  assert.match(d, /color:#FFEDE0/);
  assert.match(d, /data-cluster-open-2610/);
  assert.match(d, /data-cluster-from-2610="" style="position:absolute;left:50%;top:37px;[^"]*height:24px/);
});

ok("halos v2 : UN seul (PawBoost > PawFollow > ami), 43 px bord 2 px, fusée 13 / onde violette / cœur 15 ; couronne toujours en plus", () => {
  const b = m.profilePinHtml2610({ roles: ["walker"], boosted: true, pawFollow: true, friend: true, premium: true });
  assert.match(b, /data-boost-2610="" style="position:absolute;left:-5\.5px;top:-5\.5px;width:43px;height:43px;[^"]*border:2px solid #215DEB;background:rgba\(33,93,235,\.22\);box-shadow:0 0 9px 1px rgba\(33,93,235,\.75\);/);
  assert.match(b, /data-rocket-2610="" style="[^"]*left:-5px;top:-5px;width:13px;height:13px;background:#215DEB/);
  assert.doesNotMatch(b, /data-(follow|friend|wave|heart)-2610/);
  assert.match(b, /data-crown-2610/);
  const f = m.profilePinHtml2610({ roles: ["walker"], pawFollow: true, friend: true });
  assert.match(f, /data-follow-2610="" style="[^"]*border:2px solid #FC4076;background:rgba\(252,64,118,\.22\)/);
  assert.match(f, /data-wave-2610="" style="[^"]*border:2px solid #FC4076;animation:hps2610-wave 1\.8s ease-out infinite;"/);
  assert.doesNotMatch(f, /data-(boost|friend|rocket|heart)-2610/);
  const a = m.profilePinHtml2610({ roles: ["sitter"], friend: true });
  assert.match(a, /data-friend-2610="" style="[^"]*border:2px solid #FF86A9;background:rgba\(255,134,169,\.22\)/);
  assert.match(a, /data-heart-2610="" style="[^"]*left:-6px;top:-6px;width:15px;height:15px;background:linear-gradient\(135deg,#FC4076,#E02F68\)/);
});

ok("signes du site gardés (667) : rosette « identité vérifiée » 17 px bas-droite, point en ligne au milieu du bord droit, le direct passe devant", () => {
  const h = m.profilePinHtml2610({ roles: ["sitter"], verified: true, online: true });
  assert.match(h, /data-verified-2610="" style="[^"]*right:-7px;bottom:-7px;width:17px;height:17px;background:#fff;[^"]*"><svg[^>]*><path d="M3\.85[^"]*" fill="#0973EB"/);
  assert.match(h, /data-online-2610="" style="position:absolute;right:-4px;top:12\.5px;width:7px;height:7px;border-radius:50%;background:#078A3C/);
  assert.match(m.profilePinHtml2610({ roles: ["sitter"], online: true }), /data-online-2610="" style="position:absolute;right:-1px;bottom:-1px;width:7px;height:7px;border-radius:50%;background:#078A3C/);
  assert.match(m.profilePinHtml2610({ roles: ["sitter"], online: false }), /data-online-2610="" style="[^"]*background:#C63809/);
  const d = m.profilePinHtml2610({ roles: ["sitter"], live: true, online: true });
  assert.match(d, /data-live-2610/); assert.doesNotMatch(d, /data-online-2610/);
  // multi-rôle : la coche passe en haut au centre, les points remontent au-dessus des mini-pastilles
  assert.match(m.profilePinHtml2610({ roles: ["sitter", "walker"], verified: true }), /data-verified-2610="" style="[^"]*left:7\.5px;top:-9px/);
  assert.match(m.profilePinHtml2610({ roles: ["sitter", "walker"], online: true }), /data-online-2610="" style="position:absolute;right:-3px;bottom:9px/);
});

ok("clair / sombre : surfaces de la maquette ; « réduire les animations » coupe l'onde et les animations", () => {
  assert.deepEqual(m.surface2610(false), { bg: "#FFFFFF", ink: "#210702", muted: "#7C4833", line: "rgba(106,29,4,.07)", sep: "rgba(106,29,4,.14)" });
  assert.deepEqual(m.surface2610(true), { bg: "#250903", ink: "#FFEDE0", muted: "#FE9152", line: "rgba(255,255,255,.22)", sep: "rgba(255,255,255,.18)" });
  const css = m.PAWMAP_2610_CSS;
  const rm = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.ok(rm.length > 40);
  assert.match(rm, /\[data-pin-2610\], \[data-price-bubble-2610\], \[data-live-2610\], \[data-boost-2610\] \{ animation:none !important; \}/);
  assert.match(rm, /\[data-wave-2610\] \{ display:none !important; \}/);
  // le nom du rebond que la passe de collision écoute n'a pas changé
  assert.match(css, /@keyframes hps2610-pop/);
});

ok("splitPrice : « 20 €/jour » → « 20 € » + « /jour » ; « $40/day » ; sans unité = tout en montant", () => {
  assert.deepEqual(m.splitPrice2610("20 €/jour"), { amount: "20 €", unit: "/jour" });
  assert.deepEqual(m.splitPrice2610("$40/day"), { amount: "$40", unit: "/day" });
  assert.deepEqual(m.splitPrice2610("100 €"), { amount: "100 €", unit: "" });
});

ok("visiblePrices : propriétaire (et visiteur) → gardiens + promeneurs ; gardien/promeneur → propriétaires seulement", () => {
  const prices = [{ role: "owner", amount: "12 €", unit: "/jour" }, { role: "sitter", amount: "25 €", unit: "/jour" }, { role: "walker", amount: "10 €", unit: "/balade" }];
  const all = ["owner", "sitter", "walker"];
  assert.deepEqual(m.visiblePrices2610("owner", all, prices).map((p) => p.role), ["sitter", "walker"]);
  assert.deepEqual(m.visiblePrices2610(null, all, prices).map((p) => p.role), ["sitter", "walker"]);
  assert.deepEqual(m.visiblePrices2610("sitter", all, prices).map((p) => p.role), ["owner"]);
  assert.deepEqual(m.visiblePrices2610("walker", all, prices).map((p) => p.role), ["owner"]);
  // jamais le prix d'un rôle que la personne n'a pas
  assert.deepEqual(m.visiblePrices2610("owner", ["sitter"], prices).map((p) => p.role), ["sitter"]);
});

ok("éclatement : 6 sur un cercle de 72, le reste sur 132 (×0,95 en hauteur), départ en haut", () => {
  const p = m.spiderfy2610(14);
  assert.equal(p.length, 14);
  for (let i = 0; i < 6; i++) assert.ok(Math.abs(Math.hypot(p[i].x, p[i].y) - 72) < 0.2);
  assert.ok(Math.abs(p[0].x) < 0.01 && Math.abs(p[0].y + 72) < 0.01);
  for (let i = 6; i < 14; i++) assert.ok(Math.abs(Math.hypot(p[i].x, p[i].y / 0.95) - 132) < 0.3);
});

ok("éclatement sans chevauchement jusqu'à SPIDER_MAX (ronds de 50 px)", () => {
  for (let n = 2; n <= m.SPIDER_MAX_2610; n++) {
    const p = m.spiderfy2610(n);
    let min = Infinity;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) min = Math.min(min, Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y));
    // rond du groupe (48) au centre : écart avec le 1er cercle
    for (const q of p) assert.ok(Math.hypot(q.x, q.y) - 25 - 24 > 0, `n=${n} touche le groupe`);
    assert.ok(min >= 50, `n=${n} : écart minimal ${min.toFixed(1)} px < 50`);
  }
});

ok("passe de mise en page : le rond sélectionné (pinned) n'est ni déplacé ni masqué, les autres s'écartent", () => {
  const view = { l: 0, t: 0, r: 400, b: 800 };
  const sel = { id: "member:sel", layer: "member", rect: { l: 100, t: 300, r: 260, b: 380 }, anchor: { x: 180, y: 355 }, pinned: true };
  const other = { id: "member:a", layer: "member", rect: { l: 150, t: 320, r: 200, b: 370 }, anchor: { x: 175, y: 345 } };
  const r = edge.resolveEdges622([other, sel], view, []);
  assert.ok(!r.shifts.has("member:sel") && !r.hidden.has("member:sel"));
  // 26/10 : un rond ne s'écarte plus loin — il glisse de ≤ 12 px, sinon il est replié puis effacé (2e passage).
  assert.ok(r.shifts.has("member:a") || r.hidden.has("member:a") || r.unplaced.has("member:a"));
});

ok("passe : un rond sélectionné dont la pointe est HORS de la carte est masqué (pas de bulle orpheline au bord)", () => {
  const view = { l: 0, t: 0, r: 400, b: 800 };
  const sel = { id: "member:sel", layer: "member", rect: { l: -300, t: 300, r: -140, b: 380 }, anchor: { x: -220, y: 355 }, pinned: true };
  assert.ok(edge.resolveEdges622([sel], view, []).hidden.has("member:sel"));
});

ok("anti-clignotement : rebond une seule fois par sélection, même dessin = même objet icône", () => {
  assert.equal(m.popOnce2610("a", true, 1000), true);
  assert.equal(m.popOnce2610("a", true, 1200), true); // encore dans les 0,35 s du rebond
  assert.equal(m.popOnce2610("a", true, 2000), false); // redessiné plus tard : net, sans rebond
  assert.equal(m.popOnce2610("a", false, 2100), false);
  assert.equal(m.popOnce2610("a", true, 3000), true); // nouvelle sélection : rebond
  assert.doesNotMatch(m.profilePinHtml2610({ roles: ["sitter"], selected: true, pop: false }), /hps2610-pop/);
  assert.match(m.profilePinHtml2610({ roles: ["sitter"], selected: true, pop: false }), /transform:scale\(1.18\)/);
  let made = 0; const a = m.cachedIcon2610("k1", () => ({ id: ++made })); const b = m.cachedIcon2610("k1", () => ({ id: ++made }));
  assert.equal(a, b); assert.equal(made, 1);
});

ok("regroupement ancré : chaque groupe sur une VRAIE position (jamais en mer), aucune paire à moins de 56 px", () => {
  // Deux côtes d'une baie : 3 membres à l'ouest, 3 à l'est, la moyenne tombe au milieu (en mer).
  const P = (x, y) => ({ x, y });
  const west = [P(0, 0), P(4, 10), P(2, 20)], east = [P(40, 0), P(44, 12), P(42, 22)];
  const out = m.mergeAnchored2610([west, east], (p) => p, 56);
  assert.equal(out.length, 1); // fusionnés (moins de 56 px) au lieu d'être écartés
  const g = out[0];
  assert.ok([...west, ...east].includes(g.anchor)); // posé sur un membre réel, pas sur la moyenne (21, 11)
  // Grille de 200 points aléatoires : aucune paire de positions affichées à moins de 56 px.
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pts = Array.from({ length: 200 }, () => P(rnd() * 1200, rnd() * 800));
  const res = m.mergeAnchored2610(pts.map((p) => [p]), (p) => p, 56);
  assert.equal(res.reduce((s, r) => s + r.items.length, 0), 200);
  for (let i = 0; i < res.length; i++) for (let j = i + 1; j < res.length; j++) {
    const a = res[i].anchor, b = res[j].anchor;
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 56, "deux ronds à moins de 56 px");
  }
  for (const r of res) assert.ok(r.items.includes(r.anchor));
});

ok("passe : un rond de personne / un groupe glisse de 12 px au plus (sinon il reste ou s'efface), une demande s'écarte", () => {
  const view = { l: 0, t: 0, r: 400, b: 800 };
  const a = { id: "member:a", layer: "member", rect: { l: 100, t: 100, r: 150, b: 150 }, anchor: { x: 125, y: 125 } };
  const b = { id: "mgroup:b", layer: "mgroup", rect: { l: 120, t: 100, r: 170, b: 150 }, anchor: { x: 145, y: 125 } };
  const q = { id: "request:q", layer: "request", rect: { l: 110, t: 110, r: 200, b: 140 }, anchor: { x: 155, y: 140 } };
  const r = edge.resolveEdges622([a, b, q], view, []);
  for (const [id, s] of r.shifts) if (!id.startsWith("request")) assert.ok(Math.hypot(s.dx, s.dy) <= 12, id + " glisse trop");
  assert.ok(r.shifts.has("request:q") || r.hidden.has("request:q"));
  // rond au bord : pas de grand glissement vers l'intérieur
  const e = { id: "member:e", layer: "member", rect: { l: -30, t: 300, r: 20, b: 350 }, anchor: { x: 5, y: 325 } };
  const r2 = edge.resolveEdges622([e], view, []);
  const s2 = r2.shifts.get("member:e");
  assert.ok(!s2 || Math.hypot(s2.dx, s2.dy) <= 12);
});

// 1011 — ami : même dessin que l'app (pastille + halo fuchsia + cœur), légende possible au-dessus.
ok("ami : halo fuchsia + cœur, pas de fusée", () => {
  const h = m.profilePinHtml2610({ roles: ["sitter", "walker"], friend: true });
  assert.ok(h.includes("data-friend-2610"), "halo ami");
  assert.ok(h.includes("data-heart-2610"), "cœur");
  assert.ok(!h.includes("data-rocket-2610"), "pas de fusée");
});
ok("ami boosté : le halo boost garde la priorité, pas de cœur", () => {
  const h = m.profilePinHtml2610({ roles: ["sitter"], friend: true, boosted: true });
  assert.ok(h.includes("data-boost-2610"), "halo boost");
  assert.ok(h.includes("data-rocket-2610"), "fusée");
  assert.ok(!h.includes("data-heart-2610"), "pas de cœur");
  assert.ok(!h.includes("data-friend-2610"), "pas de halo ami");
});
ok("non-ami : ni halo ami ni cœur", () => {
  const h = m.profilePinHtml2610({ roles: ["walker"] });
  assert.ok(!h.includes("data-friend-2610") && !h.includes("data-heart-2610"));
});
ok("légende au-dessus : posée par le bas (S + 8), jamais par le haut", () => {
  const h = m.profilePinHtml2610({ roles: ["sitter"], friend: true, caption: "vu il y a 5 min", captionAbove: true });
  const cap = h.match(/<span data-pin-extra=""[^>]*>vu il y a 5 min<\/span>/)?.[0] || "";
  assert.ok(cap, "légende présente");
  assert.ok(cap.includes(`bottom:${m.PIN_2610 + 8}px`), "bottom S+8");
  assert.ok(!/[;"]top:/.test(cap), "pas de top");
});
ok("légende par défaut : toujours sous le rond (inchangé)", () => {
  const h = m.profilePinHtml2610({ roles: ["sitter"], caption: "Léa" });
  const cap = h.match(/<span data-pin-extra=""[^>]*>Léa<\/span>/)?.[0] || "";
  assert.ok(cap.includes(`top:${m.PIN_2610 + 6}px`), "top S+6");
  assert.ok(!cap.includes("bottom:"), "pas de bottom");
});

console.log(`\n${n}/${n} tests OK`);
