/* combat-coups.js : en Simplifié, la joueuse choisit sa cible ; le MJ (seule autorité) compare le jet à la CA, retire les PV et peut annuler. ES5.
   Refus net seulement pour ce qui ne peut pas être honnête (message mal formé, autre acteur, cible cachée, aucune touche, touche déjà utilisée).
   Au moindre doute, rien n'est perdu ni appliqué : la demande attend le MJ dans S.attente (« Appliquer » ou « Refuser »).
   Actions : atq (jet pour toucher), dgt (dégâts d'un coup qui a touché), sorz (sort à sauvegarde ou projectiles).
   La réponse part dans c.co du personnage (publié dans la vue) : identifiants de cible et « touché / raté » seulement, jamais CA, PV ni nom.
   Le message n'est jamais cru : tout champ inattendu est refusé, et l'arme, le sort, le niveau, le nombre de rayons, les dés, les types de dégâts
   et le critique sont relus ici sur la fiche. L'emplacement doit avoir été vu dépensé (registre gardé sur l'appareil du MJ).
   Règles reprises d'app.js par les fonctions reçues (CA, critique, sauvegardes, PV temporaires) ; ici s'ajoutent les résistances lues sur la fiche du monstre. */
(function (root) {
  'use strict';
  var CS = root.tylCS || (typeof require === 'function' ? require('./combat-simple.js') : null);

  /* champs permis, par forme de message : rien d'autre */
  var KEYS = {
    arme: ['t', 'actor', 'ref', 'tgt', 'arme', 'total', 'nat', 'vrais'],
    jet: ['t', 'actor', 'ref', 'tgt', 'sort', 'niv', 'total', 'nat', 'vrais'],
    dgt: ['t', 'actor', 'ref', 'par', 'vrais'],
    zone: ['t', 'actor', 'ref', 'sort', 'niv', 'cibles', 'par'],
    tirs: ['t', 'actor', 'ref', 'sort', 'niv', 'tirs']
  };
  var COMMON = { ts: 1, from: 1, id: 1 };
  var TYPES = ['acide', 'contondant', 'feu', 'force', 'foudre', 'froid', 'nécrotique', 'perforant', 'poison', 'psychique', 'radiant', 'tonnerre', 'tranchant'];
  var PHYS = { contondant: 1, perforant: 1, tranchant: 1 };
  /* sorts à plusieurs rayons ou projectiles : nombre par lancement */
  var RAYONS = {
    'Scorching Ray': function (niv) { return 3 + Math.max(0, niv - 2); },
    'Magic Missile': function (niv) { return 3 + Math.max(0, niv - 1); },
    'Eldritch Blast': function (niv, perso) { return 1 + (perso >= 5 ? 1 : 0) + (perso >= 11 ? 1 : 0) + (perso >= 17 ? 1 : 0); }
  };
  var PROJECTILES = { 'Magic Missile': { min: 2, max: 5, type: 'force' } };
  var GRACE = 10000, ATTENTE_MAX = 8;

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function int(v, d) { var n = parseInt(v, 10); return isNaN(n) ? d : n; }
  function entier(v, lo, hi) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= lo && v <= hi; }
  function ident(v) { return typeof v === 'string' && v.length > 0 && v.length <= 40 && /^[\w\-.:]+$/.test(v); }
  function propre(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }

  /* ---------- forme des messages ---------- */
  function liste(v, max, ok) { return Array.isArray(v) && v.length >= 1 && v.length <= max && Object.keys(v).length === v.length && v.every(ok); }
  function drapeau(v) { return v === 0 || v === 1; }
  function nombres(v) { return liste(v, 6, function (n) { return entier(n, 0, 999); }); }
  function forme(a) {
    if (!isObj(a)) return '';
    if (a.t === 'atq') return has(a, 'arme') ? 'arme' : 'jet';
    if (a.t === 'dgt') return 'dgt';
    if (a.t === 'sorz') return has(a, 'tirs') ? 'tirs' : 'zone';
    return '';
  }
  function check(a, c, S) {
    var f = forme(a), k;
    if (!f) return 'type inconnu';
    if (!S || !CS || !CS.simple(S)) return 'réservé au mode Simplifié';
    if (!c || c.kind !== 'pj') return 'seul son propre personnage peut attaquer';
    for (k in a) if (has(a, k) && KEYS[f].indexOf(k) < 0 && !COMMON[k]) return 'champ non permis';
    if (!ident(a.ref)) return 'référence invalide';
    if (f === 'dgt') return nombres(a.par) && drapeau(a.vrais) ? '' : 'dégâts invalides';
    if (f === 'arme' || f === 'jet') {
      if (!ident(a.tgt)) return 'cible invalide';
      if (!entier(a.total, -20, 80) || !entier(a.nat, 1, 20) || !drapeau(a.vrais)) return 'jet invalide';
      if (f === 'arme') return entier(a.arme, 0, 11) ? '' : 'arme invalide';
    }
    if (typeof a.sort !== 'string' || !a.sort || a.sort.length > 60 || !entier(a.niv, 0, 9)) return 'sort invalide';
    if (f === 'tirs') return liste(a.tirs, 12, function (x) { return isObj(x) && Object.keys(x).length === 2 && ident(x.tgt) && entier(x.n, 0, 40); }) ? '' : 'projectiles invalides';
    if (f === 'zone') {
      if (!liste(a.cibles, 12, ident) || a.cibles.some(function (x, i) { return a.cibles.indexOf(x) !== i; })) return 'cibles invalides';
      return nombres(a.par) ? '' : 'dégâts invalides';
    }
    return '';
  }

  /* ---------- résistances, immunités, vulnérabilités : texte de la fiche du monstre ---------- */
  function concerne(texte, type, magique) {
    return String(texte || '').toLowerCase().split(';').some(function (g) {
      var cite = TYPES.filter(function (t) { return g.indexOf(t) >= 0; });
      if (/dégâts des sorts/.test(g) && magique) return true;
      if (/attaques? non magiques?|non magiques/.test(g)) return !magique && cite.indexOf(type) >= 0;
      if (/attaques magiques/.test(g)) return !!magique && cite.indexOf(type) >= 0;
      if (/arme|attaque|sort/.test(g)) return false;   /* condition que le site ne sait pas vérifier : au MJ */
      return cite.indexOf(type) >= 0;
    });
  }
  /* d : fiche du monstre ({ re, im, vu }) ; rend { n, mot } */
  function ajuste(n, type, d, conds, magique) {
    var t = String(type || '').toLowerCase().replace(/s$/, ''), res = (conds || []).indexOf('Pétrifié') >= 0, notes = [];
    if (TYPES.indexOf(t) < 0) t = '';
    if (t && d && concerne(d.im, t, magique)) return { n: 0, mot: 'immunité' };
    if (t && d && concerne(d.re, t, magique)) res = true;
    if (res) { n = Math.floor(n / 2); notes.push('résistance'); }
    if (t && d && concerne(d.vu, t, magique)) { n = n * 2; notes.push('vulnérabilité'); }
    return { n: n, mot: notes.join(', ') };
  }

  /* ---------- état gardé ---------- */
  function attend(e) { return e.r === 'w' || !!e.att; }
  /* les douze dernières lignes, et toujours celles qui attendent le MJ */
  function coupe(l) {
    var libres = l.filter(function (e) { return !attend(e); }).length;
    return l.filter(function (e) { return attend(e) || libres-- <= 12; });
  }
  function cleanCo(x) {
    if (!isObj(x) || !Array.isArray(x.l)) return null;
    var n = isObj(x.n) ? x.n : {};
    return { k: propre(x.k, 60), n: { a: Math.max(0, int(n.a, 0)), sa: Math.max(0, int(n.sa, 0)), sb: Math.max(0, int(n.sb, 0)) }, rr: Math.max(0, int(x.rr, 0)),
      l: coupe(x.l.filter(isObj)).map(function (e) {
        var o = { ref: propre(e.ref, 40), tgt: propre(e.tgt, 40), nom: propre(e.nom, 60), sort: propre(e.sort, 60), niv: int(e.niv, 0), arme: int(e.arme, -1), k: propre(e.k, 60),
          r: /^[tcrxsew]$/.test(e.r) ? e.r : 'x', why: propre(e.why, 120), dg: e.dg ? 1 : 0, ligne: propre(e.ligne, 400) };
        /* att : attend le MJ ; fin : le tour suivant a commencé ; dep : emplacement payé par ce lancement ; eff : a blessé */
        if (e.att) o.att = 1;
        if (e.fin) o.fin = 1;
        if (e.eff) o.eff = 1;
        if (e.dep) { o.dep = propre(e.dep, 64); o.depn = int(e.depn, 0); }
        if (e.lot) o.lot = propre(e.lot, 40);
        if (e.vif !== undefined) o.vif = e.vif ? 1 : 0;   /* côté joueuse : l'état relu est déjà la vue */
        return o;
      }) };
  }
  function cleanCoups(x) {
    if (!Array.isArray(x)) return [];
    return x.filter(function (r) { return isObj(r) && r.id && Array.isArray(r.tg); }).slice(-20);
  }
  function cleTour(S) { return S.round + ':' + (S.activeId || ''); }
  function cleanAttente(x) {
    if (!Array.isArray(x)) return [];
    return x.filter(function (r) { return isObj(r) && typeof r.id === 'string' && isObj(r.a) && typeof r.actor === 'string'; }).slice(-30);
  }
  /* une touche vaut jusqu'au début du prochain tour de qui l'a obtenue */
  function perimee(e, id, S) { return !!e.fin || (S.activeId === id && e.k !== cleTour(S)); }
  /* ce que la vue publie : ni nom, ni PV, ni ligne de journal, ni l'identifiant de qui joue (il peut être caché) ; « vif » : touche encore valable */
  function voir(co, S, id) {
    var x = cleanCo(co);
    return x ? { l: x.l.map(function (e) {
      var o = { ref: e.ref, tgt: e.tgt, nom: e.nom, sort: e.sort, niv: e.niv, r: e.r, why: e.why, dg: e.dg, vif: S && !perimee(e, id, S) ? 1 : 0 };
      if (e.att) o.att = 1;
      return o;
    }) } : null;
  }

  /* ---------- registre du MJ : emplacements vus dépensés, sorts en cours, dernier tour ---------- */
  var CLE = 'tyl-coups-mj', reg = null;
  function registre() {
    if (reg) return reg;
    try { reg = JSON.parse(root.localStorage.getItem(CLE)); } catch (e) { reg = null; }
    if (!isObj(reg) || !isObj(reg.p) || !isObj(reg.tour)) reg = { p: {}, tour: { act: '', avant: '', at: 0 } };
    return reg;
  }
  function ranger() { try { root.localStorage.setItem(CLE, JSON.stringify(registre())); } catch (e) { /* stockage indisponible */ } }
  /* appelée par le MJ à chaque affichage et avant chaque message : un emplacement ne compte que si on l'a vu passer à « dépensé » pendant un combat */
  var prevu = false;
  function fini(S) { return !S.activeId && !S.gap; }
  /* une ligne « en attente » dont la demande n'existe plus chez le MJ est close */
  function orphelines(S) {
    var l = cleanAttente(S.attente);
    (S.combatants || []).forEach(function (c) {
      ((c.co && c.co.l) || []).forEach(function (e) {
        if (!attend(e) || l.some(function (r) { return r.actor === c.id && r.a.ref === e.ref; })) return;
        if (e.r === 'w') { e.r = 'x'; e.dg = 1; e.why = 'Demande abandonnée.'; }
        e.att = 0;
      });
    });
  }
  function observe(H) {
    var S = H.S(), r = registre(), change = false;
    if (!CS || !CS.simple(S)) return;
    orphelines(S);
    /* combat fini ou arrêté : plus rien à valider (hors de l'affichage en cours, qui nous appelle) */
    if (!prevu && fini(S) && cleanAttente(S.attente).length) { prevu = true; root.setTimeout(function () { prevu = false; fermeTout(H); }, 0); }
    if ((S.activeId || '') !== r.tour.act) { r.tour = { act: S.activeId || '', avant: r.tour.act, at: Date.now() }; change = true; }
    (S.combatants || []).forEach(function (c) {
      if (c.co && c.co.l && S.activeId === c.id) c.co.l.forEach(function (x) { if (!x.fin && x.k !== cleTour(S)) { x.fin = 1; } });
      if (c.kind !== 'pj' || !c.libId) return;
      var e = H.libFor(c), u, p, k, d, cles = {};
      if (!e) return;
      u = H.usage(e); p = r.p[c.libId];
      if (!p) { r.p[c.libId] = { vu: u, cred: {}, lance: {} }; change = true; return; }
      for (k in u) cles[k] = 1;
      for (k in p.vu) cles[k] = 1;
      for (k in cles) {
        d = (u[k] || 0) - (p.vu[k] || 0);
        if (!d) continue;
        p.cred[k] = Math.max(0, (p.cred[k] || 0) + d); change = true;
        /* dépensé pendant ce tour : seule preuve qui permette de rendre */
        p.frais = p.frais || {};
        if (!p.frais[k] || p.frais[k].t !== cleTour(S)) p.frais[k] = { t: cleTour(S), n: 0 };
        p.frais[k].n = Math.max(0, p.frais[k].n + d);
      }
      p.vu = u;
      if (!S.activeId && (Object.keys(p.cred).length || Object.keys(p.lance).length)) { p.cred = {}; p.lance = {}; change = true; }
    });
    if (change) ranger();
  }
  function compte(H, c) { var r = registre(); return r.p[c.libId] || (r.p[c.libId] = { vu: H.usage(H.libFor(c)), cred: {}, lance: {} }); }

  /* ---------- côté MJ ---------- */
  function carnet(c, S) {
    var co = cleanCo(c.co) || { k: '', n: { a: 0, sa: 0, sb: 0 }, rr: 0, l: [] };
    if (co.k !== cleTour(S)) { co.k = cleTour(S); co.n = { a: 0, sa: 0, sb: 0 }; }
    return co;
  }
  function trouve(co, ref) { return co.l.filter(function (e) { return e.ref === ref; })[0]; }
  /* la cible telle que les joueuses la voient : cachée ou retirée, même réponse */
  function cible(H, c, id) {
    var S = H.S(), vus = (CS.viewOf(S).combatants || []).map(function (x) { return x.id; }), t = H.byId(id);
    if (!t || vus.indexOf(id) < 0 || t.id === c.id) return { why: 'La cible n\'est plus là.' };
    return { t: t, mort: t.kind === 'mj' && t.hp <= 0 && !t.dsv ? 'La cible est déjà à terre.' : '' };
  }
  function debout(H, c) { return c.hp <= 0 ? 'Tu es à 0 PV.' : H.incapable(c) ? 'Ton état t\'empêche d\'agir.' : ''; }
  /* grâce : le jet partait pendant que le MJ passait au tour suivant */
  function sonTour(H, c, reaction) {
    var S = H.S(), t = registre().tour;
    if (!S.activeId) return 'Le combat n\'a pas commencé.';
    if (debout(H, c)) return debout(H, c);
    if (reaction || S.activeId === c.id) return '';
    return t.avant === c.id && Date.now() - t.at < GRACE ? '' : 'Ce n\'est pas ton tour.';
  }
  function monstre(H, t) { var r = t.cid && H.bMap[t.cid]; return r && r.d ? r.d : null; }
  /* journal : une seule ligne par attaque, remplacée quand la suite arrive */
  function ecrit(H, fn, texte, ancienne) {
    var r0 = H.S().round, ligne;
    H.mutate(function () {
      var S = H.S(), i = ancienne ? S.log.indexOf(ancienne) : -1;
      if (i >= 0) S.log.splice(i, 1);
      fn();
    }, function () {
      var x = texte(), log = H.S().log, n = 2, y = x;
      while (log.indexOf('Round ' + H.S().round + ' · ' + y) >= 0) y = x + ' · n° ' + n++;
      ligne = 'Round ' + H.S().round + ' · ' + y;
      return y;
    });
    return ligne || 'Round ' + r0;
  }
  /* refus net : ne peut pas être honnête */
  function refus(H, c, a, why, quoi, ancienne) {
    var S = H.S(), co = carnet(c, S);
    co.l.push({ ref: a.ref, tgt: '', nom: propre(quoi, 60), sort: propre(a.sort, 60), niv: int(a.niv, 0), arme: -1, k: cleTour(S), r: 'x', why: why, dg: 1, ligne: '' });
    H.mutate(function () { oublieLigne(H, ancienne); c.co = cleanCo(co); }, c.name + ', ' + propre(quoi, 60) + ' : refusé (' + why + ')');
  }
  function oublieLigne(H, ligne) { var l = H.S().log, i = ligne ? l.indexOf(ligne) : -1; if (i >= 0) l.splice(i, 1); }
  function attenteDe(H, id) { return cleanAttente(H.S().attente).filter(function (r) { return r.actor === id; }).length; }
  /* « À valider » : rien n'est appliqué ; la ligne du journal porte la raison, les boutons sont dessinés par le journal du MJ */
  function enAttente(H, c, co, rec, quoi) {
    rec.actor = c.id;
    rec.pj = { libId: c.libId || '', base: c.base || '', kind: 'pj' };
    rec.txt = c.name + ', ' + quoi;
    H.mutate(function () { c.co = cleanCo(co); }, function () {
      var S = H.S(), t = 'À valider : ' + rec.txt + ' (' + rec.why + ')';
      rec.ligne = 'Round ' + S.round + ' · ' + t;
      S.attente = cleanAttente((S.attente || []).concat([rec]));
      return t;
    });
    H.fige();
  }
  function avant(t) { return { id: t.id, hp: t.hp, temp: t.temp, ds: JSON.stringify(t.ds || null), conds: t.conds.slice(), cr: (t.cr || []).slice(), ko: t.ko || 0 }; }
  function ecart(t, a) {
    return { id: a.id, dhp: a.hp - t.hp, dtemp: a.temp - t.temp, ds0: a.ds, ds1: JSON.stringify(t.ds || null),
      conds: t.conds.filter(function (x) { return a.conds.indexOf(x) < 0; }), cr: (t.cr || []).slice(a.cr.length), ko0: a.ko };
  }
  /* applique des dégâts à une ou plusieurs cibles en une seule action annulable ; rend la ligne écrite */
  function frappe(H, c, id, liste, texte, apres, ancienne) {
    var S0 = H.S(), rec = { id: c.id + ':' + id, ligne: '', r0: S0.round, act0: S0.activeId, win: 0, fait: 0, tg: [] }, won0 = !!S0.won, avants = [], suite = [];
    rec.ligne = ecrit(H, function () {
      liste.forEach(function (x, i) {
        var av = avant(x.t);
        if (!avants.some(function (y) { return y.id === av.id; })) avants.push(av);
        suite[i] = x.n > 0 ? H.takeDmg(x.t, x.n, !!x.crit) : '';
        H.setFx(x.n <= 0 ? 'miss' : x.t.hp <= 0 ? 'ko' : x.crit ? 'crit' : 'hit', c.id, x.t.id, x.n);
      });
      apres();
    }, function () { return texte(suite); }, ancienne);
    H.mutateFin(function () {
      var S = H.S();
      rec.tg = avants.map(function (a) { var t = H.byId(a.id); return t ? ecart(t, a) : null; }).filter(Boolean);
      rec.win = S.won && !won0 ? S.won.n : 0;
      S.coups = cleanCoups((S.coups || []).concat([rec]));
    });
    return rec;
  }
  function etat(t) { return t.hp <= 0 ? ', à terre' : ''; }

  /* ---------- ce que la fiche permet ---------- */
  /* maximum théorique de chaque part (somme de dés et de fixes, dés doublés sur un critique) ; null : incalculable */
  function borne(d, crit) {
    var s = String(d || '').replace(/\s/g, '').replace(/−/g, '-'), re = /([+-]?)(?:(\d*)d(\d+)|(\d+))/g, m, total = 0, lu = 0;
    while ((m = re.exec(s))) {
      if (m.index !== lu || (lu && !m[1])) return null;
      lu = re.lastIndex;
      total += (m[1] === '-' ? -1 : 1) * (m[3] ? int(m[2] || 1, 1) * (crit ? 2 : 1) * int(m[3], 0) : int(m[4], 0));
    }
    return s && lu === s.length ? Math.max(0, total) : null;
  }
  function bornes(parts, crit) { return parts.map(function (p) { return borne(p.d, crit); }); }
  function somme(l) { return l.reduce(function (s, n) { return s + n; }, 0); }
  /* rend '' ou la raison du doute */
  function horsBorne(par, max) {
    var tout, total = somme(par);
    if (!max.length || max.some(function (n) { return n === null; })) return 'maximum incalculable avec ta fiche';
    if (par.length !== max.length) return 'les parts de dégâts ne correspondent pas à la fiche';
    tout = somme(max);
    /* les bonus de toutes les parts peuvent être comptés avec la première */
    if (total > tout || par.some(function (n, i) { return i && n > max[i]; })) return total + ' dégâts, au-dessus du maximum (' + tout + ')';
    return '';
  }
  /* résistances : par type, après addition (5 feu + 5 feu résistés font 5, pas 4) */
  function applique(H, t, lignes, magique) {
    var par = {}, ordre = [], total = 0, lances = 0, notes = [], types = [];
    lignes.forEach(function (x) { var k = String(x.t || '').toLowerCase().replace(/s$/, ''); if (par[k] === undefined) { par[k] = 0; ordre.push(k); } par[k] += x.n; });
    ordre.forEach(function (k) {
      var j = ajuste(par[k], k, monstre(H, t), t.conds, magique);
      total += j.n; lances += par[k];
      if (par[k] && j.mot && notes.indexOf(j.mot) < 0) notes.push(j.mot);
      if (k && (par[k] || !types.length)) types.push(propre(k, 24));
    });
    return { n: total, lances: lances, mot: notes.join(', '), types: types.join(' et ') };
  }

  /* un lancement de niveau 1+ : l'emplacement doit avoir été vu dépensé */
  function depense(H, c, r, niv) {
    var e = H.libFor(c), p = compte(H, c), cles = ['s' + niv, 'p', 'a' + niv, 'i' + r.e], i, k;
    if (H.gratuit(e, r)) return { ok: true };
    for (i = 0; i < cles.length; i++) {
      k = cles[i];
      if (p.cred[k] > 0 && (k !== 'p' || H.pacte(e) === niv)) return { ok: true, cle: k };
    }
    return { ok: false, why: 'emplacement non prouvé pour ' + r.n };
  }
  function perdue(H, c, r) { return !!r.k && H.conc(H.libFor(c)) !== r.n; }
  function durable(H, c, r) { return r.k ? !perdue(H, c, r) : /minute|heure|jour/i.test(r.d || ''); }
  function rayons(H, c, r, niv) { var f = RAYONS[r.e]; return f ? f(niv, H.niveau(H.libFor(c))) : 1; }
  /* rayons du lancement en cours, sort encore actif, ou nouveau lancement. why : doute (rien n'est refusé ici) ; prend() réserve, qu'on attende le MJ ou non.
     lot : le lancement ; dep / depn : le compteur vu dépensé pendant ce tour pour lui, et sa valeur (de quoi rendre) */
  function droit(H, c, co, r, niv, dernier, ref) {
    var S = H.S(), p = compte(H, c), k = cleTour(S), x = p.lance[r.e], g = H.ecoOf(c).g || 0, genre = H.spellKind(r), why = '', d = { ok: true }, gratuit = H.gratuit(H.libFor(c), r), cred = r.l > 0 && !gratuit && depense(H, c, r, niv).ok, f, dep = '', depn = 0;
    if (x && x.reste > 0 && (x.k === k || (r.l > 0 && !cred && !gratuit))) {
      return { niv: x.niv, why: x.k === k ? '' : 'le tour de ce sort est passé', lot: x.lot, dep: x.dep, depn: x.depn, prend: function () { x.reste--; ranger(); } };
    }
    if (r.l > 0 && x && x.k !== k && durable(H, c, r) && !(cred && niv > x.niv)) return { niv: x.niv, why: '', lot: ref, suite: 1, prend: function () { p.lance[r.e] = { niv: x.niv, k: k, reste: rayons(H, c, r, x.niv) - 1, lot: ref }; ranger(); } };
    if (genre === 'r' ? co.rr === S.round : genre === 'b' ? co.n.sb >= 1 : co.n.sa + (co.n.a ? 1 : 0) >= 1 + g) why = genre === 'r' ? 'réaction déjà utilisée ce round' : genre === 'b' ? 'action bonus déjà utilisée ce tour' : 'action déjà utilisée ce tour';
    if (r.l > 0) d = depense(H, c, r, niv);
    if (!d.ok) why = (x && perdue(H, c, r) ? 'concentration perdue sur ' + r.n + ', ' : '') + d.why + (why ? ', ' + why : '');
    f = d.cle && p.frais && p.frais[d.cle];
    if (f && f.t === k && f.n > 0) { dep = d.cle; depn = H.usage(H.libFor(c))[d.cle] || 0; }
    return { niv: niv, why: why, cle: d.cle, genre: genre, lot: ref, dep: dep, depn: depn, attend: !d.ok && !dernier, prend: function () {
      if (d.cle) p.cred[d.cle]--;
      if (dep) f.n--;
      p.lance[r.e] = { niv: niv, k: k, reste: rayons(H, c, r, niv) - 1, lot: ref, dep: dep, depn: depn };
      if (genre === 'r') co.rr = S.round; else if (genre === 'b') co.n.sb++; else co.n.sa++;
      ranger();
    } };
  }
  /* le sort demandé existe-t-il, et la fiche le permet-elle ? */
  function surFiche(H, c, r, niv) { return !!H.libFor(c) && H.connait(c, r) && (r.l === 0 ? niv === 0 : niv >= r.l); }

  function paye(o, lot) {
    if (lot.lot) o.lot = lot.lot;
    if (lot.dep) { o.dep = lot.dep; o.depn = lot.depn; }
    return o;
  }
  /* f : la demande que le MJ vient de valider (aucun doute à relever, rien à réserver de nouveau) */
  function attaque(a, c, H, dernier, f) {
    var S = H.S(), co = carnet(c, S), arme = null, sort = null, doutes = [], x, d = null, niv = 0, lot = {};
    if (f) co.l = co.l.filter(function (e) { return e.ref !== a.ref; });
    if (trouve(co, a.ref)) return '';
    if (has(a, 'arme')) { arme = H.arme(c, a.arme); if (!arme) doutes.push('cette arme n\'est pas sur la fiche'); }
    else {
      sort = H.spell(a.sort);
      if (!sort || !sort.at) { refus(H, c, a, 'Ce sort ne demande pas de jet pour toucher.', 'attaque', f && f.ligne); return ''; }
      niv = a.niv;
      if (!surFiche(H, c, sort, niv)) doutes.push('sort ou niveau absent de la fiche');
    }
    var nom = propre(arme ? arme.nom : sort ? sort.n : 'attaque', 60), bonus = arme ? arme.bonus : sort && H.libFor(c) ? H.cast(H.libFor(c), sort).atk : 0;
    x = cible(H, c, a.tgt);
    if (x.why) { refus(H, c, a, x.why, nom, f && f.ligne); return ''; }
    var t = x.t;
    if (!f) {
      var tour = sonTour(H, c, sort && H.spellKind(sort) === 'r');
      if (tour) doutes.push(tour);
      if (x.mort) doutes.push(x.mort);
      /* +4 : Bénédiction ; aux vrais dés on ne connaît pas le dé */
      if (a.total > (a.vrais ? 20 : a.nat) + bonus + 4) doutes.push('total de ' + a.total + ' au-dessus du maximum avec +' + bonus);
      if (arme) {
        var par = H.extraAtk(c), g = H.ecoOf(c).g || 0;
        if (co.n.a >= par * (1 + g) || co.n.sa + Math.floor(co.n.a / par) >= 1 + g) doutes.push('plus d\'attaque ce tour');
      } else if (H.libFor(c)) {
        d = droit(H, c, co, sort, niv, dernier, a.ref);
        if (d.attend) return 'attend';
        if (d.why) doutes.push(d.why);
        niv = d.niv; lot = d;
      }
      if (arme) co.n.a++; else if (d) d.prend();
    } else { niv = f.niv || niv; lot = f; }
    var e = { ref: a.ref, tgt: t.id, nom: nom, sort: sort ? a.sort : '', niv: niv, arme: arme ? a.arme : -1, k: cleTour(S), r: 'w', why: '', dg: 1, ligne: '' };
    paye(e, lot);
    if (doutes.length) {
      if (attenteDe(H, c.id) >= ATTENTE_MAX) { refus(H, c, a, 'Trop d\'attaques en attente du MJ.', nom); return ''; }
      co.l.push(e);
      enAttente(H, c, co, paye({ id: c.id + ':' + a.ref, a: a, why: doutes.join(', '), sort: e.sort, niv: niv, genre: d && d.genre || '', suite: d && d.suite || 0, gratuit: sort && H.libFor(c) && H.gratuit(H.libFor(c), sort) ? 1 : 0, tour: cleTour(S) }, lot), nom + ', jet de ' + a.total + ' pour toucher ' + t.name);
      return '';
    }
    var ca = H.acNow(t), cmin = arme ? H.critMin(c) : 20, touche = a.nat === 20 || (a.nat !== 1 && a.total >= ca), crit = touche && a.nat >= cmin;
    if (touche && !crit && (arme ? arme.mel : sort && /contact/i.test(sort.r || '')) && H.condHas(t, ['Paralysé', 'Inconscient'])) crit = true;
    if (a.nat === 1) H.nat1(c.name, nom);
    e.r = touche ? (crit ? 'c' : 't') : 'r'; e.dg = touche ? 0 : 1;
    co.l.push(e);
    e.ligne = ecrit(H, function () { c.co = co; H.setFx(touche ? 'hit' : 'miss', c.id, t.id, 0); }, function () {
      return c.name + ', ' + nom + ' sur ' + t.name + ' : ' + (touche ? (crit ? 'touché (critique)' : 'touché') + ', en attente des dégâts' : 'raté') + ' (' + a.total + ' contre CA ' + ca + ')' + (a.vrais ? ' · vrais dés' : '') + (f ? ' · validé' : '');
    }, f && f.ligne);
    H.mutateFin(function () { c.co = cleanCo(co); });
    return '';
  }

  function degats(a, c, H, f) {
    var S = H.S(), co = cleanCo(c.co), e = co && trouve(co, a.ref), doutes = [];
    if (!e || (e.r !== 't' && e.r !== 'c')) { H.logLine(c.name + ' : dégâts refusés (aucune touche en attente)'); return; }
    if (e.dg) { H.logLine(c.name + ', ' + e.nom + ' : dégâts refusés (cette touche a déjà servi)'); return; }
    if (e.att && !f) return;   /* déjà soumis au MJ */
    function non(w) {
      e.dg = 1; e.att = 0; e.why = w;
      H.mutate(function () { oublieLigne(H, f && f.ligne); c.co = co; }, c.name + ', ' + e.nom + ' : dégâts refusés (' + w + ')');
    }
    var x = cible(H, c, e.tgt);
    if (x.why) { non(x.why); return; }
    var sort = e.sort ? H.spell(e.sort) : null, arme = sort ? null : H.arme(c, e.arme);
    var parts = sort ? H.parts(H.libFor(c), sort, e.niv) : arme ? arme.parts : [], crit = e.r === 'c', max = bornes(parts, crit), types = parts.map(function (p) { return p.t; });
    /* un sort : un seul nombre, borné par toutes ses parts réunies */
    if (sort) { max = max.length && max.indexOf(null) < 0 ? [somme(max)] : []; types = [sort.dt || '']; }
    var t = x.t, total = somme(a.par);
    if (!f) {
      if (fini(S)) doutes.push('le combat est terminé');
      if (perimee(e, c.id, S)) doutes.push('le tour de cette attaque est passé');
      if (debout(H, c)) doutes.push(debout(H, c));
      if (x.mort) doutes.push(x.mort);
      if (sort && perdue(H, c, sort)) doutes.push('concentration perdue sur ' + sort.n);
      if (!sort && !arme) doutes.push('cette arme n\'est plus sur la fiche');
      else if (horsBorne(a.par, max)) doutes.push(horsBorne(a.par, max) + (a.vrais ? ', vrais dés' : ''));
      if (doutes.length) {
        if (attenteDe(H, c.id) >= ATTENTE_MAX) { H.logLine(c.name + ', ' + e.nom + ' : trop d\'attaques en attente du MJ'); return; }
        e.att = 1;
        enAttente(H, c, co, paye({ id: c.id + ':' + a.ref + ':d', a: a, why: doutes.join(', '), sort: e.sort, niv: e.niv, genre: sort ? H.spellKind(sort) : '', gratuit: sort && H.gratuit(H.libFor(c), sort) ? 1 : 0, tour: e.k }, e), e.nom + ', ' + total + ' dégâts sur ' + t.name);
        return;
      }
    }
    var magique = !!e.sort || /\+\s?\d|magique/i.test(e.nom);
    var r = applique(H, t, a.par.map(function (n, i) { return { n: n, t: types[i] || '' }; }), magique);
    var mundane = !magique && /résistance|immunité/.test(r.mot) && types.some(function (p) { return PHYS[String(p || '').toLowerCase().replace(/s$/, '')]; });
    var haut = !a.vrais ? '' : horsBorne(a.par, max) && max.indexOf(null) < 0 && max.length ? ' · vrais dés au-delà du maximum (' + somme(max) + ')' : ' · vrais dés';
    e.att = 0;
    frappe(H, c, a.ref, [{ t: t, n: r.n, crit: crit }], function (suite) {
      return c.name + ', ' + e.nom + ' sur ' + t.name + ' : ' + (crit ? 'touché (critique)' : 'touché') + ', ' + r.n + (r.types ? ' ' + r.types : ' dégâts') +
        (r.mot ? ' (' + r.mot + ', ' + r.lances + ' lancés' + (mundane ? ', arme comptée comme non magique' : '') + ')' : '') + etat(t) + (suite[0] || '') +
        haut + (f ? ' · validé' : '');
    }, function () { oublieLigne(H, f && f.ligne); e.dg = 1; e.eff = 1; c.co = co; }, e.ligne);
  }

  function sortZone(a, c, H, dernier, f) {
    var S = H.S(), co = carnet(c, S), r = H.spell(a.sort), prj = has(a, 'tirs') ? PROJECTILES[a.sort] : null, doutes = [];
    if (f) co.l = co.l.filter(function (e) { return e.ref !== a.ref; });
    if (trouve(co, a.ref) || trouve(co, a.ref + '.0')) return '';
    var nom = r ? r.n : 'sort', niv = a.niv, ancienne = f && f.ligne;
    if (!r || (has(a, 'tirs') ? !prj : !r.sv || r.at || r.hd || !r.dm)) { refus(H, c, a, 'Ce sort ne se lance pas de cette façon.', nom, ancienne); return ''; }
    var lib = H.libFor(c);
    if (!lib) { refus(H, c, a, 'Ta fiche est introuvable.', nom, ancienne); return ''; }
    var vues = (prj ? a.tirs.map(function (x) { return x.tgt; }) : a.cibles).map(function (id) { return cible(H, c, id); });
    /* aucune cible connue : refus ; une cible disparue ne perd que sa part */
    if (!vues.some(function (x) { return x.t; })) { refus(H, c, a, vues[0].why, nom, ancienne); return ''; }
    var debouts = vues.some(function (x) { return x.t && !x.mort; }), d = null, lot = f || {};
    if (!f) {
      if (!surFiche(H, c, r, niv)) doutes.push('sort ou niveau absent de la fiche');
      var tour = sonTour(H, c, H.spellKind(r) === 'r');
      if (tour) doutes.push(tour);
      if (!debouts) doutes.push('la cible est déjà à terre');
      if (prj && (a.tirs.length > rayons(H, c, r, niv) || a.tirs.some(function (x) { return x.n < prj.min || x.n > prj.max; }))) doutes.push('trop de projectiles, ou dés impossibles, pour ce niveau');
      if (!prj) { var max = bornes(H.parts(lib, r, niv), false), h = horsBorne(a.par, max.length && max.indexOf(null) < 0 ? [somme(max)] : []); if (h) doutes.push(h); }
      d = droit(H, c, co, r, niv, dernier, a.ref);
      if (d.attend) return 'attend';
      if (d.why) doutes.push(d.why);
      niv = d.niv; lot = d;
      d.prend();
      compte(H, c).lance[r.e].reste = 0; ranger();
    } else niv = f.niv || niv;
    var lances = prj ? a.tirs.reduce(function (s, x) { return s + x.n; }, 0) : somme(a.par);
    function note(t, res) {
      var o = { ref: a.ref + '.' + rendu.length, tgt: t ? t.id : '', nom: nom, sort: a.sort, niv: niv, arme: -1, k: cleTour(S), r: res, why: res === 'x' ? 'Une cible n\'était plus là.' : '', dg: 1, ligne: '' };
      rendu.push(o);
    }
    var liste = [], rendu = [], partis = 0;
    if (doutes.length) {
      if (attenteDe(H, c.id) >= ATTENTE_MAX) { refus(H, c, a, 'Trop d\'attaques en attente du MJ.', nom); return ''; }
      var noms = []; vues.forEach(function (x) { if (x.t && noms.indexOf(x.t.name) < 0) noms.push(x.t.name); });
      var w = { ref: a.ref, tgt: '', nom: nom, sort: a.sort, niv: niv, arme: -1, k: cleTour(S), r: 'w', why: '', dg: 1, ligne: '' };
      paye(w, lot);
      co.l.push(w);
      enAttente(H, c, co, paye({ id: c.id + ':' + a.ref, a: a, why: doutes.join(', '), sort: a.sort, niv: niv, genre: d.genre || '', suite: d.suite || 0, gratuit: H.gratuit(lib, r) ? 1 : 0, tour: cleTour(S) }, lot), nom + ', ' + lances + ' dégâts sur ' + noms.join(', '));
      return '';
    }
    var cf = H.cast(lib, r);
    vues.forEach(function (x, i) {
      var t = x.t;
      if (!t || (x.mort && debouts)) { partis++; return; }
      if (prj) {
        var deja = liste.filter(function (y) { return y.t === t; })[0];
        if (deja) { deja.brut += a.tirs[i].n; deja.k++; } else { liste.push({ t: t, brut: a.tirs[i].n, k: 1 }); note(t, 't'); }
        return;
      }
      var z = H.zSave(t, { sv: r.sv }), de = z.auto ? 0 : H.d20(), de2 = !z.auto && z.adv !== 'n' ? H.d20() : 0;
      if (de2) de = z.adv === 'a' ? Math.max(de, de2) : Math.min(de, de2);
      var reussi = !z.auto && de + z.bonus >= cf.dc, half = !!r.hf, p = a.par[0];
      var n = z.evade && half ? (reussi ? 0 : Math.floor(p / 2)) : reussi ? (half ? Math.floor(p / 2) : 0) : p;
      var j = applique(H, t, [{ n: n, t: r.dt }], true);
      liste.push({ t: t, n: j.n, reussi: reussi, jet: z.auto ? 'auto' : de + z.bonus, mot: n ? j.mot : '' });
      note(t, reussi ? 's' : 'e');
    });
    if (prj) liste.forEach(function (y) { var j = applique(H, y.t, [{ n: y.brut, t: prj.type }], true); y.n = j.n; y.mot = j.mot; });
    if (partis) note(null, 'x');
    co.l = coupe(co.l.concat(rendu));
    var type = prj ? prj.type : String(r.dt || '');
    frappe(H, c, a.ref, liste, function (suite) {
      var mots = liste.map(function (y, i) {
        return y.t.name + ' ' + (prj ? y.k + ' projectile' + (y.k > 1 ? 's' : '') + ', ' : (y.reussi ? 'réussit' : 'rate') + ' (' + y.jet + '), ') + y.n + (type ? ' ' + type : '') + (y.mot ? ' (' + y.mot + ')' : '') + etat(y.t) + (suite[i] || '');
      });
      return c.name + ', ' + nom + (prj ? '' : ' (sauvegarde ' + r.sv + ' DD ' + cf.dc + ')') + ' : ' + mots.join(' ; ') + (partis ? ' · ' + partis + (prj ? ' projectile(s) sans cible' : ' cible(s) disparue(s)') : '') + (f ? ' · validé' : '');
    }, function () { c.co = co; }, ancienne);
    return '';
  }

  /* ---------- la décision du MJ ---------- */
  /* ne rend que ce qui a été vu dépensé pour ce lancement et que la fiche montre encore ; sinon le dit. Rend la fin de la ligne du journal */
  function rend(H, c, rec) {
    var S = H.S(), co = c && cleanCo(c.co), sort = rec.sort ? H.spell(rec.sort) : null, autres, p, u, k = rec.dep, main = '. Rends l\'emplacement à la main si besoin';
    if (!sort || !rec.niv || rec.gratuit) return '';
    if (rec.suite) return ', rien à rendre : sort déjà en cours';
    autres = co && rec.lot ? co.l.filter(function (e) { return e.lot === rec.lot && e.ref !== rec.a.ref && e.ref.indexOf(rec.a.ref + '.') !== 0; }) : [];
    if (autres.some(function (e) { return e.eff || e.r === 't' || e.r === 'c'; })) return ', rien à rendre : un autre jet de ce lancement a touché';
    if (autres.some(attend)) return ', rien à rendre pour l\'instant : un autre jet de ce lancement attend';
    u = k && H.libFor(rec.pj) ? H.usage(H.libFor(rec.pj)) : null;
    if (!u || !(u[k] >= Math.max(1, rec.depn || 0))) return main;
    p = rec.pj.libId ? registre().p[rec.pj.libId] : null;
    if (p && p.vu[k] > 0) p.vu[k]--;   /* ce retour n'est pas une nouvelle dépense à décompter */
    if (p && p.lance[rec.sort] && p.lance[rec.sort].lot === rec.lot) delete p.lance[rec.sort];
    ranger();
    if (!H.rendre(rec.pj, k, sort.k ? sort.n : '')) return main;
    if (co) co.l.forEach(function (e) { if (e.lot === rec.lot) delete e.dep; });
    if (co) c.co = co;
    if (c && rec.tour === cleTour(S) && rec.genre && c.eco) c.eco[rec.genre] = 0;
    return k === 'p' ? ', emplacement de pacte rendu' : k.charAt(0) === 's' ? ', emplacement de niveau ' + k.slice(1) + ' rendu' : ', utilisation rendue';
  }
  /* toutes les cibles de la demande ont disparu */
  function sansCible(H, c, a) {
    var co = cleanCo(c.co), e = co && trouve(co, a.ref), ids = a.t === 'dgt' ? [e && e.tgt] : a.t === 'atq' ? [a.tgt] : a.tirs ? a.tirs.map(function (x) { return x.tgt; }) : a.cibles;
    return ids.every(function (id) { return !!cible(H, c, id).why; });
  }
  /* « Appliquer » ou « Refuser » : une seule fois par demande. Une demande qui ne peut plus s'appliquer se referme comme un refus */
  function decide(id, oui, H, motif) {
    var S = H.S(), l = cleanAttente(S.attente), rec = l.filter(function (r) { return r.id === id; })[0], c, a, quoi = motif || 'Refusé';
    if (!rec) return false;
    c = H.byId(rec.actor); a = rec.a;
    if (oui && fini(S)) { oui = false; quoi = 'Combat terminé'; }
    else if (oui && (!c || check(a, c, S))) { oui = false; quoi = 'Demande impossible à appliquer'; }
    else if (oui && sansCible(H, c, a)) { oui = false; quoi = 'La cible n\'est plus là'; }
    S.attente = l.filter(function (r) { return r !== rec; });
    if (oui) {
      if (a.t === 'atq') attaque(a, c, H, true, rec); else if (a.t === 'dgt') degats(a, c, H, rec); else sortZone(a, c, H, true, rec);
    } else {
      var rendu = rend(H, c, rec), co = c && cleanCo(c.co), e = co && trouve(co, a.ref);
      if (e) { e.att = 0; e.dg = 1; e.why = quoi === 'Refusé' ? 'Refusé par le MJ.' : quoi + '.'; if (e.r === 'w') e.r = 'x'; }
      H.mutate(function () { oublieLigne(H, rec.ligne); if (co) c.co = co; }, quoi + ' : ' + rec.txt + rendu);
    }
    H.fige();
    return true;
  }
  function fermeTout(H) {
    if (!fini(H.S())) return;
    cleanAttente(H.S().attente).forEach(function (r) {
      if (r.dep && !H.libFor(r.pj)) return;   /* fiches pas encore chargées : au prochain affichage */
      decide(r.id, false, H, 'Combat terminé');
    });
  }

  /* rend 'attend' si la dépense de l'emplacement n'est pas encore arrivée : l'appelant réessaie, puis passe dernier = true */
  function apply(a, c, H, dernier) {
    observe(H);
    if (a.t === 'atq') return attaque(a, c, H, dernier);
    if (a.t === 'dgt') degats(a, c, H);
    else if (a.t === 'sorz') return sortZone(a, c, H, dernier);
    return '';
  }

  /* annulation ciblée : rend ce que ce coup a retiré, même après d'autres actions, une seule fois */
  function annule(id, H) {
    var rec = cleanCoups(H.S().coups).filter(function (r) { return r.id === id; })[0];
    if (!rec || rec.fait) return false;
    var noms = [];
    H.mutate(function () {
      var S = H.S();
      rec.fait = 1;
      rec.tg.forEach(function (g) {
        var t = H.byId(g.id);
        if (!t) { noms.push('une cible retirée'); return; }
        t.hp = Math.max(0, Math.min(t.max, t.hp + g.dhp));
        if (g.dtemp > 0) t.temp = Math.max(t.temp, t.temp + g.dtemp);
        if (JSON.stringify(t.ds || null) === g.ds1 && g.ds0 !== 'null') t.ds = JSON.parse(g.ds0);
        if (g.conds.length) t.conds = t.conds.filter(function (x) { return g.conds.indexOf(x) < 0; });
        g.cr.forEach(function (dd) { var i = (t.cr || []).lastIndexOf(dd); if (i >= 0) t.cr.splice(i, 1); });
        if (g.conds.indexOf('Inconscient') >= 0) delete t.ko;
        noms.push(t.name + ' ' + t.hp + '/' + t.max + ' PV');
      });
      if (rec.win && S.won && S.won.n === rec.win) { S.won = null; S.activeId = rec.act0; S.round = rec.r0; }
    }, function () { return 'Annulé : ' + rec.ligne.replace(/^Round \d+ · /, '') + ' (' + noms.join(', ') + ')'; });
    return true;
  }

  var api = { check: check, apply: apply, decide: decide, observe: observe, annule: annule, cleanAttente: cleanAttente, ajuste: ajuste, cleanCo: cleanCo, cleanCoups: cleanCoups, voir: voir };
  root.tylCoups = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
