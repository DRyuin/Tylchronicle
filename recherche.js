/* recherche.js : recherche globale (lot 11B). ES5. Un seul champ (loupe) pour les sorts, les règles, les objets et, pour le MJ SEULEMENT, les monstres.
   Titre d'abord : toute correspondance de titre passe avant toute correspondance dans le texte. Accents, majuscules et apostrophes ignorés.
   Index : construit une fois par type, PARESSEUSEMENT (à la première recherche, jamais au démarrage), reconstruit seulement si la source a changé (sig).
   Ce qui est indexé : titres, nom anglais, type/niveau/rareté ; le TEXTE des règles seulement. Jamais : descriptions d'objets protégées (MI[].x), secrets du MJ,
   bestiaire chez une joueuse (l'index des monstres n'est même pas construit), règles réservées au MJ ou masquées (le filtre est fait par app.js, côté source).
   « 1 tap + saisie + 1 tap » : la loupe ouvre la fenêtre, le champ a déjà le focus, un résultat mène à l'élément (tylRech.bind({go}) : app.js ouvre le bon écran).
   Masquable : TYL_CONFIG.recherche = false. Tout texte entre par textContent (jamais innerHTML). Branché par app.js avec tylRech.bind({...}). */
(function (root) {
  'use strict';

  var api = {};
  var H = null, doc = root && root.document;
  var KINDS = ['sort', 'regle', 'objet', 'monstre'];
  var LBL = { sort: 'Sorts', regle: 'Règles', objet: 'Objets', monstre: 'Monstres' };
  var ONE = { sort: 'Sort', regle: 'Règle', objet: 'Objet', monstre: 'Monstre' };
  var PER = 10, MAXN = 40;
  var idx = {}, sigs = {}, builds = { sort: 0, regle: 0, objet: 0, monstre: 0 }, msBuild = 0;
  var st = { open: false, pushed: false, opener: null, res: [], sel: 0, q: '' };
  var ov = null, host = {};

  function cfgOn() { return !(root.TYL_CONFIG && root.TYL_CONFIG.recherche === false); }
  function $(id) { return doc ? doc.getElementById(id) : null; }
  function mk(tag, cls, text, attrs) {
    var e = doc.createElement(tag), k;
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    for (k in (attrs || {})) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    return e;
  }
  function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function aud() { try { return H && H.audience && H.audience() === 'mj' ? 'mj' : 'joueur'; } catch (e) { return 'joueur'; } }
  function kindsFor(a) { return a === 'mj' ? KINDS : KINDS.slice(0, 3); }

  /* minuscules, sans accents, apostrophes et ponctuation = espaces : « Attaque d’opportunité » = « attaque d'OPPORTUNITE » */
  function fold(s) {
    s = String(s == null ? '' : s).toLowerCase();
    try { s = s.normalize('NFD'); } catch (e) { /* ancien navigateur : on garde les accents */ }
    return s.replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').replace(/^ +| +$/g, '');
  }

  /* ---------------- index : par type, une fois, paresseux ---------------- */
  function sourceOf(kind, a) {
    if (!H) return [];
    if (kind === 'monstre') return a === 'mj' && H.monsters ? H.monsters() : [];   /* jamais pour une joueuse, même si app.js se trompait */
    if (kind === 'sort') return H.spells ? H.spells() : [];
    if (kind === 'regle') return H.rules ? H.rules(a === 'mj') : [];
    return H.items ? H.items(a === 'mj') : [];
  }
  function sigOf(kind, a) { var s = ''; try { s = H && H.sig ? H.sig(kind, a === 'mj') : ''; } catch (e) { s = ''; } return a + '|' + s; }
  function ensure(kind, a) {
    var sg = sigOf(kind, a);
    if (idx[kind] && sigs[kind] === sg) return idx[kind];
    var t0 = Date.now(), src = sourceOf(kind, a), out = [], i, r;
    for (i = 0; i < src.length; i++) {
      r = src[i];
      if (!r || r.t == null) continue;
      out.push({ id: String(r.id), t: String(r.t), m: r.m ? String(r.m) : '', ft: fold(r.t + ' ' + (r.a || '')), fm: fold(r.m || ''), fx: r.x ? fold(r.x) : '' });
    }
    idx[kind] = out; sigs[kind] = sg; builds[kind]++; msBuild += Date.now() - t0;
    return out;
  }
  function dropOthers(a) { if (a !== 'mj') { idx.monstre = null; sigs.monstre = ''; } }

  /* ---------------- recherche ---------------- */
  /* classement des titres : titre exact > mots entiers (en tête de titre d'abord) > début de titre > début de mot > contient ; titres courts d'abord */
  function score(e, toks, qj) {
    var i, ok = true, words, whole = true, ws;
    for (i = 0; i < toks.length; i++) if (e.ft.indexOf(toks[i]) < 0) { ok = false; break; }
    if (ok) {
      var s = 60;
      words = ' ' + e.ft + ' ';
      for (i = 0; i < toks.length; i++) if (words.indexOf(' ' + toks[i] + ' ') < 0) { whole = false; break; }
      ws = (' ' + e.ft).indexOf(' ' + toks[0]) >= 0;
      if (e.ft === qj) s = 100;
      else if (whole) s = e.ft.indexOf(toks[0] + ' ') === 0 || e.ft === toks[0] ? 93 : 85;
      else if (e.ft.indexOf(qj) === 0) s = 78;
      else if (ws) s = 70;
      return { s: s - Math.min(9, e.ft.length / 20), hit: 'titre' };
    }
    var hay = e.ft + ' ' + e.fm + ' ' + e.fx;
    for (i = 0; i < toks.length; i++) if (hay.indexOf(toks[i]) < 0) return null;
    return { s: 20, hit: 'texte' };
  }
  function query(q) {
    var a = aud(), f = fold(q), toks = f ? f.split(' ') : [], res = [], k, list, i, sc, ks = kindsFor(a);
    dropOthers(a);
    if (!toks.length) return [];
    for (k = 0; k < ks.length; k++) {
      list = ensure(ks[k], a);
      for (i = 0; i < list.length; i++) { sc = score(list[i], toks, f); if (sc) res.push({ kind: ks[k], e: list[i], s: sc.s, hit: sc.hit, ko: k }); }
    }
    res.sort(function (x, y) { return (x.hit === y.hit ? 0 : x.hit === 'titre' ? -1 : 1) || (y.s - x.s) || (x.ko - y.ko) || (x.e.t < y.e.t ? -1 : x.e.t > y.e.t ? 1 : 0); });
    return res;
  }
  /* mise en groupes : d'abord les titres (par type, le type du meilleur résultat en premier), puis « Dans le texte » */
  function layout(res) {
    var tit = [], txt = [], per = {}, out = [], order = [], i, r, g, n = 0;
    for (i = 0; i < res.length; i++) { r = res[i]; if (r.hit === 'titre') { if (!per[r.kind]) { per[r.kind] = []; order.push(r.kind); } per[r.kind].push(r); } else txt.push(r); }
    order.forEach(function (k) { g = per[k].slice(0, PER); g.more = per[k].length - g.length; tit.push({ label: LBL[k], rows: g, more: g.more }); n += g.length; });
    if (txt.length) { g = txt.slice(0, Math.max(PER, Math.min(PER * 2, MAXN - n))); tit.push({ label: 'Dans le texte', rows: g, more: txt.length - g.length, withKind: true }); }
    out = tit;
    return out;
  }

  /* ---------------- fenêtre ---------------- */
  function build() {
    if (ov) return;
    ov = mk('div', 'rc-ov', null, { id: 'rcOv', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Recherche', tabindex: '-1' });
    ov.hidden = true;
    var top = mk('div', 'rc-top');
    host.in = mk('input', 'rc-in', null, { id: 'rcIn', type: 'search', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'rcList', 'aria-autocomplete': 'list', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Chercher', enterkeyhint: 'go' });
    host.in.addEventListener('input', function () { st.q = host.in.value; run(); });
    top.appendChild(host.in);
    host.x = mk('button', 'btn rc-x', null, { type: 'button', id: 'rcClose', 'aria-label': 'Fermer la recherche' });
    host.x.appendChild(mk('span', null, '✕', { 'aria-hidden': 'true' }));
    host.x.addEventListener('click', function () { close(true); });
    top.appendChild(host.x);
    ov.appendChild(top);
    host.st = mk('p', 'rc-st', '', { id: 'rcSt', role: 'status', 'aria-live': 'polite' });
    ov.appendChild(host.st);
    host.list = mk('ul', 'rc-list', null, { id: 'rcList', role: 'listbox', 'aria-label': 'Résultats' });
    host.list.addEventListener('click', function (ev) { var o = ev.target && ev.target.closest ? ev.target.closest('.rc-opt') : null; if (o) choose(o); });
    ov.appendChild(host.list);
    ov.addEventListener('keydown', onKey);
    doc.body.appendChild(ov);
  }
  function hint() {
    return aud() === 'mj' ? 'Tape le nom d\'un sort, d\'un objet, d\'une règle ou d\'un monstre. Accents et majuscules sont ignorés.' : 'Tape le nom d\'un sort, d\'une règle ou d\'un de tes objets magiques. Accents et majuscules sont ignorés.';
  }
  function run() {
    var q = st.q, res = query(q), groups, n = 0, oi = 0;
    clear(host.list);
    st.res = []; st.sel = 0;
    if (!fold(q)) { host.st.textContent = hint(); host.in.setAttribute('aria-expanded', 'false'); host.in.removeAttribute('aria-activedescendant'); return; }
    groups = layout(res);
    groups.forEach(function (g) {
      var h = mk('li', 'rc-grp', g.label, { role: 'presentation' });
      host.list.appendChild(h);
      g.rows.forEach(function (r) {
        var li = mk('li', 'rc-opt', null, { role: 'option', id: 'rc-o-' + oi, 'data-kind': r.kind, 'data-id': r.e.id, 'data-hit': r.hit, 'aria-selected': 'false' });
        li.appendChild(mk('span', 'rc-t', r.e.t));
        li.appendChild(mk('span', 'rc-m', (g.withKind ? ONE[r.kind] + (r.e.m ? ' · ' : '') : '') + r.e.m));
        host.list.appendChild(li); st.res.push(li); oi++; n++;
      });
      if (g.more > 0) host.list.appendChild(mk('li', 'rc-more', '+ ' + g.more + ' autre' + (g.more > 1 ? 's' : '') + ' : précise ta recherche.', { role: 'presentation' }));
    });
    host.st.textContent = n ? n + ' résultat' + (n > 1 ? 's' : '') + (res.length > n ? ' affichés sur ' + res.length : '') : 'Rien trouvé. Essaie un autre mot, sans accent si besoin.';
    host.in.setAttribute('aria-expanded', n ? 'true' : 'false');
    select(0, false);
  }
  function select(i, scroll) {
    var n = st.res.length, j;
    if (!n) return;
    st.sel = Math.max(0, Math.min(n - 1, i));
    for (j = 0; j < n; j++) st.res[j].setAttribute('aria-selected', j === st.sel ? 'true' : 'false');
    host.in.setAttribute('aria-activedescendant', st.res[st.sel].id);
    if (scroll) { try { st.res[st.sel].scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignoré */ } }
  }
  function choose(li) {
    var kind = li.getAttribute('data-kind'), id = li.getAttribute('data-id');
    close(true, true);
    try { if (H && H.go) H.go(kind, id); } catch (e) { /* ignoré */ }
  }
  function focusables() { return Array.prototype.filter.call(ov.querySelectorAll('button, input'), function (e) { return !e.disabled && !e.hidden && e.offsetWidth > 0; }); }
  function onKey(ev) {
    var k = ev.key;
    if (k === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(true); return; }
    if (k === 'ArrowDown') { ev.preventDefault(); select(st.sel + 1, true); return; }
    if (k === 'ArrowUp') { ev.preventDefault(); select(st.sel - 1, true); return; }
    if (k === 'Enter' && ev.target === host.in) { ev.preventDefault(); if (st.res[st.sel]) choose(st.res[st.sel]); return; }
    if (k === 'Tab') {
      var l = focusables(), i = l.indexOf(doc.activeElement);
      if (!l.length) { ev.preventDefault(); return; }
      if (ev.shiftKey && i <= 0) { ev.preventDefault(); l[l.length - 1].focus(); }
      else if (!ev.shiftKey && (i === l.length - 1 || i < 0)) { ev.preventDefault(); l[0].focus(); }
    }
  }
  function onPop() { if (st.open) { st.pushed = false; close(false); } }
  function open(opener) {
    if (!cfgOn() || !H || st.open) return;
    build();
    st.open = true; st.opener = opener || doc.activeElement; st.q = ''; host.in.value = '';
    ov.hidden = false; doc.documentElement.classList.add('rc-lock');
    run();
    if (root.history && root.history.pushState) { try { root.history.pushState({ tylRech: 1 }, ''); st.pushed = true; } catch (e) { st.pushed = false; } }
    root.addEventListener('popstate', onPop);
    try { host.in.focus(); } catch (e2) { /* ignoré */ }
  }
  /* viaUi : voulue par la joueuse (bouton, Échap, choix) ; défait l'entrée d'historique. noFocus : on part vers un autre écran, le focus ne revient pas à la loupe */
  function close(viaUi, noFocus) {
    if (!st.open) return;
    st.open = false;
    root.removeEventListener('popstate', onPop);
    ov.hidden = true; doc.documentElement.classList.remove('rc-lock');
    if (st.pushed && viaUi) { try { if (root.history.state && root.history.state.tylRech) root.history.back(); } catch (e) { /* ignoré */ } }
    st.pushed = false;
    var o = st.opener; st.opener = null;
    if (!noFocus) { try { if (o && o.focus && o.offsetWidth > 0) o.focus(); } catch (e2) { /* ignoré */ } }
  }

  /* ---------------- boutons ---------------- */
  function sync() {
    var on = cfgOn(), ids = ['pvSrchBtn', 'srchBtn'], i, b;
    for (i = 0; i < ids.length; i++) {
      b = $(ids[i]);
      if (!b) continue;
      b.hidden = !on;
      if (on && !b.getAttribute('data-w')) { b.setAttribute('data-w', '1'); (function (btn) { btn.addEventListener('click', function () { open(btn); }); })(b); }
    }
  }

  api.bind = function (h) { H = h; };
  api.sync = sync;
  api.open = function (opener) { open(opener); };
  api.close = function () { close(true); };
  api.isOpen = function () { return st.open; };
  api.fold = fold;
  api._stats = function () { return { builds: { sort: builds.sort, regle: builds.regle, objet: builds.objet, monstre: builds.monstre }, ms: msBuild, mjIndex: !!idx.monstre }; };

  if (root) { root.tylRech = api; if (doc) sync(); }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : null);
