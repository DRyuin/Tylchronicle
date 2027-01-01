/* Jets de la nouvelle vue : un cœur PUR (lecture d'expressions, tirage, critique, second dé, phrases) et le panneau de résultat.
   ES5. N'écrit que tylNV.jets. Rien n'est créé dans la page avant le premier jet.
     tylNV.jets.d20({ nom, mods:[[nom,val]], type:'attaque'|'sauvegarde'|'test', avantage:0|1|-1, seuil:20 })
       seuil : en attaque, naturel à partir duquel c'est un critique (etat().critique : 19 ou 18 pour un Champion)
     tylNV.jets.enVol                 vrai tant que des dés roulent
     tylNV.jets.des({ nom, expr:'2d6+3', mods, unite:'Dégâts', genre:'de'|'sort'|'objet', ecole, effet, charges, puis:fn(total), annulable:fn → {ok, raison}, critiquable })
     tylNV.jets.critique()            double les dés du prochain jet de dégâts, une fois (armé seul par un d20 d'attaque à 20)
     tylNV.jets.envoi = function (texte, {nom,total,detail}) {}   appelée UNE fois par jet, second dé compris
     tylNV.jets.journal(), .abonne(fn), .ferme()
   Une valeur de mods peut être un nombre ou des dés : ['Bénédiction','1d4'], ['Fléau','-1d4']. */
(function (g) {
  'use strict';
  var NV = g.tylNV = g.tylNV || {};
  var J = NV.jets = NV.jets || {};

  /* ---------- cœur pur ---------- */
  var source = null; /* tests : fonction qui rend un entier 32 bits */
  function mot() {
    var c = g.crypto || g.msCrypto, b;
    if (source) return source();
    if (c && c.getRandomValues) { try { b = new Uint32Array(1); c.getRandomValues(b); return b[0]; } catch (e) {} }
    return null;
  }
  /* entier de 1 à f, sans biais : on rejette la queue des 2^32 qui favoriserait les petites faces */
  function de(f) {
    var lim = 4294967296 - (4294967296 % f), x = mot();
    while (x !== null && x >= lim) x = mot();
    return x === null ? 1 + Math.floor(Math.random() * f) : 1 + (x % f);
  }
  function sansAccent(s) { return String(s).toLowerCase().replace(/[àâä]/g, 'a').replace(/[éèêë]/g, 'e').replace(/[îï]/g, 'i').replace(/[ôö]/g, 'o').replace(/[ûùü]/g, 'u').replace(/ç/g, 'c'); }
  var ECOLES = ['abjuration', 'transmutation', 'invocation', 'enchantement', 'nécromancie', 'illusion', 'évocation', 'divination'];
  var TYPES = ['feu', 'froid', 'foudre', 'tonnerre', 'acide', 'poison', 'radiant', 'nécrotique', 'force', 'psychique', 'contondant', 'perforant', 'tranchant', 'soin'];
  function trouve(liste, v) { var k = sansAccent(v || '').replace(/^\s+|\s+$/g, ''), i; for (i = 0; i < liste.length; i++) { var n = sansAccent(liste[i]); if (k === n || k === n + 's' || k === n + 'e' || k === n + 'es') return liste[i]; } return ''; }
  function ecole(v) { return trouve(ECOLES, v); }
  function effet(v) { return trouve(TYPES, v); }

  /* « 1d8+2 », « 1d6perforant », « 2d8 + 1d6 », « 1d4-2 ». Parenthèses ignorées ; après « ou » ou « / » : l'autre façon de tenir l'arme, ignorée. */
  function lis(expr) {
    var s = String(expr === undefined || expr === null ? '' : expr).replace(/[−–—]/g, '-').replace(/\([^)]*\)/g, ' ').split(/\s+ou\s+|\//i)[0];
    var r = { des: [], bonus: 0, types: [], ok: false }, re = /([+\-])?\s*(?:(\d*)[dD](\d+)|(\d+))/g, m, signe, avant, apres, n, f;
    while ((m = re.exec(s))) {
      signe = m[1] === '-' ? -1 : 1;
      avant = s.slice(0, m.index); apres = s.slice(m.index + m[0].length);
      if (m[3] !== undefined) {
        if (!m[1] && m[2] === '' && /[a-zà-ÿ]$/i.test(avant)) continue;
        n = m[2] === '' ? 1 : parseInt(m[2], 10); f = parseInt(m[3], 10);
        if (n < 1 || f < 2 || f > 1000) continue;
        r.des.push({ n: Math.min(n, 100), f: f, s: signe }); r.ok = true;
      } else if ((m[1] || /^\s*$/.test(avant)) && !/^\s*(m|km|cases?)(?![a-zà-ÿ])/i.test(apres)) { r.bonus += signe * parseInt(m[4], 10); r.ok = true; }
    }
    (s.match(/[a-zà-ÿ]{3,}/gi) || []).forEach(function (w) { var t = effet(w); if (t && r.types.indexOf(t) < 0) r.types.push(t); });
    return r;
  }
  function tire(groupes, fois) { var l = [], i, k; for (i = 0; i < groupes.length; i++) for (k = 0; k < groupes[i].n * fois && l.length < 200; k++) l.push({ f: groupes[i].f, v: de(groupes[i].f), s: groupes[i].s }); return l; }
  function somme(l) { return l.reduce(function (a, d) { return a + d.s * d.v; }, 0); }
  function libelle(groupes, fois) { return groupes.map(function (x, i) { return (x.s < 0 ? (i ? ' − ' : '−') : i ? ' + ' : '') + (x.n * fois) + 'd' + x.f; }).join(''); }
  function valeurs(l) { return l.map(function (d, i) { return (d.s < 0 ? (i ? ' − ' : '−') : i ? ' + ' : '') + d.v; }).join(''); }
  /* [[nom, 3], ['Bénédiction','1d4']] : les nuls sont retirés, les dés sont tirés (doublés sur un critique) */
  function bonusDe(mods, fois) {
    var r = [];
    (mods || []).forEach(function (m) {
      if (!m) return; var v = m[1], l, x, n;
      if (typeof v === 'string' && /d\s*\d/i.test(v)) { x = lis(v); l = tire(x.des, fois); if (l.length) r.push({ nom: String(m[0]), val: somme(l) + x.bonus, des: l }); else if (x.bonus) r.push({ nom: String(m[0]), val: x.bonus, des: [] }); return; }
      n = parseInt(String(v).replace(/[−–]/g, '-').replace(/\s/g, ''), 10);
      if (n) r.push({ nom: String(m[0]), val: n, des: [] });
    });
    return r;
  }
  function totalMods(m) { return m.reduce(function (a, x) { return a + x.val; }, 0); }
  function fini(j) { /* complète un jet à 20 faces d'après ses dés */
    j.garde = j.y === null ? j.x : j.adv > 0 ? Math.max(j.x, j.y) : Math.min(j.x, j.y);
    j.bon = j.garde === 1 ? -1 : j.garde >= (j.type === 'attaque' ? j.seuil : 20) ? 1 : 0;
    j.total = j.garde + totalMods(j.mods);
    j.titre = j.bon > 0 ? (j.type === 'attaque' ? 'Coup critique !' : 'Réussite critique !') : j.bon < 0 ? 'Échec critique !' : '';
    j.des = [{ f: 20, v: j.x }];
    if (j.y !== null) { j.des.push({ f: 20, v: j.y }); j.des[j.x === j.garde ? 1 : 0].perdu = 1; }
    j.mods.forEach(function (m) { m.des.forEach(function (d) { j.des.push({ f: d.f, v: d.v }); }); });
    return j;
  }
  function jetD20(o) {
    var seuil = parseInt(o.seuil, 10), adv = o.avantage > 0 ? 1 : o.avantage < 0 ? -1 : 0, x = de(20), y = adv ? de(20) : null;
    return fini({ genre: 'd20', nom: String(o.nom || 'Jet'), type: o.type || 'test', adv: adv, x: x, y: y, second: false, seuil: seuil >= 2 && seuil <= 20 ? seuil : 20, mods: bonusDe(o.mods, 1), unite: 'Total' });
  }
  /* « Second dé » : garde le premier dé et les bonus, ajoute un d20 */
  function second(j, sens) {
    if (!j || j.genre !== 'd20' || j.y !== null || !sens) return null;
    var k, n = {}; for (k in j) if (Object.prototype.hasOwnProperty.call(j, k)) n[k] = j[k];
    n.adv = sens > 0 ? 1 : -1; n.y = de(20); n.second = true; n.envoye = false; n.avis = ''; return fini(n);
  }
  function degats(unite) { return /^d[ée]g/i.test(unite || ''); }
  function jetDes(o, critique) {
    var x = lis(o.expr), unite = o.unite || 'Dégâts', crit = !!critique && degats(unite) && o.critiquable !== false && x.des.length > 0, fois = crit ? 2 : 1;
    var l = tire(x.des, fois), mods = bonusDe(o.mods, fois), vide = o.expr === undefined || o.expr === null || o.expr === '';
    if (x.bonus && x.des.length) mods.unshift({ nom: 'Bonus', val: x.bonus, des: [] });
    var base = x.des.length ? somme(l) : x.bonus, des_ = l.map(function (d) { return { f: d.f, v: d.v }; });
    mods.forEach(function (m) { m.des.forEach(function (d) { des_.push({ f: d.f, v: d.v }); }); });
    return { genre: 'des', nom: String(o.nom || 'Jet') + (crit ? ' (critique)' : ''), crit: crit, des: des_, propres: l, garde: base, lib: x.des.length ? libelle(x.des, fois) : 'Valeur', mods: mods, total: Math.max(0, base + totalMods(mods)), unite: unite, titre: '', bon: 0, vide: vide && !mods.length, illisible: !vide && !x.ok };
  }
  function signe(n) { return (n < 0 ? '−' : '+') + Math.abs(n); }
  function detail(j) {
    var t = j.genre === 'd20'
      ? 'd20 [' + j.x + (j.y === null ? ']' : ', ' + j.y + '] ' + (j.second ? 'second dé, ' : '') + (j.adv > 0 ? 'avantage' : 'désavantage') + ' → ' + j.garde)
      : j.propres.length ? j.lib + ' [' + valeurs(j.propres) + ']' : String(j.garde);
    j.mods.forEach(function (m) { t += ' ' + signe(m.val) + ' ' + m.nom + (m.des.length ? ' [' + valeurs(m.des) + ']' : ''); });
    return t + ' = ' + j.total + (j.source ? ' · ' + j.source : '');
  }
  function texte(j) { return j.nom + ' : ' + j.total + (j.unite === 'Total' ? '' : ' (' + j.unite + ')') + ' · ' + detail(j) + (j.titre ? ' · ' + j.titre.replace(' !', '') : ''); }
  function phrase(j) {
    if (j.illisible) return j.nom + ' : formule illisible.';
    if (j.vide) return j.nom + '.';
    var t = (j.titre ? j.titre + ' ' : '') + j.nom + ' : ' + j.total + (j.unite === 'Total' ? '' : ', ' + j.unite) + '. ';
    t += j.genre === 'd20' ? (j.y === null ? 'Dé ' + j.x : (j.adv > 0 ? 'Avec avantage' : 'Avec désavantage') + ', dés ' + j.x + ' et ' + j.y + ', gardé ' + j.garde) : j.propres.length ? 'Dés ' + valeurs(j.propres).replace(/ \+ /g, ', ').replace(/−/g, 'moins ') : 'Valeur ' + j.garde;
    j.mods.forEach(function (m) { t += ', ' + (m.val < 0 ? 'moins ' : 'plus ') + Math.abs(m.val) + ' ' + m.nom; });
    return t + '.' + (j.message ? ' ' + j.message + '.' : '');
  }
  J.coeur = { lis: lis, de: de, tire: tire, d20: jetD20, second: second, des: jetDes, degats: degats, detail: detail, texte: texte, phrase: phrase, ecole: ecole, effet: effet, ECOLES: ECOLES, TYPES: TYPES, source: function (f) { source = f || null; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = J;

  /* ---------- journal, critique, envoi ---------- */
  var journal = [], abonnes = [], arme = false, attente = null, DELAI = 8000, VISIBLE = 10000, seq = 0, courant = null, minuteur = 0, panneau = null, ui = null, plaques = [], origine = null;
  J.delai = J.delai || DELAI;
  if (!J.prochain) J.prochain = function () { var d = NV.d; return d && d.prendreFortune ? d.prendreFortune() : null; };
  J.enVol = false;
  if (!J.envoi) J.envoi = function (t, j) { var d = NV.d; if (d && d.jet) return d.jet(j); };
  J.journal = function () { return journal.map(function (e) { return { nom: e.nom, total: e.total, detail: e.detail, t: e.t }; }); };
  J.abonne = function (f) { abonnes.push(f); return function () { var i = abonnes.indexOf(f); if (i >= 0) abonnes.splice(i, 1); }; };
  J.critique = function (v) { arme = v !== false; };
  J.critiqueArmee = function () { return arme; };
  function previens() { abonnes.slice().forEach(function (f) { try { f(J.journal()); } catch (e) {} }); }
  function note(j) { if (j.vide || j.illisible) return; j.entree = { nom: j.nom, total: j.total, detail: detail(j), t: Date.now() }; journal.unshift(j.entree); if (journal.length > 20) journal.pop(); }
  function formule(j) { var n = totalMods(j.mods), b = j.genre === 'd20' ? '1d20' : j.lib.replace(/ /g, '').replace(/−/g, '-'); return j.genre !== 'd20' && !j.propres.length ? '' : b + (n ? (n > 0 ? '+' : '') + n : ''); }
  function envoie(j) {
    if (!j || j.envoye || j.vide || j.illisible) return; j.envoye = true;
    var r = null;
    try { r = J.envoi(texte(j), { nom: j.nom + (j.titre ? ' · ' + j.titre.replace(' !', '') : ''), total: j.total, detail: detail(j), expr: formule(j), nat: j.genre === 'd20' ? j.garde : 0, coup: j.coup, propres: j.propres, crit: j.crit }); } catch (e) { if (g.console) g.console.warn('envoi du jet impossible'); }
    if (r && r.ok === false) { j.avis = r.raison || 'Le MJ n\'a pas reçu ce jet.'; if (ui && courant === j) ui.sous.textContent = j.avis; }
  }
  /* le jet en attente d'un éventuel second dé part maintenant */
  function solde() { var a = attente; attente = null; if (!a) return; clearTimeout(a.t); envoie(a.jet); if (ui && courant === a.jet) ui.apres.hidden = true; }
  J.solde = solde;

  if (!g.document) return;
  var doc = g.document;

  /* ---------- panneau ---------- */
  function el(tag, cls, t) { var e = doc.createElement(tag); if (cls) e.className = cls; if (t !== undefined) e.textContent = t; if (tag === 'button') e.type = 'button'; return e; }
  function calme() { return !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function construit() {
    if (panneau) return;
    panneau = el('div'); panneau.id = 'nv-jet'; panneau.hidden = true; panneau.setAttribute('role', 'region'); panneau.setAttribute('aria-label', 'Résultat du jet');
    var tete = el('div', 'nv-jh'), noms = el('div', 'nv-jn'), t = el('b', 'nv-jt'), s = el('span', 'nv-js'), b = el('button', 'nv-jb'), c = el('div', 'nv-jc'), a = el('div', 'nv-apr'), moins = el('button', 'nv-jb', 'Désavantage'), plus = el('button', 'nv-jb', 'Avantage'), dit = el('p', 'nv-vh');
    noms.appendChild(t); noms.appendChild(s); tete.appendChild(noms); tete.appendChild(b); a.appendChild(el('span', '', 'Second dé')); a.appendChild(moins); a.appendChild(plus);
    var garde = el('button', 'nv-jb nv-garde', 'Garder ce jet'); a.appendChild(garde); garde.addEventListener('click', function () { if (origine && doc.body.contains(origine) && !origine.disabled) origine.focus(); solde(); });
    panneau.appendChild(tete); panneau.appendChild(c); panneau.appendChild(a); doc.body.appendChild(panneau);
    dit.id = 'nv-dit'; dit.setAttribute('role', 'status'); dit.setAttribute('aria-live', 'polite'); doc.body.appendChild(dit);
    ui = { titre: t, sous: s, bouton: b, plaques: c, apres: a, dit: dit, moins: moins, plus: plus };
    /* clavier : depuis le bouton qui a lancé, une tabulation mène au second dé (sinon il faut traverser toute la page) */
    doc.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || !origine || panneau.hidden || ui.apres.hidden || !doc.body.contains(origine)) return;
      if (!e.shiftKey && e.target === origine) { e.preventDefault(); ui.moins.focus(); }
      else if (e.shiftKey && e.target === ui.moins) { e.preventDefault(); origine.focus(); }
    }, true);
    b.addEventListener('click', function () { if (ui.annule) annule(); else J.ferme(); });
    moins.addEventListener('click', function () { apresCoup(-1); });
    plus.addEventListener('click', function () { apresCoup(1); });
    panneau.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Esc') J.ferme(); });
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) solde(); });
    g.addEventListener('pagehide', solde);
  }
  function eteinsPlaques() { plaques.forEach(clearTimeout); plaques = []; }
  function cache(ms) { clearTimeout(minuteur); minuteur = setTimeout(function () { if (panneau.contains(doc.activeElement)) { cache(3000); return; } panneau.hidden = true; }, ms); }
  J.ferme = function () { seq++; J.enVol = false; solde(); if (g.Des) g.Des.arreter(); eteinsPlaques(); clearTimeout(minuteur); if (panneau) panneau.hidden = true; };
  function annule() {
    var j = courant, f = ui.annule, r = null; ui.annule = null;
    if (attente && attente.jet === j) { clearTimeout(attente.t); attente = null; }
    seq++; J.enVol = false; if (g.Des) g.Des.arreter(); eteinsPlaques(); clearTimeout(minuteur);
    try { r = f(); } catch (e) { r = { ok: false, raison: 'L\'annulation a échoué.' }; }
    if (r && r.ok === false) { ui.sous.textContent = ui.dit.textContent = r.raison || 'Impossible d\'annuler.'; ui.bouton.textContent = 'Fermer'; panneau.hidden = false; cache(VISIBLE); return; }
    var i = journal.indexOf(j.entree); if (i >= 0) journal.splice(i, 1); if (NV.d && NV.d.oublierJet && j.entree) NV.d.oublierJet(j.entree); previens(); panneau.hidden = true; ui.dit.textContent = j.nom + ' annulé.';
  }
  function apresCoup(sens) {
    var a = attente; if (!a || a.jet !== courant || a.jet.envoye) return;
    var j = second(a.jet, sens); if (!j) return;
    j.ecrit = a.jet.ecrit; if (j.ecrit) suivis.push(j);
    clearTimeout(a.t); attente = null;
    if (origine && ui.apres.contains(doc.activeElement) && doc.body.contains(origine)) origine.focus();
    if (j.type === 'attaque') arme = j.bon === 1;
    var i = journal.indexOf(a.jet.entree); j.entree = { nom: j.nom, total: j.total, detail: detail(j), t: Date.now() };
    j.coup = a.jet.coup;
    if (i >= 0) journal[i] = j.entree; else journal.unshift(j.entree);
    envoie(j);
    var des_ = j.des.map(function (d, n) { return { f: d.f, v: d.v, perdu: d.perdu, fixe: n !== 1 }; });
    anime(j, a.opts, des_);
  }
  function plaque(cls, gros, petit) { var p = el('div', 'nv-ch' + (cls ? ' ' + cls : '')); p.appendChild(el('b', '', gros)); p.appendChild(el('small', '', petit)); ui.plaques.appendChild(p); return p; }
  function remplis(j, o) {
    ui.titre.textContent = j.nom;
    ui.sous.textContent = j.avis ? j.avis : j.message ? (j.titre ? j.titre + ' · ' : '') + j.message : j.illisible ? 'Formule illisible : ' + o.expr : j.genre === 'd20' && j.adv ? (j.titre ? j.titre + ' · ' : '') + (j.adv > 0 ? 'Avec avantage' : 'Avec désavantage') : j.titre;
    ui.annule = typeof o.annulable === 'function' ? o.annulable : null;   /* la fonction défait SON écriture, pas « la dernière » */ ui.bouton.textContent = ui.annule ? 'Annuler' : 'Fermer';
    ui.plaques.textContent = '';
    if (!j.vide && !j.illisible) {
      if (j.genre === 'd20') plaque('', String(j.garde), j.y === null ? 'd20' : 'sur ' + j.x + ' et ' + j.y);
      else if (j.propres.length) plaque(j.propres.length > 8 ? 'nv-long' : '', valeurs(j.propres), j.lib);
      else plaque('', String(j.garde), j.lib);
      j.mods.forEach(function (m) { plaque(m.val < 0 ? 'nv-mal' : 'nv-bon', signe(m.val), m.nom + (m.des.length ? ' (' + valeurs(m.des) + ')' : '')); });
      plaque('nv-tot', String(j.total), j.unite);
    }
    panneau.className = j.bon < 0 ? 'nv-bad' : '';
    ui.apres.hidden = !(attente && attente.jet === j);
  }
  /* où sera le haut du panneau : les dés se posent au-dessus, jamais dessous */
  function hautDuPanneau(j, o) { remplis(j, o); panneau.style.visibility = 'hidden'; panneau.hidden = false; var h = panneau.getBoundingClientRect().top; panneau.hidden = true; panneau.style.visibility = ''; return h; }
  function montre(j, o, vite) {
    eteinsPlaques(); clearTimeout(minuteur); remplis(j, o); panneau.hidden = false;
    var vif = vite || calme();
    Array.prototype.forEach.call(ui.plaques.children, function (p, i) { if (vif) p.className += ' nv-on nv-net'; else plaques.push(setTimeout(function () { p.className += ' nv-on'; }, 120 + i * 300)); });
    ui.dit.textContent = ''; ui.dit.textContent = phrase(j);
    cache(VISIBLE);
  }
  /* haut de la zone des dés : sous le bandeau de la coque s'il existe. Remplaçable ; le bas vient du panneau lui-même. */
  if (!J.marges) J.marges = function () { var h = doc.getElementById('nv-band'); return { haut: h ? Math.max(60, h.getBoundingClientRect().bottom) : 90, bas: g.innerHeight }; };
  function anime(j, o, des_) {
    var me = ++seq, fait = false, sort = o.genre === 'sort', objet = o.genre === 'objet', m = J.marges();
    courant = j; eteinsPlaques(); clearTimeout(minuteur); panneau.hidden = true;
    var libre = Math.min(m.bas, hautDuPanneau(j, o)) - 8;
    J.enVol = true;
    function pose(vite) {
      if (me === seq) J.enVol = false;
      /* chaque jet garde son résultat, même dépassé par le suivant */
      if (!fait) { fait = true; previens(); if (o.puis && !j.puisFait) { j.puisFait = true; try { o.puis(j.total); } catch (e) { if (g.console) g.console.warn('suite du jet impossible'); } } }
      if (me === seq) montre(j, o, vite);
    }
    var sansDe = j.illisible || (!des_.length && !sort && !objet);
    if (!g.Des || sansDe) { if (g.Des) g.Des.arreter(); pose(true); return; }
    var ch = o.charges, ec = ecole(o.ecole);
    try {
      g.Des.lancer({ genre: o.genre || 'de', des: des_, ecole: ec || 'évocation', effet: effet(o.effet) || ec, titre: sort || objet ? (o.titre || o.nom) : j.titre, bon: j.bon,
        charges: ch ? (ch.length ? ch : [ch.reste, ch.max]) : null, haut: m.haut, bas: libre, pose: pose });
    } catch (e) { pose(true); }
  }
  function part(j, o) {
    construit(); solde(); note(j);
    j.coup = NV.coups ? NV.coups.prend() : null;   /* attaque en combat : la cible choisie suit ce jet, second dé compris */
    origine = doc.activeElement && doc.activeElement !== doc.body && !panneau.contains(doc.activeElement) ? doc.activeElement : null;
    if (j.genre === 'd20' && j.y === null) {
      attente = { jet: j, opts: o, t: setTimeout(function () { if (attente && attente.jet === j) solde(); }, J.delai) };
      if (j.coup && NV.coups) NV.coups.garde(j);   /* notée tout de suite : un rechargement ne la perd pas */
    }
    else envoie(j);
    anime(j, o, j.des);
    return j;
  }
  J.d20 = function (o) {
    var k, p = {}; o = o || {}; for (k in o) p[k] = o[k];
    /* avantage non précisé : le réglage du bandeau de la coque, s'il y en a un */
    if (p.avantage === undefined && J.prendreAvantage) p.avantage = J.prendreAvantage();
    /* effet d'un objet en attente : une source de plus. Avantage et désavantage, quel qu'en soit le nombre, se compensent. p.sources : celles du combat */
    var f = J.prochain ? J.prochain() : null, s = p.sources, a, d, message = '';
    if (f) {
      a = f.a || (s ? s.a : p.avantage > 0); d = f.d || (s ? s.d : p.avantage < 0);
      p.avantage = a && d ? 0 : a ? 1 : -1;
      message = (a && d ? 'Jet normal : avantage et désavantage se compensent' : a ? 'Avec avantage' : 'Avec désavantage') + ' · ' + f.nom;
    }
    var j = jetD20(p);
    if (f) { j.message = message; j.source = f.nom; }
    if (j.type === 'attaque') arme = j.bon === 1;
    return part(j, { nom: j.nom, puis: o.puis });
  };
  var suivis = [];   /* jets liés à une écriture de la fiche (opts.ecriture) : retirés si elle n'aboutit pas */
  J.des = function (o) {
    o = o || {};
    var j = jetDes(o, arme);
    if (j.crit) arme = false;
    if (o.dit) j.message = o.dit(j.total);
    j.ecrit = o.ecriture || null;
    var r = part(j, o);
    if (j.ecrit) { suivis.push(j); if (suivis.length > 20) suivis.shift(); }
    return r;
  };
  J.abandon = function (nums) {
    suivis.filter(function (j) { return nums.indexOf(j.ecrit()) >= 0; }).forEach(function (j) {
      suivis.splice(suivis.indexOf(j), 1);
      if (attente && attente.jet === j) { clearTimeout(attente.t); attente = null; }
      var i = journal.indexOf(j.entree);
      if (i >= 0) journal.splice(i, 1);
      if (NV.d && NV.d.oublierJet && j.entree) NV.d.oublierJet(j.entree);
      if (courant === j && panneau) { seq++; J.enVol = false; if (g.Des) g.Des.arreter(); eteinsPlaques(); clearTimeout(minuteur); panneau.hidden = true; }
    });
    previens();
  };
})(typeof window !== 'undefined' ? window : this);
