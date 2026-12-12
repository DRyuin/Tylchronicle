/* pv-modele.js : modèle pur des PV hors combat (lot 7). ES5, sans DOM, testé sous Node (tools/modeles-purs.js).
   Fiche library/<pid> : hpc = PV actuels (absent = pleins), hpt = PV temporaires (absent = 0), hp = PV max.
   Valeurs toujours absolues et bornées ; la recopie combat -> fiche (plan) ne produit que des champs hpc/hpt. */
(function (root) {
  'use strict';

  var api = {};
  var TMAX = 999;

  function int(v, d) { var n = typeof v === 'string' ? parseInt(v, 10) : (typeof v === 'number' && isFinite(v) ? Math.floor(v) : NaN); return isNaN(n) ? d : n; }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k) && o[k] != null; }

  api.TMAX = TMAX;
  api.maxOf = function (e) { return Math.max(1, int(e && e.hp, 1)); };
  /* { hp, temp, max } affichés pour une fiche : hpc absent = PV pleins, plafonné au max */
  api.of = function (e) {
    var max = api.maxOf(e);
    return { hp: has(e, 'hpc') ? clamp(int(e.hpc, max), 0, max) : max, temp: has(e, 'hpt') ? clamp(int(e.hpt, 0), 0, TMAX) : 0, max: max };
  };
  api.set = function (v, n) { return { hp: clamp(int(n, v.hp), 0, v.max), temp: v.temp, max: v.max }; };
  api.bump = function (v, n) { return api.set(v, v.hp + int(n, 0)); };
  api.setTemp = function (v, n) { return { hp: v.hp, temp: clamp(int(n, v.temp), 0, TMAX), max: v.max }; };
  api.bumpTemp = function (v, n) { return api.setTemp(v, v.temp + int(n, 0)); };
  api.longRest = function (v) { return { hp: v.max, temp: 0, max: v.max }; };
  /* saisie libre : « 12 » = valeur fixée, « +3 » / « -3 » / « −3 » = relatif ; null si illisible */
  api.parse = function (txt, cur) {
    var s = String(txt == null ? '' : txt).replace(/[\s ]/g, '').replace(/[−–]/g, '-');
    if (!/^[+-]?\d{1,4}$/.test(s)) return null;
    var n = parseInt(s, 10);
    return /^[+-]/.test(s) ? cur + n : n;
  };
  api.same = function (a, b) { return !!a && !!b && a.hp === b.hp && a.temp === b.temp; };
  /* patch à écrire dans la fiche (jamais autre chose que hpc / hpt), ou null s'il n'y a rien à changer */
  api.patch = function (e, v) {
    var o = api.of(e), p = {}, n = 0;
    if (!has(e, 'hpc') || o.hp !== v.hp) { p.hpc = v.hp; n++; }
    if ((!has(e, 'hpt') && v.temp !== 0) || (has(e, 'hpt') && o.temp !== v.temp)) { p.hpt = v.temp; n++; }
    return n ? p : null;
  };
  /* PV de départ en combat (entrée) : hpc sinon le max ; temporaires hpt sinon 0 */
  api.start = function (e) { var o = api.of(e); return { hp: o.hp, temp: o.temp, max: o.max }; };
  /* PV max qui change : hpc ramené au plafond ; renvoie le patch à ajouter à l'enregistrement, ou null */
  api.capPatch = function (hpc, newMax) {
    if (hpc == null) return null;
    var mx = Math.max(1, int(newMax, 1)), h = int(hpc, mx);
    return h > mx ? { hpc: mx } : null;
  };
  /* combattants PJ liés à une fiche, dans un combat non terminé */
  api.active = function (S) {
    var out = {}, i, c;
    if (!S || S.won || !S.combatants) return out;
    for (i = 0; i < S.combatants.length; i++) { c = S.combatants[i]; if (c && c.kind === 'pj' && c.libId && !out[c.libId]) out[c.libId] = c; }
    return out;
  };
  /* la joueuse est-elle « en combat » (saisie hors combat interdite) ? */
  api.inCombat = function (S, libId) { return !!libId && !!api.active(S)[libId]; };
  /* recopie combat -> fiche. mem = mémoire du dernier état vu (modifiée), lib = {id: entrée}.
     Renvoie { writes: [{id, patch, now}] } : now = vrai pour une sortie (écriture immédiate). */
  /* dernier état connu d'un PJ qui vient de sortir : le combattant s'il est encore dans S (victoire), sinon la mémoire */
  function lastOf(S, id, fallback) {
    var i, c;
    for (i = 0; S && S.combatants && i < S.combatants.length; i++) { c = S.combatants[i]; if (c && c.kind === 'pj' && c.libId === id) return { hp: clamp(int(c.hp, 0), 0, Math.max(1, int(c.max, 1))), temp: clamp(int(c.temp, 0), 0, TMAX), max: Math.max(1, int(c.max, 1)) }; }
    return fallback;
  }
  api.mirror = function (S, lib, mem) {
    var act = api.active(S), writes = [], exits = {}, id, c, v, e, p;
    for (id in act) if (has(act, id)) {
      c = act[id]; e = lib[id];
      v = { hp: clamp(int(c.hp, 0), 0, Math.max(1, int(c.max, 1))), temp: clamp(int(c.temp, 0), 0, TMAX), max: Math.max(1, int(c.max, 1)) };
      mem[id] = v;
      if (!e) continue;
      p = api.patch(e, v);
      if (p) writes.push({ id: id, patch: p, now: false });
    }
    for (id in mem) if (has(mem, id) && !has(act, id)) {
      v = lastOf(S, id, mem[id]); delete mem[id]; exits[id] = v; e = lib[id];
      if (!e) continue;
      p = api.patch(e, v);
      if (p) writes.push({ id: id, patch: p, now: true });
    }
    return { writes: writes, exits: exits };
  };
  /* relance d'un combat terminé : les PJ présents repartent de leur fiche */
  api.restart = function (S, lib, kept) {
    var i, c, e, v, k, n = 0;
    for (i = 0; i < (S.combatants || []).length; i++) {
      c = S.combatants[i]; e = c && c.kind === 'pj' && c.libId ? lib[c.libId] : null;
      if (!e || !has(e, 'hpc')) continue;
      v = api.of(e); k = kept && kept[c.libId];
      if (k && v.hp === k.hp && v.temp === k.temp) continue;   /* annulation : la fiche n'a pas changé depuis la sortie, l'état restauré fait foi (la recopie réalignera la fiche) */ c.hp = Math.min(v.hp, Math.max(1, int(c.max, v.max))); c.temp = v.temp; n++;
    }
    return n;
  };
  /* entrée en combat : applique les PV de la fiche à un combattant neuf (o = {hpc, hpt, hp}) */
  api.applyStart = function (c, o) {
    if (!o || !has(o, 'hpc')) return c;
    var v = api.of({ hp: c.max, hpc: o.hpc, hpt: o.hpt });
    c.hp = v.hp; c.temp = v.temp;
    return c;
  };
  api.line = function (e) {
    if (!has(e, 'hpc') && !has(e, 'hpt')) return '';
    var o = api.of(e);
    return 'PV ' + o.hp + '/' + o.max + (o.temp ? ' (+' + o.temp + ' temp.)' : '');
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.tylPVm = api;
})(typeof window !== 'undefined' ? window : null);
