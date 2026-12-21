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
    ['pilotage', 'Pilotage', ['dashboard', 'requests1610', 'rdv667', 'owners', 'chat', 'payouts', 'reviews', 'ownerwhy', 'queue']],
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
    rdv667: 'Qui doit confirmer la rencontre gratuite ?', owners: 'Qui vient de rejoindre HoPetSit ?',
    chat: 'Quelles conversations demandent une intervention ?', payouts: 'Quelle somme revient à HoPetSit après les frais connus ?',
    reviews: 'Quels avis influencent le classement ?', ownerwhy: 'Pourquoi la réservation n\'a-t-elle pas abouti ?',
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
      crumb.innerHTML = '<div class="v4-top"><div class="v4-path"><button type="button" onclick="V4.go(\'dashboard\')"><span>Admin</span></button><span aria-hidden="true">/</span><span>' + E(g ? g.label : 'Pilotage') + '</span></div>'
        + '<span class="v4-fresh" id="v4-fresh" aria-live="polite"></span></div>'
        + '<div class="v4-titlerow"><div><h1 class="v4-h1"><span>' + E(navLabel(shown)) + '</span></h1><p class="v4-q"><span>' + E(Q[shown] || '') + '</span></p></div>'
        + '<button type="button" class="v4-allpages" onclick="V4.index()"><span>Toutes les pages</span> ›</button></div>'
        + '<div class="v4-alerts" id="v4-alerts"></div><div class="v4-chips" id="v4-chips"></div>';
    }
    fresh(); alerts(); schedule();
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
      try {
        var r = await _api.apply(this, arguments);
        if (m === 'GET') { V4.at[pg] = Date.now(); V4.cache[String(path || '').split('?')[0]] = { d: r, at: Date.now(), q: String(path || '') }; if (pg === V4.page) fresh(); }
        return r;
      } catch (e) {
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
    var at = INC.at ? ' · <span>lu à</span> ' + D(hhmm(INC.at)) : '';
    var scope = '<span>Tout l\'historique</span> · ' + D(cur) + ' · <span>calcul du serveur, aucun filtre ne change ce plafond</span>' + at;
    var cards;
    if (!cb) {
      cards = card('o', 'Disponible HoPetSit', null, '<span>Calcul impossible pour le moment</span>' + (INC.cbErr ? ' : ' + D(INC.cbErr) : '') + '. <span>Rien n\'est proposé au retrait.</span>', scope, null, true)
        + card('b', 'Dû aux prestataires', null, '<span>Somme protégée</span>', scope) + card('g', 'Attend pour toi', null, '<span>Gains pas encore réglés</span>', scope);
    } else {
      var pv = (c && c.providers) || {}; var pf = (c && c.pendingForYou) || {};
      var dates = (pf.byDate || []).slice(0, 2).map(function (x) { return m(x.amount) + ' <span>vers le</span> ' + D(String(x.date || '').slice(8, 10) + '/' + String(x.date || '').slice(5, 7)); }).join(' · ');
      cards = card('o', 'Disponible HoPetSit', known ? (c ? m(c.withdrawable) : m(0)) : { unk: 'À vérifier' },
        known ? (c && c.swept ? '<span>Après</span> ' + m(c.swept) + ' <span>déjà retirés</span>' : '<span>Bénéfice réglé, sans l\'argent des prestataires</span>')
          : '<span>Solde Airwallex illisible : retrait désactivé</span>', scope, null, true)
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
      + '<div><span><span>Bénéfice réglé (tout l\'historique)</span></span><b>' + (c ? m(c.earnedSettled) : unk) + '</b></div>'
      + '<div><span><span>Déjà retiré</span></span><b>' + (c ? '− ' + m(c.swept) : unk) + '</b></div>'
      + '<div><span><span>Disponible Airwallex</span></span><b>' + (avail === null ? '<span>À vérifier</span>' : m(avail)) + '</b></div>'
      + '<div><span><span>Trésorerie libre (après les prestataires)</span></span><b>' + (free === null ? '<span>À vérifier</span>' : m(free)) + '</b></div></div>'
      + '<div class="v4-total"><span><span>Disponible</span></span><b>' + (!c ? unk : known ? m(c.withdrawable) : '<span>À vérifier</span>') + '</b></div>'
      + '<button type="button" class="v4-go" aria-expanded="' + INC.why + '" onclick="V4.incWhy()"><span>Comprendre le calcul</span> ›</button>'
      + (INC.why ? '<p style="font-size:14px;color:#714B39;line-height:1.6;margin:12px 0 0"><span>Disponible = le plus petit de deux montants : le bénéfice réglé moins ce qui est déjà retiré, et le disponible Airwallex moins ce qui est dû aux prestataires. L\'argent d\'un prestataire n\'est jamais retirable. Sans solde Airwallex lisible, le montant est « À vérifier » et le retrait reste désactivé. Le retrait se fait plus bas, bouton « Retirer vers l\'IBAN société », avec le même plafond calculé par le serveur.</span></p>' : '');
    box.innerHTML = '<div class="v4-kpis">' + cards + '</div>' + seg + links
      + '<div class="v4-split"><div class="v4-card"><div class="v4-card-h"><h3><span>Ventes du jour</span></h3></div>' + tb + '</div>'
      + '<aside class="v4-card v4-side" id="v4-inc-side" aria-label="Détail de la source">' + side + '</aside></div>';
  };

  // ── Démarrage ─────────────────────────────────────────────────────────────
  buildNav();
  // Favori / lien direct (#payouts, #payments, #wallets, #iban, #income, #withdrawals…) : l'admin s'ouvre d'abord sur le
  // tableau de bord (règle de Daniel du 10/10), puis sur la page demandée par l'adresse. Avant, le tableau de bord
  // réécrivait l'adresse et le favori était perdu. Sans lien dans l'adresse : tableau de bord, comme avant.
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
