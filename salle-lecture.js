/* salle-lecture.js : « Salle de lecture » du MJ (lot 10B). Le MJ LIT les livres de ses joueuses (« Mon livre », lot 9) et les COMMENTE. Il ne les écrit JAMAIS.
   - Étagère : un livre grisé par joueuse (compte), nom sur une plaque (profiles.display_name, repli sur le nom du personnage), pastille « N nouvelles ».
   - Livre ouvert en LECTURE SEULE : tourner les pages (flèches, glissé, sommaire, numéro), aucun outil d'édition. Rendu TOUJOURS à partir de la sortie de normPage()
     (livre-modele.js) et dessiné par livre-rendu.js / tableau-rendu.js sur un canevas ; tout texte injecté dans la page l'est par textContent / setAttribute (jamais innerHTML).
   - Base : lit livre/<uid> (sommaire) et livre/<uid>_<id> (page) ; ÉCRIT SEULEMENT livrecom/<uid>_c<8> (commentaires) et livrecom/<uid>_vu (marques de lecture).
     Jamais livre/*, jamais le bucket « livres » en écriture (shim.js refuse aussi avant l'envoi ; la base le refuse : migration 022). Images : download authentifié du dossier de la
     joueuse par la capacité « livresLecture » (bucket PRIVÉ), jamais le bucket public « assets ».
   - Page modifiée par la joueuse pendant la lecture : bandeau posé par-dessus, la page ne bouge pas tant que le MJ ne clique pas « Recharger ».
   ES5. Bouton masquable par TYL_CONFIG.salle = false (app.js). */
(function (root) {
  'use strict';
  var doc = root.document;
  if (!doc) return;
  var NEED = ['tableau-rendu.js', 'livre-modele.js', 'livre-rendu.js', 'livre-image.js'];
  var AR = 0.8, MAXCOM = 600, TXTMAX = 1000, VU_WAIT = 2000, SOM_TIMEOUT = 8000, IMG_PIX = 4e6, IMG_DIM = 2048;
  var UID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var COM_RE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})_(c[a-z0-9]{8}|vu)$/;
  var ID8 = /^[a-z0-9]{8}$/;
  var $ = function (id) { return doc.getElementById(id); };
  var M = null, BM = null, D = null, LI = null;
  var S = { built: false, open: false, loading: false, svc: null, gen: 0, view: 'shelf', opener: null, pushed: false, hist: 0, per: 0,
    roster: [], loaded: false, err: '', unsub: [], timers: [], coms: {}, vus: {}, comsOk: false, pend: {}, vuBusy: {}, vuTm: {}, vuTries: {},
    uid: '', idx: 0, pageId: '', page: null, raw: '', pgGen: 0, pageUnsub: null, stale: null, imgs: {}, sel: '', editing: '', delAsk: '', placing: false, ghost: null,
    tocOpen: false, sideOpen: false, msgT: 0, busy: false, mq: null, mo: null, editDraft: null };

  function lsGet(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* ignoré */ } }
  function enabled() { return !(root.TYL_CONFIG && root.TYL_CONFIG.salle === false); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function hasKeys(o) { var k; for (k in o) if (has(o, k)) return true; return false; }
  function mk(tag, id, cls, txt, at) {
    var e = doc.createElement(tag), k;
    if (id) e.id = id;
    if (cls) e.className = cls;
    if (txt != null && txt !== '') e.textContent = txt;
    if (at) for (k in at) if (has(at, k)) e.setAttribute(k, at[k]);
    return e;
  }
  function btn(id, cls, txt, at) { var e = mk('button', id, 'sl-btn' + (cls ? ' ' + cls : ''), txt, at); e.type = 'button'; return e; }
  function clear(e) { while (e && e.firstChild) e.removeChild(e.firstChild); }
  function now() { return Date.now(); }
  function reduced() { try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function plural(n, one, many) { return n + ' ' + (n > 1 ? many : one); }

  /* Icônes : balisage STATIQUE (aucune donnée de joueuse dedans). */
  var IC = {
    lock: '<svg class="sl-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    eye: '<svg class="sl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    back: '<svg class="sl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg class="sl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    list: '<svg class="sl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    chat: '<svg class="sl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    pin: '<svg class="sl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    close: '<svg class="sl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };
  function withIcon(b, icon, label) { b.innerHTML = icon; if (label) b.appendChild(doc.createTextNode(label)); return b; }   /* icon = constante de IC, jamais une donnée */

  function fmtDate(ms) {
    var d, p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    if (typeof ms !== 'number' || !isFinite(ms) || ms <= 0) return '';
    try { d = new Date(ms); return d.getDate() + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); } catch (e) { return ''; }
  }

  /* ---------- messages ---------- */
  function msg(t, bad, ms) {
    var m = $('slMsg'); if (!m) return;
    m.textContent = t || ''; m.className = 'sl-msg' + (bad ? ' bad' : '');
    clearTimeout(S.msgT);
    if (t) S.msgT = setTimeout(function () { m.textContent = ''; m.className = 'sl-msg'; }, ms || 5000);
  }

  /* ---------- services : base, compte, lecture des images ---------- */
  function services() {
    var c = root.claude;
    if (S.svc) return Promise.resolve(S.svc);
    if (!c || !c.use) return Promise.resolve(null);
    return Promise.all([c.use('db'), c.use('user'), Promise.resolve(c.use('livresLecture')).then(null, function () { return null; })]).then(function (r) {
      var db = r[0], u = r[1];
      if (!db || !u || !u.id) return null;
      return Promise.resolve(u.id()).then(function (id) { if (!id) return null; S.svc = { db: db, user: u, read: r[2] || null, me: String(id) }; return S.svc; });
    }, function () { return null; });
  }
  function db() { return S.svc.db; }
  function bind() { BM = root.tylBoardModel; M = root.tylLivreModel; D = root.tylLivreDraw; LI = root.tylLivreImg; return !!(BM && M && D && LI && root.tylBoardDraw); }
  function load(cb) {
    var i = 0;
    if (bind()) { cb(true); return; }
    if (root.tylBoardModel && root.tylBoardModel.need) { root.tylBoardModel.need(NEED, function (err) { cb(!err && bind()); }); return; }
    (function next() {
      var sc;
      if (i >= NEED.length) { cb(bind()); return; }
      sc = doc.createElement('script'); sc.src = NEED[i++]; sc.onload = next; sc.onerror = function () { cb(false); };
      doc.head.appendChild(sc);
    })();
  }

  /* ---------- liste des joueuses ---------- */
  function safeDocs(col) { var p; try { p = col.get(); } catch (e) { return Promise.resolve([]); } return Promise.resolve(p).then(function (sn) { return (sn && sn.docs) || []; }, function () { return []; }); }
  function loadRoster(gen) {
    var d = db(), assign = {}, ids = [], seen = {};
    function add(id) { id = String(id || ''); if (UID_RE.test(id) && id !== S.svc.me && !seen[id]) { seen[id] = 1; ids.push(id); } }
    return Promise.all([safeDocs(d.collection('assign')), safeDocs(d.collection('players'))]).then(function (r) {
      r[0].forEach(function (ds) { assign[ds.id] = ds.data() || {}; add(ds.id); });
      r[1].forEach(function (ds) { add(ds.id); });
      return Promise.resolve(S.svc.user.profiles(ids)).then(null, function () { return {}; });
    }).then(function (prof) {
      var list = [], need = {};
      if (gen !== S.gen) return null;
      ids.forEach(function (id) {
        var p = prof && prof[id], name = p && p.name ? String(p.name).replace(/^\s+|\s+$/g, '') : '';
        if (!p || (!name && !p.email)) return;   /* ligne ancienne sans compte réel (comme le panneau « Joueuses ») */
        list.push({ uid: id, name: name, pid: assign[id] && typeof assign[id].pid === 'string' ? assign[id].pid : '', som: null, state: 'load' });
        if (!name && assign[id] && assign[id].pid) need[assign[id].pid] = 1;
      });
      return Promise.all(Object.keys(need).map(function (pid) {
        return Promise.resolve(d.doc('library/' + pid).get()).then(function (ds) { return [pid, ds && ds.exists && ds.data() && typeof ds.data().name === 'string' ? ds.data().name : '']; }, function () { return [pid, '']; });
      })).then(function (pairs) {
        var names = {}; pairs.forEach(function (p) { names[p[0]] = p[1]; });
        list.forEach(function (r) { if (!r.name) r.name = (r.pid && names[r.pid]) || 'Joueuse sans nom'; });
        list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'fr'); });
        return list;
      });
    });
  }
  function rosterOf(uid) { var i; for (i = 0; i < S.roster.length; i++) if (S.roster[i].uid === uid) return S.roster[i]; return null; }

  /* ---------- abonnements ---------- */
  function normCom(d) {
    var o;
    if (!d || typeof d !== 'object' || typeof d.page !== 'string' || !ID8.test(d.page) || typeof d.texte !== 'string') return null;
    o = { page: d.page, texte: d.texte.slice(0, TXTMAX), prive: d.prive === true, date: typeof d.date === 'number' && isFinite(d.date) ? d.date : 0 };
    if (typeof d.x === 'number' && typeof d.y === 'number' && d.x >= 0 && d.x <= 1 && d.y >= 0 && d.y <= 1) { o.x = d.x; o.y = d.y; }
    return o;
  }
  function onComs(sn) {
    var coms = {}, vus = {};
    ((sn && sn.docs) || []).forEach(function (ds) {
      var m = COM_RE.exec(ds.id), d, c;
      if (!m) return;
      d = ds.data(); if (!d || typeof d !== 'object') return;
      if (m[2] === 'vu') { vus[m[1]] = d; return; }
      c = normCom(d); if (c) (coms[m[1]] = coms[m[1]] || []).push({ id: ds.id, d: c });
    });
    S.coms = coms; S.vus = vus; S.comsOk = true;
    Object.keys(S.pend).forEach(function (u) { if (hasKeys(S.pend[u]) && !S.vuBusy[u]) { clearTimeout(S.vuTm[u]); S.vuTm[u] = setTimeout(function () { flushVu(u); }, 300); } });   /* marques en attente depuis avant la lecture */
    refreshAll();
  }
  function onSom(r, ds) {
    var s = null;
    try { s = ds && ds.exists ? M.normSommaire(ds.data()) : null; } catch (e) { s = null; }
    r.som = s; r.state = 'ok';
    if (S.view === 'shelf') refreshShelf(); else if (S.uid === r.uid) onSomChange();
  }
  function subscribe() {
    S.roster.forEach(function (r) {
      var t = setTimeout(function () { if (r.state === 'load') { r.state = 'err'; if (S.view === 'shelf') refreshShelf(); } }, SOM_TIMEOUT);
      S.timers.push(t);
      try { S.unsub.push(db().doc('livre/' + r.uid).onSnapshot(function (ds) { onSom(r, ds); }, function () { if (r.state === 'load') { r.state = 'err'; if (S.view === 'shelf') refreshShelf(); } })); }
      catch (e) { r.state = 'err'; }
    });
    try { S.unsub.push(db().collection('livrecom').onSnapshot(onComs, function () { /* ignoré : on garde l'état connu */ })); } catch (e2) { /* ignoré */ }
  }
  function unsubscribeAll() {
    S.unsub.forEach(function (u) { try { u(); } catch (e) { /* ignoré */ } }); S.unsub = [];
    S.timers.forEach(function (t) { clearTimeout(t); }); S.timers = [];
    unsubPage();
  }
  function unsubPage() { if (S.pageUnsub) { try { S.pageUnsub(); } catch (e) { /* ignoré */ } S.pageUnsub = null; } }

  /* ---------- « nouvelles pages » : livrecom/<uid>_vu {vu:{<pageId>: maj lue}} ---------- */
  function seenOf(uid) {
    var out = {}, k, rem = S.vus[uid] && S.vus[uid].vu && typeof S.vus[uid].vu === 'object' ? S.vus[uid].vu : {}, p = S.pend[uid] || {};
    for (k in rem) if (has(rem, k) && typeof rem[k] === 'number') out[k] = rem[k];
    for (k in p) if (has(p, k) && (out[k] == null || p[k] > out[k])) out[k] = p[k];
    return out;
  }
  function isNew(seen, e) { return seen[e.id] == null || seen[e.id] < e.maj; }
  function newCount(r) { var seen, n = 0, i; if (!r.som) return 0; seen = seenOf(r.uid); for (i = 0; i < r.som.ordre.length; i++) if (isNew(seen, r.som.ordre[i])) n++; return n; }
  function markRead(uid, pageId, maj) {
    var p = S.pend[uid] || (S.pend[uid] = {});
    if (typeof maj !== 'number' || !isFinite(maj)) maj = 0;
    if (p[pageId] == null || maj > p[pageId]) p[pageId] = maj;
    clearTimeout(S.vuTm[uid]); S.vuTm[uid] = setTimeout(function () { flushVu(uid); }, VU_WAIT);
  }
  function flushVu(uid) {
    var p = S.pend[uid], r = rosterOf(uid), rem = S.vus[uid] && S.vus[uid].vu && typeof S.vus[uid].vu === 'object' ? S.vus[uid].vu : {}, out = {}, k, keep = null, sent = {}, n = 0, data;
    clearTimeout(S.vuTm[uid]);
    if (!p || !hasKeys(p) || S.vuBusy[uid] || !S.svc) return;
    if (!S.comsOk) return;   /* marques existantes pas encore lues (réseau lent, lecture en échec) : on ne réécrit JAMAIS un _vu appauvri ; la marque reste en attente (onComs la relance) */
    if (r && r.som) { keep = {}; r.som.ordre.forEach(function (e) { keep[e.id] = 1; }); }
    for (k in rem) if (has(rem, k) && typeof rem[k] === 'number') out[k] = rem[k];
    for (k in p) if (has(p, k)) { sent[k] = p[k]; if (out[k] == null || p[k] > out[k]) out[k] = p[k]; }
    for (k in out) if (has(out, k)) { if ((keep && !keep[k]) || !ID8.test(k)) delete out[k]; else n++; }
    if (n > 60) return;   /* la base refuse plus de 60 marques : ne devrait pas arriver (le sommaire en compte 60 au plus) */
    data = { v: 1, uid: uid, vu: out, le: now() };
    S.vuBusy[uid] = 1;
    Promise.resolve().then(function () { return db().doc('livrecom/' + uid + '_vu').set(data); }).then(function () {
      S.vuBusy[uid] = 0; S.vuTries[uid] = 0;
      for (k in sent) if (has(sent, k) && S.pend[uid] && S.pend[uid][k] === sent[k]) delete S.pend[uid][k];
      S.vus[uid] = data;
      if (S.pend[uid] && hasKeys(S.pend[uid])) S.vuTm[uid] = setTimeout(function () { flushVu(uid); }, VU_WAIT);
    }, function () {
      S.vuBusy[uid] = 0; S.vuTries[uid] = (S.vuTries[uid] || 0) + 1;
      if (S.open && S.vuTries[uid] < 5) S.vuTm[uid] = setTimeout(function () { flushVu(uid); }, 10000);   /* nouvelle tentative, 5 au plus : la marque n'est pas vitale */
    });
  }
  function flushAllVu() { Object.keys(S.pend).forEach(function (u) { flushVu(u); }); }

  /* ---------- fenêtre ---------- */
  function build() {
    var ov, top, cl;
    if (S.built) return;
    ov = mk('div', 'slOv', 'sl-ov', '', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Salle de lecture', tabindex: '-1' });
    ov.hidden = true;
    top = mk('div', '', 'sl-top');
    top.appendChild(mk('p', '', 'sl-brand', 'Salle de lecture'));
    cl = btn('slClose', '', '', { 'aria-label': 'Fermer la salle de lecture' }); withIcon(cl, IC.close, 'Fermer'); top.appendChild(cl);
    ov.appendChild(top);
    ov.appendChild(mk('main', 'slMain', 'sl-main'));
    ov.appendChild(mk('div', 'slMsg', 'sl-msg', '', { role: 'status', 'aria-live': 'polite' }));
    doc.body.appendChild(ov);
    cl.addEventListener('click', function () { close(true); });
    ov.addEventListener('keydown', onKey);
    S.built = true;
  }
  function open(opener) {
    if (S.open || S.loading) return;
    if (!enabled()) return;
    S.loading = true; S.opener = opener || $('salleBtn');
    load(function (ok) {
      if (!ok) { S.loading = false; return; }
      services().then(function (svc) {
        S.loading = false;
        if (!svc) return;
        build(); doOpen();
      });
    });
  }
  function doOpen() {
    var ov = $('slOv'), g = ++S.gen;
    S.open = true; S.view = 'shelf'; S.roster = []; S.loaded = false; S.err = ''; S.coms = {}; S.vus = {}; S.comsOk = false; S.pend = {}; S.uid = '';
    ov.hidden = false; doc.documentElement.className += ' sl-lock';
    D.setImgSource(imgGet);
    if (root.history && root.history.pushState) { try { root.history.pushState({ tylSalle: 1 }, ''); S.pushed = true; S.hist = 1; } catch (e) { S.pushed = false; S.hist = 0; } }
    root.addEventListener('popstate', onPop); root.addEventListener('resize', onResize); doc.addEventListener('visibilitychange', onVisible); root.addEventListener('pagehide', onHide);
    try { if (root.matchMedia) { S.mq = root.matchMedia('(prefers-color-scheme: dark)'); if (S.mq.addEventListener) S.mq.addEventListener('change', onTheme); } } catch (e3) { S.mq = null; }
    try { if (root.MutationObserver) { S.mo = new root.MutationObserver(onTheme); S.mo.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] }); } } catch (e4) { S.mo = null; }
    renderShelf();
    $('slClose').focus();
    loadRoster(g).then(function (list) {
      if (g !== S.gen || !S.open || !list) return;
      S.roster = list; S.loaded = true; subscribe(); refreshShelf();
    }, function () {
      if (g !== S.gen || !S.open) return;
      S.loaded = true; S.err = 'Impossible de lire la liste des joueuses pour l\'instant (connexion ?).'; refreshShelf();
    });
  }
  function close(viaUi) {
    var o = S.opener;
    if (!S.open) return;
    flushAllVu();
    S.open = false; S.gen++; S.pgGen++;
    unsubscribeAll();
    dropImgs();
    Object.keys(S.vuTm).forEach(function (k) { clearTimeout(S.vuTm[k]); });
    $('slOv').hidden = true; doc.documentElement.className = doc.documentElement.className.replace(/\s*\bsl-lock\b/g, '');
    root.removeEventListener('popstate', onPop); root.removeEventListener('resize', onResize); doc.removeEventListener('visibilitychange', onVisible); root.removeEventListener('pagehide', onHide);
    try { if (S.mq && S.mq.removeEventListener) S.mq.removeEventListener('change', onTheme); } catch (e) { /* ignoré */ }
    try { if (S.mo) S.mo.disconnect(); } catch (e2) { /* ignoré */ }
    S.mq = null; S.mo = null; S.page = null; S.stale = null;
    clear($('slMain'));
    if (S.pushed && viaUi) { try { if (root.history.state && root.history.state.tylSalle) root.history.go(-(S.hist || 1)); } catch (e3) { /* ignoré */ } }   /* défait chaque niveau poussé (étagère, livre) */
    S.pushed = false; S.hist = 0;
    try { if (o && o.focus && !o.hidden) o.focus(); } catch (e4) { /* ignoré */ }
  }
  /* Historique : un niveau poussé par l'étagère (1), un de plus par le livre ouvert (2). Le bouton Retour du téléphone défait un niveau à la fois. */
  function onPop(ev) {
    var lvl = ev && ev.state && ev.state.tylSalle ? ev.state.tylSalle : 0;
    if (!S.open) return;
    if (lvl >= 1) { S.hist = Math.min(S.hist, lvl); if (lvl === 1 && S.view === 'read') backToShelf(); return; }
    S.pushed = false; S.hist = 0; close(false);
  }
  function pushBook() { if (S.pushed && S.hist === 1 && root.history && root.history.pushState) { try { root.history.pushState({ tylSalle: 2 }, ''); S.hist = 2; } catch (e) { /* ignoré */ } } }
  function leaveBook() {   /* sortie par l'interface : on défait aussi l'entrée d'historique du livre, sinon Retour reviendrait dans un livre fermé */
    if (S.hist === 2) { S.hist = 1; try { if (root.history.state && root.history.state.tylSalle === 2) root.history.back(); } catch (e) { /* ignoré */ } }
    backToShelf();
  }
  function onVisible() { if (doc.visibilityState === 'hidden') flushAllVu(); }
  function onHide() { flushAllVu(); }
  function onTheme() { if (S.view === 'read' && S.page) paint(); }
  function onResize() {
    if (!S.open) return;
    if (S.view === 'shelf') { if (perRow() !== S.per) refreshShelf(); }
    else if (S.page) { layout(); paint(); }
  }
  function focusables() {
    var ov = $('slOv'), out = [];
    [].forEach.call(ov.querySelectorAll('button, input, textarea, [tabindex="0"]'), function (e) {
      if (e.disabled || e.hidden || e.getAttribute('tabindex') === '-1') return;
      var r = e.getBoundingClientRect(); if (r.width === 0 && r.height === 0) return;
      out.push(e);
    });
    return out;
  }
  function onKey(ev) {
    var k = ev.key, t = ev.target, tag = t && t.tagName, list, a, i;
    if (k === 'Tab') {   /* le focus reste dans la salle */
      list = focusables(); if (!list.length) return;
      a = doc.activeElement; i = list.indexOf(a);
      if (ev.shiftKey && (i <= 0)) { ev.preventDefault(); list[list.length - 1].focus(); }
      else if (!ev.shiftKey && i === list.length - 1) { ev.preventDefault(); list[0].focus(); }
      return;
    }
    if (k === 'Escape' && tag === 'TEXTAREA') return;   /* Échap dans un champ de commentaire : ni quitter ni effacer le brouillon */
    if (k === 'Escape') {
      ev.preventDefault();
      if (S.view === 'read') {
        if (S.tocOpen) { setToc(false); var tb = $('slTocBtn'); if (tb) tb.focus(); }
        else if (S.placing) { S.placing = false; syncForm(); renderMarks(); }
        else if (S.editing || S.delAsk) { S.editing = ''; S.delAsk = ''; renderComments(); }
        else leaveBook();
      } else close(true);
      return;
    }
    if (S.view !== 'read' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (S.placing && S.ghost && (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown')) {   /* repère au clavier */
      ev.preventDefault();
      var st = ev.shiftKey ? 0.1 : 0.02;
      S.ghost = { x: clamp01(S.ghost.x + (k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0)), y: clamp01(S.ghost.y + (k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0)) };
      renderMarks(); return;
    }
    if (S.placing && k === 'Enter' && t && t.id === 'slStage') { ev.preventDefault(); S.ghost = S.ghost || { x: 0.5, y: 0.5 }; S.placing = false; syncForm(); renderMarks(); return; }
    if (k === 'ArrowRight') { ev.preventDefault(); step(1); }
    else if (k === 'ArrowLeft') { ev.preventDefault(); step(-1); }
  }
  function clamp01(v) { return Math.max(0, Math.min(1, Math.round(v * 1000) / 1000)); }

  /* ---------- étagère ---------- */
  function perRow() { var w = ($('slOv') && $('slOv').clientWidth) || root.innerWidth || 1200; return w <= 640 ? 2 : (w <= 900 ? 3 : 6); }
  function renderShelf() {
    var main = $('slMain'), room, h1, lead;
    S.view = 'shelf'; S.uid = '';
    clear(main);
    room = mk('section', 'slShelf', 'sl-room', '', { 'aria-labelledby': 'slH1' });
    h1 = mk('h1', 'slH1', '', 'Salle de lecture'); room.appendChild(h1);
    lead = mk('p', '', 'sl-lead'); lead.innerHTML = IC.lock; lead.appendChild(doc.createTextNode(' Un livre par joueuse. Ouvre-le pour le lire et laisser des commentaires. Tu ne peux pas modifier ce livre, seulement le commenter.')); room.appendChild(lead);
    room.appendChild(mk('div', 'slWall', 'sl-wall'));
    room.appendChild(mk('div', 'slLegend', 'sl-legend'));
    main.appendChild(room);
    refreshShelf();
  }
  function bookNode(r) {
    var b, n = newCount(r), np = r.som ? r.som.ordre.length : 0, meta, label, nm;
    b = mk('button', '', 'sl-book' + (r.state === 'ok' && !np ? ' sl-empty-book' : ''), '', { 'data-uid': r.uid });
    b.type = 'button';
    if (r.state === 'load') meta = 'Chargement…';
    else if (r.state === 'err') meta = 'Lecture impossible pour l\'instant';
    else if (!np) meta = 'Aucune page écrite';
    else meta = plural(np, 'page', 'pages') + (r.som.maj ? ' · écrit ' + fmtDate(r.som.maj).split(' ')[0] : '');
    label = r.name + ', ' + (r.state === 'ok' ? (np ? plural(np, 'page', 'pages') : 'livre vide') : (r.state === 'load' ? 'chargement' : 'lecture impossible')) + (n ? ', ' + n + ' ' + (n > 1 ? 'nouvelles pages' : 'nouvelle page') + ' depuis ta dernière lecture' : '');
    b.setAttribute('aria-label', label);
    if (n) b.appendChild(mk('span', '', 'sl-badge', n + (n > 1 ? ' nouvelles' : ' nouvelle'), { 'aria-hidden': 'true' }));
    b.appendChild(mk('span', '', 'sl-name', r.name));
    nm = mk('span', '', 'sl-meta', meta); b.appendChild(nm);
    b.addEventListener('click', function () { openBook(r.uid); });
    b.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') b.className += ' lit'; });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { b.addEventListener(ev, function () { setTimeout(function () { b.className = b.className.replace(/\s*\blit\b/g, ''); }, 250); }); });
    return b;
  }
  function refreshShelf() {
    var wall = $('slWall'), leg = $('slLegend'), i, row, per, focusUid = '', a = doc.activeElement, total = 0;
    if (!wall || S.view !== 'shelf') return;
    if (a && a.classList && a.classList.contains('sl-book')) focusUid = a.getAttribute('data-uid');
    clear(wall); clear(leg);
    if (!S.loaded) { wall.appendChild(mk('p', '', 'sl-state', 'Chargement des livres…')); return; }
    if (S.err) {
      wall.appendChild(mk('p', '', 'sl-state', S.err));
      var rb = btn('slRetry', '', 'Réessayer'); rb.addEventListener('click', function () { var g = S.gen; S.loaded = false; S.err = ''; refreshShelf(); loadRoster(g).then(function (l) { if (g !== S.gen || !S.open || !l) return; S.roster = l; S.loaded = true; unsubscribeAll(); subscribe(); refreshShelf(); }, function () { S.loaded = true; S.err = 'Impossible de lire la liste des joueuses pour l\'instant (connexion ?).'; refreshShelf(); }); });
      wall.lastChild.appendChild(doc.createElement('br')); wall.lastChild.appendChild(rb); return;
    }
    if (!S.roster.length) { wall.appendChild(mk('p', '', 'sl-state', 'Aucune joueuse pour l\'instant. Les livres apparaîtront ici dès qu\'une joueuse aura un compte.')); return; }
    per = S.per = perRow();
    for (i = 0; i < S.roster.length; i += per) {
      row = mk('div', '', 'sl-row'); row.style.setProperty('--per', String(per));
      S.roster.slice(i, i + per).forEach(function (r) { row.appendChild(bookNode(r)); total += newCount(r); });
      wall.appendChild(row);
    }
    if (total) { var l1 = mk('span', ''); l1.appendChild(mk('span', '', 'sl-badge', 'N nouvelles')); l1.appendChild(doc.createTextNode(' pages ajoutées ou modifiées depuis ta dernière lecture')); leg.appendChild(l1); }
    leg.appendChild(mk('span', '', '', 'Survole, touche ou tabule sur un livre pour lire le nom en lumière.'));
    if (focusUid) { var f = wall.querySelector('.sl-book[data-uid="' + focusUid + '"]'); if (f) f.focus(); }
  }
  function refreshAll() {
    if (!S.open) return;
    if (S.view === 'shelf') refreshShelf();
    else { renderComments(); renderMarks(); syncToc(); syncSideBtn(); syncForm(); }
  }

  /* ---------- livre ouvert ---------- */
  function cur() { return rosterOf(S.uid); }
  function openBook(uid) {
    var r = rosterOf(uid), main = $('slMain'), rd, top, h, nav, col, side;
    if (!r) return;
    S.view = 'read'; S.uid = uid; S.idx = -1; S.pageId = ''; S.page = null; S.raw = ''; S.stale = null; S.sel = ''; S.editing = ''; S.delAsk = ''; S.placing = false; S.ghost = null; S.tocOpen = false; S.sideOpen = false; S.editDraft = null; S.pgGen++;
    clear(main);
    rd = mk('section', 'slReader', 'sl-reader', '', { 'aria-label': 'Livre de ' + r.name });
    rd.appendChild((function () {
      var head = mk('div', '', 'sl-rhead'), t = mk('div', '', 'sl-rtop'), back = btn('slBack', '', '');
      withIcon(back, IC.back, 'Retour à l\'étagère'); back.addEventListener('click', leaveBook); t.appendChild(back);
      h = mk('h1', 'slTitle', '', 'Livre de ' + r.name); t.appendChild(h);
      top = mk('span', '', 'sl-chip'); top.innerHTML = IC.eye; top.appendChild(doc.createTextNode('Lecture seule')); t.appendChild(top);
      head.appendChild(t);
      head.appendChild(mk('p', 'slBookTitle', 'sl-booktitle'));
      var ro = mk('p', 'slRo', 'sl-ro'); ro.innerHTML = IC.lock; ro.appendChild(doc.createTextNode('Tu ne peux pas modifier ce livre, seulement le commenter.')); head.appendChild(ro);
      return head;
    })());
    col = mk('div', 'slCol', 'sl-col');
    col.appendChild(mk('div', 'slNav', 'sl-nav'));
    col.appendChild(mk('h2', 'slPTitle', 'sl-ptitle'));
    col.appendChild(mk('div', 'slBody', ''));
    rd.appendChild(col);
    side = mk('aside', 'slSide', 'sl-side', '', { 'data-open': 'false', 'aria-label': 'Commentaires du MJ' });
    rd.appendChild(side);
    main.appendChild(rd);
    buildSide();
    pushBook();
    onSomChange(true);
    try { $('slBack').focus(); } catch (e) { /* ignoré */ }
  }
  function backToShelf() {
    var uid = S.uid;
    flushVu(uid);
    S.pgGen++; unsubPage(); dropImgs(); S.page = null; S.stale = null;
    renderShelf();
    var f = $('slWall') && $('slWall').querySelector('.sl-book[data-uid="' + uid + '"]'); if (f) f.focus();
  }
  /* Le sommaire du livre ouvert a changé (ou vient d'arriver) : on met à jour la navigation SANS changer de page. */
  function onSomChange(first) {
    var r = cur(), body = $('slBody'), i;
    if (!r || S.view !== 'read') return;
    $('slBookTitle').textContent = r.som && r.som.titre ? '« ' + r.som.titre + ' »' : '';
    if (r.state === 'load') { setBody('Chargement du livre…'); return; }
    if (r.state === 'err' && !r.som) { setBody('Impossible de lire ce livre pour l\'instant (connexion ?). Retourne à l\'étagère et réessaie.'); return; }
    if (!r.som || !r.som.ordre.length) { setBody(r.name + ' n\'a encore écrit aucune page. Reviens plus tard : la pastille « nouvelles pages » apparaîtra sur l\'étagère.', true); return; }
    if (!S.page && !S.pageId) {   /* première ouverture : première page non lue, sinon la dernière page regardée, sinon la première */
      ensureReaderBody();
      var seen = seenOf(r.uid), start = 0, last = lsGet('tyl-salle-last-' + r.uid), j;
      for (i = 0; i < r.som.ordre.length; i++) if (isNew(seen, r.som.ordre[i])) { start = i; j = 1; break; }
      if (!j && last) for (i = 0; i < r.som.ordre.length; i++) if (r.som.ordre[i].id === last) start = i;
      goTo(start, true);
      return;
    }
    ensureReaderBody();
    i = M.indexOf(r.som, S.pageId); if (i >= 0) S.idx = i;
    renderNav();
  }
  function setBody(text, keepNav) {
    var body = $('slBody'); clear(body); if (!keepNav) clear($('slNav'));
    if (keepNav) clear($('slNav'));
    body.appendChild(mk('div', '', 'sl-panel', '')); body.firstChild.appendChild(mk('h2', '', '', keepNav ? 'Ce livre est vide' : 'Livre')); body.firstChild.appendChild(mk('p', '', '', text));
    $('slPTitle').textContent = ''; var s = $('slSide'); if (s) s.hidden = true;
  }
  function ensureReaderBody() {
    var body = $('slBody'), wrap, st, pg, alt, stale, s = $('slSide');
    if (s) s.hidden = false;
    if ($('slStage')) return;
    clear(body);
    wrap = mk('div', 'slStageWrap', 'sl-stagewrap');
    stale = mk('div', 'slStale', 'sl-stale', '', { role: 'status' }); stale.hidden = true;
    stale.appendChild(mk('p', 'slStaleTxt', '')); var rl = btn('slReload', 'danger', 'Recharger la page'); stale.appendChild(rl); rl.addEventListener('click', reloadPage);
    wrap.appendChild(stale);
    st = mk('div', 'slStage', 'sl-stage', '', { tabindex: '0', role: 'group' });
    pg = mk('div', 'slPage', 'sl-page', '', { 'data-ready': '0' });
    pg.appendChild(mk('canvas', 'slCv', '', '', { 'aria-hidden': 'true' }));
    st.appendChild(pg); wrap.appendChild(st); body.appendChild(wrap);
    alt = mk('ul', 'slAlt', 'sl-alt'); body.appendChild(alt);
    body.appendChild(mk('p', '', 'sl-hint', 'Flèches du clavier, glisser, ou boutons pour tourner les pages.'));
    bindStage(st);
  }
  function renderNav() {
    var r = cur(), nav = $('slNav'), n, i, sb, tb, pn, nTot, nNew, seen;
    if (!r || !r.som || !nav) return;
    n = r.som.ordre.length; i = M.indexOf(r.som, S.pageId); if (i < 0) i = Math.max(0, Math.min(S.idx, n - 1));
    seen = seenOf(r.uid); nNew = newCount(r);
    if (!nav.firstChild) {
      var prev = btn('slPrev', '', '', { 'aria-label': 'Page précédente' }), next = btn('slNext', '', '', { 'aria-label': 'Page suivante' }), lab = mk('label', '', 'sl-pno', '', { 'for': 'slPno' });
      withIcon(prev, IC.back); withIcon(next, IC.next);
      lab.appendChild(mk('span', '', 'sl-alt', 'Aller à la page')); pn = mk('input', 'slPno', '', '', { type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-describedby': 'slPnoTot' }); lab.appendChild(pn); lab.appendChild(mk('span', 'slPnoTot', '', ''));
      tb = btn('slTocBtn', '', '', { 'aria-expanded': 'false', 'aria-controls': 'slTocList' }); withIcon(tb, IC.list, 'Sommaire'); tb.appendChild(mk('span', 'slTocNew', 'sl-tag-new'));
      sb = btn('slSideBtn', 'sl-sidebtn', '', { 'aria-expanded': 'false', 'aria-controls': 'slSide' }); sb.setAttribute('type', 'button'); withIcon(sb, IC.chat, 'Commentaires'); sb.appendChild(mk('span', 'slSideCnt', ''));
      nav.appendChild(prev); nav.appendChild(lab); nav.appendChild(next); nav.appendChild(tb); nav.appendChild(sb);
      var tl = mk('ul', 'slTocList', 'sl-toc', '', { 'aria-label': 'Sommaire' }); tl.hidden = true; nav.appendChild(tl);
      prev.addEventListener('click', function () { step(-1); }); next.addEventListener('click', function () { step(1); });
      tb.addEventListener('click', function () { setToc(!S.tocOpen); if (S.tocOpen) { var f = $('slTocList').querySelector('[aria-current]') || $('slTocList').querySelector('button'); if (f) f.focus(); } else tb.focus(); });
      sb.addEventListener('click', function () { S.sideOpen = !S.sideOpen; $('slSide').setAttribute('data-open', S.sideOpen ? 'true' : 'false'); sb.setAttribute('aria-expanded', S.sideOpen ? 'true' : 'false'); if (S.sideOpen) { try { $('slSide').scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignoré */ } } });
      pn.addEventListener('change', function () { var v = parseInt(pn.value, 10), rr = cur(); if (isNaN(v) || !rr || !rr.som) { pn.value = String(S.idx + 1); return; } goTo(Math.max(1, Math.min(rr.som.ordre.length, v)) - 1); pn.value = String(S.idx + 1); });
      pn.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); pn.dispatchEvent(new root.Event('change')); } if (e.key === 'Escape') { e.preventDefault(); pn.value = String(S.idx + 1); pn.blur(); } });
      tl.addEventListener('click', function (e) { var b = e.target && e.target.closest ? e.target.closest('button[data-i]') : null; if (!b) return; setToc(false); goTo(parseInt(b.getAttribute('data-i'), 10)); tb.focus(); });
    }
    $('slPrev').disabled = i <= 0; $('slNext').disabled = i >= n - 1;
    pn = $('slPno'); if (doc.activeElement !== pn) pn.value = String(i + 1);
    $('slPnoTot').textContent = 'sur ' + n;
    $('slTocNew').textContent = nNew ? String(nNew) : ''; $('slTocNew').hidden = !nNew;
    syncSideBtn(); syncToc();
  }
  function syncToc() {
    var r = cur(), tl = $('slTocList'), tb = $('slTocBtn'), seen, i, li, b;
    if (!r || !r.som || !tl) return;
    tb.setAttribute('aria-expanded', S.tocOpen ? 'true' : 'false'); tl.hidden = !S.tocOpen;
    if (!S.tocOpen) return;
    seen = seenOf(r.uid); clear(tl);
    r.som.ordre.forEach(function (e, k) {
      li = mk('li', ''); b = mk('button', '', '', '', { 'data-i': String(k), type: 'button' });
      if (e.id === S.pageId) b.setAttribute('aria-current', 'true');
      b.appendChild(mk('span', '', 'n', String(k + 1))); b.appendChild(mk('span', '', 't', e.t || ('Page ' + (k + 1))));
      if (isNew(seen, e)) b.appendChild(mk('span', '', 'sl-tag-new', 'nouvelle'));
      li.appendChild(b); tl.appendChild(li);
    });
  }
  function setToc(v) { S.tocOpen = !!v; syncToc(); }
  function step(d) { var r = cur(), i = S.idx + d; if (r && r.som && i >= 0 && i < r.som.ordre.length) goTo(i); }
  function goTo(i, first) {
    var r = cur(), id, dir, g;
    if (!r || !r.som || i < 0 || i >= r.som.ordre.length) return;
    id = r.som.ordre[i].id;
    dir = (!first && S.idx >= 0 && S.pageId !== id) ? (i > S.idx ? 'next' : 'prev') : '';
    if (id !== S.pageId) { S.sel = ''; S.editing = ''; S.delAsk = ''; S.placing = false; S.ghost = null; S.editDraft = null; var nt = $('slNt'); if (nt) { nt.value = ''; var pv = $('slPv'); if (pv) pv.checked = false; } }
    if (id !== S.pageId) dropImgs();   /* le cache d'images ne survit pas au changement de page (mémoire) */
    S.idx = i; S.pageId = id; S.stale = null; g = ++S.pgGen; unsubPage();
    ensureReaderBody(); renderNav(); renderStale();
    var pg = $('slPage'); if (pg) pg.setAttribute('data-ready', '0');
    readPage(r.uid, id).then(function (res) {
      if (g !== S.pgGen || !S.open || S.view !== 'read') return;
      showPage(res.p, res.raw, dir, first);
    }, function () {
      if (g !== S.pgGen || !S.open) return;
      msg('Impossible de lire cette page pour l\'instant.', true);
      var pg2 = $('slPage'); if (pg2) pg2.setAttribute('data-ready', '0');
    });
  }
  function readPage(uid, id) {
    return Promise.resolve(db().doc('livre/' + uid + '_' + id).get()).then(function (ds) {
      var raw;
      if (!ds || !ds.exists) throw new Error('absente');
      raw = ds.data();
      return { p: M.normPage(raw, id), raw: JSON.stringify(raw) };
    });
  }
  function showPage(p, raw, dir, first) {
    var r = cur(), pg = $('slPage'), e = r && r.som ? r.som.ordre[M.indexOf(r.som, p.id)] : null;
    S.page = p; S.raw = raw;
    $('slPTitle').textContent = p.titre || (e && e.t) || ('Page ' + (S.idx + 1));
    $('slStage').setAttribute('aria-label', 'Page ' + (S.idx + 1) + ' sur ' + (r && r.som ? r.som.ordre.length : 1) + '. Flèches gauche et droite pour tourner.');
    pg.className = 'sl-page' + (dir && !reduced() ? ' turn-' + dir : '');
    renderAlt(); layout(); paint(); renderMarks(); renderComments(); syncForm(); renderNav(); renderStale();
    pg.setAttribute('data-ready', '1');
    subscribePage(r.uid, p.id);
    markRead(r.uid, p.id, Math.max(e ? e.maj : 0, p.maj || 0));
    lsSet('tyl-salle-last-' + r.uid, p.id);
    if (first) { try { $('slStage').focus({ preventScroll: true }); } catch (e1) { /* ignoré */ } }
    refreshBadgesOnly();
  }
  function refreshBadgesOnly() { syncToc(); var n = $('slTocNew'), r = cur(); if (n && r) { var c = newCount(r); n.textContent = c ? String(c) : ''; n.hidden = !c; } }
  function renderAlt() {
    var ul = $('slAlt'), els = S.page ? S.page.els : [], i, n = 0, t = 0, sh = 0, im = 0;
    if (!ul) return; clear(ul);
    for (i = 0; i < els.length; i++) {
      if (els[i].t === 'bloc' || els[i].t === 'text') { if (n < 60) { ul.appendChild(mk('li', '', '', 'Texte : ' + els[i].tx)); n++; } }
      else if (els[i].t === 'stroke') t++; else if (els[i].t === 'img') im++; else sh++;
    }
    if (im) ul.appendChild(mk('li', '', '', 'Images : ' + im));
    if (t) ul.appendChild(mk('li', '', '', 'Dessin : ' + plural(t, 'trait', 'traits')));
    if (sh) ul.appendChild(mk('li', '', '', 'Formes et flèches : ' + sh));
  }

  /* ---------- dessin de la page (canevas) ---------- */
  function layout() {
    var st = $('slStage'), pg = $('slPage'), r, w;
    if (!st || !pg) return;
    r = st.getBoundingClientRect(); if (r.width < 10) return;
    w = Math.max(120, Math.min(r.width - 16, (r.height - 16) * AR));
    pg.style.width = Math.round(w) + 'px'; pg.style.height = Math.round(w / AR) + 'px';
  }
  function themeColors() {
    var cs = root.getComputedStyle(doc.documentElement), g = function (n, d) { var v = cs.getPropertyValue(n); return v ? v.replace(/^\s+|\s+$/g, '') : d; };
    return { ink: g('--ink', '#1d2924'), brass: g('--brass', '#a97514'), surface: g('--surface', '#fbfaf4'), line: g('--line', '#dad5c1'), paper: g('--lv-paper', '#f7f1dc'), rule: g('--lv-rule', '#cbbf98'), bg: g('--surface-2', '#ece8d9') };
  }
  function paint() {
    var cv = $('slCv'), pg = $('slPage'), W, H, dpr, k, g, s, C;
    if (!cv || !pg || !S.page || !D) return;
    W = pg.clientWidth; H = pg.clientHeight; if (W < 10) return;
    dpr = Math.min(root.devicePixelRatio || 1, 2); k = Math.min(1, 2048 / (Math.max(W, H) * dpr)); dpr *= k;
    cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(W * dpr / AR));
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g = cv.getContext('2d'); if (!g) return;
    s = cv.width; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(s, 0, 0, s, 0, 0);
    C = { s: s, ox: 0, oy: 0, dpr: dpr, z: 1 };
    try { var T = themeColors(); D.drawSheet(g, S.page.fond, AR, C, T); D.drawEls(g, S.page.els, AR, C, T, ''); } catch (e) { /* un élément illisible ne casse pas la lecture */ }
  }

  /* ---------- images : download authentifié du dossier de la joueuse (capacité « livresLecture ») ---------- */
  function imgGet(a) {
    var key = S.uid + '|' + a, c = S.imgs[key];
    if (!c) { c = S.imgs[key] = { st: 'load', im: null, url: '', n: 0, t: 0 }; imgFetch(key, a, S.uid); }
    else if (c.st === 'retry' && now() - c.t > 5000 && c.n < 3) { c.st = 'load'; imgFetch(key, a, S.uid); }
    return { ok: c.st === 'ok', im: c.im };
  }
  function imgFetch(key, a, uid) {
    var c = S.imgs[key], rd = S.svc && S.svc.read;
    if (!rd) { c.st = 'bad'; return; }
    rd.download(uid, a).then(function (blob) { if (S.imgs[key] === c) imgShow(key, blob); }, function (e) { if (S.imgs[key] !== c) return; c.n++; c.t = now(); c.st = (e && (e.code === 'not_found' || e.code === 'invalid_argument')) ? 'bad' : 'retry'; });
  }
  /* On LIT D'ABORD l'en-tête du fichier (type et dimensions, jamais le type déclaré) : ni webp/jpeg, ni dimensions lisibles, ou dimensions énormes = refusée SANS être décodée. */
  function imgShow(key, blob) {
    var c = S.imgs[key];
    if (!c) return;
    function bad(big) { if (S.imgs[key] === c) { c.st = 'bad'; if (big === true) msg('Image trop grande, non affichée.', true, 6000); paint(); } }
    LI.head(blob).then(function (head) {
      var ty = BM.sniffType(head), d = BM.imgDims(head), u, im;
      if (S.imgs[key] !== c) return;
      if ((ty !== 'webp' && ty !== 'jpeg') || !d) { bad(); return; }
      if (BM.imgTooBig(d.w, d.h) || d.w * d.h > IMG_PIX || Math.max(d.w, d.h) > IMG_DIM) { bad(true); return; }   /* plafond de la salle : 4 Mpx, 2048 px (une joueuse n'envoie jamais plus de 1600 px) */
      try { u = root.URL.createObjectURL(blob); } catch (e) { bad(); return; }
      im = new root.Image();
      im.onload = function () { if (S.imgs[key] !== c) { try { root.URL.revokeObjectURL(u); } catch (e1) { /* ignoré */ } return; } c.im = im; c.url = u; c.st = 'ok'; paint(); };
      im.onerror = function () { try { root.URL.revokeObjectURL(u); } catch (e2) { /* ignoré */ } bad(); };
      im.src = u;
    }, function () { bad(); });
  }
  function dropImgs() { var k; for (k in S.imgs) if (has(S.imgs, k) && S.imgs[k].url) { try { root.URL.revokeObjectURL(S.imgs[k].url); } catch (e) { /* ignoré */ } } S.imgs = {}; }

  /* ---------- page modifiée / supprimée pendant la lecture ---------- */
  function subscribePage(uid, id) {
    unsubPage();
    try { S.pageUnsub = db().doc('livre/' + uid + '_' + id).onSnapshot(function (ds) { onPageSnap(id, ds); }, function () { /* ignoré */ }); } catch (e) { S.pageUnsub = null; }
  }
  function onPageSnap(id, ds) {
    if (id !== S.pageId || !S.page || S.view !== 'read') return;
    if (!ds || !ds.exists) { S.stale = 'gone'; renderStale(); return; }
    var raw = JSON.stringify(ds.data());
    if (raw !== S.raw) S.stale = 'changed'; else S.stale = null;
    renderStale();
  }
  function renderStale() {
    var b = $('slStale'), t = $('slStaleTxt'), r = $('slReload'), who = (cur() && cur().name) || 'La joueuse';
    if (!b) return;
    if (!S.stale) { b.hidden = true; return; }
    b.hidden = false;
    if (S.stale === 'gone') { t.textContent = 'Page supprimée : ' + who + ' a supprimé cette page pendant ta lecture. Ce que tu vois n\'a pas bougé.'; r.textContent = 'Recharger le livre'; }
    else { t.textContent = 'Page modifiée : ' + who + ' a modifié cette page pendant ta lecture. Ce que tu vois n\'a pas bougé.'; r.textContent = 'Recharger la page'; }
  }
  function reloadPage() {
    var r = cur(), id = S.pageId, g = ++S.pgGen, n, i;
    if (!r || !r.som) return;
    if (S.stale === 'gone' || M.indexOf(r.som, id) < 0) {   /* la page n'existe plus : on va à la page voisine du sommaire à jour */
      n = r.som.ordre.length;
      if (!n) { S.pageId = ''; S.page = null; S.stale = null; unsubPage(); onSomChange(); return; }
      i = Math.max(0, Math.min(S.idx, n - 1)); S.stale = null; S.pageId = ''; goTo(i, true); return;
    }
    readPage(r.uid, id).then(function (res) {
      if (g !== S.pgGen || !S.open) return;
      S.stale = null; showPage(res.p, res.raw, '', false);
      var st = $('slStage'); if (st) { try { st.focus({ preventScroll: true }); } catch (e) { /* ignoré */ } }
    }, function () { if (g !== S.pgGen) return; S.stale = 'gone'; renderStale(); msg('Impossible de recharger cette page pour l\'instant.', true); });
  }

  /* ---------- gestes sur la page : glisser pour tourner, toucher pour poser un repère ---------- */
  function bindStage(st) {
    var x0 = null, y0 = null;
    st.addEventListener('pointerdown', function (e) { if (e.target && e.target.closest && e.target.closest('.sl-mark')) { x0 = null; return; } x0 = e.clientX; y0 = e.clientY; });
    st.addEventListener('pointerup', function (e) {
      var dx, dy, r, gx, gy;
      if (x0 == null) return;
      dx = e.clientX - x0; dy = e.clientY - y0; x0 = null;
      if (S.placing && Math.abs(dx) < 8 && Math.abs(dy) < 8) {
        r = $('slPage').getBoundingClientRect(); gx = (e.clientX - r.left) / r.width; gy = (e.clientY - r.top) / r.height;
        if (gx >= 0 && gx <= 1 && gy >= 0 && gy <= 1) { S.ghost = { x: clamp01(gx), y: clamp01(gy) }; S.placing = false; syncForm(); renderMarks(); }
        return;
      }
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    });
    st.addEventListener('pointercancel', function () { x0 = null; });
    st.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  /* ---------- commentaires ---------- */
  function comsOf(uid) { return S.coms[uid] || []; }
  function pageComs() {
    return comsOf(S.uid).filter(function (c) { return c.d.page === S.pageId; }).sort(function (a, b) { return a.d.date - b.d.date || (a.id < b.id ? -1 : 1); });
  }
  function findCom(id) { var l = comsOf(S.uid), i; for (i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function localPut(id, d) {
    var l = S.coms[S.uid] = (S.coms[S.uid] || []).filter(function (c) { return c.id !== id; });
    var nd = normCom(d); if (nd) l.push({ id: id, d: nd });
  }
  function localDel(id) { S.coms[S.uid] = (S.coms[S.uid] || []).filter(function (c) { return c.id !== id; }); }
  function cleanText(t) { return String(t == null ? '' : t).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/^\s+|\s+$/g, '').slice(0, TXTMAX); }
  function buildSide() {
    var side = $('slSide'), pl, form, f1, nt, chk, row, pb, ub, hint, full, snd;
    clear(side);
    pl = mk('section', 'slListWrap', 'sl-panel', '', { 'aria-labelledby': 'slListH' });
    pl.appendChild(mk('h2', 'slListH', '', 'Mes commentaires sur cette page')); pl.appendChild(mk('ul', 'slList', 'sl-clist'));
    side.appendChild(pl);
    form = mk('form', 'slForm', 'sl-panel sl-form', '', { 'aria-labelledby': 'slFormH', novalidate: 'novalidate' });
    form.appendChild(mk('h2', 'slFormH', '', 'Ajouter un commentaire'));
    f1 = mk('div', '', 'sl-field'); f1.appendChild(mk('label', '', 'l', 'Ton commentaire', { 'for': 'slNt' }));
    nt = mk('textarea', 'slNt', '', '', { maxlength: String(TXTMAX), placeholder: 'Une remarque, une piste, une question pour la joueuse' }); f1.appendChild(nt); f1.appendChild(mk('div', 'slCnt', 'sl-count', '0 / ' + TXTMAX)); form.appendChild(f1);
    chk = mk('label', '', 'sl-chk', '', { 'for': 'slPv' }); chk.appendChild(mk('input', 'slPv', '', '', { type: 'checkbox' }));
    var sp = mk('span', ''); sp.appendChild(mk('b', '', '', 'Note privée MJ')); sp.appendChild(mk('small', '', '', 'Invisible de la joueuse. Elle ne la verra jamais.')); chk.appendChild(sp); form.appendChild(chk);
    row = mk('div', '', 'sl-formrow'); pb = btn('slPlace', '', '', { 'aria-pressed': 'false' }); withIcon(pb, IC.pin, 'Placer un repère sur la page'); ub = btn('slUnplace', '', 'Sans repère'); ub.hidden = true; row.appendChild(pb); row.appendChild(ub); form.appendChild(row);
    hint = mk('p', 'slPlaceHint', 'sl-hint', 'Touche ou clique l\'endroit de la page à signaler (ou Entrée sur la page, puis les flèches).'); hint.hidden = true; form.appendChild(hint);
    full = mk('p', 'slFull', 'sl-full', 'Ce livre a atteint la limite de ' + MAXCOM + ' commentaires : supprime-en un pour en ajouter.', { role: 'status' }); full.hidden = true; form.appendChild(full);
    row = mk('div', '', 'sl-formrow'); snd = btn('slSend', 'primary', 'Publier pour la joueuse'); snd.type = 'submit'; snd.disabled = true; row.appendChild(snd); form.appendChild(row);
    side.appendChild(form);
    nt.addEventListener('input', function () { if (nt.value.length > TXTMAX) nt.value = nt.value.slice(0, TXTMAX); syncForm(); });
    $('slPv').addEventListener('change', syncForm);
    pb.addEventListener('click', function () { S.placing = !S.placing; syncForm(); renderMarks(); if (S.placing) { try { $('slStage').focus({ preventScroll: true }); } catch (e) { /* ignoré */ } } });
    ub.addEventListener('click', function () { S.ghost = null; S.placing = false; syncForm(); renderMarks(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); sendNew(); });
    $('slList').addEventListener('click', onListClick);
  }
  function syncForm() {
    var nt = $('slNt'), pv = $('slPv'), snd = $('slSend'), cnt = $('slCnt'), form = $('slForm'), full = comsOf(S.uid).length >= MAXCOM, pb = $('slPlace'), ub = $('slUnplace'), st = $('slStage');
    if (!nt) return;
    cnt.textContent = nt.value.length + ' / ' + TXTMAX;
    form.className = 'sl-panel sl-form' + (pv.checked ? ' priv' : '');
    snd.textContent = pv.checked ? 'Enregistrer la note privée' : 'Publier pour la joueuse';
    snd.disabled = !cleanText(nt.value) || full || S.busy;
    nt.disabled = full; pv.disabled = full; $('slFull').hidden = !full;
    pb.setAttribute('aria-pressed', S.placing ? 'true' : 'false'); pb.lastChild.nodeValue = S.ghost ? 'Repère placé : le déplacer' : 'Placer un repère sur la page';
    ub.hidden = !S.ghost; $('slPlaceHint').hidden = !S.placing;
    if (st) st.className = 'sl-stage' + (S.placing ? ' sl-placing' : '');
  }
  function syncSideBtn() { var c = $('slSideCnt'); if (c) c.textContent = ' (' + pageComs().length + ')'; }
  function renderMarks() {
    var pg = $('slPage'), list, old, i, c, b;
    if (!pg) return;
    old = pg.querySelectorAll('.sl-mark, .sl-ghost'); for (i = old.length - 1; i >= 0; i--) pg.removeChild(old[i]);
    list = pageComs();
    list.forEach(function (c2, k) {
      if (c2.d.x == null) return;
      b = mk('button', '', 'sl-mark' + (c2.d.prive ? ' priv' : '') + (S.sel === c2.id ? ' sel' : ''), '', { 'data-c': c2.id, 'aria-label': 'Commentaire ' + (k + 1) + (c2.d.prive ? ', note privée MJ' : ''), type: 'button' });
      b.style.left = (c2.d.x * 100) + '%'; b.style.top = (c2.d.y * 100) + '%'; b.appendChild(mk('span', '', '', String(k + 1)));
      b.addEventListener('click', function () { selectCom(c2.id, true); });
      pg.appendChild(b);
    });
    if (S.ghost) { var gh = mk('span', '', 'sl-ghost'); gh.style.left = (S.ghost.x * 100) + '%'; gh.style.top = (S.ghost.y * 100) + '%'; pg.appendChild(gh); }
    syncSideBtn();
  }
  function selectCom(id, scroll) {
    S.sel = id; renderMarks(); renderComments();
    if (scroll) {
      S.sideOpen = true; var s = $('slSide'), sb = $('slSideBtn'); s.setAttribute('data-open', 'true'); if (sb) sb.setAttribute('aria-expanded', 'true');
      var li = s.querySelector('[data-cid="' + id + '"]'); if (li) { try { li.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignoré */ } var f = li.querySelector('button'); if (f) f.focus(); }
    }
  }
  function renderComments() {
    var ul = $('slList'), h = $('slListH'), list, ed, edp, focusId = '', focusAct = '', a = doc.activeElement;
    if (!ul) return;
    if (S.editing && $('slEd')) { S.editDraft = { id: S.editing, t: $('slEd').value, p: $('slEdp') ? $('slEdp').checked : false }; }
    if (a && a.getAttribute && a.getAttribute('data-act') && a.closest) { var li0 = a.closest('[data-cid]'); if (li0) { focusId = li0.getAttribute('data-cid'); focusAct = a.getAttribute('data-act'); } }
    list = pageComs(); clear(ul);
    h.textContent = 'Mes commentaires sur cette page (' + list.length + ')';
    if (!list.length) { var li1 = mk('li', '', 'sl-none', 'Aucun commentaire sur cette page. Écris le premier ci-dessous.'); ul.appendChild(li1); }
    list.forEach(function (c, i) { ul.appendChild(comNode(c, i)); });
    if (S.editing && $('slEd') && S.editDraft && S.editDraft.id === S.editing) { $('slEd').value = S.editDraft.t; $('slEdp').checked = S.editDraft.p; if (a && a.id === 'slEd') $('slEd').focus(); }
    else if (focusId && focusAct) { var f = ul.querySelector('[data-cid="' + focusId + '"] [data-act="' + focusAct + '"]'); if (f) f.focus(); }
    syncSideBtn();
  }
  function comNode(c, i) {
    var d = c.d, li = mk('li', '', 'sl-cm' + (d.prive ? ' priv' : '') + (S.sel === c.id ? ' sel' : ''), '', { 'data-cid': c.id }), hd, vis, body, acts, ask, ed;
    hd = mk('div', '', 'hd'); hd.appendChild(mk('span', '', 'num' + (d.x == null ? ' none' : ''), d.x == null ? '-' : String(i + 1), { title: d.x == null ? 'Sans repère sur la page' : 'Repère ' + (i + 1) }));
    vis = mk('span', '', 'sl-vis ' + (d.prive ? 'pv' : 'pub')); vis.innerHTML = d.prive ? IC.lock : IC.eye; vis.appendChild(doc.createTextNode(d.prive ? 'Note privée MJ, invisible de la joueuse' : 'Visible de la joueuse')); hd.appendChild(vis);
    if (d.date) hd.appendChild(mk('span', '', '', fmtDate(d.date)));
    li.appendChild(hd);
    if (S.editing === c.id) {
      li.appendChild(mk('label', '', 'sl-alt', 'Modifier le commentaire', { 'for': 'slEd' }));
      ed = mk('textarea', 'slEd', '', d.texte, { maxlength: String(TXTMAX) }); li.appendChild(ed);
      var chk = mk('label', '', 'sl-chk', '', { 'for': 'slEdp' }), inp = mk('input', 'slEdp', '', '', { type: 'checkbox' }); inp.checked = d.prive; chk.appendChild(inp);
      var sp = mk('span', ''); sp.appendChild(mk('b', '', '', 'Note privée MJ')); sp.appendChild(mk('small', '', '', d.prive ? 'Invisible de la joueuse.' : 'Si tu coches : le commentaire est supprimé puis recréé en note privée (il disparaît de chez la joueuse).')); chk.appendChild(sp); li.appendChild(chk);
      acts = mk('div', '', 'acts'); acts.appendChild(btn('', 'sm primary', 'Enregistrer', { 'data-act': 'save', 'data-c': c.id })); acts.appendChild(btn('', 'sm', 'Annuler', { 'data-act': 'cancel' })); li.appendChild(acts);
      ed.addEventListener('input', function () { if (ed.value.length > TXTMAX) ed.value = ed.value.slice(0, TXTMAX); });
    } else {
      li.appendChild(mk('p', '', 'tx', d.texte));
      if (S.delAsk === c.id) {
        ask = mk('div', '', 'askdel', '', { role: 'alert' }); ask.appendChild(mk('span', '', '', 'Supprimer ce commentaire ?'));
        ask.appendChild(btn('', 'sm danger', 'Oui, supprimer', { 'data-act': 'del-yes', 'data-c': c.id })); ask.appendChild(btn('', 'sm', 'Garder', { 'data-act': 'del-no' })); li.appendChild(ask);
      } else {
        acts = mk('div', '', 'acts'); acts.appendChild(btn('', 'sm', 'Modifier', { 'data-act': 'edit', 'data-c': c.id })); acts.appendChild(btn('', 'sm', 'Supprimer', { 'data-act': 'del', 'data-c': c.id }));
        if (d.x != null) acts.appendChild(btn('', 'sm', 'Voir le repère', { 'data-act': 'show', 'data-c': c.id }));
        li.appendChild(acts);
      }
    }
    return li;
  }
  function onListClick(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null, a, id, li;
    if (!b) { li = e.target && e.target.closest ? e.target.closest('.sl-cm') : null; if (li && !(e.target.closest('textarea, input, label'))) { S.sel = li.getAttribute('data-cid'); renderMarks(); renderComments(); } return; }
    a = b.getAttribute('data-act'); id = b.getAttribute('data-c');
    if (a === 'edit') { S.editing = id; S.delAsk = ''; S.editDraft = null; renderComments(); var ed = $('slEd'); if (ed) ed.focus(); }
    else if (a === 'cancel') { var e0 = S.editing; S.editing = ''; S.editDraft = null; renderComments(); var x = $('slList').querySelector('[data-cid="' + e0 + '"] [data-act="edit"]'); if (x) x.focus(); }
    else if (a === 'save') saveEdit(id);
    else if (a === 'del') { S.delAsk = id; S.editing = ''; renderComments(); var no = $('slList').querySelector('[data-act="del-no"]'); if (no) no.focus(); }
    else if (a === 'del-no') { var d0 = S.delAsk; S.delAsk = ''; renderComments(); var y = $('slList').querySelector('[data-cid="' + d0 + '"] [data-act="del"]'); if (y) y.focus(); }
    else if (a === 'del-yes') delCom(id);
    else if (a === 'show') { S.sel = id; renderMarks(); renderComments(); var m = $('slPage').querySelector('.sl-mark.sel'); if (m) m.focus(); }
  }
  function busy(v) { S.busy = !!v; syncForm(); }
  function fail(what) { busy(false); msg(what + ' Rien n\'a été perdu : réessaie dans un instant.', true, 8000); }
  function newComId() { return S.uid + '_c' + M.newId(); }
  function comData(c, texte, prive) {
    var o = { v: 1, uid: S.uid, page: c.page, auteur: 'mj', texte: texte, prive: !!prive, date: c.date || now() };   /* une modification garde la date d'origine : même rang, même numéro de repère */
    if (c.x != null) { o.x = c.x; o.y = c.y; }
    return o;
  }
  function sendNew() {
    var nt = $('slNt'), pv = $('slPv'), t = cleanText(nt.value), data, id;
    if (!t || S.busy || !S.pageId || comsOf(S.uid).length >= MAXCOM) return;
    data = { v: 1, uid: S.uid, page: S.pageId, auteur: 'mj', texte: t, prive: !!pv.checked, date: now() };
    if (S.ghost) { data.x = S.ghost.x; data.y = S.ghost.y; }
    id = newComId(); busy(true);
    Promise.resolve().then(function () { return db().doc('livrecom/' + id).set(data); }).then(function () {
      localPut(id, data); nt.value = ''; pv.checked = false; S.ghost = null; S.placing = false; busy(false);
      renderMarks(); renderComments(); syncForm();
      msg(data.prive ? 'Note privée enregistrée. La joueuse ne la voit pas.' : 'Commentaire publié. La joueuse le voit sur sa page.');
    }, function () { fail('Le commentaire n\'a pas pu être enregistré.'); });
  }
  function saveEdit(id) {
    var c = findCom(id), ed = $('slEd'), chk = $('slEdp'), t, pv, data, nid, old;
    if (!c || !ed || S.busy) return;
    t = cleanText(ed.value); if (!t) { msg('Le commentaire ne peut pas être vide.', true); return; }
    pv = !!chk.checked; data = comData(c.d, t, pv); old = c.d; busy(true);
    function done(text) { S.editing = ''; S.editDraft = null; busy(false); renderMarks(); renderComments(); syncForm(); msg(text); }
    if (!old.prive && pv) {
      /* La base refuse qu'un commentaire PUBLIC devienne une note privée (la joueuse garderait l'ancien texte en cache) : on supprime, puis on recrée. */
      nid = newComId();
      Promise.resolve().then(function () { return db().doc('livrecom/' + id)['delete'](); }).then(function () {
        localDel(id);
        return Promise.resolve().then(function () { return db().doc('livrecom/' + nid).set(data); }).then(function () { localPut(nid, data); S.sel = ''; done('Commentaire supprimé puis recréé en note privée.'); }, function () {
          /* supprimé mais pas recréé : le texte revient dans le formulaire, rien n'est perdu */
          var nt = $('slNt'); if (nt) { nt.value = t; $('slPv').checked = true; } S.ghost = old.x != null ? { x: old.x, y: old.y } : null; S.editing = ''; busy(false); renderMarks(); renderComments(); syncForm();
          msg('Le commentaire a été supprimé mais la note privée n\'a pas pu être créée : ton texte est dans le formulaire, enregistre-le de nouveau.', true, 12000);
        });
      }, function () { fail('Le commentaire n\'a pas pu être modifié.'); });
      return;
    }
    Promise.resolve().then(function () { return db().doc('livrecom/' + id).set(data); }).then(function () { localPut(id, data); done('Commentaire modifié.'); }, function () { fail('Le commentaire n\'a pas pu être modifié.'); });
  }
  function delCom(id) {
    if (S.busy) return; busy(true);
    Promise.resolve().then(function () { return db().doc('livrecom/' + id)['delete'](); }).then(function () {
      localDel(id); S.delAsk = ''; S.sel = ''; busy(false); renderMarks(); renderComments(); syncForm(); msg('Commentaire supprimé.');
    }, function () { S.delAsk = ''; fail('Le commentaire n\'a pas pu être supprimé.'); renderComments(); });
  }

  /* ---------- point d'entrée ---------- */
  root.tylSalle = { open: open, close: function () { close(true); }, isOpen: function () { return S.open; }, enabled: enabled };
})(typeof window !== 'undefined' ? window : this);
