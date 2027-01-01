/* nv-heros.js : écran Héros de la nouvelle vue (armes, capacités et recharges, lancer les dés, derniers jets). ES5.
   Aucune règle ni écriture ici : les chiffres viennent de tylNV.d.etat(), les écritures passent par tylNV.d, les jets par tylNV.jets. */
(function (w) {
  'use strict';
  var NV = w.tylNV, doc = w.document;
  if (!NV || !NV.section) return;
  var el = NV.el, J = NV.jets;
  var E = null;                       /* dernier état peint */
  var armes = null, cap = null, des = null, log = null;   /* refaits à chaque monte */
  var confirme = null;                /* confirmation du repos long ouverte : {lache} */
  var abonne = false;
  var COURT = { 'for': 'Force', dex: 'Dextérité', con: 'Constitution', 'int': 'Intelligence', sag: 'Sagesse', cha: 'Charisme' };
  var ORDRE = ['for', 'dex', 'con', 'int', 'sag', 'cha'];

  /* verrou anti double toucher sur ce qui dépense (et sur les jets, qui consomment critique, attaque) ; chaque toucher ignoré le repousse */
  var VERROU = 700, verrous = {};
  function seul(cle) { var pris = !!verrous[cle]; clearTimeout(verrous[cle]); verrous[cle] = setTimeout(function () { delete verrous[cle]; }, VERROU); return !pris; }
  /* « Annuler » d'un dé : lié à SON écriture ; dé, PV et journal reviennent ensemble, ou rien */
  function defait(ecr, reste) {
    return function () {
      var n = ecr(), r;
      if (!n) return { ok: false, raison: 'Rien à annuler. ' + reste };
      r = NV.d.annuler(n);
      return r.ok ? r : { ok: false, raison: r.raison + ' ' + reste };
    };
  }

  function sg(n) { return (n < 0 ? '−' : '+') + Math.abs(n); }
  function btn(cls, txt, fn) { var b = el('button', cls, txt); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  function txt(n, t) { t = String(t); if (n.textContent !== t) n.textContent = t; }
  function att(n, k, v) { if (n.getAttribute(k) !== String(v)) n.setAttribute(k, v); }
  function etat() { return NV.d.etat(); }
  function de(nom) { return (/^[aeiouyéè]/i.test(nom) ? 'd\'' : 'de ') + nom; }
  function min1(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function pluriel(n, mot, mots) { return n + ' ' + (n > 1 ? mots : mot); }
  function refus(r) { if (r && !r.ok) NV.annonce(r.raison); return !r || r.ok; }
  /* refait le contenu seulement quand sa forme change ; le focus retrouve le même bouton */
  function forme(boite, sig, fabrique) {
    if (boite.nvSig === sig) return;
    var a = doc.activeElement, cle = a && boite.contains(a) ? a.getAttribute('data-k') : null, n;
    boite.nvSig = sig; boite.textContent = ''; fabrique(boite);
    if (cle) { n = boite.querySelector('[data-k="' + cle.replace(/["\\]/g, '\\$&') + '"]'); if (n && !n.disabled) n.focus({ preventScroll: true }); }
  }

  /* ---------------- jets ---------------- */
  function pret() { if (J && J.d20 && J.des) return true; NV.annonce('Les dés ne sont pas encore prêts : réessaie dans un instant.'); return false; }
  /* Bénédiction : +1d4 aux attaques et aux sauvegardes de qui est bénie (e.benie, calculé par la façade) ; jamais aux tests ni à l'initiative */
  function benir(e, mods) { if (e.benie) mods.push(['Bénédiction', '1d4']); return mods; }
  function d20(nom, mods, type, seuil) { if (pret()) return J.d20({ nom: nom, mods: mods, type: type, seuil: seuil }); }
  function test(k) { var e = etat(); d20('Test ' + de(COURT[k]), [[COURT[k], e.mod[k]]], 'test'); }
  function sauvegarde(k) {
    var e = etat(), s = e.sauv.filter(function (x) { return x.k === k; })[0];
    if (!s) return;
    var mods = [[s.nom, s.mod]];
    if (s.maitrise) mods.push(['Maîtrise', s.bonus - s.mod]);
    d20('Sauvegarde ' + de(s.nom), benir(e, mods), 'sauvegarde');
  }
  function competence(nom) {
    var e = etat(), c = e.comp.filter(function (x) { return x.nom === nom; })[0];
    if (!c) return;
    var mods = [[COURT[c.k], c.mod]];
    if (c.maitrise) mods.push([c.maitrise === 2 ? 'Expertise' : 'Maîtrise', c.bonus - c.mod]);
    d20(c.nom, mods, 'test');
  }
  function initTotal(e) { return typeof e.init === 'number' ? e.init : e.mod.dex; }
  function initiative() { var e = etat(); d20('Initiative', [['Dextérité', e.mod.dex], ['Divers', initTotal(e) - e.mod.dex]], 'test'); }

  /* ---------------- armes ---------------- */
  var TYPES = { perforant: 'perforants', tranchant: 'tranchants', contondant: 'contondants', radiant: 'radiants', 'nécrotique': 'nécrotiques', psychique: 'psychiques', feu: 'de feu', froid: 'de froid', foudre: 'de foudre', tonnerre: 'de tonnerre', acide: 'd\'acide', poison: 'de poison', force: 'de force' };
  function degatsLisibles(a) {
    var t = a.des.map(function (p) { var k = String(p.t || '').toLowerCase(), m = TYPES[k] || TYPES[k.replace(/s$/, '')] || p.t; return String(p.d).replace(/\s*([+\-])\s*/, function (x, s) { return s === '-' ? ' − ' : ' + '; }) + (m ? ' ' + m : ''); }).join(' et ');
    t = t || 'Dégâts non précisés';
    return t + (a.portee ? ', ' + (a.portee === 'à distance' ? '' : 'portée ') + a.portee : '');
  }
  function nomLigne(l) { return /^ma[iî]trise$/i.test(l) ? 'Maîtrise' : /^divers/i.test(l) ? 'Divers' : /^bonus de ta fiche$/i.test(l) ? 'Bonus de ta fiche' : l; }
  function nomAttaque(a) { return 'Toucher, ' + min1(a.nom); }
  function arme(i) { var e = etat(); return { e: e, a: e.attaques.filter(function (x) { return x.i === i; })[0] }; }
  function toucher(i) {
    var x = arme(i);
    if (!x.a || !seul('atk' + i)) return;
    var K = NV.coups;
    if (!K || !K.actif()) { jetToucher(x); return; }
    if (!K.joignable()) return;
    K.viser(x.a.nom, function (c) { K.avec(coupDe(x.a, c), function () { jetToucher(x); }); });
  }
  /* Champion : un 19 (ou 18) est aussi un coup critique, second dé compris (réglé par les jets) */
  function jetToucher(x) {
    d20(nomAttaque(x.a), benir(x.e, x.a.lignes.map(function (l) { return [nomLigne(l[0]), l[1]]; })), 'attaque', x.e.critique);
    peintCrit();
  }
  function coupDe(a, c) { return { t: 'atq', ref: NV.coups.ref(), tgt: c.id, nom: a.nom, arme: a.i }; }
  function vrais(i) {
    var x = arme(i), K = NV.coups;
    if (!x.a || !K || !K.actif() || !pret() || !seul('atk' + i) || !K.joignable()) return;
    K.viser(x.a.nom, function (c) { K.vrai(coupDe(x.a, c), function () { jetToucher(x); }); });
  }
  function degats(i) {
    var x = arme(i), a = x.a, K = NV.coups, st, parts;
    if (!a || !a.des.length || !pret() || !seul('dmg' + i)) return;
    st = K && K.degats(a.nom, '');
    if (!st) { jetDegats(x); return; }
    if (st.bloque) { NV.annonce(st.raison); return; }
    if (!K.joignable()) return;
    parts = a.des.map(function (p) { return { d: p.d, t: p.t || '' }; });
    function lancer() { J.critique(st.crit); K.avec({ t: 'dgt', ref: st.ref, nom: a.nom, parts: parts, vrais: st.vrai }, function () { jetDegats(x); }); }
    if (st.vrai) K.saisirDegats(a.nom, st, parts, lancer); else lancer();
  }
  function jetDegats(x) {
    var a = x.a, l, abil = null, k, mods = [], exprs, m, plat;
    exprs = a.des.map(function (p) { return p.d; });
    l = a.lignes[0] ? a.lignes[0][0] : '';
    for (k in COURT) if (COURT[k] === l) abil = k;
    /* modèle d'arme connu : la caractéristique et le reste (arme magique, style) ont chacun leur plaque */
    if (abil) {
      m = /([+\-]\d+)$/.exec(exprs[0]); plat = m ? parseInt(m[1], 10) : 0;
      if (m) exprs[0] = exprs[0].slice(0, -m[1].length);
      mods = [[l, x.e.mod[abil]], ['Divers', plat - x.e.mod[abil]]];
    }
    J.des({ nom: 'Dégâts, ' + min1(a.nom), expr: exprs.join('+'), mods: mods, unite: 'Dégâts' });
    peintCrit();
  }
  /* chaque jet posé, second dé compris, peut armer ou désarmer le critique */
  function surJournal() { peintCrit(); peintLog(); }
  /* en combat : « Dégâts » attend que l'attaque ait touché ; le MJ dit si c'est un critique */
  function peintCoups() {
    var K = NV.coups, combat = !!(K && K.actif());
    if (!armes || !E) return;
    Array.prototype.forEach.call(armes.querySelectorAll('.nv-arme'), function (r, i) {
      var a = E.attaques[i], dm = r.querySelector('.nv-dmg'), p = r.querySelector('.nv-cp-raison'), v = r.querySelector('.nv-cp-vrais'), st;
      if (!a || !dm) return;
      st = combat ? K.degats(a.nom, '') : null;
      dm.disabled = !a.des.length || !!(st && st.bloque);
      if (p) { p.hidden = !st; txt(p, !st ? '' : st.bloque ? 'Dégâts : ' + st.raison : 'Touché : ' + st.cible + (st.crit ? ' (critique)' : '') + '.'); }
      if (st) { txt(dm, st.crit && !st.bloque ? 'Dégâts critiques' : 'Dégâts'); dm.classList.toggle('nv-crit', !!(st.crit && !st.bloque)); att(dm, 'aria-label', (st.crit && !st.bloque ? 'Dégâts critiques, dés doublés, ' : 'Dégâts, ') + a.nom); }
      if (v) v.hidden = !combat;
    });
  }
  function peintCrit() {
    var on = !!(J && J.critiqueArmee && J.critiqueArmee() && !(NV.coups && NV.coups.actif()));
    if (!armes) return;
    var note = armes.parentNode.querySelector('.nv-critnote');
    if (note) { note.hidden = !on || !E || !E.attaques.length; txt(note, on ? 'Coup critique : les dés des prochains dégâts sont doublés.' : ''); }
    Array.prototype.forEach.call(armes.querySelectorAll('.nv-dmg'), function (b) {
      txt(b, on ? 'Dégâts critiques' : 'Dégâts'); b.classList.toggle('nv-crit', on);
      att(b, 'aria-label', (on ? 'Dégâts critiques, dés doublés, ' : 'Dégâts, ') + b.getAttribute('data-nom'));
    });
  }
  function monteArmes(boite) { armes = el('div', 'nv-armes'); boite.appendChild(armes); var n = el('p', 'nv-critnote'); n.setAttribute('role', 'status'); n.hidden = true; boite.appendChild(n); }
  function majArmes(e) {
    E = e;
    var l = e.attaques;
    forme(armes, l.length ? l.map(function (a) { return a.i + ':' + a.nom; }).join('|') : 'vide', function (b) {
      if (!l.length) {
        b.appendChild(el('p', 'nv-soft', 'Aucune arme sur ta fiche.'));
        b.appendChild(btn('nv-ouvre', 'Ajouter une arme dans ma fiche', function () { refus(NV.d.ouvrirFiche('pvEditBox')); })).setAttribute('data-k', 'fiche');
        return;
      }
      l.forEach(function (a) {
        var r = el('div', 'nv-row nv-arme'), d = el('div'), acts = el('div', 'nv-acts'), t, dm;
        d.appendChild(el('b', '', a.nom)); d.appendChild(el('p', 'nv-soft nv-num')); r.appendChild(d);
        t = btn('nv-atk nv-num', '', function () { toucher(a.i); }); t.setAttribute('data-k', 'atk' + a.i);
        dm = btn('nv-dmg', 'Dégâts', function () { degats(a.i); }); dm.setAttribute('data-k', 'dmg' + a.i); dm.setAttribute('data-nom', a.nom);
        acts.appendChild(t); acts.appendChild(dm);
        var v = btn('nv-cp-vrais', 'Vrais dés', function () { vrais(a.i); }); v.setAttribute('data-k', 'vrai' + a.i); v.setAttribute('aria-label', 'Vrais dés, ' + a.nom); v.hidden = true; acts.appendChild(v);
        var rs = el('p', 'nv-cp-raison'); rs.setAttribute('role', 'status'); rs.hidden = true; d.appendChild(rs);
        r.appendChild(acts); b.appendChild(r);
      });
    });
    var rangs = armes.querySelectorAll('.nv-arme');
    l.forEach(function (a, i) {
      var r = rangs[i];
      txt(r.querySelector('p'), degatsLisibles(a));
      var t = r.querySelector('.nv-atk'); txt(t, 'Toucher ' + sg(a.bonus)); att(t, 'aria-label', 'Toucher ' + sg(a.bonus) + ', ' + a.nom);
      r.querySelector('.nv-dmg').disabled = !a.des.length;
    });
    peintCrit();
    peintCoups();
  }

  /* ---------------- capacités et recharges ---------------- */
  var QUAND = { c: 'Revient au repos court ou long.', l: 'Revient au repos long.' };
  function libre(e) { return !e.lectureSeule; }
  function enCombat(e) { return !!(e.combat && e.combat.inscrit); }
  function ressource(cle, d) { refus(NV.d.ressource(cle, d)); }
  function pastille(cle, rang, d) { if (seul('pip:' + cle + ':' + rang)) ressource(cle, d); }
  function niveauDe(e, classe) { return e.classes.reduce(function (n, c) { return c.n === classe ? c.lv : n; }, 0); }
  /* Second souffle hors combat : le dé, la dépense et le soin, annulables d'un seul geste */
  function souffle() {
    var e = etat(), r = e.ressources.filter(function (x) { return x.cle === 'Second souffle'; })[0], lv = niveauDe(e, 'Guerrier'), j, a;
    if (!r || r.reste < 1 || !lv || e.lectureSeule || enCombat(e) || !pret() || !seul('souffle')) return;
    a = NV.d.ressource('Second souffle', -1);
    if (!refus(a)) return;
    j = J.des({ nom: 'Second souffle', expr: '1d10', mods: [['Niveau de guerrier', lv]], unite: 'PV rendus', ecriture: function () { return a.ecriture; }, annulable: defait(function () { return a.ecriture; }, 'Second souffle reste dépensé et les PV rendus restent.') });
    NV.d.pv(j.total, { joindre: true, soin: 'Second souffle' });   /* refusé à PV pleins : la capacité reste dépensée */
  }
  function deVie(f) {
    var e = etat(), d = e.desVie.filter(function (x) { return x.f === f; })[0], j, r;
    if (!d || d.reste < 1 || e.lectureSeule || enCombat(e) || !pret() || !seul('dv' + f)) return;
    j = J.des({ nom: 'Dé de vie', expr: '1d' + f, mods: [['Constitution', e.mod.con]], unite: 'PV rendus', ecriture: function () { return r && r.ecriture; }, annulable: defait(function () { return r && r.ecriture; }, 'Le dé de vie reste dépensé et les PV rendus restent.') });
    r = NV.d.deVie(f, { nat: j.propres[0].v });
    if (!refus(r) && J.ferme) J.ferme();
  }
  /* ce que le repos a rendu, lu en comparant l'état avant et après */
  function resume(a, b) {
    var l = [], n;
    if (b.pv.act > a.pv.act) l.push((b.pv.act >= b.pv.max ? 'PV au maximum (+' : 'PV (+') + (b.pv.act - a.pv.act) + ')');
    n = b.emplacements.reduce(function (s, x) { return s + x.reste; }, 0) - a.emplacements.reduce(function (s, x) { return s + x.reste; }, 0);
    if (n > 0) l.push(pluriel(n, 'emplacement de sort', 'emplacements de sorts'));
    n = (b.pacte ? b.pacte.reste : 0) - (a.pacte ? a.pacte.reste : 0);
    if (n > 0) l.push(pluriel(n, 'emplacement de pacte', 'emplacements de pacte'));
    b.ressources.forEach(function (r) { a.ressources.forEach(function (q) { if (q.cle === r.cle && r.reste > q.reste) l.push(r.nom); }); });
    n = b.desVie.reduce(function (s, x) { return s + x.reste; }, 0) - a.desVie.reduce(function (s, x) { return s + x.reste; }, 0);
    if (n > 0) l.push(pluriel(n, 'dé de vie', 'dés de vie'));
    b.objets.forEach(function (o) { a.objets.forEach(function (q) { if (q.id === o.id && o.charges && q.charges && o.charges.reste > q.charges.reste) l.push('charges : ' + o.nom); }); });
    var t = l.length ? 'Rendu : ' + l.join(', ') + '.' : 'Rien à récupérer.';
    if (a.pv.temp && !b.pv.temp) t += ' PV temporaires retirés.';
    if (a.conc && !b.conc) t += ' Fin de la concentration sur ' + a.conc + '.';
    return t;
  }
  function repos(k) {
    if (!seul('repos' + k)) return;
    var a = etat(), r = NV.d.repos(k);
    if (!refus(r)) return;
    NV.annonce(k === 'l' ? 'Repos long terminé' : 'Repos court terminé', resume(a, etat()), { annuler: r.ecriture, duree: 12000 });
  }
  function fermeConfirme() {
    if (!confirme) return;
    var c = confirme; confirme = null;
    if (c.lache) c.lache();
    if (cap) { cap.conf.hidden = true; cap.conf.textContent = ''; }
  }
  function reposLong() {
    var e = etat(), perd = [];
    if (e.conc) perd.push('met fin à ta concentration (' + e.conc + ')');
    if (e.pv.temp) perd.push('efface tes ' + e.pv.temp + ' PV temporaires');
    if (!perd.length || enCombat(e)) { fermeConfirme(); repos('l'); return; }
    if (confirme) return;
    var c = cap.conf, oui;
    c.textContent = '';
    c.appendChild(el('p', '', 'Le repos long ' + perd.join(' et ') + '.'));
    var acts = el('div', 'nv-acts');
    oui = btn('nv-go', 'Confirmer le repos long', function () { fermeConfirme(); cap.rl.focus(); repos('l'); });
    acts.appendChild(oui); acts.appendChild(btn('', 'Pas maintenant', function () { fermeConfirme(); cap.rl.focus(); }));
    c.appendChild(acts); c.hidden = false;
    confirme = {};
    confirme.lache = NV.couche(function () { confirme = null; cap.conf.hidden = true; cap.conf.textContent = ''; });
    oui.focus();
  }
  function monteCap(boite) {
    if (confirme) fermeConfirme();
    cap = { liste: el('div', 'nv-caps'), des: el('div', 'nv-dv'), conf: el('div', 'nv-conf') };
    cap.conf.hidden = true; cap.conf.setAttribute('role', 'alertdialog'); cap.conf.setAttribute('aria-label', 'Confirmer le repos long');
    boite.appendChild(cap.liste); boite.appendChild(cap.des);
    var acts = el('div', 'nv-acts nv-repos');
    cap.rc = btn('', 'Repos court', function () { fermeConfirme(); repos('c'); });
    cap.rl = btn('', 'Repos long', reposLong);
    acts.appendChild(cap.rc); acts.appendChild(cap.rl); boite.appendChild(acts); boite.appendChild(cap.conf);
    cap.note = el('p', 'nv-soft'); boite.appendChild(cap.note);
  }
  function ligneRessource(r, e) {
    var row = el('div', 'nv-row nv-res'), d = el('div'), i, p, box, moins, plus, n;
    d.appendChild(el('b', '', r.nom)); d.appendChild(el('p', 'nv-soft nv-desc')); row.appendChild(d);
    if (r.max <= 6) {
      box = el('div', 'nv-pips'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', r.nom);
      for (i = 0; i < r.max; i++) {
        p = btn('nv-pip', '', function () { pastille(r.cle, this.getAttribute('data-k'), this.classList.contains('nv-off') ? 1 : -1); });
        p.setAttribute('data-k', 'res:' + r.cle + ':' + i); box.appendChild(p);
      }
    } else {
      box = el('div', 'nv-acts nv-cpt');
      moins = btn('nv-pm nv-moins', '−', function () { ressource(r.cle, -1); }); moins.setAttribute('data-k', 'res-:' + r.cle); moins.setAttribute('aria-label', 'Utiliser un : ' + r.nom);
      n = el('span', 'nv-num nv-n'); n.setAttribute('role', 'status');
      plus = btn('nv-pm nv-plus', '+', function () { ressource(r.cle, 1); }); plus.setAttribute('data-k', 'res+:' + r.cle); plus.setAttribute('aria-label', 'Récupérer un : ' + r.nom);
      box.appendChild(moins); box.appendChild(n); box.appendChild(plus);
    }
    row.appendChild(box);
    if (r.cle === 'Second souffle' && niveauDe(e, 'Guerrier')) {
      var s = btn('nv-souffle nv-num', '', souffle); s.setAttribute('data-k', 'souffle'); row.appendChild(s);
    }
    return row;
  }
  function majCap(e) {
    E = e;
    var ro = !libre(e), lv = niveauDe(e, 'Guerrier');
    forme(cap.liste, JSON.stringify(e.ressources.map(function (r) { return [r.cle, r.nom, r.max]; })) + lv, function (b) {
      e.ressources.forEach(function (r) { b.appendChild(ligneRessource(r, e)); });
    });
    var rows = cap.liste.children;
    e.ressources.forEach(function (r, i) {
      var row = rows[i];
      var desc = r.desc ? r.desc.charAt(0).toUpperCase() + r.desc.slice(1) + (/[.!?]$/.test(r.desc) ? ' ' : '. ') : '';
      txt(row.querySelector('.nv-desc'), desc + (r.rc ? r.rc + ' au repos court, tout au repos long.' : QUAND[r.recharge] || ''));
      Array.prototype.forEach.call(row.querySelectorAll('.nv-pip'), function (p, k) {
        var on = k < r.reste;
        p.classList.toggle('nv-off', !on); p.disabled = ro;
        att(p, 'aria-label', r.nom + ' ' + (k + 1) + ' sur ' + r.max + (on ? ', disponible, toucher pour dépenser' : ', dépensé, toucher pour récupérer'));
        att(p, 'aria-pressed', on ? 'true' : 'false');
      });
      var n = row.querySelector('.nv-n');
      if (n) { txt(n, r.reste + ' / ' + r.max); row.querySelector('.nv-moins').disabled = ro || r.reste <= 0; row.querySelector('.nv-plus').disabled = ro || r.reste >= r.max; }
      var s = row.querySelector('.nv-souffle');
      if (s) { txt(s, 'Lancer 1d10 + ' + lv); s.disabled = ro || r.reste < 1 || enCombat(e); s.hidden = enCombat(e); att(s, 'aria-label', 'Second souffle : lancer 1d10 + ' + lv + ' et regagner les PV'); }
    });
    forme(cap.des, e.desVie.map(function (d) { return d.f; }).join(','), function (b) {
      e.desVie.forEach(function (d) {
        var row = el('div', 'nv-row'), t = el('div'), l;
        t.appendChild(el('b', '', 'Dés de vie d' + d.f)); t.appendChild(el('p', 'nv-soft nv-num')); row.appendChild(t);
        l = btn('', 'Lancer', function () { deVie(d.f); }); l.setAttribute('data-k', 'dv' + d.f); l.setAttribute('aria-label', 'Lancer un dé de vie d' + d.f);
        row.appendChild(l); b.appendChild(row);
      });
    });
    e.desVie.forEach(function (d, i) {
      var row = cap.des.children[i], m = e.mod.con;
      txt(row.querySelector('p'), d.reste + ' sur ' + d.max + '. Soigne 1d' + d.f + (m ? (m > 0 ? ' + ' : ' − ') + Math.abs(m) : '') + ' pendant un repos court.');
      row.querySelector('button').disabled = ro || d.reste < 1 || enCombat(e);
    });
    if (!e.ressources.length) { if (!cap.vide) { cap.vide = el('p', 'nv-soft', 'Aucune capacité à compter.'); cap.liste.parentNode.insertBefore(cap.vide, cap.liste); } } else if (cap.vide) { cap.vide.parentNode.removeChild(cap.vide); cap.vide = null; }
    cap.rc.disabled = cap.rl.disabled = ro || enCombat(e);
    txt(cap.note, ro ? e.raison : enCombat(e) ? 'Dés de vie et repos attendent la fin du combat.' : '');
    cap.note.hidden = !cap.note.textContent;
    if (confirme && (ro || enCombat(e) || (!e.conc && !e.pv.temp))) fermeConfirme();
  }

  /* ---------------- lancer les dés ---------------- */
  function monteDes(boite) {
    if (boite.nvTete) boite.nvTete.appendChild(el('span', 'nv-soft', 'Un toucher suffit'));
    des = { ab: el('div', 'nv-ab'), sk: el('div', 'nv-sk') };
    boite.appendChild(des.ab);
    boite.appendChild(el('p', 'nv-soft nv-leg', 'Contour épais : tu maîtrises ce jet. Double contour et « expertise » : maîtrise doublée.'));
    des.init = btn('nv-init', '', initiative); des.init.appendChild(el('span', '', 'Initiative')); des.init.appendChild(el('span', 'nv-num')); des.init.setAttribute('data-k', 'init');
    boite.appendChild(des.init);
    boite.appendChild(el('h3', '', 'Compétences'));
    boite.appendChild(des.sk);
  }
  function majDes(e) {
    E = e;
    forme(des.ab, e.sauv.map(function (s) { return s.k; }).join(','), function (b) {
      b.appendChild(el('span', '')); b.appendChild(el('span', 'nv-h', 'Test')); b.appendChild(el('span', 'nv-h', 'Sauvegarde'));
      e.sauv.forEach(function (s) {
        var n = el('span', 'nv-abn'), t, v;
        n.appendChild(el('b', '', s.nom)); n.appendChild(el('small', 'nv-num')); b.appendChild(n);
        t = btn('nv-num nv-test', '', function () { test(s.k); }); t.setAttribute('data-k', 't' + s.k); b.appendChild(t);
        v = btn('nv-num nv-sv', '', function () { sauvegarde(s.k); }); v.setAttribute('data-k', 's' + s.k); b.appendChild(v);
      });
    });
    var noms = des.ab.querySelectorAll('.nv-abn small'), ts = des.ab.querySelectorAll('.nv-test'), vs = des.ab.querySelectorAll('.nv-sv');
    e.sauv.forEach(function (s, i) {
      txt(noms[i], e.ab[s.k]);
      txt(ts[i], sg(e.mod[s.k])); att(ts[i], 'aria-label', 'Test ' + de(s.nom) + ' ' + sg(e.mod[s.k]));
      txt(vs[i], sg(s.bonus)); vs[i].classList.toggle('nv-pro', s.maitrise);
      att(vs[i], 'aria-label', 'Sauvegarde ' + de(s.nom) + ' ' + sg(s.bonus) + (s.maitrise ? ', maîtrisée' : ''));
    });
    var it = initTotal(e);
    txt(des.init.lastChild, it == null ? '' : sg(it));
    forme(des.sk, e.comp.map(function (c) { return c.nom; }).join(','), function (b) {
      e.comp.forEach(function (c) {
        var x = btn('', '', function () { competence(c.nom); }), n = el('span', 'nv-skn');
        x.setAttribute('data-k', 'c' + c.nom); n.appendChild(el('span', '', c.nom)); n.appendChild(el('small', 'nv-exp', 'expertise')); x.appendChild(n); x.appendChild(el('span', 'nv-num nv-skv')); b.appendChild(x);
      });
    });
    var sk = des.sk.children;
    e.comp.forEach(function (c, i) {
      var x = sk[i];
      txt(x.querySelector('.nv-skv'), sg(c.bonus));
      x.classList.toggle('nv-pro', c.maitrise === 1); x.classList.toggle('nv-expert', c.maitrise === 2);
      x.querySelector('.nv-exp').hidden = c.maitrise !== 2;
      att(x, 'aria-label', c.nom + ' ' + sg(c.bonus) + (c.maitrise === 2 ? ', expertise' : c.maitrise ? ', maîtrisée' : ''));
    });
  }

  /* ---------------- derniers jets ---------------- */
  function monteLog(boite) {
    var d = el('details', 'nv-log'), s = el('summary'), u = el('ul');
    s.appendChild(el('h2', '', 'Derniers jets')); d.appendChild(s); d.appendChild(u); boite.appendChild(d);
    log = u;
  }
  /* le journal des dés est immédiat ; après un rechargement, celui de l'appareil prend le relais */
  function peintLog() {
    if (!log) return;
    var l = J && J.journal ? J.journal() : [], vus = {}, lignes;
    l.forEach(function (x) { vus[x.detail.slice(0, 160)] = 1; });
    lignes = l.concat(((E && E.jets) || []).filter(function (x) { return !x.detail || !vus[x.detail]; })).slice(0, 8);
    forme(log, lignes.length ? lignes.map(function (x) { return x.nom + '\u0001' + x.total; }).join('\u0002') : 'vide', function (b) {
      if (!lignes.length) { b.appendChild(el('li', 'nv-soft', 'Aucun jet pour l\'instant.')); return; }
      lignes.forEach(function (x) { var li = el('li'); li.appendChild(el('span', '', x.nom)); li.appendChild(el('b', 'nv-num', x.total)); b.appendChild(li); });
    });
  }
  function majLog(e) { E = e; peintLog(); }

  /* nv-jets.js est chargé avant ce fichier ; une seule inscription pour toute la page */
  function brancher() { if (abonne || !J || !J.abonne) return; abonne = true; J.abonne(surJournal); }

  function majBenie(e) { txt(benieTxt, e.benie ? 'Bénie par ' + e.benie.par + ' : +1d4 à tes attaques et sauvegardes.' : ''); }
  var benieTxt = null;
  NV.section({ id: 'nv-benie', lieu: 'heros', col: 2, ordre: 4, visible: function (e) { return !!e.benie; }, monte: function (b) { benieTxt = el('p', 'nv-benie'); benieTxt.setAttribute('role', 'status'); b.appendChild(benieTxt); }, maj: majBenie });
  NV.section({ id: 'nv-armes', lieu: 'heros', col: 2, ordre: 10, titre: 'Armes', monte: function (b) { brancher(); monteArmes(b); }, maj: majArmes });
  NV.section({ id: 'nv-capacites', lieu: 'heros', col: 2, ordre: 20, titre: 'Capacités et recharges', monte: monteCap, maj: majCap });
  NV.section({ id: 'nv-lancer', lieu: 'heros', col: 1, ordre: 30, titre: 'Lancer les dés', monte: monteDes, maj: majDes });
  NV.section({ id: 'nv-jets-recents', lieu: 'heros', col: 1, ordre: 40, monte: function (b) { brancher(); monteLog(b); }, maj: majLog });
})(window);
