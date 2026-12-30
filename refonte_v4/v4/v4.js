// ADA 21/12/2026 — refonte admin V4 (ordre de Daniel), LOT 1 : composants communs + section Pilotage.
// Couche ISOLÉE : aucun appel existant n'est changé, aucune page retirée. Désactivable sans redéploiement :
// ?v4=0 dans l'adresse (ou localStorage adminV4 = '0') → rendu d'avant ; ?v4=1 la rallume.
// Règles : jamais « 0 » à la place d'une donnée inconnue (→ « Inconnu » / « À vérifier ») ; portée, devise et
// fraîcheur écrites sous chaque indicateur ; lecture seule (aucune action d'argent ajoutée ici).
(function () {
  'use strict';
  var qs = location.search || '';
  try { if (/[?&]v4=1\b/.test(qs)) localStorage.removeItem('adminV4'); if (/[?&]v4=0\b/.test(qs)) localStorage.setItem('adminV4', '0'); } catch (_) { /* privé */ }
  var off = false; try { off = localStorage.getItem('adminV4') === '0'; } catch (_) { off = false; }
  if (off) { window.V4 = { off: true }; return; }
  document.body.classList.add('v4');
  var V4 = window.V4 = { off: false, page: '', at: {}, err: {}, denied: {}, ready: false, popping: false, groups: [], sel: {}, timers: {}, cache: {} };
  var TZ = 'Europe/Paris';
  function E(s) { return escapeHtml(String(s == null ? '' : s)); }
  function D(v) { return '<span data-no-i18n>' + E(v) + '</span>'; }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function loc() { try { return adminLocale(); } catch (_) { return 'fr-FR'; } }
  function hhmm(t) { return new Date(t).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', timeZone: TZ }); }
  function money(v, cur) {
    if (v === null || v === undefined || !isFinite(Number(v))) return null;
    try { return Number(v).toLocaleString(loc(), { style: 'currency', currency: cur || 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    catch (_) { return Number(v).toFixed(2) + ' ' + (cur || ''); }
  }
  function num(v) { return (v === null || v === undefined || !isFinite(Number(v))) ? null : Number(v).toLocaleString(loc()); }

  // ── Plan du menu : 8 sections (01-PAGES.md), ordre de Daniel du 18/12 en tête (Pilotage) ─────────────
  var ICON = {
    pilotage: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    membres: 'M16 21v-2a6 6 0 0 0-12 0v2 M14 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0 M18 4q6 4 0 8M18 15q4 1 4 6',
    prestations: 'M3 5h18v16H3zM7 3v5M17 3v5M3 11h18M8 16l2 2 5-5',
    finances: 'M3 6l15-3v4M3 7h18v14H3zM21 12h-6v4h6',
    carte: 'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
    croissance: 'M3 20h18M4 16l6-6 4 3 7-9M15 4h6v6',
    moderation: 'M12 2l9 4v6q0 6-9 10Q3 18 3 12V6zM8 12l3 3 5-6',
    reglages: 'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M9 15v6',
    autres: 'M4 6h16M4 12h16M4 18h10'
  };
  var GROUPS = [
    ['pilotage', 'Pilotage', ['dashboard', 'requests1610', 'rdv667', 'owners', 'chat', 'msg2712', 'payouts', 'reviews', 'ownerwhy', 'perf2512', 'queue']],
    ['membres', 'Membres', ['activity', 'deletions', 'blocked', 'identity', 'pets']],
    ['prestations', 'Prestations', ['bookings', 'handovers', 'annonces']],
    ['finances', 'Finances', ['payments', 'wallets', '@withdrawals', 'iban', 'boosts', 'pawfollow', 'pawpremium', 'invoices', 'accounting']],
    ['carte', 'Carte et communauté', ['pawmap', 'reportstats', 'pawspot', 'pawpoints', 'loyalty', 'announcements']],
    ['croissance', 'Croissance', ['traffic', 'promotions', 'pricing']],
    ['moderation', 'Modération et support', ['reports', 'disputes', 'bugs', 'applog', 'moderation', 'filtre']],
    ['reglages', 'Réglages', ['services', 'terms', 'privacy']]
  ];
  var Q = {
    dashboard: 'Que dois-je surveiller aujourd\'hui ?', requests1610: 'À quelle étape chaque demande s\'arrête-t-elle ?',
    rdv667: 'Qui doit confirmer la rencontre gratuite ?', msg2712: 'À qui veux-tu écrire, à cette personne seule ?', owners: 'Qui vient de rejoindre HoPetSit ?',
    chat: 'Quelles conversations demandent une intervention ?', payouts: 'Quelle somme revient à HoPetSit après les frais connus ?',
    reviews: 'Quels avis influencent le classement ?', ownerwhy: 'Pourquoi la réservation n\'a-t-elle pas abouti ?',
    perf2512: 'Où perd-on les propriétaires, et que rapporte la publicité ?',
    queue: 'Quels problèmes ont besoin de mon intervention ?', activity: 'Quand chaque membre est-il revenu ?',
    deletions: 'Quels comptes ont quitté le service ?', blocked: 'Quels blocages restent actifs ?',
    identity: 'Quelles vérifications sont encore en attente ?', pets: 'À quel propriétaire et à quelle prestation est lié l\'animal ?',
    bookings: 'Où en est chaque prestation ?', handovers: 'Qui doit encore confirmer le retour ?',
    annonces: 'Quelles annonces demandent une décision ?', payments: 'Pour chaque paiement : le client, le prestataire et ta commission.',
    wallets: 'Combien appartient encore aux prestataires ?', iban: 'Quels comptes ou virements manuels faut-il vérifier ?',
    boosts: 'Quelles ventes ont réellement été réglées ?', pawfollow: 'Qui dispose du suivi et jusqu\'à quand ?',
    pawpremium: 'Quels droits Premium arrivent à échéance ?', invoices: 'Quel document correspond à quelle transaction ?',
    accounting: 'Le solde réglé couvre-t-il les sommes réservées ?', pawmap: 'Quels profils sont visibles par zone ?',
    reportstats: 'Où se concentrent les anomalies ?', pawspot: 'Quels lieux ont besoin d\'une mise à jour ?',
    pawpoints: 'Quels cadeaux restent à expédier ?', loyalty: 'Quels avantages sont disponibles ?',
    announcements: 'Quelle audience recevra le message ?', traffic: 'Quelles sources génèrent des réservations ?',
    promotions: 'Quels codes sont utilisés et par qui ?', pricing: 'Quelle version et quelle grille sont actives ?',
    reports: 'Qui doit examiner le signalement ?', disputes: 'Quel montant est bloqué et pourquoi ?',
    bugs: 'Quels incidents gênent la réservation ?', applog: 'Que s\'est-il passé juste avant l\'incident ?',
    moderation: 'Quel compte faut-il examiner ?', filtre: 'Quelles règles déclenchent un contrôle ?',
    services: 'Quels services sont ouverts par rôle ?', terms: 'Quelle version est publiée dans chaque langue ?',
    privacy: 'Quelle politique est en vigueur ?', sitters: 'Les gardiens inscrits.', walkers: 'Les promeneurs inscrits.'
  };
  // Liens profonds : les identifiants réels priment (#payouts, #payments, #wallets, #iban…) ; les clés du
  // prototype V4 (Apercu.html#income…) mènent à la page réelle ; #withdrawals = sous-onglet des retraits.
  var ALIAS = { requests: 'requests1610', meetings: 'rdv667', members: 'owners', income: 'payouts', why: 'ownerwhy', todo: 'queue',
    last: 'activity', departures: 'deletions', shop: 'boosts', follow: 'pawfollow', premium: 'pawpremium', books: 'accounting',
    map: 'pawmap', mapreports: 'reportstats', spots: 'pawspot', points: 'pawpoints', broadcast: 'announcements',
    promos: 'promotions', versions: 'pricing', logs: 'applog', accounts: 'moderation', words: 'filtre' };
  var VIRTUAL = { withdrawals: { title: 'Retraits des prestataires', q: 'Quels virements ont vraiment atteint leur destination ?', group: 'finances' } };
  function pageFromHash(h) {
    var k = String(h || '').replace(/^#(page-)?/, '').split('?')[0];
    if (!k) return '';
    if (document.getElementById('page-' + k)) return k;
    if (VIRTUAL[k]) return k;
    if (ALIAS[k] && document.getElementById('page-' + ALIAS[k])) return ALIAS[k];
    return '';
  }
  // Ouvre une page réelle ou virtuelle.
  function go(name) {
    if (name === 'withdrawals') {
      V4.virtual = 'withdrawals';
      showPage('payments');
      try { if (typeof pp0812Tab === 'function') pp0812Tab('withdrawals'); } catch (_) { /* onglet absent */ }
      setTimeout(function () { var el = document.getElementById('provider-withdrawals-wrap'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); }, 500);
      return;
    }
    showPage(name);
  }
  V4.go = go;
  window.v4Go = go;

  // ── Menu latéral ──────────────────────────────────────────────────────────
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[k] + '"/></svg>'; }
  function openSet() { try { return JSON.parse(localStorage.getItem('v4NavOpen') || '[]'); } catch (_) { return []; } }
  function saveOpen() { try { localStorage.setItem('v4NavOpen', JSON.stringify(V4.groups.filter(function (g) { return g.el.classList.contains('open'); }).map(function (g) { return g.key; }))); } catch (_) { /* privé */ } }
  function buildNav() {
    var nav = document.getElementById('admin-sidebar');
    if (!nav || nav.getAttribute('data-v4') === '1') return;
    nav.setAttribute('data-v4', '1');
    var filter = document.getElementById('nav-filter');
    var brand = document.createElement('div');
    brand.className = 'v4-brand';
    brand.innerHTML = '<div><img src="/admin-assets/logo.png" alt="HoPetSit" style="height:38px;width:auto;display:block" onerror="this.style.display=\'none\'"><div class="v4-brand-k"><span>Administration</span></div></div>'
      + '<button type="button" class="v4-mini-btn" onclick="V4.mini()" aria-label="Replier le menu" title="Replier ou déplier le menu">‹</button>';
    nav.insertBefore(brand, nav.firstChild);
    if (filter) { filter.setAttribute('placeholder', 'Rechercher une page…'); filter.setAttribute('aria-label', 'Rechercher une page'); }
    var items = {};
    Array.prototype.forEach.call(nav.querySelectorAll('.nav-item[data-page]'), function (n) { items[n.getAttribute('data-page')] = n; });
    var anchor = document.createElement('div'); anchor.className = 'v4-groups';
    nav.appendChild(anchor);
    var opened = openSet();
    function mkGroup(key, label) {
      var g = document.createElement('div'); g.className = 'v4-grp'; g.setAttribute('data-g', key);
      var bid = 'v4g-' + key;
      g.innerHTML = '<button type="button" class="v4-grp-h" aria-expanded="false" aria-controls="' + bid + '">' + svg(key) + '<span>' + E(label) + '</span><span class="v4-sign" aria-hidden="true">+</span></button><div class="v4-grp-b" id="' + bid + '"></div>';
      anchor.appendChild(g);
      var rec = { key: key, label: label, el: g, body: g.querySelector('.v4-grp-b'), items: [] };
      g.querySelector('.v4-grp-h').addEventListener('click', function () { toggleGroup(rec); });
      if (opened.indexOf(key) >= 0) setOpen(rec, true);
      V4.groups.push(rec);
      return rec;
    }
    GROUPS.forEach(function (def) {
      var rec = mkGroup(def[0], def[1]);
      def[2].forEach(function (p) {
        var it;
        if (p.charAt(0) === '@') {
          var k = p.slice(1);
          it = document.createElement('div');
          it.className = 'nav-item'; it.setAttribute('data-v4-go', k); it.setAttribute('role', 'link'); it.setAttribute('tabindex', '0');
          it.innerHTML = '<span class="nav-icon">🏧</span> <span>' + E(VIRTUAL[k].title) + '</span>';
          it.addEventListener('click', function () { go(k); });
        } else { it = items[p]; delete items[p]; }
        if (!it) return;
        rec.body.appendChild(it); rec.items.push(it);
      });
    });
    var rest = Object.keys(items);
    if (rest.length) { // filet de sécurité : toute page oubliée reste accessible
      var r = mkGroup('autres', 'Autres pages');
      rest.forEach(function (p) { r.body.appendChild(items[p]); r.items.push(items[p]); });
    }
    var foot = document.createElement('div'); foot.className = 'v4-side-foot';
    foot.innerHTML = '<span>HoPetSit</span> / <span data-no-i18n>' + E((document.querySelector('header .header-badge[title="Build version"]') || {}).textContent || '') + '</span>';
    nav.appendChild(foot);
    Array.prototype.forEach.call(nav.querySelectorAll('.nav-item'), function (it) {
      if (!it.hasAttribute('tabindex')) it.setAttribute('tabindex', '0');
      if (!it.hasAttribute('role')) it.setAttribute('role', 'link');
      it.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); it.click(); } });
    });
    try { if (localStorage.getItem('v4Mini') === '1') document.body.classList.add('v4-mini'); } catch (_) { /* privé */ }
    var logo = document.querySelector('header .header-logo');
    if (logo && !logo.querySelector('img')) logo.innerHTML = '<img src="/admin-assets/logo.png" alt="HoPetSit" onerror="this.replaceWith(document.createTextNode(\'HoPetSit\'))">';
  }
  function setOpen(rec, on) {
    rec.el.classList.toggle('open', !!on);
    var b = rec.el.querySelector('.v4-grp-h'); if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
    var s = rec.el.querySelector('.v4-sign'); if (s) s.textContent = on ? '−' : '+';
  }
  function toggleGroup(rec) {
    if (document.body.classList.contains('v4-mini')) { V4.mini(false); setOpen(rec, true); saveOpen(); return; }
    setOpen(rec, !rec.el.classList.contains('open')); saveOpen();
  }
  V4.mini = function (want) {
    var on = want == null ? !document.body.classList.contains('v4-mini') : !!want;
    document.body.classList.toggle('v4-mini', on);
    try { localStorage.setItem('v4Mini', on ? '1' : '0'); } catch (_) { /* privé */ }
  };
  function groupOf(name) {
    var k = VIRTUAL[name] ? VIRTUAL[name].group : '';
    if (!k) for (var i = 0; i < V4.groups.length; i++) if (V4.groups[i].items.some(function (it) { return it.getAttribute('data-page') === name; })) { k = V4.groups[i].key; break; }
    if (!k && (name === 'sitters' || name === 'walkers')) k = 'pilotage';
    for (var j = 0; j < V4.groups.length; j++) if (V4.groups[j].key === k) return V4.groups[j];
    return null;
  }
  // Recherche de page : sans accents, ouvre les sections qui contiennent un résultat.
  window.filterNav = function (q) {
    var n = norm(q);
    V4.groups.forEach(function (g) {
      var any = false;
      g.items.forEach(function (it) { var ok = !n || norm(it.textContent).indexOf(n) !== -1; it.style.display = ok ? '' : 'none'; any = any || ok; });
      g.el.style.display = any ? '' : 'none';
      if (n) setOpen(g, any);
    });
    if (!n) { var o = openSet(); V4.groups.forEach(function (g) { setOpen(g, o.indexOf(g.key) >= 0 || g.el.classList.contains('has-active')); }); }
  };

  // ── Fil d'Ariane, titre, question, fraîcheur, alertes, filtres actifs ──────
  function navLabel(name) {
    if (VIRTUAL[name]) return VIRTUAL[name].title;
    var nav = document.querySelector('.nav-item[data-page="' + name + '"]');
    if (!nav) return name === 'sitters' ? 'Gardiens' : name === 'walkers' ? 'Promeneurs' : name;
    return Array.prototype.filter.call(nav.childNodes, function (n) { return !(n.classList && (n.classList.contains('nav-count') || n.classList.contains('nav-icon'))); })
      .map(function (n) { return n.textContent; }).join(' ').replace(/\s+/g, ' ').replace(/💡/g, '').trim();
  }
  // ── 22/12/2026 (ADA, demande de Daniel) — pastille « N inscrits réels » à droite du titre du tableau de bord ──
  // Source UNIQUE : users.people (personnes) et users.total (profils) de GET /admin/stats, calculés par le serveur
  // (utils/userCounts.countUsers : comptes de test, adresses internes et robots de Google écartés). Rien n'est
  // recalculé ici. Tant que la lecture n'est pas arrivée, ou si elle échoue : pastille absente (jamais « 0 »).
  var STATS = '/admin/stats';
  var REG_TIP = 'Personnes uniques : une personne avec plusieurs profils compte une seule fois. Sans les comptes de test, les comptes internes ni les robots de Google.';
  V4.statsBusy = 0;
  function reg() {
    var el = document.getElementById('v4-reg'); if (!el) return;
    var c = V4.cache[STATS]; var u = c && c.d ? c.d.users : null;
    var n = u ? u.people : null;
    if (typeof n !== 'number' || !isFinite(n) || n < 0) { el.hidden = true; if (el.hasAttribute('data-h')) { el.innerHTML = ''; el.removeAttribute('data-h'); } return; }
    var tot = (typeof u.total === 'number' && isFinite(u.total) && u.total > 0) ? u.total : null;
    // Séparateur des milliers : l'espace fine du français est presque invisible dans cette police → espace insécable normale (« 1 064 »).
    var f = function (v) { return String(num(v)).replace(/[\u202f\u2009]/g, '\u00a0'); };
    var h = '<span class="v4-reg-in"><span class="v4-reg-n">'
      + (n === 0 ? '<span>Aucun inscrit réel</span>' : '<b data-no-i18n>' + E(f(n)) + '</b> <span>' + (n === 1 ? 'inscrit réel' : 'inscrits réels') + '</span>') + '</span>'
      + (tot === null ? '' : '<small>' + D(f(tot)) + ' <span>' + (tot === 1 ? 'profil' : 'profils') + '</span></small>') + '</span>';
    if (el.getAttribute('data-h') !== h) { el.innerHTML = h; el.setAttribute('data-h', h); }
    el.hidden = false;
  }
  // Filet de sécurité : le tableau de bord lit déjà /admin/stats à chaque affichage (loadDashboard). Si le titre est
  // affiché sans cette lecture (ni réponse en mémoire, ni lecture en cours), on la demande une fois, par la même route.
  function regEnsure() {
    clearTimeout(V4.timers.reg);
    if (!document.getElementById('v4-reg') || V4.cache[STATS] || typeof _api !== 'function') return;
    V4.timers.reg = setTimeout(function () {
      if (!document.getElementById('v4-reg') || V4.cache[STATS] || V4.statsBusy > 0) return;
      // Jamais avant la connexion (pas de jeton : la lecture renverrait 401 sur l'écran de connexion).
      try { if (!API_URL || !ADMIN_TOKEN) return; } catch (_) { return; }
      V4.statsBusy += 1;
      _api(STATS).then(function (r) { if (r && !V4.cache[STATS]) V4.cache[STATS] = { d: r, at: Date.now(), q: STATS }; reg(); }, function () { /* pastille absente : rien à la place */ })
        .then(function () { V4.statsBusy = Math.max(0, V4.statsBusy - 1); });
    }, 1500);
  }
  V4.reg = reg;

  V4.after = function (name) {
    var virt = V4.virtual && name === 'payments' ? V4.virtual : '';
    V4.virtual = '';
    var shown = virt || name;
    if (V4.page !== name) { V4.err[name] = []; V4.denied[name] = false; closeDrawer(true); }
    V4.page = name; V4.shown = shown;
    var g = groupOf(shown);
    V4.groups.forEach(function (x) { x.el.classList.toggle('has-active', x === g); });
    if (g) setOpen(g, true);
    Array.prototype.forEach.call(document.querySelectorAll('.nav-item[data-v4-go]'), function (it) { it.classList.toggle('active', it.getAttribute('data-v4-go') === shown); });
    if (virt) { var pn = document.querySelector('.nav-item[data-page="payments"]'); if (pn) pn.classList.remove('active'); }
    var crumb = document.getElementById('admin-crumb');
    if (crumb) {
      // 22/12 (ADA, demande de Daniel) — sur le tableau de bord, la pastille « N inscrits réels » suit le titre (remplie par reg()).
      var h1 = '<h1 class="v4-h1"><span>' + E(navLabel(shown)) + '</span></h1>';
      if (shown === 'dashboard') h1 = '<div class="v4-h1row">' + h1 + '<span class="v4-reg" id="v4-reg" hidden title="' + E(REG_TIP) + '"></span></div>';
      crumb.innerHTML = '<div class="v4-top"><div class="v4-path"><button type="button" onclick="V4.go(\'dashboard\')"><span>Admin</span></button><span aria-hidden="true">/</span><span>' + E(g ? g.label : 'Pilotage') + '</span></div>'
        + '<span class="v4-fresh" id="v4-fresh" aria-live="polite"></span></div>'
        + '<div class="v4-titlerow' + (shown === 'dashboard' ? ' has-reg' : '') + '"><div>' + h1 + '<p class="v4-q"><span>' + E(Q[shown] || '') + '</span></p></div>'
        + '<button type="button" class="v4-allpages" onclick="V4.index()"><span>Toutes les pages</span> ›</button></div>'
        + '<div class="v4-alerts" id="v4-alerts"></div><div class="v4-chips" id="v4-chips"></div>';
    }
    fresh(); alerts(); schedule(); reg(); regEnsure();
    try {
      if (V4.fin && name !== V4.lastFin) {
        if (name === 'payments') { V4.finLoad('payments'); V4.finLoad('withdrawals'); }
        else if (['wallets', 'boosts', 'accounting'].indexOf(name) >= 0) V4.finLoad(name);
      }
      if (name === 'perf2512' && V4.perfLoad && !(V4.perf.d && Date.now() - (V4.at.perf2512 || 0) < 60000)) V4.perfLoad();
      V4.lastFin = name;
    } catch (_) { /* affichage Finances facultatif */ }
    if (!V4.readyT) V4.readyT = setTimeout(function () { V4.ready = true; }, 800);
  };
  V4.hist = function (name) {
    var shown = V4.shown || name;
    var h = '#' + shown;
    if (V4.popping) { V4.popping = false; return; }
    if (location.hash === h) return;
    try { if (!V4.ready) history.replaceState({ v4: shown }, '', h); else history.pushState({ v4: shown }, '', h); } catch (_) { /* fichier local */ }
  };
  window.addEventListener('popstate', function () {
    if (V4.drawer) { closeDrawer(true); }
    var side = document.querySelector('.v4-side.open'); if (side) side.classList.remove('open');
    var name = pageFromHash(location.hash);
    if (!name) return;
    var cur = V4.shown || V4.page;
    if (name === cur) return;
    V4.popping = true;
    go(name);
    setTimeout(function () { V4.popping = false; restoreSel(); }, 50);
  });
  function fresh() {
    var el = document.getElementById('v4-fresh'); if (!el) return;
    var t = V4.at[V4.page];
    if (!t) { el.className = 'v4-fresh'; el.innerHTML = '<span>Lecture en cours…</span>'; return; }
    var age = Date.now() - t; var stale = age > 10 * 60000;
    el.className = 'v4-fresh' + (stale ? ' stale' : '');
    el.innerHTML = '<span>' + (stale ? 'Données périmées' : 'Données lues') + '</span> · ' + D(hhmm(t)) + ' <span>heure de Paris</span>';
  }
  setInterval(function () { fresh(); alerts(); }, 30000);
  function alerts() {
    var box = document.getElementById('v4-alerts'); if (!box) return;
    var p = V4.page; var errs = V4.err[p] || []; var h = '';
    if (V4.denied[p]) h += '<div class="v4-alert denied" role="alert"><span><span>Accès refusé par le serveur pour une partie de cette page.</span><small><span>Rien n\'est affiché à la place des données refusées.</span></small></span></div>';
    if (errs.length) {
      var paths = errs.slice(0, 4).map(function (e) { return D(e.path) + ' — ' + D(e.msg); }).join('<br>');
      h += '<div class="v4-alert err" role="alert"><span><span>Une partie de la page n\'a pas pu être lue</span> (' + D(errs.length) + ').<small>' + paths + '</small><small><span>Les chiffres concernés restent vides : jamais un zéro à leur place.</span></small></span>'
        + '<button type="button" onclick="V4.retry()"><span>Réessayer</span></button></div>';
    }
    var t = V4.at[p];
    if (t && Date.now() - t > 10 * 60000) h += '<div class="v4-alert stale"><span><span>Ces données datent de</span> ' + D(hhmm(t)) + '.</span><button type="button" onclick="V4.retry()"><span>Actualiser</span></button></div>';
    box.innerHTML = h;
  }
  V4.retry = function () { V4.err[V4.page] = []; V4.denied[V4.page] = false; var s = V4.shown || V4.page; V4.popping = true; go(s); V4.popping = false; };

  // Lectures : mémorise l'heure de la dernière lecture réussie et les échecs, par page.
  var _api = window.api;
  if (typeof _api === 'function') {
    window.api = async function (path, method) {
      // Page qui a demandé la lecture : celle qui est affichée au moment de l'appel (showPage lance ses lectures avant le fil d'Ariane).
      var act = document.querySelector('.page.active'); var pg = act ? act.id.replace(/^page-/, '') : V4.page; var m = String(method || 'GET').toUpperCase();
      var st = m === 'GET' && String(path || '').split('?')[0] === STATS; // 22/12 — lecture des inscrits en cours (pastille du titre)
      if (st) V4.statsBusy += 1;
      try {
        var r = await _api.apply(this, arguments);
        if (m === 'GET') { V4.at[pg] = Date.now(); V4.cache[String(path || '').split('?')[0]] = { d: r, at: Date.now(), q: String(path || '') }; if (pg === V4.page) fresh(); }
        if (st) { V4.statsBusy = Math.max(0, V4.statsBusy - 1); st = false; try { reg(); } catch (_) { /* affichage seul */ } }
        return r;
      } catch (e) {
        if (st) V4.statsBusy = Math.max(0, V4.statsBusy - 1);
        if (m === 'GET' && !window.__sessionExpired) {
          if (e && e.status === 403) V4.denied[pg] = true;
          else { (V4.err[pg] = V4.err[pg] || []).push({ path: String(path || '').split('?')[0], msg: (e && e.message) || 'erreur' }); }
          if (pg === V4.page) alerts();
        }
        throw e;
      }
    };
  }

  // Filtres actifs visibles et effaçables (selects, recherches, dates, cases des barres de filtres de la page).
  function ctlLabel(c) {
    var l = c.getAttribute('aria-label') || c.getAttribute('title') || c.getAttribute('placeholder') || '';
    if (!l && c.id) { var lab = document.querySelector('label[for="' + c.id + '"]'); if (lab) l = lab.textContent; }
    if (!l) { var pl = c.closest('label'); if (pl) l = pl.textContent; }
    return String(l || '').replace(/[🔍⌕]/g, '').replace(/\s+/g, ' ').trim();
  }
  function defOf(c) {
    if (c.tagName === 'SELECT') { var d = Array.prototype.find.call(c.options, function (o) { return o.defaultSelected; }) || c.options[0]; return d ? d.value : ''; }
    if (c.type === 'checkbox') return c.defaultChecked;
    return c.defaultValue || '';
  }
  function activeCtls() {
    var page = document.querySelector('.page.active'); if (!page) return [];
    return Array.prototype.filter.call(page.querySelectorAll('select, input:not([type]), input[type=search], input[type=text], input[type=date], input[type=checkbox]'), function (c) {
      if (c.closest('td, .modal, .v6-modal, #v4-drawer, .v4-side, details:not([open])') || c.offsetParent === null) return false;
      if (c.type === 'checkbox') return !!ctlLabel(c) && c.checked !== defOf(c);
      return String(c.value || '').trim() !== String(defOf(c)).trim() && String(c.value || '').trim() !== '';
    });
  }
  function chips() {
    var box = document.getElementById('v4-chips'); if (!box) return;
    var list = activeCtls();
    if (!list.length) { box.innerHTML = ''; return; }
    V4._chips = list;
    box.innerHTML = '<span><span>Filtres actifs</span> :</span>' + list.map(function (c, i) {
      var lab = ctlLabel(c); var val;
      if (c.tagName === 'SELECT') val = (c.options[c.selectedIndex] || {}).text || c.value;
      else if (c.type === 'checkbox') val = c.checked ? 'oui' : 'non';
      else val = '« ' + c.value.trim() + ' »';
      return '<button type="button" class="v4-chip" onclick="V4.clearChip(' + i + ')" aria-label="Effacer ce filtre">' + (lab ? '<span>' + E(lab) + '</span> : ' : '') + '<span data-no-i18n>' + E(val) + '</span> <b aria-hidden="true">×</b></button>';
    }).join('') + (list.length > 1 ? '<button type="button" class="v4-chip clear" onclick="V4.clearChip(-1)"><span>Tout effacer</span></button>' : '')
      + '<span><span>Les compteurs du haut restent globaux.</span></span>';
  }
  function reset(c) {
    if (c.tagName === 'SELECT') c.value = defOf(c);
    else if (c.type === 'checkbox') c.checked = defOf(c);
    else c.value = defOf(c);
    c.dispatchEvent(new Event('input', { bubbles: true }));
    c.dispatchEvent(new Event('change', { bubbles: true }));
  }
  V4.clearChip = function (i) {
    var l = V4._chips || [];
    if (i < 0) l.forEach(reset); else if (l[i]) reset(l[i]);
    setTimeout(chips, 60);
  };
  document.addEventListener('change', function () { setTimeout(chips, 120); }, true);
  document.addEventListener('input', function () { clearTimeout(V4.timers.chip); V4.timers.chip = setTimeout(chips, 300); }, true);

  // ── Fiche latérale générique : clic sur une ligne d'un tableau de la page ──
  var drawer = document.createElement('aside');
  drawer.id = 'v4-drawer'; drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'false'); drawer.setAttribute('aria-labelledby', 'v4-drawer-t'); drawer.tabIndex = -1;
  var bd = document.createElement('div'); bd.id = 'v4-backdrop'; bd.addEventListener('click', function () { closeDrawer(); closeSide(); closeIndex(); });
  document.body.appendChild(bd); document.body.appendChild(drawer);
  function eligible(tr) {
    if (!tr || !tr.parentElement || tr.parentElement.tagName !== 'TBODY') return false;
    if (tr.hasAttribute('onclick') || tr.closest('.v4-tbl, #v4-drawer, .modal, .v6-modal, .v4-side')) return false;
    if (!tr.closest('.page')) return false;
    if (tr.cells.length < 2 || tr.querySelector('td[colspan]')) return false;
    return true;
  }
  function rowsOf(tr) { return Array.prototype.filter.call(tr.parentElement.rows, eligible); }
  function keyOf(tr) { return [0, 1].map(function (i) { return tr.cells[i] ? tr.cells[i].innerText.replace(/\s+/g, ' ').trim().slice(0, 60) : ''; }).join('|'); }
  function tableKey(tr) { var t = tr.closest('table'); var b = t && t.tBodies[0]; return (b && b.id) || (t && t.id) || ''; }
  function openRow(tr, keepFocus) {
    if (tr.getAttribute('data-bk') && V4.bkFiche) { V4.bkFiche(tr.getAttribute('data-bk'), tr); return; }
    var table = tr.closest('table'); if (!table) return;
    var heads = table.tHead ? Array.prototype.map.call(table.tHead.rows[table.tHead.rows.length - 1].cells, function (th) { return th.innerText.replace(/\s+/g, ' ').trim(); }) : [];
    var rows = rowsOf(tr); var idx = rows.indexOf(tr);
    Array.prototype.forEach.call(tr.parentElement.querySelectorAll('tr.v4-sel'), function (x) { x.classList.remove('v4-sel'); x.removeAttribute('aria-selected'); });
    tr.classList.add('v4-sel'); tr.setAttribute('aria-selected', 'true');
    V4.sel[V4.page] = { t: tableKey(tr), k: keyOf(tr) };
    try { sessionStorage.setItem('v4sel', JSON.stringify(V4.sel)); } catch (_) { /* privé */ }
    var ti = Array.prototype.findIndex.call(tr.cells, function (td) { return (td.innerText || '').trim(); });
    var title = ti >= 0 ? tr.cells[ti].innerText.replace(/\s+/g, ' ').trim() : ('Ligne ' + (idx + 1));
    var dl = Array.prototype.map.call(tr.cells, function (td, i) {
      if (i <= ti) return '';
      var txt = (td.innerText || '').replace(/[ \t]+/g, ' ').trim();
      if (!txt) return '';
      var k = heads[i] || ('Colonne ' + (i + 1));
      return '<div' + (txt.length > 38 ? ' class="wide"' : '') + '><span>' + E(k) + '</span><span data-no-i18n style="white-space:pre-line">' + E(txt) + '</span></div>';
    }).join('');
    drawer.innerHTML = '<div class="k"><span><span>Fiche</span> / ' + D((idx + 1) + ' / ' + rows.length) + '</span><span style="display:flex;gap:6px">'
      + '<button type="button" class="v4-x" onclick="V4.step(-1)" aria-label="Ligne précédente"' + (idx <= 0 ? ' disabled' : '') + '>‹</button>'
      + '<button type="button" class="v4-x" onclick="V4.step(1)" aria-label="Ligne suivante"' + (idx >= rows.length - 1 ? ' disabled' : '') + '>›</button>'
      + '<button type="button" class="v4-x" onclick="V4.closeDrawer()" aria-label="Fermer la fiche">×</button></span></div>'
      + '<h2 id="v4-drawer-t" data-no-i18n>' + E(title) + '</h2>'
      + (ti >= 0 && heads[ti] ? '<div class="v4-dl"><div><span>' + E(heads[ti]) + '</span><span data-no-i18n>' + E(title) + '</span></div>' + dl + '</div>' : '<div class="v4-dl">' + dl + '</div>')
      + '<div class="v4-acts" id="v4-acts"></div>';
    var acts = drawer.querySelector('#v4-acts');
    Array.prototype.forEach.call(tr.querySelectorAll('button, a[href], a[onclick]'), function (b) {
      var c = b.cloneNode(true); c.removeAttribute('id'); acts.appendChild(c);
    });
    V4.drawerRow = tr;
    showDrawer(keepFocus);
  }
  // Ouvre la fiche (panneau à droite / tiroir / plein écran) ; une entrée d'historique : « retour » la referme.
  function showDrawer(keepFocus) {
    var wasOpen = !!V4.drawer;
    V4.drawer = true;
    drawer.classList.add('open'); bd.classList.add('open'); bd.classList.add('v4-side-bd');
    if (window.innerWidth > 1180) bd.classList.remove('open');
    if (!wasOpen) { try { history.pushState({ v4d: 1 }, '', location.hash || '#' + V4.page); V4.drawerPushed = true; } catch (_) { V4.drawerPushed = false; } }
    if (!keepFocus) setTimeout(function () { try { drawer.focus(); } catch (_) {} }, 0);
  }
  function markSel(tr) {
    if (!tr || !tr.parentElement) return;
    Array.prototype.forEach.call(tr.parentElement.querySelectorAll('tr.v4-sel'), function (x) { x.classList.remove('v4-sel'); x.removeAttribute('aria-selected'); });
    tr.classList.add('v4-sel'); tr.setAttribute('aria-selected', 'true');
    V4.sel[V4.page] = { t: tableKey(tr), k: keyOf(tr) };
    try { sessionStorage.setItem('v4sel', JSON.stringify(V4.sel)); } catch (_) { /* privé */ }
  }
  // Fiche libre : { k: 'Rubrique', title, html, row }
  V4.openPanel = function (o) {
    if (o.row) markSel(o.row);
    var rows = o.row && o.row.parentElement ? rowsOf(o.row) : [];
    var i = o.row ? rows.indexOf(o.row) : -1;
    drawer.innerHTML = '<div class="k"><span><span>' + E(o.k || 'Fiche') + '</span>' + (i >= 0 ? ' / ' + D((i + 1) + ' / ' + rows.length) : '') + '</span><span style="display:flex;gap:6px">'
      + (i >= 0 ? '<button type="button" class="v4-x" onclick="V4.step(-1)" aria-label="Ligne précédente"' + (i <= 0 ? ' disabled' : '') + '>‹</button><button type="button" class="v4-x" onclick="V4.step(1)" aria-label="Ligne suivante"' + (i >= rows.length - 1 ? ' disabled' : '') + '>›</button>' : '')
      + '<button type="button" class="v4-x" onclick="V4.closeDrawer()" aria-label="Fermer la fiche">×</button></span></div>'
      + '<h2 id="v4-drawer-t" data-no-i18n>' + E(o.title || '') + '</h2>' + (o.html || '');
    V4.drawerRow = o.row || null;
    showDrawer(o.keepFocus);
  };
  V4.step = function (d) {
    var tr = V4.drawerRow; if (!tr || !tr.parentElement) return;
    var rows = rowsOf(tr); var n = rows[rows.indexOf(tr) + d];
    if (n) { if (n.hasAttribute('onclick') && !n.getAttribute('data-bk')) n.click(); else openRow(n, true); try { n.scrollIntoView({ block: 'nearest' }); } catch (_) {} }
  };
  function closeDrawer(fromPop) {
    if (!V4.drawer) return;
    V4.drawer = false;
    drawer.classList.remove('open'); bd.classList.remove('open');
    var tr = V4.drawerRow;
    if (!fromPop && V4.drawerPushed) { V4.drawerPushed = false; try { history.back(); } catch (_) {} }
    else V4.drawerPushed = false;
    if (tr && tr.isConnected && !fromPop) { try { tr.focus(); } catch (_) {} }
  }
  V4.closeDrawer = function () { closeDrawer(false); };
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { if (V4.drawer) closeDrawer(false); closeSide(); closeIndex(); return; }
    var tr = ev.target && ev.target.closest && ev.target.closest('tr.v4-row');
    if (tr && ev.target === tr && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); openRow(tr); }
  });
  document.addEventListener('click', function (ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var tr = t.closest('.page.active tbody tr'); if (!tr || !eligible(tr)) return;
    if (t.closest('a, button, input, select, textarea, label, summary, [onclick], [role=button], [contenteditable]')) return;
    try { if (String(window.getSelection() || '').length > 2) return; } catch (_) {}
    openRow(tr);
  });
  function markRows() {
    var page = document.querySelector('.page.active'); if (!page) return;
    var sel = V4.sel[V4.page];
    Array.prototype.forEach.call(page.querySelectorAll('tbody > tr'), function (tr) {
      if (!eligible(tr)) return;
      if (!tr.classList.contains('v4-row')) { tr.classList.add('v4-row'); if (!tr.hasAttribute('tabindex')) tr.tabIndex = 0; }
      if (sel && !tr.classList.contains('v4-sel') && keyOf(tr) === sel.k && tableKey(tr) === sel.t) { tr.classList.add('v4-sel'); tr.setAttribute('aria-selected', 'true'); }
    });
  }
  function restoreSel() {
    markRows();
    var r = document.querySelector('.page.active tr.v4-sel');
    if (r) { try { r.scrollIntoView({ block: 'center' }); } catch (_) {} }
  }
  try { V4.sel = JSON.parse(sessionStorage.getItem('v4sel') || '{}') || {}; } catch (_) { V4.sel = {}; }
  function schedule() { clearTimeout(V4.timers.mo); V4.timers.mo = setTimeout(function () { markRows(); chips(); kpis(); }, 160); }
  var mo = new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) { var t = muts[i].target; if (t && t.closest && t.closest('#v4-drawer, .v4-kpis, #admin-crumb, .sidebar')) continue; schedule(); return; }
  });
  var mc = document.querySelector('.main-content') || document.body;
  mo.observe(mc, { childList: true, subtree: true });

  // ── Index de toutes les pages ─────────────────────────────────────────────
  var idx = document.createElement('div');
  idx.id = 'v4-index'; idx.setAttribute('role', 'dialog'); idx.setAttribute('aria-modal', 'true'); idx.setAttribute('aria-label', 'Toutes les pages');
  idx.style.display = 'none';
  document.body.appendChild(idx);
  V4.index = function () {
    idx.innerHTML = '<div style="position:fixed;inset:0;z-index:990;background:rgba(49,23,15,.32);display:grid;place-items:center;padding:16px" onclick="if(event.target===this)V4.closeIndex()">'
      + '<div class="v4-card" style="width:min(980px,100%);max-height:86vh;overflow:auto"><div class="v4-card-h"><h3><span>Toutes les pages</span></h3><button type="button" class="v4-x" onclick="V4.closeIndex()" aria-label="Fermer">×</button></div><div class="v4-idx">'
      + V4.groups.map(function (g) {
        return '<section><h4>' + E(g.label) + '</h4>' + g.items.map(function (it) {
          var p = it.getAttribute('data-page') || it.getAttribute('data-v4-go');
          return '<button type="button" onclick="V4.closeIndex();V4.go(\'' + E(p) + '\')">' + E(navLabel(p)) + '</button>';
        }).join('') + '</section>';
      }).join('') + '</div></div></div>';
    idx.style.display = 'block';
    var b = idx.querySelector('.v4-idx button'); if (b) b.focus();
  };
  function closeIndex() { idx.style.display = 'none'; idx.innerHTML = ''; }
  V4.closeIndex = closeIndex;

  // ── Cartes d'indicateurs ─────────────────────────────────────────────────
  // card(ton, libellé, valeur HTML ou null (= inconnu), note, portée, action)
  function card(tone, label, value, note, scope, action, hero) {
    // valeur null = donnée inconnue → « Inconnu » ; { unk: 'À vérifier' } = libellé d'inconnu choisi. Jamais « 0 ».
    var unk = value === null || value === undefined || (typeof value === 'object' && value.unk);
    var unkTxt = (value && typeof value === 'object' && value.unk) || 'Inconnu';
    var tag = action ? 'button type="button" onclick="' + action + '"' : 'div';
    return '<' + tag + ' class="v4-kpi ' + (hero ? 'hero' : tone) + '"><span class="k"><span>' + E(label) + '</span></span>'
      + '<span class="v' + (unk ? ' unk' : '') + '">' + (unk ? '<span>' + E(unkTxt) + '</span>' : value) + '</span>'
      + (note ? '<span class="n">' + note + '</span>' : '')
      + (scope ? '<span class="m">' + scope + '</span>' : '')
      + (hero ? '<img class="rex" src="/admin-assets/rex.png" alt="" aria-hidden="true" onerror="this.remove()">' : '')
      + '</' + (action ? 'button' : 'div') + '>';
  }
  V4.card = card;
  function readAt() { var t = V4.at[V4.page]; return t ? ' · <span>lu à</span> ' + D(hhmm(t)) : ''; }
  V4.readAt = readAt;
  function money1(byCur) { // { EUR: 12, USD: 3 } → « 12,00 € + 3,00 $US », jamais additionnés
    var cs = Object.keys(byCur || {}).sort(function (a, b) { return a === 'EUR' ? -1 : b === 'EUR' ? 1 : a.localeCompare(b); });
    if (!cs.length) return null;
    return D(money(byCur[cs[0]], cs[0])) + cs.slice(1).map(function (c) { return '<small>+ ' + D(money(byCur[c], c)) + '</small>'; }).join('');
  }
  V4.money1 = money1; V4.money = money; V4.num = num; V4.D = D; V4.E = E; V4.hhmm = hhmm;
  var KPI = {};
  KPI.owners = function () {
    if (typeof allOwners === 'undefined' || !allOwners.length) return null;
    var re = (typeof _INTERNAL_EMAIL_RE !== 'undefined') ? _INTERNAL_EMAIL_RE : /\+test@/;
    var real = allOwners.filter(function (u) { return !re.test(String(u.email || '').trim().toLowerCase()); });
    var wk = Date.now() - 7 * 864e5;
    var by = function (r) { var l = real.filter(function (u) { return u._role === r; }); return { n: l.length, w: l.filter(function (u) { try { return signupTs(u) >= wk; } catch (_) { return false; } }).length }; };
    var o = by('owner'), s = by('sitter'), w = by('walker');
    var sc = '<span>Profils réels, comptes de test exclus · un compte peut avoir plusieurs rôles</span>' + readAt();
    return card('o', 'Propriétaires', D(num(o.n)), D(o.w) + ' <span>sur 7 jours</span>', sc, "V4.role('owner')", true)
      + card('b', 'Gardiens', D(num(s.n)), D(s.w) + ' <span>sur 7 jours</span>', sc, "V4.role('sitter')")
      + card('g', 'Promeneurs', D(num(w.n)), D(w.w) + ' <span>sur 7 jours</span>', sc, "V4.role('walker')");
  };
  V4.role = function (r) { var s = document.getElementById('owner-role-filter'); if (s) { s.value = r; s.dispatchEvent(new Event('change', { bubbles: true })); } };
  KPI.chat = function () {
    if (typeof C18 === 'undefined' || !C18.all || !C18.all.length) return null;
    var l = C18.all.filter(function (c) { return !c.test; });
    var withMsg = l.filter(function (c) { return c.hasMessages; }).length;
    var paid = l.filter(function (c) { return c.paid; }).length;
    var sc = '<span>Toutes les conversations lues (500 au plus), comptes de test exclus</span>' + readAt();
    return card('o', 'Conversations', D(num(l.length)), D(withMsg) + ' <span>avec au moins un message</span>', sc, null, true)
      + card('b', 'Sans message', D(num(l.length - withMsg)), '<span>Candidature ouverte, rien d\'écrit</span>', sc)
      + card('g', 'Réservation payée', D(num(paid)), '<span>Conversation suivie d\'un paiement</span>', sc);
  };
  KPI.reviews = function () {
    if (typeof RK === 'undefined' || !RK.data || !RK.data.totals) return null;
    var t = RK.data.totals;
    var sc = '<span>' + (RK.data.tests ? 'Tous les avis, comptes de test compris' : 'Tous les avis, comptes de test exclus') + '</span>' + readAt();
    var avg = (t.average === null || t.average === undefined) ? null : D(Number(t.average).toLocaleString(loc(), { maximumFractionDigits: 2 }) + ' / 5');
    return card('o', 'Avis publiés', D(num(t.reviews)), D(t.hidden || 0) + ' <span>masqués, hors moyenne</span>', sc, null, true)
      + card('b', 'Note moyenne', avg, '<span>Avis visibles seulement</span>', sc)
      + card('p', 'Avis signalés', D(num(t.reported)), '<span>À examiner dans la liste</span>', sc);
  };
  KPI.queue = function () {
    var q = window.__adaQueueCards; if (!q) return null;
    var real = q.filter(function (c) { return !c.info; });
    var errs = real.filter(function (c) { return c.err; }).length;
    var tot = real.reduce(function (a, c) { return a + (c.err ? 0 : Number(c.count) || 0); }, 0);
    var late = real.filter(function (c) { return !c.err && c.count > 0 && c.age != null && c.age > 48; }).length;
    var sc = '<span>File complète au moment de la lecture</span>' + readAt();
    return card('o', 'Dossiers ouverts', errs === real.length ? null : D(num(tot)), errs ? D(errs) + ' <span>source(s) illisible(s) : total partiel</span>' : '<span>Toutes les sources lues</span>', sc, null, true)
      + card('p', 'En attente depuis plus de 48 h', D(num(late)), '<span>Sources concernées</span>', sc)
      + card('b', 'Sources lues', D(num(real.length - errs)) + '<small>/ ' + D(real.length) + '</small>', '<span>Bugs, signalements, litiges, IBAN, retraits, identités…</span>', sc);
  };
  KPI.rdv667 = function () {
    var d = window.RV && window.RV.d; if (!d || !d.counters) return null;
    var c = d.counters;
    var sc = '<span>Rencontres gratuites, comptes de test exclus</span>' + readAt();
    return card('o', 'À confirmer', D(num(c.waiting)), '<span>Proposées, réponse attendue</span>', sc, null, true)
      + card('b', 'À venir', D(num(c.upcoming)), D(c.proposedToday || 0) + ' <span>proposée(s) aujourd\'hui</span>', sc)
      + card('g', 'Réservées ensuite', D(num(c.bookedAfter)), D(c.accepted || 0) + ' <span>rencontres acceptées</span>', sc);
  };
  KPI.requests1610 = function () {
    if (typeof RQ === 'undefined' || !RQ.generatedAt || typeof vtStage !== 'function') return null;
    var items = RQ.items || [];
    var st = { nocand: 0, paid: 0, late: 0 }; var soon = 0;
    items.forEach(function (it) {
      var s; try { s = vtStage(it); } catch (_) { s = ''; }
      if (st[s] !== undefined) st[s] += 1;
      if (s === 'nocand') { var t = new Date(it.serviceDate || it.startDate || '').getTime(); if (!isNaN(t) && t - Date.now() < 2 * 864e5) soon += 1; }
    });
    var dir = RQ.direct && RQ.direct.items ? RQ.direct.items.filter(function (b) { return b.paid; }).length : null;
    var sc = '<span>' + (RQ.state === 'open' ? 'Demandes en cours' : 'Historique des demandes') + ', comptes réels</span>' + readAt();
    return card('o', 'Demandes', D(num(items.length)), D(st.late) + ' <span>terminées ou dépassées</span>', sc, null, true)
      + card('p', 'Sans candidat', D(num(st.nocand)), D(soon) + ' <span>débutent sous 48 h</span>', sc, "v6GoStage('nocand')")
      + card('g', 'Payées via une demande', D(num(st.paid)), dir === null ? '<span>Ventes directes : non lues</span>' : D(dir) + ' <span>vente(s) directe(s) payée(s), à part</span>', sc, "v6GoStage('paid')");
  };
  KPI.ownerwhy = function () {
    var d = window._ownerWhy1; if (!d) return null;
    var c = d.counts || {}; var L = { price: 'Trop cher', dates: 'Dates pas sûres', talk: 'Veut parler au gardien d\'abord', done: 'N\'a plus besoin de garde' };
    var top = Object.keys(L).sort(function (a, b) { return (c[b] || 0) - (c[a] || 0); })[0];
    var sc = '<span>Motifs déclarés par les propriétaires (pas des hypothèses), depuis le début</span>' + readAt();
    return card('o', 'Réponses reçues', D(num(d.total || 0)), '<span>Propriétaires qui ont dit pourquoi</span>', sc, null, true)
      + card('b', 'Motif le plus cité', (d.total ? '<span>' + E(L[top]) + '</span>' : { unk: 'Aucune réponse' }), d.total ? D(c[top] || 0) + ' <span>réponse(s)</span>' : '', sc)
      + card('g', 'N\'a plus besoin de garde', D(num(c.done || 0)), '<span>Demande abandonnée, pas un défaut</span>', sc);
  };
  function kpis() {
    var p = V4.page; var f = KPI[p];
    var page = document.getElementById('page-' + p); if (!page || !f) return;
    var box = page.querySelector(':scope > .v4-kpis');
    var html; try { html = f(); } catch (e) { html = null; }
    var after = '';
    if (html && typeof html === 'object') { after = html.after || ''; html = html.cards; }
    if (html == null) {
      if (!box) { box = document.createElement('div'); box.className = 'v4-kpis'; page.insertBefore(box, page.firstChild); }
      if (!box.innerHTML) box.innerHTML = '<div class="v4-kpi o"><span class="v4-load"><span>Chargement…</span></span></div>';
      return;
    }
    if (!box) { box = document.createElement('div'); box.className = 'v4-kpis'; page.insertBefore(box, page.firstChild); }
    if (box.getAttribute('data-h') !== html) { box.innerHTML = html; box.setAttribute('data-h', html); }
    var ab = page.querySelector(':scope > .v4-after');
    if (after) {
      if (!ab) { ab = document.createElement('div'); ab.className = 'v4-after'; box.insertAdjacentElement('afterend', ab); }
      if (ab.getAttribute('data-h') !== after) { ab.innerHTML = after; ab.setAttribute('data-h', after); }
    } else if (ab) ab.remove();
  }
  V4.kpis = kpis;

  // ── Fiche latérale des listes V4 (tableau de bord, revenus) ───────────────
  function closeSide() { var s = document.querySelector('.v4-side.open'); if (s) s.classList.remove('open'); if (!V4.drawer) bd.classList.remove('open'); }
  V4.closeSide = closeSide;
  V4.openSide = function (el) { if (!el) return; if (window.innerWidth <= 1180) { el.classList.add('open'); bd.classList.add('open'); var f = el.querySelector('button'); if (f) f.focus(); } };



  // ════════════════════════════════════════════════════════════════════════
  // LOT 2 (ADA, 21/12/2026) — Membres et Prestations
  // ════════════════════════════════════════════════════════════════════════
  function dl(rows) {
    return '<div class="v4-dl">' + rows.filter(function (r) { return r; }).map(function (r) {
      var v = r[1] === null || r[1] === undefined || r[1] === '' ? '<span>Inconnu</span>' : r[1];
      return '<div' + (r[2] ? ' class="wide"' : '') + '><span><span>' + E(r[0]) + '</span></span><span>' + v + '</span></div>';
    }).join('') + '</div>';
  }
  function parisDT(x) { if (!x) return ''; var d = new Date(x); if (isNaN(d)) return ''; return d.toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }) + ' · ' + d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', timeZone: TZ }); }
  V4.parisDT = parisDT;
  // Décision sensible : fenêtre de confirmation, motif obligatoire, case de vérification facultative. Promise<motif|null>.
  V4.askReason = function (o) {
    return new Promise(function (resolve) {
      var min = o.min || 5; var prev = document.activeElement;
      var ov = document.createElement('div'); ov.id = 'v4-ask'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'v4-ask-t');
      ov.innerHTML = '<div class="v4-ask-card"><h3 id="v4-ask-t"><span>' + E(o.title || 'Confirmer') + '</span></h3>'
        + (o.lines && o.lines.length ? dl(o.lines.map(function (l) { return [l[0], '<span data-no-i18n>' + E(l[1]) + '</span>']; })) : '')
        + (o.noReason ? '' : '<label for="v4-ask-r"><span>' + E(o.label || 'Motif') + '</span> <small>(' + D(min) + ' <span>caractères au moins</span>)</small></label>'
        + '<textarea id="v4-ask-r" rows="3" maxlength="300"></textarea>')
        + (o.check ? '<label class="v4-ask-chk"><input type="checkbox" id="v4-ask-c"> <span>' + E(o.check) + '</span></label>' : '')
        + '<div class="v4-ask-row"><button type="button" class="v4-link" id="v4-ask-no"><span>Annuler</span></button><button type="button" class="v4-ask-ok' + (o.danger ? ' danger' : '') + '" id="v4-ask-ok" disabled><span>' + E(o.ok || 'Confirmer') + '</span></button></div></div>';
      document.body.appendChild(ov);
      var ta = ov.querySelector('#v4-ask-r'), ck = ov.querySelector('#v4-ask-c'), ok = ov.querySelector('#v4-ask-ok');
      var valid = function () { ok.disabled = !((!ta || ta.value.trim().length >= min) && (!ck || ck.checked)); };
      if (ta) ta.addEventListener('input', valid); if (ck) ck.addEventListener('change', valid);
      valid();
      var done = function (v) { document.removeEventListener('keydown', key, true); ov.remove(); try { if (prev && prev.focus) prev.focus(); } catch (_) {} resolve(v); };
      var key = function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); done(null); } };
      document.addEventListener('keydown', key, true);
      ov.querySelector('#v4-ask-no').addEventListener('click', function () { done(null); });
      ok.addEventListener('click', function () { if (!ok.disabled) done(ta ? ta.value.trim() : 'ok'); });
      ov.addEventListener('click', function (ev) { if (ev.target === ov) done(null); });
      setTimeout(function () { (ta || ck || ok).focus(); }, 0);
    });
  };
  // Dernière connexion : fiche de la personne (sessions datées), sans « en ligne » déduit.
  V4.activityFiche = async function (u, i) {
    var row = document.querySelectorAll('#activity-list tbody tr')[i] || null;
    var roles = (Array.isArray(u.roles) && u.roles.length ? u.roles : [u.role]).map(function (r) { return { owner: 'Propriétaire', sitter: 'Gardien', walker: 'Promeneur' }[r] || r; });
    var head = dl([['Rôles', '<span>' + roles.map(E).join(', ') + '</span>'], ['E-mail', '<span data-no-i18n>' + E(u.email || '') + '</span>'],
      ['Dernière activité', D(parisDT(u.lastAt)) + ' <span>heure de Paris</span>'], ['Lieu (ville du profil)', D([u.city, u.country].filter(Boolean).join(', '))],
      ['Appareil', D((u.platform || '') + (u.appVersion && u.appVersion !== 'web' ? ' · v' + u.appVersion : ''))], ['Sessions sur la période', D(u.sessions)]]);
    var note = '<p class="v4-note"><span>Dernière activité = dernière demande de l\'app ou du site avec ce compte. La dernière authentification (saisie du mot de passe) n\'est pas enregistrée séparément. Aucun statut « en ligne » n\'est déduit.</span></p>';
    V4.openPanel({ k: 'Personne', title: u.name || u.email || '', row: row, html: head + note + '<h4 class="v4-h4"><span>Sessions</span></h4><div id="v4-act-s" class="v4-load"><span>Chargement…</span></div>' });
    try {
      var d = await api('/admin/activity/' + encodeURIComponent(u.userId));
      var box = document.getElementById('v4-act-s'); if (!box) return;
      var ss = d.sessions || [];
      box.className = '';
      box.innerHTML = ss.length ? '<ul class="v4-list">' + ss.slice(0, 50).map(function (x) { return '<li>' + D(parisDT(x.at)) + ' · ' + D([x.city, x.country].filter(Boolean).join(', ') || '—') + ' · ' + D(x.platform || '') + '</li>'; }).join('') + '</ul>' : '<div class="v4-empty"><span>Aucune session sur 90 jours.</span></div>';
    } catch (e) { var b2 = document.getElementById('v4-act-s'); if (b2) b2.innerHTML = '<div class="v4-alert err"><span><span>Sessions illisibles :</span> ' + D(e.message) + '</span></div>'; }
  };
  // Réservation : fiche (dates validées, historique, prix final, type et lieu, accès paiement et chat). Aucun paiement ne part d'ici.
  var BKST = { pending: 'En attente', accepted: 'Acceptée par le prestataire', agreed: 'Confirmée', paid: 'Payée', completed: 'Terminée', cancelled: 'Annulée', refunded: 'Remboursée', rejected: 'Refusée', payment_failed: 'Paiement échoué' };
  function bkMoney(v, b) { try { return bkMoney2112(v, b); } catch (_) { return v == null ? '—' : String(v); } }
  function bkHtml(b) {
    var p = b.provider || b.walker || b.sitter || {};
    var role = b.providerRole === 'walker' ? 'Promeneur' : 'Gardien';
    var validated = ['agreed', 'paid', 'completed'].indexOf(b.status) >= 0;
    var when = ''; try { when = bk0912When(b) || ''; } catch (_) { when = ''; }
    var pr = b.pricing || {};
    var hist = [['Demande créée', b.createdAt], ['Acceptée', b.acceptedAt], ['Accord des deux', b.agreedAt], ['Payée', b.paidAt], ['Garde commencée', b.serviceStartedAt], ['Terminée', b.completedAt], ['Annulée', b.cancelledAt], ['Remboursée', b.refundedAt], ['Dernière modification', b.updatedAt]]
      .filter(function (h) { return h[1]; }).sort(function (a, c) { return new Date(a[1]) - new Date(c[1]); });
    var ow = b.owner || {};
    return dl([
      ['Propriétaire', '<span data-no-i18n>' + E(ow.name || '—') + '</span>'], [role, '<span data-no-i18n>' + E(p.name || '—') + '</span>'],
      ['Animaux', '<span data-no-i18n>' + E((b.pets || []).map(function (x) { return x.petName || x; }).join(', ') || '—') + '</span>'],
      ['Type de garde', '<span>' + E((typeof ADA_SERVICE !== 'undefined' && ADA_SERVICE[b.serviceType]) || String(b.serviceType || '—').replace(/_/g, ' ')) + '</span>'],
      ['Lieu', '<span>' + E(typeof bkPlace2112 === 'function' ? bkPlace2112(b) : '—') + '</span>'],
      [validated ? 'Dates validées' : 'Dates proposées (pas encore validées)', D(when || '—') + (b.timeSlot ? ' · ' + D(b.timeSlot) : '')],
      ['Prix final payé par le client', D(bkMoney(pr.totalPrice != null ? pr.totalPrice : b.totalAmount, b))],
      ['Commission HoPetSit', pr.commission != null ? D(bkMoney(pr.commission, b)) : null], ['Net du prestataire', pr.netPayout != null ? D(bkMoney(pr.netPayout, b)) : null],
      ['Statut', '<span>' + E(BKST[b.status] || b.status || '—') + '</span>'], ['Paiement', '<span>' + E(b.paymentStatus || '—') + '</span>'], ['Versement', '<span>' + E(b.payoutStatus || '—') + '</span>']
    ]) + '<h4 class="v4-h4"><span>Historique</span></h4>' + (hist.length ? '<ul class="v4-list">' + hist.map(function (h) { return '<li><span>' + h[0] + '</span> · ' + D(parisDT(h[1])) + '</li>'; }).join('') + '</ul>' : '<div class="v4-empty"><span>Aucune date enregistrée.</span></div>')
      + '<h4 class="v4-h4"><span>Remise et retour de l\'animal</span></h4><div id="v4-bk-tl">' + (b.timeline ? (typeof renderBookingTimeline === 'function' ? renderBookingTimeline(b) : '') : '<div class="v4-load"><span>Chargement…</span></div>') + '</div>'
      + '<div class="v4-acts"><button type="button" class="v4-link" onclick="openBookingModal(\'' + E(b._id) + '\')"><span>Détail complet et statut</span> ›</button>'
      + '<button type="button" class="v4-link" onclick="V4.chatFor(\'' + E(String(ow.email || ow.name || '')).replace(/'/g, '') + '\')"><span>Ouvrir le chat</span> ›</button>'
      + '<button type="button" class="v4-link" onclick="V4.payFor(\'' + E(String(ow.email || ow.name || '')).replace(/'/g, '') + '\')"><span>Voir le paiement</span> ›</button></div>'
      + '<p class="v4-note"><span>Aucun paiement ni versement ne part de cette fiche. Le code de remise n\'est jamais affiché dans une liste.</span></p>';
  }
  V4.bkFiche = async function (id, row) {
    var b = (typeof allBookings !== 'undefined' ? allBookings : []).find(function (x) { return String(x._id) === String(id); });
    var ho = window._ho2112 && window._ho2112.items ? window._ho2112.items.find(function (x) { return String(x._id) === String(id); }) : null;
    var base = b || (ho ? { _id: ho._id, owner: ho.owner, provider: ho.provider, providerRole: ho.providerRole, pets: (ho.pets || []).map(function (n) { return { petName: n }; }), serviceType: ho.serviceType, startDate: ho.startDate, endDate: ho.endDate, timeSlot: ho.timeSlot, status: ho.status, paymentStatus: ho.paymentStatus, paidAt: ho.paidAt, createdAt: ho.createdAt, updatedAt: ho.updatedAt, completedAt: ho.completedAt, pricing: { totalPrice: ho.amount, currency: ho.currency } } : { _id: id });
    var title = function (x) { return ((x.pets || []).map(function (p) { return p.petName || p; }).join(', ') || 'Réservation') + ' · ' + String(x._id || id).slice(-6).toUpperCase(); };
    V4.openPanel({ k: 'Réservation', title: title(base), row: row, html: bkHtml(base) });
    try {
      var d = await api('/admin/bookings/' + encodeURIComponent(id));
      var full = d && (d.booking || d);
      if (full && full._id && V4.drawer && V4.drawerRow === (row || null)) { V4.openPanel({ k: 'Réservation', title: title(full), row: row, html: bkHtml(full), keepFocus: true }); }
    } catch (e) { var tl = document.getElementById('v4-bk-tl'); if (tl) tl.innerHTML = '<div class="v4-alert err"><span><span>Détail illisible :</span> ' + D(e.message) + '</span></div>'; }
  };
  V4.chatFor = function (q) { closeDrawer(true); go('chat'); setTimeout(function () { var i = document.getElementById('c18-q'); if (i && q) { i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); } }, 600); };
  V4.payFor = function (q) { closeDrawer(true); go('payments'); setTimeout(function () { try { pp0812Tab('payments'); } catch (_) {} var i = document.getElementById('pl-q'); if (i && q) { i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); } }, 600); };
  // Annonces : compteurs globaux (lecture des totaux, sans charger les listes)
  V4.annCounts = null;
  function annCountsLoad() {
    if (V4.annBusy) return; V4.annBusy = true;
    Promise.all(['live', 'banned'].map(function (st) { return api('/admin/posts?status=' + st + '&limit=1&page=1').then(function (d) { return typeof d.total === 'number' ? d.total : null; }, function () { return null; }); }))
      .then(function (r) { V4.annCounts = { live: r[0], banned: r[1], at: Date.now() }; V4.annBusy = false; kpis(); });
  }
  KPI.activity = function () {
    if (typeof _activityRows === 'undefined' || !document.querySelector('#activity-list table, #activity-list > div')) return null;
    if (document.querySelector('#activity-list .loading')) return null;
    var l = _activityRows || []; var now = Date.now();
    var days = (document.getElementById('activity-days') || {}).value || '7';
    var real = (document.getElementById('activity-real') || {}).checked;
    var sc = '<span>Période choisie :</span> ' + D(days + ' j') + ' · <span>' + (real ? 'vrais utilisateurs' : 'tests compris') + '</span> · <span>heure de Paris</span>' + readAt();
    return card('o', 'Personnes actives', D(num(l.length)), '<span>Dernière activité sur la période, pas une présence en ligne</span>', sc, null, true)
      + card('b', 'Actives sur 24 h', D(num(l.filter(function (u) { return now - new Date(u.lastAt).getTime() < 864e5; }).length)), '<span>Au moins une demande de l\'app ou du site</span>', sc)
      + card('g', 'Sessions', D(num(l.reduce(function (a, u) { return a + (u.sessions || 0); }, 0))), '<span>Une session = une reprise après 30 min sans activité</span>', sc);
  };
  KPI.deletions = function () {
    var d = window._del2112; if (!d) return null;
    var o = d.optOut;
    var sc = '<span>Journal des suppressions (personnes anonymisées)</span>' + readAt();
    return card('o', 'Comptes supprimés', D(num(d.total)), D(d.last30d) + ' <span>sur 30 jours</span>', sc, null, true)
      + card('p', 'Sur 30 jours', D(num(d.last30d)), '<span>Raisons et commentaires dans la liste</span>', sc)
      + card('b', 'Désabonnés des e-mails', o ? D(num(o.profiles)) : null, '<span>Compte gardé : ce n\'est pas une suppression</span>', '<span>Profils avec « plus d\'e-mails marketing »</span>' + readAt());
  };
  KPI.blocked = function () {
    var l = window._blocked2112; if (!l) return null;
    var ban = l.filter(function (x) { return x.status !== 'suspended'; }).length, sus = l.length - ban;
    var oldest = l.reduce(function (a, x) { var t = x.bannedAt ? new Date(x.bannedAt).getTime() : null; return t && (!a || t < a) ? t : a; }, null);
    var sc = '<span>Blocages actifs, tous rôles</span>' + readAt();
    return card('o', 'Profils bloqués', D(num(l.length)), (oldest ? '<span>Plus ancien :</span> ' + D(Math.floor((Date.now() - oldest) / 864e5) + ' j') + ' · ' : '') + '<span>échéance : aucune, blocage sans fin</span>', sc, null, true)
      + card('p', 'Bannis', D(num(ban)), '<span>Plus de connexion possible</span>', sc)
      + card('b', 'Suspendus', D(num(sus)), '<span>Déblocage : confirmation et motif obligatoires</span>', '<span>Recours : la personne écrit au support</span>' + readAt());
  };
  KPI.identity = function () {
    var k = window._kyc2112, p = window._idp2112; if (!k && !p) return null;
    var s = (k && k.summary) || {};
    var sc = '<span>Une ligne par personne, comptes de test exclus par le serveur</span>' + readAt();
    return card('o', 'À valider', p ? D(num(p.length)) : null, '<span>Pièces déposées ou contrôles automatiques en cours</span>', sc, "idTab('pending')", true)
      + card('b', 'Payées, pas encore vérifiées', k ? D(num(s.paidUnverified)) : null, '<span>Paiement du contrôle reçu, décision à prendre</span>', sc, "idTab('paid')")
      + card('g', 'Vérifiées', k ? D(num(s.verified)) : null, '<span>Décision prise : badge « Vérifié »</span>' + (s.revenue && s.revenue.allTime ? ' · <span>contrôles payés depuis le début :</span> ' + D((typeof adaMoney === 'function' ? adaMoney(s.revenue.allTime.total || 0) : s.revenue.allTime.total) + ' (' + (s.revenue.allTime.count || 0) + ')') : ''), sc, "idTab('verified')");
  };
  KPI.pets = function () {
    if (typeof _allPets === 'undefined' || !document.querySelector('#pets-table-body table, #pets-table-body .empty-state')) return null;
    var l = _allPets || []; var by = {};
    l.forEach(function (x) { var c = (x.category || 'Sans catégorie').trim(); by[c] = (by[c] || 0) + 1; });
    var top = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; })[0];
    var m30 = l.filter(function (x) { return x.createdAt && Date.now() - new Date(x.createdAt).getTime() < 30 * 864e5; }).length;
    var sc = '<span>Tous les animaux enregistrés</span>' + readAt();
    return card('o', 'Animaux', D(num(l.length)), D(Object.keys(by).length) + ' <span>catégories</span>', sc, null, true)
      + card('b', 'Catégorie la plus fréquente', top ? '<span data-no-i18n>' + E(top) + '</span>' : { unk: 'Aucune' }, top ? D(by[top]) + ' <span>animaux</span>' : '', sc)
      + card('g', 'Ajoutés sur 30 jours', D(num(m30)), '<span>Notes privées jamais montrées dans la liste</span>', sc);
  };
  KPI.bookings = function () {
    if (typeof allBookings === 'undefined' || !document.querySelector('#bookings-table-body table, #bookings-table-body .empty-state')) return null;
    var l = allBookings || []; var now = Date.now(); var paid = {};
    var toPay = l.filter(function (b) { return ['accepted', 'agreed'].indexOf(b.status) >= 0 && b.paymentStatus !== 'paid'; }).length;
    var soon = l.filter(function (b) { return b.paymentStatus === 'paid' && new Date(b.startDate || 0).getTime() > now; }).length;
    l.forEach(function (b) { if (b.paymentStatus !== 'paid') return; var c = String((b.pricing && b.pricing.currency) || 'EUR').toUpperCase(); var v = Number((b.pricing && b.pricing.totalPrice) != null ? b.pricing.totalPrice : b.totalAmount); if (isFinite(v)) paid[c] = Math.round(((paid[c] || 0) + v) * 100) / 100; });
    var sc = '<span>Toutes les réservations (1000 au plus), tests compris</span>' + readAt();
    return card('o', 'À payer', D(num(toPay)), '<span>Accord trouvé, paiement attendu</span>', sc, null, true)
      + card('b', 'Payées, à venir', D(num(soon)), '<span>La garde n\'a pas commencé</span>', sc)
      + card('g', 'Montant payé', money1(paid) || D(money(0, 'EUR')), '<span>Prix final payé par les clients, devises séparées</span>', sc);
  };
  KPI.handovers = function () {
    var h = window._ho2112; if (!h) return null;
    var c = {}; h.items.forEach(function (x) { c[x.state] = (c[x.state] || 0) + 1; });
    var sc = '<span>Réservations payées sur</span> ' + D(h.days + ' j') + (h.showTest ? ' · <span>tests compris</span>' : '') + readAt();
    return card('o', 'Remises suivies', D(num(h.items.length)), D(c.completed || 0) + ' <span>terminées</span>', sc, null, true)
      + card('p', 'À confirmer ou en retard', D(num((c.returned_waiting_owner || 0) + (c.pickup_late || 0))), D(c.returned_waiting_owner || 0) + ' <span>rendus à confirmer</span> · ' + D(c.pickup_late || 0) + ' <span>récupérations en retard</span>', sc)
      + card('b', 'Animal chez le prestataire', D(num(c.with_provider || 0)), '<span>Code de remise jamais affiché ici</span>', sc);
  };
  KPI.annonces = function () {
    var d = window._ann2112; if (!d) return null;
    if (!V4.annCounts || Date.now() - V4.annCounts.at > 60000) annCountsLoad();
    var c = V4.annCounts || {};
    var sc = '<span>Toutes les annonces</span>' + readAt();
    return card('o', 'En ligne', c.live == null ? null : D(num(c.live)), '<span>Visibles dans l\'app</span>', sc, null, true)
      + card('p', 'Masquées', c.banned == null ? null : D(num(c.banned)), '<span>Toujours avec une raison et un historique</span>', sc)
      + card('b', 'Liste affichée', typeof d.total === 'number' ? D(num(d.total)) : null, '<span>Selon les filtres choisis</span>', '<span>Aucun retrait automatique : chaque décision est confirmée</span>');
  };


  // ════════════════════════════════════════════════════════════════════════
  // LOT 4 (ADA, 21/12/2026) — Carte et communauté, Croissance, Modération et support, Réglages.
  // Indicateurs lus sur les réponses déjà chargées par chaque page (V4.cache) : aucune lecture en plus.
  // ════════════════════════════════════════════════════════════════════════
  function C(path) { var c = V4.cache[path]; return c ? c.d : null; }
  function sum(a, f) { return (a || []).reduce(function (x, y) { var v = Number(f(y)); return x + (isFinite(v) ? v : 0); }, 0); }
  function ageH(x) { var t = new Date(x || 0).getTime(); return t ? (Date.now() - t) / 36e5 : null; }
  KPI.pawmap = function () {
    var d = C('/admin/pawmap/stats'); if (!d) return null;
    var r = d.reports || {}, pois = d.pois || {};
    var sc = '<span>Toute la PawMap, positions jamais affichées ici</span>' + readAt();
    var cities = (d.topReportCities || []);
    var zones = '<div class="v4-card" style="margin-bottom:18px"><div class="v4-card-h"><h3><span>Vue par zone</span></h3><small style="color:#714B39"><span>Signalements par ville, sans coordonnées</span></small></div>'
      + (cities.length ? '<table class="v4-tbl"><thead><tr><th scope="col"><span>Zone</span></th><th scope="col"><span>Signalements</span></th><th scope="col"><span>Part</span></th></tr></thead><tbody>'
        + cities.map(function (z) { var t = sum(cities, function (x) { return x.count; }) || 1; return '<tr><td>' + (z.city ? '<span data-no-i18n>' + E(z.city) + '</span>' : '<span>Ville inconnue</span>') + '</td><td>' + D(z.count) + '</td><td>' + D(Math.round(z.count * 100 / t) + ' %') + '</td></tr>'; }).join('')
        + '</tbody></table>' : '<div class="v4-empty"><span>Aucun signalement par zone pour l\'instant.</span></div>') + '</div>';
    return { cards: card('o', 'Signalements en ligne', D(num(r.live)), D(r.last7d || 0) + ' <span>sur 7 jours</span> · ' + D(r.total || 0) + ' <span>au total</span>', sc, null, true)
      + card('b', 'Lieux sur la carte', D(num(pois.total)), '<span>Vétérinaires, parcs, PawSpot…</span>', sc)
      + card('p', 'Signalements masqués', D(num(r.hidden)), D(r.expired || 0) + ' <span>expirés</span>', sc), after: zones };
  };
  KPI.reportstats = function () {
    var d = C('/admin/reports/stats'); if (!d) return null;
    var ty = d.types || [];
    var sc = '<span>Tous les signalements PawMap, par type</span>' + readAt();
    var top = ty.slice().sort(function (a, b) { return (b.count || 0) - (a.count || 0); })[0];
    return card('o', 'Signalements', D(num(sum(ty, function (x) { return x.count; }))), D(ty.filter(function (x) { return x.count > 0; }).length) + ' <span>types utilisés</span>', sc, null, true)
      + card('b', 'Type le plus signalé', top && top.count ? '<span data-no-i18n>' + E((typeof REPORT_TYPE_EMOJI !== 'undefined' && REPORT_TYPE_EMOJI[top.type] || '') + ' ' + top.type) + '</span>' : { unk: 'Aucun' }, top && top.count ? D(top.count) + ' <span>signalement(s)</span>' : '', sc)
      + card('p', 'Masqués', D(num(sum(ty, function (x) { return x.hidden; }))), '<span>Retirés de la carte après examen</span>', sc);
  };
  KPI.pawspot = function () {
    var d = C('/admin/pawspot-subscriptions'); if (!d) return null;
    var c = d.counts || {}; var paid = 0, trial = 0;
    Object.keys(c).forEach(function (k) { paid += (c[k].monthly || 0) + (c[k].yearly || 0); trial += c[k].trial || 0; });
    var sc = '<span>Abonnements PawSpot en cours, 3 rôles</span>' + readAt();
    return card('o', 'Abonnés PawSpot', D(num(paid)), '<span>Mensuels et annuels</span>', sc, null, true)
      + card('b', 'Essais en cours', D(num(trial)), '<span>Accès offert, pas une vente</span>', sc)
      + card('g', 'Créateurs classés', D(num((d.leaderboard || []).length)), '<span>Lieux ajoutés par la communauté</span>', sc);
  };
  KPI.pawpoints = function () {
    var r = C('/admin/pawpoints/redemptions'), l = C('/admin/pawpoints/leaderboard'); if (!r && !l) return null;
    var rr = (r && r.redemptions) || [];
    var pend = rr.filter(function (x) { return x.status === 'pending'; });
    var old = pend.reduce(function (a, x) { var h = ageH(x.createdAt); return h != null && (a == null || h > a) ? h : a; }, null);
    var sc = '<span>Échanges de points et cadeaux à expédier</span>' + readAt();
    return card('o', 'Cadeaux à préparer', r ? D(num(pend.length)) : null, old != null ? '<span>Le plus ancien attend depuis</span> ' + D(Math.round(old) + ' h') : '<span>Rien en attente</span>', sc, null, true)
      + card('b', 'Échanges enregistrés', r ? D(num(r.total != null ? r.total : rr.length)) : null, '<span>Adresses jamais montrées dans la liste</span>', sc)
      + card('g', 'Membres classés', l ? D(num(l.total != null ? l.total : (l.leaderboard || []).length)) : null, '<span>Historique des points à part de la logistique</span>', sc);
  };
  KPI.loyalty = function () {
    var d = C('/admin/loyalty'); if (!d || !d.summary) return null;
    var s2 = d.summary;
    var sc = '<span>Bénéficiaires actuels (aperçu, lecture seule)</span>' + readAt();
    return card('o', 'Propriétaires Premium', D(num(s2.ownersPremiumCount)), '<span>sur</span> ' + D(s2.ownerTotal) + ' <span>propriétaires</span>', sc, null, true)
      + card('b', 'Gardiens « Top »', D(num(s2.sittersTopCount)), '<span>sur</span> ' + D(s2.sitterTotal) + ' <span>gardiens</span>', sc)
      + card('g', 'Promeneurs « Top »', D(num(s2.walkersTopCount)), '<span>sur</span> ' + D(s2.walkerTotal) + ' <span>promeneurs</span>', sc);
  };
  KPI.announcements = function () {
    var d = C('/api/v1/app-config/admin/announcements'); if (!d) return null;
    var l = d.announcements || [];
    var drafts = l.filter(function (a) { return a.draft; }).length, live = l.filter(function (a) { return !a.draft && a.active !== false; }).length;
    var sc = '<span>Messages dans l\'app (100 derniers)</span>' + readAt();
    return card('o', 'En ligne', D(num(live)), '<span>Montrés une fois par téléphone concerné</span>', sc, null, true)
      + card('b', 'Brouillons', D(num(drafts)), '<span>Rien n\'est envoyé avant « Publier »</span>', sc)
      + card('p', 'Coupés', D(num(l.length - drafts - live)), '<span>Plus montrés</span>', '<span>Chaque publication : aperçu par langue, audience et volume confirmés</span>');
  };
  KPI.traffic = function () {
    var d = C('/admin/site-analytics'); if (!d || !d.totals) return null;
    var t = d.totals;
    var sc = '<span>Période :</span> ' + D((d.days || '?') + ' j') + ' (' + D(d.from || '') + ' → ' + D(d.to || '') + ') · <span>source = paramètre de la visite, sans cookie</span>' + readAt();
    return card('o', 'Visiteurs', D(num(t.visitors)), D(num(t.pageviews)) + ' <span>pages vues</span>', sc, null, true)
      + card('b', 'Clics vers les stores', D(num(t.storeClicks)), '<span>Taux :</span> ' + D(t.storeClickRate != null ? t.storeClickRate + ' %' : '—'), sc)
      + card('g', 'Clics « Publier / s\'inscrire »', D(num(t.ctaClicks)), '<span>Demandes et paiements : page Demandes publiées</span>', sc);
  };
  KPI.promotions = function () {
    var d = C('/admin/promo/list'); if (!d) return null;
    var l = d.codes || [];
    var sc = '<span>Codes créés dans l\'admin</span>' + readAt();
    return card('o', 'Codes actifs', D(num(l.filter(function (c) { return c.isActive !== false; }).length)), '<span>Codes privés masqués dans la liste</span>', sc, null, true)
      + card('b', 'Utilisations', D(num(sum(l, function (c) { return c.usedCount; }))), '<span>Tous codes confondus</span>', sc)
      + card('p', 'Codes coupés', D(num(l.filter(function (c) { return c.isActive === false; }).length)), '<span>Chaque envoi d\'e-mail est confirmé</span>', sc);
  };
  KPI.pricing = function () {
    var v = C('/admin/app-version'); if (!v) return null;
    var vv = function (p) { var x = v[p] || {}; return x.latest ? D(x.latest) + '<small>min. ' + D(x.minimum || 0) + '</small>' : { unk: 'Non réglée' }; };
    var sc = '<span>Versions annoncées aux téléphones</span>' + readAt();
    return card('o', 'iPhone', vv('ios'), '<span>Dernière version · minimale</span>', sc, null, true)
      + card('g', 'Android', vv('android'), '<span>Dernière version · minimale</span>', sc)
      + card('b', 'Tarifs', '<span>Non rétroactifs</span>', '<span>Les réservations et achats existants gardent leur prix</span>', sc);
  };
  KPI.reports = function () {
    var d = C('/admin/reports'); if (!d) return null;
    var l = d.reports || [];
    var late = l.filter(function (r) { return (r.status === 'open' || r.status === 'reviewing') && ageH(r.createdAt) > 48; }).length;
    var sc = '<span>Signalements des utilisateurs (liste chargée)</span>' + readAt();
    return card('o', 'À examiner', D(num(d.openCount != null ? d.openCount : l.filter(function (r) { return r.status === 'open'; }).length)), '<span>Ouverts</span>', sc, null, true)
      + card('p', 'Plus de 48 h', D(num(late)), '<span>Ouverts depuis plus de 2 jours</span>', sc)
      + card('b', 'Total', D(num(d.total != null ? d.total : l.length)), '<span>Données sensibles réservées à la fiche</span>', sc);
  };
  KPI.disputes = function () {
    var d = C('/admin/disputes'); if (!d) return null;
    var l = d.disputes || []; var paid = {}, held = {}, heldOk = true;
    l.forEach(function (x) {
      var c = String(x.currency || 'EUR').toUpperCase(); paid[c] = Math.round(((paid[c] || 0) + (Number(x.amount) || 0)) * 100) / 100;
      var b = (typeof allBookings !== 'undefined' ? allBookings : []).find(function (y) { return String(y._id) === String(x.id); });
      if (!b || !b.pricing || b.pricing.netPayout == null) { heldOk = false; return; }
      held[c] = Math.round(((held[c] || 0) + Number(b.pricing.netPayout)) * 100) / 100;
    });
    var sc = '<span>Litiges ouverts, devises séparées</span>' + readAt();
    return card('o', 'Litiges ouverts', D(num(l.length)), '<span>Aucun versement ni remboursement en un clic</span>', sc, null, true)
      + card('p', 'Contesté', l.length ? money1(paid) : D(money(0, 'EUR')), '<span>Payé par les clients concernés</span>', sc)
      + card('b', 'Retenu pour les prestataires', !l.length ? D(money(0, 'EUR')) : (heldOk ? money1(held) : null), '<span>Bloqué tant que le litige est ouvert</span>', sc);
  };
  KPI.bugs = function () {
    var d = C('/admin/bug-reports'); if (!d) return null;
    var l = (d.reports || []).filter(function (r) { return (r.status || 'open') === 'open'; });
    var bugs = l.filter(function (r) { return r.kind !== 'idea'; }), ideas = l.filter(function (r) { return r.kind === 'idea'; });
    var old = bugs.reduce(function (a, r) { var h = ageH(r.createdAt); return h != null && (a == null || h > a) ? h : a; }, null);
    var sc = '<span>Selon le filtre de la liste</span>' + readAt();
    return card('p', 'Incidents ouverts', D(num(bugs.length)), old != null ? '<span>Le plus ancien :</span> ' + D(Math.round(old) + ' h') : '<span>Aucun incident ouvert</span>', sc, null, true)
      + card('b', 'Suggestions', D(num(ideas.length)), '<span>Séparées des incidents</span>', sc)
      + card('o', 'Plus de 48 h', D(num(bugs.filter(function (r) { return ageH(r.createdAt) > 48; }).length)), '<span>Incidents à reprendre en priorité</span>', sc);
  };
  KPI.applog = function () {
    var d = C('/admin/app-log-655'); if (!d) return null;
    var sc = '<span>Période :</span> ' + D((d.days || '?') + ' j') + ' · <span>secrets, codes et coordonnées masqués dans les aperçus</span>' + readAt();
    return card('o', 'À traiter', D(num(d.toTreat)), D(d.newToday || 0) + ' <span>nouvelles aujourd\'hui</span>', sc, null, true)
      + card('b', 'Erreurs différentes', D(num(d.fingerprints)), '<span>Une empreinte = une trace</span>' + (d.networkAccounts24h != null ? ' · ' + D(d.networkAccounts24h) + ' <span>comptes sans connexion (24 h)</span>' : ''), sc)
      + card('p', 'Occurrences', D(num(d.total)), (d.enabled === false ? '<span>Journal coupé</span>' : '<span>Journal actif</span>') + (d.saturatedAt ? ' · <span>journal plein le</span> ' + D(parisDT(d.saturatedAt)) : ''), sc);
  };
  KPI.moderation = function () {
    var d = C('/admin/platform-stats'); if (!d || !d.users) return null;
    var u = d.users;
    var sc = '<span>Comptes réels (tests exclus)</span>' + readAt();
    return card('o', 'Personnes', D(num(u.people != null ? u.people : u.total)), D(u.total) + ' <span>profils</span>', sc, null, true)
      + card('b', 'Comptes à plusieurs rôles', D(num(u.multiRole)), '<span>Un compte, plusieurs profils</span>', sc)
      + card('p', 'Sanctions', '<span>Dans la fiche</span>', '<span>Motif et confirmation obligatoires</span>', '<span>Recherche et consultation par défaut</span>');
  };
  KPI.filtre = function () {
    var d = C('/admin/moderation/words'); if (!d) return null;
    var l = d.words || []; var langs = {};
    l.forEach(function (w) { langs[w.lang || '?'] = 1; });
    var last = l.reduce(function (a, w) { return !a || new Date(w.createdAt) > new Date(a) ? w.createdAt : a; }, null);
    var sc = '<span>Liste des mots interdits</span>' + readAt();
    return card('o', 'Mots interdits', D(num(l.length)), D(Object.keys(langs).length) + ' <span>langue(s)</span>', sc, null, true)
      + card('b', 'Dernier ajout', last ? D(parisDT(last)) : { unk: 'Aucun' }, '<span>Chaque ajout est confirmé</span>', sc)
      + card('g', 'Moteur', '<span>Inchangé</span>', '<span>Exceptions et filtre automatique conservés</span>', sc);
  };
  KPI.services = function () {
    var d = C('/admin/services'); if (!d || !d.catalog) return null;
    var cat = d.catalog; var k = Object.keys(cat);
    var on = k.filter(function (x) { return cat[x].active !== false; }).length;
    var ov = k.filter(function (x) { var o = cat[x].labelOverride || {}; return Object.keys(o).some(function (l) { return o[l]; }); }).length;
    var sc = '<span>Catalogue des services</span>' + readAt();
    return card('o', 'Services ouverts', D(num(on)), '<span>sur</span> ' + D(k.length), sc, null, true)
      + card('p', 'Services fermés', D(num(k.length - on)), '<span>Les réservations existantes ne changent pas</span>', sc)
      + card('b', 'Libellés personnalisés', D(num(ov)), '<span>Traductions propres à HoPetSit</span>', sc);
  };
  function legal(path, label) {
    var hit = Object.keys(V4.cache).filter(function (k) { return k.indexOf(path) === 0; }).sort(function (a, b) { return V4.cache[b].at - V4.cache[a].at; })[0];
    var d = hit ? V4.cache[hit].d : null; if (!d) return null;
    var ver = d.version || ((String(d.content || '').match(/Version\s*:\s*\**\s*([0-9.]+)/i) || [])[1]) || null;
    var sc = '<span>Texte juridique affiché, langue</span> ' + D(String(d.language || hit.split('/').pop()).toUpperCase()) + readAt();
    return card('o', label, ver ? D(ver) : null, '<span>Version publiée</span>', sc, null, true)
      + card('b', 'Dernière publication', d.updatedAt ? D(parisDT(d.updatedAt)) : { unk: 'Texte par défaut' }, '<span>Jamais de publication automatique</span>', sc)
      + card('g', 'Longueur', D(num(String(d.content || '').length)) + '<small><span>caractères</span></small>', '<span>Contenu juridique intact</span>', sc);
  }
  KPI.terms = function () { return legal('/admin/terms/', 'CGU'); };
  KPI.privacy = function () { return legal('/admin/privacy-policy/', 'Confidentialité'); };


  // ════════════════════════════════════════════════════════════════════════
  // LOT 3 (ADA, 21/12/2026) — FINANCES, affichage. Routes de FLO : /api/v1/admin/finance-v4/… (lecture seule).
  // 02-FINANCES.md : une ligne par paiement réel ; part du prestataire et commission séparées, chacune son statut ;
  // devises jamais additionnées (une carte par devise) ; null = « Inconnu » / « À vérifier », jamais 0 ;
  // tests exclus par défaut ; cumul des crédits jamais montré comme solde. Aucune action d'argent ajoutée ici.
  // ════════════════════════════════════════════════════════════════════════
  var FV = '/api/v1/admin/finance-v4';
  var FS = V4.fin = { st: {}, d: {}, err: {}, sel: {} };
  var DIGITS0 = { JPY: 1, KRW: 1 };
  function mm(minor, cur) { if (minor === null || minor === undefined || !isFinite(Number(minor))) return null; return money(Number(minor) / (DIGITS0[String(cur).toUpperCase()] ? 1 : 100), cur); }
  function MM(minor, cur, unk) { var v = mm(minor, cur); return v === null ? '<span>' + E(unk || 'Inconnu') + '</span>' : D(v); }
  var SHARE = { blocked_before_start: ['Bloquée : prestation pas faite', 'o'], blocked: ['Bloquée : rendu à confirmer', 'o'], blocked_held: ['Bloquée (retenue)', 'o'],
    disputed: ['Gelée : litige', 'p'], payout_failed: ['Versement échoué', 'p'], available: ['Disponible pour le pro', 'g'], reserved: ['Retrait réservé', 'b'],
    awaiting_settlement: ['Attend le règlement Airwallex', 'b'], sent: ['Instruction envoyée (pas une preuve d\'arrivée)', 'b'], uncertain: ['Statut incertain : interroger Airwallex', 'p'],
    settled: ['Virement confirmé', 'g'], settled_manual: ['Viré à la main (référence)', 'g'], rejected: ['Rejeté', 'p'], returned: ['Retour bancaire', 'p'], sent_paypal: ['Envoyé par PayPal', 'b'],
    refunded: ['Remboursé au client', 'b'], refund_pending: ['Remboursement en cours', 'o'], to_reconcile: ['À rapprocher', 'p'] };
  var COMST = { pending_settlement: 'En attente de règlement', settled: 'Réglée', reversed: 'Annulée (remboursement)' };
  var ACTOR = { provider: 'Le prestataire', owner: 'Le propriétaire', admin: 'HoPetSit (toi)', airwallex: 'Airwallex', none: 'Personne' };
  var WHY = { frais_inconnus: 'Frais de carte inconnus (taux à configurer côté serveur)', solde_pas_recent: 'Solde Airwallex pas lu récemment', devise: 'Devise du compte bancaire inconnue',
    non_rapproche: 'Données pas encore rapprochées', rapproche: 'Données pas encore rapprochées', incertain: 'Une opération au statut incertain reste à couvrir' };
  function pill(label, tone) { return '<span class="v4-pill ' + (tone || 'b') + '"><span>' + E(label) + '</span></span>'; }
  function curs(o) { return Object.keys(o || {}).sort(function (a, b) { return a === 'EUR' ? -1 : b === 'EUR' ? 1 : a.localeCompare(b); }); }
  function fst(page) { return FS.st[page] || (FS.st[page] = { period: 'all', test: false, provider: '', state: '', positive: false, category: '' }); }
  function finQs(page, extra) {
    var st = fst(page); var q = ['period=' + encodeURIComponent(st.period)];
    if (st.test) q.push('test=include');
    (extra || []).forEach(function (k) { if (st[k]) q.push(k + '=' + encodeURIComponent(st[k] === true ? '1' : st[k])); });
    return q.join('&');
  }
  function bar(page, extraHtml) {
    var st = fst(page);
    var seg = [['30d', '30 jours'], ['6m', '6 mois'], ['2y', '2 ans'], ['all', 'Depuis le début']].map(function (x) {
      return '<button type="button" class="' + (st.period === x[0] ? 'on' : '') + '" aria-pressed="' + (st.period === x[0]) + '" onclick="V4.finSet(\'' + page + '\',\'period\',\'' + x[0] + '\')"><span>' + x[1] + '</span></button>';
    }).join('');
    return '<div class="v4-finbar"><div class="v4-filt" role="group" aria-label="Période">' + seg + '</div>'
      + '<label class="v4-chk"><input type="checkbox" ' + (st.test ? 'checked' : '') + ' onchange="V4.finSet(\'' + page + '\',\'test\',this.checked)"> <span>Inclure les comptes de test</span></label>'
      + (extraHtml || '') + '</div>';
  }
  V4.finSet = function (page, k, v) { fst(page)[k] = v; FS.sel[page] = null; V4.finLoad(page); };
  function finBox(page, where) {
    var id = 'v4-fin-' + page; var el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div'); el.id = id; el.className = 'v4-fin';
      var host = where || document.getElementById('page-' + page); if (!host) return null;
      host.insertBefore(el, where ? where.firstChild : (host.querySelector(':scope > .v4-after') || host.querySelector(':scope > .v4-kpis') || host.firstChild).nextSibling);
    }
    return el;
  }
  function curCards(totals, fn) {
    var cs = curs(totals); if (!cs.length) return '';
    return '<div class="v4-kpis">' + cs.map(function (c, i) { return fn(c, totals[c], i); }).join('') + '</div>';
  }
  function csvDl(name, head, rows) {
    var esc = function (v) { v = v == null ? '' : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var txt = '\ufeff' + [head].concat(rows).map(function (r) { return r.map(esc).join(';'); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  V4.finLoad = async function (page) {
    var cfg = FIN[page]; if (!cfg) return;
    var el = finBox(page, cfg.host ? cfg.host() : null); if (!el) return;
    if (!FS.d[page]) el.innerHTML = '<div class="v4-load"><span>Chargement…</span></div>';
    try { FS.d[page] = await api(FV + cfg.path(page)); FS.err[page] = ''; }
    catch (e) { FS.err[page] = (e && e.message) || 'erreur'; FS.d[page] = null; }
    V4.finRender(page);
    try { kpis(); } catch (_) { /* indicateurs */ }
  };
  V4.finRender = function (page) {
    var cfg = FIN[page]; var el = document.getElementById('v4-fin-' + page); if (!el || !cfg) return;
    if (FS.err[page]) { el.innerHTML = bar(page, cfg.bar ? cfg.bar() : '') + '<div class="v4-alert err" role="alert"><span><span>Lecture impossible :</span> ' + D(FS.err[page]) + '<small><span>Rien n\'est affiché à la place : jamais un zéro.</span></small></span><button type="button" onclick="V4.finLoad(\'' + page + '\')"><span>Réessayer</span></button></div>'; return; }
    var d = FS.d[page]; if (!d) return;
    el.innerHTML = bar(page, cfg.bar ? cfg.bar(d) : '') + cfg.render(d);
  };
  V4.finSel = function (page, i) { FS.sel[page] = i; var cfg = FIN[page]; if (cfg && cfg.fiche) cfg.fiche(i); };
  function list(page, items, cols, cells, emptyTxt) {
    if (!items.length) return '<div class="v4-empty"><span>' + (emptyTxt || 'Aucune ligne pour ces filtres.') + '</span></div>';
    return '<div class="v4-card" style="overflow-x:auto"><table class="v4-tbl"><thead><tr>' + cols.map(function (c, i) { return '<th scope="col"' + (i > 0 && i < cols.length - 1 ? ' class="hide-sm"' : '') + '><span>' + c + '</span></th>'; }).join('') + '</tr></thead><tbody>'
      + items.map(function (it, i) {
        var on = FS.sel[page] === i;
        return '<tr class="v4-r' + (on ? ' on' : '') + '" tabindex="0" aria-selected="' + on + '" onclick="V4.finSel(\'' + page + '\',' + i + ')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();V4.finSel(\'' + page + '\',' + i + ')}">'
          + cells(it).map(function (c, j) { return '<td' + (j > 0 && j < cols.length - 1 ? ' class="hide-sm"' : '') + '>' + c + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table><div class="v4-foot">' + D(items.length) + ' <span>lignes</span> · <span>Sélectionnez une ligne pour la fiche</span></div></div>';
  }
  function allocHtml(a) {
    if (!a) return '<div class="v4-load"><span>Chargement…</span></div>';
    var rows = (a.allocations || []).map(function (x) { return '<li><span>Crédit</span> ' + D(String(x.creditTxId).slice(-6)) + (x.bookingId ? ' (<span>réservation</span> ' + D(String(x.bookingId).slice(-6)) + ')' : '') + ' → <span>' + E(x.debitType === 'debit_withdrawal' ? 'retrait' : (x.debitType || 'débit')) + '</span> ' + D(String(x.debitTxId).slice(-6)) + ' · ' + MM(x.amountMinor, x.currency) + '</li>'; });
    var rec = (a.toReconcile || []).map(function (x) { return '<li class="v4-bad"><span>À rapprocher</span> : ' + D(String(x.debitTxId).slice(-6)) + ' · ' + MM(x.amountMinor, x.currency) + '</li>'; });
    var left = (a.creditsNotYetWithdrawn || []).map(function (x) { return '<li><span>Crédit pas encore retiré</span> ' + D(String(x.creditTxId).slice(-6)) + ' · ' + MM(x.amountMinor, x.currency) + '</li>'; });
    var all = rows.concat(rec, left);
    return (all.length ? '<ul class="v4-list">' + all.join('') + '</ul>' : '<div class="v4-empty"><span>Aucune affectation enregistrée : rien n\'est déduit d\'un nom ou d\'un montant.</span></div>') + '<p class="v4-note">' + E(a.basis || '') + '</p>';
  }
  var FIN = {};
  // ── Paiements
  FIN.payments = {
    host: function () { return document.querySelector('#page-payments .pp0812-g[data-g="payments"]'); },
    path: function () { return '/payments?' + finQs('payments', ['provider', 'state']); },
    bar: function (d) {
      var st = fst('payments'); var provs = {};
      ((d && d.items) || []).forEach(function (it) { if (it.provider && it.provider.id) provs[it.provider.id] = it.provider.name || it.provider.id; });
      if (st.provider && !provs[st.provider]) provs[st.provider] = st.provider;
      return '<label class="v4-chk"><span>Prestataire</span> <select aria-label="Prestataire" onchange="V4.finSet(\'payments\',\'provider\',this.value)"><option value="">Tous</option>' + Object.keys(provs).map(function (k) { return '<option value="' + E(k) + '"' + (st.provider === k ? ' selected' : '') + '>' + E(provs[k]) + '</option>'; }).join('') + '</select></label>'
        + '<label class="v4-chk"><span>État de la part du pro</span> <select aria-label="État de la part du prestataire" onchange="V4.finSet(\'payments\',\'state\',this.value)"><option value="">Tous</option>' + Object.keys(SHARE).map(function (k) { return '<option value="' + k + '"' + (st.state === k ? ' selected' : '') + '>' + E(SHARE[k][0]) + '</option>'; }).join('') + '</select></label>'
        + '<button type="button" class="v4-link" onclick="V4.finCsv(\'payments\')"><span>Exporter (CSV)</span></button>';
    },
    render: function (d) {
      var items = d.items || [];
      return '<h3 class="v4-h4" style="margin-top:0"><span>Paiements des réservations (une ligne par paiement réel)</span></h3>' + (d.feesKnown ? '' : '<p class="v4-note"><span>Frais de carte non transmis : le net HoPetSit reste « Inconnu » tant qu\'ils ne sont pas connus.</span></p>')
        + '<div class="v4-split"><div style="min-width:0">' + list('payments', items, ['Référence', 'Client → pro', 'Payé', 'État du pro'], function (it) {
          var sh = SHARE[it.providerShareState] || [it.providerShareState || 'Inconnu', 'b'];
          return ['<b data-no-i18n>' + E(it.ref) + '</b>' + (it.pairCount > 1 ? ' <small class="v4-tag"><span>même couple</span> ×' + D(it.pairCount) + '</small>' : '') + (it.isTest ? ' <small class="v4-tag"><span>test</span></small>' : ''),
            '<span data-no-i18n>' + E((it.client && it.client.name) || '—') + ' → ' + E((it.provider && it.provider.name) || '—') + '</span>',
            MM(it.collectedMinor, it.currency) + '<br><small>' + D(parisDT(it.paidAt)) + '</small>', pill(sh[0], sh[1])];
        }) + '</div><aside class="v4-card v4-side" id="v4-fin-payments-side" aria-label="Fiche du paiement">' + (FS.sel.payments != null ? '' : '<div class="v4-empty"><span>Sélectionnez un paiement pour voir les deux parts séparées et les références.</span></div>') + '</aside></div>';
    },
    fiche: async function (i) {
      V4.finRender('payments');
      var it = (FS.d.payments.items || [])[i]; var side = document.getElementById('v4-fin-payments-side'); if (!it || !side) return;
      V4.openSide(side);
      var c = it.currency; var sh = SHARE[it.providerShareState] || [it.providerShareState || 'Inconnu', 'b']; var who = it.whoMustAct || {};
      var head = '<div class="k"><span><span>Paiement</span> / ' + D((i + 1) + ' / ' + FS.d.payments.items.length) + '</span><button type="button" class="v4-x" onclick="V4.closeSide()" aria-label="Fermer">×</button></div><h2 data-no-i18n>' + E(it.ref) + '</h2>'
        + dl([['Client → prestataire', '<span data-no-i18n>' + E((it.client && it.client.name) || '—') + ' → ' + E((it.provider && it.provider.name) || '—') + '</span>'], ['Encaissé', MM(it.collectedMinor, c)], it.refundedMinor ? ['Remboursé', MM(it.refundedMinor, c)] : null, ['Payé le', D(parisDT(it.paidAt))]])
        + '<div class="v4-part g"><h4><span>Part du prestataire</span></h4>' + dl([['Montant', MM(it.providerShareMinor, c)], ['État', '<span>' + E(sh[0]) + '</span>'], ['Retraits liés', (it.providerShareRefs || []).length ? (it.providerShareRefs || []).map(function (r) { return D('V-' + String(r.withdrawalId).slice(-6)) + ' (' + MM(r.amountMinor, c) + ')'; }).join(', ') : '<span>Aucun</span>']]) + '</div>'
        + '<div class="v4-part o"><h4><span>Commission HoPetSit</span></h4>' + dl([['Commission brute', MM(it.commissionMinor, c)], ['Frais imputés', MM(it.feesMinor, c, 'Inconnu')], ['Net HoPetSit', MM(it.netHoPetSitMinor, c, 'Inconnu : exclu du disponible')], ['État', '<span>' + E(COMST[it.commissionState] || it.commissionState || 'Inconnu') + '</span>']]) + '</div>'
        + '<div class="v4-next"><h4><span>Qui doit agir</span></h4><p><b>' + E(ACTOR[who.actor] || who.actor || 'Inconnu') + '</b> — <span data-no-i18n>' + E(who.reason || '') + '</span></p></div>'
        + '<h4 class="v4-h4"><span>Références</span></h4>' + dl([['Paiement', D(it.ref)], ['Identifiant du paiement', it.paymentId ? D(it.paymentId) : '<span>Inconnu</span>'], ['Réservation', D(String(it.bookingId || '').slice(-6).toUpperCase())], ['Compte · moyen', D((it.account || '') + ' · ' + (it.channel || ''))], ['Règlement estimé', D(parisDT(it.settlementEstimatedAt) || '—')]]);
      side.innerHTML = head + '<h4 class="v4-h4"><span>Chronologie</span></h4><div id="v4-fp-tl" class="v4-load"><span>Chargement…</span></div><h4 class="v4-h4"><span>Affectations</span></h4><div id="v4-fp-al" class="v4-load"><span>Chargement…</span></div>'
        + '<div class="v4-acts"><button type="button" class="v4-link" onclick="V4.bkFiche(\'' + E(it.bookingId) + '\')"><span>Voir la réservation</span> ›</button></div>';
      try {
        var r = await Promise.all([api(FV + '/payments/' + encodeURIComponent(it.id)), api(FV + '/allocations?bookingId=' + encodeURIComponent(it.bookingId))]);
        var tl = document.getElementById('v4-fp-tl'); var al = document.getElementById('v4-fp-al');
        var WHAT = { booking_created: 'Réservation créée', payment_collected: 'Paiement encaissé', wallet_history_line: 'Ligne du portefeuille', wallet_credit: 'Crédit au portefeuille', refunded: 'Remboursé' };
        if (tl) { tl.className = ''; tl.innerHTML = '<ul class="v4-list">' + (r[0].timeline || []).map(function (x) { return '<li>' + D(parisDT(x.at)) + ' · <span>' + E(WHAT[x.what] || String(x.what || '').replace(/^withdrawal_/, 'Retrait : ')) + '</span>' + (x.ref ? ' · ' + D(x.ref) : '') + (x.amountMinor != null ? ' · ' + MM(x.amountMinor, c) : '') + (x.proof ? ' · <span>preuve</span> ' + D(x.proof) : '') + '</li>'; }).join('') + '</ul>'; }
        if (al) { al.className = ''; al.innerHTML = allocHtml(r[1]); }
      } catch (e) { var t2 = document.getElementById('v4-fp-tl'); if (t2) t2.innerHTML = '<div class="v4-alert err"><span>' + D(e.message) + '</span></div>'; }
    }
  };
  V4.finCsv = function (page) {
    var d = FS.d[page]; if (!d) return;
    if (page === 'payments') csvDl('paiements-v4.csv', ['ref', 'payé le', 'devise', 'client', 'prestataire', 'encaissé', 'remboursé', 'part prestataire', 'état part prestataire', 'commission brute', 'frais', 'net HoPetSit', 'identifiant paiement', 'réservation'],
      (d.items || []).map(function (it) { var k = function (m) { return m == null ? 'inconnu' : (m / 100).toFixed(2); }; return [it.ref, it.paidAt, it.currency, it.client && it.client.name, it.provider && it.provider.name, k(it.collectedMinor), k(it.refundedMinor), k(it.providerShareMinor), it.providerShareState, k(it.commissionMinor), k(it.feesMinor), k(it.netHoPetSitMinor), it.paymentId || '', it.bookingId]; }));
  };
  // ── Retraits des prestataires (dans l'onglet existant de Paiements)
  FIN.withdrawals = {
    host: function () { return document.querySelector('#page-payments .pp0812-g[data-g="withdrawals"]'); },
    path: function () { return '/withdrawals?' + finQs('withdrawals', ['state']); },
    bar: function (d) { var st = fst('withdrawals'); var S2 = (d && d.states) || {}; return '<label class="v4-chk"><span>État</span> <select aria-label="État du retrait" onchange="V4.finSet(\'withdrawals\',\'state\',this.value)"><option value="">Tous</option>' + Object.keys(S2).map(function (k) { return '<option value="' + k + '"' + (st.state === k ? ' selected' : '') + '>' + E(S2[k]) + '</option>'; }).join('') + '</select></label>'; },
    render: function (d) {
      var cards = curCards(d.totals, function (c, t, i) { return card(['o', 'b', 'g'][i % 3], 'Retraits · ' + c, MM(t.amountMinor, c), D(t.count) + ' <span>retraits sur la période</span>', '<span>Une demande déplace la dette vers « en cours » une seule fois</span>', null, i === 0); });
      return cards + '<div class="v4-split"><div style="min-width:0">' + list('withdrawals', d.items || [], ['Référence', 'Prestataire', 'Montant', 'État'], function (it) {
        var tone = /settled/.test(it.state) ? 'g' : /rejected|returned|uncertain/.test(it.state) ? 'p' : 'b';
        return ['<b data-no-i18n>' + E(it.ref) + '</b>' + (it.isTest ? ' <small class="v4-tag"><span>test</span></small>' : ''), '<span data-no-i18n>' + E((it.provider && it.provider.name) || '—') + '</span>', MM(it.amountMinor, it.currency) + '<br><small>' + D(parisDT(it.requestedAt)) + '</small>', pill(it.stateLabel || it.state, tone)];
      }) + '</div><aside class="v4-card v4-side" id="v4-fin-withdrawals-side" aria-label="Fiche du retrait"><div class="v4-empty"><span>Sélectionnez un retrait.</span></div></aside></div>';
    },
    fiche: function (i) {
      V4.finRender('withdrawals');
      var it = (FS.d.withdrawals.items || [])[i]; var side = document.getElementById('v4-fin-withdrawals-side'); if (!it || !side) return;
      V4.openSide(side); var c = it.currency;
      side.innerHTML = '<div class="k"><span><span>Retrait</span> / ' + D((i + 1) + ' / ' + FS.d.withdrawals.items.length) + '</span><button type="button" class="v4-x" onclick="V4.closeSide()" aria-label="Fermer">×</button></div><h2 data-no-i18n>' + E(it.ref) + '</h2>'
        + dl([['Prestataire', '<span data-no-i18n>' + E((it.provider && it.provider.name) || '—') + '</span>'], ['Montant', MM(it.amountMinor, c)], ['Devise', D(c)], ['État', '<span>' + E(it.stateLabel || it.state) + '</span>'],
          ['Demandé le', D(parisDT(it.requestedAt))], ['Réglé le', it.settledAt ? D(parisDT(it.settledAt)) : (it.expectedSettlementAt ? '<span>Pas encore · prévu vers le</span> ' + D(parisDT(it.expectedSettlementAt)) : '<span>Pas encore</span>')],
          ['Compte', it.accountMasked ? D(it.accountMasked) : '<span>Inconnu</span>'], ['Référence', it.reference ? D(it.reference) : '<span>Aucune</span>'], ['Identifiant de requête', it.requestId ? D(it.requestId) : '<span>Aucun</span>'],
          ['Motif', it.reason ? '<span data-no-i18n>' + E(it.reason) + '</span>' : '<span>Aucun</span>'], ['Dernière preuve', it.lastProof ? D(it.lastProof) + ' · ' + D(parisDT(it.lastProofAt)) : '<span>Aucune preuve datée</span>'],
          ['À rapprocher', it.toReconcileMinor ? MM(it.toReconcileMinor, c) : D(money(0, c))]])
        + (it.receiptIsNotArrival ? '<div class="v4-alert stale"><span><span>Accusé de réception seulement : l\'arrivée sur l\'IBAN n\'est pas prouvée. Ne pas renvoyer.</span></span></div>' : '')
        + (it.state === 'uncertain' ? '<div class="v4-alert err"><span><span>Statut incertain : interroger Airwallex avant toute nouvelle instruction.</span></span></div>' : '')
        + '<h4 class="v4-h4"><span>Paiements à l\'origine (affectations)</span></h4>' + ((it.sources || []).length ? '<ul class="v4-list">' + it.sources.map(function (x) { return '<li><span>Crédit</span> ' + D(String(x.creditTxId).slice(-6)) + (x.bookingId ? ' · <span>réservation</span> ' + D(String(x.bookingId).slice(-6).toUpperCase()) : ' · <span>réservation inconnue</span>') + ' · ' + MM(x.amountMinor, c) + '</li>'; }).join('') + '</ul>' : '<div class="v4-empty"><span>À rapprocher : aucune preuve d\'affectation.</span></div>')
        + '<p class="v4-note"><span>Le traitement des retraits et le marquage « viré » restent plus bas, derrière une confirmation.</span></p>';
    }
  };
  // ── Portefeuilles
  FIN.wallets = {
    path: function () { return '/wallets?' + finQs('wallets', ['positive']); },
    bar: function () { var st = fst('wallets'); return '<label class="v4-chk"><input type="checkbox" ' + (st.positive ? 'checked' : '') + ' onchange="V4.finSet(\'wallets\',\'positive\',this.checked)"> <span>Soldes positifs seulement</span></label>'; },
    render: function (d) {
      var cards = curCards(d.totals, function (c, t, i) { return card(['o', 'b', 'g'][i % 3], 'Dû aux prestataires · ' + c, MM((Number(t.availableMinor) || 0) + (Number(t.inProgressMinor) || 0), c), '<span>Retirable</span> ' + MM(t.availableMinor, c) + ' · <span>en cours de virement</span> ' + MM(t.inProgressMinor, c) + ' · <span>déjà viré</span> ' + MM(t.alreadySentMinor, c), D(t.count) + ' <span>portefeuilles</span> · <span>somme protégée</span>', null, i === 0); });
      return cards + '<div class="v4-split"><div style="min-width:0">' + list('wallets', d.items || [], ['Prestataire', 'Disponible', 'Retrait en cours', 'Déjà viré'], function (it) {
        return ['<b data-no-i18n>' + E((it.provider && it.provider.name) || '—') + '</b>' + (it.isTest ? ' <small class="v4-tag"><span>test</span></small>' : '') + (it.mixedCurrencies ? ' <small class="v4-tag"><span>plusieurs devises</span></small>' : ''), MM(it.availableMinor, it.currency), MM(it.inProgressMinor, it.currency), MM(it.alreadySentMinor, it.currency)];
      }, 'Aucun portefeuille pour ces filtres.') + '</div><aside class="v4-card v4-side" id="v4-fin-wallets-side" aria-label="Fiche du portefeuille"><div class="v4-empty"><span>Sélectionnez un prestataire.</span></div></aside></div>';
    },
    fiche: async function (i) {
      V4.finRender('wallets');
      var it = (FS.d.wallets.items || [])[i]; var side = document.getElementById('v4-fin-wallets-side'); if (!it || !side) return;
      V4.openSide(side); var c = it.currency;
      side.innerHTML = '<div class="k"><span><span>Portefeuille</span></span><button type="button" class="v4-x" onclick="V4.closeSide()" aria-label="Fermer">×</button></div><h2 data-no-i18n>' + E((it.provider && it.provider.name) || '—') + '</h2>'
        + dl([['Disponible (retirable)', MM(it.availableMinor, c)], ['Retrait en cours', MM(it.inProgressMinor, c)], ['Déjà viré', MM(it.alreadySentMinor, c)], ['Dernier mouvement', D(parisDT(it.lastMoveAt))], ['Mouvements', D(it.movesCount)]])
        + '<p class="v4-note"><span>Cumul des crédits depuis le début :</span> ' + MM(it.creditedCumulativeMinor, c) + ' — <b><span>ce n\'est PAS le solde.</span></b></p>'
        + '<h4 class="v4-h4"><span>Affectations</span></h4><div id="v4-fw-al" class="v4-load"><span>Chargement…</span></div>';
      try { var a = await api(FV + '/allocations?providerId=' + encodeURIComponent(it.provider.id) + '&role=' + encodeURIComponent(it.provider.role)); var al = document.getElementById('v4-fw-al'); if (al) { al.className = ''; al.innerHTML = allocHtml(a); } }
      catch (e) { var a2 = document.getElementById('v4-fw-al'); if (a2) a2.innerHTML = '<div class="v4-alert err"><span>' + D(e.message) + '</span></div>'; }
    }
  };
  // ── Boutique
  var CAT = { paid: ['Payés', 'g'], gift: ['Cadeaux', 'b'], trial: ['Essais', 'b'], refunded: ['Remboursés', 'p'], test: ['Tests', 'o'], untraced: ['Sans trace de paiement', 'p'], duplicate: ['Doublons (comptés une fois)', 'o'] };
  FIN.boosts = {
    path: function () { return '/shop?' + finQs('boosts', ['category']); },
    bar: function (d) { var st = fst('boosts'); var n = (d && d.counts) || {}; return '<div class="v4-filt" role="group" aria-label="Catégorie"><button type="button" class="' + (st.category ? '' : 'on') + '" onclick="V4.finSet(\'boosts\',\'category\',\'\')"><span>Toutes</span></button>' + Object.keys(CAT).map(function (k) { return '<button type="button" class="' + (st.category === k ? 'on' : '') + '" aria-pressed="' + (st.category === k) + '" onclick="V4.finSet(\'boosts\',\'category\',\'' + k + '\')"><span>' + CAT[k][0] + '</span> ' + D(n[k] == null ? 0 : n[k]) + '</button>'; }).join('') + '</div>'; },
    render: function (d) {
      var cards = curCards(d.paidTotals, function (c, t, i) { return card(['g', 'b', 'o'][i % 3], 'Ventes payées · ' + c, MM(t.amountMinor, c), D(t.count) + ' <span>ventes</span> · <span>frais</span> ' + MM(t.feeMinor, c, 'Inconnus'), '<span>Cadeaux, essais et remboursements à part ; une vente jamais comptée deux fois</span>', null, i === 0); });
      var ch = (d.feesByChannel || []).length ? '<div class="v4-card" style="margin-bottom:18px;overflow-x:auto"><div class="v4-card-h"><h3><span>Frais par canal</span></h3></div><table class="v4-tbl"><thead><tr><th scope="col"><span>Canal</span></th><th scope="col"><span>Ventes</span></th><th scope="col"><span>Brut</span></th><th scope="col"><span>Frais</span></th></tr></thead><tbody>' + d.feesByChannel.map(function (x) { return '<tr><td data-no-i18n>' + E(x.channel) + ' · ' + E(x.currency) + '</td><td>' + D(x.count) + '</td><td>' + MM(x.grossMinor, x.currency) + '</td><td>' + MM(x.feeMinor, x.currency) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '';
      return cards + ch + '<div class="v4-split"><div style="min-width:0">' + list('boosts', d.items || [], ['Produit', 'Client', 'Montant', 'État'], function (it) {
        var ca = CAT[it.category] || [it.category, 'b'];
        return ['<b data-no-i18n>' + E(it.shopProduct || it.product || '—') + '</b><br><small data-no-i18n>' + E(it.channel || '') + '</small>', '<span data-no-i18n>' + E(it.userName || '—') + '</span>', MM(it.amountMinor, it.currency) + (it.estimated ? ' <small><span>(estimé)</span></small>' : '') + '<br><small>' + D(parisDT(it.purchasedAt)) + '</small>', pill(ca[0], ca[1])];
      }) + '</div><aside class="v4-card v4-side" id="v4-fin-boosts-side" aria-label="Fiche de la vente"><div class="v4-empty"><span>Sélectionnez une vente.</span></div></aside></div>';
    },
    fiche: function (i) {
      V4.finRender('boosts');
      var it = (FS.d.boosts.items || [])[i]; var side = document.getElementById('v4-fin-boosts-side'); if (!it || !side) return;
      V4.openSide(side); var ca = CAT[it.category] || [it.category, 'b'];
      side.innerHTML = '<div class="k"><span><span>Vente</span></span><button type="button" class="v4-x" onclick="V4.closeSide()" aria-label="Fermer">×</button></div><h2 data-no-i18n>' + E(it.shopProduct || it.product || '—') + '</h2>'
        + dl([['Catégorie', '<span>' + E(ca[0]) + '</span>'], ['Client', '<span data-no-i18n>' + E(it.userName || '—') + '</span>'], ['Montant', MM(it.amountMinor, it.currency)], ['Frais', MM(it.feeMinor, it.currency, 'Inconnus')],
          it.giftedValue ? ['Valeur offerte', D(it.giftedValue)] : null, ['Canal · plate-forme', D((it.channel || '') + ' · ' + (it.platform || ''))], ['Date', D(parisDT(it.purchasedAt))],
          ['Identifiant du paiement', it.paymentId ? D(it.paymentId) : '<span>Inconnu</span>'], ['Facture', it.invoiceId ? D(it.invoiceId) : '<span>Aucune</span>'], it.duplicateOf ? ['Doublon de', D(it.duplicateOf)] : null]);
    }
  };
  // ── Comptabilité
  FIN.accounting = {
    path: function () { var st = fst('accounting'); return '/books' + (st.from || st.to ? '?' + ['from=' + encodeURIComponent(st.from || ''), 'to=' + encodeURIComponent(st.to || '')].join('&') : ''); },
    bar: function () { return '<button type="button" class="v4-link" onclick="V4.booksCsv()"><span>Exporter le rapprochement (CSV)</span></button>'; },
    render: function (d) {
      var snap = (d.snapshot || []).map(function (s2, i) {
        var c = s2.currency; var ok2 = s2.state === 'ok';
        return '<div class="v4-card v4-snap"><div class="v4-card-h"><h3><span>Rapprochement</span> · ' + D(c) + '</h3>' + pill(ok2 ? 'Rapproché' : 'À vérifier', ok2 ? 'g' : 'p') + '</div>'
          + dl([['Solde réglé (compte ' + (s2.account || '') + ')', MM(s2.settledBalanceMinor, c, 'À vérifier')], ['Dû aux prestataires', MM(s2.owedToProvidersMinor, c)], ['Prestations bloquées', MM(s2.blockedServicesMinor, c)], ['Autres engagements', MM(s2.otherCommitmentsMinor, c)], ['Retraits société engagés', MM(s2.companyEngagedMinor, c)], ['Gains HoPetSit restants', MM(s2.companyGainsLeftMinor, c, 'À vérifier')],
            ['Écart', s2.gapMinor == null ? '<span>À vérifier</span>' : MM(s2.gapMinor, c) + ' <small><span>' + (s2.gapMinor > 0 ? 'argent non attribué' : s2.gapMinor < 0 ? 'le solde ne couvre pas ce qui est dû' : 'aucun') + '</span></small>'],
            ['Couvert', s2.covered == null ? '<span>À vérifier</span>' : '<span>' + (s2.covered ? 'Oui' : 'Non') + '</span>']])
          + ((s2.unattributed || []).length ? '<p class="v4-note"><span>Non attribué :</span> ' + s2.unattributed.map(function (u) { return E(u.kind) + ' ' + MM(u.amountMinor, c) + ' (' + D(u.count) + ')'; }).join(' · ') + '</p>' : '')
          + ((s2.uncertain || []).length ? '<p class="v4-note v4-bad"><span>Incertain :</span> ' + s2.uncertain.map(function (u) { return E(u.kind) + ' ' + D(u.ref) + ' ' + MM(u.amountMinor, c); }).join(' · ') + '</p>' : '') + '</div>';
      }).join('');
      var days = (d.days || []).slice(0, 60);
      return '<p class="v4-note"><span>' + E(d.note || '') + '</span></p><div class="v4-snaps">' + snap + '</div>'
        + '<div class="v4-card" style="overflow-x:auto;margin-bottom:18px"><div class="v4-card-h"><h3><span>Par jour et par devise</span></h3><small style="color:#714B39"><span>60 derniers jours affichés ; l\'export contient tout</span></small></div><table class="v4-tbl"><thead><tr>'
        + ['Jour', 'Devise', 'Encaissé', 'Commission', 'Part des pros', 'Remboursé', 'Frais', 'Boutique', 'Identité', 'Retraits pros', 'Retraits société'].map(function (h) { return '<th scope="col"><span>' + h + '</span></th>'; }).join('') + '</tr></thead><tbody>'
        + days.map(function (x) { var c = x.currency; return '<tr><td>' + D(x.date) + '</td><td>' + D(c) + '</td><td>' + MM(x.collectedMinor, c) + '</td><td>' + MM(x.commissionMinor, c) + '</td><td>' + MM(x.providerShareMinor, c) + '</td><td>' + MM(x.refundsMinor, c) + '</td><td>' + MM(x.feesMinor, c) + '</td><td>' + MM(x.shopMinor, c) + '</td><td>' + MM(x.identityMinor, c) + '</td><td>' + MM(x.providerWithdrawalsMinor, c) + '</td><td>' + MM(x.companyWithdrawalsMinor, c) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
  };
  V4.booksCsv = async function () {
    try {
      var r = await fetch(API_URL + FV + '/books?format=csv', { headers: { Authorization: 'Bearer ' + ADMIN_TOKEN } });
      if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
      var b = await r.blob(); var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'comptabilite-rapprochement.csv'; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { showToast('Export impossible : ' + e.message, 'error'); }
  };
  // Paiements : une carte par devise (lue sur /finance-v4/payments, mêmes filtres que la liste)
  KPI.payments = function () {
    var d = FS.d.payments; if (!d) return FS.err.payments ? card('p', 'Paiements', null, '<span>Lecture impossible</span>', '') : null;
    var tones = ['o', 'b', 'g', 'p']; var cs = curs(d.totals);
    if (!cs.length) return card('o', 'Paiements', D(num(0)), '<span>Aucun paiement sur la période</span>', '', null, true);
    var st = fst('payments'); var per = { '30d': '30 jours', '6m': '6 mois', '2y': '2 ans', all: 'depuis le début' }[st.period];
    return cs.map(function (c, i) { var t = d.totals[c];
      return card(tones[i % 4], 'Paiements · ' + c, MM(t.collectedMinor, c), '<span>Part des pros</span> ' + MM(t.providerShareMinor, c) + ' · <span>Commission brute</span> ' + MM(t.commissionMinor, c) + ' · <span>Net HoPetSit</span> ' + MM(t.netHoPetSitMinor, c, 'Inconnu (frais inconnus)'),
        D(t.count) + ' <span>paiements</span> · <span>' + per + '</span>' + (st.test ? ' · <span>tests compris</span>' : ' · <span>tests exclus</span>') + (t.refundedMinor ? ' · <span>remboursé</span> ' + MM(t.refundedMinor, c) : '') + ' · <span>devise jamais additionnée</span>', null, i === 0); }).join('');
  };
  KPI.accounting = function () {
    var d = FS.d.accounting; if (!d) return FS.err.accounting ? card('p', 'Rapprochement', null, '<span>Lecture impossible</span>', '') : null;
    var tones = ['o', 'b', 'g'];
    return (d.snapshot || []).map(function (x, i) { var c = x.currency; var ok2 = x.state === 'ok';
      return card(tones[i % 3], 'Rapprochement · ' + c, ok2 ? '<span>Rapproché</span>' : { unk: 'À vérifier' }, '<span>Écart</span> ' + MM(x.gapMinor, c, 'à vérifier') + ' · <span>dû aux pros</span> ' + MM(x.owedToProvidersMinor, c), '<span>Par devise, sur tout l\'historique ; ne libère jamais de fonds</span>', null, i === 0); }).join('') || null;
  };
  // Indicateurs des pages Finances qui gardent leurs routes (lecture du cache des chargements existants)
  KPI.pawfollow = function () {
    var d = C('/admin/pawfollow-subscriptions'); if (!d) return null;
    var rows = (d.rows || []).filter(function (r) { return !String(r.plan || '').startsWith('premium_'); });
    var soon = rows.filter(function (r) { var t = new Date(r.expiry || 0).getTime(); return t && t > Date.now() && t - Date.now() < 7 * 864e5; }).length;
    var fam = rows.filter(function (r) { return /fam/i.test(String(r.plan || '')); }).length;
    var sc = '<span>Droits en cours, avec leur date de fin réelle</span>' + readAt();
    return card('o', 'Suivis actifs', D(num(rows.length)), '<span>Fin des droits dans la liste</span>', sc, null, true)
      + card('p', 'Fin sous 7 jours', D(num(soon)), '<span>Aucun renouvellement supposé</span>', sc)
      + card('b', 'Formules Famille', D(num(fam)), '<span>Accès GPS jamais déduit automatiquement</span>', sc);
  };
  KPI.pawpremium = function () {
    var d = C('/admin/pawfollow-subscriptions'); if (!d) return null;
    var rows = (d.rows || []).filter(function (r) { return String(r.plan || '').startsWith('premium_'); });
    var soon = rows.filter(function (r) { var t = new Date(r.expiry || 0).getTime(); return t && t > Date.now() && t - Date.now() < 7 * 864e5; }).length;
    var sc = '<span>Droits Premium en cours</span>' + readAt();
    return card('o', 'Premium actifs', D(num(rows.length)), '<span>Cadeaux et achats compris</span>', sc, null, true)
      + card('p', 'Expirent sous 7 jours', D(num(soon)), '<span>Jamais de renouvellement inventé</span>', sc)
      + card('b', 'Annuels', D(num(rows.filter(function (r) { return r.plan === 'premium_yearly'; }).length)), '<span>Les autres sont mensuels</span>', sc);
  };
  KPI.invoices = function () {
    var d = C('/admin/invoices'); if (!d) return null;
    var l = d.invoices || [];
    var nums = l.map(function (x) { return x.number || x.invoiceNumber || ''; }).filter(Boolean).sort();
    var sc = '<span>Liste affichée (type choisi)</span>' + readAt();
    return card('o', 'Factures', D(num(d.count != null ? d.count : l.length)), '<span>Numérotation et séquence inchangées</span>', sc, null, true)
      + card('b', 'Dernier numéro', nums.length ? '<span data-no-i18n>' + E(nums[nums.length - 1]) + '</span>' : { unk: 'Aucun' }, '<span>Chaque document lié à sa transaction</span>', sc)
      + card('g', 'Devises', D(num(Object.keys(l.reduce(function (a, x) { a[x.currency || 'EUR'] = 1; return a; }, {})).length)), '<span>Jamais additionnées</span>', sc);
  };
  KPI.iban = function () {
    var p2 = C('/admin/iban-payouts/pending'), b2 = C('/bank-accounts/admin/all'); if (!p2 && !b2) return null;
    var by = {}; ((p2 && p2.items) || []).forEach(function (x) { var c = String(x.currency || 'EUR').toUpperCase(); by[c] = Math.round(((by[c] || 0) + (Number(x.amount) || 0)) * 100) / 100; });
    var t = (b2 && b2.totals) || {};
    var sc = '<span>Vérifications de comptes et SEPA manuel, séparés</span>' + readAt();
    return card('o', 'Virements manuels en attente', p2 ? D(num(p2.count)) : null, p2 && p2.count ? money1(by) : '<span>Rien à virer à la main</span>', sc, null, true)
      + card('b', 'Comptes bancaires', b2 ? D(num(t.accounts)) : null, b2 ? D(t.active || 0) + ' <span>actifs</span>' : '', sc)
      + card('p', 'Sans compte par défaut', b2 ? D(num(t.defaultMissing)) : null, '<span>Marquer « viré » exige une référence et une confirmation</span>', sc);
  };

  // ── Pilotage / Revenus et commission : 3 montants par devise (GET /admin/company-balance, calcul serveur de FLO
  //    du 21/12, inchangé) + ventes du jour par source (GET /admin/pilotage1712?period=today). Lecture seule.
  var INC = V4.inc = { cb: null, cbErr: '', day: null, dayErr: '', cur: '', sel: 'commissions', why: false, at: 0 };
  V4.incomeLoad = async function () {
    var box = document.getElementById('v4-income'); if (!box) return;
    if (!INC.cb && !INC.cbErr) box.innerHTML = '<div class="v4-load"><span>Chargement…</span></div>';
    var r = await Promise.all([
      api('/admin/company-balance').then(function (d) { return { d: d }; }, function (e) { return { e: (e && e.message) || 'erreur' }; }),
      api('/admin/pilotage1712?period=today').then(function (d) { return { d: d }; }, function (e) { return { e: (e && e.message) || 'erreur' }; })
    ]);
    INC.cb = r[0].d || null; INC.cbErr = r[0].e || '';
    if (INC.cb) window._cb2112 = INC.cb; // 21/12 (FLO) — même plafond et même destination pour la fenêtre « Retirer »
    INC.day = r[1].d || null; INC.dayErr = r[1].e || '';
    INC.at = Date.now();
    V4.incomeRender();
  };
  var SRC = [['commissions', 'Commissions', 'o'], ['kyc', 'Ventes identité', 'b'], ['shop', 'Boutique', 'g']];
  function incCurs() {
    var s = {};
    ((INC.cb && INC.cb.currencies) || []).forEach(function (c) { s[c.currency] = 1; });
    if (INC.day) SRC.forEach(function (x) { Object.keys((INC.day[x[0]] || {}).byCurrency || {}).forEach(function (c) { s[c] = 1; }); });
    return Object.keys(s).sort(function (a, b) { return a === 'EUR' ? -1 : b === 'EUR' ? 1 : a.localeCompare(b); });
  }
  function daySrc(key, cur) {
    if (!INC.day) return null;
    var b = ((INC.day[key] || {}).byCurrency || {})[cur];
    if (!b) return { gross: 0, count: 0, fee: 0, net: 0, known: true };
    var known = !(Number(b.feeUnknown) > 0);
    return { gross: Number(b.gross) || 0, count: Number(b.count) || 0, fee: known ? Number(b.fee) || 0 : null, net: known ? Math.round(((Number(b.gross) || 0) - (Number(b.fee) || 0)) * 100) / 100 : null, known: known };
  }
  V4.incCur = function (c) { INC.cur = c; V4.incomeRender(); };
  V4.incSel = function (k) { INC.sel = k; V4.incomeRender(); V4.openSide(document.getElementById('v4-inc-side')); };
  V4.incWhy = function () { INC.why = !INC.why; V4.incomeRender(); };
  V4.incomeRender = function () {
    var box = document.getElementById('v4-income'); if (!box) return;
    var curs = incCurs(); if (!INC.cur || curs.indexOf(INC.cur) < 0) INC.cur = curs[0] || 'EUR';
    var cur = INC.cur; var m = function (v) { return D(money(v, cur)); };
    var cb = INC.cb; var c = cb && (cb.currencies || []).find(function (x) { return x.currency === cur; });
    var known = !!(cb && cb.availableKnown !== false);
    // Plafond V4 (02-FINANCES, calcul serveur, bloc v4 de company-balance) : null = « À vérifier ».
    var v4b = cb && cb.v4; var vc = v4b && (v4b.currencies || []).find(function (x) { return x.currency === cur; });
    var capOk = !!(vc && vc.capMinor != null);
    var capVal = capOk ? (v4b.active ? Number(vc.cap) : Math.min(c ? Number(c.withdrawable) || 0 : 0, Number(vc.cap))) : null;
    var WHYL = { frais_inconnus: 'frais de carte inconnus', solde_pas_recent: 'solde Airwallex pas lu récemment', devise: 'devise du compte bancaire inconnue', non_rapproche: 'données pas rapprochées', rapproche: 'données pas rapprochées', incertain: 'opération incertaine à couvrir' };
    var whyTxt = vc ? (vc.why || []).map(function (w) { return WHYL[w] || w; }).join(' ; ') : 'plafond V4 illisible';
    var mn = function (x) { return x == null ? '<span>À vérifier</span>' : D(money(Number(x) / (DIGITS0[cur] ? 1 : 100), cur)); };
    var at = INC.at ? ' · <span>lu à</span> ' + D(hhmm(INC.at)) : '';
    var scope = '<span>Tout l\'historique</span> · ' + D(cur) + ' · <span>calcul du serveur, aucun filtre ne change ce plafond</span>' + at;
    var cards;
    if (!cb) {
      cards = card('o', 'Disponible HoPetSit', null, '<span>Calcul impossible pour le moment</span>' + (INC.cbErr ? ' : ' + D(INC.cbErr) : '') + '. <span>Rien n\'est proposé au retrait.</span>', scope, null, true)
        + card('b', 'Dû aux prestataires', null, '<span>Somme protégée</span>', scope) + card('g', 'Attend pour toi', null, '<span>Gains pas encore réglés</span>', scope);
    } else {
      var pv = (c && c.providers) || {}; var pf = (c && c.pendingForYou) || {};
      var dates = (pf.byDate || []).slice(0, 2).map(function (x) { return m(x.amount) + ' <span>vers le</span> ' + D(String(x.date || '').slice(8, 10) + '/' + String(x.date || '').slice(5, 7)); }).join(' · ');
      cards = card('o', 'Disponible HoPetSit', capOk ? m(capVal) : { unk: 'À vérifier' },
        capOk ? '<span>Limité par</span> <span>' + (vc.limitedBy === 'gains' ? 'les gains restants' : 'la trésorerie libre') + '</span>' + (c && c.swept ? ' · <span>après</span> ' + m(c.swept) + ' <span>déjà retirés</span>' : '')
          : '<span>Retrait désactivé · motif :</span> <span>' + E(whyTxt || 'données incomplètes') + '</span>', scope + (v4b ? ' · <span>' + (v4b.active ? 'plafond V4 actif' : 'plafond V4 (interrupteur éteint : le plus petit des deux)') + '</span>' : ''), null, true)
        + card('b', 'Dû aux prestataires', c ? m(pv.total) : m(0), c ? '<span>Portefeuilles</span> ' + m(pv.wallets) + ' · <span>retraits en attente</span> ' + m(pv.pendingWithdrawals) + ' · <span>à verser</span> ' + m(pv.unreleased) : '<span>Aucun montant dans cette devise</span>', '<span>Somme protégée, jamais retirable par HoPetSit</span>' + at)
        + card('g', 'Attend pour toi', c ? m(pf.total) : m(0), dates || '<span>Rien en attente de règlement</span>', '<span>Gains pas encore réglés par Airwallex (environ</span> ' + D(cb.delayDays || 10) + ' <span>jours)</span>' + at);
    }
    var seg = curs.length > 1 ? '<div class="v4-filt" role="group" aria-label="Devise" style="margin:-6px 0 14px">' + curs.map(function (x) { return '<button type="button" class="' + (x === cur ? 'on' : '') + '" aria-pressed="' + (x === cur) + '" onclick="V4.incCur(\'' + E(x) + '\')">' + D(x) + '</button>'; }).join('') + '<span style="align-self:center;font-size:13px;color:#714B39"><span>Devises jamais additionnées</span></span></div>' : '';
    var links = '<div class="v4-links">' + [['payments', 'Paiements'], ['identity', 'Identité (KYC)'], ['boosts', 'Boutique'], ['accounting', 'Comptabilité']].map(function (l) { return '<button type="button" class="v4-link" onclick="V4.go(\'' + l[0] + '\')"><span>' + l[1] + '</span> ›</button>'; }).join('') + '</div>';
    // Ventes du jour
    var rows = SRC.map(function (x) { return { k: x[0], t: x[1], tone: x[2], v: daySrc(x[0], cur) }; });
    var unk = '<span>Inconnu</span>';
    var tb = !INC.day
      ? '<div class="v4-empty">' + (INC.dayErr ? '<span>Ventes du jour illisibles :</span> ' + D(INC.dayErr) + ' <button type="button" class="v4-link" onclick="V4.incomeLoad()"><span>Réessayer</span></button>' : '<span>Chargement…</span>') + '</div>'
      : '<table class="v4-tbl"><thead><tr><th scope="col"><span>Source</span></th><th scope="col"><span>Brut</span></th><th scope="col" class="hide-sm"><span>Frais</span></th><th scope="col"><span>Net (frais connus)</span></th></tr></thead><tbody>'
        + rows.map(function (r) {
          var v = r.v;
          return '<tr class="v4-r' + (INC.sel === r.k ? ' on' : '') + '" tabindex="0" aria-selected="' + (INC.sel === r.k) + '" onclick="V4.incSel(\'' + r.k + '\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();V4.incSel(\'' + r.k + '\')}">'
            + '<td><span>' + r.t + '</span></td><td>' + m(v.gross) + '</td><td class="hide-sm">' + (v.fee === null ? unk : m(v.fee)) + '</td>'
            + '<td><span class="v4-pill ' + (v.net === null ? 'o' : 'g') + '">' + (v.net === null ? '<span>Frais inconnus</span>' : m(v.net)) + '</span></td></tr>';
        }).join('') + '</tbody></table><div class="v4-foot">' + D(rows.length) + ' <span>sources</span> · <span>ventes payées aujourd\'hui (heure de Paris), comptes de test, cadeaux et remboursements exclus</span> · <span>Sélectionnez une ligne pour le détail</span></div>';
    var sel = rows.find(function (r) { return r.k === INC.sel; }) || rows[0];
    var sv = sel.v || { gross: null, fee: null, net: null };
    var avail = c && known ? c.available : null;
    var free = c && known ? Math.round((c.available - c.owedInAvailable) * 100) / 100 : null;
    var side = '<div class="k"><span><span>Détail</span> / ' + D((rows.indexOf(sel) + 1) + ' / ' + rows.length) + '</span><button type="button" class="v4-x" onclick="V4.closeSide()" aria-label="Fermer">×</button></div>'
      + '<h2><span>' + sel.t + '</span></h2><div class="v4-dl">'
      + '<div><span><span>Brut du jour</span></span><b>' + (sv.gross === null ? unk : m(sv.gross)) + '</b></div>'
      + '<div><span><span>Ventes payées aujourd\'hui</span></span><b>' + (sv.count == null ? unk : D(sv.count)) + '</b></div>'
      + '<div><span><span>Frais</span></span><b>' + (sv.fee === null ? unk : m(sv.fee)) + '</b></div>'
      + '<div><span><span>Net</span></span><b style="color:#056843">' + (sv.net === null ? unk : m(sv.net)) + '</b></div></div>'
      + '<h4 style="margin:18px 0 6px;font-size:18px"><span>Plafond HoPetSit</span> · ' + D(cur) + '</h4><div class="v4-dl">'
      + (vc ? '<div><span><span>Gains réglés admissibles (commissions, identité, boutique)</span></span><b>' + mn((vc.inputsMinor.commissions || 0) + (vc.inputsMinor.identites || 0) + (vc.inputsMinor.boutique || 0)) + '</b></div>'
        + (vc.inputsMinor.corrections ? '<div><span><span>Frais de carte et corrections</span></span><b>− ' + mn((vc.inputsMinor.corrections || 0) - ((vc.detailMinor || {}).sweepReturnFees || 0)) + '</b></div>' : '')
        + ((vc.detailMinor || {}).sweepReturnFees ? '<div><span><span>Frais des anciens retraits revenus sur le même compte</span></span><b>− ' + mn(vc.detailMinor.sweepReturnFees) + '</b></div>' : '')
        + '<div><span><span>Déjà retiré + engagé</span></span><b>− ' + mn((vc.inputsMinor.retire || 0) + (vc.inputsMinor.engage || 0)) + '</b></div>'
        + '<div><span><span>Gains restants</span></span><b>' + mn(vc.gainsMinor) + '</b></div>'
        + '<div><span><span>Solde réglé du compte</span></span><b>' + (vc.flags && vc.flags.recent ? mn(vc.inputsMinor.banque) : '<span>À vérifier</span>') + '</b></div>'
        + '<div><span><span>Dû aux pros · bloqué · autres engagements</span></span><b>− ' + mn(vc.inputsMinor.pros) + ' · ' + mn(vc.inputsMinor.bloque) + ' · ' + mn(vc.inputsMinor.reserves) + '</b></div>'
        + '<div><span><span>Trésorerie libre</span></span><b>' + mn(vc.freeMinor) + '</b></div>'
        : '<div><span><span>Bénéfice réglé (tout l\'historique)</span></span><b>' + (c ? m(c.earnedSettled) : unk) + '</b></div><div><span><span>Disponible Airwallex</span></span><b>' + (avail === null ? '<span>À vérifier</span>' : m(avail)) + '</b></div>') + '</div>'
      + '<div class="v4-total"><span><span>Disponible</span></span><b>' + (capOk ? m(capVal) : '<span>À vérifier</span>') + '</b></div>'
      + (!capOk ? '<p class="v4-note v4-bad"><span>Motif :</span> <span>' + E(whyTxt || 'données incomplètes') + '</span></p>' : '')
      + '<button type="button" class="v4-go" aria-expanded="' + INC.why + '" onclick="V4.incWhy()"><span>Comprendre le calcul</span> ›</button>'
      + (INC.why ? '<p style="font-size:14px;color:#714B39;line-height:1.6;margin:12px 0 0"><span>Disponible = le plus petit de deux montants, jamais en dessous de zéro : les gains réglés (commissions, vérifications d\'identité, boutique) moins les corrections, ce qui est déjà retiré et ce qui est engagé ; et la trésorerie libre (solde réglé moins ce qui est dû aux prestataires, les prestations bloquées et les autres engagements). Calcul du serveur, par devise, sur tout l\'historique : aucun filtre ne le change. Sans données fiables (frais, solde récent, devise), le montant est « À vérifier » et le retrait reste désactivé. Le retrait se fait avec le bouton « Retirer mes bénéfices » ci-dessus, avec ce même plafond.</span></p>' : '');
    // 21/12/2026 (FLO, Daniel : « mets à jour l'admin ») — retrait société depuis cette page : plafond V4 ci-dessus,
    // destination écrite, solde du compte HoPetSit Benefices par devise (lecture seule ; « Inconnu » si illisible).
    var dst = cb && cb.destination; var pa = cb && cb.profitAccount;
    var paBal = !pa ? '<span>Inconnu</span>'
      : !pa.configured ? '<span>Inconnu</span> · <span>clé de lecture du compte Bénéfices pas encore posée</span>'
      : !pa.ok ? '<span>Inconnu</span>' + (pa.error ? ' · <span data-no-i18n>' + E(pa.error) + '</span>' : '')
      : (pa.balances || []).filter(function (b) { return Number(b.available) || Number(b.total); }).length
        ? (pa.balances || []).filter(function (b) { return Number(b.available) || Number(b.total); }).map(function (b) { return '<b>' + D(money(Number(b.available) || 0, b.currency)) + '</b>' + (Number(b.total) > Number(b.available) ? ' <span>(</span>' + D(money(Number(b.total), b.currency)) + ' <span>au total)</span>' : ''); }).join(' · ')
        : '<span>Aucun solde pour l\'instant</span>';
    var dstBad = dst && dst.ready === false ? destWhy3012() : ''; // 30/12 (BOB) — destination pas vérifiée : fermé
    var canW = capOk && capVal > 0 && !dstBad;
    var wcard = '<div class="v4-card" id="v4-inc-withdraw" style="margin:0 0 16px;padding:18px 20px">'
      + '<div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between">'
      + '<div style="min-width:220px;flex:1"><h3 style="margin:0 0 6px;font-size:18px"><span>Retirer mes bénéfices</span></h3>'
      + '<div style="font-size:15px;font-weight:700;color:#3B1F12">' + sweepDestHtml2112(dst) + '</div>'
      + (dstBad ? '<p class="v4-note v4-bad" style="margin:8px 0 0"><span>' + E(dstBad) + '</span></p>' : '')
      + '<div style="font-size:14px;color:#714B39;margin-top:6px"><span>Solde du compte HoPetSit Benefices :</span> ' + paBal + '</div>'
      + (pa && pa.walletNumberToCopy ? '<div style="font-size:13px;color:#714B39;margin-top:6px"><span>Numéro Airwallex Pay du compte Bénéfices, à poser dans COMPANY_PROFIT_ACCOUNT_ID sur Render :</span> <code data-no-i18n>' + E(pa.walletNumberToCopy) + '</code>' + (pa.walletName ? ' · <span>nom à poser dans COMPANY_PROFIT_ACCOUNT_NAME :</span> <code data-no-i18n>' + E(pa.walletName) + '</code>' : '') + '</div>' : '')
      + (pa && pa.matchesDestination === false ? '<p class="v4-note v4-bad" style="margin:8px 0 0"><span>Attention : la destination configurée ne correspond pas au compte Bénéfices lu chez Airwallex.</span></p>' : '')
      + '</div>'
      + '<div style="text-align:right"><button type="button" class="v4-go" style="background:#C92A12;color:#fff;border-radius:999px;padding:12px 22px;font-weight:700' + (canW ? '' : ';opacity:.5;cursor:not-allowed') + '"' + (canW ? '' : ' disabled') + ' onclick="window._cb2112Cur=V4.inc.cur;openSweepDialog()"><span>Retirer mes bénéfices</span></button>'
      + '<div style="font-size:13px;color:#714B39;margin-top:6px">' + (canW ? '<span>Jusqu\'à</span> ' + m(capVal) + ' · <span>plafond ci-dessus</span>' : dstBad ? '<span>Compte à brancher</span>' : capOk ? '<span>Rien à retirer maintenant</span>' : '<span>À vérifier : retrait désactivé</span>') + '</div></div>'
      + '</div></div>';
    box.innerHTML = '<div class="v4-kpis">' + cards + '</div>' + seg + wcard + links
      + '<div class="v4-split"><div class="v4-card"><div class="v4-card-h"><h3><span>Ventes du jour</span></h3></div>' + tb + '</div>'
      + '<aside class="v4-card v4-side" id="v4-inc-side" aria-label="Détail de la source">' + side + '</aside></div>';
  };

  // ── Démarrage ─────────────────────────────────────────────────────────────
  buildNav();
  // Favori / lien direct (#payouts, #payments, #wallets, #iban, #income, #withdrawals…) : l'admin s'ouvre d'abord sur le
  // tableau de bord (règle de Daniel du 10/10), puis sur la page demandée par l'adresse. Avant, le tableau de bord
  // réécrivait l'adresse et le favori était perdu. Sans lien dans l'adresse : tableau de bord, comme avant.
  // ── 25/12/2026 (BOB, demande de Daniel) — Pilotage › « Performance & Conversion » ─────────────────────────────
  // Lecture : GET /admin/perf2512 (calculs serveur, utils/perf2512.js). Rien n'est recalculé ici, sauf les écarts avec la
  // période d'avant. Une donnée absente s'écrit « Inconnu », jamais 0. Seule écriture : les dépenses publicitaires.
  var PF = V4.perf = { st: { period: '30d', from: '', to: '', role: '', country: '', city: '', district: '', platform: '', source: '', path: '', version: '', campaign: '', adSource: '' }, d: null, err: '', busy: false, spend: null, open: false, msg: '' };
  var PF_PERIODS = [['today', 'Aujourd\'hui'], ['yesterday', 'Hier'], ['7d', '7 jours'], ['30d', '30 jours'], ['90d', '90 jours'], ['month', 'Mois en cours'], ['prevmonth', 'Mois précédent'], ['all', 'Depuis le lancement'], ['custom', 'Période personnalisée']];
  var PF_STEP = { signup: 'Propriétaire inscrit', email: 'E-mail vérifié', app: 'Application mobile ouverte', profile: 'Profil complété', pet: 'Animal ajouté', request: 'Première demande publiée',
    application: 'Au moins une candidature reçue', viewed: 'Candidature consultée', chat: 'Conversation engagée', meetProposed: 'Rencontre gratuite proposée', meetDone: 'Rencontre gratuite effectuée',
    selected: 'Gardien ou promeneur choisi', payStarted: 'Paiement commencé', paid: 'Paiement réussi', done: 'Garde terminée', paid2: 'Deuxième réservation payée' };
  function pfQs(extra) {
    var q = []; Object.keys(PF.st).forEach(function (k) { if (PF.st[k]) q.push(k + '=' + encodeURIComponent(PF.st[k])); });
    return q.concat(extra || []).join('&');
  }
  function pfRoot() { return document.getElementById('perf2512-root'); }
  V4.perfLoad = async function (fresh) {
    var el = pfRoot(); if (!el) return;
    if (typeof ADMIN_TOKEN === 'undefined' || !ADMIN_TOKEN) return; // pas connecté : aucune lecture (un refus effacerait la session gardée)
    if (PF.st.period === 'custom' && !(PF.st.from && PF.st.to)) { pfRender(); return; }
    PF.busy = true; if (!PF.d) el.innerHTML = '<div class="v4-load"><span>Chargement…</span></div>'; else el.classList.add('pf-busy');
    try { PF.d = await api('/admin/perf2512?' + pfQs(fresh ? ['fresh=1'] : [])); PF.err = ''; V4.at.perf2512 = Date.now(); }
    catch (e) { PF.err = (e && e.message) || 'erreur'; }
    PF.busy = false; el.classList.remove('pf-busy'); pfRender(); try { fresh(); } catch (_) { /* fraîcheur */ }
  };
  V4.perfSet = function (k, v) { PF.st[k] = v; if (k === 'period' && v !== 'custom') { PF.st.from = ''; PF.st.to = ''; } V4.perfLoad(); };
  V4.perfReset = function () { Object.keys(PF.st).forEach(function (k) { PF.st[k] = k === 'period' ? '30d' : ''; }); V4.perfLoad(); };
  function pfDay(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return D(s || ''); return D(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })); }
  function pfN(v) { var x = num(v); return x === null ? '<span class="pf-unk"><span>Inconnu</span></span>' : D(x); }
  function pfP(v) { return v === null || v === undefined ? '' : D(Number(v).toLocaleString(loc(), { maximumFractionDigits: 1 }) + ' %'); }
  function pfEur(v) { var m = money(v, 'EUR'); return m === null ? '<span class="pf-unk"><span>Inconnu</span></span>' : D(m); }
  function pfDelay(h) {
    if (h === null || h === undefined) return '<span>inconnu</span>';
    if (h < 1) return D(Math.max(1, Math.round(h * 60)) + ' min');
    if (h < 48) return D((Math.round(h * 10) / 10).toLocaleString(loc()) + ' h');
    return D((Math.round(h / 2.4) / 10).toLocaleString(loc())) + ' <span>jours</span>';
  }
  // Écart avec la période d'avant. `good` : -1 quand une baisse est une bonne nouvelle (coûts, abandons).
  function pfDelta(cur, prev, good) {
    if (!PF.d || !PF.d.previous || cur === null || cur === undefined || prev === null || prev === undefined) return '';
    if (prev === 0 && cur === 0) return '<span class="pf-dl flat" title="Comme la période d\'avant"><span>=</span></span>';
    if (prev === 0) return '<span class="pf-dl up" title="Rien sur la période d\'avant"><span>Nouveau</span></span>';
    var p = Math.round(((cur - prev) / Math.abs(prev)) * 100);
    if (p === 0) return '<span class="pf-dl flat" title="Comme la période d\'avant"><span>=</span></span>';
    var ok = (p > 0 ? 1 : -1) * (good || 1) > 0;
    return '<span class="pf-dl ' + (ok ? 'up' : 'down') + '" title="Par rapport à la période d\'avant">' + D((p > 0 ? '▲ +' : '▼ ') + p + ' %') + '</span>';
  }
  function pfTile(tone, label, value, sub, delta, tip) {
    return '<div class="pf-t ' + tone + '"' + (tip ? ' title="' + E(tip) + '"' : '') + '><span class="k"><span>' + E(label) + '</span></span><span class="v">' + value + (delta || '') + '</span>' + (sub ? '<span class="n">' + sub + '</span>' : '') + '</div>';
  }
  function pfRow(tone, label, r, prev, tip, good) { // r = { n, pct, of }
    return pfTile(tone, label, pfN(r.n), (r.pct === null || r.pct === undefined ? '' : pfP(r.pct) + ' <span>des</span> ' + D(num(r.of))), pfDelta(r.n, prev ? prev.n : null, good), tip);
  }
  function pfSec(title, note, body, id) {
    return '<section class="v4-card pf-sec"' + (id ? ' id="' + id + '"' : '') + '><div class="v4-card-h"><h3><span>' + E(title) + '</span></h3></div>' + (note ? '<p class="pf-note">' + note + '</p>' : '') + body + '</section>';
  }
  function pfSel(k, label, opts, all) {
    return '<label class="pf-f"><span>' + E(label) + '</span><select onchange="V4.perfSet(\'' + k + '\',this.value)"><option value="">' + E(all || 'Tous') + '</option>'
      + opts.map(function (o) { var v = Array.isArray(o) ? o[0] : o; return '<option value="' + E(v) + '"' + (PF.st[k] === String(v) ? ' selected' : '') + (Array.isArray(o) ? '' : ' data-no-i18n') + '>' + E(Array.isArray(o) ? o[1] : v) + '</option>'; }).join('') + '</select></label>';
  }
  function pfFilters(d) {
    var o = (d && d.options) || { countries: [], cities: [], districts: [], versions: [], campaigns: [], adSources: [] };
    var seg = PF_PERIODS.map(function (x) { return '<button type="button" class="' + (PF.st.period === x[0] ? 'on' : '') + '" aria-pressed="' + (PF.st.period === x[0]) + '" onclick="V4.perfSet(\'period\',\'' + x[0] + '\')"><span>' + E(x[1]) + '</span></button>'; }).join('');
    var custom = PF.st.period === 'custom' ? '<div class="pf-custom"><label class="pf-f"><span>Du</span><input type="date" value="' + E(PF.st.from) + '" onchange="V4.perfSet(\'from\',this.value)"></label><label class="pf-f"><span>Au</span><input type="date" value="' + E(PF.st.to) + '" onchange="V4.perfSet(\'to\',this.value)"></label></div>' : '';
    var p = d && d.period;
    var when = p ? '<p class="pf-when">' + (p.fromDay ? '<span>Du</span> ' + pfDay(p.fromDay) + ' <span>au</span> ' + pfDay(p.toDay) : '<span>Depuis le lancement, jusqu\'au</span> ' + pfDay(p.toDay))
      + (p.prev ? ' · <span>comparé à la période d\'avant, du</span> ' + pfDay(p.prev.fromDay) + ' <span>au</span> ' + pfDay(p.prev.toDay) : '') + ' · <span>heure de Paris</span></p>' : '';
    var active = Object.keys(PF.st).some(function (k) { return k !== 'period' && k !== 'from' && k !== 'to' && PF.st[k]; });
    return '<div class="v4-card pf-bar"><div class="v4-filt" role="group" aria-label="Période">' + seg + '</div>' + custom + when
      + '<div class="pf-fs">'
      + pfSel('role', 'Profil', [['owner', 'Propriétaires'], ['sitter', 'Gardiens'], ['walker', 'Promeneurs']])
      + pfSel('country', 'Pays', o.countries) + pfSel('city', 'Ville', o.cities, 'Toutes') + pfSel('district', 'Quartier (code postal)', o.districts)
      + pfSel('platform', 'Plateforme', [['android', 'Android'], ['ios', 'iOS'], ['web', 'Web seulement']], 'Toutes')
      + pfSel('source', 'Trafic', [['paid', 'Payant (formulaire de pub)'], ['organic', 'Autre']])
      + pfSel('adSource', 'Source publicitaire', o.adSources, 'Toutes') + pfSel('campaign', 'Campagne', o.campaigns, 'Toutes')
      + pfSel('path', 'Parcours d\'inscription', [['new', 'Nouveau (e-mail d\'abord)'], ['old', 'Ancien']])
      + pfSel('version', 'Version de l\'application', o.versions, 'Toutes')
      + '</div><div class="pf-acts">' + (active ? '<button type="button" class="pf-btn" onclick="V4.perfReset()"><span>Retirer les filtres</span></button>' : '')
      + '<button type="button" class="pf-btn" onclick="V4.perfLoad(true)"><span>Actualiser</span></button></div></div>';
  }
  function pfAcq(a, pa) {
    var g = function (k) { return pa ? pa[k] : null; };
    var head = '<div class="pf-grid">'
      + pfTile('o', 'Personnes uniques', pfN(a.uniquePeople), '<span>à la fin de la période</span>', pfDelta(a.uniquePeople, g('uniquePeople')), 'Une personne avec plusieurs profils compte une seule fois.')
      + pfTile('b', 'Profils au total', pfN(a.profiles), '<span>propriétaire, gardien et promeneur additionnés</span>', pfDelta(a.profiles, g('profiles')))
      + pfTile('g', 'Nouveaux inscrits', pfN(a.newPeople), D(num(a.newProfiles)) + ' <span>profils créés</span>', pfDelta(a.newPeople, g('newPeople')))
      + pfTile('p', 'Comptes supprimés', pfN(a.deletions.n), D(num(a.deletions.byUser)) + ' <span>par la personne</span> · ' + D(num(a.deletions.byAdmin)) + ' <span>par l\'équipe</span>', pfDelta(a.deletions.n, pa ? pa.deletions.n : null, -1))
      + '</div>';
    var rows = [['o', 'Propriétaires', 'owners'], ['b', 'Gardiens', 'sitters'], ['g', 'Promeneurs', 'walkers'], ['p', 'Avec plusieurs profils', 'multiProfile'],
      ['g', 'E-mail vérifié', 'emailVerified'], ['p', 'E-mail non vérifié', 'emailUnverified'], ['b', 'Ont ouvert l\'application mobile', 'appOpened', 'Un téléphone enregistré, ou une session depuis l\'application.'],
      ['o', 'Seulement sur le site', 'webOnly'], ['p', 'Jamais revus après l\'inscription', 'neverSeen', 'Ni application ni session connue sur le site.'],
      ['g', 'Profil complété', 'profileComplete', 'Nom, ville et photo ; pour un gardien ou un promeneur, aussi une présentation.'], ['p', 'Profil incomplet', 'profileIncomplete'],
      ['g', 'Propriétaires avec un animal', 'ownersWithPet'], ['p', 'Propriétaires sans animal', 'ownersWithoutPet'], ['b', 'Notifications autorisées', 'pushAllowed', 'Au moins un téléphone peut recevoir les notifications.']];
    return pfSec('Acquisition et qualité des utilisateurs', '<span>Les cases ci-dessous portent sur les personnes inscrites pendant la période. Comptes de test, équipe et robots des stores exclus.</span>',
      head + '<div class="pf-grid sm">' + rows.map(function (r) { return pfRow(r[0], r[1], a[r[2]], g(r[2]), r[3], r[0] === 'p' && r[2] !== 'multiProfile' ? -1 : 1); }).join('') + '</div>');
  }
  function pfFunnel(f, pf) {
    if (!f.owners) return pfSec('Tunnel de conversion des propriétaires', '', '<div class="v4-empty"><span>Aucun propriétaire inscrit sur cette période avec ces filtres.</span></div>');
    var prevN = {}; if (pf) pf.steps.forEach(function (s) { prevN[s.key] = s.n; });
    var i = 0;
    var lines = f.steps.map(function (s) {
      i += 1; var w = Math.max(s.n ? 2 : 0, Math.round((s.n / f.owners) * 100));
      var tone = s.kind === 'optional' ? 'p' : s.kind === 'path' ? 'b' : 'o';
      var conv = s.pctOfPrev === null ? '' : '<span class="pf-c">' + pfP(s.pctOfPrev) + ' <span>de l\'étape de référence</span></span>';
      var lost = s.lost ? '<span class="pf-lost">' + D('−' + num(s.lost)) + ' <span>' + (s.lost > 1 ? 'personnes' : 'personne') + '</span> (' + pfP(s.lostPct) + ')</span>' : (s.lost === 0 ? '<span class="pf-c"><span>aucune perte</span></span>' : '');
      return '<li class="pf-st ' + tone + '"><div class="pf-sh"><span class="pf-i">' + D(i) + '</span><span class="pf-l"><span>' + E(PF_STEP[s.key]) + '</span>' + (s.kind === 'optional' ? ' <em><span>facultatif</span></em>' : s.kind === 'path' ? ' <em><span>par une demande</span></em>' : '') + '</span>'
        + '<span class="pf-n">' + D(num(s.n)) + pfDelta(s.n, pf ? prevN[s.key] : null) + '</span></div>'
        + '<div class="pf-track"><div class="pf-fill" style="width:' + w + '%"></div></div>'
        + '<div class="pf-sm">' + pfP(s.pctOfStart) + ' <span>des inscrits</span>' + (conv ? ' · ' + conv : '') + (lost ? ' · ' + lost : '')
        + (s.from ? ' · <span>délai médian depuis « </span><span>' + E(PF_STEP[s.from]) + '</span><span> » :</span> ' + pfDelay(s.medianHours) : '') + '</div></li>';
    }).join('');
    var drops = f.drops.length ? '<div class="pf-drops"><strong><span>Les plus gros abandons</span></strong>' + f.drops.map(function (x) {
      return '<span class="v4-pill p"><span>' + E(PF_STEP[x.from]) + '</span> → <span>' + E(PF_STEP[x.key]) + '</span> : ' + D('−' + num(x.lost)) + ' (' + pfP(x.lostPct) + ')</span>'; }).join('') + '</div>' : '';
    var m = f.meeting;
    var meet = '<div class="pf-grid sm">'
      + pfTile('p', 'Rencontre gratuite proposée', pfN(m.owners), '<span>propriétaires</span>')
      + pfTile('p', 'Rencontre effectuée', pfN(m.done), '<span>propriétaires</span>')
      + pfTile('g', 'Ont payé après une rencontre', pfN(m.paidAfterMeet), m.paidRateWithMeet === null ? '' : pfP(m.paidRateWithMeet) + ' <span>de ceux qui en ont eu une</span>')
      + pfTile('b', 'Ont payé sans rencontre', m.paidRateWithoutMeet === null ? '<span class="pf-unk"><span>Inconnu</span></span>' : pfP(m.paidRateWithoutMeet), D(num(m.requestsWithoutMeet)) + ' <span>propriétaires avec une demande, sans rencontre</span>')
      + pfTile('o', 'Réservations directes payées', pfN(f.directPaidOwners), '<span>propriétaires qui ont payé sans publier de demande</span>')
      + '</div>';
    return pfSec('Tunnel de conversion des propriétaires', '<span>Sur</span> ' + D(num(f.owners)) + ' <span>propriétaires inscrits pendant la période. Chaque étape compte les personnes qui l\'ont faite, une seule fois. Une étape principale est comparée à l\'étape principale d\'avant ; les étapes « par une demande » et la rencontre gratuite n\'en font pas partie, pour ne pas écarter les réservations directes.</span>',
      drops + '<ol class="pf-fun">' + lines + '</ol><h4 class="pf-h4"><span>La rencontre gratuite et les réservations directes, à part</span></h4>' + meet, 'pf-funnel');
  }
  function pfActivity(v, pv) {
    var role = function (o) { return D(num(o.owner)) + ' <span>propriétaires</span> · ' + D(num(o.sitter)) + ' <span>gardiens</span> · ' + D(num(o.walker)) + ' <span>promeneurs</span>'; };
    var idle = function (label, x) { return pfTile('p', label, x === null ? '<span class="pf-unk"><span>Inconnu</span></span>' : pfN(x), x === null ? '<span>connu seulement pour aujourd\'hui</span>' : '<span>personnes</span>'); };
    var top = '<div class="pf-grid">'
      + pfTile('o', 'Actifs sur 24 heures', pfN(v.dau.all), role(v.dau), pfDelta(v.dau.all, pv ? pv.dau.all : null))
      + pfTile('b', 'Actifs sur 7 jours', pfN(v.wau.all), role(v.wau), pfDelta(v.wau.all, pv ? pv.wau.all : null))
      + pfTile('g', 'Actifs sur 30 jours', pfN(v.mau.all), role(v.mau), pfDelta(v.mau.all, pv ? pv.mau.all : null))
      + '</div><div class="pf-grid sm">'
      + idle('Inactifs depuis 7 jours', v.inactive7) + idle('Inactifs depuis 15 jours', v.inactive15) + idle('Inactifs depuis 30 jours', v.inactive30)
      + pfTile('p', 'Jamais revenus après l\'inscription', pfN(v.neverBack.n), pfP(v.neverBack.of ? Math.round((v.neverBack.n / v.neverBack.of) * 1000) / 10 : null) + ' <span>des</span> ' + D(num(v.neverBack.of)) + ' <span>inscrits de la période</span>')
      + pfTile('b', 'Sessions par utilisateur actif', v.sessionsPerUser === null ? '<span class="pf-unk"><span>Inconnu</span></span>' : D(v.sessionsPerUser.toLocaleString(loc())), D(num(v.sessions)) + ' <span>sessions</span> · ' + D(num(v.activeUsers)) + ' <span>personnes</span>')
      + pfTile('b', 'Jours d\'utilisation par utilisateur actif', v.activeDaysPerUser === null ? '<span class="pf-unk"><span>Inconnu</span></span>' : D(v.activeDaysPerUser.toLocaleString(loc())), '<span>sur la période, 90 jours au plus</span>')
      + '</div>';
    var cell = function (c) { if (!c.eligible) return '<td class="pf-rc none"><span>Trop tôt</span></td>'; var k = c.pct >= 50 ? 'g3' : c.pct >= 25 ? 'g2' : c.pct > 0 ? 'g1' : 'g0'; return '<td class="pf-rc ' + k + '">' + pfP(c.pct) + '<small>' + D(num(c.back) + ' / ' + num(c.eligible)) + '</small></td>'; };
    var ret = '<h4 class="pf-h4"><span>Taux de retour après l\'inscription</span></h4><p class="pf-note"><span>Part des inscrits de la période revus au moins une fois ce nombre de jours, ou plus, après leur inscription. « Trop tôt » : personne n\'est encore inscrit depuis assez longtemps.</span></p>'
      + '<div style="overflow-x:auto"><table class="v4-tbl pf-ret"><thead><tr><th scope="col"><span>Retour</span></th><th scope="col"><span>Tous</span></th><th scope="col"><span>Propriétaires</span></th><th scope="col"><span>Gardiens</span></th><th scope="col"><span>Promeneurs</span></th></tr></thead><tbody>'
      + v.retention.map(function (r) { return '<tr><td>' + D('J+' + r.day) + '</td>' + cell(r.all) + cell(r.owner) + cell(r.sitter) + cell(r.walker) + '</tr>'; }).join('') + '</tbody></table></div>';
    var l = v.loyalty;
    var loy = '<h4 class="pf-h4"><span>Fidélisation des clients</span></h4><div class="pf-grid sm">'
      + pfTile('g', 'Propriétaires qui ont réservé et payé', pfN(l.ownersPaid), '<span>sur</span> ' + D(num(l.ownersInCohort)) + ' <span>propriétaires inscrits pendant la période</span>', pfDelta(l.ownersPaid, pv ? pv.loyalty.ownersPaid : null))
      + pfTile('g', 'Ont payé plusieurs réservations', pfN(l.ownersRepeat), '', pfDelta(l.ownersRepeat, pv ? pv.loyalty.ownersRepeat : null))
      + pfTile('o', 'Taux de deuxième réservation', l.repeatRate === null ? '<span class="pf-unk"><span>Inconnu</span></span>' : pfP(l.repeatRate), '<span>parmi ceux qui ont payé une fois</span>')
      + pfTile('b', 'Délai moyen entre deux réservations', l.meanDaysBetween === null ? '<span class="pf-unk"><span>Inconnu</span></span>' : D(l.meanDaysBetween.toLocaleString(loc())) + ' <span>jours</span>', '')
      + pfTile('b', 'Plusieurs fois avec le même prestataire', pfN(l.sameProvider), '<span>propriétaires</span>')
      + '</div>';
    return pfSec('Activité et fidélisation', '<span>Une session = un retour dans l\'application ou sur le site, connecté. Les sessions sont gardées 90 jours.</span>', top + ret + loy);
  }
  function pfMoney(m, pm) {
    var g = function (k) { return pm ? pm[k] : null; };
    var warn = Object.keys(m.unknownCurrencies || {}).length ? '<div class="v4-alert stale"><span><span>Dépenses non comptées, devise sans taux :</span> ' + D(Object.keys(m.unknownCurrencies).map(function (c) { return m.unknownCurrencies[c] + ' ' + c; }).join(', ')) + '</span></div>' : '';
    var none = m.hasSpend ? '' : '<div class="v4-alert stale"><span><span>Aucune dépense publicitaire enregistrée sur cette période.</span><small><span>Ajoute-les ci-dessous : les coûts restent « Inconnu » tant qu\'il n\'y en a pas.</span></small></span></div>';
    var cost = function (label, v, n, what, prev) { return pfTile('b', label, pfEur(v), D(num(n)) + ' <span>' + what + '</span>', pfDelta(v, prev, -1)); };
    var cards = '<div class="pf-grid">'
      + pfTile('o', 'Budget publicitaire total', pfEur(m.total), D(num(m.rows)) + ' <span>lignes de dépense</span>', pfDelta(m.total, g('total'), -1))
      + pfTile('o', 'Budget par jour', pfEur(m.perDay), m.days ? '<span>en moyenne sur</span> ' + D(num(m.days)) + ' <span>jours</span>' : '', pfDelta(m.perDay, g('perDay'), -1))
      + pfTile('o', 'Budget du mois en cours', pfEur(m.monthToDate), D(m.month), '')
      + pfTile('g', 'Commissions encaissées', pfEur(m.revenue), D(num(m.paidBookings)) + ' <span>réservations payées</span> · ' + pfEur(m.grossPaid) + ' <span>payés par les clients</span>', pfDelta(m.revenue, g('revenue')))
      + pfTile(m.net !== null && m.net >= 0 ? 'g' : 'p', 'Commissions moins la publicité', pfEur(m.net), '<span>sans les autres frais</span>', pfDelta(m.net, g('net')))
      + pfTile('b', 'Recette pour 1 € de publicité', m.roas === null ? '<span class="pf-unk"><span>Inconnu</span></span>' : pfEur(m.roas), '', pfDelta(m.roas, g('roas')))
      + '</div><div class="pf-grid sm">'
      + pfTile('b', 'Installations', m.installs === null ? '<span class="pf-unk"><span>Inconnu</span></span>' : pfN(m.installs), '<span>comptées par la régie</span>', pfDelta(m.installs, g('installs')))
      + cost('Coût par installation', m.costPerInstall, m.installs || 0, 'installations', g('costPerInstall'))
      + cost('Coût par inscrit', m.costPerSignup, m.newPeople, 'nouveaux inscrits', g('costPerSignup'))
      + cost('Coût par propriétaire', m.costPerOwner, m.newOwners, 'nouveaux propriétaires', g('costPerOwner'))
      + cost('Coût par demande publiée', m.costPerRequest, m.requests, 'premières demandes', g('costPerRequest'))
      + cost('Coût par réservation payée', m.costPerPaidBooking, m.paidBookings, 'réservations payées', g('costPerPaidBooking'))
      + '</div>';
    var tbl = function (title, cols, rows) { return rows.length ? '<h4 class="pf-h4"><span>' + title + '</span></h4><div style="overflow-x:auto"><table class="v4-tbl"><thead><tr>' + cols.map(function (c) { return '<th scope="col"><span>' + c + '</span></th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' : ''; };
    var camp = tbl('Par campagne', ['Campagne', 'Dépense', 'Installations', 'Coût par installation'], m.byCampaign.map(function (c) { return '<tr><td>' + D(c.campaign) + '</td><td>' + pfEur(c.spend) + '</td><td>' + (c.installs === null ? '<span>Inconnu</span>' : D(num(c.installs))) + '</td><td>' + pfEur(c.costPerInstall) + '</td></tr>'; }));
    var city = tbl('Par pays et ville', ['Lieu', 'Dépense', 'Nouveaux propriétaires dans la zone', 'Coût par propriétaire'], m.byCity.map(function (c) { return '<tr><td>' + (c.city || c.country ? D([c.city, c.country].filter(Boolean).join(' · ')) : '<span>Lieu non précisé</span>') + '</td><td>' + pfEur(c.spend) + '</td><td>' + D(num(c.newOwners)) + '</td><td>' + pfEur(c.costPerOwner) + '</td></tr>'; }));
    return pfSec('Rentabilité et publicité', '<span>Tout est converti en euros (taux fixes du</span> ' + pfDay((PF.d.rates || {}).date || '') + '<span>). Les publicités mènent aux stores : on ne sait pas quel inscrit vient de quelle publicité. Les coûts divisent donc la dépense par tous les inscrits de la période et des filtres choisis.</span>',
      none + warn + cards + camp + city + pfSpend(), 'pf-money');
  }
  function pfSpend() {
    var list = PF.spend;
    var form = '<form class="pf-form" onsubmit="return V4.perfAdd(event)"><label class="pf-f"><span>Date</span><input type="date" name="day" required></label><label class="pf-f"><span>Montant</span><input type="number" name="amount" min="0" step="0.01" required></label>'
      + '<label class="pf-f"><span>Devise</span><select name="currency"><option data-no-i18n>EUR</option><option data-no-i18n>USD</option><option data-no-i18n>GBP</option><option data-no-i18n>CHF</option><option data-no-i18n>KRW</option><option data-no-i18n>JPY</option></select></label>'
      + '<label class="pf-f"><span>Régie</span><input name="source" placeholder="meta" maxlength="30"></label><label class="pf-f"><span>Campagne</span><input name="campaign" maxlength="120"></label>'
      + '<label class="pf-f"><span>Pays (2 lettres)</span><input name="country" maxlength="2" size="3"></label><label class="pf-f"><span>Ville</span><input name="city" maxlength="80"></label><label class="pf-f"><span>Quartier</span><input name="district" maxlength="80"></label>'
      + '<label class="pf-f"><span>Installations</span><input type="number" name="installs" min="0" step="1"></label><button type="submit" class="pf-btn on"><span>Ajouter la dépense</span></button></form>'
      + '<div class="pf-imp"><label class="pf-btn"><span>Importer un fichier CSV</span><input type="file" accept=".csv,text/csv" hidden onchange="V4.perfCsv(this)"></label><small><span>Colonnes, dans cet ordre, séparées par un point-virgule : date (AAAA-MM-JJ) ; montant ; devise ; régie ; campagne ; pays ; ville ; quartier ; installations.</span></small></div>';
    var rows = !list ? '<div class="v4-load"><span>Chargement…</span></div>' : (!list.items.length ? '<div class="v4-empty"><span>Aucune dépense enregistrée.</span></div>'
      : '<div style="overflow-x:auto"><table class="v4-tbl"><thead><tr><th scope="col"><span>Date</span></th><th scope="col"><span>Montant</span></th><th scope="col"><span>Régie et campagne</span></th><th scope="col"><span>Lieu</span></th><th scope="col"><span>Installations</span></th><th scope="col"><span>Action</span></th></tr></thead><tbody>'
        + list.items.slice(0, 60).map(function (x) { return '<tr><td>' + pfDay(x.day) + '</td><td>' + D(money(x.amount, x.currency) || (x.amount + ' ' + x.currency)) + '</td><td>' + D([x.source, x.campaign].filter(Boolean).join(' · ')) + (x.imported ? ' <span class="v4-pill b" style="min-width:0;padding:3px 9px"><span>importée</span></span>' : '') + '</td><td>' + D([x.city, x.district, x.country].filter(Boolean).join(' · ')) + '</td><td>' + (x.installs === null || x.installs === undefined ? '' : D(num(x.installs))) + '</td><td><button type="button" class="pf-btn" onclick="V4.perfDel(\'' + E(x.id) + '\')"><span>Retirer</span></button></td></tr>'; }).join('')
        + '</tbody></table></div><div class="v4-foot">' + D(num(list.total)) + ' <span>dépenses enregistrées</span>' + (list.total > 60 ? ' · <span>les 60 plus récentes sont affichées</span>' : '') + '</div>');
    return '<h4 class="pf-h4"><span>Dépenses publicitaires</span></h4>' + (PF.msg ? '<div class="v4-alert ' + (PF.msgBad ? 'err' : 'stale') + '" role="status"><span>' + PF.msg + '</span></div>' : '')
      + '<button type="button" class="pf-btn" aria-expanded="' + PF.open + '" onclick="V4.perfToggle()"><span>' + (PF.open ? 'Fermer la saisie' : 'Saisir ou importer des dépenses') + '</span></button>'
      + (PF.open ? form + rows : '');
  }
  async function pfSpendLoad() { try { PF.spend = await api('/admin/perf2512/spend'); } catch (e) { PF.spend = { items: [], total: 0 }; PF.msg = '<span>Lecture des dépenses impossible.</span>'; PF.msgBad = true; } }
  V4.perfToggle = async function () { PF.open = !PF.open; PF.msg = ''; if (PF.open && !PF.spend) { pfRender(); await pfSpendLoad(); } pfRender(); var s = document.getElementById('pf-money'); if (s && PF.open) s.scrollIntoView({ block: 'nearest' }); };
  async function pfAfterWrite(msg) { PF.msg = msg; PF.msgBad = false; await pfSpendLoad(); await V4.perfLoad(true); }
  V4.perfAdd = function (ev) {
    ev.preventDefault(); var f = ev.target; var b = {}; ['day', 'amount', 'currency', 'source', 'campaign', 'country', 'city', 'district', 'installs'].forEach(function (k) { b[k] = f.elements[k].value; });
    api('/admin/perf2512/spend', 'POST', b).then(function () { return pfAfterWrite('<span>Dépense ajoutée.</span>'); }, function (e) { PF.msg = '<span>Dépense refusée :</span> ' + D((e && e.message) || ''); PF.msgBad = true; pfRender(); });
    return false;
  };
  V4.perfDel = function (id) {
    if (!confirm('Retirer cette dépense ?')) return;
    api('/admin/perf2512/spend/' + encodeURIComponent(id), 'DELETE').then(function () { return pfAfterWrite('<span>Dépense retirée.</span>'); }, function (e) { PF.msg = '<span>Retrait impossible :</span> ' + D((e && e.message) || ''); PF.msgBad = true; pfRender(); });
  };
  V4.perfCsv = function (input) {
    var file = input.files && input.files[0]; if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      var rows = String(r.result || '').replace(/^\ufeff/, '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l && !/^date\b/i.test(l); }).map(function (l) {
        var c = l.split(';').map(function (x) { return x.trim().replace(/^"|"$/g, ''); });
        return { day: c[0], amount: String(c[1] || '').replace(',', '.'), currency: c[2] || 'EUR', source: c[3] || '', campaign: c[4] || '', country: c[5] || '', city: c[6] || '', district: c[7] || '', installs: c[8] || '',
          importKey: ['csv', c[0], c[3], c[4], c[5], c[6], c[7]].join('|') };
      });
      if (!rows.length) { PF.msg = '<span>Fichier vide.</span>'; PF.msgBad = true; pfRender(); return; }
      api('/admin/perf2512/spend/import', 'POST', { rows: rows }).then(function (x) { return pfAfterWrite(D(num(x.created)) + ' <span>dépenses ajoutées</span>, ' + D(num(x.updated)) + ' <span>mises à jour.</span>'); },
        function (e) { PF.msg = '<span>Import refusé, rien n\'a été enregistré :</span> ' + D((e && e.message) || ''); PF.msgBad = true; pfRender(); });
    };
    r.readAsText(file); input.value = '';
  };
  function pfRender() {
    var el = pfRoot(); if (!el) return;
    var d = PF.d;
    if (PF.err && !d) { el.innerHTML = pfFilters(null) + '<div class="v4-alert err" role="alert"><span><span>Lecture impossible :</span> ' + D(PF.err) + '<small><span>Rien n\'est affiché à la place : jamais un zéro.</span></small></span><button type="button" onclick="V4.perfLoad(true)"><span>Réessayer</span></button></div>'; return; }
    if (PF.st.period === 'custom' && !(PF.st.from && PF.st.to)) { el.innerHTML = pfFilters(d) + '<div class="v4-empty"><span>Choisis les deux dates de la période.</span></div>'; return; }
    if (!d) return;
    var c = d.current; var p = d.previous;
    el.innerHTML = pfFilters(d) + (PF.err ? '<div class="v4-alert err" role="alert"><span><span>Dernière lecture impossible :</span> ' + D(PF.err) + '</span></div>' : '')
      + pfAcq(c.acquisition, p && p.acquisition) + pfFunnel(c.funnel, p && p.funnel) + pfActivity(c.activity, p && p.activity) + pfMoney(c.money, p && p.money);
  }
  var h0 = String(location.hash || '').replace(/^#/, '');
  if (h0 && pageFromHash('#' + h0) && pageFromHash('#' + h0) !== 'dashboard') {
    V4.pending = pageFromHash('#' + h0);
    var tries = 0;
    var tm = setInterval(function () {
      tries += 1;
      var app = document.getElementById('app');
      if (app && getComputedStyle(app).display !== 'none' && V4.page) { clearInterval(tm); var p = V4.pending; V4.pending = ''; V4.ready = false; go(p); }
      if (tries > 60) clearInterval(tm);
    }, 250);
  }
})();
