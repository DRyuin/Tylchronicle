/* pv-fiche.js : PV actuels / max / temporaires de la joueuse HORS combat, et recopie combat -> fiche côté MJ (lot 7). ES5.
   Modèle pur : pv-modele.js (window.tylPVm). Spec : tasks/spec-pv.md.
   - Joueuse : bloc « Mes points de vie » dans l'onglet Jouer (#tylPvA) et Ma fiche (#tylPvB). Écrit UNIQUEMENT library/<son pid> par
     update({hpc, hpt}) (fusion en base : jamais la fiche entière). Pendant un combat actif : lecture seule, « En combat : utilise Mon combat ».
   - MJ : à chaque sauvegarde du combat, recopie les PV des PJ présents dans leur fiche (mirror) ; sortie = écriture immédiate.
   Branché par app.js avec window.tylPV.bind({...}). Aucun texte injecté sans esc(). */
(function (root) {
  'use strict';

  var api = {};
  var M = root && root.tylPVm || (typeof require === 'function' ? require('./pv-modele.js') : null);
  var H = null;
  var DEB = 500, DEB_MJ = 400, RETRY = 3000, GRACE = 1200, MAX_TRY = 10, MAX_TRY_MJ = 5;
  var DELTAS = [-10, -5, -1, 1, 5, 10], TDELTAS = [-5, -1, 1, 5];

  var st = { done: false, loc: null, timer: 0, busy: false, retry: 0, tries: 0, grace: 0, graceT: 0, msg: '', err: false, confirm: false, confT: 0, id: '' };
  var boxes = { A: null, B: null, C: null }, modes = { A: '', B: '', C: '' };   /* C = écran « Aujourd'hui » (lot 11A) : même bloc, monté par aujourdhui.js via attach() */
  var mem = {}, pend = {}, mjT = {}, mjBusy = {}, inflight = {};

  function esc(s) { return H && H.esc ? H.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function now() { return Date.now(); }
  function doc() { return typeof document !== 'undefined' ? document : null; }
  function libMap() { var o = {}, l = H && H.lib ? H.lib() : []; for (var i = 0; i < l.length; i++) o[l[i].id] = l[i]; return o; }

  /* ---------------- joueuse ---------------- */
  function entry() { return H && H.role() === 'joueur' ? H.entry() : null; }
  function inCombat(e) { return !!e && M.inCombat(H.S(), e.id); }
  function view(e) {
    var base = M.of(e), v = st.loc && st.id === e.id ? st.loc : base;
    return { hp: Math.min(v.hp, base.max), temp: v.temp, max: base.max };
  }
  function say(msg, err) { st.msg = msg; st.err = !!err; }

  function setLoc(e, v, msg) {
    st.loc = { hp: v.hp, temp: v.temp, max: v.max }; st.id = e.id; st.grace = 0; st.done = false;
    say(msg || 'Enregistrement…', false);
    clearTimeout(st.timer); st.timer = setTimeout(function () { st.timer = 0; flush(); }, DEB);
    paint();
  }
  /* abandon d'une modification en attente (combat commencé, trop d'échecs) : plus aucun envoi, plus de nouvel essai */
  function abandon(msg) {
    clearTimeout(st.timer); clearTimeout(st.retry); clearTimeout(st.graceT);
    st.timer = 0; st.retry = 0; st.tries = 0; st.loc = null; st.grace = 0; st.confirm = false; say(msg, true); paint();
  }
  function flush() {
    var e = entry();
    if (!e || !st.loc || st.id !== e.id) { st.loc = null; paint(); return; }
    if (inCombat(e)) { abandon('Combat commencé : modification non enregistrée'); return; }
    if (st.busy) return;
    var snap = { hp: st.loc.hp, temp: st.loc.temp, max: st.loc.max }, p = M.patch(e, snap);
    if (!p) { st.loc = null; st.tries = 0; say('Enregistré', false); paint(); return; }
    st.busy = true; say('Enregistrement…', false); paint();
    var pr;
    try { pr = H.write(e.id, p); } catch (x) { pr = Promise.reject(x); }
    Promise.resolve(pr).then(function () {
      st.busy = false; st.tries = 0;
      if (st.loc && M.same(st.loc, snap) && !st.timer) { st.done = true; say('Enregistré', false); st.grace = now() + GRACE; clearTimeout(st.graceT); st.graceT = setTimeout(paint, GRACE + 50); }
      else if (st.loc && !st.timer) flush();
      paint();
    }, function (err) {
      st.busy = false;
      if (err && err.code === 'invalid_argument') { say('Enregistrement refusé : tu es en lecture seule.', true); st.loc = null; }
      else if (++st.tries >= MAX_TRY) { abandon('Non enregistré après plusieurs essais : vérifie ta connexion et recommence.'); return; }
      else { say('Non enregistré, nouvel essai…', true); clearTimeout(st.retry); st.retry = setTimeout(function () { st.retry = 0; flush(); }, RETRY); }
      paint();
    });
  }

  function skeleton(kind, combat) {
    var h = '<h2>Mes points de vie</h2>';
    if (combat) return h + '<p class="tylpv-comb">En combat : utilise Mon combat</p><div class="tylpv-val"><b class="tylpv-hp"></b><span class="tylpv-tmp"></span></div><div class="hpbar tylpv-bar" role="img"><i></i></div><p class="tylpv-st" role="status" aria-live="polite"></p>';
    h += '<div class="tylpv-val" aria-live="polite"><b class="tylpv-hp"></b><span class="tylpv-tmp"></span><span class="tylpv-zero" hidden>À 0 PV</span></div><div class="hpbar tylpv-bar" role="img"><i></i></div>';
    h += '<div class="tylpv-row" role="group" aria-label="Modifier mes PV actuels">' + DELTAS.map(function (n) {
      return '<button type="button" class="btn tylpv-b" data-pvd="' + (n > 0 ? '+' : '') + n + '" aria-label="' + (n < 0 ? 'Retirer ' + (-n) : 'Ajouter ' + n) + ' PV">' + (n < 0 ? '−' + (-n) : '+' + n) + '</button>';
    }).join('') + '</div>';
    h += '<div class="tylpv-row"><input type="text" inputmode="text" class="tylpv-in" data-k="hp" aria-label="PV actuels : une valeur, ou +3 / -3" placeholder="12, +3 ou -3" autocomplete="off"><button type="button" class="btn tylpv-apply" data-k="hp">Appliquer</button></div>';
    h += '<p class="tylpv-lbl">PV temporaires : <b class="tylpv-t">0</b> (à part : ils ne soignent pas)</p><div class="tylpv-row" role="group" aria-label="Modifier mes PV temporaires">' + TDELTAS.map(function (n) {
      return '<button type="button" class="btn tylpv-b" data-pvtmp="' + (n > 0 ? '+' : '') + n + '" aria-label="' + (n < 0 ? 'Retirer ' + (-n) : 'Ajouter ' + n) + ' PV temporaire' + (Math.abs(n) > 1 ? 's' : '') + '">' + (n < 0 ? '−' + (-n) : '+' + n) + '</button>';
    }).join('') + '</div>';
    h += '<div class="tylpv-row"><input type="text" inputmode="numeric" class="tylpv-in" data-k="tmp" aria-label="PV temporaires : une valeur" placeholder="0" autocomplete="off"><button type="button" class="btn tylpv-apply" data-k="tmp">Appliquer</button></div>';
    h += '<div class="tylpv-row"><button type="button" class="btn tylpv-rest">Repos long (PV au max)</button></div>';
    h += '<div class="tylpv-confirm" role="alertdialog" aria-label="Confirmer le repos long" hidden><p>Repos long : tes PV reviennent au maximum et tes PV temporaires tombent à 0. Confirmer ?</p><button type="button" class="btn primary tylpv-ok">Confirmer le repos long</button><button type="button" class="btn tylpv-cancel">Annuler</button></div>';
    h += '<p class="tylpv-st" role="status" aria-live="polite"></p><p class="tylpv-lbl">Enregistré dans ta fiche : le MJ le voit.</p>';
    return h;
  }
  function q(box, sel) { return box.querySelector(sel); }
  function fill(box, v, combat) {
    var hp = q(box, '.tylpv-hp'), tmp = q(box, '.tylpv-tmp'), bar = q(box, '.tylpv-bar'), pct = Math.max(0, Math.min(100, Math.round(v.hp / Math.max(1, v.max) * 100)));
    hp.textContent = v.hp + ' / ' + v.max;
    tmp.textContent = v.temp ? '(+' + v.temp + ' temp.)' : '';
    bar.className = 'hpbar tylpv-bar ' + (pct <= 25 ? 'bad' : pct <= 50 ? 'warn' : '');
    bar.setAttribute('aria-label', 'PV ' + v.hp + ' sur ' + v.max);
    q(bar, 'i').style.width = pct + '%';
    var s = q(box, '.tylpv-st'); s.textContent = st.msg; s.className = 'tylpv-st' + (st.err ? ' err' : '');
    if (combat) return;
    var z = q(box, '.tylpv-zero'); z.hidden = v.hp > 0;
    q(box, '.tylpv-t').textContent = String(v.temp);
    q(box, '.tylpv-confirm').hidden = !st.confirm;
    q(box, '.tylpv-rest').hidden = !!st.confirm;
  }
  function mount() {
    var d = doc(), main, ref;
    if (!d || (boxes.A && boxes.A.parentNode && boxes.B && boxes.B.parentNode)) return !!(boxes.A && boxes.B);
    main = d.getElementById('pvMain');
    if (!main) return false;
    function mk(id, pvt, refId) {
      var el = d.getElementById(id), r = d.getElementById(refId);
      if (el) return el;
      if (!r || !r.parentNode) return null;
      el = d.createElement('section'); el.id = id; el.className = 'box tylpv'; el.setAttribute('data-pvt', pvt); el.setAttribute('aria-label', 'Mes points de vie'); el.hidden = true;
      r.parentNode.insertBefore(el, r);
      el.addEventListener('click', onClick); el.addEventListener('keydown', onKey);
      return el;
    }
    boxes.A = mk('tylPvA', 'jouer', 'pvTrack'); boxes.B = mk('tylPvB', 'fiche', 'pvEditBox');
    return !!(boxes.A && boxes.B);
  }
  function paintOne(k, e, v, combat) {
    var box = boxes[k], mode = combat ? 'c' : 'f';
    if (!box) return;
    if (modes[k] !== mode) { box.innerHTML = skeleton(k, combat); modes[k] = mode; }
    fill(box, v, combat); box.hidden = false;
  }
  function paint() {
    var e = entry();
    if (!mount()) return;
    if (boxes.C && !boxes.C.isConnected) { boxes.C = null; modes.C = ''; }
    if (!e) { boxes.A.hidden = true; boxes.B.hidden = true; if (boxes.C) boxes.C.hidden = true; return; }
    if (st.loc && st.id === e.id && !st.timer && !st.busy && !st.retry && (M.same(M.of(e), st.loc) || (st.grace && now() > st.grace))) { st.loc = null; st.grace = 0; }
    if (inCombat(e) && st.done && st.loc && !st.timer && !st.busy && !st.retry) { st.loc = null; st.grace = 0; st.done = false; }   /* déjà enregistré pendant le délai : rien à signaler */
    if (inCombat(e) && !st.busy && (st.loc || st.timer || st.retry)) { abandon('Combat commencé : modification non enregistrée'); return; }
    var combat = inCombat(e), v = view(e), cc = combat ? M.active(H.S())[e.id] : null;
    if (cc) v = { hp: Math.max(0, cc.hp | 0), temp: Math.max(0, cc.temp | 0), max: Math.max(1, cc.max | 0) };   /* en combat : les PV du combat font foi */
    if (combat && st.confirm) st.confirm = false;
    if (!combat && st.wasC && !st.loc) { st.msg = ''; st.err = false; }
    st.wasC = combat;
    paintOne('A', e, v, combat); paintOne('B', e, v, combat); if (boxes.C) paintOne('C', e, v, combat);
  }
  function focusIn(box, sel) { var b = box && q(box, sel); try { if (b && !b.hidden) b.focus(); } catch (e) { /* ignoré */ } }
  function mine() { var e = entry(); return e && !inCombat(e) ? e : null; }
  function change(fn, msg) {
    var e = mine();
    if (!e) return;
    setLoc(e, fn(view(e)), msg);
  }
  function onClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('button') : null, box, e, inp, v, n;
    if (!t) return;
    box = t.closest('.tylpv');
    if (t.hasAttribute('data-pvd')) { n = parseInt(t.getAttribute('data-pvd'), 10) || 0; change(function (x) { return M.bump(x, n); }); return; }
    if (t.hasAttribute('data-pvtmp')) { n = parseInt(t.getAttribute('data-pvtmp'), 10) || 0; change(function (x) { return M.bumpTemp(x, n); }); return; }
    if (t.classList.contains('tylpv-apply')) {
      e = mine(); if (!e) return;
      inp = q(box, '.tylpv-in[data-k="' + t.getAttribute('data-k') + '"]'); v = view(e);
      n = M.parse(inp.value, t.getAttribute('data-k') === 'tmp' ? v.temp : v.hp);
      if (n === null) { say('Saisie illisible : écris un nombre (12, +3 ou -3).', true); paint(); return; }
      inp.value = '';
      setLoc(e, t.getAttribute('data-k') === 'tmp' ? M.setTemp(v, n) : M.set(v, n));
      return;
    }
    if (t.classList.contains('tylpv-rest')) { st.confirm = true; clearTimeout(st.confT); st.confT = setTimeout(function () { st.confirm = false; paint(); }, 12000); paint(); focusIn(box, '.tylpv-ok'); return; }
    if (t.classList.contains('tylpv-cancel')) { st.confirm = false; clearTimeout(st.confT); paint(); focusIn(box, '.tylpv-rest'); return; }
    if (t.classList.contains('tylpv-ok')) { st.confirm = false; clearTimeout(st.confT); change(M.longRest); focusIn(box, '.tylpv-rest'); return; }
  }
  function onKey(ev) {
    var t = ev.target;
    if (ev.key === 'Enter' && t && t.classList && t.classList.contains('tylpv-in')) {
      var b = t.parentNode.querySelector('.tylpv-apply');
      if (b) { ev.preventDefault(); b.click(); }
    }
  }

  /* ---------------- MJ : recopie combat -> fiche ---------------- */
  /* pend[id] = { p: patch, base: {hpc, hpt} de la fiche vue à la mise en file, now: sortie, tries }
     own[id]  = valeurs déjà envoyées par cette recopie (une fiche qui porte l'une d'elles n'a pas été changée par quelqu'un d'autre)
     exitVals[id] = PV du PJ à sa sortie (victoire / retrait) : sert à « annuler » une victoire sans ressusciter des dégâts annulés */
  var own = {}, exitVals = {};
  function ficheNow(id) { var e = libMap()[id]; return e ? { hpc: e.hpc, hpt: e.hpt } : null; }
  function remember(id, p) {
    var o = own[id] = own[id] || { hpc: [], hpt: [] }, k;
    for (k in p) if (Object.prototype.hasOwnProperty.call(p, k) && o[k]) { o[k].push(p[k]); if (o[k].length > 8) o[k].shift(); }
  }
  function ownHas(id, k, v) { var o = own[id]; return !!o && o[k].indexOf(v) >= 0; }
  function stale(id, w) {
    var cur = ficheNow(id);
    if (!cur) return true;                                                                     /* fiche disparue */
    if (cur.hpc !== w.base.hpc && !ownHas(id, 'hpc', cur.hpc)) return true;                      /* changée par quelqu'un d'autre (joueuse, autre appareil) : on ne l'écrase pas */
    if (cur.hpt !== w.base.hpt && !ownHas(id, 'hpt', cur.hpt)) return true;
    if (!w.now && !(H && M.active(H.S())[id])) return true;                                     /* recopie courante d'un PJ sorti : la sortie a pris le relais */
    return false;
  }
  function giveUp(id, why) {
    delete pend[id]; delete inflight[id]; clearTimeout(mjT[id]); delete own[id];
    if (why && H && H.notify) { var e = libMap()[id]; H.notify('Recopie des PV de ' + (e ? e.name : 'ce personnage') + ' échouée : vérifie sa fiche.'); }
  }
  function later(id, ms) { clearTimeout(mjT[id]); mjT[id] = setTimeout(function () { sendMj(id); }, ms); }
  function sendMj(id) {
    var w = pend[id];
    if (!w) return;
    if (mjBusy[id]) { later(id, 300); return; }                                                /* un envoi est en vol : on repasse juste après */
    if (w.tries > 0 && stale(id, w)) { giveUp(id, false); return; }
    delete pend[id]; mjBusy[id] = true; inflight[id] = w.p; remember(id, w.p);
    var pr;
    try { pr = H.write(id, w.p); } catch (x) { pr = Promise.reject(x); }
    Promise.resolve(pr).then(function () {
      mjBusy[id] = false; delete inflight[id];
      if (pend[id]) later(id, 0);
    }, function () {
      mjBusy[id] = false; delete inflight[id];
      var n = pend[id], k;
      if (n) {                                                                                  /* une valeur plus récente attend : elle passe, avec ce qui n'était pas remplacé */
        for (k in w.p) if (Object.prototype.hasOwnProperty.call(w.p, k) && !Object.prototype.hasOwnProperty.call(n.p, k)) n.p[k] = w.p[k];
        n.tries = Math.max(n.tries, w.tries + 1); n.now = n.now || w.now; w = n;
      } else { w.tries++; pend[id] = w; }
      if (w.tries >= MAX_TRY_MJ) { giveUp(id, true); return; }
      later(id, RETRY);
    });
  }
  /* fiches vues par la recopie : la fiche reçue, puis ce qui est en vol, puis ce qui attend (relance immédiate après une victoire) */
  function overlay() {
    var m = libMap(), id, k, e;
    for (id in m) if (Object.prototype.hasOwnProperty.call(m, id) && (inflight[id] || pend[id])) {
      e = {}; for (k in m[id]) if (Object.prototype.hasOwnProperty.call(m[id], k)) e[k] = m[id][k];
      for (k in (inflight[id] || {})) if (Object.prototype.hasOwnProperty.call(inflight[id], k)) e[k] = inflight[id][k];
      for (k in (pend[id] ? pend[id].p : {})) if (Object.prototype.hasOwnProperty.call(pend[id].p, k)) e[k] = pend[id].p[k];
      m[id] = e;
    }
    return m;
  }
  api.mirror = function () {
    if (!H || H.role() !== 'mj' || !H.canWrite()) return;
    var S = H.S(), r, id, act;
    if (!S || !S.combatants) return;
    r = M.mirror(S, libMap(), mem);
    for (id in r.exits) if (Object.prototype.hasOwnProperty.call(r.exits, id)) exitVals[id] = r.exits[id];
    act = M.active(S);
    for (id in exitVals) if (Object.prototype.hasOwnProperty.call(exitVals, id) && act[id]) delete exitVals[id];   /* de nouveau en combat */
    r.writes.forEach(function (w) {
      var k, o = pend[w.id], cur = ficheNow(w.id);
      if (!o) o = pend[w.id] = { p: {}, base: cur || {}, now: false, tries: 0 };
      for (k in w.patch) if (Object.prototype.hasOwnProperty.call(w.patch, k)) o.p[k] = w.patch[k];
      if (w.now) o.now = true;
      if (w.now) { clearTimeout(mjT[w.id]); sendMj(w.id); } else later(w.id, DEB_MJ);
    });
  };
  /* relance d'un combat terminé (appelé par app.js juste avant S.won = null) ou victoire annulée (undo = vrai) : les PJ repartent de leur fiche,
     sauf, en cas d'annulation, ceux dont la fiche n'a pas changé depuis la valeur envoyée à la sortie */
  api.restart = function (S, undo) { try { return M.restart(S, overlay(), undo ? exitVals : null); } catch (e) { return 0; } };
  /* entrée en combat : PV de départ d'un combattant neuf (appelé par makeC) */
  api.start = function (c, o) { return M.applyStart(c, o); };
  /* enregistrement complet de la fiche (libSave) : conserve hpc / hpt (sinon set(body) les effacerait) et les plafonne au PV max */
  api.keep = function (body, e, old) {
    var src = e && e.hpc != null ? e : old, c, fight = !!(H && old && M.inCombat(H.S(), old.id));
    /* en combat : on ne plafonne pas (seul le MJ recopie hpc/hpt ; l'affichage est plafonné et la fiche le sera à la sortie) */
    if (src && src.hpc != null) { body.hpc = src.hpc; c = fight ? null : M.capPatch(body.hpc, body.hp); if (c) body.hpc = c.hpc; }
    src = e && e.hpt != null ? e : old;
    if (src && src.hpt != null) body.hpt = src.hpt;
    return body;
  };
  api.hpOf = function (e) { return M.of(e).hp; };
  api.line = function (e) { return M.line(e); };
  api.paint = paint;
  /* lot 11A : monte le MÊME bloc dans l'écran « Aujourd'hui » (el = <section class="tylpv">) ; aucun code de PV dupliqué */
  api.attach = function (el) {
    if (!el) return;
    boxes.C = el; modes.C = '';
    if (!el.getAttribute('data-pva')) { el.setAttribute('data-pva', '1'); el.addEventListener('click', onClick); el.addEventListener('keydown', onKey); }
    paint();
  };
  api.detach = function () { boxes.C = null; modes.C = ''; };
  api.bind = function (h) { H = h; };
  api._state = function () { return st; };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.tylPV = api;
})(typeof window !== 'undefined' ? window : null);
