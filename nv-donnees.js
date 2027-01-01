/* nv-donnees.js : façade tylNV.d de la nouvelle vue joueuse. ES5, aucun DOM.
   Tout passe par window.tylPont (fin de app.js), qui n'expose que les fonctions existantes : aucune règle n'est recalculée ici.
   Écriture de la fiche : UNIQUEMENT les champs modifiés (update en fusion), jamais la fiche entière ; un champ « retiré » est écrit null.
   Contrat : ../CONTRAT.md */
(function (root) {
  'use strict';
  var NV = root.tylNV = root.tylNV || {};
  var d = NV.d = {};
  var subs = [], last = null, dernier = null, pend = null, pendT = 0, pendV = 0;
  var numero = 0, touches = 0;   /* numéro de l'écriture annulable ; compteur d'écritures */
  var pont = null;
  /* écritures pas encore confirmées, par fiche puis par champ : { p, base (valeur de la base avant nous), val (voulue), envois (parties sans réponse), groupes } */
  var att = {}, groupe0 = 0, perdus = {}, abandons = [], REESSAI = 3000;

  function P() { return pont; }
  d.brancher = function (p) { if (!pont) pont = p; };
  function int(v, f) { var n = parseInt(v, 10); return isNaN(n) ? f : n; }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function obj(o) { return !!o && typeof o === 'object' && !(o instanceof Array); }
  function mod(v) { return Math.floor((v - 10) / 2); }
  function ok(extra) { var r = { ok: true }, k; for (k in (extra || {})) r[k] = extra[k]; return r; }
  function ko(raison) { return { ok: false, raison: raison }; }
  function sur(fn, def) { try { var v = fn(); return v === undefined ? def : v; } catch (e) { if (root.console) root.console.error('nv-donnees', e); return def; } }
  function annonce(t) { if (NV.annonce) NV.annonce(t, '', {}); }
  /* une modification perdue se dit toujours : encadré qui reste (nouvelle vue), message de la page sinon ; jamais remplacé par un autre message */
  var perte = '';
  function perdre(t) {
    if (perte.indexOf(t) < 0) perte = perte ? perte + ' ' + t : t;
    if (!(NV.actif && NV.actif())) { var p = P(); if (p && p.dire) p.dire(t); }
    setTimeout(function () { verifie(); }, 0);   /* perdre() peut venir de etat() */
  }
  d.oublierPerte = function () { perte = ''; verifie(); };
  /* page quittée pendant une attente : on le dit à la suivante */
  var MARQUE = 'tyl-nv-attente:', quittee = {};
  function marquer(id, v) { try { if (v) root.localStorage.setItem(MARQUE + id, JSON.stringify(v)); else root.localStorage.removeItem(MARQUE + id); } catch (x) { /* stockage indisponible */ } }
  function retrouver(id) {
    var m = null;
    if (quittee[id]) return;
    quittee[id] = 1;
    try { m = JSON.parse(root.localStorage.getItem(MARQUE + id)); } catch (x) { /* illisible */ }
    if (!m || att[id] || !(m.parti || Date.now() - m.t > 600000)) return;
    marquer(id, null);
    perdre('La page a été fermée avant l\'envoi : ta dernière modification n\'est peut-être pas enregistrée, vérifie ta fiche.');
  }
  if (root.addEventListener) root.addEventListener('pagehide', function (ev) {
    if (ev.persisted) return;
    Object.keys(att).forEach(function (id) { if (att[id].echec && Object.keys(att[id].champs).length) marquer(id, { t: Date.now(), parti: 1 }); });
  });

  /* ---------------- chemins dans une fiche ---------------- */
  function lire(o, p) { var i; for (i = 0; i < p.length; i++) { if (o == null) return null; o = o[p[i]]; } return o === undefined ? null : o; }
  function poser(o, p, v) { var i; for (i = 0; i < p.length - 1; i++) { if (!obj(o[p[i]])) o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = clone(v); }
  function meme(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  function neutre(v) { return v === null || v === 0 || v === '' || (obj(v) && !Object.keys(v).length); }
  function ecarts(a, b, p, out) {
    var keys = {}, k;
    if (obj(a) || obj(b)) {
      if ((obj(a) || a == null) && (obj(b) || b == null)) {
        for (k in (a || {})) keys[k] = 1;
        for (k in (b || {})) keys[k] = 1;
        for (k in keys) ecarts(a ? a[k] : undefined, b ? b[k] : undefined, p.concat(k), out);
        return out;
      }
    }
    a = a === undefined ? null : a; b = b === undefined ? null : b;
    if (!meme(a, b) && !(a === null && neutre(b))) out.push({ p: p, a: clone(a), b: clone(b) });
    return out;
  }
  function image(e) { return { hpc: e.hpc == null ? null : e.hpc, hpt: e.hpt == null ? null : e.hpt, x: clone(e.x || {}) }; }

  /* ---------------- gardes et écriture ---------------- */
  function fiche() {
    var p = P(), e = p && p.role() === 'joueur' ? p.entry() || null : null, a;
    if (e) {
      retrouver(e.id);
      if (enCombat(e)) lacherPv(e);
      a = att[e.id];
      if (a && a.vu !== e) { a.vu = e; confronter(e.id, e, e); }   /* objet neuf = la base a parlé */
    }
    return e;
  }
  function garde() {
    var p = P();
    if (!p) return 'La page n\'est pas prête.';
    if (!fiche()) return 'Aucun personnage ne t\'est attribué.';
    if (p.lectureSeule()) return 'Ton compte est en lecture seule : demande au MJ un accès Éditeur.';
    return '';
  }
  /* ---------------- envoi : comme pv-fiche.js, rien ne se perd (nouvel essai toutes les 3 s et au retour du réseau) ;
     avant de renvoyer, on relit la base : un champ changé entre-temps par quelqu'un d'autre n'est jamais écrasé ---------------- */
  var CHANGEE = 'Ta fiche a été changée entre-temps par le MJ ou un autre écran : ta modification n\'est pas enregistrée.', COMBAT = 'Combat commencé : modification non enregistrée.';
  function file(id) { return att[id] || (att[id] = { champs: {}, occupe: false, part: false, echec: false, t: 0, vu: null, raisons: [], envoye: false }); }
  function connu(c, v) { return meme(v, c.base) || c.envois.some(function (x) { return meme(v, x); }); }
  /* `source` = ce que la base contient ; `local` = copie à l'écran (la même pour un écho) */
  function confronter(id, source, local) {
    var a = att[id], k, c, v, conflits = [];
    if (!a) return;
    for (k in a.champs) {
      c = a.champs[k]; v = lire(source, c.p);
      if (meme(v, c.val)) { if (!a.part) { delete a.champs[k]; a.envoye = true; } }
      else if (connu(c, v)) { c.couvert = true; poser(local, c.p, c.val); }
      else if (a.part) c.couvert = true;   /* notre envoi est en route : on montre la base, et on la relira après */
      else conflits.push(k);
    }
    if (conflits.length) abandonner(id, conflits, source, local, CHANGEE);
  }
  /* tout ou rien : les champs écrits par la même action (ou liés par un champ commun) sont abandonnés ensemble */
  function abandonner(id, cles, source, local, raison) {
    var a = att[id], g = {}, k, c, n, encore = true, nums = [];
    cles.forEach(function (x) { for (n in a.champs[x].groupes) g[n] = 1; });
    while (encore) {
      encore = false;
      for (k in a.champs) {
        c = a.champs[k];
        if (!Object.keys(c.groupes).some(function (x) { return g[x]; })) continue;
        for (n in c.groupes) if (!g[n]) { g[n] = 1; encore = true; }
      }
    }
    for (k in a.champs) {
      c = a.champs[k];
      if (!Object.keys(c.groupes).some(function (x) { return g[x]; })) continue;
      if (local && meme(lire(local, c.p), c.val)) poser(local, c.p, source ? lire(source, c.p) : c.base);
      delete a.champs[k];
    }
    for (n in g) { perdus[n] = 1; nums.push(+n); }
    if (dernier && g[dernier.n]) dernier = null;
    if (a.raisons.indexOf(raison) < 0) a.raisons.push(raison);
    setTimeout(function () {   /* hors de etat() : les abonnés peuvent relire */
      if (NV.jets && NV.jets.abandon) NV.jets.abandon(nums);
      abandons.forEach(function (fn) { try { fn(nums); } catch (x) { if (root.console) root.console.error('nv abandon', x); } });
      /* s'il reste des champs à envoyer, un seul message à la fin dira les deux */
      if (!a.occupe && !Object.keys(a.champs).length) bilan(id, a);
      verifie();
    }, 0);
  }
  /* UN message par attente : ce qui est perdu (et ce qu'il advient du reste), sinon « Enregistré » */
  function bilan(id, a) {
    var reste = Object.keys(a.champs).length, t = a.raisons.join(' ');
    if (t) perdre(t + (a.envoye ? ' Le reste est enregistré.' : reste ? ' Le reste attend le réseau.' : ''));
    else if (!reste && a.echec && a.envoye) annonce('Enregistré');
    a.raisons = [];
    if (!reste) { a.echec = false; a.envoye = false; marquer(id, null); }
  }
  function lacherPv(e) {
    var a = att[e.id], l = [];
    if (!a || a.occupe) return;
    ['hpc', 'hpt'].forEach(function (k) { if (a.champs[k]) l.push(k); });
    if (l.length) abandonner(e.id, l, null, e, COMBAT);
  }
  function envoyer(id, ch, cote, num) {
    var p = P(), a, autre = cote === 'a' ? 'b' : 'a', g = num || -(++groupe0);
    if (!p.libCol()) { var l = p.byLib(id); if (l) p.libSave(l); return; }
    a = file(id);
    ch.forEach(function (c) {
      var k = c.p.join('.'), x = a.champs[k];
      if (!x) x = a.champs[k] = { p: c.p, base: clone(c[autre]), val: null, envois: [], groupes: {} };
      x.val = clone(c[cote]); x.groupes[g] = 1;
      if (!a.part && !x.envois.length && meme(x.val, x.base)) delete a.champs[k];   /* « Annuler » avant tout envoi : rien à envoyer */
    });
    a.vu = p.byLib(id);
    pousser(id);
  }
  function pousser(id) {
    var p = P(), a = att[id], col = p.libCol();
    if (!a || a.occupe || a.t || !col) return;
    if (!Object.keys(a.champs).length) { bilan(id, a); return; }
    a.occupe = true;
    function rate(err) {
      var code = err && err.code, local = p.byLib(id);
      a.occupe = a.part = false;
      if (code && code !== 'unavailable' && code !== 'resource_exhausted') {   /* refus définitif : inutile d'insister */
        abandonner(id, Object.keys(a.champs), null, local, 'Enregistrement impossible : ta modification n\'est pas enregistrée.'); a.echec = false; verifie(); return;
      }
      a.echec = true; a.t = setTimeout(function () { a.t = 0; pousser(id); }, REESSAI);
      marquer(id, { t: Date.now() });
      if (a.raisons.length) bilan(id, a);
      verifie();
    }
    function part() {
      var patch = {}, parti = {}, k, c, n = 0;
      for (k in a.champs) { c = a.champs[k]; poser(patch, c.p, c.val); c.envois.push(clone(c.val)); parti[k] = clone(c.val); n++; }
      if (!n) { a.occupe = false; bilan(id, a); verifie(); return; }
      a.part = true;
      try {
        Promise.resolve(col.doc(id).update(patch)).then(function () {
          var relus = [], retente = a.echec;
          a.part = false; a.envoye = true;
          Object.keys(parti).forEach(function (k) {
            var c = a.champs[k];
            if (!c) return;
            if (c.couvert) relus.push(c.p);
            if (meme(c.val, parti[k])) delete a.champs[k]; else { c.base = parti[k]; c.envois = []; c.couvert = false; }
          });
          if (relus.length) relire(id, relus);
          function suite() { a.occupe = false; pousser(id); verifie(); }
          if (!('hpc' in parti) && !('hpt' in parti)) { suite(); return; }
          /* le MJ a pu lancer le combat avant que mes PV arrivent : le combat fait foi, on le dit (et jamais « Enregistré ») */
          var controle = p.combatFrais(id).then(function (c) {
            if (c && (('hpc' in parti && c.hp !== parti.hpc) || ('hpt' in parti && c.temp !== parti.hpt)) && a.raisons.indexOf(COMBAT) < 0) a.raisons.push(COMBAT);
          }, function () { /* illisible : rien à en déduire */ });
          if (retente) controle.then(suite, suite);
          else { suite(); controle.then(function () { if (a.raisons.length && !a.occupe) bilan(id, a); }); }
        }, rate);
      } catch (x) { rate(x); }
    }
    if (!a.echec) { part(); return; }
    try {
      var combat = a.champs.hpc || a.champs.hpt ? p.combatFrais(id) : Promise.resolve(null);
      combat.then(function (c) {
        return Promise.resolve(col.doc(id).get()).then(function (s) {
          var local = p.byLib(id), pvs = ['hpc', 'hpt'].filter(function (k) { return a.champs[k]; });
          if (c && pvs.length) abandonner(id, pvs, (s && s.data()) || {}, local || {}, COMBAT);
          confronter(id, (s && s.data()) || {}, local || {});
          a.vu = local; part(); verifie();
        });
      }).then(null, rate);
    } catch (x) { rate(x); }
  }
  /* l'écran a couvert un écho avec notre valeur : c'était peut-être une écriture plus récente, on redemande à la base */
  function relire(id, chemins) {
    var p = P(), col = p.libCol();
    function encore() { setTimeout(function () { relire(id, chemins); }, REESSAI); }
    if (!col) return;
    try {
      Promise.resolve(col.doc(id).get()).then(function (s) {
        var d = s && s.data(), e = p.byLib(id), a = att[id];
        if (!d || !e) return;
        chemins.forEach(function (ch) { if (!(a && a.champs[ch.join('.')])) poser(e, ch, lire(d, ch)); });
        verifie();
      }, encore);
    } catch (x) { encore(); }
  }
  function attente() { var k; for (k in att) if (att[k].echec && Object.keys(att[k].champs).length) return true; return false; }
  if (root.addEventListener) root.addEventListener('online', function () {
    Object.keys(att).forEach(function (id) { clearTimeout(att[id].t); att[id].t = 0; pousser(id); });
  });
  d.surAbandon = function (fn) { abandons.push(fn); };
  function memoriser(id, ch, joindre) {
    touches++;
    if (!joindre || !dernier || dernier.pid !== id) { dernier = { n: ++numero, pid: id, ch: ch.slice() }; return dernier.n; }
    ch.forEach(function (c) {
      var i;
      for (i = 0; i < dernier.ch.length; i++) if (dernier.ch[i].p.join('.') === c.p.join('.')) { dernier.ch[i].b = c.b; return; }
      dernier.ch.push(c);
    });
    return dernier.n;
  }
  /* fn(e) modifie la fiche avec les fonctions existantes (dont libSave est neutralisé) ; seuls les écarts sont écrits */
  function ecrire(fn, opts) {
    var p = P(), e = fiche(), avant = image(e), ch, apres;
    p.aBlanc(function () { fn(e); });
    apres = image(p.byLib(e.id) || e);
    ch = ecarts(avant, apres, [], []);
    if (ch.length) envoyer(e.id, ch, 'b', memoriser(e.id, ch, opts && opts.joindre));
    verifie();
    return ch.length;
  }
  function changer(e, path, v) { poser(e, path, v); }

  /* n = r.ecriture de l'action à défaire : refus si une autre écriture est venue depuis. Sans n : la dernière (hors écrans). */
  d.annuler = function (n) {
    var g = garde(), e, i, c;
    if (g) return ko(g);
    e = fiche();
    if (perdus[n]) return ko('Cette action n\'a pas été enregistrée : il n\'y a rien à annuler.');
    if (n !== undefined && (!dernier || dernier.pid !== e.id)) return ko('Tu as fait autre chose depuis : je ne peux plus annuler.');
    if (n !== undefined && n !== dernier.n) return ko('Tu as fait autre chose depuis : je ne peux plus annuler.');
    if (!dernier || dernier.pid !== e.id) return ko('Rien à annuler.');
    for (i = 0; i < dernier.ch.length; i++) { c = dernier.ch[i]; if (!meme(lire(e, c.p), c.b)) return ko('Ça a changé depuis : je ne peux plus annuler.'); }
    dernier.ch.forEach(function (x) { poser(e, x.p, x.a); });
    envoyer(e.id, dernier.ch, 'a', dernier.n);
    dernier = null; verifie();
    return ok();
  };
  d.annulable = function () { return !!dernier; };
  d.derniere = function () { return dernier ? dernier.n : 0; };

  /* ---------------- combat ---------------- */
  function enCombat(e) { var p = P(); return !!root.tylPVm && root.tylPVm.inCombat(p.S(), e.id); }
  function envoiMj(o) {
    var p = P();
    if (!p.actCol()) return ko('Connexion au MJ indisponible.');
    dernier = null;   /* ce qui part au MJ ne s'annule pas d'ici */
    p.send(o);
    return ok(mjEnLigne() ? {} : { note: 'Le MJ est hors ligne : il recevra ça à son retour.' });
  }
  function moiCombat() { var p = P(), c = p.myC(); return c && !(p.S().won) ? c : null; }
  function acteur() { return P().pvActor(); }
  function monTour() { var p = P(), c = p.myC(), a = p.byId(p.S().activeId); return !!(c && a && (a.id === c.id || a.owner === c.id)); }
  function viaPj(o, c) {
    var J = root.tylPJ, why = J ? J.check(o, c, P().S()) : 'module absent';
    if (why) return ko('Impossible : ' + why + '.');
    return envoiMj(o);
  }
  /* PV envoyés au MJ, comme l'ancienne vue : confirmés, ou changés par le MJ depuis l'envoi => on affiche les siens */
  function pvVus(c) {
    var t = c.temp | 0, vu;
    if (pend && pend.id === c.id) {
      vu = c.hp === pend.hp && t === pend.temp;
      if (pend.sent && vu) pend = null;
      else if ((c.hp !== pend.base && c.hp !== pend.vh) || (t !== pend.bt && t !== pend.vt)) {   /* ni ce que je croyais, ni ce que je voyais : le MJ est passé */
        perdre(pend.sent ? 'PV mis à jour par le MJ : vérifie le total, ta dernière modification n\'a peut-être pas compté.' : 'Le MJ a changé tes PV entre-temps : ta modification n\'est pas enregistrée.'); pend = null;
      }
      else if (Date.now() - pend.at >= 9000) { if (pend.sent && mjEnLigne()) perdre('Le MJ n\'a pas confirmé ta modification de PV : recommence si besoin.'); pend = null; }
      else return { hp: pend.hp, temp: pend.temp };
    }
    return { hp: Math.max(0, c.hp | 0), temp: Math.max(0, t) };
  }
  /* sans réponse 9 s après l'envoi, même vue fermée : on regarde où en est le MJ */
  function verifierPv() {
    var c = moiCombat(), e = fiche();
    if (!pend || !pend.sent) return;
    if (c && c.id === pend.id) pvVus(c);
    else { if (e && root.tylPVm.of(e).hp !== pend.hp) perdre('Le combat s\'est terminé avant que le MJ confirme tes PV : vérifie le total.'); pend = null; }
    verifie();
  }
  function flushPv() {
    var p = P(), c = moiCombat();
    pendT = 0;
    if (c) pvVus(c);   /* le MJ est peut-être passé pendant le délai */
    if (pend && !pend.sent && (!c || c.id !== pend.id)) { pend = null; perdre('Le combat est terminé : ta modification de PV n\'est pas enregistrée.'); verifie(); return; }
    if (!pend || pend.sent || !c || c.id !== pend.id) return;
    if (pend.hp === c.hp && pend.temp === (c.temp | 0)) { pend = null; verifie(); return; }
    var garde_ = dernier, r = viaPj({ t: 'hp', actor: c.id, hp: pend.hp, temp: pend.temp, base: pend.base, bt: pend.bt }, c);
    dernier = garde_;
    if (r.ok) { pend.sent = true; pend.at = Date.now(); clearTimeout(pendV); pendV = setTimeout(verifierPv, 9200); } else { pend = null; perdre(r.raison + ' Ta modification de PV n\'est pas enregistrée.'); }
    p.S(); verifie();
  }
  function combatPv(c, hp, temp) {
    var live = pend && pend.id === c.id && Date.now() - pend.at < 9000 ? pend : null;
    pend = { id: c.id, hp: clamp(hp, 0, c.max), temp: clamp(temp, 0, 999), base: live ? (live.sent ? live.hp : live.base) : c.hp, bt: live ? (live.sent ? live.temp : live.bt) : (c.temp | 0), at: Date.now(), sent: false, vh: c.hp, vt: c.temp | 0 };
    clearTimeout(pendT); pendT = setTimeout(flushPv, 700);
    dernier = null; verifie();
    return ok();
  }

  /* ---------------- PV ---------------- */
  function concDD(e, perdu) {
    var u = sur(function () { return P().tkUse(e); }, {}), c = moiCombat();
    if (!(perdu > 0) || !(u.conc || (c && (c.conds || []).indexOf('Concentration') >= 0))) return 0;
    return Math.min(30, Math.max(10, Math.floor(perdu / 2)));
  }
  function ecrirePv(e, v, opts) {
    var M = root.tylPVm, patch = M.patch(e, v), ch = [], k;
    if (!patch) return 0;
    for (k in patch) ch.push({ p: [k], a: e[k] == null ? null : e[k], b: patch[k] });
    ch.forEach(function (c) { changer(e, c.p, c.b); });
    envoyer(e.id, ch, 'b', memoriser(e.id, ch, opts && opts.joindre)); verifie();
    return ch.length;
  }
  /* delta < 0 = dégâts : les PV temporaires partent d'abord ; delta > 0 = soins, plafonnés au maximum */
  d.pv = function (delta, opts) {
    var g = garde(), e, n = int(delta, 0), c, v, abs, simple, dd, p = P();
    if (g) return ko(g);
    if (!n) return ko('Rien à changer.');
    e = fiche(); c = moiCombat(); simple = p.simple();
    if (enCombat(e) && c) {
      if (!simple) {
        if (n > 0 && opts && opts.soin) return envoiMj({ t: 'say', actor: c.id, text: String(opts.soin).slice(0, 80) + ' (+' + n + ' PV)', heal: n });
        return ko('En combat complet, c\'est le MJ qui tient tes points de vie.');
      }
      v = pvVus(c);
    } else { c = null; v = root.tylPVm.of(e); }
    abs = n < 0 ? Math.min(v.temp, -n) : 0;
    dd = n < 0 ? concDD(e, -n) : 0;
    var hp = v.hp + (n < 0 ? n + abs : n), temp = v.temp - abs, r;
    if (c) r = combatPv(c, hp, temp);
    else {
      v = root.tylPVm.setTemp(root.tylPVm.set(v, hp), temp);
      r = ecrirePv(e, v, opts) ? ok() : ko(n > 0 ? 'Tu es déjà au maximum.' : 'Tu es déjà à 0 PV.');
    }
    var conc = n < 0 && hp <= 0 ? p.tkUse(e).conc : '';
    if (r.ok && conc) {   /* à 0 PV la concentration cesse ; hors combat, le même « Annuler » la rend */
      ecrire(function () { clic(e, { tk: 'conc' }); }, { joindre: !c });
      r.concPerdue = conc;
    } else if (r.ok && dd) r.concDD = dd;
    return r;
  };
  d.degats = function (n) { return d.pv(-Math.abs(int(n, 0))); };
  /* valeur fixée (les PV temporaires ne se cumulent pas) ; 0 les retire */
  d.pvTemp = function (n) {
    var g = garde(), e, c, p = P(), v;
    if (g) return ko(g);
    n = clamp(int(n, 0), 0, 999); e = fiche(); c = moiCombat();
    if (enCombat(e) && c) {
      if (!p.simple()) return ko('En combat complet, c\'est le MJ qui tient tes points de vie.');
      return combatPv(c, pvVus(c).hp, n);
    }
    return ecrirePv(e, root.tylPVm.setTemp(root.tylPVm.of(e), n)) ? ok() : ko('Rien à changer.');
  };

  /* ---------------- emplacements, ressources, dés de vie, repos ---------------- */
  function clic(e, data) { data.e = e.id; var b = { dataset: data }; P().tkClick({ target: { closest: function () { return b; } } }); }
  d.emplacement = function (niv, delta) {
    var g = garde(), p = P(), e, s, u, max, used, pacte = niv === 'pacte';
    if (g) return ko(g);
    e = fiche(); s = p.tkSlots(e); u = p.tkUse(e); delta = int(delta, 0) < 0 ? -1 : 1;
    max = pacte ? (s.pact ? s.pact.n : 0) : (s.slots[int(niv, 1) - 1] || 0);
    used = Math.min(max, pacte ? u.pa : int(u.sl[niv], 0));
    if (!max) return ko('Tu n\'as pas cet emplacement.');
    if (delta < 0 && used >= max) return ko(pacte ? 'Plus d\'emplacement de pacte.' : 'Plus d\'emplacement de niveau ' + niv + '.');
    if (delta > 0 && used <= 0) return ko('Ils sont déjà tous disponibles.');
    ecrire(function () { clic(e, pacte ? { tk: 'pa', i: delta < 0 ? 0 : max - 1 } : { tk: 'sl', l: String(niv), i: delta < 0 ? 0 : max - 1 }); });
    return ok();
  };
  d.ressource = function (cle, delta) {
    var g = garde(), p = P(), e, def, used;
    if (g) return ko(g);
    e = fiche(); delta = int(delta, 0);
    def = p.tkRes(e).filter(function (r) { return r.k === cle; })[0];
    if (!def) return ko('Capacité introuvable.');
    used = Math.min(def.max, int(p.tkUse(e).rs[cle], 0));
    if (delta < 0 && used >= def.max) return ko('Plus d\'utilisation de ' + def.n + '.');
    if (!delta || (delta > 0 && used <= 0)) return ko('Rien à changer.');
    ecrire(function () { clic(e, { tk: 'rd', k: cle, d: -delta }); });
    return ok();
  };
  d.finConcentration = function () {
    var g = garde(), e;
    if (g) return ko(g);
    e = fiche();
    if (!P().tkUse(e).conc) return ko('Aucune concentration en cours.');
    ecrire(function () { clic(e, { tk: 'conc' }); });
    return ok();
  };
  /* opts.nat : dé déjà tiré ; opts.soin === false : dépense seulement (l'appelant applique ensuite d.pv(total, {joindre:true, soin:'Dé de vie'})) */
  d.deVie = function (f, opts) {
    var g = garde(), p = P(), e, max, nat, m, gain, c;
    if (g) return ko(g);
    e = fiche(); opts = opts || {}; f = int(f, 0);
    max = p.tkHD(e)[f] || 0;
    if (max - int(p.tkUse(e).hd[f], 0) < 1) return ko('Plus de dé de vie d' + f + '.');
    nat = opts.nat ? clamp(int(opts.nat, 1), 1, f) : p.alea(f); m = p.tkMod(e, 'con'); gain = Math.max(0, nat + m);
    c = moiCombat();
    ecrire(function () { p.tkW(e, function (u) { u.hd[f] = int(u.hd[f], 0) + 1; }); });
    if (opts.soin !== false && gain) {
      if (c) envoiMj({ t: 'rest', actor: c.id, kind: 'court', heal: gain, hd: f });
      else { var v = root.tylPVm.of(e); ecrirePv(e, root.tylPVm.bump(v, gain), { joindre: true }); }
    }
    return ok({ de: '1d' + f + (m ? (m > 0 ? '+' : '') + m : ''), nat: nat, mod: m, gain: gain });
  };
  /* un seul repos : la règle de la fiche (tkRest, charges comprises), plus PV au max et PV temporaires à 0 au repos long (pv-modele) */
  d.repos = function (kind) {
    var g = garde(), p = P(), e, long = kind === 'l' || kind === 'long';
    if (g) return ko(g);
    e = fiche();
    if (enCombat(e)) return ko('Tu es dans un combat : repose-toi quand le MJ l\'aura terminé.');
    ecrire(function () {
      p.tkRest(e, long ? 'long' : 'court');
      if (long) { var patch = root.tylPVm.patch(e, root.tylPVm.longRest(root.tylPVm.of(e))), k; for (k in (patch || {})) e[k] = patch[k]; }
    });
    return ok();
  };

  /* ---------------- charges des objets : UN seul endroit ----------------
     Définition : don du MJ (mgifts) g.charges = {max, recharge:'l'|'c'|''} (champ absent aujourd'hui = repli inerte).
     Dépense : fiche de la joueuse x.chg[idDuDon] = nombre dépensé (la joueuse a le droit d'écrire sa fiche, pas mgifts). */
  function chargeDepensee(f, id) { return Math.max(0, int(f.x && f.x.chg && f.x.chg[id], 0)); }
  /* objet du groupe : compteur commun, somme des dépenses de toutes les fiches (chacune n'écrit que la sienne) */
  function depenseTotale(g, e) {
    var id = g.id, total = 0;
    if (g.pid !== 'all') return chargeDepensee(e, id);
    P().lib().forEach(function (f) { if (f.id !== e.id) total += chargeDepensee(f, id); });
    return total + chargeDepensee(e, id);
  }
  function chargesDef(g) {
    var def = g && g.charges;
    return def && int(def.max, 0) > 0 ? { max: Math.min(99, int(def.max, 0)), recharge: def.recharge === 'c' ? 'c' : 'l', vis: def.vis } : null;
  }
  /* ce que la joueuse voit : par défaut rien si le MJ a caché quelque chose de l'objet (le nombre de charges le trahirait) */
  /* dés et effet écrits dans le pouvoir VISIBLE. Deux dés différents : rien n'est lancé, on ne devine pas.
     Effet reconnu par le texte : d20, « pair … avantage » et « impair … désavantage » au prochain jet de caractéristique, d'attaque ou de sauvegarde. */
  function pouvoir(texte) {
    var t = String(texte || '').toLowerCase().replace(/’/g, '\'').replace(/\s+/g, ' '), pair, impair, re, m, x, de = [];
    function trois(s) { return !!s && /caractéristique/.test(s) && /attaque/.test(s) && /sauvegarde/.test(s); }
    pair = /(?:^|[^a-zà-ÿ])pair(?![a-zà-ÿ])[^.]{0,90}?[^a-zà-ÿ]avantage[^.]{0,30}?prochain jet ([^.]*)/.exec(t);
    impair = /(?:^|[^a-zà-ÿ])impair(?![a-zà-ÿ])[^.]{0,90}?[^a-zà-ÿ]désavantage[^.]{0,30}?prochain jet ([^.]*)/.exec(t);
    if (/d20(?!\d)/.test(t) && pair && impair && trois(pair[1]) && trois(impair[1])) return { effet: true, de: '' };
    re = /(^|[^a-zà-ÿ0-9])(\d{1,2}) ?d(4|6|8|10|12|20|100)( ?\+ ?\d{1,3}(?!\d| ?d))?(?![a-zà-ÿ0-9])/g;
    while ((m = re.exec(t))) {
      if (/^ ?charges?(?![a-zà-ÿ])/.test(t.slice(re.lastIndex))) continue;   /* « récupère 1d3 charges » n'est pas le pouvoir */
      x = m[2] + 'd' + m[3] + (m[4] || '').replace(/ /g, '');
      if (de.indexOf(x) < 0) de.push(x);
    }
    return { effet: false, de: de.length === 1 ? de[0] : '' };
  }
  d._pouvoir = pouvoir;   /* pour les tests */
  function pouvoirDe(g) { return pouvoir(sur(function () { return P().texteVu(g); }, '')); }
  /* avantage / désavantage en attente pour le prochain d20 (fiche : x.fortune = {a, d, n, nom}) */
  function fortune(e) { var f = e && e.x && e.x.fortune; return f && (f.a || f.d) ? { a: !!f.a, d: !!f.d, nom: String(f.nom || 'Objet') } : null; }
  function poserFortune(e, adv, nom) {
    var f = obj(e.x.fortune) ? e.x.fortune : {}, noms = f.a || f.d ? String(f.nom || '').split(' + ') : [];
    if (noms.indexOf(nom) < 0) noms.push(nom);
    e.x.fortune = { a: f.a || adv > 0 ? 1 : 0, d: f.d || adv < 0 ? 1 : 0, n: (f.a || f.d ? int(f.n, 0) : 0) + 1, nom: noms.join(' + ').slice(0, 120) };
  }
  /* le jet qui le prend : une seule fois. N'enlève pas l'« Annuler » d'une autre action en cours. */
  d.prendreFortune = function () {
    var e, f, avant;
    if (garde()) return null;
    e = fiche(); f = fortune(e);
    if (!f) return null;
    avant = dernier;
    ecrire(function () { e.x.fortune = null; });
    dernier = avant;
    return f;
  };
  function chargesDe(g, e) {
    var def = chargesDef(g), h = g && g.hid, visible;
    if (!def) return null;
    visible = typeof def.vis === 'boolean' ? def.vis : !(h && (h.nom || h.rar || h.har || (h.par && h.par.length)));
    if (!visible) return null;
    return { max: def.max, reste: def.max - Math.min(def.max, depenseTotale(g, e)), recharge: def.recharge };
  }
  function poserCharge(e, id, used) { e.x = e.x || {}; if (!obj(e.x.chg)) e.x.chg = {}; e.x.chg[id] = used; }
  /* opts.d20 : le dé déjà tiré d'un pouvoir « pair / impair » ; charge et effet partent ensemble, et s'annulent ensemble */
  d.charge = function (id, delta, opts) {
    var g = garde(), e, don, c, adv = 0;
    if (g) return ko(g);
    e = fiche(); delta = int(delta, 0);
    don = P().mesObjets().filter(function (x) { return x.id === id; })[0];
    c = don ? chargesDe(don, e) : null;
    if (!c) return ko('Cet objet n\'a pas de charges.');
    if (delta < 0 && c.reste < -delta) return ko('Plus de charge.');
    if (!delta || (delta > 0 && c.reste >= c.max)) return ko('Rien à changer.');
    var mienne = chargeDepensee(e, id);
    if (delta > 0 && !mienne) return ko('Tu ne peux rendre que les charges que tu as dépensées.');
    if (delta < 0 && opts && opts.d20 && pouvoirDe(don).effet) adv = opts.d20 % 2 ? -1 : 1;
    ecrire(function () { poserCharge(e, id, Math.max(0, mienne - clamp(delta, -c.reste, c.max))); if (adv) poserFortune(e, adv, P().migNm(don)); });
    return ok();
  };
  d.harmoniser = function (id, on) {
    var g = garde();
    if (g) return ko(g);
    dernier = null;
    P().harmoniser(id, !!on); verifie();
    return ok({ message: P().harmoniserMsg() });
  };

  /* ---------------- bourse et sac ---------------- */
  var PIECES = ['pp', 'po', 'pe', 'pa', 'pc'];
  d.bourse = function (piece, delta) {
    var g = garde(), p = P(), e, cur, nv;
    if (g) return ko(g);
    e = fiche(); delta = int(delta, 0);
    if (PIECES.indexOf(piece) < 0) return ko('Pièce inconnue.');
    cur = int(p.shGet(p.shOf(e), 'pieces.' + piece), 0); nv = clamp(cur + delta, 0, 9999999);
    if (nv === cur) return ko(delta < 0 ? 'Tu n\'en as plus.' : 'Rien à changer.');
    ecrire(function () { e.x = e.x || {}; poser(e.x, ['sheet', 'pieces', piece], nv); });
    return ok({ reste: nv });
  };
  var MOTS = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf', 'vingt'];
  /* quantité d'une ligne : « x2 », « (x2) », « 20 carreaux », « Deux dagues » ; ecrit(q) ne réécrit QUE la quantité */
  function quantite(line) {
    var m, q, w;
    function res(q0, debut, fin, ecrit) {
      var nom = (line.slice(0, debut) + ' ' + line.slice(fin)).replace(/\s+/g, ' ').replace(/^\s*[-•*]\s*/, '').replace(/^\s+|\s+$/g, '');
      nom = nom || line.replace(/^\s+|\s+$/g, '');
      return { q: q0, nom: nom.charAt(0).toUpperCase() + nom.slice(1), ecrit: ecrit };
    }
    function chiffres(start, len) { return function (n) { return line.slice(0, start) + n + line.slice(start + len); }; }
    /* « 1 dagues » ne se dit pas : à un ou zéro exemplaire d'un nom au pluriel, la ligne devient « Dagues x1 » */
    function singulier(n, debut, fin, ecrit) {
      var reste = line.slice(fin), coupe, tete;
      if (n >= 2 || !/^\S*[sx](?![A-Za-zÀ-ÿ'-])/.test(reste)) return ecrit(n);
      reste = reste.charAt(0).toUpperCase() + reste.slice(1);
      coupe = reste.search(/\s*[,;(]|\s*$/); tete = reste.slice(0, coupe);
      return line.slice(0, debut) + tete + ' x' + n + reste.slice(coupe);
    }
    if ((m = /\(\s*[x×]\s*(\d+)\s*\)/i.exec(line))) return res(+m[1], m.index, m.index + m[0].length, chiffres(m.index + m[0].indexOf(m[1]), m[1].length));
    if ((m = /\s[x×]\s*(\d+)(?=\s*$|\s*[,;.(])/i.exec(line))) return res(+m[1], m.index, m.index + m[0].length, (function (mm, chif) {
      /* « x1 » en fin de ligne : on l'enlève, la ligne retrouve son texte (sauf si, sans lui, elle voudrait dire une autre quantité) */
      return function (n) {
        if (n === 1 && /^ x\d+\s*$/.test(line.slice(mm.index))) { var s = line.slice(0, mm.index) + line.slice(mm.index + mm[0].length); if (quantite(s).q === 1) return s; }
        return chif(n);
      };
    })(m, chiffres(m.index + m[0].length - m[1].length, m[1].length)));
    /* « 30 m de corde », « 2 kg de farine » : une mesure, pas une quantité */
    if ((m = /^(\s*(?:[-•*]\s*)?)(\d+)(\s*[x×])?\s+(?=[^\d\s])/.exec(line)) && (m[3] || !/^(m|cm|mm|km|mètres?|metres?|pieds?|kg|g|mg|l|cl|ml|litres?)(?![A-Za-zÀ-ÿ-])/i.test(line.slice(m[0].length)))) {
      var chif = chiffres(m[1].length, m[2].length), d0 = m[1].length, f0 = m[0].length;
      return res(+m[2], d0, f0, function (n) { return singulier(n, d0, f0, chif); });
    }
    m = /^(\s*(?:[-•*]\s*)?)([A-Za-zÀ-ÿ-]+)(\s+)(?=\S)/.exec(line);
    w = m ? m[2].toLowerCase() : '';
    q = w === 'une' ? 1 : MOTS.indexOf(w);
    if (q >= 2) {
      var mm = m, debut = m[1].length, apres = m[0].length;
      return res(q, debut, debut + m[2].length, function (n) {
        return singulier(n, debut, apres, function () {
          var t = n >= 2 && n < MOTS.length ? MOTS[n] : String(n);
          if (/^[A-ZÀ-Þ]/.test(mm[2]) && n >= 2 && n < MOTS.length) t = t.charAt(0).toUpperCase() + t.slice(1);
          return mm[1] + t + line.slice(debut + mm[2].length);
        });
      });
    }
    return { q: 1, nom: line.replace(/^\s*[-•*]\s*/, '').replace(/^\s+|\s+$/g, ''), ecrit: function (n) { var fin = /\s*$/.exec(line)[0]; return line.slice(0, line.length - fin.length) + ' x' + n + fin; } };
  }
  d._quantite = quantite;   /* pour les tests */
  function article(line, i) {
    var q = quantite(line), T = root.tylTabs, it = T ? sur(function () { return T.parseBag(q.nom.replace(/[,;]/g, ' '))[0]; }, null) : null;
    var argent = /^\s*\d+\s*(po|pa|pc|pp|pe|pi[eè]ces?)\b/i.test(line);
    return { i: i, nom: q.nom, qte: q.q, type: argent ? 'argent' : it && it.heal ? 'soin' : it && it.usable ? 'consommable' : 'objet', utilisable: !!(it && it.usable && !argent), soin: it && it.heal ? it.heal : '', de: it && it.dice ? it.dice : '' };
  }
  function lignes(e) { return String((e.x && e.x.equip) || '').split('\n'); }
  function sacDe(e) { return lignes(e).map(function (l, i) { return /\S/.test(l) ? article(l, i) : null; }).filter(function (x) { return x; }); }
  function changerQte(i, delta, nom, opts, soin) {
    var g = garde(), e, l, q, n;
    if (g) return ko(g);
    e = fiche(); l = lignes(e); i = int(i, -1);
    if (!l[i] || !/\S/.test(l[i])) return ko('Objet introuvable.');
    q = quantite(l[i]);
    if (nom != null && q.nom !== nom) return ko('Ton sac a changé : recommence.');
    n = clamp(q.q + int(delta, 0), 0, 9999);
    if (n === q.q) return ko(int(delta, 0) < 0 ? 'Il n\'en reste plus.' : 'Rien à changer.');
    var a = article(l[i], i);
    l[i] = q.ecrit(n);
    ecrire(function () {
      e.x = e.x || {}; e.x.equip = l.join('\n');
      if (soin) { var patch = root.tylPVm.patch(e, root.tylPVm.bump(root.tylPVm.of(e), soin)), k; for (k in (patch || {})) e[k] = patch[k]; }
    }, opts);
    return ok({ nom: a.nom, qte: n, de: a.de, soin: !!a.soin });
  }
  d.sacQte = function (i, delta, nom) { return changerQte(i, delta, nom); };
  d.sacAjouter = function (texte) {
    var g = garde(), e, t, i;
    if (g) return ko(g);
    e = fiche(); t = String(texte == null ? '' : texte).replace(/\s+/g, ' ').replace(/^ | $/g, '').slice(0, 200);
    if (!t) return ko('Écris le nom de l\'objet.');
    var old = String((e.x && e.x.equip) || '');
    var nv = old + (old && !/\n$/.test(old) ? '\n' : '') + t;
    if (nv.length > 4000) return ko('Ton sac est plein : retire d\'abord quelque chose.');
    i = nv.split('\n').length - 1;
    ecrire(function () { e.x = e.x || {}; e.x.equip = nv; });
    return ok({ i: i });
  };
  d.sacRetirer = function (i, nom) {
    var g = garde(), e, l;
    if (g) return ko(g);
    e = fiche(); l = lignes(e); i = int(i, -1);
    if (!l[i] || !/\S/.test(l[i])) return ko('Objet introuvable.');
    if (nom != null && quantite(l[i]).nom !== nom) return ko('Ton sac a changé : recommence.');
    l.splice(i, 1);
    ecrire(function () { e.x.equip = l.join('\n'); });
    return ok();
  };
  /* dépense un exemplaire. opts.total (soin déjà tiré) : appliqué tout de suite, annulé avec l'objet. Sinon la réponse donne `de` :
     l'appelant lance le dé puis appelle d.pv(total, {joindre:true, soin:nom}). */
  d.sacUtiliser = function (i, opts) {
    var e = fiche(), l = e ? lignes(e)[int(i, -1)] : null, a = l ? article(l, i) : null, total = opts ? int(opts.total, 0) : 0, c, r;
    if (a && !a.utilisable) return ko('Cet objet ne s\'utilise pas d\'ici.');
    c = e ? moiCombat() : null;
    r = changerQte(i, -1, opts && opts.nom, null, !c && a && a.soin ? total : 0);
    if (r.ok && c && a.soin && total) d.pv(total, { soin: 'utilise ' + a.nom });
    return r;
  };

  /* ---------------- sorts ---------------- */
  d.lancerSort = function (sid, opts) {
    var g = garde(), p = P(), e, r, s, u, slot, c, err, res, simple, kind, eco, lv, parts, cf, i;
    if (g) return ko(g);
    e = fiche(); r = p.spell(sid); opts = opts || {};
    if (!r) return ko('Sort introuvable.');
    s = p.tkSlots(e); u = p.tkUse(e); c = moiCombat(); simple = p.simple(); kind = p.spellKind(r);
    if (c && p.S().activeId) {
      if (!simple) return ko('En combat complet, lance tes sorts depuis l\'écran de combat.');
      eco = p.ecoOf(c);
      if (kind !== 'r' && p.S().activeId !== c.id) return ko('Ce n\'est pas ton tour.');
      if (eco[kind]) return ko(kind === 'b' ? 'Tu as déjà utilisé ton action bonus.' : kind === 'r' ? 'Tu as déjà utilisé ta réaction.' : 'Tu as déjà utilisé ton action.');
    }
    slot = int(opts.niv, 0);
    if (r.l > 0) {
      if (slot && slot < r.l) return ko(r.n + ' demande un emplacement de niveau ' + r.l + ' au moins.');
      if (!slot) {
        for (i = r.l; i <= 9 && !slot; i++) if ((s.slots[i - 1] || 0) - int(u.sl[i], 0) > 0) slot = i;
        if (!slot) slot = s.pact && s.pact.lvl >= r.l ? s.pact.lvl : r.l;
      }
    }
    err = p.tkCast(e, r, slot, true).err;
    if (err) return ko(err);
    /* emplacement de pacte : le sort part au niveau du pacte */
    lv = r.l && s.pact && s.pact.lvl >= r.l && !((s.slots[slot - 1] || 0) - int(u.sl[slot], 0) > 0) ? s.pact.lvl : slot;
    var cibles = null;
    if (r.e === 'Bless') {
      var permis = d.beniCibles().liste.map(function (x) { return x.pid; }), max = 2 + lv;
      cibles = (opts.cibles || []).filter(function (id, k, l) { return permis.indexOf(id) >= 0 && l.indexOf(id) === k; });
      if (cibles.length > max) return ko(r.n + ' : ' + max + ' cibles au plus à ce niveau.');
    }
    var ecrit = ecrire(function () { res = p.tkCast(e, r, slot); if (cibles) { e.x = e.x || {}; e.x.benis = cibles; } }) > 0, inne = innes(p.byLib(e.id) || e).filter(function (x) { return x.e === sid; })[0];
    cf = p.castFor(e, p.spellAb(r, e)); parts = sur(function () { return p.parties(r, lv, cf); }, []);
    if (c && simple && p.S().activeId) viaPj({ t: 'eco', actor: c.id, k: kind, v: 1 }, c);
    else if (c && r.k && res.replaced) p.send({ t: 'say', actor: c.id, text: 'perd sa concentration sur ' + res.replaced });
    return ok({ nom: r.n, niv: r.l ? lv : 0, remplace: res.replaced || '', des: parts.map(function (x) { return { d: x.d, t: x.t || '' }; }), attaque: r.at ? cf.atk : null, dd: r.sv ? cf.dc : null, sauvegarde: r.sv || '', soin: !!r.hd, ecrit: ecrit, inne: inne ? { max: inne.max, reste: inne.reste } : null });
  };

  /* utilisations d'un sort hors emplacements (accordé par le MJ, ou lanceur sans emplacements) : les compteurs « sp: » de tkRes */
  function innes(e) {
    var p = P(), rs = p.tkUse(e).rs;
    return p.tkRes(e).filter(function (r) { return r.k.indexOf('sp:') === 0; }).map(function (r) {
      var id = r.k.slice(3), s = p.spell(id);
      return { e: id, n: s ? s.n : id, max: r.max, reste: r.max - Math.min(r.max, int(rs[r.k], 0)), recharge: r.r };
    });
  }

  /* ---------------- Bénédiction (règle 2024) : UN seul endroit ----------------
     Cibles = library/<lanceuse>.x.benis [pid] ; elles ne comptent que tant que SA concentration sur le sort tient et qu'elle est debout. */
  function nomBene() { var s = P().spell('Bless'); return s ? s.n : 'Bénédiction'; }
  function combattant(f) { return P().S().combatants.filter(function (x) { return x.libId === f.id; })[0]; }
  function debout(f) {
    var c = root.tylPVm.inCombat(P().S(), f.id) ? combattant(f) : null;
    return (c ? c.hp : root.tylPVm.of(f).hp) > 0;
  }
  function cachee(f) { var c = combattant(f); return !!(c && c.hid); }
  /* les personnages joueurs, avec ma fiche telle que je la vois */
  function groupe(e) {
    var l = P().groupe().map(function (f) { return f.id === e.id ? e : f; });
    if (l.indexOf(e) < 0) l.unshift(e);
    return l;
  }
  function benie(moi) {
    var nom = nomBene(), l = groupe(moi), i, f, x;
    for (i = 0; i < l.length; i++) {
      f = l[i]; x = f.x;
      if (!x || !x.use || x.use.conc !== nom || !(x.benis instanceof Array) || x.benis.indexOf(moi.id) < 0) continue;
      if (!debout(f)) continue;
      return { par: f.name };
    }
    return null;
  }
  d.beniCibles = function () {
    var e = fiche();
    if (!e) return { liste: [] };
    return { liste: groupe(e).filter(function (f) { if (f.id === e.id) return true; return !cachee(f); }).map(function (f) { return { pid: f.id, nom: f.name, moi: f.id === e.id }; }) };
  };
  /* à 0 PV (quelle qu'en soit la cause) la lanceuse perd ses cibles : son appareil les efface, les soins ne les ramènent pas */
  var essaiBene = '';
  function soldeBene() {
    var p = P(), e = p && fiche(), x = e && e.x, a, cle;
    if (!x || p.lectureSeule() || !(x.benis instanceof Array) || !x.benis.length || !x.use || x.use.conc !== nomBene() || debout(e)) return;
    a = x.benis; cle = e.id + JSON.stringify(a);
    if (cle === essaiBene) return;   /* écriture refusée : pas de boucle */
    essaiBene = cle;
    changer(e, ['x', 'benis'], null);
    envoyer(e.id, [{ p: ['x', 'benis'], a: a, b: null }], 'b');
    setTimeout(function () { essaiBene = ''; }, 10000);
  }

  /* ---------------- jets ---------------- */
  function cleJets(e) { return 'tyl-nv-jets-' + e.id; }
  function journal(e) { try { var a = JSON.parse(root.localStorage.getItem(cleJets(e)) || '[]'); return a instanceof Array ? a.slice(0, 8) : []; } catch (x) { return []; } }
  /* o = {nom, total, detail, expr, nat, remplace:true (corrige la dernière ligne du journal local)} ; part au MJ si « Montrer mes jets » */
  d.jet = function (o) {
    var p = P(), e = fiche(), c, a, r, nom, total, detail;
    if (!e) return ko('Aucun personnage ne t\'est attribué.');
    o = o || {}; nom = String(o.nom || 'Jet').slice(0, 60); total = int(o.total, 0); detail = String(o.detail || '').slice(0, 160);
    a = journal(e); if (o.remplace && a.length) a.shift();
    a.unshift({ nom: nom, total: total, detail: detail });
    try { root.localStorage.setItem(cleJets(e), JSON.stringify(a.slice(0, 8))); } catch (x) { /* stockage indisponible */ }
    if (!p.partageJets()) { verifie(); return ok({ envoye: false }); }
    if (!p.actCol()) { verifie(); return ko('Connexion au MJ indisponible.'); }
    c = p.myC();
    if (c && p.simple() && root.tylPJ) {
      r = { t: 'roll', actor: c.id, title: nom, expr: /^[0-9d+\- ]{1,40}$/.test(String(o.expr || '')) ? String(o.expr) : '1d20', total: clamp(total, -999, 9999), nat: clamp(int(o.nat, 0), 0, 20) };
      if (root.tylPJ.check(r, c, p.S())) r = null;
    } else r = null;
    p.send(r || { t: 'say', actor: c ? c.id : '', who: e.name, text: 'jet de ' + nom + ' : ' + total + (detail ? ' (' + detail + ')' : '') });
    verifie();
    return ok({ envoye: true });
  };

  /* retire la ligne d'un jet annulé du journal de l'appareil (ce qui est parti au MJ reste chez lui) */
  d.oublierJet = function (o) {
    var e = fiche(), a, i;
    if (!e || !o) return;
    a = journal(e);
    for (i = 0; i < a.length; i++) if (a[i].total === int(o.total, 0) && a[i].detail === String(o.detail || '').slice(0, 160)) { a.splice(i, 1); break; }
    try { root.localStorage.setItem(cleJets(e), JSON.stringify(a)); } catch (x) { /* stockage indisponible */ }
    verifie();
  };

  /* ---------------- ce que l'écran de combat lit en plus de etat() : rien que le personnage de la joueuse ---------------- */
  d.cbt = {
    moi: function () { var c = P().myC(); return c ? clone(c) : null; },
    /* attaque, dégâts ou sort de zone envoyés au MJ (combat-coups.js revérifie tout) */
    coup: function (a) {
      var p = P(), c = p.myC(), g = garde(), why;
      if (g) return ko(g);
      if (!c || !root.tylCoups) return ko('Tu n\'es pas dans un combat.');
      if (!p.actCol()) return ko('Connexion au MJ indisponible.');
      why = root.tylCoups.check(a, c, p.S());
      if (why) return ko('Envoi impossible : ' + why + '.');
      p.send(a);
      return ok();
    },
    extra: function () { return P().extra(); },
    epuisement: function () { return !!P().exhOn(); },
    opportunite: function () { var c = P().myC(), oa = P().S().oa; return !!(c && oa && oa.some(function (o) { return o.h === c.id; })); },
    compagnons: function () {
      var me = P().myC();
      if (!me) return [];
      return P().S().combatants.filter(function (x) { return x.owner === me.id && x.id !== me.id; }).map(function (x) { return { nom: x.name, pv: x.hp + ' / ' + x.max + ' PV', conds: (x.conds || []).join(', ') }; });
    },
    sac: function () { var e = fiche(), x = (e && e.x) || {}; return { equip: String(x.equip || ''), bagt: clone(x.bagt) }; },
    jet: function (o) {
      var p = P(), c = p.myC(), a;
      if (!c || !root.tylPJ) return;
      a = { t: 'roll', actor: c.id, title: String(o.title).slice(0, 60), expr: String(o.expr || '1d20'), total: int(o.total, 0), nat: int(o.nat, 0) };
      if (!root.tylPJ.check(a, c, p.S())) p.send(a);
    }
  };

  /* ---------------- combat : actions ---------------- */
  function fauxPa(data) { var b = { dataset: data }; P().pvClic({ target: { closest: function (s) { return s === '[data-pa]' ? b : null; } } }); }
  d.rejoindre = function () {
    var g = garde(), p = P();
    if (g) return ko(g);
    if (p.myC()) return ko('Tu es déjà dans le combat.');
    if (!p.canJoin()) return ko('Aucun combat n\'est préparé.');
    if (!p.actCol()) return ko('Connexion au MJ indisponible.');
    dernier = null; fauxPa({ pa: 'join' }); verifie();
    return ok();
  };
  d.finTour = function () {
    var g = garde();
    if (g) return ko(g);
    if (!moiCombat() || !monTour()) return ko('Ce n\'est pas ton tour.');
    return envoiMj({ t: 'end', actor: acteur().id });
  };
  d.eco = function (k, v) {
    var g = garde(), p = P(), c, a;
    if (g) return ko(g);
    c = moiCombat();
    if (!c) return ko('Tu n\'es pas dans un combat.');
    if (p.simple()) return viaPj({ t: 'eco', actor: c.id, k: k, v: v ? 1 : 0 }, c);
    a = acteur();
    if (k === 'a') return envoiMj({ t: 'say', actor: a.id, text: 'utilise son action', eco: 'a' });
    if (k !== 'b' && k !== 'r') return ko('Case inconnue.');
    return envoiMj({ t: 'say', actor: a.id, text: 'utilise son ' + (k === 'b' ? 'action bonus' : 'réaction'), eco: k });
  };
  d.jetContreMort = function () {
    var g = garde(), p = P(), c, nat, val, bene = 0, r, f, adv, autre;
    if (g) return ko(g);
    c = moiCombat();
    if (!c || c.hp > 0) return ko('Tu n\'as pas à faire ce jet.');
    nat = p.alea(20);
    f = fortune(fiche()); adv = f ? (f.a && f.d ? 0 : f.a ? 1 : -1) : 0;
    if (adv) { autre = p.alea(20); nat = adv > 0 ? Math.max(nat, autre) : Math.min(nat, autre); }
    val = nat;
    /* c'est un jet de sauvegarde : Bénédiction compte. Le MJ reçoit le total ; le 1 et le 20 naturels restent tels quels, et un total ne devient jamais un 20 */
    if (sur(function () { return benie(fiche()); }, null)) { bene = p.alea(4); if (nat !== 1 && nat !== 20) val = Math.min(19, nat + bene); }
    r = envoiMj({ t: 'death', actor: c.id, nat: val });
    if (r.ok) {
      r.nat = val; r.benie = !!bene && val !== nat;
      if (f) { d.prendreFortune(); r.fortune = (adv > 0 ? 'Avec avantage' : adv < 0 ? 'Avec désavantage' : 'Avantage et désavantage se compensent') + ', ' + f.nom; }
    }
    return r;
  };
  d.capacite = function (k) {
    var g = garde(), p = P(), e, c, cp, why;
    if (g) return ko(g);
    e = fiche(); c = moiCombat();
    if (!c) return ko('Les capacités de combat se jouent dans un combat.');
    cp = p.capList(e).filter(function (x) { return x.k === k; })[0];
    if (!cp) return ko('Capacité introuvable.');
    why = p.capWhy(e, cp, c, monTour());
    if (why) return ko(cp.n + ' : ' + why + '.');
    ecrire(function () { p.capUse(k); });
    dernier = null;
    return ok();
  };

  /* ---------------- notes et histoire (Saga) ---------------- */
  d.notes = function () {
    var p = P();
    if (!p || !fiche()) return [];
    return sur(function () { return p.mesNotes().map(function (n) { return { id: String(n.id || ''), titre: String(n.title || ''), texte: String(n.text || ''), cat: String(n.cat || ''), epingle: !!n.pin, maj: int(n.upd, 0), reponse: String(n.reply || '') }; }); }, []);
  };
  d.categoriesNotes = function () { var p = P(); return p ? p.categories().slice() : []; };
  d.noter = function (o) {
    var g = garde(), titre, texte, cats;
    if (g) return ko(g);
    o = o || {}; texte = String(o.texte || '').slice(0, 4000); titre = String(o.titre || '').replace(/^\s+|\s+$/g, '').slice(0, 120); cats = P().categories();
    if (!titre && !/\S/.test(texte)) return ko('Écris quelque chose.');
    if (!titre) titre = texte.replace(/\s+/g, ' ').replace(/^ /, '').slice(0, 40);
    var r = P().noter(titre, texte, cats.indexOf(o.cat) >= 0 ? o.cat : 'Autre', fiche(), /^n[a-z0-9]{6,30}$/.test(o.id || '') ? o.id : '');
    verifie();
    return ok({ id: r.id, fin: r.fin.then(function (m) { verifie(); return m ? ko(m) : ok(); }) });
  };
  d.effacerNote = function (id) {
    var g = garde();
    if (g) return ko(g);
    if (!d.notes().some(function (n) { return n.id === id; })) return ko('Note introuvable.');
    P().effacerNote(id); verifie();
    return ok();
  };
  d.histoire = function () {
    var p = P();
    if (!p) return [];
    return sur(function () {
      return p.histoire().filter(function (e) { return e && e.pub; }).sort(function (a, b) { return int(a.ord, 0) - int(b.ord, 0); })
        .map(function (e) { return { titre: String(e.title || 'Sans titre'), date: String(e.date || ''), texte: String(e.text || '') }; });
    }, []);
  };

  /* ---------------- ouvertures (écrans existants) ---------------- */
  function bouton(id, quoi) {
    var b = root.document && root.document.getElementById(id);
    if (!b || b.hidden) return ko(quoi + ' n\'est pas disponible.');
    b.click(); return ok();
  }
  d.ouvrirTableau = function () {
    var B = root.tylBoardPlayer;
    if (!B) return ko('Le tableau n\'est pas disponible.');
    B.open(root.document.activeElement); return ok();
  };
  d.ouvrirDecks = function () {
    if (!root.tylDK || !root.tylDK.open || !(root.tylDK.nb && root.tylDK.nb() > 0)) return ko('Aucun deck pour l\'instant.');
    root.tylDK.open(); return ok();
  };
  d.ouvrirLivre = function () { return bouton('pvLivreBtn', 'Le livre'); };
  /* section : id d'un bloc de l'ancienne vue (pvEditBox, pvShEq, pvSpellBox, pvNotesBox, pvMapBox...) ou 'combat' */
  d.ouvrirFiche = function (section) {
    if (!NV.ancienne) return ko('Ancienne vue indisponible.');
    NV.ancienne(function () { P().allerFiche(section || 'pvEditBox'); });
    return ok();
  };

  /* chaque action rend r.ecriture : le numéro de CE qu'elle a écrit (0 : rien d'annulable) */
  ['pv', 'degats', 'pvTemp', 'emplacement', 'ressource', 'finConcentration', 'deVie', 'repos', 'charge', 'bourse', 'sacQte', 'sacAjouter', 'sacRetirer', 'sacUtiliser', 'lancerSort', 'capacite'].forEach(function (nom) {
    var f = d[nom];
    d[nom] = function () {
      var avant = touches, r = f.apply(d, arguments);
      if (r) r.ecriture = touches > avant && dernier ? dernier.n : 0;
      return r;
    };
  });

  /* ---------------- état ---------------- */
  function mjEnLigne() {
    var l = P().players(), i;
    for (i = 0; i < l.length; i++) if (l[i].id === '_mj') return Date.now() - int(l[i].at, 0) < 100000;
    return false;
  }
  function vide(raison) {
    return { pid: null, nom: '', img: '', race: '', classes: [], niveau: 0, lectureSeule: true, raison: raison, ca: null, vitesse: '', init: null, maitrise: null, ab: {}, mod: {},
      pv: { act: null, max: null, temp: 0, modifiable: false, raison: raison }, conc: '', sauv: [], comp: [], attaques: [], critique: 20, emplacements: [], pacte: null, ressources: [], innes: [], desVie: [],
      magie: [], sorts: [], deck: null, nbDecks: 0, bourse: { pp: 0, po: 0, pe: 0, pa: 0, pc: 0 }, sac: [], objets: [], jets: [], benie: null, attente: false, perte: '', combat: null, lieuGroupe: lieuGroupe(), tableau: tableau(), mjEnLigne: !!(P() && mjEnLigne()) };
  }
  function lieuGroupe() { var p = P(); return p && p.lieuGroupe ? p.lieuGroupe() : ''; }
  function tableau() {
    var B = root.tylBoardPlayer, s = B ? sur(function () { return B.state(); }, null) : null;
    return { montre: !!(s && s.shown), id: s && s.shown ? String(s.bid || '') : '' };
  }
  function attaques(e) {
    var p = P(), c = p.myC(), who = c || { id: 'nv', kind: 'pj', libId: e.id, name: e.name }, raw = p.atksRaw(who), noms = { 'FOR': 'Force', 'DEX': 'Dextérité' };
    if (!raw.length && e.x && e.x.atk instanceof Array) {
      return e.x.atk.slice(0, 12).map(function (a, i) { return { i: i, nom: String(a.n || 'Arme'), bonus: int(a.b, 0), lignes: [['bonus de ta fiche', int(a.b, 0)]], des: p.parseDmg(String(a.d || '') + ' ' + String(a.t || '')).map(function (z) { return { d: z.d, t: z.t || '' }; }), portee: '' }; });
    }
    return raw.slice(0, 12).map(function (x, i) {
      var m = sur(function () { return p.arModel(who, i, {}); }, null);
      return { i: i, nom: x.n, bonus: m ? m.bonus : x.b, lignes: (m ? m.lines : [['bonus de ta fiche', x.b]]).map(function (l) { return [noms[l[0]] || l[0], l[1]]; }),
        des: (m ? m.parts : x.dmg || []).map(function (z) { return { d: z.d, t: z.t || '' }; }), portee: m ? (m.rgTxt || (m.mel === false ? 'à distance' : '')) : '' };
    });
  }
  function sorts(e) {
    var p = P(), K = root.tylDK, rows = p.mesSorts(), dv = K && K.deckView ? sur(function () { return K.deckView(rows); }, null) : null;
    return rows.map(function (r) {
      var cf = p.castFor(e, p.spellAb(r, e)), parts = sur(function () { return p.parties(r, r.l, cf); }, []);
      return { e: r.e, n: r.n, niv: r.l, ecole: r.s || '', temps: r.t || '', portee: r.r || '', duree: r.d || '', conc: !!r.k, rituel: !!r.q, des: parts.map(function (x) { return x.d; }).join(' + '), typeDegats: r.dt || '', soin: !!r.hd,
        attaque: !!r.at, bonus: r.at ? cf.atk : null, sauvegarde: r.sv || '', dd: r.sv ? cf.dc : null, texte: r.x || '', superieur: r.h || '', deck: !!(dv && dv.set[r.e]), favori: !!(dv && dv.fav[r.e]) };
    });
  }
  function objets(e) {
    var p = P();
    return p.mesObjets().map(function (g) {
      var o = p.migObj(g), hd = g.hid || {}, hp = {};
      (hd.par || []).forEach(function (j) { hp[j] = 1; });
      var desc = p.miParas(o).map(function (t, j) { return hp[j] || (o.ps && typeof o.ps[j] === 'number') ? 'Propriété encore inconnue' : String(t).replace(/^\s+|\s+$/g, ''); }).join('\n\n');
      var harmo = !!(o.a && !hd.har), c = chargesDe(g, e), pv = c ? pouvoirDe(g) : { effet: false, de: '' };
      return { de: pv.de, effet: pv.effet, id: g.id, nom: p.migNm(g), desc: desc, type: String(o.lc || o.ty || ''), rarete: hd.rar ? '' : String(p.rarete(o.mk)), note: String(g.note || ''), groupe: g.pid === 'all',
        harmonisable: harmo, harmonise: harmo && !!g.harm, charges: c };
    });
  }
  /* même partage que la vue publiée par le MJ : un PJ ou un compagnon de PJ montre ses chiffres, jamais un ennemi */
  function estAllie(x, p) { var o = x.owner ? p.byId(x.owner) : null; return x.kind === 'pj' || !!(o && o.kind === 'pj'); }
  function combat(e) {
    var p = P(), S = p.S(), c = p.myC(), act = p.byId(S.activeId), simple = p.simple(), view = simple && root.tylPJ && root.tylPJ.view ? root.tylPJ.view() : null;
    if (S.won || !S.combatants.length || (!c && !p.canJoin())) return null;
    var kid = c && act && act.owner === c.id ? act : null, me = kid || c, eco = me ? p.ecoOf(me) : { a: 0, b: 0, r: 0 };
    var liste = simple && root.tylPJ && view ? root.tylPJ.orderOf(view) : p.sorted();
    return { mode: simple ? 'simple' : 'complet', inscrit: !!c, peutRejoindre: !c && p.canJoin(), round: S.round, commence: !!(S.activeId || (view && view.foe) || S.round > 1), monId: c ? c.id : '', monTour: !!(c && act && (act.id === c.id || kid)),
      compagnon: kid ? kid.name : '', aQui: act && (estAllie(act, p) || !(act.hid || (act.owner && p.byId(act.owner) && p.byId(act.owner).hid))) ? act.name : (S.activeId || (view && view.foe) || S.round > 1 ? 'un ennemi' : ''),
      ordre: liste.filter(function (x) { return estAllie(x, p) || !(x.hid || (x.owner && p.byId(x.owner) && p.byId(x.owner).hid)); }).map(function (x) {
        var pj = estAllie(x, p);
        return { id: x.id, nom: x.name, moi: !!(c && x.id === c.id), allie: pj, actif: S.activeId === x.id, pv: pj ? x.hp : null, max: pj ? x.max : null,
          etat: pj ? '' : (simple && root.tylPJ ? root.tylPJ.wordOf(x) : p.healthWord(x)), aTerre: x.hp <= 0, conditions: (x.conds || []).slice() };
      }),
      action: !!eco.a, bonus: !!eco.b, reaction: !!eco.r, coups: c && c.co && c.co.l ? c.co.l : [],   /* réponses du MJ aux attaques */
      conditions: c ? (c.conds || []).map(function (k) { var du = p.durOf(c, k); return { nom: k, desc: p.cdesc(k), rounds: du ? du.n : null }; }) : [],
      mort: c && c.hp <= 0 ? { s: c.ds ? c.ds.s : 0, f: c.ds ? c.ds.f : 0 } : null,
      capacites: c && !kid ? p.capList(e).map(function (cp) { return { k: cp.k, nom: cp.n, cout: cp.cost, desc: cp.d, reste: p.capLeft(e, cp.res), raison: p.capWhy(e, cp, c, !!(act && act.id === c.id)) }; }) : [],
      attente: p.statut().pending, message: p.statut().msg, erreur: p.statut().err };
  }
  d.etat = function () {
    var p = P(), e = fiche();
    if (!p) return vide('La page n\'est pas prête.');
    if (!e) return vide(p.chargement() ? 'Chargement…' : 'Le MJ doit t\'attribuer un personnage.');
    var x = e.x || {}, s = vide(''), c = moiCombat(), M = root.tylPVm, ro = p.lectureSeule(), v, u, ab, pb, sh, inC;
    s.pid = e.id; s.nom = e.name; s.img = e.img || ''; s.race = String(x.race || '');
    s.classes = sur(function () { return p.classesFromX(x).filter(function (k) { return k.n; }).map(function (k) { return { n: k.n, lv: k.lv, sub: k.sub || k.sub2 || '' }; }); }, []);
    s.lectureSeule = ro; s.raison = ro ? 'Ton compte est en lecture seule.' : '';
    s.ca = c ? c.ac : e.ac; s.vitesse = String(x.speed || '9 m'); s.init = e.b;
    inC = !!c && enCombat(e);
    if (inC) { v = p.simple() ? pvVus(c) : { hp: Math.max(0, c.hp | 0), temp: Math.max(0, c.temp | 0) }; s.pv = { act: v.hp, max: Math.max(1, c.max | 0), temp: v.temp, modifiable: !ro && p.simple(), raison: p.simple() ? '' : 'En combat complet, c\'est le MJ qui tient tes points de vie.' }; }
    else { v = M.of(e); s.pv = { act: v.hp, max: v.max, temp: v.temp, modifiable: !ro, raison: s.raison }; }
    s.niveau = sur(function () { return p.shLevel(e); }, 1); s.maitrise = pb = sur(function () { return p.shPb(e); }, 2);
    ab = sur(function () { return p.shAbs(e); }, {}); s.ab = ab; s.mod = {}; Object.keys(ab).forEach(function (k) { s.mod[k] = mod(ab[k]); });
    sh = p.shOf(e);
    sur(function () {
      var sv = p.shSvOf(e, sh), sk = obj(sh.sk) ? sh.sk : {};
      s.sauv = p.ABIL.map(function (k) { var on = !!sv[k[0]]; return { k: k[0], nom: p.abNom(k[0]), bonus: mod(ab[k[0]]) + (on ? pb : 0), mod: mod(ab[k[0]]), maitrise: on }; });
      s.comp = p.SKILLS.map(function (k) { var lv = clamp(int(sk[k[0]], 0), 0, 2); return { nom: k[0], k: k[1], bonus: mod(ab[k[1]]) + pb * lv, mod: mod(ab[k[1]]), maitrise: lv }; });
    });
    s.attaques = sur(function () { return attaques(e); }, []);
    s.critique = sur(function () { return p.critMin(c, e); }, 20);
    u = p.tkUse(e); s.conc = u.conc || '';
    sur(function () {
      if (!p.tkOK(e)) return;
      var sl = p.tkSlots(e), hd = p.tkHD(e);
      sl.slots.forEach(function (mx, i) { if (mx > 0) s.emplacements.push({ niv: i + 1, max: mx, reste: mx - Math.min(mx, int(u.sl[i + 1], 0)) }); });
      if (sl.pact) s.pacte = { niv: sl.pact.lvl, max: sl.pact.n, reste: sl.pact.n - Math.min(sl.pact.n, u.pa) };
      s.ressources = p.tkRes(e).map(function (r) { return { cle: r.k, nom: r.n, max: r.max, reste: r.max - Math.min(r.max, int(u.rs[r.k], 0)), recharge: r.r, rc: r.rc || 0, desc: r.d || '' }; });
      s.innes = innes(e);
      s.desVie = Object.keys(hd).sort(function (a, b) { return b - a; }).map(function (f) { return { f: +f, max: hd[f], reste: hd[f] - Math.min(hd[f], int(u.hd[f], 0)) }; });
    });
    s.magie = sur(function () { return p.shCasters(e, true).map(function (z) { return { classe: z.n, niveau: z.lv, ab: z.k, abNom: p.abNom(z.k), dd: z.dc, attaque: z.atk }; }); }, []);
    s.sorts = sur(function () { return sorts(e); }, []);
    s.sorts.forEach(function (x) { var i = s.innes.filter(function (z) { return z.e === x.e; })[0]; x.inne = i ? { max: i.max, reste: i.reste, recharge: i.recharge } : null; });
    s.deck = sur(function () { var a = root.tylDK && root.tylDK.actif ? root.tylDK.actif() : null; return a ? { nom: a.nom, n: a.n, appliquer: !!a.todo } : null; }, null);
    s.nbDecks = sur(function () { return root.tylDK && root.tylDK.nb ? root.tylDK.nb() : 0; }, 0);
    PIECES.forEach(function (k) { s.bourse[k] = sur(function () { return int(p.shGet(sh, 'pieces.' + k), 0); }, 0); });
    s.sac = sur(function () { return sacDe(e); }, []);
    s.objets = sur(function () { return objets(e); }, []);
    s.fortune = fortune(e);
    s.jets = journal(e);
    s.benie = sur(function () { return benie(e); }, null);
    s.attente = attente(); s.perte = perte;
    s.combat = sur(function () { return combat(e); }, null);
    s.lieuGroupe = lieuGroupe(); s.tableau = tableau(); s.mjEnLigne = sur(mjEnLigne, false);
    return s;
  };

  /* ---------------- abonnement ---------------- */
  function verifie(force) {
    if (!subs.length) return;
    var e = d.etat(), sig = JSON.stringify(e);
    if (!force && sig === last) return;
    last = sig;
    subs.slice().forEach(function (fn) { try { fn(e); } catch (x) { if (root.console) root.console.error('nv abonné', x); } });
  }
  d.verifie = function (force) { soldeBene(); verifie(force); };
  d.abonne = function (fn) {
    subs.push(fn);
    return function () { var i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); };
  };
})(window);
