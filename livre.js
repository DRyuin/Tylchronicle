/* livre.js : « Mon livre » de la joueuse (lot 9) : pages où écrire et dessiner, retrouvées sur tous ses appareils.
   Le livre suit le COMPTE : sommaire = livre/<uid>, page = livre/<uid>_<id> (<uid> = identifiant du compte connecté, jamais le personnage).
   Le MJ peut LIRE ce livre (jamais l'écrire) : le texte « Le MJ peut lire ton livre. » reste affiché. Pas d'écriture en direct pour le livre lui-même.
   Lot 10 : la joueuse LIT (jamais n'écrit) les commentaires PUBLICS du MJ sur la page ouverte (livrecom/<uid>_c<8>) : pastille « N commentaires du MJ », liste en lecture seule,
   repères x/y ; une note privée n'est jamais affichée (filtre ici EN PLUS de la RLS de la base) ; dernier état connu gardé hors ligne (localStorage « tyl-livre-com-<uid> »).
   Lit un document précis (jamais toute la collection) ; écrit une page par `set`, regroupé par un anti-rebond d'environ 1 s (aucune écriture par pixel :
   un trait = un élément, ajouté à la fin du trait). Si les collections `livre` / `livrecom` n'existent pas encore côté serveur (migration 022 non appliquée),
   l'écran le dit clairement et le bouton disparaît pour la session : aucun autre écran n'est touché.
   Modules : tableau-modele.js, tableau-rendu.js (moteur du tableau, non modifiés), livre-modele.js, tableau-vue.js, livre-rendu.js. ES5 ; tout texte saisi via textContent / value. */
(function (root) {
  'use strict';
  var doc = root.document;
  if (!doc || root.tylLivre) return;   /* deux chargeurs (ancienne et nouvelle vue) : une seule exécution */
  var NEED = ['tableau-rendu.js', 'livre-modele.js', 'tableau-vue.js', 'livre-rendu.js', 'livre-image.js', 'livre-file.js'];
  var DEBOUNCE = 1000, MAX_WAIT = 8000;
  var $ = function (id) { return doc.getElementById(id); };
  var M = null, BM = null, D = null, VW = null, LI = null, FL = null;     /* livre-modele, tableau-modele, livre-rendu, tableau-vue, livre-image */
  /* Un seul onglet écrit (livre-file.js, lock). Sans le verrou : LECTURE SEULE (ni fichier local, ni envoi, ni modification). */
  var LK = null;
  var SETTLE_MS = 300;   /* le stockage local d'un autre onglet met quelques millisecondes à nous parvenir : on attend avant de relire */

  var S = { built: false, open: false, ready: false, off: false, svc: null, uid: '', som: null, pages: {}, cur: '', tool: 'pen', color: 0, th: 1, fs: 1, shape: 'rect', fill: false, sel: '', editing: '', editSnap: null, editGood: '',
    hist: null, dirty: {}, busy: {}, again: {}, tm: {}, first: {}, tries: {}, touched: {}, V: null, theme: null, opener: null, pushed: false, msgT: 0, mq: null, mo: null, gest: null, fingerDraws: true, fingerSet: false, penSeen: false, kb: false, saveState: 'ok', gen: 0, mode: 'page', searchT: 0, searchGen: 0, removed: {}, chg: {}, imgs: {}, pend: {}, bad: {}, seen: {}, imgN: null, rmq: [], rmT: 0,
    yielding: false, mine: false, checking: false, prep: 0, epoch: 0, want: '', suspended: false, takeT: 0, followT: 0, srv: {}, tryM: {}, ver: {}, cas: {}, delTry: {}, qApplied: false, noCache: false, purged: false, conf: {}, refused: {}, dels: {}, somSig: '', q: null, st: null, qLoaded: false, qOk: true, qFull: false, persistT: 0, net: 'ok', auth: false };

  /* Commentaires du MJ (lecture seule) : liste publique connue, abonnement, panneau ouvert. Aucun lien avec la file d'enregistrement du livre. */
  var C = { list: [], uid: '', unsub: null, open: false, gen: 0 };
  /* Habillage de la nouvelle vue (nv-livre.js) : facultatif, relu à chaque ouverture. Sans lui, rien ne change. */
  function habit(quoi, a) { var h = S.habit; if (!h || !h[quoi]) return; try { h[quoi](a); } catch (e) { if (root.console) root.console.error('livre : habillage', e); } }
  function enabled() { return !(root.TYL_CONFIG && root.TYL_CONFIG.livre === false); }
  function lsGet(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* ignoré */ } }
  function mk(tag, id, cls, txt, at) {
    var e = doc.createElement(tag), k;
    if (id) e.id = id;
    if (cls) e.className = cls;
    if (txt) e.textContent = txt;
    if (at) for (k in at) if (Object.prototype.hasOwnProperty.call(at, k)) e.setAttribute(k, at[k]);
    return e;
  }
  /* « mine » : le verrou est à nous ET la file a été relue depuis (un verrou tout juste arrivé ne permet pas encore d'écrire). */
  function canStore() { return !LK || (S.mine && LK.holds()); }          /* écrire sur l'appareil, envoyer */
  function canEdit() { return S.ready && !S.yielding && canStore(); }    /* modifier le livre */
  function readOnly() { return !!LK && (S.yielding || !canStore()); }
  function btn(id, cls, txt, at) { var e = mk('button', id, 'lv-btn' + (cls ? ' ' + cls : ''), txt, at); e.type = 'button'; return e; }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function now() { return Date.now(); }

  /* ---------- messages et état d'enregistrement ---------- */
  function msg(t, bad, ms) {
    var m = $('lvMsg'); if (!m) return;
    m.textContent = t || ''; m.className = 'lv-msg' + (bad ? ' bad' : '');
    clearTimeout(S.msgT);
    if (t && ms !== 0) S.msgT = setTimeout(function () { m.textContent = ''; m.className = 'lv-msg'; }, ms || 6000);
  }
  /* Indicateur discret : enregistré / en attente / hors ligne / session expirée / choix à faire / non enregistré. */
  function saveTxt(st) {
    if (st === 'ok') return 'Enregistré';
    if (st === 'wait') return 'En attente d\'envoi…';
    if (st === 'off') return S.qOk ? 'Hors ligne : gardé sur cet appareil' : 'Hors ligne : pas encore enregistré';
    if (st === 'auth') return S.qOk ? 'Session expirée : reconnecte-toi (gardé sur cet appareil)' : 'Session expirée : reconnecte-toi';
    if (st === 'conf') return 'Choix à faire : modifié ailleurs';
    if (st === 'bad') return 'Non enregistré';
    if (st === 'ro') return 'Lecture seule';
    return '';
  }
  function setSave(st) {
    var e = $('lvSave'); S.saveState = st;
    if (!e) return;
    e.textContent = saveTxt(st); e.className = 'lv-save' + (st === 'bad' || st === 'off' || st === 'auth' || st === 'conf' ? ' bad' : ''); e.setAttribute('data-state', st);
  }
  function hasKeys(o) { var k; for (k in o) if (Object.prototype.hasOwnProperty.call(o, k) && o[k]) return true; return false; }
  function refreshSave() {
    var pend = anyPending(), st;
    if (readOnly()) st = 'ro';
    else if (hasKeys(S.conf)) st = 'conf';
    else if (pend && S.auth) st = 'auth';
    else if (hasKeys(S.refused)) st = 'bad';
    else if (pend && (S.net === 'down' || (root.navigator && root.navigator.onLine === false))) st = 'off';
    else st = pend ? 'wait' : 'ok';
    setSave(st);
  }
  function anyPending() { var k; for (k in S.dirty) if (Object.prototype.hasOwnProperty.call(S.dirty, k) && S.dirty[k]) return true; for (k in S.busy) if (S.busy[k]) return true; for (k in S.pend) if (Object.prototype.hasOwnProperty.call(S.pend, k)) return true; return false; }

  /* ---------- services : base et compte ---------- */
  function services() {
    var c = root.claude;
    if (S.svc) return Promise.resolve(S.svc);
    if (!c || !c.use) return Promise.resolve(null);
    return Promise.all([c.use('db'), c.use('user'), Promise.resolve(c.use('livres')).then(null, function () { return null; })]).then(function (r) {
      var db = r[0], u = r[1];
      if (!db || !u || !u.id) return null;
      return Promise.resolve(u.id()).then(function (id) { if (!id) return null; S.svc = { db: db, uid: String(id), img: r[2] || null }; return S.svc; });
    }, function () { return null; });
  }
  function pagePath(id) { return 'livre/' + S.uid + '_' + id; }
  function somPath() { return 'livre/' + S.uid; }

  /* ---------- données : file locale d'abord, puis envoi regroupé ---------- */
  function keyPath(key) { return key === 'som' ? somPath() : pagePath(key.slice(2)); }
  function serialize(key) {
    var id, p;
    if (key === 'som') { var s = M.normSommaire(S.som); s.maj = now(); return s; }
    id = key.slice(2); p = S.pages[id];
    if (!p) return null;
    /* une page ne cite jamais une image pas encore dans le bucket (ni refusée) : elle y sera ajoutée dès que l'envoi de l'image a réussi */
    return M.pageOut({ v: p.v, id: p.id, titre: p.titre, fond: p.fond, maj: p.maj, els: p.els.filter(function (e) { return !(e.t === 'img' && (S.pend[e.a] || S.bad[e.a])); }) }, now());
  }
  function sig(som) { return JSON.stringify([som.titre, som.couv, som.ordre.map(function (o) { return [o.id, o.t]; })]); }
  function schedule(key, ms) { clearTimeout(S.tm[key]); S.tm[key] = setTimeout(function () { send(key); }, Math.min(ms == null ? DEBOUNCE : ms, MAX_WAIT)); }
  /* Anti-rebond d'environ 1 s, mais jamais plus de MAX_WAIT (8 s) après la PREMIÈRE modification non envoyée : des traits rapprochés ne repoussent plus l'envoi indéfiniment. */
  function mark(key) {
    var t = now(), w;
    if (!canStore()) return;
    if (key !== 'som') S.chg[key.slice(2)] = 1;
    if (!S.dirty[key] || !S.first[key]) S.first[key] = t;
    S.dirty[key] = 1;
    w = Math.max(0, Math.min(DEBOUNCE, S.first[key] + MAX_WAIT - t));
    schedule(key, w); persistSoon(); refreshSave();
  }
  function afterWrite() { refreshSave(); }

  /* File locale (livre-file.js) : tout ce qui n'est pas encore dans la base est écrit sur CET appareil (localStorage : synchrone, sûr à la fermeture) AVANT l'envoi. */
  /* Cache local du sommaire / de la dernière page (lecture hors ligne) : plus écrit après une déconnexion ou une session perdue (audit M1). */
  function cacheSom(som) { if (S.st && !S.noCache && canStore()) S.st.saveSom(som); }
  function onPurge(ev) {
    var keep = !!(ev && ev.detail && ev.detail.keepQueue);
    S.noCache = true; clearTimeout(S.persistT); S.persistT = 0;
    stopTake(); if (LK && !LK.holds()) LK.stopWait();   /* plus de session ici : on ne prend pas la main ; celui qui l'a la rend en rechargeant */
    if (!keep) { S.purged = true; S.off = true; C.list = []; if (LK) LK.quiet(); }   /* déconnexion demandée : plus rien n'est écrit sur l'appareil, plus rien n'est envoyé */
  }
  root.addEventListener('tyl-livre-purge', onPurge);
  function openQueue() {
    if (S.qLoaded && S.st) return;
    S.st = FL.store(S.uid); S.q = S.st.load(); S.qLoaded = true;
    S.rmq = S.q.rm.slice();
  }
  function dataFor(key) {
    if (key === 'som') return S.som ? M.normSommaire(S.som) : null;
    var p = S.pages[key.slice(2)];
    return p ? M.pageOut(p, p.maj || 0) : null;
  }
  /* Au plus 300 ms après la PREMIÈRE modification : une frappe ou des traits continus ne repoussent jamais l'écriture sur l'appareil. */
  function persistSoon() { if (!S.persistT) S.persistT = setTimeout(persistNow, 300); }
  function persistNow() {
    var f, k, d, r, ok = true, a, id;
    clearTimeout(S.persistT); S.persistT = 0;
    if (!S.st || !FL || S.purged || !canStore()) return;
    /* TANT QUE la file locale n'a pas été rejouée dans l'état (applyQueue), on ne la réécrit JAMAIS : le livre n'est pas encore chargé, l'état est vide, l'écrire effacerait les modifications en attente */
    if (!S.qApplied) return;
    f = FL.empty(S.uid);
    for (k in S.dirty) if (Object.prototype.hasOwnProperty.call(S.dirty, k) && S.dirty[k]) { d = dataFor(k); if (d) { r = FL.putDoc(f, k, d, S.srv[k] == null ? -1 : S.srv[k], now(), S.tryM[k]); if (!r.ok) ok = false; } }
    for (k in S.busy) if (Object.prototype.hasOwnProperty.call(S.busy, k) && S.busy[k] && !f.docs[k]) { d = dataFor(k); if (d) { r = FL.putDoc(f, k, d, S.srv[k] == null ? -1 : S.srv[k], now(), S.tryM[k]); if (!r.ok) ok = false; } }
    for (k in S.conf) if (Object.prototype.hasOwnProperty.call(S.conf, k) && !f.docs[k]) { d = dataFor(k); if (d) { r = FL.putDoc(f, k, d, S.srv[k] == null ? -1 : S.srv[k], now(), S.tryM[k]); if (!r.ok) ok = false; } }
    for (id in S.dels) if (Object.prototype.hasOwnProperty.call(S.dels, id)) { r = FL.putDoc(f, 'del:' + id, S.dels[id] === null ? { refs: [], unk: 1 } : { refs: S.dels[id] }, -1, now()); if (!r.ok) ok = false; }
    for (a in S.pend) if (Object.prototype.hasOwnProperty.call(S.pend, a) && S.pend[a].saved !== false) { r = FL.putImg(f, a, { size: S.pend[a].blob ? S.pend[a].blob.size : (S.pend[a].size || 1), type: S.pend[a].ext === 'webp' ? 'image/webp' : 'image/jpeg', page: S.pend[a].page }); if (!r.ok) ok = false; }
    FL.addRm(f, S.rmq);
    if (!S.noCache && S.cur && S.pages[S.cur] && (d = dataFor('p:' + S.cur))) S.st.savePage({ id: S.cur, data: d, srv: S.srv['p:' + S.cur] == null ? -1 : S.srv['p:' + S.cur] });
    S.q = f;
    r = S.st.save(f);
    S.qOk = ok && r;
    if (!S.qOk && !S.qFull && !FL.isEmpty(f)) { S.qFull = true; msg(FL.FULL, true, 12000); }
    if (S.qOk) S.qFull = false;
    if (S.saveState === 'off' || S.saveState === 'auth') refreshSave();
    if (LK) { LK.setSafe(S.qOk && !unsavedImg()); if (!S.open) releaseSoon(); }
  }
  /* Version du serveur : est-elle celle que nous prolongeons ? Sinon quelqu'un d'autre (autre appareil) a écrit ce document depuis. Jamais d'écrasement sans le dire.
     Rend aussi la date `maj` à prolonger (base) : le SERVEUR la revérifie à l'écriture (compare-and-set, migration 022). Une page qui existait sur le serveur et n'y est
     plus a été supprimée ailleurs : conflit « gone », elle n'est PAS recréée en silence. */
  function checkRemote(key, data) {
    return Promise.resolve(S.svc.db.doc(keyPath(key)).get()).then(function (ds) {
      var sv, m, a, b;
      if (!ds || !ds.exists) {
        if (key !== 'som' && S.srv[key] > 0) return { conflict: true, server: { gone: true } };
        return { conflict: false, base: -1 };
      }
      sv = ds.data(); m = (sv && typeof sv.maj === 'number') ? sv.maj : 0;
      if (S.srv[key] === m || S.tryM[key] === m) return { conflict: false, base: m };   /* la version qu'on prolonge, ou NOTRE envoi dont la réponse s'est perdue */
      if (key === 'som') {
        a = M.normSommaire(sv); b = M.normSommaire(data);
        if (sig(a) === sig(b)) return { conflict: false, base: m };
        if (sig(b) === S.somSig && sig(M.normSommaire(S.som)) === S.somSig) return { adopt: true, server: a };   /* ici le sommaire n'a pas changé de structure : on prend celui de l'autre appareil */
        return { conflict: true, server: sv };
      }
      a = JSON.stringify(M.normPage(sv, key.slice(2)).els); b = JSON.stringify(M.normPage(data, key.slice(2)).els);
      if (a === b && sv.titre === data.titre && sv.fond === data.fond) return { conflict: false, base: m };
      return { conflict: true, server: sv };
    });
  }
  function isAuthErr(e) { return !!e && e.code === 'unavailable' && /session/i.test(String(e.message || '')); }
  /* Une seule fonction d'envoi pour tous les documents : un envoi à la fois par document, la dernière version locale.
     Relecture (GET) seulement au PREMIER envoi d'un document ouvert (ou après une erreur) : ensuite la base envoyée est celle de notre dernière écriture et le serveur refuse
     (« conflit-livre ») si quelqu'un a écrit entre-temps : on retombe alors sur la relecture, qui montre le bandeau. */
  function send(key) {
    var data, wasPage = key !== 'som', pre, ep = S.epoch;
    clearTimeout(S.tm[key]);
    if (S.off || !S.svc || S.conf[key] || S.yielding || !canStore()) return Promise.resolve();
    if (S.busy[key]) { S.again[key] = 1; return Promise.resolve(); }
    if (!S.dirty[key]) return Promise.resolve();
    data = serialize(key);
    if (!data) { delete S.dirty[key]; return Promise.resolve(); }
    delete S.dirty[key]; delete S.first[key]; S.busy[key] = 1;
    pre = S.ver[key] ? Promise.resolve({ conflict: false, base: S.srv[key] == null ? -1 : S.srv[key] }) : checkRemote(key, data);
    return pre.then(function (v) {
      if (ep !== S.epoch) return;   /* l'onglet a cédé puis relu le livre entre-temps */
      if (S.yielding || !canStore()) { S.busy[key] = 0; S.dirty[key] = 1; return; }
      if (v.adopt) { S.busy[key] = 0; adoptSom(v.server); return; }
      if (v.conflict) { S.busy[key] = 0; S.dirty[key] = 1; S.conf[key] = v.server; persistNow(); showConf(); return; }
      S.tryM[key] = data.maj; persistNow(); data.base = v.base;
      return Promise.resolve(S.svc.db.doc(keyPath(key)).set(data)).then(function () {
        if (ep !== S.epoch) return;
        S.busy[key] = 0; S.tries[key] = 0; S.cas[key] = 0; S.net = 'ok'; S.auth = false; S.refused[key] = 0; S.ver[key] = 1;
        S.srv[key] = data.maj; delete S.tryM[key];
        if (key === 'som') { S.somSig = sig(M.normSommaire(data)); cacheSom(M.normSommaire(data)); }
        if (wasPage) touchSom(key.slice(2), false);
        if (S.again[key]) { S.again[key] = 0; if (S.dirty[key]) schedule(key, 50); }
        persistNow(); afterWrite();
      });
    }).then(null, function (e) {
      var cas = isCas(e), n;
      if (ep !== S.epoch) return;
      S.busy[key] = 0; S.dirty[key] = 1; S.again[key] = 0; S.ver[key] = 0;
      if (cas && (S.cas[key] = (S.cas[key] || 0) + 1) <= 5) { schedule(key, 100); return; }   /* le serveur a vu une autre version : on relit, et le bandeau s'affiche s'il y a lieu */
      if (!cas && e && e.code === 'invalid_argument') { S.refused[key] = 1; refreshSave(); msg('Le serveur a refusé d\'enregistrer ' + (wasPage ? 'cette page' : 'le sommaire') + '. Elle reste ouverte ici.', true, 0); return; }
      n = S.tries[key] = (S.tries[key] || 0) + 1;
      if (isAuthErr(e)) S.auth = true; else S.net = 'down';
      persistNow(); refreshSave();
      schedule(key, M.sendDelay(n - 1));
    });
  }
  function flushAll() {
    var k, ps = [];
    if (!canStore()) return Promise.resolve();
    for (k in S.pend) if (Object.prototype.hasOwnProperty.call(S.pend, k)) ps.push(uploadImg(k));
    for (k in S.dirty) if (Object.prototype.hasOwnProperty.call(S.dirty, k) && S.dirty[k]) ps.push(send(k));
    return Promise.all(ps);
  }
  /* Le sommaire d'un autre appareil remplace le nôtre quand nous n'avions pas changé sa structure (ordre, titres, couverture). */
  function adoptSom(sv) {
    S.som = sv; S.srv.som = sv.maj; S.somSig = sig(sv); delete S.dirty.som;
    cacheSom(sv);
    msg('Ton livre a été mis à jour depuis un autre appareil.', false, 6000);
    if (M.indexOf(S.som, S.cur) < 0 && S.som.ordre.length) { goPage(S.som.ordre[0].id); return; }
    if (S.mode === 'index') renderIndex(); else syncNav();
    persistNow(); afterWrite();
  }
  /* ----- conflit : la page (ou le sommaire) a été écrit ailleurs depuis notre dernière lecture, ou la page a été SUPPRIMÉE ailleurs ----- */
  function isGone(key) { var c = S.conf[key]; return !!c && c.gone === true; }
  function showConf() {
    var ks = Object.keys(S.conf).filter(function (k) { return S.conf[k]; }), c = $('lvConf'), gone;
    if (!c) return;
    if (!ks.length || readOnly()) { c.hidden = true; refreshSave(); return; }
    gone = isGone(ks[0]);
    $('lvConfT').textContent = gone
      ? 'Cette page a été supprimée sur un autre appareil. Restaurer la recrée avec ta version et la remet dans le sommaire ; abandonner la retire d\'ici. Rien n\'a été recréé pour l\'instant.'
      : (ks[0] === 'som' ? 'Le sommaire de ton livre (ordre, titres, couverture)' : 'Cette page') + ' a été modifié' + (ks[0] === 'som' ? '' : 'e') + ' sur un autre appareil. Garder la tienne remplace l\'autre version ; prendre l\'autre efface ce que tu as changé ici. Rien n\'a été écrasé pour l\'instant.';
    $('lvConfKeep').textContent = gone ? 'Restaurer' : 'Garder la mienne'; $('lvConfTake').textContent = gone ? 'Abandonner' : 'Prendre l\'autre';
    c.hidden = false; c.setAttribute('data-key', ks[0]); refreshSave();
  }
  function confKey() { var c = $('lvConf'); return c ? c.getAttribute('data-key') : ''; }
  /* Restaurer une page supprimée ailleurs : le sommaire du serveur (il ne la cite plus) reçoit à nouveau la page, puis la page est recréée avec NOTRE version. */
  function restoreGone(key) {
    var id = key.slice(2), p = S.pages[id], t = now();
    return Promise.resolve(S.svc.db.doc(somPath()).get()).then(function (ds) {
      var sv = (ds && ds.exists) ? M.normSommaire(ds.data()) : null, s2, s3;
      if (sv) {
        s2 = M.indexOf(sv, id) >= 0 ? sv : M.addPage(sv, id, t);
        if (!s2) { msg('Impossible de restaurer : le livre a déjà 60 pages. Supprime une page puis réessaie.', true, 9000); return; }
        if (p && p.titre) { s3 = M.setPageTitle(s2, id, p.titre, t); if (s3) s2 = s3; }
        S.som = s2; S.srv.som = sv.maj; S.somSig = sig(sv); S.ver.som = 0; mark('som');
      }
      delete S.conf[key]; S.srv[key] = -1; S.ver[key] = 0; S.dirty[key] = 1;
      showConf(); syncNav(); if (S.mode === 'index') renderIndex(); persistNow(); send(key);
    }, function () { msg('Impossible de restaurer pour l\'instant (connexion ?). Rien n\'a changé.', true, 9000); });
  }
  function confKeep() {
    var key = confKey(), sv = key ? S.conf[key] : null;
    if (!key || !canEdit()) return;
    if (isGone(key)) { restoreGone(key); return; }
    delete S.conf[key]; S.srv[key] = (sv && typeof sv.maj === 'number') ? sv.maj : -1; S.ver[key] = 0; S.dirty[key] = 1;
    showConf(); persistNow(); send(key);
  }
  /* Abandonner une page supprimée ailleurs : retirée d'ici (page, images en attente, ligne du sommaire) ; rien n'est écrit dans la base pour elle. */
  function abandonGone(key) {
    var id = key.slice(2), a, s2, first;
    delete S.conf[key]; delete S.dirty[key]; clearTimeout(S.tm[key]); S.ver[key] = 0;
    for (a in S.pend) if (Object.prototype.hasOwnProperty.call(S.pend, a) && S.pend[a].page === id) dropPend(a);
    delete S.pages[id]; delete S.srv[key]; delete S.seen[id]; delete S.chg[id];
    if (S.som && M.indexOf(S.som, id) >= 0) { s2 = M.removePage(S.som, id); if (s2) { S.som = s2; mark('som'); } }
    first = S.som && S.som.ordre.length ? S.som.ordre[0].id : '';
    if (S.cur === id && !first) { delete S.dirty.som; clearTimeout(S.tm.som); delete S.first.som; }   /* plus aucune page : loadBook() relit le sommaire du serveur, notre sommaire local (vidé) ne doit pas être gardé dans la file avec une base périmée */
    persistNow();   /* AVANT loadBook() : loadBook remet qApplied à faux, persistNow ne ferait alors plus rien et la page abandonnée resterait dans la file */
    if (S.cur === id) { S.cur = ''; if (first) goPage(first); else loadBook(); }
    else if (S.mode === 'index') renderIndex(); else syncNav();
    showConf(); persistNow(); afterWrite();
  }
  function confTake() {
    var key = confKey(), sv = key ? S.conf[key] : null, id, p, a;
    if (!key || !canEdit()) return;
    if (isGone(key)) { abandonGone(key); return; }
    delete S.conf[key]; delete S.dirty[key]; clearTimeout(S.tm[key]); S.ver[key] = 0;
    if (sv) {
      if (key === 'som') {
        S.som = M.normSommaire(sv); S.srv.som = S.som.maj; S.somSig = sig(S.som); cacheSom(S.som);
        if (M.indexOf(S.som, S.cur) < 0 && S.som.ordre.length) { showConf(); persistNow(); goPage(S.som.ordre[0].id); return; }
        if (S.mode === 'index') renderIndex(); else syncNav();
      } else {
        id = key.slice(2); p = M.normPage(sv, id);
        for (a in S.pend) if (Object.prototype.hasOwnProperty.call(S.pend, a) && S.pend[a].page === id) { dropPend(a); }
        S.pages[id] = p; S.srv[key] = sv.maj; S.seen[id] = (S.seen[id] || []).concat(M.imgRefs(p.els));
        if (id === S.cur) showPageView();
      }
    }
    showConf(); persistNow(); afterWrite();
  }
  function dropPend(a) { delete S.pend[a]; dropImgCache(a); if (S.st) S.st.delBlob(a); }
  /* Date de dernière modification d'une page dans le sommaire : au plus toutes les 30 s (et à la sortie de la page). */
  function touchSom(id, force) {
    var t = now();
    if (!S.som || M.indexOf(S.som, id) < 0 || !canStore()) return;
    if (!S.chg[id]) return;   /* page non modifiée depuis la dernière date : rien à écrire */
    if (!force && S.touched[id] && t - S.touched[id] < 30000) return;
    S.touched[id] = t; delete S.chg[id]; S.som = M.touchPage(S.som, id, t); mark('som');
  }

  /* ---------- chargement : sommaire, puis la page ouverte seulement ---------- */
  function showOff(title, text, retry) {
    var v = $('lvOff');
    S.off = true; S.ready = false;
    $('lvPageView').hidden = true; if ($('lvIndexView')) $('lvIndexView').hidden = true;
    v.hidden = false; v.textContent = '';
    v.appendChild(mk('h2', '', '', title)); v.appendChild(mk('p', '', '', text));
    if (retry) { var b = btn('lvRetry', 'go', 'Réessayer'); b.addEventListener('click', function () { v.hidden = true; S.off = false; loadBook(); }); v.appendChild(b); }
    $('lvOv').setAttribute('data-ready', 'off'); setSave('ok'); $('lvSave').textContent = '';
  }
  function serverNotReady() {
    try { root.sessionStorage.setItem('tyl-livre-off', '1'); } catch (e) { /* ignoré */ }
    if (S.opener && S.opener.id === 'pvLivreBtn') S.opener.hidden = true;
    var b = $('pvLivreBtn'); if (b) b.hidden = true;
    showOff('« Mon livre » n\'est pas encore ouvert', 'Le livre n\'est pas encore activé sur le serveur : rien n\'a été enregistré et rien n\'est perdu. Il sera disponible bientôt. Tu peux fermer cet écran, le reste du site fonctionne normalement.', false);
  }
  function readPage(id) {
    return Promise.resolve(S.svc.db.doc(pagePath(id)).get()).then(function (ds) {
      var p = (ds && ds.exists) ? M.normPage(ds.data(), id) : M.newPage(id, 'vierge', 0);
      S.net = 'ok';
      S.pages[id] = p; S.seen[id] = M.imgRefs(p.els); S.srv['p:' + id] = (ds && ds.exists) ? p.maj : -1;
      return p;
    });
  }
  function isCas(e) { return !!e && /conflit-livre/.test(String(e.message || '')); }
  /* Création : les deux écritures portent base -1 (« ce document n'existe pas encore ») : si un autre appareil a créé son livre entre-temps, le serveur refuse (conflit-livre)
     au lieu de laisser le second écraser le sommaire du premier. Dans ce cas on REJOINT le livre de l'autre : on lit son sommaire et on y rajoute NOTRE page (déjà écrite). */
  function createBook() {
    var id = M.newId(), t = now(), p = M.newPage(id, 'vierge', t), s = M.newSommaire(id, t), po = M.pageOut(p, t), so = clone(s);
    po.base = -1; so.base = -1;
    S.pages[id] = p; S.som = s; S.cur = id; S.seen[id] = []; S.srv['p:' + id] = -1; S.srv.som = -1; S.somSig = sig(s);
    return Promise.resolve(S.svc.db.doc(pagePath(id)).set(po)).then(function () {
      S.srv['p:' + id] = t;
      return Promise.resolve(S.svc.db.doc(somPath()).set(so)).then(function () { S.srv.som = s.maj; cacheSom(s); }, function (e) { if (!isCas(e)) throw e; return joinBook(id, t); });
    });
  }
  function joinBook(id, t) {
    return Promise.resolve(S.svc.db.doc(somPath()).get()).then(function (ds) {
      var sv, s2;
      if (!ds || !ds.exists) throw new Error('hors ligne');
      sv = M.normSommaire(ds.data());
      S.som = sv; S.srv.som = sv.maj; S.somSig = sig(sv); cacheSom(sv);
      s2 = M.indexOf(sv, id) >= 0 ? sv : M.addPage(sv, id, t);
      if (!s2) {   /* livre déjà plein chez l'autre appareil : notre page vierge n'a aucune valeur, on la retire plutôt que de la laisser orpheline */
        delete S.pages[id]; delete S.srv['p:' + id]; delete S.seen[id]; S.cur = '';
        return Promise.resolve(S.svc.db.doc(pagePath(id)).delete()).then(null, function () { /* ignoré */ });
      }
      if (s2 !== sv) { S.som = s2; mark('som'); }
    });
  }
  /* Livre local : le dernier sommaire connu (ou celui de la file) quand le serveur ne répond pas. Faux si on n'a rien de sûr. */
  function localSom() {
    var raw = (S.q && S.q.docs.som) ? S.q.docs.som.data : (S.st ? S.st.loadSom() : null);
    return raw ? M.normSommaire(raw) : null;
  }
  /* Ce qui attend dans la file locale prolonge ce que le serveur (ou le cache) nous a donné : sommaire, pages, suppressions, images à envoyer ou à retirer. */
  function applyQueue() {
    var q = S.q, id, k, e, a, i, s2;
    if (!q || FL.isEmpty(q)) return;
    if (q.docs.som) { S.som = M.normSommaire(q.docs.som.data); S.srv.som = q.docs.som.srv; S.dirty.som = 1; }
    for (k in q.docs) if (Object.prototype.hasOwnProperty.call(q.docs, k) && k.indexOf('p:') === 0) {
      id = k.slice(2); e = q.docs[k];
      if (!S.som || M.indexOf(S.som, id) < 0) {
        /* page de la file que le sommaire ne cite plus : si elle existait sur le serveur (base > 0), elle a été SUPPRIMÉE ailleurs : bandeau « Restaurer / Abandonner », jamais abandonnée en silence */
        if (e.srv > 0 && S.som) { S.pages[id] = M.normPage(e.data, id); S.srv[k] = e.srv; S.seen[id] = M.imgRefs(S.pages[id].els); S.dirty[k] = 1; S.conf[k] = { gone: true }; continue; }
        /* base <= 0 : page CRÉÉE sur cet appareil et jamais envoyée ; le sommaire (réécrit par un autre onglet sans elle) ne la cite pas : on la RAJOUTE, elle n'est jamais abandonnée */
        if (S.som) {
          S.pages[id] = M.normPage(e.data, id); S.srv[k] = e.srv; S.seen[id] = M.imgRefs(S.pages[id].els); S.dirty[k] = 1;
          s2 = M.addPage(S.som, id, now());
          if (s2) { if (S.pages[id].titre) s2 = M.setPageTitle(s2, id, S.pages[id].titre, now()) || s2; S.som = s2; S.dirty.som = 1; }
          else msg('Une page écrite hors ligne ne peut pas être citée dans le sommaire : le livre a déjà 60 pages. Supprime une page pour qu\'elle y entre.', true, 12000);
        }
        continue;
      }
      S.pages[id] = M.normPage(e.data, id); S.srv[k] = e.srv; S.seen[id] = M.imgRefs(S.pages[id].els); S.dirty[k] = 1;
    }
    for (k in q.docs) if (Object.prototype.hasOwnProperty.call(q.docs, k) && k.indexOf('del:') === 0) { id = k.slice(4); S.dels[id] = q.docs[k].data.unk ? null : (q.docs[k].data.refs || []).filter(function (x) { return M.isImgName(x); }); }
    for (a in q.imgs) if (Object.prototype.hasOwnProperty.call(q.imgs, a)) S.pend[a] = { blob: null, page: q.imgs[a].page, ext: /\.webp$/.test(a) ? 'webp' : 'jpg', tries: 0, busy: 0, saved: true, size: q.imgs[a].size };
    for (k in q.docs) if (Object.prototype.hasOwnProperty.call(q.docs, k) && q.docs[k].tm) S.tryM[k] = q.docs[k].tm;
    for (k in S.dirty) if (Object.prototype.hasOwnProperty.call(S.dirty, k) && !S.conf[k]) schedule(k, 400);
  }
  /* Après le chargement : images en attente (blobs dans IndexedDB), suppressions de page et d'images laissées en plan. */
  function resumeQueue() {
    var a, id;
    for (a in S.pend) if (Object.prototype.hasOwnProperty.call(S.pend, a) && !S.pend[a].blob) (function (x) {
      S.st.getBlob(x).then(function (b) {
        var pd = S.pend[x];
        if (!pd) return;
        if (!b) { imgLost(x); return; }
        pd.blob = b; dropImgCache(x); redraw(true); uploadImg(x);
      });
    })(a);
    for (id in S.dels) if (Object.prototype.hasOwnProperty.call(S.dels, id)) runDel(id);
    if (S.rmq.length) retryRm();
  }
  function imgLost(a) {
    var pd = S.pend[a], id = pd && pd.page, p = id ? S.pages[id] : null, i;
    if (!canStore()) return;
    delete S.pend[a]; S.bad[a] = 1;
    if (p) { for (i = p.els.length - 1; i >= 0; i--) if (p.els[i].t === 'img' && p.els[i].a === a) p.els.splice(i, 1); if (id === S.cur) { S.sel = ''; changed(); } else mark('p:' + id); }
    msg('Une image en attente n\'a pas pu être retrouvée sur cet appareil : elle a été retirée de la page.', true, 12000);
  }
  function startPage(g) {
    var last = S.want || lsGet('tyl-livre-last-' + S.uid), ord = S.som.ordre, i;
    S.cur = ord[0].id;
    if (last && M.indexOf(S.som, last) >= 0) S.cur = last;
    if (S.pages[S.cur]) return Promise.resolve();
    return readPage(S.cur).then(null, function (e) {
      if (e && e.code === 'invalid_argument') throw e;
      S.net = 'down';
      var rec = S.st ? S.st.loadPage() : null;
      if (rec && rec.id === S.cur) { S.pages[rec.id] = M.normPage(rec.data, rec.id); S.srv['p:' + rec.id] = rec.srv; S.seen[rec.id] = M.imgRefs(S.pages[rec.id].els); return; }   /* hors ligne : la dernière page affichée */
      for (i = 0; i < ord.length; i++) if (S.pages[ord[i].id]) { S.cur = ord[i].id; return; }   /* ou une page qu'on a ici */
      throw e;
    });
  }
  function loadBook() {
    var g = ++S.gen;
    S.ready = false; S.qApplied = false; S.ver = {}; setSave('wait');
    return services().then(function (svc) {
      if (g !== S.gen) return;
      if (!svc) { showOff('Connexion indisponible', 'Impossible de joindre ton livre pour l\'instant. Vérifie ta connexion.', true); return; }
      S.uid = svc.uid; openQueue();
      return Promise.resolve(svc.db.doc(somPath()).get()).then(function (ds) {
        S.net = 'ok';
        return { ds: ds };
      }, function (e) {
        if (e && e.code === 'invalid_argument') throw e;
        S.net = 'down';
        return { err: e };
      }).then(function (r) {
        var nid;
        if (g !== S.gen) return;
        if (r.ds && r.ds.exists) { S.som = M.normSommaire(r.ds.data()); S.srv.som = S.som.maj; S.somSig = sig(S.som); cacheSom(S.som); }
        else if (r.err || (S.q && S.q.docs.som)) { S.som = localSom(); if (!S.som) throw (r.err || new Error('hors ligne')); if (r.err) S.srv.som = (S.q.docs.som ? S.q.docs.som.srv : S.som.maj); else S.srv.som = -1; S.somSig = sig(S.som); }
        else if (!canStore()) { nid = M.newId(); S.som = M.newSommaire(nid, now()); S.pages[nid] = M.newPage(nid, 'vierge', 0); S.cur = nid; return; }   /* lecture seule : rien n'est créé */
        else return createBook().then(function () { applyQueue(); S.qApplied = true; if (!S.cur) return startPage(g); });
        applyQueue(); S.qApplied = true;
        if (!S.som.ordre.length) { nid = M.newId(); S.som = M.addPage(S.som, nid, now()); S.pages[nid] = M.newPage(nid, 'vierge', now()); S.seen[nid] = []; S.srv['p:' + nid] = -1; S.cur = nid; mark('p:' + nid); mark('som'); return; }
        return startPage(g);
      });
    }).then(function () {
      if (g !== S.gen || S.off) return;
      S.ready = true; showBook(); refreshImgCount(); resumeQueue(); syncRO();
    }, function (e) {
      if (g !== S.gen) return;
      if (e && e.code === 'invalid_argument') { serverNotReady(); return; }
      showOff('Livre indisponible', 'Impossible de lire ton livre pour l\'instant (connexion ?). Ce que tu as écrit ici n\'est pas perdu.', true);
    });
  }
  function curPage() { return S.pages[S.cur] || null; }
  function curEls() { var p = curPage(); return p ? p.els : []; }
  function geste(id) { return curEls().filter(function (e) { return M.memeGeste(e.id, id); }); }
  function borne(v) { return Math.max(-0.5, Math.min(1.5, v)); }
  function findEl(id) { var els = curEls(), i; for (i = 0; i < els.length; i++) if (els[i].id === id) return els[i]; return null; }


  /* ---------- images : bucket PRIVÉ « livres » (capacité `livres`), jamais « assets » ---------- */
  function imgApi() { return S.svc && S.svc.img ? S.svc.img : null; }
  function pageHas(id, a) { var p = S.pages[id], i; if (!p) return false; for (i = 0; i < p.els.length; i++) if (p.els[i].t === 'img' && p.els[i].a === a) return true; return false; }
  /* Source des images pour le dessin : { ok, im }. Une image est téléchargée une fois (authentifié), gardée en mémoire, relâchée en quittant la page. */
  function imgGet(a) {
    var c = S.imgs[a];
    if (!c) { c = S.imgs[a] = { st: 'load', im: null, url: '', n: 0, t: 0 }; imgFetch(a); }
    else if (c.st === 'retry' && now() - c.t > 5000 && c.n < 3) { c.st = 'load'; imgFetch(a); }
    return { ok: c.st === 'ok', im: c.im };
  }
  /* Largeur (px) utile pour dessiner l'image « a » sur la page ouverte : environ 2 fois la taille affichée (la plus grande des zones qui la citent). */
  function wantWidth(a) {
    var els = curEls(), i, w = 0, Wf = S.V && S.V.Wf ? S.V.Wf : 400;
    for (i = 0; i < els.length; i++) if (els[i].t === 'img' && els[i].a === a && els[i].w > w) w = els[i].w;
    return w > 0 ? Math.max(96, Math.round(2 * w * Wf)) : 0;
  }
  /* Affichage d'une image téléchargée (ou gardée ici) : on LIT D'ABORD son en-tête (type et dimensions, jamais le type déclaré) ; ni webp/jpeg, ni dimensions lisibles,
     ou dimensions énormes (bombe de décompression envoyée sans passer par l'appli) = refusée SANS être décodée. Grande image : décodée directement à ~2 fois la taille affichée. */
  function imgShow(a, blob) {
    var c = S.imgs[a];
    if (!c) return;
    function bad() { if (S.imgs[a] === c) { c.st = 'bad'; redraw(true); } }
    LI.head(blob).then(function (head) {
      var ty = BM.sniffType(head), d = BM.imgDims(head), tw;
      if (S.imgs[a] !== c) return;
      if ((ty !== 'webp' && ty !== 'jpeg') || !d || BM.imgTooBig(d.w, d.h)) { bad(); return; }
      tw = wantWidth(a);
      if (tw && tw < d.w * 0.75 && root.createImageBitmap) {
        root.createImageBitmap(blob, { resizeWidth: tw, resizeQuality: 'medium' }).then(function (bm) {
          if (S.imgs[a] !== c) { try { bm.close(); } catch (e0) { /* ignoré */ } return; }
          c.im = bm; c.st = 'ok'; redraw(true);
        }, function () { viaImage(a, c, blob); });
        return;
      }
      viaImage(a, c, blob);
    }, bad);
  }
  function viaImage(a, c, blob) {
    var u, im;
    try { u = root.URL.createObjectURL(blob); } catch (e) { c.st = 'bad'; return; }
    im = new root.Image();
    im.onload = function () {
      if (S.imgs[a] !== c) { try { root.URL.revokeObjectURL(u); } catch (e1) { /* ignoré */ } return; }
      if (BM.imgTooBig(im.naturalWidth || 0, im.naturalHeight || 0)) { try { root.URL.revokeObjectURL(u); } catch (e3) { /* ignoré */ } c.st = 'bad'; redraw(true); return; }
      c.im = im; c.url = u; c.st = 'ok'; redraw(true);
    };
    im.onerror = function () { try { root.URL.revokeObjectURL(u); } catch (e2) { /* ignoré */ } c.st = 'bad'; redraw(true); };
    im.src = u;
  }
  function imgFetch(a) {
    var c = S.imgs[a], api = imgApi();
    if (S.pend[a] && S.pend[a].blob) { imgShow(a, S.pend[a].blob); return; }
    if (S.pend[a]) { c.st = 'retry'; c.t = now() - 4500; return; }   /* le blob se relit de l'appareil : on réessaie dans un instant */
    if (!api) { c.st = 'bad'; return; }
    api.download(a).then(function (b) { if (S.imgs[a] === c) imgShow(a, b); }, function (e) { if (S.imgs[a] !== c) return; c.n++; c.t = now(); c.st = (e && (e.code === 'not_found' || e.code === 'invalid_argument')) ? 'bad' : 'retry'; });
  }
  function dropImgCache(a) { var c = S.imgs[a]; if (!c) return; delete S.imgs[a]; if (c.url) { try { root.URL.revokeObjectURL(c.url); } catch (e) { /* ignoré */ } } if (c.im && c.im.close && !c.url) { try { c.im.close(); } catch (e1) { /* ignoré */ } } }
  /* Une seule page est affichée à la fois : les images des autres pages sont relâchées (mémoire des téléphones). */
  function pruneImgs() {
    var keep = {}, k;
    M.imgRefs(curEls()).forEach(function (a) { keep[a] = 1; });
    for (k in S.imgs) if (Object.prototype.hasOwnProperty.call(S.imgs, k) && !keep[k] && !S.pend[k]) dropImgCache(k);
  }
  function refreshImgCount() {
    var api = imgApi();
    if (!api) return Promise.resolve(null);
    return Promise.resolve(api.list()).then(function (l) { S.imgN = l.length; return S.imgN; }, function () { return null; });
  }
  var IMG_LOST = 'Image non ajoutée : ton livre est ouvert ailleurs. Touche « Écrire ici » puis choisis-la de nouveau.';
  function onImgFile(file) {
    var p = curPage(), id = S.cur, api = imgApi(), probe;
    if (!file) return;
    if (readOnly()) { msg(IMG_LOST, true, 9000); return; }
    if (!S.ready || !p) { msg('Le livre n\'est pas encore prêt : réessaie dans un instant.', true); return; }
    if (!api) { msg('Les images ne sont pas disponibles pour l\'instant (connexion ?).', true); return; }
    probe = M.canAdd(p, { id: 'zzzzzzzz', t: 'img', a: 'l:00000000000000000000000000000000.jpg', x: 0, y: 0, w: 0.3, r: 1 });
    if (!probe.ok) { msg(probe.msg, true); return; }
    /* compté dès maintenant : une cession attend que l'image soit posée */
    var ep = S.epoch;
    S.prep++;
    function done() { if (ep === S.epoch) { S.prep--; return true; } msg(IMG_LOST, true, 9000); return false; }
    Promise.resolve(S.imgN == null ? refreshImgCount() : S.imgN).then(function (n) {
      var ck = M.canAddBookImg(n || 0);
      if (!ck.ok) { if (done()) msg(ck.msg, true); return; }
      msg('Image en préparation…', false, 0);
      return LI.prepare(file).then(function (r) { if (!done()) return; msg(''); placeImg(id, r); }, function (e) { if (done()) msg(e && e.message ? e.message : 'Image refusée.', true, 9000); });
    });
  }
  function placeImg(id, r) {
    var p = S.pages[id], a, pos, e, ck, snap;
    if (!p || !canStore()) return;
    a = M.imgName(r.ext); pos = M.placeImg(r.w, r.h, M.LIM.ar);
    e = { id: M.newId(), t: 'img', a: a, x: pos.x, y: pos.y, w: pos.w, r: pos.r };
    ck = M.canAdd(p, e);
    if (!ck.ok) { msg(ck.msg, true); return; }
    S.pend[a] = { blob: r.blob, page: id, ext: r.ext, tries: 0, busy: 0, saved: null };
    /* l'image est gardée sur l'appareil AVANT d'être envoyée */
    if (S.st) S.st.putBlob(a, r.blob).then(function (ok) { var pd = S.pend[a]; if (!pd) { if (ok) S.st.delBlob(a); return; } pd.saved = !!ok; persistNow(); uploadImg(a); }); else { S.pend[a].saved = false; uploadImg(a); }
    S.seen[id] = (S.seen[id] || []).concat([a]);
    snap = clone(p.els); p.els.push(e);
    if (id === S.cur) { pushHist(snap); S.tool = 'move'; setTool('move'); S.sel = e.id; changed(); }
    else mark('p:' + id);
    refreshSave();
  }
  /* Envoi d'une image : la page ne la cite qu'APRÈS (serialize) ; refus définitif = image retirée de la page ; réseau = réessai, image gardée ici. */
  function uploadImg(a) {
    var pd = S.pend[a], api = imgApi(), ep = S.epoch;
    if (!pd || pd.busy || !pd.blob || !api || S.off || S.yielding || !canStore()) return Promise.resolve();
    pd.busy = 1;
    return Promise.resolve(api.upload(a, pd.blob)).then(function (r) {
      if (ep !== S.epoch) return;
      pd.busy = 0; delete S.pend[a]; if (S.st) S.st.delBlob(a);
      if (!r || !r.exists) S.imgN = (S.imgN || 0) + 1;
      if (pageHas(pd.page, a)) mark('p:' + pd.page); else rmImgs([a]);
      afterWrite();
    }, function (e) {
      if (ep !== S.epoch) return;
      pd.busy = 0;
      if (e && (e.code === 'invalid_argument' || e.code === 'resource_exhausted')) { imgRefused(a, e); return; }
      pd.tries++; S.net = 'down'; persistNow(); refreshSave();
      msg(pd.saved === true ? 'Image gardée sur cet appareil : elle sera envoyée dès que la connexion revient.' : 'Image pas encore envoyée, et cet appareil ne peut pas la garder : reste sur cet écran jusqu\'au retour de la connexion.', pd.saved !== true, 9000);
      setTimeout(function () { if (S.pend[a]) uploadImg(a); }, M.sendDelay(pd.tries - 1));
    });
  }
  function imgRefused(a, e) {
    var pd = S.pend[a], id = pd && pd.page, p = id ? S.pages[id] : null, i;
    delete S.pend[a]; S.bad[a] = 1; if (S.st) S.st.delBlob(a);
    if (p) {
      for (i = p.els.length - 1; i >= 0; i--) if (p.els[i].t === 'img' && p.els[i].a === a) p.els.splice(i, 1);
      if (id === S.cur) { S.sel = ''; changed(); } else mark('p:' + id);
    }
    dropImgCache(a);
    msg(e && e.code === 'resource_exhausted' ? 'Le serveur a refusé l\'image (trop lourde : 300 Ko au plus). Elle a été retirée de la page.' : 'Le serveur a refusé l\'image (droits ou format). Elle a été retirée de la page ; le reste de la page est enregistré.', true, 12000);
    afterWrite();
  }
  /* Ménage du bucket : seulement les images qu'une page citait ET ne cite plus, une fois la page enregistrée sans elles. */
  function rmImgs(list) {
    var api = imgApi(), l = [], i;
    for (i = 0; i < list.length; i++) if (!S.pend[list[i]] && l.indexOf(list[i]) < 0) l.push(list[i]);
    if (!api || !l.length || !canStore()) return Promise.resolve();
    return Promise.resolve(api.remove(l)).then(function () { S.imgN = Math.max(0, (S.imgN || l.length) - l.length); }, function () { S.rmq = S.rmq.concat(l); persistNow(); clearTimeout(S.rmT); S.rmT = setTimeout(retryRm, 30000); });
  }
  function retryRm() { if (!canStore()) return; var l = S.rmq; S.rmq = []; if (l.length) rmImgs(l).then(function () { persistNow(); }); }
  function leavePage(id) {
    var p = S.pages[id], gone, key = 'p:' + id;
    if (!p || !imgApi() || !canStore()) return Promise.resolve();
    gone = M.orphans(S.seen[id] || [], p.els).filter(function (a) { return !S.pend[a]; });
    if (!gone.length) return Promise.resolve();
    return send(key).then(function () {
      if (S.dirty[key] || S.busy[key]) return;
      S.seen[id] = (S.seen[id] || []).filter(function (a) { return gone.indexOf(a) < 0; });
      return rmImgs(gone);
    });
  }
  function pageImgs(id) { var p = S.pages[id]; return M.imgRefs(p ? p.els : []).concat(S.seen[id] || []); }
  function sizeSel(f) {
    var e = S.sel ? findEl(S.sel) : null, snap, cx, cy, nw, ar = M.LIM.ar;
    if (!e || e.t !== 'img' || !canEdit()) return;
    snap = clone(curEls()); cx = e.x + e.w / 2; cy = e.y + e.w * ar / e.r / 2; nw = Math.max(0.05, Math.min(1.5, e.w * f));
    e.w = Math.round(nw * 1000) / 1000; e.x = Math.round((cx - nw / 2) * 1000) / 1000; e.y = Math.round((cy - nw * ar / e.r / 2) * 1000) / 1000;
    pushHist(snap); changed();
  }
  function onPaste(ev) {
    var f;
    if (!S.open || !LI) return;
    f = LI.fromPaste(ev);
    if (!f) return;   /* texte collé : le champ de saisie s'en occupe */
    ev.preventDefault(); onImgFile(f);
  }

  /* ---------- rendu ---------- */
  function paintPage(g, C, V) {
    var p = curPage(); if (!p) return;
    D.drawSheet(g, p.fond, V.ar, C, S.theme);
    D.drawEls(g, p.els, V.ar, C, S.theme, S.editing);
  }
  function paintLive(g, C, V) {
    var e = S.sel ? findEl(S.sel) : null;
    if (e && S.editing !== e.id) geste(e.id).forEach(function (m) { D.drawSelection(g, D.elBox(m, V.ar, BM), V.ar, C, S.theme); });
    if (S.gest && S.gest.live) S.gest.live(g, C, V);
  }
  function redraw(all) { if (S.V) S.V.redraw(all !== false); }
  function updateAlt() {
    var ul = $('lvAlt'), els = curEls(), i, n = 0, li, t = 0, sh = 0;
    if (!ul) return;
    while (ul.firstChild) ul.removeChild(ul.firstChild);
    for (i = 0; i < els.length; i++) {
      if (els[i].t === 'bloc' || els[i].t === 'text') { if (n < 60) { li = mk('li', '', '', 'Texte : ' + els[i].tx); ul.appendChild(li); n++; } }
      else if (els[i].t === 'stroke') t++;
      else if (els[i].t === 'shape' || els[i].t === 'arrow') sh++;
    }
    var ni = 0; for (i = 0; i < els.length; i++) if (els[i].t === 'img') ni++;
    if (ni) ul.appendChild(mk('li', '', '', 'Images : ' + ni));
    if (t) ul.appendChild(mk('li', '', '', 'Dessin : ' + t + (t > 1 ? ' traits' : ' trait')));
    if (sh) ul.appendChild(mk('li', '', '', 'Formes et flèches : ' + sh));
    var st = $('lvStage');
    if (st) st.setAttribute('aria-label', 'Page ' + (M.rank(S.som, S.cur) || 1) + ' de ton livre, ' + els.length + (els.length > 1 ? ' éléments' : ' élément') + '. Choisis un outil puis touche la page. Flèches : déplacer l\'élément choisi. Suppr : l\'effacer.');
  }

  /* ---------- interface : construction ---------- */
  var TOOLS = [['pen', '✎', 'Stylo', 'Dessiner à main levée'], ['eraser', '⌫', 'Gomme', 'Effacer un trait ou une forme en le touchant'], ['text', 'T', 'Texte', 'Écrire : touche la page pour poser une zone de texte'],
    ['shape', '▭', 'Formes', 'Tracer un rectangle, une ellipse, une ligne ou une flèche'], ['move', '✥', 'Déplacer', 'Choisir et déplacer un élément']];
  var SHAPES = [['rect', '▭', 'Rectangle'], ['ellipse', '◯', 'Ellipse'], ['line', '╱', 'Ligne'], ['arrow', '➜', 'Flèche']];
  var FONDS = [['vierge', 'Vierge'], ['lignee', 'Lignée'], ['carte', 'Carte'], ['portrait', 'Portrait']];
  var TH_NAME = ['Fin', 'Moyen', 'Épais'], COVERS = ['#2E5B4E', '#7A2E2A', '#8A5A1C', '#A97514', '#3D6B3A', '#2A6B66', '#2C4F7C', '#5B3A82', '#8A3A63', '#5A3D24', '#4A514C', '#1D2924'];
  function build() {
    var ov, top, pv, st, tools, opts, g, i, t;
    if (S.built) return;
    ov = mk('div', 'lvOv', '', '', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Mon livre' }); ov.hidden = true;
    top = mk('div', '', 'lv-top');
    t = btn('lvClose', '', '', { 'aria-label': 'Fermer Mon livre', title: 'Fermer Mon livre' }); t.appendChild(mk('span', '', 'lv-ic', '✕')); t.appendChild(mk('span', '', 'lv-lab', 'Fermer')); top.appendChild(t);
    t = btn('lvIdxBtn', '', '', { 'aria-label': 'Sommaire et couverture du livre', title: 'Sommaire, couverture, recherche' }); t.appendChild(mk('span', '', 'lv-ic', '📑')); t.appendChild(mk('span', '', 'lv-lab2', 'Sommaire')); top.appendChild(t);
    t = btn('lvBack', '', '', { 'aria-label': 'Retour à la page', title: 'Retour à la page' }); t.appendChild(mk('span', '', 'lv-ic', '←')); t.appendChild(mk('span', '', 'lv-lab2', 'Page')); t.hidden = true; top.appendChild(t);
    t = btn('lvFinger', '', '', { 'aria-pressed': 'true', 'aria-label': 'Le doigt dessine', title: 'Le doigt dessine ou déplace la page' }); t.appendChild(mk('span', '', 'lv-ic', '☝')); t.appendChild(mk('span', '', 'lv-lab2', 'Doigt')); top.appendChild(t);
    top.appendChild(mk('h2', 'lvName', 'lv-name', 'Mon livre'));
    top.appendChild(mk('p', 'lvSave', 'lv-save', '', { role: 'status', 'aria-live': 'polite' }));
    ov.appendChild(top);
    ov.appendChild(mk('p', 'lvNotice', 'lv-notice', 'Le MJ peut lire ton livre.'));
    t = mk('div', 'lvRO', 'lv-ro', '', { role: 'status' }); t.hidden = true;
    t.appendChild(mk('p', 'lvROT', '', '')); t.appendChild(btn('lvTake', 'go', 'Écrire ici')); t.appendChild(mk('p', 'lvROInfo', 'lv-roinfo', '')); ov.appendChild(t);
    ov.appendChild(mk('p', 'lvMsg', 'lv-msg', '', { role: 'status', 'aria-live': 'polite' }));
    ov.appendChild(mk('div', 'lvOff', 'lv-off', '', { role: 'alert' })); $x(ov, 'lvOff').hidden = true;
    t = mk('div', 'lvConf', 'lv-conf', '', { role: 'alert' }); t.hidden = true; t.appendChild(mk('p', 'lvConfT', '', ''));
    g = mk('div', '', 'lv-grp'); g.appendChild(btn('lvConfKeep', 'bad', 'Garder la mienne')); g.appendChild(btn('lvConfTake', 'go', 'Prendre l\'autre')); t.appendChild(g); ov.appendChild(t);
    pv = mk('div', 'lvPageView', 'lv-view'); pv.hidden = true;
    t = mk('div', 'lvNav', 'lv-nav');
    t.appendChild(btn('lvPrev', '', '◀', { 'aria-label': 'Page précédente' })); t.appendChild(mk('span', 'lvPno', 'lv-pno', '', { 'aria-live': 'polite' })); t.appendChild(btn('lvNext', '', '▶', { 'aria-label': 'Page suivante' }));
    t.appendChild(mk('input', 'lvPageTitle', 'lv-ptitle', '', { type: 'text', maxlength: '80', placeholder: 'Titre de la page', 'aria-label': 'Titre de la page', autocomplete: 'off', enterkeyhint: 'done' }));
    pv.appendChild(t);
    t = mk('div', 'lvComBar', 'lv-combar'); t.hidden = true;
    g = btn('lvComBtn', '', '', { 'aria-expanded': 'false', 'aria-controls': 'lvComPanel' }); t.appendChild(g); pv.appendChild(t);
    t = mk('div', 'lvComPanel', 'lv-companel', '', { role: 'region', 'aria-label': 'Commentaires du MJ sur cette page (lecture seule)', tabindex: '0' }); t.hidden = true;
    t.appendChild(mk('ul', 'lvComList', 'lv-comlist')); pv.appendChild(t);
    st = mk('div', 'lvStage', 'lv-stage', '', { tabindex: '0', role: 'application', 'aria-label': 'Page de ton livre' });
    st.appendChild(mk('canvas', 'lvCv')); st.appendChild(mk('canvas', 'lvLv')); st.appendChild(mk('div', 'lvPins', 'lv-pins', '', { 'aria-hidden': 'true' }));
    t = btn('lvFit', 'lv-fit', '⤢', { 'aria-label': 'Ajuster la page à l\'écran', title: 'Ajuster la page à l\'écran (touche 0)' }); t.hidden = true; st.appendChild(t);
    t = mk('textarea', 'lvEd', 'lv-ed', '', { 'aria-label': 'Texte de la zone', maxlength: '4000', spellcheck: 'true', rows: '1' }); t.hidden = true; st.appendChild(t);
    pv.appendChild(st);
    tools = mk('div', 'lvTools', 'lv-tools', '', { role: 'toolbar', 'aria-label': 'Outils de la page' });
    for (i = 0; i < TOOLS.length; i++) { t = btn('', '', '', { 'data-lv-tool': TOOLS[i][0], 'aria-pressed': 'false', title: TOOLS[i][3], 'aria-label': TOOLS[i][2] }); t.appendChild(mk('span', '', 'lv-ic', TOOLS[i][1])); t.appendChild(mk('span', '', 'lv-lab', TOOLS[i][2])); tools.appendChild(t); }
    t = btn('lvImgBtn', '', '', { title: 'Ajouter une image : importer un fichier (ou la coller avec Ctrl+V)', 'aria-label': 'Ajouter une image' }); t.appendChild(mk('span', '', 'lv-ic', '🖼')); t.appendChild(mk('span', '', 'lv-lab', 'Image')); tools.appendChild(t);
    tools.appendChild(mk('input', 'lvImgIn', '', '', { type: 'file', accept: 'image/*', hidden: 'hidden', 'aria-label': 'Choisir une image', tabindex: '-1' }));
    pv.appendChild(tools);
    opts = mk('div', 'lvOpts', 'lv-opts', '', { role: 'group', 'aria-label': 'Options de l\'outil' });
    g = mk('div', 'lvGShape', 'lv-grp', '', { role: 'group', 'aria-label': 'Forme' }); g.hidden = true;
    for (i = 0; i < SHAPES.length; i++) { t = btn('', '', '', { 'data-lv-shape': SHAPES[i][0], 'aria-pressed': i === 0 ? 'true' : 'false', 'aria-label': SHAPES[i][2], title: SHAPES[i][2] }); t.appendChild(mk('span', '', 'lv-ic', SHAPES[i][1])); g.appendChild(t); }
    g.appendChild(btn('lvFill', '', 'Plein', { 'aria-pressed': 'false', title: 'Remplir le rectangle ou l\'ellipse' }));
    opts.appendChild(g);
    g = mk('div', 'lvGPen', 'lv-grp', '', { role: 'group', 'aria-label': 'Couleur et épaisseur' });
    t = btn('lvColorBtn', '', '', { 'aria-label': 'Couleur', 'aria-expanded': 'false', 'aria-controls': 'lvColors', title: 'Choisir la couleur' }); t.appendChild(mk('span', 'lvCur', 'lv-cur')); t.appendChild(mk('span', '', 'lv-lab', 'Couleur')); g.appendChild(t);
    for (i = 0; i < 3; i++) { t = btn('', '', '', { 'data-lv-th': String(i), 'aria-pressed': i === 1 ? 'true' : 'false', 'aria-label': 'Épaisseur : ' + TH_NAME[i].toLowerCase(), title: TH_NAME[i] }); t.appendChild(mk('span', '', 'lv-dot')); t.lastChild.style.width = t.lastChild.style.height = (4 + i * 5) + 'px'; g.appendChild(t); }
    opts.appendChild(g);
    g = mk('div', 'lvGText', 'lv-grp', '', { role: 'group', 'aria-label': 'Texte' });
    g.appendChild(btn('lvTextNew', '', '＋ Zone de texte', { title: 'Poser une zone de texte au milieu de la page' }));
    g.appendChild(btn('', '', 'A', { 'data-lv-fs': '0', 'aria-pressed': 'false', 'aria-label': 'Petit texte', title: 'Petit texte' })); g.appendChild(btn('', '', 'A', { 'data-lv-fs': '1', 'aria-pressed': 'true', 'aria-label': 'Texte moyen', title: 'Texte moyen' })); g.appendChild(btn('', '', 'A', { 'data-lv-fs': '2', 'aria-pressed': 'false', 'aria-label': 'Grand texte', title: 'Grand texte' }));
    opts.appendChild(g);
    g = mk('div', 'lvGSel', 'lv-grp', '', { role: 'group', 'aria-label': 'Élément choisi' }); g.hidden = true;
    g.appendChild(btn('lvEditSel', '', '✎ Modifier le texte')); g.appendChild(btn('lvImgSmall', '', '－ Réduire', { title: 'Réduire l\'image' })); g.appendChild(btn('lvImgBig', '', '＋ Agrandir', { title: 'Agrandir l\'image' })); g.appendChild(btn('lvDelSel', 'bad', '🗑 Supprimer'));
    opts.appendChild(g);
    opts.appendChild(mk('p', 'lvHint', 'lv-count', ''));
    g = btn('lvEdDone', 'go', '✓ Terminé', { title: 'Terminer la saisie du texte' }); g.hidden = true; opts.appendChild(g);
    g = mk('div', 'lvHist', 'lv-grp lv-hist', '', { role: 'group', 'aria-label': 'Annuler ou rétablir' });
    g.appendChild(btn('lvUndo', '', '↶', { 'aria-label': 'Annuler', title: 'Annuler (Ctrl+Z)' })); g.appendChild(btn('lvRedo', '', '↷', { 'aria-label': 'Rétablir', title: 'Rétablir (Ctrl+Y)' }));
    opts.appendChild(g);
    pv.appendChild(opts);
    g = mk('div', 'lvColors', 'lv-colors', '', { role: 'group', 'aria-label': 'Couleurs' }); g.hidden = true;
    for (i = 0; i < 12; i++) { t = btn('', 'lv-swb', '', { 'data-lv-color': String(i), 'aria-label': 'Couleur ' + (i + 1), 'aria-pressed': i === 0 ? 'true' : 'false' }); t.className = 'lv-swb'; t.appendChild(mk('span', '', 'lv-sw')); g.appendChild(t); }
    pv.appendChild(g);
    ov.appendChild(pv);
    ov.appendChild(buildIndex());
    ov.appendChild(mk('ul', 'lvAlt', 'lv-sr', '', { 'aria-label': 'Contenu de la page' }));
    doc.body.appendChild(ov);
    S.built = true;
    wire();
  }
  function buildIndex() {
    var v = mk('div', 'lvIndexView', 'lv-view lv-index'), c, a, i, b, g;
    v.hidden = true;
    c = mk('div', 'lvCover', 'lv-cover'); c.appendChild(mk('h2', 'lvCoverT', '', '')); c.appendChild(mk('p', 'lvCoverN', '', '')); v.appendChild(c);
    a = mk('section', '', 'lv-card lv-w', '', { 'aria-label': 'Titre et couverture' }); a.appendChild(mk('h3', '', '', 'Titre et couverture'));
    a.appendChild(mk('input', 'lvBookTitle', 'lv-in', '', { type: 'text', maxlength: '60', 'aria-label': 'Titre du livre', placeholder: 'Titre du livre', autocomplete: 'off' }));
    g = mk('div', '', 'lv-grp', '', { role: 'group', 'aria-label': 'Couleur de la couverture' });
    for (i = 0; i < 12; i++) { b = btn('', 'lv-swb', '', { 'data-lv-cvc': String(i), 'aria-label': 'Couverture, couleur ' + (i + 1), 'aria-pressed': 'false' }); b.className = 'lv-swb'; b.appendChild(mk('span', '', 'lv-sw')); b.lastChild.style.background = COVERS[i]; g.appendChild(b); }
    a.appendChild(g);
    g = mk('div', '', 'lv-grp', '', { role: 'group', 'aria-label': 'Matière de la couverture' });
    g.appendChild(btn('', '', 'Unie', { 'data-lv-cvm': 'uni', 'aria-pressed': 'false' })); g.appendChild(btn('', '', 'Cuir', { 'data-lv-cvm': 'cuir', 'aria-pressed': 'false' })); g.appendChild(btn('', '', 'Toile', { 'data-lv-cvm': 'toile', 'aria-pressed': 'false' }));
    a.appendChild(g); v.appendChild(a);
    a = mk('section', '', 'lv-card lv-w', '', { 'aria-label': 'Ajouter une page' }); a.appendChild(mk('h3', '', '', 'Ajouter une page')); a.appendChild(mk('p', '', 'lv-lbl', 'Choisis un modèle :'));
    g = mk('div', '', 'lv-grp', '', { role: 'group', 'aria-label': 'Modèles de page' });
    for (i = 0; i < FONDS.length; i++) g.appendChild(btn('', '', FONDS[i][1], { 'data-lv-new': FONDS[i][0] }));
    a.appendChild(g); v.appendChild(a);
    a = mk('section', '', 'lv-card', '', { 'aria-label': 'Chercher dans le livre' }); a.appendChild(mk('h3', '', '', 'Chercher dans le livre'));
    a.appendChild(mk('input', 'lvSearch', 'lv-in', '', { type: 'search', 'aria-label': 'Chercher dans les titres et les textes', placeholder: 'Un mot, un nom…', autocomplete: 'off', maxlength: '60' }));
    a.appendChild(mk('ul', 'lvRes', 'lv-res', '', { 'aria-live': 'polite' })); v.appendChild(a);
    a = mk('section', '', 'lv-card', '', { 'aria-label': 'Sommaire' }); a.appendChild(mk('h3', '', '', 'Sommaire'));
    a.appendChild(mk('div', 'lvConfirm', 'lv-confirm', '', { role: 'alertdialog', 'aria-label': 'Confirmer la suppression' })); a.lastChild.hidden = true;
    a.appendChild(mk('ol', 'lvList', 'lv-list')); v.appendChild(a);
    return v;
  }
  function $x(parent, id) { var i, c = parent.childNodes; for (i = 0; i < c.length; i++) if (c[i].id === id) return c[i]; return null; }
  function forEach(list, fn) { var i; for (i = 0; i < list.length; i++) fn(list[i], i); }

  /* ---------- outils ---------- */
  function setTool(name) {
    if (S.editing) endEdit();
    S.tool = name; if (name !== 'move') S.sel = '';
    forEach(doc.querySelectorAll('#lvOv [data-lv-tool]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lv-tool') === name ? 'true' : 'false'); });
    syncOpts(); redraw(false);
  }
  function colorCss(c) { return D.colorOf(c, S.theme || { ink: '#1d2924', brass: '#a97514' }); }
  function syncOpts() {
    var tx = S.tool === 'text', sel = !!S.sel && !!findEl(S.sel), pen = S.tool === 'pen' || S.tool === 'shape', i, sw = doc.querySelectorAll('#lvColors .lv-sw');
    $('lvGText').hidden = !tx; $('lvGSel').hidden = !(sel && S.tool === 'move'); $('lvGShape').hidden = S.tool !== 'shape';
    $('lvGPen').hidden = !(pen || tx); $('lvOv').querySelector('[data-lv-th="0"]').hidden = $('lvOv').querySelector('[data-lv-th="1"]').hidden = $('lvOv').querySelector('[data-lv-th="2"]').hidden = tx;
    $('lvEdDone').hidden = !S.editing; if (S.editing) { $('lvGText').hidden = true; $('lvGSel').hidden = true; $('lvGPen').hidden = false; $('lvGShape').hidden = true; }
    $('lvHint').textContent = S.editing ? '' : S.tool === 'eraser' ? 'Touche ou glisse sur un trait ou une forme pour l\'effacer. Texte ou image : outil Déplacer, puis Supprimer.' : (S.tool === 'move' && !sel) ? 'Touche un élément pour le choisir, puis glisse-le.' : '';
    $('lvHint').hidden = !$('lvHint').textContent;
    for (i = 0; i < sw.length; i++) sw[i].style.background = colorCss(i);
    $('lvCur').style.background = colorCss(S.color);
    forEach(doc.querySelectorAll('#lvOv [data-lv-color]'), function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-lv-color') === S.color ? 'true' : 'false'); });
    forEach(doc.querySelectorAll('#lvOv [data-lv-th]'), function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-lv-th') === S.th ? 'true' : 'false'); });
    forEach(doc.querySelectorAll('#lvOv [data-lv-shape]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lv-shape') === S.shape ? 'true' : 'false'); });
    $('lvFill').setAttribute('aria-pressed', S.fill ? 'true' : 'false'); $('lvFill').hidden = !(S.shape === 'rect' || S.shape === 'ellipse');
    $('lvUndo').disabled = !(S.hist && S.hist.canUndo()); $('lvRedo').disabled = !(S.hist && S.hist.canRedo());
    habit('sync', { color: S.color, tool: S.tool });
    var ed = sel ? findEl(S.sel) : null;
    $('lvEditSel').hidden = !(ed && (ed.t === 'bloc' || ed.t === 'text')); $('lvImgSmall').hidden = $('lvImgBig').hidden = !(ed && ed.t === 'img');
    forEach(doc.querySelectorAll('#lvOv [data-lv-fs]'), function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-lv-fs') === S.fs ? 'true' : 'false'); });
  }
  function pushHist(snap) { if (S.hist) S.hist.push(snap); }
  function changed() { var p = curPage(); if (!p) return; mark('p:' + S.cur); updateAlt(); redraw(true); syncOpts(); if (S.sel && !findEl(S.sel)) S.sel = ''; }

  /* ----- zones de texte ----- */
  function newBloc(x, y) {
    var w = Math.min(0.6, Math.max(0.2, 0.96 - x)), e = { id: M.newId(), t: 'bloc', x: Math.max(0.02, Math.min(0.9, x)), y: Math.max(0.02, Math.min(1.2, y)), w: w, tx: '', fs: M.FS[S.fs], c: S.color }, ck, p = curPage();
    ck = M.canAdd(p, { id: e.id, t: 'bloc', x: e.x, y: e.y, w: e.w, tx: 'x', fs: e.fs, c: e.c });
    if (!ck.ok) { msg(ck.msg, true); return null; }
    return e;
  }
  function startEdit(id, isNew) {
    var e = findEl(id), ta = $('lvEd');
    if (!e || !canEdit()) return;
    if (S.editing) endEdit();
    S.editing = id; S.sel = id; S.editSnap = isNew ? S.editSnap : clone(curEls()); S.editGood = e.tx;
    ta.hidden = false; ta.value = e.tx; ta.maxLength = M.LIM.bloc;
    syncOpts(); posEditor(); redraw(true);
    try { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } catch (x) { /* ignoré */ }
    ensureEditorVisible();
  }
  function posEditor() {
    var e = S.editing ? findEl(S.editing) : null, ta = $('lvEd'), V = S.V, r, scr, z, px;
    if (!e || !V) return;
    r = $('lvStage').getBoundingClientRect(); scr = V.toScreen(e.x, e.y); z = V.view.z;
    px = Math.max(16, e.fs * V.Wf * z);
    ta.style.left = Math.round(scr.x - r.left) + 'px'; ta.style.top = Math.round(scr.y - r.top) + 'px';
    ta.style.width = Math.max(60, Math.round(e.w * V.Wf * z)) + 'px'; ta.style.fontSize = px + 'px'; ta.style.color = D.colorOf(e.c, S.theme);
    ta.style.height = '0px'; ta.style.height = Math.max(px * 1.4, ta.scrollHeight) + 'px';
  }
  function onEdInput() {
    var e = findEl(S.editing), ta = $('lvEd'), p = curPage(), old;
    if (!e || !canStore()) return;
    old = e.tx; e.tx = ta.value;
    if (!M.pageFits(p)) { e.tx = old; ta.value = old; msg('La page est trop chargée (200 Ko au plus) : ajoute une nouvelle page.', true); }
    else { S.editGood = e.tx; if (e.tx.length > M.LIM.bloc - 300) msg(e.tx.length + ' / ' + M.LIM.bloc + ' caractères', false, 3000); }
    mark('p:' + S.cur); posEditor(); ensureEditorVisible(); updateAlt();
  }
  function endEdit() {
    var e = S.editing ? findEl(S.editing) : null, ta = $('lvEd'), snap = S.editSnap, p = curPage(), i;
    if (!S.editing) return;
    S.editing = ''; S.editSnap = null; ta.hidden = true;
    if (e && !/\S/.test(e.tx)) { for (i = 0; i < p.els.length; i++) if (p.els[i].id === e.id) { p.els.splice(i, 1); break; } S.sel = ''; }
    if (snap && JSON.stringify(snap) !== JSON.stringify(curEls())) pushHist(snap);
    changed(); syncOpts();
    try { $('lvStage').focus({ preventScroll: true }); } catch (x) { /* ignoré */ }
  }

  /* ---------- doigt, stylet, zoom ---------- */
  function syncFinger() {
    var b = $('lvFinger'), t = S.fingerDraws ? 'Le doigt dessine. Touche pour qu\'il déplace la page à la place.' : 'Le doigt déplace la page. Touche pour qu\'il dessine à la place.';
    if (!b) return;
    b.setAttribute('aria-pressed', S.fingerDraws ? 'true' : 'false'); b.setAttribute('aria-label', t); b.title = t;
  }
  /* Un stylet vient de toucher : sauf choix contraire mémorisé, le doigt ne dessine plus (il déplace et zoome). */
  function onPenSeen() {
    if (S.penSeen) return;
    S.penSeen = true;
    if (S.habit && S.tool !== 'pen' && S.tool !== 'eraser') setTool('pen');   /* le stylet dessine tout de suite */
    if ((!S.fingerSet || S.habit) && S.fingerDraws) { S.fingerDraws = false; syncFinger(); msg('Stylet détecté : le doigt déplace la page. Le bouton « Doigt » en haut permet de changer.', false, 6000); }
  }
  function toggleFinger() { S.fingerDraws = !S.fingerDraws; S.fingerSet = true; lsSet('tyl-livre-finger', S.fingerDraws ? '1' : '0'); syncFinger(); }
  function syncFit() { var b = $('lvFit'); if (b && S.V) b.hidden = S.V.fitted(); }
  function zoomKey(f) { if (!S.V) return; if (f) S.V.zoomBy(f); else S.V.fit(); syncFit(); }
  /* ----- clavier virtuel : l'écran du livre suit la zone VISIBLE (visualViewport) ; le champ de texte reste dans cette zone ----- */
  function vv() { return root.__tylVV || root.visualViewport || null; }
  function syncVV() {
    var v = vv(), ov = $('lvOv'), kb;
    if (!ov) return;
    kb = !!(v && v.height && root.innerHeight && (root.innerHeight - v.height) > 120);
    if (kb) { ov.style.height = Math.round(v.height) + 'px'; ov.style.top = Math.round(v.offsetTop || 0) + 'px'; } else { ov.style.height = ''; ov.style.top = ''; }
    ov.setAttribute('data-kb', kb ? '1' : '0'); S.kb = kb;
  }
  function ensureEditorVisible() {
    var e = S.editing ? findEl(S.editing) : null, V = S.V, ta = $('lvEd'), r, sr, dy = 0, lim;
    if (!e || !V || ta.hidden) return;
    r = ta.getBoundingClientRect(); sr = $('lvStage').getBoundingClientRect(); lim = sr.bottom - 8;
    if (r.bottom > lim) { dy = lim - r.bottom; if (r.top + dy < sr.top + 4) dy = sr.top + 4 - r.top; }
    else if (r.top < sr.top + 4) dy = sr.top + 4 - r.top;
    if (Math.abs(dy) > 0.5) { V.view.oy += dy; V.commit(); }
  }

  /* ----- gestes sur la page (tableau-vue.js transmet les points normalisés) ----- */
  var TOL = 0.02;
  function toolDown(pt, ev) {
    var p = curPage(), id, e;
    if (!p || !canEdit()) return false;
    if (S.editing) endEdit();
    if (S.tool === 'text') { S.gest = { kind: 'text', x0: pt.x, y0: pt.y, moved: false }; return true; }
    if (S.tool === 'pen') { S.gest = { kind: 'pen', pts: [[pt.x, pt.y]], prs: (S.habit && ev && ev.pointerType === 'pen') ? [ev.pressure] : null, live: livePen }; redraw(false); return true; }
    if (S.tool === 'eraser') { S.gest = { kind: 'erase', snap: clone(p.els), hit: false, last: pt, live: liveErase }; eraseAt(pt); redraw(false); return true; }
    if (S.tool === 'shape') { S.gest = { kind: 'shape', a: pt, b: pt, live: liveShape }; return true; }
    if (S.tool === 'move') {
      id = D.hit(p.els, pt.x, pt.y, TOL, S.V.ar, BM);
      if (!id) { S.sel = ''; syncOpts(); redraw(false); return false; }
      var was = S.sel === id; e = findEl(id); S.sel = id;
      S.gest = { kind: 'move', id: id, x0: pt.x, y0: pt.y, de: geste(id).map(function (m) { return [m, m.x, m.y]; }), snap: clone(p.els), moved: false, was: was };
      syncOpts(); redraw(false); return true;
    }
    return false;
  }
  function toolMove(pt, ev) {
    var g = S.gest, e;
    if (!g) return;
    if (g.kind === 'text') { if (Math.abs(pt.x - g.x0) + Math.abs(pt.y - g.y0) > 0.03) g.moved = true; return; }
    if (g.kind === 'pen') { var l = g.pts[g.pts.length - 1]; if (Math.abs(pt.x - l[0]) + Math.abs(pt.y - l[1]) * S.V.ar >= 0.0015 && g.pts.length < 6000) { g.pts.push([pt.x, pt.y]); if (g.prs) g.prs.push(ev ? ev.pressure : 0.5); redraw(false); } return; }
    if (g.kind === 'erase') { g.last = pt; eraseAt(pt); redraw(false); return; }
    if (g.kind === 'shape') { g.b = pt; redraw(false); return; }
    if (g.kind === 'move') {
      e = findEl(g.id); if (!e) return;
      if (!g.moved && Math.abs(pt.x - g.x0) + Math.abs(pt.y - g.y0) < 0.006) return;
      g.moved = true; g.de.forEach(function (d) { d[0].x = borne(d[1] + pt.x - g.x0); d[0].y = borne(d[2] + pt.y - g.y0); });
      redraw(true);
    }
  }
  function toolUp(pt) {
    var g = S.gest, e, p = curPage(), id;
    S.gest = null;
    if (!g) return;
    if (g.kind === 'pen') { g.pts.push([pt.x, pt.y]); if (g.prs) g.prs.push(g.prs[g.prs.length - 1]); addStroke(g.pts, g.prs); redraw(false); return; }
    if (g.kind === 'erase') { if (g.hit) { pushHist(g.snap); changed(); } else redraw(false); return; }
    if (g.kind === 'shape') { g.b = pt; addShape(g); redraw(false); return; }
    if (g.kind === 'text') {
      if (g.moved || !p) return;
      id = D.hit(p.els, g.x0, g.y0, TOL, S.V.ar, BM); e = id ? findEl(id) : null;
      if (e && e.t === 'bloc') { startEdit(e.id, false); return; }
      e = newBloc(g.x0, g.y0); if (!e) return;
      S.editSnap = clone(p.els); p.els.push(e); startEdit(e.id, true); return;
    }
    if (g.kind === 'move') {
      if (g.moved) { pushHist(g.snap); changed(); }
      else { e = findEl(g.id); if (e && e.t === 'bloc' && g.was) startEdit(e.id, false); else { syncOpts(); redraw(false); } }
    }
  }
  function toolCancel() {
    var g = S.gest;
    S.gest = null;
    if (!g) return;
    if (g.kind === 'move') { g.de.forEach(function (d) { d[0].x = d[1]; d[0].y = d[2]; }); redraw(true); }
    else if (g.kind === 'erase' && g.hit) { curPage().els = g.snap; changed(); }
    else redraw(false);
  }
  /* ----- stylo, gomme, formes ----- */
  function addEl(e) {
    var p = curPage(), ck, snap;
    if (!canEdit()) return false;
    ck = M.canAdd(p, e);
    if (!ck.ok) { msg(ck.msg, true); return false; }
    snap = clone(p.els); p.els.push(e); pushHist(snap); changed(); return true;
  }
  /* prs (stylet, nouvelle vue) : la base refuse un champ « pression » ; le geste est découpé en traits d'épaisseurs différentes (livre-modele.js), ajoutés en UNE fois. */
  function addStroke(pts, prs) {
    var p = curPage(), l = prs ? M.traitsPression(pts, prs, S.color, M.TH[S.th], S.V.ar, p) : null, snap, i;
    if (!l) { addEl(BM.strokeFromPoints(pts, S.color, M.TH[S.th], S.V.ar)); return; }
    if (l.length === 1) { addEl(l[0]); return; }
    if (!canEdit()) return;
    snap = clone(p.els);
    for (i = 0; i < l.length; i++) p.els.push(l[i]);
    pushHist(snap); changed();
  }
  function erasable(e) { return e.t !== 'img' && e.t !== 'bloc' && e.t !== 'text'; }
  function eraseAt(pt) {
    var p = curPage(), id = D.hit(p.els.filter(erasable), pt.x, pt.y, 0.025, S.V.ar, BM), i;   /* la gomme n'efface ni les textes ni les images (Déplacer, puis Supprimer) */
    if (!id) return;
    for (i = p.els.length - 1; i >= 0; i--) if (M.memeGeste(p.els[i].id, id)) p.els.splice(i, 1);
    S.gest.hit = true; mark('p:' + S.cur); updateAlt(); redraw(true);
  }
  function shapeOf(g) {
    var R = root.tylBoardDraw, e;
    if (!R) return null;
    e = S.shape === 'arrow' ? R.lineFromDrag('arrow', g.a, g.b) : R.shapeFromDrag(S.shape, g.a, g.b, S.V.ar);
    if (!e) return null;
    e.th = M.TH[S.th]; e.c = S.color; if (S.fill && (S.shape === 'rect' || S.shape === 'ellipse')) e.f = true;
    return e;
  }
  function addShape(g) {
    var raw = shapeOf(g), e = raw ? M.normEl(raw) : null;
    if (e) addEl(e);
  }
  function livePen(g, C, V) {
    var pts = S.gest.pts, i, k = 1 / V.ar;
    if (!pts.length) return;
    if (S.gest.prs && pts.length > 1) { D.drawEls(g, M.traitsPression(pts, S.gest.prs, S.color, M.TH[S.th], V.ar, null), V.ar, C, S.theme, ''); return; }
    g.strokeStyle = colorCss(S.color); g.lineWidth = M.TH[S.th]; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1] * k);
    for (i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1] * k);
    if (pts.length === 1) g.lineTo(pts[0][0] + 0.0001, pts[0][1] * k);
    g.stroke();
  }
  function liveShape(g, C, V) {
    var raw = shapeOf(S.gest);
    if (raw) D.drawEls(g, [raw], V.ar, C, S.theme, '');
  }
  function liveErase(g, C, V) {
    var l = S.gest.last;
    if (!l) return;
    g.strokeStyle = S.theme.brass; g.lineWidth = Math.max(0.002, 1.5 / C.s); g.beginPath(); g.arc(l.x, l.y / V.ar, 0.025, 0, 6.2832); g.stroke();
  }
  function undoRedo(redo) {
    var p = curPage(), prev;
    if (!p || !S.hist || !canEdit()) return;
    if (S.editing) endEdit();
    prev = redo ? S.hist.redo(clone(p.els)) : S.hist.undo(clone(p.els));
    if (!prev) return;
    p.els = prev; S.sel = ''; changed();
  }

  function setColor(c) {
    var e = S.editing ? findEl(S.editing) : (S.sel ? findEl(S.sel) : null);
    S.color = c;
    if (e && e.t === 'bloc' && canEdit()) { var snap = clone(curEls()); e.c = c; if (!S.editing) pushHist(snap); changed(); posEditor(); }
    syncOpts();
  }
  function newTextButton() {
    if (!canEdit()) return;
    var e = newBloc(0.2, 0.15 + 0.07 * (curEls().length % 8)), p = curPage();
    if (!e) return;
    S.editSnap = clone(p.els); p.els.push(e); startEdit(e.id, true);
  }
  function deleteSel() {
    var p = curPage(), i, snap;
    if (!S.sel || !p || !canEdit()) return;
    snap = clone(p.els);
    if (!findEl(S.sel)) return;
    for (i = p.els.length - 1; i >= 0; i--) if (M.memeGeste(p.els[i].id, S.sel)) p.els.splice(i, 1);
    pushHist(snap); S.sel = ''; changed();
  }
  function moveSel(dx, dy) {
    var e = S.sel ? findEl(S.sel) : null, snap;
    if (!e || !canEdit()) return;
    snap = clone(curEls()); geste(e.id).forEach(function (m) { m.x = borne(m.x + dx); m.y = borne(m.y + dy); }); pushHist(snap); changed();
  }
  function onStageKey(ev) {
    var k = ev.key, step = ev.shiftKey ? 0.05 : 0.01, e;
    if (S.editing) return;
    if ((ev.ctrlKey || ev.metaKey) && (k === 'z' || k === 'Z')) { ev.preventDefault(); undoRedo(ev.shiftKey); return; }
    if ((ev.ctrlKey || ev.metaKey) && (k === 'y' || k === 'Y')) { ev.preventDefault(); undoRedo(true); return; }
    if (k === '+' || k === '=') { ev.preventDefault(); zoomKey(1.25); return; }
    if (k === '-' || k === '_') { ev.preventDefault(); zoomKey(0.8); return; }
    if (k === '0') { ev.preventDefault(); zoomKey(0); return; }
    if (k === 'Delete' || k === 'Backspace') { if (S.sel) { ev.preventDefault(); deleteSel(); } }
    else if (k === 'Enter') { e = S.sel ? findEl(S.sel) : null; if (e && e.t === 'bloc') { ev.preventDefault(); startEdit(e.id, false); } }
    else if (k === 'ArrowLeft') { if (S.sel) { ev.preventDefault(); moveSel(-step, 0); } }
    else if (k === 'ArrowRight') { if (S.sel) { ev.preventDefault(); moveSel(step, 0); } }
    else if (k === 'ArrowUp') { if (S.sel) { ev.preventDefault(); moveSel(0, -step); } }
    else if (k === 'ArrowDown') { if (S.sel) { ev.preventDefault(); moveSel(0, step); } }
  }

  /* ---------- affichage du livre ---------- */
  function readTheme() { S.theme = S.V ? S.V.themeColors() : null; if (S.theme) habit('theme', S.theme); }
  function mountView() {
    var st = $('lvStage');
    if (S.V) return;
    S.V = VW.create({ stage: st, cv: $('lvCv'), lv: $('lvLv'), ar: M.LIM.ar, pad: S.habit ? 18 : 10, paint: paintPage, live: paintLive,
      tool: { down: toolDown, move: toolMove, up: toolUp, cancel: toolCancel }, touchDraws: function () { return S.fingerDraws; }, onPen: onPenSeen, onView: function () { posEditor(); syncFit(); comPins(); } });
    readTheme(); S.V.layout(); S.V.fit();
  }
  function showBook() {
    $('lvOff').hidden = true;
    mountView();
    showPageView();
    comStart();
    habit('pret');
  }


  /* ---------- pages : navigation, titres, sommaire ---------- */
  function pageIndex() { return S.som ? M.indexOf(S.som, S.cur) : -1; }
  function syncNav() {
    var i = pageIndex(), n = S.som ? S.som.ordre.length : 0, p = curPage();
    $('lvPno').textContent = 'Page ' + (i + 1) + ' / ' + n;
    $('lvPrev').disabled = i <= 0; $('lvNext').disabled = i < 0 || i >= n - 1;
    if (p && doc.activeElement !== $('lvPageTitle')) $('lvPageTitle').value = p.titre;
    $('lvName').textContent = M.bookTitle(S.som);
  }
  function setMode(m) {
    var idx = m === 'index';
    S.mode = m;
    $('lvPageView').hidden = idx; $('lvIndexView').hidden = !idx; $('lvBack').hidden = !idx; $('lvIdxBtn').hidden = idx;
  }
  function showPageView() {
    var p = curPage();
    setMode('page');
    if (!S.V) mountView();
    S.hist = BM.makeHistory(M.LIM.undo); S.sel = ''; pruneImgs();
    S.V.layout(); S.V.fit(); S.V.redraw(true);
    setTool(S.tool); updateAlt(); syncNav(); refreshSave(); showConf();
    if (S.uid && S.cur && !S.noCache && canStore()) lsSet('tyl-livre-last-' + S.uid, S.cur);
    $('lvOv').setAttribute('data-ready', '1');
    comRender();
    if (!p) msg('Page introuvable.', true);
  }
  function goPage(id) {
    var g = ++S.searchGen;
    if (S.editing) endEdit();
    if (S.cur && S.cur !== id && S.som) { touchSom(S.cur, true); leavePage(S.cur); }
    if (S.pages[id]) { S.cur = id; showPageView(); try { $('lvStage').focus({ preventScroll: true }); } catch (e) { /* ignoré */ } return; }
    Promise.resolve(readPage(id)).then(function () { if (!S.open || g !== S.searchGen) return; S.cur = id; showPageView(); try { $('lvStage').focus({ preventScroll: true }); } catch (e) { /* ignoré */ } },
      function () { msg('Impossible de lire cette page pour l\'instant.', true); });
  }
  function step(d) { var i = pageIndex() + d; if (S.som && i >= 0 && i < S.som.ordre.length) goPage(S.som.ordre[i].id); }
  function onPageTitle() {
    var p = curPage(), v = M.cleanTitleLive($('lvPageTitle').value, M.LIM.titre), s;
    if (!p) return;
    if (!canEdit()) { $('lvPageTitle').value = p.titre; return; }
    if ($('lvPageTitle').value !== v) $('lvPageTitle').value = v;   /* caractères invisibles / d'inversion retirés à la saisie */
    s = M.setPageTitle(S.som, S.cur, v, now());
    if (!s) { msg('Le sommaire est trop chargé : raccourcis les titres.', true); return; }
    p.titre = v; S.som = s; mark('p:' + S.cur); mark('som');
  }
  function newPageAdd(fond) {
    var ck, id, s, t = now();
    if (!canEdit()) return;
    ck = M.canAddPage(S.som);
    if (!ck.ok) { msg(ck.msg, true); return; }
    id = M.newId(); s = M.addPage(S.som, id, t);
    if (!s) { msg('Le sommaire est trop chargé : raccourcis les titres de page.', true); return; }
    if (S.cur) { touchSom(S.cur, true); leavePage(S.cur); }
    S.som = s; S.pages[id] = M.newPage(id, fond, t); S.seen[id] = []; S.srv['p:' + id] = -1; S.cur = id; S.touched[id] = t;
    mark('p:' + id); mark('som');
    showPageView(); try { $('lvStage').focus({ preventScroll: true }); } catch (e) { /* ignoré */ }
  }
  function showIndex() {
    if (S.editing) endEdit();
    if (S.cur && S.som) { touchSom(S.cur, true); leavePage(S.cur); }
    setMode('index'); S.searchGen++;
    $('lvBookTitle').value = S.som.titre; $('lvSearch').value = ''; $('lvRes').textContent = '';
    hideConfirm(); renderIndex();
    try { $('lvBack').focus(); } catch (e) { /* ignoré */ }
  }
  function renderCover() {
    var c = $('lvCover'), cv = S.som.couv;
    c.setAttribute('data-m', cv.motif); c.setAttribute('data-c', String(cv.c)); c.style.setProperty('--cv', COVERS[cv.c] || COVERS[0]);
    $('lvCoverT').textContent = M.bookTitle(S.som);
    $('lvCoverN').textContent = S.som.ordre.length + (S.som.ordre.length > 1 ? ' pages' : ' page');
    forEach(doc.querySelectorAll('#lvOv [data-lv-cvc]'), function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-lv-cvc') === cv.c ? 'true' : 'false'); });
    forEach(doc.querySelectorAll('#lvOv [data-lv-cvm]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lv-cvm') === cv.motif ? 'true' : 'false'); });
    $('lvName').textContent = M.bookTitle(S.som);
  }
  function renderIndex(focus) {
    var ol = $('lvList'), o = S.som.ordre, i, li, b, one = o.length <= 1;
    renderCover();
    ol.textContent = '';
    for (i = 0; i < o.length; i++) {
      li = mk('li', '', 'lv-row' + (o[i].id === S.cur ? ' cur' : ''), '', { 'data-id': o[i].id });
      b = btn('', 'lv-go', '', { 'aria-label': 'Ouvrir la page ' + (i + 1) + ' : ' + M.pageLabel(S.som, i) }); b.appendChild(mk('b', '', '', String(i + 1))); b.appendChild(mk('span', '', '', M.pageLabel(S.som, i))); li.appendChild(b);
      b = btn('', 'lv-up', '▲', { 'aria-label': 'Monter la page ' + (i + 1), title: 'Monter' }); b.disabled = i === 0; li.appendChild(b);
      b = btn('', 'lv-down', '▼', { 'aria-label': 'Descendre la page ' + (i + 1), title: 'Descendre' }); b.disabled = i === o.length - 1; li.appendChild(b);
      b = btn('', 'lv-del bad', '🗑', { 'aria-label': 'Supprimer la page ' + (i + 1), title: one ? 'La dernière page ne se supprime pas' : 'Supprimer' }); b.disabled = one; li.appendChild(b);
      ol.appendChild(li);
    }
    habit('sommaire');
    if (focus) { var f = ol.querySelector('li[data-id="' + focus.id + '"] ' + focus.sel); if (f && !f.disabled) f.focus(); else { f = ol.querySelector('li[data-id="' + focus.id + '"] .lv-go'); if (f) f.focus(); } }
  }
  function onListClick(ev) {
    var b = ev.target, li, id, s;
    while (b && b !== $('lvList') && !(b.tagName === 'BUTTON')) b = b.parentNode;
    if (!b || b === $('lvList')) return;
    li = b.parentNode; id = li.getAttribute('data-id');
    if (b.className.indexOf('lv-go') >= 0) { goPage(id); return; }
    if (!canEdit()) return;
    if (b.className.indexOf('lv-up') >= 0 || b.className.indexOf('lv-down') >= 0) {
      s = M.movePage(S.som, id, b.className.indexOf('lv-up') >= 0 ? -1 : 1);
      if (s) { S.som = s; mark('som'); renderIndex({ id: id, sel: b.className.indexOf('lv-up') >= 0 ? '.lv-up' : '.lv-down' }); }
      return;
    }
    if (b.className.indexOf('lv-del') >= 0) askDelete(id);
  }
  function hideConfirm() { var c = $('lvConfirm'); c.hidden = true; c.textContent = ''; S.delId = ''; }
  function askDelete(id) {
    var c = $('lvConfirm'), i = M.indexOf(S.som, id), ok, no;
    if (i < 0 || S.som.ordre.length <= 1) return;
    S.delId = id; c.textContent = '';
    c.appendChild(mk('p', '', '', 'Supprimer la page ' + (i + 1) + ' « ' + M.pageLabel(S.som, i) + ' » ? Elle sera perdue pour de bon.'));
    ok = btn('lvConfirmOk', 'bad', 'Supprimer'); no = btn('lvConfirmNo', '', 'Garder'); c.appendChild(ok); c.appendChild(no);
    ok.addEventListener('click', function () { var d = S.delId; hideConfirm(); deletePage(d); }); no.addEventListener('click', function () { hideConfirm(); renderIndex({ id: id, sel: '.lv-del' }); });
    c.hidden = false; try { no.focus(); } catch (e) { /* ignoré */ }
  }
  function waitIdle(key, cb, n) { if (!S.busy[key] || (n || 0) > 100) { cb(); return; } setTimeout(function () { waitIdle(key, cb, (n || 0) + 1); }, 50); }
  /* Images citées par un document de page du serveur : null si on n'a pas pu le lire (hors ligne) : on les cherchera au moment de supprimer le document. */
  function readRefs(id) {
    return Promise.resolve(S.svc.db.doc(pagePath(id)).get()).then(function (ds) { return (ds && ds.exists) ? M.imgRefs(M.normPage(ds.data(), id).els) : []; });
  }
  function deletePage(id) {
    var i = M.indexOf(S.som, id), next, key = 'p:' + id, refs;
    if (i < 0 || S.som.ordre.length <= 1 || !canEdit()) return;
    next = S.som.ordre[i + 1] ? S.som.ordre[i + 1].id : S.som.ordre[i - 1].id;
    refs = S.pages[id] ? Promise.resolve(pageImgs(id)) : (imgApi() ? readRefs(id).then(null, function () { return null; }) : Promise.resolve([]));
    Object.keys(S.pend).forEach(function (a) { if (S.pend[a].page === id) dropPend(a); });
    S.som = M.removePage(S.som, id); delete S.pages[id]; delete S.dirty[key]; clearTimeout(S.tm[key]);
    if (S.cur === id) S.cur = next;
    if (!S.pages[S.cur]) { readPage(S.cur).then(function () { /* chargée */ }, function () { /* ignorée */ }); }
    mark('som'); renderIndex({ id: next, sel: '.lv-go' });
    /* le sommaire d'abord (la page n'y figure plus), puis le document de la page : un envoi en vol de cette page est attendu pour ne pas la ressusciter */
    refs.then(function (l) { S.dels[id] = l; persistNow(); runDel(id); });
  }
  /* Supprimer une page : le sommaire d'abord (il ne la cite plus), puis son document, puis ses images. L'entrée reste dans la file locale jusqu'au bout.
     Hors ligne : nouvelle tentative à espacement progressif (5 s, 10 s, 20 s… 1 min), jamais toutes les 5 s. */
  function runDel(id) {
    var key = 'p:' + id, ep = S.epoch;
    if (!canStore()) return;
    send('som').then(function () {
      if (ep !== S.epoch) return;
      if (S.dirty.som || S.busy.som || S.conf.som) { var n = S.delTry[id] = (S.delTry[id] || 0) + 1; setTimeout(function () { if (Object.prototype.hasOwnProperty.call(S.dels, id)) runDel(id); }, M.delDelay(n - 1)); return; }
      S.delTry[id] = 0;
      waitIdle(key, function () { purge(id, 0); });
    });
  }
  function purge(id, n) {
    var known, ep = S.epoch;
    if (!S.svc || S.off || !canStore() || !Object.prototype.hasOwnProperty.call(S.dels, id)) return;
    known = S.dels[id] !== null;
    (known ? Promise.resolve(S.dels[id]) : readRefs(id)).then(function (refs) {
      if (ep !== S.epoch || !canStore()) return;
      S.dels[id] = refs;
      return Promise.resolve(S.svc.db.doc(pagePath(id))['delete']()).then(function () { var r = S.dels[id] || []; delete S.dels[id]; persistNow(); return rmImgs(r); });
    }).then(null, function () { if (n < 3) setTimeout(function () { purge(id, n + 1); }, M.delDelay(n)); });
  }
  function onBookTitle() {
    var raw = $('lvBookTitle').value, v = M.cleanTitleLive(raw, M.LIM.titreLivre);
    if (!canEdit()) { if (S.som) $('lvBookTitle').value = S.som.titre; return; }
    if (v !== raw) $('lvBookTitle').value = v;
    S.som = M.setBookTitle(S.som, v); mark('som'); renderCover();
  }
  function onSearch() {
    var q = $('lvSearch').value, g = ++S.searchGen;
    clearTimeout(S.searchT);
    if (M.fold(q).replace(/\s+/g, '').length < 2) { $('lvRes').textContent = ''; return; }
    $('lvRes').textContent = ''; $('lvRes').appendChild(mk('li', '', 'lv-count', 'Recherche…'));
    S.searchT = setTimeout(function () { runSearch(q, g); }, 250);
  }
  function runSearch(q, g) {
    var miss = [], i, o = S.som.ordre;
    for (i = 0; i < o.length; i++) if (!S.pages[o[i].id]) miss.push(o[i].id);
    (function next() {
      var batch = miss.splice(0, 4);
      if (g !== S.searchGen || !S.open) return;
      if (!batch.length) { showResults(q, g); return; }
      Promise.all(batch.map(function (id) { return Promise.resolve(readPage(id)).then(null, function () { return null; }); })).then(next);
    })();
  }
  function showResults(q, g) {
    var res = M.search(S.som, S.pages, q), ul = $('lvRes'), i, li, b, r;
    if (g !== S.searchGen) return;
    ul.textContent = '';
    if (!res.length) { ul.appendChild(mk('li', '', 'lv-count', 'Aucun résultat pour « ' + q + ' ».')); return; }
    for (i = 0; i < res.length; i++) {
      r = res[i]; li = mk('li'); b = btn('', '', '', {}); b.appendChild(mk('b', '', '', 'Page ' + r.n + (S.som.ordre[r.n - 1].t ? ' · ' + S.som.ordre[r.n - 1].t : ''))); b.appendChild(mk('small', '', '', r.extrait));
      (function (id) { b.addEventListener('click', function () { goPage(id); }); })(r.id);
      li.appendChild(b); ul.appendChild(li);
    }
  }

  /* ---------- ouverture, fermeture ---------- */
  function onResize() { if (!S.open) return; syncVV(); if (S.V && !S.V.busy()) { S.V.layout(); if (S.V.view.z === 1) S.V.fit(); else S.V.commit(); posEditor(); ensureEditorVisible(); syncFit(); } }
  function onTheme() { if (!S.open || !S.V) return; readTheme(); S.V.redraw(true); }
  function onVisible() { persistNow(); flushAll(); if (doc.visibilityState !== 'hidden') { follow(); comRefresh(); } }
  function onOnline() { S.net = 'ok'; flushAll(); retryRm(); refreshSave(); comRefresh(); }
  function onOffline() { refreshSave(); }
  function onSessionBack() { S.noCache = false; S.auth = false; S.net = 'ok'; if (LK && !LK.holds()) LK.wait(); flushAll(); refreshSave(); }
  function onPop() { if (!S.pushed) return; S.pushed = false; close(false); }
  function onDocKey(ev) {
    var ov = $('lvOv'), f, first, last, i;
    if (!S.open) return;
    if (ev.key === 'Escape') { if (S.editing) { ev.preventDefault(); endEdit(); return; } if (C.open) { ev.preventDefault(); comToggle(false); try { $('lvComBtn').focus(); } catch (e0) { /* ignoré */ } return; } ev.preventDefault(); close(true); return; }
    if (ev.key === 'Tab') {
      f = ov.querySelectorAll('button:not([disabled]), input, textarea, [tabindex="0"]'); var vis = [];
      for (i = 0; i < f.length; i++) if (f[i].offsetParent !== null) vis.push(f[i]);
      if (!vis.length) return; first = vis[0]; last = vis[vis.length - 1];
      if (ev.shiftKey && (doc.activeElement === first || !ov.contains(doc.activeElement))) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && (doc.activeElement === last || !ov.contains(doc.activeElement))) { ev.preventDefault(); first.focus(); }
    }
  }
  function open(opener) {
    var ov;
    if (S.open || !enabled()) return;
    build();
    S.habit = root.tylLivreHabit && root.tylLivreHabit.actif() ? root.tylLivreHabit : null; S.want = '';
    ov = $('lvOv'); S.opener = opener || doc.activeElement;
    habit('monte', ov);
    try { var mn = $('pvMenu'); if (mn) mn.open = false; } catch (e) { /* ignoré */ }
    var fg = lsGet('tyl-livre-finger'); S.fingerSet = fg === '0' || fg === '1'; S.fingerDraws = fg !== '0'; S.penSeen = false; syncFinger();
    ov.hidden = false; S.open = true; ov.setAttribute('data-ready', '0'); doc.documentElement.className += ' lv-lock';
    $('lvOff').hidden = true; $('lvPageView').hidden = true; $('lvIndexView').hidden = true; msg('');
    if (root.history && root.history.pushState) { try { root.history.pushState({ tylLivre: 1 }, ''); S.pushed = true; } catch (e2) { S.pushed = false; } }
    root.addEventListener('keydown', onDocKey, true); root.addEventListener('popstate', onPop); root.addEventListener('resize', onResize); doc.addEventListener('paste', onPaste, true);
    try { var v0 = vv(); if (v0 && v0.addEventListener) { v0.addEventListener('resize', onResize); v0.addEventListener('scroll', onResize); } } catch (e5) { /* ignoré */ }
    doc.addEventListener('visibilitychange', onVisible); root.addEventListener('online', onOnline); root.addEventListener('offline', onOffline); root.addEventListener('tyl-session-back', onSessionBack);
    try { if (root.matchMedia) { S.mq = root.matchMedia('(prefers-color-scheme: dark)'); if (S.mq.addEventListener) S.mq.addEventListener('change', onTheme); } } catch (e3) { S.mq = null; }
    try { if (root.MutationObserver) { S.mo = new root.MutationObserver(onTheme); S.mo.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] }); } } catch (e4) { S.mo = null; }
    $('lvClose').focus();
    $('lvRO').hidden = true; ov.setAttribute('data-ro', '0');
    load(startLoad);
  }
  /* À chaque ouverture : d'abord le verrou (un autre onglet écrit peut-être), puis le livre. */
  function startLoad() {
    var g = S.gen;
    S.off = false;
    services().then(function (svc) {
      if (g !== S.gen || !S.open) return;
      if (!svc) { loadBook(); return; }
      ensureLock(svc.uid);
      if (canStore()) { syncRO(); continueLoad(); return; }   /* livre fermé avec des envois en attente : on les a gardés */
      resetBook(); g = S.gen;
      LK.acquire(function (ok) {
        if (g !== S.gen || !S.open) { if (ok && !S.open) LK.release(); return; }
        S.mine = ok; S.checking = false;
        if (!ok) { LK.send({ t: 'probe' }); LK.wait(); }
        syncRO(); continueLoad();
      }, function () { if (g === S.gen && S.open) { S.checking = true; msg(''); syncRO(); } });
    }, function () { if (g === S.gen && S.open) loadBook(); });
  }
  /* On envoie ce qui attend, puis on relit le livre (autre appareil) ; si l'envoi échoue encore, on garde la version locale. */
  function continueLoad() {
    flushAll().then(function () {
      if (anyPending() && S.som && S.pages[S.cur]) { S.ready = true; showBook(); return; }
      S.pages = {}; S.som = null; S.touched = {}; S.chg = {}; S.cur = '';
      loadBook();
    });
  }
  function load(cb) {
    if (M && D && VW && LI && FL && root.tylBoardDraw) { cb(); return; }
    msg('Ouverture du livre…', false, 0);
    modules(function (ok) {
      if (!ok) { showOff('Livre indisponible', 'Le livre n\'a pas pu se charger (réseau). Ferme cet écran et réessaie.', false); return; }
      msg(''); cb();
    });
  }
  function modules(cb) {
    if (M && D && VW && LI && FL && root.tylBoardDraw) { cb(true); return; }
    /* tableau-modele.js est chargé par la page : on ne le recharge pas (sauf s'il manquait) */
    (root.tylBoardModel && root.tylBoardModel.need ? root.tylBoardModel.need : needFallback)(root.tylBoardModel ? NEED : ['tableau-modele.js'].concat(NEED), function (err) {
      BM = root.tylBoardModel; M = root.tylLivreModel; D = root.tylLivreDraw; VW = root.tylBoardView; LI = root.tylLivreImg; FL = root.tylLivreFile;
      if (err || !BM || !M || !D || !VW || !LI || !FL) { cb(false); return; }
      D.setImgSource(imgGet); cb(true);
    });
  }
  function needFallback(list, cb) {
    var i = 0, errs = [];
    (function next() {
      var sc;
      if (i >= list.length) { cb(errs[0]); return; }
      sc = doc.createElement('script'); sc.src = list[i++];
      sc.onload = next; sc.onerror = function () { errs.push(new Error('chargement')); next(); };
      doc.head.appendChild(sc);
    })();
  }
  function close(viaUi) {
    var ov = $('lvOv'), o = S.opener;
    if (!S.open) return;
    if (S.editing) endEdit();
    if (S.cur && S.som) touchSom(S.cur, true);
    comStop();
    persistNow(); flushAll(); leavePage(S.cur);
    S.open = false; S.gen++; ov.hidden = true; stopTake(); doc.documentElement.className = doc.documentElement.className.replace(/\s*\blv-lock\b/g, '');
    root.removeEventListener('keydown', onDocKey, true); root.removeEventListener('popstate', onPop); root.removeEventListener('resize', onResize); doc.removeEventListener('paste', onPaste, true);
    try { var v1 = vv(); if (v1 && v1.removeEventListener) { v1.removeEventListener('resize', onResize); v1.removeEventListener('scroll', onResize); } } catch (e6) { /* ignoré */ }
    try { ov.style.height = ''; ov.style.top = ''; ov.setAttribute('data-kb', '0'); } catch (e7) { /* ignoré */ }
    doc.removeEventListener('visibilitychange', onVisible); root.removeEventListener('online', onOnline); root.removeEventListener('offline', onOffline); root.removeEventListener('tyl-session-back', onSessionBack);
    try { if (S.mq && S.mq.removeEventListener) S.mq.removeEventListener('change', onTheme); } catch (e) { /* ignoré */ }
    try { if (S.mo) S.mo.disconnect(); } catch (e2) { /* ignoré */ }
    S.mq = null; S.mo = null;
    if (S.V) { S.V.destroy(); S.V = null; }
    habit('demonte', ov);
    S.hist = null; Object.keys(S.imgs).forEach(dropImgCache);
    if (S.pushed && viaUi) { S.pushed = false; try { if (root.history.state && root.history.state.tylLivre) root.history.back(); } catch (e3) { /* ignoré */ } }
    if (LK) { LK.stopWait(); if (LK.holds()) { if (hasWork()) LK.send({ t: 'closed' }); else releaseSoon(); } }
    /* le bouton « Mon livre » est dans le menu ☰ (fermé à l'ouverture, donc non focalisable) : le focus revient au bouton ☰ du menu */
    try { var dt = o && o.closest ? o.closest('details') : null, sm = dt && !dt.open ? dt.querySelector('summary') : null; if (sm) sm.focus(); else if (o && o.focus && !o.hidden) o.focus(); } catch (e4) { /* ignoré */ }
    habit('ferme'); S.habit = null;
  }

  /* ---------- un seul onglet écrit : lecture seule, « Écrire ici », cession ---------- */
  var ACK_MS = 3000, DONE_MS = 8000, FRESH_MS = 2500, DRAIN_MS = 2500, PREP_MS = 30000;
  var TAKE_NO_ANSWER = 'L\'autre onglet ne répond pas (il est peut-être en pause). Retourne sur cet onglet ou ferme-le, puis réessaie. Rien n\'est perdu.';
  var TAKE_UNSAFE = 'L\'autre onglet n\'a pas pu tout garder sur cet appareil : retourne dessus et attends « Enregistré ». Rien n\'est perdu.';
  function ensureLock(uid) {
    if (LK && LK.uid === uid) return;
    if (LK) { LK.destroy(); LK = null; resetBook(); }
    LK = FL.lock(uid, { granted: promote, lost: demote, losing: losing, message: onPeer, queue: followSoon });
  }
  function unsavedImg() { var a; for (a in S.pend) if (Object.prototype.hasOwnProperty.call(S.pend, a) && S.pend[a].saved === false) return true; return false; }
  /* Reste-t-il quelque chose qu'un livre FERMÉ doit encore envoyer (les minuteries de cet onglet s'en chargent) ? */
  function hasWork() {
    var k;
    for (k in S.dirty) if (Object.prototype.hasOwnProperty.call(S.dirty, k) && S.dirty[k] && !S.conf[k] && !S.refused[k]) return true;
    for (k in S.busy) if (S.busy[k]) return true;
    return hasKeys(S.pend) || Object.keys(S.dels).length > 0;
  }
  function releaseSoon() { setTimeout(function () { if (!S.open && LK && LK.holds() && !hasWork()) { S.mine = false; LK.release(); } }, 200); }
  function clearTimers() { var k; for (k in S.tm) clearTimeout(S.tm[k]); S.tm = {}; clearTimeout(S.persistT); S.persistT = 0; clearTimeout(S.rmT); }
  /* Trait, forme, gommage ou déplacement en cours : on le termine comme si le doigt se levait (rien n'est jeté). */
  function commitGesture() {
    var g = S.gest, l;
    if (!g) return;
    if (g.kind === 'text' || (g.kind === 'move' && !g.moved)) { S.gest = null; redraw(false); return; }
    l = g.kind === 'pen' ? g.pts[g.pts.length - 1] : null;
    toolUp(l ? { x: l[0], y: l[1] } : (g.b || g.last || { x: 0, y: 0 }));
  }
  /* La main va nous être retirée : ce qui a été fait ici est d'abord gardé sur l'appareil. */
  function losing() { if (!canStore()) return; if (S.open) { commitGesture(); if (S.editing) endEdit(); } persistNow(); }
  function hideEditor() { var ta = $('lvEd'); S.editing = ''; S.editSnap = null; S.sel = ''; S.gest = null; if (ta) ta.hidden = true; }
  /* Tout ce qui est en mémoire est oublié : ce qui fait foi est la file locale et le serveur, relus ensuite. */
  function resetBook() {
    S.epoch++; S.gen++; clearTimers(); hideEditor();
    Object.keys(S.imgs).forEach(dropImgCache);
    S.ready = false; S.som = null; S.pages = {}; S.cur = ''; S.dirty = {}; S.busy = {}; S.again = {}; S.first = {}; S.tries = {}; S.touched = {}; S.removed = {}; S.chg = {}; S.pend = {}; S.bad = {}; S.seen = {}; S.imgN = null;
    S.rmq = []; S.srv = {}; S.tryM = {}; S.ver = {}; S.cas = {}; S.delTry = {}; S.conf = {}; S.refused = {}; S.dels = {}; S.somSig = ''; S.q = null; S.st = null; S.qLoaded = false; S.qApplied = false; S.qOk = true; S.qFull = false; S.prep = 0; S.yielding = false; S.mine = false; S.checking = false;
  }
  function syncRO() {
    var ov = $('lvOv'), ro = readOnly(), was;
    if (!ov) return;
    was = ov.getAttribute('data-ro') === '1';
    ov.setAttribute('data-ro', ro ? '1' : '0');
    $('lvRO').hidden = !ro; $('lvPageTitle').readOnly = ro; $('lvBookTitle').readOnly = ro; $('lvTake').hidden = S.yielding || S.checking;
    $('lvROT').textContent = S.checking ? 'Vérification que ton livre n\'est pas déjà ouvert ailleurs…' : 'Ton livre est déjà ouvert ailleurs : ici, tu peux seulement le lire.';
    if (!ro) { $('lvROInfo').textContent = ''; $('lvTake').disabled = false; }
    showConf(); refreshSave();
    if (was !== ro && S.V) onResize();
  }
  function stopTake() { clearTimeout(S.takeT); S.takeT = 0; var b = $('lvTake'), i = $('lvROInfo'); if (b) b.disabled = false; if (i) i.textContent = ''; }
  function takeFailed(txt) { stopTake(); $('lvROInfo').textContent = txt; }
  /* « Écrire ici » : on DEMANDE ; l'onglet qui a la main enregistre, puis cède. Sans réponse, on ne prend rien. */
  function take() {
    if (!LK || LK.holds() || !S.open) return;
    $('lvTake').disabled = true; $('lvROInfo').textContent = 'Demande à l\'autre onglet…';
    clearTimeout(S.takeT); S.takeT = setTimeout(function () { takeFailed(TAKE_NO_ANSWER); }, ACK_MS + 5000);
    var lk = LK;
    lk.acquire(function (ok) {   /* personne ne le tient (onglet fermé) : pris sans rien demander */
      if (LK !== lk) return;
      if (ok) { if (!S.open) { lk.release(); return; } lk.stopWait(); promote(); return; }
      if (!S.open || !S.takeT) return;
      lk.send({ t: 'take' });
      clearTimeout(S.takeT); S.takeT = setTimeout(function () { takeFailed(TAKE_NO_ANSWER); }, ACK_MS);
    });
  }
  function onPeer(m) {
    if (!LK) return;
    if (m.t === 'take' || (m.t === 'probe' && !S.open)) {
      if (!S.yielding && LK.holds() && now() - m.ts < FRESH_MS) { LK.send({ t: 'ack', to: m.from }); yieldTo(m.from); }   /* demande périmée (onglet gelé puis repris) : ignorée */
      return;
    }
    if (m.t === 'closed') { if (S.open && !LK.holds()) take(); return; }
    if (!m.to || !S.takeT) return;
    if (m.t === 'ack') { clearTimeout(S.takeT); $('lvROInfo').textContent = 'L\'autre onglet enregistre…'; S.takeT = setTimeout(function () { takeFailed(TAKE_NO_ANSWER); }, DONE_MS); }
    else if (m.t === 'no') takeFailed(TAKE_UNSAFE);
    else if (m.t === 'done') setTimeout(function () { if (S.open && !LK.holds()) LK.steal(promote); }, 250);   /* un troisième onglet en attente a pu être servi avant nous */
  }
  /* Céder : plus de saisie, on finit ce qui est en vol (au plus DRAIN_MS), on écrit la file, et seulement alors on lâche. */
  function yieldTo(who) {
    var t0 = now(), ep = S.epoch;
    var beatAt = t0;
    if (S.open) { commitGesture(); if (S.editing) endEdit(); hideConfirm(); }
    S.yielding = true;
    if (S.open) syncRO();
    (function drain() {
      var k, a, sending = false, image = S.prep > 0;
      if (ep !== S.epoch) return;
      for (k in S.busy) if (S.busy[k]) sending = true;
      for (a in S.pend) if (Object.prototype.hasOwnProperty.call(S.pend, a) && S.pend[a].saved === null) image = true;
      /* une image en préparation est toujours attendue ; au-delà de PREP_MS on garde la main */
      if (image && now() - t0 >= PREP_MS) { S.yielding = false; LK.send({ t: 'no', to: who }); syncRO(); flushAll(); return; }
      if (image || (sending && now() - t0 < DRAIN_MS)) {
        if (now() - beatAt > 1000) { beatAt = now(); LK.send({ t: 'ack', to: who }); }   /* « toujours là » : l'autre continue d'attendre */
        setTimeout(drain, 50); return;
      }
      persistNow();
      if ((!S.qOk && anyPending()) || unsavedImg()) { S.yielding = false; LK.send({ t: 'no', to: who }); syncRO(); flushAll(); return; }
      LK.release(); demote(); LK.send({ t: 'done', to: who });
    })();
  }
  /* La main est partie : on garde l'affichage, on n'écrit plus rien. */
  function demote() {
    S.epoch++; S.yielding = false; S.mine = false; clearTimers();
    if (!S.open) { resetBook(); return; }
    hideEditor(); hideConfirm(); syncRO(); if (S.V) { syncOpts(); redraw(true); }
    setTimeout(function () { if (S.open && LK && !LK.holds()) LK.wait(); }, 1500);   /* laisse passer celui qui a demandé */
  }
  /* La main arrive : on relit la file et le livre AVANT d'autoriser l'écriture. */
  function promote() {
    var lk = LK;
    S.checking = false;
    setTimeout(function () {
      var want = S.cur;
      if (LK !== lk || !LK.holds() || S.mine) return;
      if (!S.open) { LK.release(); return; }
      stopTake(); resetBook(); S.want = want; S.mine = true;
      $('lvOv').setAttribute('data-ready', '0'); $('lvOff').hidden = true; S.off = false;
      syncRO(); loadBook();
    }, SETTLE_MS);
  }
  /* En lecture seule : montrer ce que l'autre onglet garde sur l'appareil (file, dernière page), sans rien réécrire. */
  function followSoon() { if (!S.followT) S.followT = setTimeout(follow, 200); }
  function follow() {
    var q, k, a, rec, som, id;
    clearTimeout(S.followT); S.followT = 0;
    if (!S.open || !S.ready || !S.st || S.yielding || !readOnly()) return;
    q = S.st.load(); S.q = q;
    som = q.docs.som ? q.docs.som.data : S.st.loadSom();
    if (som) S.som = M.normSommaire(som);
    rec = S.st.loadPage();
    if (rec && !q.docs['p:' + rec.id]) S.pages[rec.id] = M.normPage(rec.data, rec.id);
    for (k in q.docs) if (Object.prototype.hasOwnProperty.call(q.docs, k) && k.indexOf('p:') === 0) { id = k.slice(2); S.pages[id] = M.normPage(q.docs[k].data, id); }
    for (a in S.pend) if (Object.prototype.hasOwnProperty.call(S.pend, a) && !Object.prototype.hasOwnProperty.call(q.imgs, a)) { delete S.pend[a]; dropImgCache(a); }   /* envoyée par l'autre onglet : on la lira dans le bucket */
    for (a in q.imgs) if (Object.prototype.hasOwnProperty.call(q.imgs, a) && !S.pend[a]) S.pend[a] = { blob: null, page: q.imgs[a].page, ext: /\.webp$/.test(a) ? 'webp' : 'jpg', tries: 0, busy: 0, saved: true, size: q.imgs[a].size };
    resumeQueue();
    if (M.indexOf(S.som, S.cur) < 0 && S.som.ordre.length) { goPage(S.som.ordre[0].id); return; }
    if (S.mode === 'index') renderIndex(); else syncNav();
    updateAlt(); redraw(true);
  }
  /* Fermeture, rechargement, mise en cache (iOS) : on écrit d'abord. Mise en cache : on lâche le verrou, et on revérifie au retour. */
  function onPageHide(ev) {
    if (!LK || !canStore()) return;
    persistNow(); flushAll();
    if (ev && ev.persisted) { S.suspended = true; S.mine = false; LK.release(); } else LK.drop();
  }
  function onPageShow(ev) {
    var same;
    if (!LK || !ev || !ev.persisted) return;
    if (!S.suspended) { if (S.open) syncRO(); return; }
    S.suspended = false; same = LK.unchanged();
    if (S.open) syncRO();   /* tant que le droit d'écrire n'est pas revérifié : lecture seule, et c'est dit */
    LK.acquire(function (ok) {
      if (!ok) { demote(); return; }
      if (!S.open) { if (same) S.mine = true; else resetBook(); releaseSoon(); return; }
      if (same) { S.mine = true; syncRO(); flushAll(); } else promote();
    });
  }
  root.addEventListener('pagehide', onPageHide); root.addEventListener('pageshow', onPageShow);

  /* ---------- commentaires du MJ : LECTURE SEULE (lot 10) ----------
     La base ne renvoie à la joueuse que ses commentaires publics (RLS de 022) ; on filtre ICI aussi : id <uid>_c<8>, uid du compte, auteur « mj », prive === false.
     Rien n'est jamais écrit (ni livrecom, ni livre) : aucun lien avec la file d'enregistrement ni avec la protection compare-and-set du livre. */
  var COM_TXT = 1000, COM_CAP = 600, COM_LS_MAX = 150000;
  function comKey() { return 'tyl-livre-com-' + S.uid; }
  function comNorm(id, d, uid) {
    var o, u = uid || S.uid;
    if (!u || typeof id !== 'string' || id.length !== u.length + 10 || id.indexOf(u + '_c') !== 0 || !/^[a-z0-9]{8}$/.test(id.slice(u.length + 2))) return null;
    if (!d || typeof d !== 'object' || d.uid !== u || d.auteur !== 'mj' || d.prive !== false) return null;
    if (typeof d.page !== 'string' || !/^[a-z0-9]{8}$/.test(d.page) || typeof d.texte !== 'string' || !d.texte) return null;
    o = { id: id, page: d.page, texte: d.texte.slice(0, COM_TXT), date: typeof d.date === 'number' && isFinite(d.date) ? d.date : 0 };
    if (typeof d.x === 'number' && typeof d.y === 'number' && d.x >= 0 && d.x <= 1 && d.y >= 0 && d.y <= 1) { o.x = d.x; o.y = d.y; }
    return o;
  }
  function comSort(l) { l.sort(function (a, b) { return a.date - b.date || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }); return l.slice(0, COM_CAP); }
  function comSave() {
    var l = C.list.map(function (c) { var o = { id: c.id, page: c.page, texte: c.texte, prive: false, date: c.date }; if (c.x != null) { o.x = c.x; o.y = c.y; } return o; }), j;
    if (S.noCache || S.purged || !S.uid) return;
    try { j = JSON.stringify({ v: 1, l: l }); } catch (e) { return; }
    if (j.length <= COM_LS_MAX) lsSet(comKey(), j);
  }
  function comCache() {
    var raw = lsGet(comKey()), j, l = [];
    if (!raw) return [];
    try { j = JSON.parse(raw); } catch (e) { return []; }
    if (!j || !Array.isArray(j.l)) return [];
    j.l.forEach(function (e) { var c = e && typeof e === 'object' ? comNorm(e.id, { uid: S.uid, auteur: 'mj', prive: e.prive, page: e.page, texte: e.texte, date: e.date, x: e.x, y: e.y }) : null; if (c) l.push(c); });
    return comSort(l);
  }
  function comSnap(sn) {
    var l = [];
    ((sn && sn.docs) || []).forEach(function (ds) { var c = null; try { c = comNorm(ds.id, ds.data()); } catch (e) { c = null; } if (c) l.push(c); });
    C.list = comSort(l); comSave(); comRender();
  }
  function comStart() {
    var db = S.svc && S.svc.db;
    if (!db || !S.uid) { comRender(); return; }
    if (C.uid !== S.uid) { C.uid = S.uid; C.list = []; }
    if (!C.list.length) C.list = comCache();   /* dernier état connu (hors ligne) */
    if (!C.unsub) {
      try { C.unsub = db.collection('livrecom').onSnapshot(comSnap, function () { /* hors ligne ou refusé : on garde le dernier état connu, sans message */ }); } catch (e) { C.unsub = null; }
    }
    comRender(); comRefresh();
  }
  function comRefresh() {
    var db = S.svc && S.svc.db, g = C.gen;
    if (!S.open || !db || !C.unsub) return;
    try { Promise.resolve(db.collection('livrecom').get()).then(function (sn) { if (g === C.gen && S.open) comSnap(sn); }, function () { /* hors ligne : dernier état connu */ }); } catch (e) { /* ignoré */ }
  }
  function comStop() {
    C.gen++;
    if (C.unsub) { try { C.unsub(); } catch (e) { /* ignoré */ } C.unsub = null; }
    C.open = false;
    var pn = $('lvComPanel'), b = $('lvComBtn'); if (pn) pn.hidden = true; if (b) b.setAttribute('aria-expanded', 'false');
  }
  function comToggle(open) {
    var pn = $('lvComPanel'), b = $('lvComBtn');
    if (!pn || !b) return;
    C.open = !!open && !$('lvComBar').hidden; pn.hidden = !C.open; b.setAttribute('aria-expanded', C.open ? 'true' : 'false');
    if (S.V) setTimeout(function () { if (S.open && S.V) onResize(); }, 0);   /* la zone de dessin change de hauteur */
  }
  function comDate(ms) {
    var d, t;
    if (!ms) return { txt: '', iso: '' };
    try {
      d = new Date(ms);
      t = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      return { txt: t, iso: d.toISOString() };
    } catch (e) { return { txt: '', iso: '' }; }
  }
  function comRender() {
    var bar = $('lvComBar'), b = $('lvComBtn'), ul = $('lvComList'), pins = $('lvPins'), l, n, no = 0;
    if (!bar || !b || !ul) return;
    l = S.cur ? C.list.filter(function (c) { return c.page === S.cur; }) : [];
    n = l.length;
    while (ul.firstChild) ul.removeChild(ul.firstChild);
    while (pins.firstChild) pins.removeChild(pins.firstChild);
    bar.hidden = n === 0;
    if (!n) {
      if (C.open || !$('lvComPanel').hidden) { if ($('lvComPanel').contains(doc.activeElement) || bar.contains(doc.activeElement)) { try { $('lvStage').focus({ preventScroll: true }); } catch (e) { /* ignoré */ } } comToggle(false); }
      return;
    }
    b.textContent = n + (n > 1 ? ' commentaires du MJ' : ' commentaire du MJ');
    l.forEach(function (c) {
      var li = mk('li', '', 'lv-cm'), h = mk('div', '', 'lv-cm-h'), dt = comDate(c.date), p, tm;
      if (c.x != null) {
        no++;
        p = mk('span', '', 'lv-pinno'); p.appendChild(mk('span', '', 'lv-sr', 'repère ')); p.appendChild(doc.createTextNode(String(no))); h.appendChild(p);
        p = mk('span', '', 'lv-pin', String(no), { 'data-x': String(c.x), 'data-y': String(c.y) }); pins.appendChild(p);
      }
      if (dt.txt) { tm = mk('time', '', 'lv-cm-d', dt.txt, { datetime: dt.iso }); h.appendChild(tm); }
      li.appendChild(h); li.appendChild(mk('p', '', 'lv-cm-t', c.texte)); ul.appendChild(li);
    });
    comPins();
  }
  function comPins() {
    var box = $('lvPins'), V = S.V, r, ch, i, q;
    if (!box || !V || !box.firstChild) return;
    r = $('lvStage').getBoundingClientRect(); ch = box.childNodes;
    for (i = 0; i < ch.length; i++) {
      q = V.toScreen(+ch[i].getAttribute('data-x'), +ch[i].getAttribute('data-y'));
      ch[i].style.left = Math.round(q.x - r.left) + 'px'; ch[i].style.top = Math.round(q.y - r.top) + 'px';
    }
  }

  /* ---------- branchements ---------- */
  function wire() {
    var ov = $('lvOv'), ta = $('lvEd');
    $('lvClose').addEventListener('click', function () { close(true); });
    forEach(ov.querySelectorAll('[data-lv-tool]'), function (b) { b.addEventListener('click', function () { setTool(b.getAttribute('data-lv-tool')); }); });
    forEach(ov.querySelectorAll('[data-lv-fs]'), function (b) { b.addEventListener('click', function () { S.fs = +b.getAttribute('data-lv-fs'); var e = S.editing ? findEl(S.editing) : (S.sel ? findEl(S.sel) : null); if (e && e.t === 'bloc' && canEdit()) { e.fs = M.FS[S.fs]; changed(); posEditor(); } syncOpts(); }); });
    $('lvTextNew').addEventListener('click', newTextButton);
    $('lvUndo').addEventListener('click', function () { undoRedo(false); }); $('lvRedo').addEventListener('click', function () { undoRedo(true); });
    $('lvColorBtn').addEventListener('click', function () { var c = $('lvColors'), o = c.hidden; c.hidden = !o; this.setAttribute('aria-expanded', o ? 'true' : 'false'); setTimeout(function () { if (S.V) { onResize(); } }, 0); });
    forEach(ov.querySelectorAll('[data-lv-color]'), function (b) { b.addEventListener('click', function () { setColor(+b.getAttribute('data-lv-color')); }); });
    forEach(ov.querySelectorAll('[data-lv-th]'), function (b) { b.addEventListener('click', function () { S.th = +b.getAttribute('data-lv-th'); syncOpts(); }); });
    forEach(ov.querySelectorAll('[data-lv-shape]'), function (b) { b.addEventListener('click', function () { S.shape = b.getAttribute('data-lv-shape'); syncOpts(); }); });
    $('lvFill').addEventListener('click', function () { S.fill = !S.fill; syncOpts(); });
    $('lvEdDone').addEventListener('click', function () { endEdit(); });
    $('lvEditSel').addEventListener('click', function () { var e = S.sel ? findEl(S.sel) : null; if (e && e.t === 'bloc') startEdit(e.id, false); });
    $('lvDelSel').addEventListener('click', deleteSel);
    $('lvFinger').addEventListener('click', toggleFinger);
    $('lvFit').addEventListener('click', function () { zoomKey(0); try { $('lvStage').focus({ preventScroll: true }); } catch (e) { /* ignoré */ } });
    forEach(['pointerdown', 'pointermove', 'pointerup', 'pointercancel'], function (n) { $('lvFit').addEventListener(n, function (ev) { ev.stopPropagation(); }); });
    $('lvComBtn').addEventListener('click', function () { comToggle(!C.open); });
    $('lvTake').addEventListener('click', take);
    $('lvConfKeep').addEventListener('click', confKeep); $('lvConfTake').addEventListener('click', confTake);
    $('lvImgBtn').addEventListener('click', function () { $('lvImgIn').click(); });
    $('lvImgIn').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; onImgFile(f); });
    $('lvImgSmall').addEventListener('click', function () { sizeSel(0.85); }); $('lvImgBig').addEventListener('click', function () { sizeSel(1.18); });
    $('lvIdxBtn').addEventListener('click', showIndex); $('lvBack').addEventListener('click', function () { showPageView(); });
    $('lvPrev').addEventListener('click', function () { step(-1); }); $('lvNext').addEventListener('click', function () { step(1); });
    $('lvPageTitle').addEventListener('input', onPageTitle);
    $('lvBookTitle').addEventListener('input', onBookTitle); $('lvSearch').addEventListener('input', onSearch);
    $('lvList').addEventListener('click', onListClick);
    forEach(ov.querySelectorAll('[data-lv-new]'), function (b) { b.addEventListener('click', function () { newPageAdd(b.getAttribute('data-lv-new')); }); });
    forEach(ov.querySelectorAll('[data-lv-cvc]'), function (b) { b.addEventListener('click', function () { if (!canEdit()) return; S.som = M.setCover(S.som, +b.getAttribute('data-lv-cvc'), null); mark('som'); renderCover(); }); });
    forEach(ov.querySelectorAll('[data-lv-cvm]'), function (b) { b.addEventListener('click', function () { if (!canEdit()) return; S.som = M.setCover(S.som, null, b.getAttribute('data-lv-cvm')); mark('som'); renderCover(); }); });
    ta.addEventListener('input', onEdInput);
    ta.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); endEdit(); } });
    $('lvStage').addEventListener('keydown', onStageKey);
  }

  /* ---------- aperçu (petit livre de la nouvelle vue) : LECTURE SEULE, aucune écriture, aucun verrou, rien n'est changé dans l'état de l'éditeur ----------
     Ordre : ce que cet onglet n'a pas encore envoyé (mémoire), ce qui attend sur l'appareil (file), le serveur, puis le dernier connu. */
  function apercu(rang) {
    return new Promise(function (res, rej) { modules(function (ok) { if (ok) res(); else rej(new Error('chargement')); }); }).then(services).then(function (svc) {
      var uid, st, q;
      if (!svc) throw new Error('hors ligne');
      uid = svc.uid; st = FL.store(uid); q = st.load();
      function ici(key) { return S.uid === uid && !!(S.dirty[key] || S.busy[key] || S.conf[key]); }
      function lire(path) { return Promise.resolve(svc.db.doc(path).get()).then(function (ds) { return { d: ds && ds.exists ? ds.data() : null }; }, function () { return null; }); }
      function sommaireLu() {
        if (ici('som') && S.som) return Promise.resolve(M.normSommaire(S.som));
        if (q.docs.som) return Promise.resolve(M.normSommaire(q.docs.som.data));
        return lire('livre/' + uid).then(function (r) {
          var raw = r ? r.d : (st.loadSom() || (S.uid === uid ? S.som : null));
          if (!raw && !r) throw new Error('hors ligne');
          return raw ? M.normSommaire(raw) : null;
        });
      }
      function pageLue(id) {
        var k = 'p:' + id;
        if (ici(k) && S.pages[id]) return Promise.resolve(M.normPage(S.pages[id], id));
        if (q.docs[k]) return Promise.resolve(M.normPage(q.docs[k].data, id));
        return lire('livre/' + uid + '_' + id).then(function (r) {
          var rec, raw;
          if (r) return r.d ? M.normPage(r.d, id) : M.newPage(id, 'vierge', 0);
          rec = st.loadPage(); raw = rec && rec.id === id ? rec.data : (S.uid === uid ? S.pages[id] : null);
          if (!raw) throw new Error('hors ligne');
          return M.normPage(raw, id);
        });
      }
      function comsLus(id) {
        return Promise.resolve().then(function () { return svc.db.collection('livrecom').get(); }).then(function (sn) {
          var l = [];
          ((sn && sn.docs) || []).forEach(function (ds) { var c = null; try { c = comNorm(ds.id, ds.data(), uid); } catch (e) { c = null; } if (c && c.page === id) l.push(c); });
          return comSort(l);
        }).then(null, function () { return []; });
      }
      return sommaireLu().then(function (som) {
        var n, id;
        if (!som || !som.ordre.length) return { uid: uid, n: 0, rang: -1, page: null, coms: [] };
        n = som.ordre.length; rang = rang == null || rang >= n || rang < 0 ? n - 1 : rang; id = som.ordre[rang].id;
        return pageLue(id).then(function (page) { return comsLus(id).then(function (coms) { return { uid: uid, n: n, rang: rang, id: id, titre: page.titre, page: page, coms: coms }; }); });
      });
    });
  }
  /* Image d'une page pour l'aperçu : mêmes contrôles que dans l'éditeur (type et dimensions lus AVANT décodage). Rend une promesse d'image, ou null. */
  function imageApercu(a) {
    var svc = S.svc;
    if (!svc || !LI || !FL || !M.isImgName(a)) return Promise.resolve(null);
    return Promise.resolve(S.pend[a] && S.pend[a].blob ? S.pend[a].blob : FL.store(svc.uid).getBlob(a))
      .then(function (b) { return b || (svc.img ? svc.img.download(a) : null); })
      .then(function (blob) {
        if (!blob) return null;
        return LI.head(blob).then(function (head) {
          var ty = BM.sniffType(head), d = BM.imgDims(head);
          if ((ty !== 'webp' && ty !== 'jpeg') || !d || BM.imgTooBig(d.w, d.h)) return null;
          return new Promise(function (res) {
            var u = root.URL.createObjectURL(blob), im = new root.Image();
            im.onload = function () { root.URL.revokeObjectURL(u); res(im); }; im.onerror = function () { root.URL.revokeObjectURL(u); res(null); }; im.src = u;
          });
        });
      }).then(null, function () { return null; });
  }
  /* Commandes de l'habillage : elles passent par les fonctions de l'éditeur (mêmes contrôles, même enregistrement). */
  var cmd = {
    couleur: function (c) { setColor(c); if (S.tool !== 'pen' && S.tool !== 'shape' && !S.editing && !(S.sel && S.tool === 'move')) setTool('pen'); },
    aller: function (id) { if (S.ready && S.som && M.indexOf(S.som, id) >= 0 && id !== S.cur) goPage(id); },
    /* « Page à écrire » / « Page à dessiner » : une page neuve à la fin (ou la dernière si elle est encore vide) */
    nouvelle: function (genre) {
      var fond = genre === 'ecrire' ? 'lignee' : 'vierge', p, e;
      if (!canEdit()) return;
      if (S.mode === 'index') showPageView();
      if (S.editing) endEdit();
      p = curPage();
      if (p && pageIndex() === S.som.ordre.length - 1 && !p.els.length && !p.titre) { if (p.fond !== fond) { p.fond = fond; changed(); } }
      else newPageAdd(fond);
      p = curPage();
      if (!p || p.els.length) return;
      if (genre !== 'ecrire') { setTool('pen'); return; }
      setTool('text'); e = newBloc(0.16, 0.08);
      if (e) { e.w = 0.76; S.editSnap = clone(p.els); p.els.push(e); startEdit(e.id, true); }
    },
    zoomAjuste: function () { return !S.V || S.V.fitted(); }, recadrer: function () { zoomKey(0); },
    doigtDessine: function () { return S.fingerDraws; }, tourner: function (d) { if (!S.editing) step(d); }
  };

  root.tylLivre = { apercu: apercu, imageApercu: imageApercu, cmd: cmd, open: open, close: function () { close(true); }, isOpen: function () { return S.open; },
    /* état de la vue (zoom, décalage) : lecture seule, utilisé par les tests */
    view: function () { var V = S.V; return V ? { z: V.view.z, ox: V.view.ox, oy: V.view.oy } : null; } };
})(typeof window !== 'undefined' ? window : this);
