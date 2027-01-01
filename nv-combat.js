/* nv-combat.js : mode combat de l'écran Héros (tour, actions, ordre de jeu, conditions, contre la mort, rejoindre). ES5.
   Aucune règle ici : l'état vient de tylNV.d.etat(), les écritures passent par tylNV.d, et les règles d'attaque sont celles de l'ancienne vue
   (tylPJ.advOf, tylTabs.gate, tylTabs.bagType). Les jets des sections Armes, Sorts et Sac sont repris au passage : un seul tirage,
   affiché par tylNV.jets et envoyé au MJ sous le même titre que l'ancienne vue. */
(function (w) {
  'use strict';
  var NV = w.tylNV, doc = w.document;
  if (!NV || !NV.section || !NV.d) return;
  var el = NV.el, J = NV.jets;
  var TENTE = 6000, ATTENTE_FIN = 10000;
  var ui = {};                 /* nœuds de l'activation en cours */
  var suivi = { combat: false, inscrit: false, mien: false, vus: {}, cle: '' };
  var eco = {};                /* cases cochées ici, pas encore renvoyées par le MJ */
  /* attaques faites ce tour : gardées le temps de l'onglet (rechargement) ; sans trace fiable, la règle refuse, elle n'ajoute jamais d'attaque */
  var atk = lireAtk();
  function lireAtk() { try { var a = JSON.parse(w.sessionStorage.getItem('tyl-nv-atk')); if (a && typeof a.cle === 'string' && a.n > 0) return { cle: a.cle, n: a.n | 0 }; } catch (e) { /* stockage indisponible */ } return { cle: '', n: 0 }; }
  function garderAtk() { try { w.sessionStorage.setItem('tyl-nv-atk', JSON.stringify(atk)); } catch (e) { /* stockage indisponible */ } }
  var fin = null;              /* fin de tour envoyée : {cle, at} */
  var rejoint = 0, mortNat = '', limite = null;

  function etat() { return NV.d.etat(); }
  function btn(cls, txt, fn) { var b = el('button', cls, txt); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  function txt(n, t) { t = String(t); if (n.textContent !== t) n.textContent = t; }
  function montre(n, oui, t) { n.hidden = !oui; if (t !== undefined) txt(n, oui ? t : ''); }
  function min1(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function court(s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').replace(/^ | $/g, '').slice(0, n); }
  function refus(r) { if (r && !r.ok) NV.annonce(r.raison); return !r || r.ok; }
  /* reconstruit seulement quand le contenu change ; le focus retrouve le même bouton */
  function forme(boite, donnees, fabrique) {
    var s = JSON.stringify(donnees), a, k, n;
    if (boite.nvSig === s) return;
    a = doc.activeElement; k = a && boite.contains(a) ? a.getAttribute('data-k') : null;
    boite.nvSig = s; boite.textContent = ''; fabrique(boite);
    if (k) { n = boite.querySelector('[data-k="' + k + '"]'); if (n && !n.disabled) n.focus({ preventScroll: true }); }
  }

  /* ---------------- lecture ---------------- */
  function simple(e) { return !!(e.combat && e.combat.mode === 'simple'); }
  function moi() { return NV.d.cbt.moi(); }
  function cleTour(e) { return e.combat.round + ':' + (e.combat.compagnon || 'moi'); }
  function monTour(e) { return !!(e.combat && e.combat.inscrit && e.combat.monTour); }
  function cases(e) {
    var o = {}, src = { a: e.combat.action, b: e.combat.bonus, r: e.combat.reaction };
    ['a', 'b', 'r'].forEach(function (k) { var x = eco[k]; o[k] = x && Date.now() - x.at < TENTE ? x.v : (src[k] ? 1 : 0); });
    return o;
  }
  function attaquesMax() { return Math.max(1, NV.d.cbt.extra() | 0); }
  function epuisement() { return NV.d.cbt.epuisement(); }
  function avantage(manuel) { var c = moi(), T = w.tylPJ; return T && c ? T.advOf(c, epuisement(), manuel > 0 ? 'a' : manuel < 0 ? 'd' : 'n') : null; }
  function compteAtk(e) {
    var k = e.combat.monId + ':' + cleTour(e) + ':' + (e.combat.aQui || '');
    if (atk.cle !== k || !cases(e).a) { atk = { cle: k, n: 0 }; garderAtk(); }
    return atk.n;
  }

  /* ---------------- cases d'action ---------------- */
  function coche(k, v) {
    var avant = eco[k], r;
    eco[k] = { v: v, at: Date.now() };
    r = NV.d.eco(k, v);
    if (!r.ok) { if (avant) eco[k] = avant; else delete eco[k]; NV.annonce(r.raison); }
    repeins();
    return r.ok;
  }
  var touchee = {};   /* double toucher : le second ne décoche pas la case que le premier vient de dépenser */
  function toucheCase(k) {
    var e = etat(), c;
    if (!e.combat || Date.now() - (touchee[k] || 0) < 700) return;
    touchee[k] = Date.now();
    c = cases(e);
    if (!simple(e) && c[k]) { NV.annonce('En combat complet, seul le MJ peut libérer une case.'); return; }
    coche(k, c[k] ? 0 : 1);
  }

  /* ---------------- attaques, dégâts, objets : les règles de l'ancienne vue ---------------- */
  function enCombatSimple(e) { return !!(e && simple(e) && e.combat.inscrit); }
  function budget() {
    var T = w.tylPJ;
    if (!limite && T) limite = T.makeLimiter(5, 10000);
    if (!limite || limite.take('moi', Date.now())) return true;
    NV.annonce('Doucement : 5 jets au plus par 10 secondes.');
    return false;
  }
  function armeDe(e, nom) { var m = /^Toucher, (.*)$/.exec(nom || ''); return m ? e.attaques.filter(function (a) { return min1(a.nom) === m[1]; })[0] : null; }
  /* rend false (avec un message) si la règle de la table refuse l'attaque */
  function peutAttaquer(e) {
    var T = w.tylTabs, g;
    if (!e.combat.commence || !T) return true;
    g = T.gate('a', { used: cases(e), fight: true, myTurn: monTour(e), atkN: compteAtk(e), atkMax: attaquesMax(), weapon: true });
    if (!g.off) return true;
    NV.annonce(T.denyMsg('a', g.why));
    return false;
  }
  function compterAttaque(e) {
    if (!e.combat.commence || !monTour(e)) return;
    compteAtk(e); atk.n++; garderAtk();
    if (!cases(e).a) coche('a', 1); else repeins();
  }
  function habiller() {
    if (!J || !J.d20 || J.nvCombat) return;
    J.nvCombat = true;
    var d20 = J.d20, des = J.des, envoi = J.envoi;
    J.d20 = function (o) {
      var e = etat(), p = {}, k, arme, manuel, av, j;
      suit();   /* le tour en cours est connu avant de cocher */
      if (!o || o.type !== 'attaque' || !enCombatSimple(e)) return d20.apply(J, arguments);
      arme = armeDe(e, o.nom);
      if (arme && !peutAttaquer(e)) return null;
      if (!budget()) return null;
      if (NV.coups && NV.coups.saisie()) {   /* vrais dés : l'attaque compte, mais la joueuse lit son dé */
        NV.coups.saisirToucher(function () { if (arme) compterAttaque(etat()); });   /* « Annuler » ne dépense rien */
        return null;
      }
      for (k in o) p[k] = o[k];
      manuel = p.avantage === undefined ? (J.prendreAvantage ? J.prendreAvantage() : 0) : p.avantage;
      av = avantage(manuel);
      p.avantage = av ? (av.mode === 'a' ? 1 : av.mode === 'd' ? -1 : 0) : manuel;
      if (av) p.sources = { a: av.a.length > 0, d: av.d.length > 0 };
      j = d20.call(J, p);
      if (arme) compterAttaque(e);
      return j;
    };
    J.des = function (o) {
      var e = etat();
      if (o && /^Dégâts, /.test(o.nom || '') && enCombatSimple(e) && !budget()) return null;
      return des.apply(J, arguments);
    };
    J.envoi = function (texte, j) {
      if (j.coup && NV.coups) return NV.coups.envoi(j);   /* attaque avec cible : le MJ écrit lui-même la ligne du journal */
      var e = etat(), t = enCombatSimple(e) ? titreAncien(e, j) : null, p, r;
      if (t === null) return envoi.apply(this, arguments);
      p = { nom: t, total: j.total, detail: j.detail, expr: j.expr, nat: j.nat };
      r = envoi.call(this, texte, p);
      /* en combat l'ancienne vue envoie ses jets même si « Montrer mes jets » est décoché */
      if (r && r.ok && r.envoye === false && w.tylPJ) {
        NV.d.cbt.jet({ title: court(t, 60), expr: p.expr, total: p.total, nat: p.nat | 0 });
      }
      return r;
    };
  }
  /* « Toucher, dague » devient « Dague (toucher) », comme combat-joueuse.js ; null : pas un jet de combat */
  function titreAncien(e, j) {
    var nom = String(j.nom || '').replace(/ · (Coup critique|Réussite critique|Échec critique)$/, ''), crit = / \(critique\)$/.test(nom), base, m, a, s, av;
    nom = nom.replace(/ \(critique\)$/, '');
    av = /désavantage → /.test(j.detail) ? ' · désavantage' : /avantage → /.test(j.detail) ? ' · avantage' : '';
    if ((m = /^(Toucher|Dégâts), (.*)$/.exec(nom))) {
      base = m[2];
      a = e.attaques.filter(function (x) { return min1(x.nom) === base; })[0];
      if (a) return m[1] === 'Toucher' ? court(a.nom, 44) + ' (toucher)' + av : court(a.nom, 40) + (crit ? ' (dégâts critiques)' : ' (dégâts)');
    }
    base = nom.replace(/^Toucher, /, '').replace(/ \([^()]* \d+ sur \d+\)$/, '');
    s = e.sorts.filter(function (x) { return x.n === base; })[0];
    if (s) {
      if (/^Toucher, /.test(nom)) return s.n + ' (toucher, sort)' + av;
      return s.n + (crit ? ' (dégâts critiques)' : (s.soin ? ' (soin)' : ' (dégâts)') + (s.sauvegarde && s.dd ? ' · DD ' + s.dd + ' ' + s.sauvegarde : ''));
    }
    a = e.sac.filter(function (x) { return x.nom === nom && x.utilisable; })[0];
    if (a) return a.nom + (a.soin ? ' (soin)' : '');
    return null;
  }
  /* bouton « Boire / Utiliser » du sac : la case Action ou Bonus est vérifiée AVANT le dé, puis cochée */
  function surObjet(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('#nv button[data-k^="use:"]') : null, e, T, i, o, ent, x, items, it, ty, g;
    if (!b) return;
    e = etat(); T = w.tylTabs;
    if (!enCombatSimple(e) || !e.combat.commence || !T || e.lectureSeule) return;
    i = parseInt(b.getAttribute('data-k').slice(4), 10);
    o = e.sac.filter(function (s) { return s.i === i; })[0];
    x = NV.d.cbt.sac();
    if (!o || !o.qte) return;
    items = T.parseBag(String(x.equip || '').split('\n')[i] || '');
    if (!items.length) return;
    it = T.parseBag(String(x.equip || '')).filter(function (y) { return y.name === items[0].name; })[0] || items[0];
    ty = T.bagType(it, x.bagt);
    g = T.gate(ty, { used: cases(e), fight: true, myTurn: monTour(e), atkN: 0, atkMax: 1 });
    if (g.off) { ev.stopPropagation(); ev.preventDefault(); NV.annonce(T.denyMsg(ty, g.why)); return; }
    if (g.tick) w.setTimeout(function () {   /* après le clic : seulement si l'objet est bien parti */
      var apres = etat(), n = apres.sac.filter(function (s) { return s.i === i; })[0];
      if (apres.combat && (!n || n.qte < o.qte || n.nom !== o.nom)) coche(ty, 1);
    }, 0);
  }

  /* ---------------- tour ---------------- */
  function finEnCours(e) { return !!(fin && e.combat && fin.cle === cleTour(e) && Date.now() - fin.at < ATTENTE_FIN); }
  function finir() {
    var e = etat();
    if (!monTour(e) || finEnCours(e)) return;
    if (J && J.solde) J.solde();   /* le jet qui attendait un second dé part avant la fin du tour */
    if (NV.coups && (NV.coups.aLancer() || NV.coups.enCours())) { NV.coups.rappel(finirVraiment); return; }
    finirVraiment();
  }
  function finirVraiment() {
    var e = etat(), r;
    if (!monTour(e) || finEnCours(e)) return;
    r = NV.d.finTour();
    if (refus(r)) { fin = { cle: cleTour(e), at: Date.now() }; NV.annonce('Fin de tour envoyée', r.note || ''); }
    repeins();
  }
  function rejoindre() {
    if (Date.now() - rejoint < TENTE) return;
    if (refus(NV.d.rejoindre())) rejoint = Date.now();
    repeins();
  }
  function contreLaMort() {
    var r;
    if (Date.now() - (ui.mortAt || 0) < 2500) return;
    r = NV.d.jetContreMort();
    if (!refus(r)) return;
    ui.mortAt = Date.now();
    mortNat = 'Tu as fait ' + r.nat + (r.benie ? ', Bénédiction comprise' : '') + (r.fortune ? ' (' + r.fortune + ')' : '') + (r.nat === 20 ? ' : réussite critique !' : r.nat === 1 ? ' : deux échecs.' : r.nat >= 10 ? ' : réussite.' : ' : échec.');
    NV.annonce('Jet contre la mort : ' + r.nat, r.note || '');
    repeins();
  }
  function ecran() { refus(NV.d.ouvrirFiche('combat')); }

  /* qui joue après, et dans combien de tours je joue (les combattants à terre et cachés ne comptent pas) */
  function suite(e) {
    var o = e.combat.ordre, i, actif = -1, apres = [], dans = 0, x;
    for (i = 0; i < o.length; i++) if (o[i].actif) actif = i;
    if (actif < 0) return { noms: [], dans: 0 };
    for (i = 1; i < o.length; i++) {
      x = o[(actif + i) % o.length];
      if (x.aTerre && !x.moi) continue;
      apres.push(x.moi ? 'toi' : x.nom);
      if (x.moi && !dans) dans = apres.length;
    }
    return { noms: apres.slice(0, 2), dans: dans };
  }

  /* ---------------- carte du tour ---------------- */
  function monteTour(boite) {
    w.setTimeout(suit, 0);
    var u = ui.tour = {};
    u.titre = el('h2'); u.titre.setAttribute('role', 'status'); boite.appendChild(u.titre);
    u.cases = el('div', 'nv-cb-eco'); u.cases.setAttribute('role', 'group'); u.cases.setAttribute('aria-label', 'Actions du tour');
    u.c = {};
    [['a', 'Action'], ['b', 'Action bonus'], ['r', 'Réaction']].forEach(function (x) {
      var b = btn('nv-cb-case', '', function () { toucheCase(x[0]); });
      b.setAttribute('data-k', x[0]); b.appendChild(el('span', 'nv-cb-nom', x[1])); b.appendChild(el('small', '', 'libre'));
      u.c[x[0]] = b; u.cases.appendChild(b);
    });
    boite.appendChild(u.cases);
    ['info', 'atk', 'adv', 'alerte', 'attente', 'reseau'].forEach(function (k) { u[k] = el('p', 'nv-cb-' + k); u[k].hidden = true; boite.appendChild(u[k]); });
    u.attente.setAttribute('role', 'status'); u.reseau.setAttribute('role', 'alert'); u.alerte.setAttribute('role', 'alert');
    u.join = btn('nv-cb-fort', 'Rejoindre le combat', rejoindre);
    u.mort = btn('nv-cb-fort', 'Jet contre la mort', contreLaMort);
    u.ecran = btn('nv-cb-ecran', 'Ouvrir l\'écran de combat', ecran);
    u.fin = btn('nv-cb-fort nv-cb-fin', 'Finir mon tour', finir);
    [u.join, u.mort, u.ecran, u.fin].forEach(function (b) { b.hidden = true; boite.appendChild(b); });
  }
  function majTour(e) {
    var u = ui.tour, c = e.combat, tour, s, cs, lignes = [], av, max, n, me, alertes = [], S, mort, hors = w.navigator && w.navigator.onLine === false;
    if (!u || !c) return;
    tour = monTour(e); s = suite(e); cs = cases(e); me = moi();
    txt(u.titre, !c.inscrit ? 'Un combat est préparé' : tour ? (c.compagnon ? 'Ton compagnon joue : ' + c.compagnon : 'À toi de jouer, ' + e.nom.split(' ')[0]) : !c.commence ? 'En attente du premier tour' : c.aQui === 'un ennemi' ? 'Au tour des ennemis' : 'Au tour de ' + c.aQui);
    u.cases.hidden = !c.inscrit || !c.commence;
    ['a', 'b', 'r'].forEach(function (k) {
      var b = u.c[k], pris = !!cs[k];
      b.classList.toggle('nv-cb-pris', pris);
      b.setAttribute('aria-pressed', pris ? 'true' : 'false');
      txt(b.lastChild, pris ? 'utilisée' : 'libre');
      b.disabled = e.lectureSeule || (!tour && k !== 'r' && !pris);
    });
    if (!c.inscrit) lignes.push('Touche « Rejoindre » : ton initiative est lancée et tu entres dans l\'ordre de jeu.');
    else {
      lignes.push('Round ' + c.round + '.');
      if (c.commence) {
        if (!tour && s.dans) lignes.push(s.dans === 1 ? 'Tu joues juste après.' : 'Tu joues dans ' + s.dans + ' tours.');
        if (s.noms.length) lignes.push('Ensuite : ' + s.noms.join(', puis ') + '.');
        if (!tour) lignes.push(cs.r ? 'Ta réaction est utilisée.' : 'Ta réaction reste disponible.');
      }
    }
    montre(u.info, true, lignes.join(' '));
    max = attaquesMax(); n = c.inscrit && c.commence ? compteAtk(e) : 0;
    montre(u.atk, tour && simple(e) && max > 1, 'Attaques : ' + Math.min(n, max) + ' sur ' + max + ' ce tour.');
    av = c.inscrit && simple(e) ? avantage(0) : null;
    montre(u.adv, !!(av && (av.a.length || av.d.length)), av ? (av.mode === 'a' ? 'Tes attaques ont l\'avantage : ' + av.a.join(', ') + '.' : av.mode === 'd' ? 'Tes attaques ont le désavantage : ' + av.d.join(', ') + '.' : 'Avantage et désavantage s\'annulent : un seul d20.') : '');
    mort = c.inscrit && c.mort;
    if (mort) alertes.push(mort.f >= 3 ? 'Tu es mort : plus de jet.' : mort.s >= 3 ? 'Tu es stabilisé : plus de jet tant que tu ne retombes pas à 0 PV.' : 'Tu es à 0 PV.');
    if (me && me.cr && me.cr.length) me.cr.forEach(function (dd) { alertes.push('Concentration : jet de Constitution DD ' + (dd | 0) + '.'); });
    if (c.inscrit && !simple(e) && me) {
      if (me.pa) alertes.push('Touché ! Lance tes dégâts depuis l\'écran de combat.');
      if (NV.d.cbt.opportunite() && !cs.r) alertes.push('Attaque d\'opportunité possible : ouvre l\'écran de combat.');
      if (me.lr && me.lr.txt) alertes.push(String(me.lr.txt));
    }
    montre(u.alerte, alertes.length > 0, alertes.join(' '));
    montre(u.attente, !!(c.attente || c.message || finEnCours(e) || (fin && fin.cle === cleTour(e)) || (!c.inscrit && Date.now() - rejoint < 60000)),
      c.message || c.attente || (fin && c.inscrit && fin.cle === cleTour(e) ? (finEnCours(e) ? 'Fin de tour envoyée, en attente du MJ…' : 'Le MJ n\'a pas encore répondu. Tu peux renvoyer la fin de tour.') : (!c.inscrit && Date.now() - rejoint < 60000 ? 'Demande envoyée, en attente du MJ…' : '')));
    u.attente.classList.toggle('nv-cb-err', !!c.erreur);
    montre(u.reseau, hors || !e.mjEnLigne || e.lectureSeule, hors ? 'Connexion perdue : ce que tu vois peut dater. Ça reprendra tout seul.' : e.lectureSeule ? e.raison : 'Le MJ est hors ligne : il recevra tes actions à son retour.');
    u.join.hidden = !c.peutRejoindre; u.join.disabled = e.lectureSeule || Date.now() - rejoint < TENTE;
    u.mort.hidden = !(mort && mort.s < 3 && mort.f < 3 && !c.compagnon); u.mort.disabled = e.lectureSeule;
    u.ecran.hidden = !(c.inscrit && !simple(e));
    u.fin.hidden = !tour; u.fin.disabled = e.lectureSeule || finEnCours(e);
  }

  /* ---------------- conditions, contre la mort, compagnons ---------------- */
  function dureesSeules(c, noms) { return ((c && (c.du || c.dur)) || []).filter(function (d) { return noms.indexOf(d.k) < 0; }).map(function (d) { return { nom: d.k, desc: '', rounds: d.n }; }); }
  function compagnons() { return NV.d.cbt.compagnons(); }
  function etatDe(e) {
    var c = e.combat, me = moi();
    if (!c || !c.inscrit) return null;
    return { conds: c.conditions.concat(dureesSeules(me, c.conditions.map(function (x) { return x.nom; }))), mort: c.mort, kids: compagnons(), simple: simple(e) };
  }
  function aEtat(e) { var x = etatDe(e); return !!x && !!(x.conds.length || x.mort || x.kids.length); }
  function restant(n) { return n === null ? '' : n > 0 ? ' (' + n + (n > 1 ? ' rounds restants)' : ' round restant)') : ' (effet terminé)'; }
  function points(titre, n) {
    var l = el('p', 'nv-cb-ds'), i, p;
    l.appendChild(el('span', '', titre + ' : ' + n + ' sur 3'));
    for (i = 0; i < 3; i++) { p = el('i', i < n ? 'nv-on' : ''); p.setAttribute('aria-hidden', 'true'); l.appendChild(p); }
    return l;
  }
  function majEtat(e) {
    var x = etatDe(e);
    if (!ui.etat || !x) return;
    forme(ui.etat, [x, mortNat], function (b) {
      var u;
      if (x.mort) {
        b.appendChild(el('h3', '', 'Jets contre la mort'));
        b.appendChild(points('Réussites', x.mort.s)); b.appendChild(points('Échecs', x.mort.f));
        if (mortNat) b.appendChild(el('p', 'nv-soft', mortNat));
      }
      if (x.conds.length) {
        b.appendChild(el('h3', '', 'Conditions en cours'));
        u = el('ul', 'nv-cb-conds');
        x.conds.forEach(function (k) { var li = el('li'); li.appendChild(el('b', '', k.nom + restant(k.rounds))); if (k.desc) li.appendChild(el('p', 'nv-soft', k.desc)); u.appendChild(li); });
        b.appendChild(u);
      }
      if (x.kids.length) {
        b.appendChild(el('h3', '', x.kids.length > 1 ? 'Mes compagnons' : 'Mon compagnon'));
        u = el('ul', 'nv-cb-conds');
        x.kids.forEach(function (k) { var li = el('li'); li.appendChild(el('b', '', k.nom)); li.appendChild(el('p', 'nv-soft nv-num', k.pv + (k.conds ? ', ' + k.conds : ''))); u.appendChild(li); });
        b.appendChild(u);
      }
    });
  }

  /* ---------------- ordre de jeu ---------------- */
  function monteOrdre(boite) {
    var d = el('details', 'nv-cb-ordre'), s = el('summary'), u = el('ol');
    d.open = !!(w.matchMedia && w.matchMedia('(min-width:760px)').matches);
    s.appendChild(el('h2')); d.appendChild(s); d.appendChild(u); boite.appendChild(d);
    ui.ordre = { titre: s.firstChild, liste: u };
  }
  function majOrdre(e) {
    var o = ui.ordre, c = e.combat;
    if (!o || !c) return;
    txt(o.titre, 'Ordre de jeu (' + c.ordre.length + ')');
    forme(o.liste, c.ordre, function (b) {
      c.ordre.forEach(function (x) {
        var li = el('li', (x.actif ? 'nv-cb-actif ' : '') + (x.aTerre ? 'nv-cb-bas' : '')), g = el('div');
        if (x.actif) li.setAttribute('aria-current', 'true');
        g.appendChild(el('b', '', x.nom + (x.moi ? ' (toi)' : '')));
        if (x.actif) g.appendChild(el('small', 'nv-cb-joue', 'joue'));
        if (x.conditions.length) g.appendChild(el('p', 'nv-soft', x.conditions.join(', ')));
        li.appendChild(g);
        li.appendChild(el('span', 'nv-num', x.allie ? x.pv + ' / ' + x.max + ' PV' : x.etat));
        b.appendChild(li);
      });
    });
  }

  function repeins() {
    var e = etat();
    if (e.combat) { majTour(e); majEtat(e); majOrdre(e); }
    barre(e);
  }

  /* ---------------- barre du bas : « Fin du tour » à la place de « Saga » ---------------- */
  function barre(e) {
    var bas = doc.getElementById('nv-bas'), saga, b, oui = monTour(e), h, n;
    NV.finDansBarre = !!bas && oui;
    if (!bas) return;
    saga = bas.querySelector('[data-lieu="saga"]'); b = bas.querySelector('.nv-cb-barre'); h = bas.querySelector('[data-lieu="heros"] span');
    if (oui && !b) {
      b = btn('nv-cb-barre', '', finir); b.appendChild(NV.icone('fin')); b.appendChild(el('span', '', 'Fin du tour'));
      bas.appendChild(b);
    } else if (!oui && b) bas.removeChild(b);
    if (saga && saga.hidden !== oui) saga.hidden = oui;
    if (oui && b) { n = e.lectureSeule || finEnCours(e); if (b.disabled !== n) b.disabled = n; }
    if (h) txt(h, e.combat ? 'Combat' : 'Héros');
  }

  /* ---------------- retour au premier plan ---------------- */
  function occupe() {
    var a = doc.activeElement, des = doc.getElementById('nv-des'), menu = doc.getElementById('nv-menu'), pv = doc.getElementById('nv-pvp'), l, i;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return true;
    if ((J && J.enVol) || (des && /(^| )on( |$)/.test(des.className)) || (menu && !menu.hidden) || (pv && !pv.hidden)) return true;
    l = doc.querySelectorAll('dialog[open],[role="dialog"],[role="alertdialog"]');
    for (i = 0; i < l.length; i++) if (l[i].getClientRects().length && w.getComputedStyle(l[i]).visibility !== 'hidden') return true;
    return false;
  }
  function propose(titre) {
    NV.annonce(titre, '', { duree: 15000 });
    var t = doc.getElementById('nv-toast'), b;
    if (!t) return;
    b = btn('nv-cb-voir', 'Voir le combat', function () { NV.va('heros'); t.hidden = true; montreCarte(); });
    t.insertBefore(b, t.lastChild);
  }
  function appelle(titre) {
    if (occupe()) { propose(titre); return; }
    if (NV.lieu() !== 'heros') NV.va('heros', { sansHistorique: true });
    montreCarte();
  }
  function montreCarte() {
    var s = doc.querySelector('#nv [data-nv="nv-combat"]'), r, haut;
    if (!s || s.hidden) return;
    r = s.getBoundingClientRect(); haut = doc.getElementById('nv-band');
    haut = haut ? haut.offsetHeight : 0;
    if (r.top < haut || r.top > w.innerHeight * 0.6) w.scrollTo(0, Math.max(0, r.top + w.pageYOffset - haut));
  }
  function suit() {
    if (!NV.actif()) return;
    var e = etat(), c = e.combat, debut, k;
    if (!e.pid) return;
    if (!c) {
      if (suivi.combat && suivi.inscrit) NV.annonce('Le combat est terminé.');
      if (suivi.combat) { suivi = { combat: false, inscrit: false, mien: false, vus: {}, cle: '' }; eco = {}; fin = null; rejoint = 0; mortNat = ''; atk = { cle: '', n: 0 }; garderAtk(); }
      barre(e);
      return;
    }
    debut = !suivi.combat;
    suivi.combat = true; suivi.inscrit = c.inscrit;
    k = c.inscrit ? cleTour(e) : '';
    if (k !== suivi.cle) {
      if (suivi.cle) { eco = {}; mortNat = ''; }   /* au premier passage, rien à oublier : une case vient peut-être d'être cochée */
      suivi.cle = k; if (fin && fin.cle !== k) fin = null;
    }
    if (c.inscrit) rejoint = 0;
    barre(e);
    /* une seule fois par tour : si le MJ revient à un tour déjà montré, on propose sans déplacer */
    var avant = suivi.mien;
    suivi.mien = monTour(e);
    if (avant && !suivi.mien && J && J.solde) J.solde();   /* le MJ est passé au suivant : le jet en attente part maintenant */
    if (monTour(e) && !suivi.vus[k]) { suivi.vus[k] = 1; appelle('À toi de jouer'); }
    else if (debut) appelle('Un combat commence');
    else if (monTour(e) && !avant && NV.lieu() !== 'heros') propose('À toi de jouer');
  }

  var abonne = false;
  function brancher() {
    habiller();
    if (abonne) return;
    abonne = true;
    NV.d.abonne(function () { suit(); if (NV.actif()) repeins(); });
    doc.addEventListener('click', surObjet, true);
    w.addEventListener('online', function () { if (NV.actif()) repeins(); });
    w.addEventListener('offline', function () { if (NV.actif()) repeins(); });
    /* attentes qui expirent, barre reconstruite après « Ancienne vue », premier état */
    w.setInterval(function () { if (NV.actif()) { suit(); if (etat().combat) repeins(); } }, 700);
  }

  NV.section({ id: 'nv-combat', lieu: 'heros', col: 2, ordre: 0, visible: function (e) { return !!e.combat; }, monte: monteTour, maj: majTour });
  NV.section({ id: 'nv-combat-etat', lieu: 'heros', col: 2, ordre: 2, visible: aEtat, monte: function (b) { ui.etat = b; }, maj: majEtat });
  NV.section({ id: 'nv-combat-ordre', lieu: 'heros', col: 2, ordre: 8, visible: function (e) { return !!(e.combat && e.combat.ordre.length); }, monte: monteOrdre, maj: majOrdre });
  brancher();
})(window);
