/* aujourdhui.js : écran joueuse « Aujourd'hui » (lot 11A). ES5. Un seul écran, ouvert en 1 tap depuis l'en-tête, qui réunit d'un coup d'œil :
   PV actuels / max (le MÊME bloc que le lot 7 : pv-fiche.js, monté ici par tylPV.attach, aucun code de PV dupliqué), emplacements de sorts,
   états actifs, deck actif et, SEULEMENT si un combat est en cours, la prochaine action. Rien n'est inventé : sans combat, pas de bloc.
   Choix prudent : l'ancien écran n'est pas touché ; « Aujourd'hui » est une fenêtre par-dessus (bouton en premier dans l'en-tête, Échap / Retour / bouton la ferment).
   Il ne devient l'écran d'ouverture que si la joueuse le décide : case « Ouvrir au démarrage » (localStorage 'tyl-aujourdhui-open', cet appareil seulement).
   Masquable : TYL_CONFIG.aujourdhui = false. Tout texte entre par textContent (jamais innerHTML). Branché par app.js avec tylAuj.bind({...}). */
(function (root) {
  'use strict';

  var api = {};
  var H = null, doc = root && root.document;
  var LS = 'tyl-aujourdhui-open', TICK = 1500;
  var st = { open: false, pushed: false, opener: null, sig: '', timer: 0, started: false };
  var ov = null, host = {};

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
    host.pv = mk('section', 'box tylpv aj-box', null, { id: 'ajPv', 'aria-label': 'Mes points de vie' });
    main.appendChild(host.pv);
    host.slots = mk('section', 'aj-box', null, { id: 'ajSlots', 'aria-labelledby': 'ajSlotsH' });
    host.slots.appendChild(mk('h3', null, 'Emplacements de sorts', { id: 'ajSlotsH' }));
    host.slotsList = mk('ul', 'aj-lvls'); host.slots.appendChild(host.slotsList);
    host.slotsNote = mk('p', 'aj-note', 'Pour en dépenser ou en rendre, ouvre « Jouer » (mes ressources).');
    host.slots.appendChild(host.slotsNote);
    main.appendChild(host.slots);
    host.conds = mk('section', 'aj-box', null, { id: 'ajConds', 'aria-labelledby': 'ajCondsH' });
    host.conds.appendChild(mk('h3', null, 'États actifs', { id: 'ajCondsH' }));
    host.condsList = mk('ul', 'aj-conds'); host.conds.appendChild(host.condsList);
    main.appendChild(host.conds);
    host.deck = mk('section', 'aj-box', null, { id: 'ajDeck', 'aria-labelledby': 'ajDeckH' });
    host.deck.appendChild(mk('h3', null, 'Deck actif', { id: 'ajDeckH' }));
    host.deckTxt = mk('p', 'aj-deck'); host.deck.appendChild(host.deckTxt);
    host.deckBtn = mk('button', 'btn aj-b2', 'Ouvrir mes decks', { type: 'button', id: 'ajDeckOpen' });
    host.deckBtn.addEventListener('click', function () { try { if (root.tylDK && root.tylDK.open) { close('nofocus'); root.tylDK.open(); } } catch (e) { /* ignoré */ } });
    host.deck.appendChild(host.deckBtn);
    main.appendChild(host.deck);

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
    var main = ov.querySelector('.aj-main');
    if (!d || !d.fight) { if (host.next && host.next.parentNode) host.next.parentNode.removeChild(host.next); host.next = null; return; }
    if (!host.next) { host.next = mk('section', 'aj-box aj-nextbox', null, { id: 'ajNext', 'aria-labelledby': 'ajNextH' }); main.insertBefore(host.next, host.pv); }
    clear(host.next);
    host.next.appendChild(mk('h3', null, 'Prochaine action', { id: 'ajNextH' }));
    var line = 'Round ' + d.round + ' · ' + (d.myTurn ? (d.kid ? 'Ton compagnon joue : ' + d.who + ' !' : 'C\'est ton tour !') : 'Au tour de ' + d.who);
    host.next.appendChild(mk('p', 'aj-nextl' + (d.myTurn ? ' me' : ''), line));
    if (d.eco) {
      var ul = mk('ul', 'aj-conds');
      if (d.myTurn) { ul.appendChild(chip('Action : ' + (d.eco.a ? 'utilisée' : 'libre'))); ul.appendChild(chip('Action bonus : ' + (d.eco.b ? 'utilisée' : 'libre'))); }
      ul.appendChild(chip('Réaction : ' + (d.eco.r ? 'utilisée' : 'libre')));
      host.next.appendChild(ul);
    }
    var go = mk('button', 'btn primary aj-b2', d.myTurn ? 'Jouer mon tour' : 'Voir le combat', { type: 'button', id: 'ajGoPlay' });
    go.addEventListener('click', function () { close(true); try { if (H && H.goPlay) H.goPlay(); } catch (e) { /* ignoré */ } });
    host.next.appendChild(go);
  }
  function paintSlots(d) {
    var s = d && d.slots, any = !!s && (s.lv.length > 0 || !!s.pact);
    host.slots.hidden = !any;
    clear(host.slotsList);
    if (!any) return;
    s.lv.forEach(function (x) {
      var av = x.max - x.used, pips = '', i, li = mk('li', 'aj-lvl', null, { 'data-l': String(x.l) });
      for (i = 0; i < x.max; i++) pips += i < av ? '●' : '○';
      li.appendChild(mk('span', 'aj-lbl', 'Niveau ' + x.l));
      li.appendChild(mk('span', 'aj-pips', pips, { 'aria-hidden': 'true' }));
      li.appendChild(mk('b', 'aj-n', av + ' / ' + x.max));
      li.appendChild(mk('span', 'aj-sr', ' disponibles'));
      host.slotsList.appendChild(li);
    });
    if (s.pact) {
      var pa = s.pact.n - s.pact.used, pp = '', j, pl = mk('li', 'aj-lvl', null, { 'data-l': 'pacte' });
      for (j = 0; j < s.pact.n; j++) pp += j < pa ? '●' : '○';
      pl.appendChild(mk('span', 'aj-lbl', 'Pacte (niveau ' + s.pact.lvl + ')'));
      pl.appendChild(mk('span', 'aj-pips', pp, { 'aria-hidden': 'true' }));
      pl.appendChild(mk('b', 'aj-n', pa + ' / ' + s.pact.n));
      pl.appendChild(mk('span', 'aj-sr', ' disponibles'));
      host.slotsList.appendChild(pl);
    }
  }
  function paintConds(d) {
    clear(host.condsList);
    var list = (d && d.conds) || [];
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
    if (!a) return;
    host.deckTxt.textContent = a.nom + ' · ' + a.n + ' sort' + (a.n > 1 ? 's' : '') + (a.todo ? ' · à appliquer sur ta fiche' : '');
  }
  function paint(force) {
    if (!st.open || !ov) return;
    var d = info();
    if (!d) { close(true); return; }
    var sig = JSON.stringify([d.name, d.line, d.fight, d.round, d.myTurn, d.who, d.kid, d.eco, d.slots, d.conds, deck(), !!(root.tylRech && root.tylRech.open)]);
    if (sig !== st.sig || force) {
      st.sig = sig;
      host.who.textContent = d.name + (d.line ? ' · ' + d.line : '');
      host.srch.hidden = !(root.tylRech && root.tylRech.open);
      paintNext(d); paintSlots(d); paintConds(d); paintDeck();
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
