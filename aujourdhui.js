/* aujourdhui.js : écran joueuse « Aujourd'hui » (lot 11A). ES5. Un seul écran, ouvert en 1 tap depuis l'en-tête, qui réunit d'un coup d'œil :
   PV actuels / max (le MÊME bloc que le lot 7 : pv-fiche.js, monté ici par tylPV.attach, aucun code de PV dupliqué), emplacements de sorts,
   états actifs, deck actif et, SEULEMENT si un combat est en cours, la prochaine action. Rien n'est inventé : sans combat, pas de bloc.
   Choix prudent : l'ancien écran n'est pas touché ; « Aujourd'hui » est une fenêtre par-dessus (bouton en premier dans l'en-tête, Échap / Retour / bouton la ferment).
   Il ne devient l'écran d'ouverture que si la joueuse le décide : case « Ouvrir au démarrage » (localStorage 'tyl-aujourdhui-open', cet appareil seulement).
   Lot 11C : (1) les emplacements se dépensent / se rendent ICI avec les mêmes boutons que la fiche (data-tk="sl" / "pa" : c'est le gestionnaire de la fiche, app.js tkClick, qui écrit : même code, même fichier d'envoi, même rev ; aucune écriture dans ce fichier) ;
   (2) la section s'appelle « Sorts » ; (3) pour les lanceuses seulement : caractéristique d'incantation, DD, bonus d'attaque de sort, REÇUS de la fiche (app.js shCasters : jamais recalculés ici) ;
   (4) bouton « Mon deck de cartes » ; (5) stats, notes et sac en LECTURE SEULE avec « Ouvrir dans la fiche » ; (6) toutes les sections se plient (état mémorisé par appareil).
   Masquable : TYL_CONFIG.aujourdhui = false. Tout texte entre par textContent (jamais innerHTML). Branché par app.js avec tylAuj.bind({...}). */
(function (root) {
  'use strict';

  var api = {};
  var H = null, doc = root && root.document;
  var LS = 'tyl-aujourdhui-open', LS_SEC = 'tyl-aujourdhui-sections', TICK = 1500;
  var DEF_OPEN = { pv: 1, sorts: 1 };   /* par défaut : PV et Sorts dépliés, tout le reste plié */
  var st = { open: false, pushed: false, opener: null, sig: '', timer: 0, started: false, sec: null, ssig: {} };
  var ov = null, host = {}, secs = {};

  function cfgOn() { return !(root.TYL_CONFIG && root.TYL_CONFIG.aujourdhui === false); }
  function lsGet() { try { return root.localStorage.getItem(LS) === '1'; } catch (e) { return false; } }
  function lsSet(on) { try { if (on) root.localStorage.setItem(LS, '1'); else root.localStorage.removeItem(LS); } catch (e) { /* stockage indisponible : la préférence ne sera pas gardée */ } }
  function $(id) { return doc ? doc.getElementById(id) : null; }
  function mk(tag, cls, text, attrs) {
    var e = doc.createElement(tag), k;
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    for (k in (attrs || {})) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    return e;
  }
  function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function info() { try { return H && H.info ? H.info() : null; } catch (e) { return null; } }
  function deck() { try { return root.tylDK && root.tylDK.actif ? root.tylDK.actif() : null; } catch (e) { return null; } }


  /* ---------------- sections pliables (état mémorisé par appareil, jamais ailleurs) ---------------- */
  function secLoad() {
    var o = {}, raw = null, k;
    try { raw = JSON.parse(root.localStorage.getItem(LS_SEC) || 'null'); } catch (e) { raw = null; }
    if (raw && typeof raw === 'object' && !(raw instanceof Array)) for (k in raw) if (Object.prototype.hasOwnProperty.call(raw, k) && (raw[k] === 1 || raw[k] === 0) && /^[a-z]{1,12}$/.test(k)) o[k] = raw[k];
    return o;
  }
  function secSave() { try { root.localStorage.setItem(LS_SEC, JSON.stringify(st.sec)); } catch (e) { /* stockage indisponible : l'état reste valable pour cette session */ } }
  function secIsOpen(key) { if (!st.sec) st.sec = secLoad(); return st.sec[key] === 1 || (st.sec[key] !== 0 && DEF_OPEN[key] === 1); }
  function secApply(key) {
    var s = secs[key], o = secIsOpen(key);
    if (!s) return;
    s.btn.setAttribute('aria-expanded', o ? 'true' : 'false');
    s.arr.textContent = o ? '▾' : '▸';
    s.body.hidden = !o;
  }
  function secToggle(key) { st.sec[key] = secIsOpen(key) ? 0 : 1; secSave(); secApply(key); }
  /* section = <section> + titre h3 contenant le bouton d'en-tête + corps ; le bouton est créé UNE fois (le rafraîchissement ne touche que le corps) */
  function mkSec(key, domId, title, cls) {
    if (!st.sec) st.sec = secLoad();
    var sec = mk('section', 'aj-box' + (cls ? ' ' + cls : ''), null, { id: domId, 'aria-labelledby': domId + 'H' });
    var h = mk('h3', 'aj-h', null, { id: domId + 'H' });
    var btn = mk('button', 'aj-hd', null, { type: 'button', 'aria-expanded': 'false', 'aria-controls': domId + 'B' });
    var arr = mk('span', 'aj-arr', '▸', { 'aria-hidden': 'true' });
    var sum = mk('span', 'aj-hs');
    btn.appendChild(arr); btn.appendChild(mk('span', 'aj-ht', title)); btn.appendChild(sum);
    btn.addEventListener('click', function () { secToggle(key); });
    h.appendChild(btn); sec.appendChild(h);
    var body = mk('div', 'aj-body', null, { id: domId + 'B' });
    sec.appendChild(body);
    secs[key] = { sec: sec, btn: btn, arr: arr, sum: sum, body: body };
    secApply(key);
    return secs[key];
  }
  function setSum(key, t) { if (secs[key]) secs[key].sum.textContent = t ? '· ' + t : ''; }
  function openDecks() { try { if (root.tylDK && root.tylDK.open) { close('nofocus'); root.tylDK.open(); } } catch (e) { /* ignoré */ } }
  function goFiche(secId) { close(true); try { if (H && H.goSec) H.goSec(secId); } catch (e) { /* ignoré */ } }
  function nbDecks() { try { return root.tylDK && root.tylDK.nb ? root.tylDK.nb() : (deck() ? 1 : 0); } catch (e) { return 0; } }

  /* ---------------- construction (une fois) ---------------- */
  function build() {
    if (ov) return;
    ov = mk('div', 'aj-ov', null, { id: 'ajOv', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Aujourd\'hui', tabindex: '-1' });
    ov.hidden = true;
    var top = mk('div', 'aj-top'), tt = mk('div', 'aj-tt');
    tt.appendChild(mk('h2', 'aj-title', 'Aujourd\'hui', { id: 'ajTitle' }));
    host.who = mk('p', 'aj-who', '', { id: 'ajWho' }); tt.appendChild(host.who);
    top.appendChild(tt);
    host.srch = mk('button', 'btn aj-b', null, { type: 'button', id: 'ajSrch', 'aria-label': 'Chercher un sort, une règle ou un objet' });
    host.srch.appendChild(mk('span', null, '🔍', { 'aria-hidden': 'true' }));
    host.srch.hidden = true;
    host.srch.addEventListener('click', function () { if (root.tylRech && root.tylRech.open) root.tylRech.open(host.srch); });
    top.appendChild(host.srch);
    host.close = mk('button', 'btn aj-b aj-close', null, { type: 'button', id: 'ajClose', 'aria-label': 'Fermer Aujourd\'hui et revenir à mon écran habituel' });
    host.close.appendChild(mk('span', null, '✕', { 'aria-hidden': 'true' })); host.close.appendChild(mk('span', 'aj-closel', ' Mon écran'));
    host.close.addEventListener('click', function () { close(true); });
    top.appendChild(host.close);
    ov.appendChild(top);

    var main = mk('div', 'aj-main');
    host.next = null;
    var sPv = mkSec('pv', 'ajPvSec', 'Points de vie');
    host.pv = mk('div', 'tylpv aj-pvhost', null, { id: 'ajPv' });
    sPv.body.appendChild(host.pv);
    main.appendChild(sPv.sec);

    var sSl = mkSec('sorts', 'ajSlots', 'Sorts');
    host.slots = sSl.sec;
    host.cast = mk('ul', 'aj-castl', null, { id: 'ajCast' }); sSl.body.appendChild(host.cast);
    host.slotsList = mk('ul', 'aj-lvls'); sSl.body.appendChild(host.slotsList);
    host.slotsNone = mk('p', 'aj-note', 'Pas encore d\'emplacements à ce niveau.'); host.slotsNone.hidden = true; sSl.body.appendChild(host.slotsNone);
    host.deckCards = mk('button', 'btn aj-b2 aj-wide', 'Mon deck de cartes', { type: 'button', id: 'ajDeckCards' });
    host.deckCards.hidden = true;
    host.deckCards.addEventListener('click', openDecks);
    sSl.body.appendChild(host.deckCards);
    main.appendChild(sSl.sec);

    var sCo = mkSec('conds', 'ajConds', 'États actifs');
    host.conds = sCo.sec;
    host.condsList = mk('ul', 'aj-conds'); sCo.body.appendChild(host.condsList);
    main.appendChild(sCo.sec);

    var sDk = mkSec('deck', 'ajDeck', 'Deck actif');
    host.deck = sDk.sec;
    host.deckTxt = mk('p', 'aj-deck'); sDk.body.appendChild(host.deckTxt);
    host.deckBtn = mk('button', 'btn aj-b2', 'Ouvrir mes decks', { type: 'button', id: 'ajDeckOpen' });
    host.deckBtn.addEventListener('click', openDecks);
    sDk.body.appendChild(host.deckBtn);
    main.appendChild(sDk.sec);

    var sSt = mkSec('stats', 'ajStats', 'Caractéristiques');
    host.statsList = mk('ul', 'aj-abs'); sSt.body.appendChild(host.statsList);
    main.appendChild(sSt.sec);

    var sNo = mkSec('notes', 'ajNotes', 'Notes');
    host.notesList = mk('ul', 'aj-notes'); sNo.body.appendChild(host.notesList);
    host.notesNone = mk('p', 'aj-note', 'Aucune note pour l\'instant.'); host.notesNone.hidden = true; sNo.body.appendChild(host.notesNone);
    host.notesGo = mk('button', 'btn aj-b2 aj-wide', 'Ouvrir dans la fiche', { type: 'button', id: 'ajNotesGo' });
    host.notesGo.addEventListener('click', function () { goFiche('pvNotesBox'); });
    sNo.body.appendChild(mk('p', 'aj-note', 'Lecture seule ici : pour écrire ou modifier une note, ouvre-la dans la fiche.'));
    sNo.body.appendChild(host.notesGo);
    main.appendChild(sNo.sec);

    var sBg = mkSec('bag', 'ajBag', 'Sac');
    host.bagList = mk('ul', 'aj-bag'); sBg.body.appendChild(host.bagList);
    host.bagNone = mk('p', 'aj-note', 'Rien dans ton sac pour l\'instant.'); host.bagNone.hidden = true; sBg.body.appendChild(host.bagNone);
    host.bagGo = mk('button', 'btn aj-b2 aj-wide', 'Ouvrir dans la fiche', { type: 'button', id: 'ajBagGo' });
    host.bagGo.addEventListener('click', function () { goFiche('pvShEq'); });
    sBg.body.appendChild(mk('p', 'aj-note', 'Lecture seule ici : pour ajouter ou retirer un objet, ouvre l\'équipement dans la fiche.'));
    sBg.body.appendChild(host.bagGo);
    main.appendChild(sBg.sec);

    var foot = mk('div', 'aj-foot');
    var lab = mk('label', 'aj-pref', null, { 'for': 'ajPref' });
    host.pref = mk('input', null, null, { type: 'checkbox', id: 'ajPref' });
    host.pref.addEventListener('change', function () { lsSet(host.pref.checked); });
    lab.appendChild(host.pref); lab.appendChild(mk('span', null, 'Ouvrir cet écran au démarrage (sur cet appareil)'));
    foot.appendChild(lab);
    var old = mk('button', 'btn aj-b2', 'Voir mon écran habituel', { type: 'button', id: 'ajOld' });
    old.addEventListener('click', function () { close(true); });
    foot.appendChild(old);
    main.appendChild(foot);
    ov.appendChild(main);
    ov.addEventListener('keydown', onKey);
    doc.body.appendChild(ov);
  }

  /* ---------------- contenu ---------------- */
  function chip(text) { return mk('li', 'aj-chip', text); }
  function paintNext(d) {
    var main = ov.querySelector('.aj-main'), s;
    if (!d || !d.fight) {
      if (host.next && host.next.parentNode) host.next.parentNode.removeChild(host.next);
      host.next = null; delete secs.next; return;
    }
    if (!host.next) { s = mkSec('next', 'ajNext', 'Prochaine action', 'aj-nextbox'); host.next = s.sec; main.insertBefore(host.next, secs.pv.sec); }
    s = secs.next;
    clear(s.body);
    var line = 'Round ' + d.round + ' · ' + (d.myTurn ? (d.kid ? 'Ton compagnon joue : ' + d.who + ' !' : 'C\'est ton tour !') : 'Au tour de ' + d.who);
    setSum('next', line);
    s.body.appendChild(mk('p', 'aj-nextl' + (d.myTurn ? ' me' : ''), line));
    if (d.eco) {
      var ul = mk('ul', 'aj-conds');
      if (d.myTurn) { ul.appendChild(chip('Action : ' + (d.eco.a ? 'utilisée' : 'libre'))); ul.appendChild(chip('Action bonus : ' + (d.eco.b ? 'utilisée' : 'libre'))); }
      ul.appendChild(chip('Réaction : ' + (d.eco.r ? 'utilisée' : 'libre')));
      s.body.appendChild(ul);
    }
    var go = mk('button', 'btn primary aj-b2', d.myTurn ? 'Jouer mon tour' : 'Voir le combat', { type: 'button', id: 'ajGoPlay' });
    go.addEventListener('click', function () { close(true); try { if (H && H.goPlay) H.goPlay(); } catch (e) { /* ignoré */ } });
    s.body.appendChild(go);
  }
  /* un emplacement = un bouton portant les attributs de la fiche (data-tk, data-e, data-l, data-i) : le clic est traité par le gestionnaire UNIQUE de la fiche (app.js tkClick),
     qui dépense ou rend l'emplacement et l'enregistre (même écriture, même file, même rev). Ici : aucun calcul, aucune écriture. */
  function pips(kind, id, l, n, avail, what) {
    var wrap = mk('span', 'aj-pips', null, { role: 'group', 'aria-label': what }), i, on, b;
    for (i = 0; i < n; i++) {
      on = i < avail;
      b = mk('button', 'aj-pip' + (on ? ' on' : ''), on ? '●' : '○', { type: 'button', 'data-tk': kind, 'data-e': String(id), 'data-i': String(i), 'data-aj-k': kind + (l || '') + '-' + i,
        'aria-pressed': on ? 'true' : 'false', 'aria-label': what + ' ' + (i + 1) + (on ? ', disponible' : ', utilisé') });
      if (kind === 'sl') b.setAttribute('data-l', String(l));
      wrap.appendChild(b);
    }
    return wrap;
  }
  function paintCast(d) {
    clear(host.cast);
    var cs = (d && d.casters) || [];
    cs.forEach(function (z) {
      var li = mk('li', 'aj-cast', null, { 'data-cls': z.n });
      li.appendChild(mk('span', 'aj-cn', z.n + ' niv. ' + z.lv, { 'data-f': 'cls' }));
      function f(lbl, val, key, title) { var c = mk('span', 'aj-cf'); c.appendChild(mk('span', 'aj-cl', lbl)); c.appendChild(mk('b', 'aj-cv', val, title ? { 'data-f': key, title: title } : { 'data-f': key })); li.appendChild(c); }
      f('Caractéristique d\'incantation', z.k, 'ab', z.full);
      f('DD de sauvegarde des sorts', String(z.dc), 'dc');
      f('Bonus d\'attaque de sort', z.atk, 'atk');
      host.cast.appendChild(li);
    });
    host.cast.hidden = !cs.length;
  }
  function paintSlots(d) {
    var s = d && d.slots, any = !!s && (s.lv.length > 0 || !!s.pact), cs = (d && d.casters) || [];
    host.slots.hidden = !(any || cs.length);
    clear(host.slotsList);
    host.slotsNone.hidden = any || !cs.length;
    if (!any) return;
    s.lv.forEach(function (x) {
      var av = x.max - x.used, li = mk('li', 'aj-lvl', null, { 'data-l': String(x.l) });
      li.appendChild(mk('span', 'aj-lbl', 'Niveau ' + x.l));
      li.appendChild(pips('sl', d.id, x.l, x.max, av, 'Emplacement niv. ' + x.l));
      li.appendChild(mk('b', 'aj-n', av + ' / ' + x.max));
      li.appendChild(mk('span', 'aj-sr', ' disponibles'));
      host.slotsList.appendChild(li);
    });
    if (s.pact) {
      var pa = s.pact.n - s.pact.used, pl = mk('li', 'aj-lvl', null, { 'data-l': 'pacte' });
      pl.appendChild(mk('span', 'aj-lbl', 'Pacte (niveau ' + s.pact.lvl + ')'));
      pl.appendChild(pips('pa', d.id, '', s.pact.n, pa, 'Emplacement de pacte'));
      pl.appendChild(mk('b', 'aj-n', pa + ' / ' + s.pact.n));
      pl.appendChild(mk('span', 'aj-sr', ' disponibles'));
      host.slotsList.appendChild(pl);
    }
  }
  function paintConds(d) {
    clear(host.condsList);
    var list = (d && d.conds) || [];
    setSum('conds', list.length ? list.length + ' actif' + (list.length > 1 ? 's' : '') : 'aucun');
    if (!list.length) { host.condsList.appendChild(mk('li', 'aj-none', 'Aucun état actif.')); return; }
    list.forEach(function (c) {
      var t = c.k;
      if (c.n != null) t += c.n > 0 ? ' · ' + c.n + ' round' + (c.n > 1 ? 's' : '') : ' · terminé';
      host.condsList.appendChild(mk('li', 'aj-cond', t));
    });
  }
  function paintDeck() {
    var a = deck();
    host.deck.hidden = !a;
    if (!a) { setSum('deck', ''); return; }
    setSum('deck', a.nom);
    host.deckTxt.textContent = a.nom + ' · ' + a.n + ' sort' + (a.n > 1 ? 's' : '') + (a.todo ? ' · à appliquer sur ta fiche' : '');
  }
  function paintStats(d) {
    clear(host.statsList);
    ((d && d.ab) || []).forEach(function (a) {
      var li = mk('li', 'aj-ab', null, { 'data-k': a.k });
      li.appendChild(mk('span', 'aj-abl', a.l));
      li.appendChild(mk('b', 'aj-abm', a.m));
      li.appendChild(mk('span', 'aj-abv', String(a.v)));
      host.statsList.appendChild(li);
    });
  }
  function paintNotes(d) {
    clear(host.notesList);
    var list = (d && d.notes) || [];
    setSum('notes', list.length ? String(list.length) : '');
    host.notesNone.hidden = list.length > 0;
    list.forEach(function (n) {
      var li = mk('li', 'aj-note-i', null, { 'data-id': n.id });
      var hd = mk('div', 'aj-nh');
      hd.appendChild(mk('b', 'aj-nt', (n.pin ? '📌 ' : '') + (n.t || 'Sans titre')));
      if (n.c) hd.appendChild(mk('span', 'aj-nc', n.c));
      li.appendChild(hd);
      if (n.x) li.appendChild(mk('p', 'aj-ntx', n.x));
      host.notesList.appendChild(li);
    });
  }
  function paintBag(d) {
    clear(host.bagList);
    var lines = String((d && d.equip) || '').split(/\r?\n/).map(function (l) { return l.replace(/^\s+|\s+$/g, ''); }).filter(function (l) { return l; }).slice(0, 80);
    setSum('bag', lines.length ? String(lines.length) : '');
    host.bagNone.hidden = lines.length > 0;
    lines.forEach(function (l) { host.bagList.appendChild(mk('li', 'aj-bagl', l)); });
  }
  /* chaque section se rafraîchit SEULEMENT si ses propres données changent ; les en-têtes ne sont jamais refaits : l'état plié / déplié et le focus restent */
  function part(key, data, fn, force) {
    var sg = JSON.stringify(data);
    if (force || st.ssig[key] !== sg) { st.ssig[key] = sg; fn(); }
  }
  function paint(force) {
    if (!st.open || !ov) return;
    var d = info();
    if (!d) { close(true); return; }
    var ae = doc.activeElement, fid = ae && ae.id ? ae.id : '', fk = ae && ae.getAttribute ? ae.getAttribute('data-aj-k') || '' : '', inside = !!ae && ov.contains(ae);
    if (force) st.ssig = {};
    var sig = JSON.stringify([d.id, d.name, d.line, d.fight, d.round, d.myTurn, d.who, d.kid, d.eco, d.slots, d.conds, d.casters, d.ab, d.equip, d.notes, deck(), nbDecks(), !!(root.tylRech && root.tylRech.open)]);
    if (sig !== st.sig || force) {
      st.sig = sig;
      host.who.textContent = d.name + (d.line ? ' · ' + d.line : '');
      host.srch.hidden = !(root.tylRech && root.tylRech.open);
      part('next', [d.fight, d.round, d.myTurn, d.who, d.kid, d.eco], function () { paintNext(d); }, force);
      part('sorts', [d.id, d.slots, d.casters], function () { paintCast(d); paintSlots(d); }, force);
      part('deckbtn', nbDecks(), function () { host.deckCards.hidden = !(nbDecks() > 0); }, force);
      part('conds', d.conds, function () { paintConds(d); }, force);
      part('deck', deck(), function () { paintDeck(); }, force);
      part('stats', d.ab, function () { paintStats(d); }, force);
      part('notes', d.notes, function () { paintNotes(d); }, force);
      part('bag', d.equip, function () { paintBag(d); }, force);
      if (inside && ae && !ov.contains(ae)) {   /* l'élément qui avait le focus a été refait : on le retrouve (même emplacement, même bouton) */
        var t = null, all, i;
        if (fk) { all = ov.querySelectorAll('[data-aj-k]'); for (i = 0; i < all.length; i++) if (all[i].getAttribute('data-aj-k') === fk) t = all[i]; }
        else if (fid) t = doc.getElementById(fid);
        try { if (t) t.focus(); } catch (e) { /* ignoré */ }
      }
    }
    host.pref.checked = lsGet();
  }

  /* ---------------- ouverture / fermeture ---------------- */
  function focusables() {
    return Array.prototype.filter.call(ov.querySelectorAll('button, input, select, textarea, a[href]'), function (e) { return !e.disabled && !e.hidden && e.offsetWidth > 0 && !e.closest('[hidden]'); });
  }
  function onKey(ev) {
    if (ev.key === 'Escape') {
      var t = ev.target;
      if (t && t.classList && t.classList.contains('tylpv-in') && t.value) { t.value = ''; ev.preventDefault(); return; }
      ev.preventDefault(); ev.stopPropagation(); close(true); return;
    }
    if (ev.key !== 'Tab') return;
    var l = focusables(), i;
    if (!l.length) { ev.preventDefault(); return; }
    i = l.indexOf(doc.activeElement);
    if (ev.shiftKey && i <= 0) { ev.preventDefault(); l[l.length - 1].focus(); }
    else if (!ev.shiftKey && (i === l.length - 1 || i < 0)) { ev.preventDefault(); l[0].focus(); }
  }
  /* la recherche ouverte par-dessus défait SA propre entrée : tant que l'état d'historique est encore celui d'Aujourd'hui, ce Retour n'est pas pour nous */
  function onPop() { if (!st.open) return; if (root.history && root.history.state && root.history.state.tylAuj) return; st.pushed = false; close(false); }
  function open(opener, auto) {
    if (!cfgOn() || !H || st.open) return;
    var d = info();
    if (!d) return;
    build();
    st.open = true; st.opener = opener || doc.activeElement; st.sig = '';
    ov.hidden = false;
    doc.documentElement.classList.add('aj-lock');
    if (root.tylPV && root.tylPV.attach) root.tylPV.attach(host.pv);
    paint(true);
    if (root.history && root.history.pushState) { try { root.history.pushState({ tylAuj: 1 }, ''); st.pushed = true; } catch (e) { st.pushed = false; } }
    root.addEventListener('popstate', onPop);
    st.timer = root.setInterval(function () { paint(false); }, TICK);
    try { host.close.focus(); } catch (e2) { /* ignoré */ }
  }
  /* viaUi : fermeture voulue par la joueuse (bouton, Échap) ou par une navigation ; défait l'entrée d'historique poussée */
  function close(viaUi) {
    if (!st.open) return;
    st.open = false;
    root.clearInterval(st.timer); st.timer = 0;
    root.removeEventListener('popstate', onPop);
    if (ov) ov.hidden = true;
    doc.documentElement.classList.remove('aj-lock');
    if (root.tylPV && root.tylPV.detach) root.tylPV.detach();
    if (st.pushed && viaUi) {
      try {
        if (root.history.state && root.history.state.tylAuj) root.history.back();
        else root.setTimeout(function () { try { if (root.history.state && root.history.state.tylAuj && !st.open) root.history.back(); } catch (e0) { /* ignoré */ } }, 150);   /* la recherche ouverte par-dessus défait d'abord sa propre entrée */
      } catch (e) { /* ignoré */ }
    }
    st.pushed = false;
    var o = st.opener; st.opener = null;
    try { if (viaUi !== 'nofocus' && o && o.focus && !o.hidden && o.offsetWidth > 0) o.focus(); } catch (e2) { /* ignoré */ }
  }

  /* ---------------- bouton d'en-tête et démarrage ---------------- */
  function sync() {
    var b = $('pvAujBtn');
    if (!b || !H) return;
    var ok = cfgOn() && H.role() === 'joueur' && !!H.entry();
    b.hidden = !ok;
    if (!b.getAttribute('data-w')) { b.setAttribute('data-w', '1'); b.addEventListener('click', function () { if (st.open) close(true); else open(b, false); }); }
    if (!ok && st.open) close(true);
    if (ok && !st.started) { st.started = true; if (lsGet()) open(b, true); }
    if (st.open) paint(false);
  }

  api.bind = function (h) { H = h; };
  api.sync = sync;
  api.paint = function () { paint(false); };
  api.open = function () { open($('pvAujBtn'), false); };
  api.close = function () { close(true); };
  api.isOpen = function () { return st.open; };

  if (root) root.tylAuj = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : null);
