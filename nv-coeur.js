/* nv-coeur.js : la coque #nv de la nouvelle vue joueuse (décor, portrait, bandeau PV, lieux, menu, retour, sections). ES5.
   TYL_CONFIG.nouvelleVue : false = inerte (aucun nœud, aucun écouteur) ; 'choix' = ancienne vue avec un bouton ; true = vue normale, y compris la « Vue joueuse » du MJ.
   Contrat : ../CONTRAT.md */
(function (w) {
  'use strict';
  var NV = w.tylNV = w.tylNV || {};
  var doc = w.document;
  var sections = [], lieu = 'heros', root = null, ui = null, etat = null, actif = false, temporaire = false, desabonne = null, charge = false, passe = null, retourBtn = null;
  var pile = [], attente = 0, file = [], surveillees = [], minuteurToast = 0, tableauVu = '', fermeMenu = null, fermePv = null;
  var LS_VUE = 'tyl-nv', LS_TXT = 'tyl-nv-texte';
  var LIEUX = [['heros', 'Héros'], ['sorts', 'Sorts'], ['sac', 'Sac'], ['saga', 'Saga']];
  var MODULES = ['des.js', 'nv-jets.css', 'nv-jets.js', 'nv-heros.css', 'nv-heros.js', 'nv-sorts.css', 'nv-sorts.js', 'nv-sac.js', 'nv-combat.css', 'nv-combat.js', 'nv-coups.css', 'nv-coups.js', 'nv-saga.css', 'nv-saga.js', 'nv-livre.css', 'nv-livre.js', 'nv-charges.js'];
  var I = {
    heros: '<path d="M5 13a8 8 0 0 1 16 0v6l-4 3v-7h-3v5h-2v-5H9v7l-4-3zM13 5V2"/>',
    sorts: '<path d="M13 23c-5 0-8-3-8-7 0-5 5-6 5-13 4 2 6 5 6 8 1-1 1-2 1-3 3 2 4 5 4 8 0 4-3 7-8 7zm0 0c-2 0-3-1-3-3s2-2 3-5c2 2 3 3 3 5s-1 3-3 3"/>',
    sac: '<path d="M9 8c-4 3-6 7-6 11 0 3 3 4 10 4s10-1 10-4c0-4-2-8-6-11zM9 8h8M9 8 7 3l4 1 2-2 2 2 4-1-2 5"/>',
    saga: '<path d="M13 6c-3-2-6-2-10-2v16c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2zm0 0v16"/>',
    tab: '<path d="M3 4h20M5 4v13h16V4M13 17v3M8 23l5-4 5 4M8 13l3-4 3 3 4-5"/>',
    menu: '<path d="M4 7h18M4 13h18M4 19h18"/>', fermer: '<path d="M6 6l14 14M20 6L6 20"/>',
    plume: '<path d="M4 22c1-8 5-15 18-19-1 9-6 14-14 14M4 22l8-9M13 7l1 5M17 5l0 5"/>', gomme: '<path d="M10 21l-6-6a2 2 0 0 1 0-3l8-8a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-8 8zM8 8l9 9M9 21h13"/>',
    defaire: '<path d="M9 5L4 10l5 5M4 10h11a6 6 0 0 1 0 12h-4"/>', gauche: '<path d="M16 5l-8 8 8 8"/>', droite: '<path d="M10 5l8 8-8 8"/>',
    ecrire: '<path d="M5 3h16v20H5zM9 9h8M9 13h8M9 17h5"/>', dessiner: '<path d="M5 3h16v20H5zM8 18c2-7 4-9 5-5s3 1 5-5"/>', grand: '<path d="M4 10V4h6M16 4h6v6M22 16v6h-6M10 22H4v-6"/>',
    cad: '<path d="M6 12h14v10H6zM9 12V8a4 4 0 0 1 8 0v4"/>', plus: '<path d="M13 22V4M5 12l8-8 8 8"/>', moins: '<path d="M13 4v18M5 14l8 8 8-8"/>', fin: '<path d="M7 3h12M7 23h12M8 3c0 6 10 7 10 13v7M18 3c0 6-10 7-10 13v7"/>'
  };

  var pont = null;   /* remis par app.js à boot ; jamais global */
  function P() { return pont; }
  function $(id) { return doc.getElementById(id); }
  function el(tag, cls, texte) { var n = doc.createElement(tag); if (cls) n.className = cls; if (texte != null) n.textContent = String(texte); return n; }
  function btn(cls, texte, fn, id) { var b = el('button', cls, texte); b.type = 'button'; if (id) b.id = id; if (fn) b.addEventListener('click', fn); return b; }
  function icone(nom) {
    var s = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 26 26'); s.setAttribute('class', 'nv-i'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    s.innerHTML = I[nom] || '';   /* chemins constants ci-dessus, jamais une donnée */
    return s;
  }
  function flag() { var c = w.TYL_CONFIG; var f = c ? c.nouvelleVue : false; return f === true || f === 'choix' ? f : false; }
  function lsGet(k) { try { return w.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { w.localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
  function large(px) { return !!(w.matchMedia && w.matchMedia('(min-width:' + px + 'px)').matches); }
  function mode() { return large(1180) ? 'pc' : large(760) ? 'tab' : 'tel'; }
  function erreur(quoi, x) { if (w.console) w.console.error('nv : ' + quoi, x); }

  NV.el = el; NV.icone = icone;
  NV.lieu = function () { return lieu; };
  NV.actif = function () { return actif; };

  /* ---------------- avantage (bandeau) : un jet, puis verrouillé, puis retiré ---------------- */
  var J = NV.jets = NV.jets || {}, adv = { v: 0, verrou: false };
  J.etatAvantage = function () { return adv.v; };
  J.avantageVerrouille = function () { return adv.verrou; };
  /* à appeler au moment de lancer un d20 : rend 1, -1 ou 0 et retire le réglage « un seul jet » */
  J.prendreAvantage = function () { var v = adv.v; if (!adv.verrou) adv.v = 0; peintAdv(); return v; };
  function toucheAdv(v) {
    if (adv.v !== v) adv = { v: v, verrou: false }; else if (!adv.verrou) adv.verrou = true; else adv = { v: 0, verrou: false };
    peintAdv();
  }
  function peintAdv() {
    if (!ui) return;
    [[ui.des, -1, 'Désavantage'], [ui.avt, 1, 'Avantage']].forEach(function (x) {
      var on = adv.v === x[1];
      x[0].textContent = x[2] + (on ? (adv.verrou ? ' (verrouillé)' : ' (1 jet)') : '');
      x[0].setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ---------------- retour du téléphone : une pile de choses ouvertes ---------------- */
  function empiler(c) {
    var s = {}, h = w.history.state, k;
    if (h && typeof h === 'object') for (k in h) s[k] = h[k];
    pile.push(c); s.tylNv = pile.length;
    try { w.history.pushState(s, ''); } catch (e) { /* historique indisponible */ }
  }
  /* fermer() est appelée par le bouton retour ; la fonction rendue sert quand on ferme soi-même */
  NV.couche = function (fermer) {
    var c = { fermer: fermer, morte: false };
    if (attente) file.push(c); else empiler(c);
    return function () {
      var i = file.indexOf(c);
      if (c.morte) return;
      c.morte = true;
      if (i >= 0) { file.splice(i, 1); return; }
      i = pile.indexOf(c);
      if (i < 0) return;
      pile.splice(i, 1); attente++;
      try { w.history.back(); } catch (e) { attente--; }
    };
  };
  function depiler() {
    var c = pile.pop();
    if (!c) return;
    c.morte = true;
    try { c.fermer(); } catch (e) { erreur('fermeture', e); }
  }
  function surRetour(ev) {
    if (attente) { attente--; if (!attente) { var f = file.splice(0, file.length); f.forEach(empiler); } return; }
    var n = (ev.state && ev.state.tylNv) || 0;
    while (pile.length > n) depiler();
  }
  function viderPile() {
    var n = pile.length, h = w.history.state;
    pile.forEach(function (c) { c.morte = true; }); pile = []; file = []; surveillees = []; fermeMenu = fermePv = null;
    if (n && h && h.tylNv === n) { attente++; try { w.history.go(-n); } catch (e) { attente--; } }
  }
  /* un écran qui se ferme tout seul (son propre bouton) libère sa place dans la pile */
  function surveiller(estOuvert, fermer) {
    var s = { ouvert: estOuvert, lache: NV.couche(fermer), vu: false };
    surveillees.push(s);
  }
  function verifierSurveillees() {
    surveillees = surveillees.filter(function (s) {
      var o = false;
      try { o = !!s.ouvert(); } catch (e) { o = false; }
      if (o) { s.vu = true; return true; }
      if (!s.vu) return true;
      s.lache(); return false;
    });
  }

  /* ---------------- lieux ---------------- */
  NV.va = function (l, opts) {
    var avant = lieu;
    if (l === lieu || !LIEUX.some(function (x) { return x[0] === l; })) return;
    lieu = l;
    if (actif && !(opts && opts.sansHistorique)) NV.couche(function () { lieu = avant; peindre(true); });
    peindre(true);
    if (ui) w.scrollTo(0, 0);
  };

  /* ---------------- sections ---------------- */
  NV.section = function (def) {
    if (!def || !def.id) return;
    var s = { def: def, id: def.id, lieu: def.lieu || 'heros', col: def.col === 2 || def.col === 3 ? def.col : 1, ordre: def.ordre || 0, node: null, body: null, err: null, monte: false };
    sections = sections.filter(function (x) {
      var out = x.id === s.id || (x.def.provisoire && !def.provisoire && x.lieu === s.lieu);
      if (out && x.node && x.node.parentNode) x.node.parentNode.removeChild(x.node);
      return !out;
    });
    if (def.provisoire && sections.some(function (x) { return x.lieu === s.lieu && !x.def.provisoire; })) return;
    sections.push(s);
    if (actif) peindre(true);
  };
  function panne(s, quoi, x) {
    erreur('section ' + s.id + ' (' + quoi + ')', x);
    if (!s.body || s.err) return;
    s.err = el('p', 'nv-panne', 'Cette partie n\'a pas pu s\'afficher. Le reste fonctionne.');
    s.node.appendChild(s.err);
  }
  function creer(s) {
    var sec = el('section', 'nv-sec nv-l-' + s.lieu), hd = null, i, col, voisin = null;
    sec.setAttribute('data-nv', s.id); sec.setAttribute('data-ordre', s.ordre);
    if (s.def.titre) { hd = el('header', 'nv-hd'); hd.appendChild(el('h2', '', s.def.titre)); sec.appendChild(hd); }
    s.node = sec; s.body = el('div', 'nv-corps'); s.body.nvTete = hd; sec.appendChild(s.body);
    col = ui.cols[s.col - 1];
    for (i = 0; i < col.children.length; i++) if (+col.children[i].getAttribute('data-ordre') > s.ordre) { voisin = col.children[i]; break; }
    col.insertBefore(sec, voisin);
  }
  function voulue(s, m) {
    if (lieu === 'saga') return s.lieu === 'saga';
    if (s.lieu === 'saga') return false;
    if (m === 'pc') return true;
    if (m === 'tab') return s.lieu === lieu || (s.lieu === 'heros' && s.col === 1);
    return s.lieu === lieu;
  }
  function majSections(e, forcer) {
    var m = mode();
    sections.slice().forEach(function (s) {
      var v = !!e.pid && voulue(s, m);
      if (v && s.def.visible) { try { v = !!s.def.visible(e); } catch (x) { if (!s.node) creer(s); panne(s, 'visible', x); v = true; } }
      if (!e.pid) v = false;
      if (v && !s.node) creer(s);
      if (!s.node) return;
      s.node.hidden = !v;
      if (!v) return;
      if (!s.monte) { s.monte = true; try { if (s.def.monte) s.def.monte(s.body); } catch (x1) { panne(s, 'monte', x1); } forcer = true; }
      if (forcer || s.vue !== e) {
        s.vue = e;
        try { if (s.def.maj) s.def.maj(e); if (s.err && s.def.maj) { s.node.removeChild(s.err); s.err = null; } } catch (x2) { panne(s, 'maj', x2); }
      }
    });
    ui.cols.forEach(function (c) {
      var vu = false, i;
      for (i = 0; i < c.children.length; i++) if (!c.children[i].hidden) vu = true;
      c.hidden = !vu;
    });
  }

  /* ---------------- messages ---------------- */
  NV.annonce = function (titre, sous, opts) {
    if (!ui) return;
    opts = opts || {};
    var t = ui.toast;
    clearTimeout(minuteurToast);
    t.textContent = '';
    var bloc = el('div'); bloc.appendChild(el('b', '', titre)); if (sous) bloc.appendChild(el('span', '', sous)); t.appendChild(bloc);
    /* opts.annuler = numéro de l'écriture (r.ecriture) : le bouton ne défait qu'elle */
    var num = typeof opts.annuler === 'number' ? opts.annuler : 0;
    if (num) t.appendChild(btn('', 'Annuler', function () { var r = NV.d.annuler(num); NV.annonce(r.ok ? 'Annulé' : r.raison); }));
    t.appendChild(btn('nv-x', '', function () { t.hidden = true; ui.survol = false; }));
    t.lastChild.setAttribute('aria-label', 'Fermer le message'); t.lastChild.appendChild(icone('fermer'));
    t.hidden = false;
    /* reste tant que le focus ou le pointeur est dessus */
    function efface() {
      if (t.contains(doc.activeElement) || ui && ui.survol) { minuteurToast = setTimeout(efface, 2000); return; }
      t.hidden = true;
    }
    minuteurToast = setTimeout(efface, opts.duree || (num ? 12000 : 6000));
  };
  function resultat(r, titre, annulable) {
    if (!r.ok) { NV.annonce(r.raison); return; }
    var sous = r.concPerdue ? '0 PV : concentration sur ' + r.concPerdue + ' perdue.' : r.concDD ? 'Concentration : sauvegarde de Constitution DD ' + r.concDD : (r.note || '');
    if (titre || sous) NV.annonce(titre || sous, titre ? sous : '', { annuler: (annulable || r.concPerdue) && r.ecriture });
  }

  /* ---------------- construction ---------------- */
  function construire() {
    ui = {};
    root = el('div'); root.id = 'nv';
    var scene = el('header'); scene.id = 'nv-scene';
    var inner = el('div', 'nv-scene-in'), cad = el('span'); cad.id = 'nv-cad';
    ui.por = btn('', '', function () { NV.d.ouvrirFiche('pvEditBox'); }, 'nv-por');
    ui.img = el('img'); ui.img.alt = '';
    ui.img.addEventListener('error', function () { if (ui.img.getAttribute('src') !== 'nv-img/bouclier.jpg') { ui.img.src = 'nv-img/bouclier.jpg'; ui.pht.hidden = false; } });
    ui.pht = el('span', '', 'Ta photo'); ui.por.appendChild(ui.img); ui.por.appendChild(ui.pht);
    ui.tb = btn('', '', ouvrirTableau, 'nv-tb'); ui.tb.appendChild(icone('tab'));
    cad.appendChild(ui.por); cad.appendChild(ui.tb); inner.appendChild(cad);
    var titres = el('div', 'nv-titres'); ui.nom = el('h1'); ui.nom.id = 'nv-nom'; ui.sous = el('p'); ui.sous.id = 'nv-sous';
    titres.appendChild(ui.nom); titres.appendChild(ui.sous); inner.appendChild(titres); scene.appendChild(inner);
    ui.menuBtn = btn('', '', basculerMenu, 'nv-menu-btn'); ui.menuBtn.appendChild(icone('menu'));
    ui.menuBtn.setAttribute('aria-label', 'Menu'); ui.menuBtn.setAttribute('aria-expanded', 'false'); ui.menuBtn.setAttribute('aria-controls', 'nv-menu');
    scene.appendChild(ui.menuBtn); root.appendChild(scene);
    root.appendChild(el('div', 'nv-frise'));

    var band = el('section'); band.id = 'nv-band'; band.setAttribute('aria-label', 'Points de vie');
    var b = el('div', 'nv-band-in');
    ui.pvb = btn('', '', basculerPv, 'nv-pvb'); ui.pvb.setAttribute('aria-expanded', 'false'); ui.pvb.setAttribute('aria-controls', 'nv-pvp');
    ui.pvTxt = el('b', 'nv-num'); var jauge = el('i'); ui.pvBar = el('u'); jauge.appendChild(ui.pvBar); ui.pvb.appendChild(ui.pvTxt); ui.pvb.appendChild(jauge); b.appendChild(ui.pvb);
    var ca = el('span'); ca.id = 'nv-ca'; ui.ca = el('b', 'nv-num'); ca.appendChild(ui.ca); ca.appendChild(doc.createTextNode('CA')); b.appendChild(ca);
    ui.moins = btn('nv-pm', '−', function () { resultat(NV.d.pv(-1)); });
    ui.moins.setAttribute('aria-label', 'Perdre 1 point de vie');
    ui.plus = btn('nv-pm', '+', function () { resultat(NV.d.pv(1)); });
    ui.plus.setAttribute('aria-label', 'Regagner 1 point de vie');
    b.appendChild(ui.moins); b.appendChild(ui.plus);
    ui.pvp = el('div'); ui.pvp.id = 'nv-pvp'; ui.pvp.hidden = true;
    ui.amt = el('input'); ui.amt.id = 'nv-amt'; ui.amt.type = 'number'; ui.amt.min = '0'; ui.amt.max = '999'; ui.amt.value = '5'; ui.amt.setAttribute('inputmode', 'numeric'); ui.amt.setAttribute('aria-label', 'Combien de points');
    ui.pvp.appendChild(ui.amt);
    [['Dégâts', 'd'], ['Soins', 's'], ['PV temporaires', 't']].forEach(function (x) { ui.pvp.appendChild(btn('', x[0], function () { appliquerPv(x[1]); })); });
    b.appendChild(ui.pvp);
    var av = el('div'); av.id = 'nv-adv'; av.setAttribute('role', 'group'); av.setAttribute('aria-label', 'Prochain jet de d20');
    ui.des = btn('nv-des', 'Désavantage', function () { toucheAdv(-1); }); ui.avt = btn('nv-avt', 'Avantage', function () { toucheAdv(1); });
    av.appendChild(ui.des); av.appendChild(ui.avt); b.appendChild(av);
    var vue = el('div'); vue.id = 'nv-vue'; vue.setAttribute('role', 'group'); vue.setAttribute('aria-label', 'Lieux');
    ui.table = btn('', 'Ma table', function () { NV.va('heros'); }); ui.saga = btn('', 'Saga', function () { NV.va('saga'); });
    vue.appendChild(ui.table); vue.appendChild(ui.saga); b.appendChild(vue);
    ui.info = el('p'); ui.info.id = 'nv-info';
    ui.conc = el('span'); ui.concFin = btn('', 'Arrêter', function () { resultat(NV.d.finConcentration(), 'Concentration terminée', true); });
    ui.concFin.setAttribute('aria-label', 'Arrêter la concentration'); ui.pvRaison = el('span', 'nv-soft');
    ui.info.appendChild(ui.conc); ui.info.appendChild(ui.concFin); ui.info.appendChild(ui.pvRaison); b.appendChild(ui.info);
    ui.att = el('p', 'nv-att'); ui.att.id = 'nv-att'; ui.att.setAttribute('role', 'status'); b.appendChild(ui.att);
    ui.perte = el('div', 'nv-att'); ui.perte.id = 'nv-perte'; ui.perte.setAttribute('role', 'alert'); ui.perte.hidden = true;
    ui.perteTxt = el('span'); ui.perte.appendChild(ui.perteTxt); ui.perte.appendChild(btn('', 'Compris', function () { NV.d.oublierPerte(); })); b.appendChild(ui.perte);
    band.appendChild(b); root.appendChild(band);

    var main = el('main'); main.id = 'nv-main'; ui.main = main;
    ui.vide = el('div', 'nv-col'); ui.vide.id = 'nv-vide';
    ui.videTxt = el('p'); ui.vide.appendChild(ui.videTxt); ui.vide.appendChild(btn('', 'Revenir à l\'ancienne vue', function () { choisir(false); })); main.appendChild(ui.vide);
    ui.cols = [1, 2, 3].map(function (n) { var c = el('div', 'nv-col'); c.id = 'nv-c' + n; c.hidden = true; main.appendChild(c); return c; });
    root.appendChild(main);

    var bas = el('nav'); bas.id = 'nv-bas'; bas.setAttribute('aria-label', 'Lieux');
    ui.nav = LIEUX.map(function (x) { var n = btn('', '', function () { NV.va(x[0]); }); n.appendChild(icone(x[0])); n.appendChild(el('span', '', x[1])); n.setAttribute('data-lieu', x[0]); bas.appendChild(n); return n; });
    root.appendChild(bas);

    ui.av = el('div'); ui.av.id = 'nv-av'; ui.av.setAttribute('role', 'status'); ui.av.hidden = true;
    ui.av.appendChild(el('b', '', 'Le MJ montre un tableau'));
    ui.av.appendChild(btn('nv-go', 'Voir', ouvrirTableau));
    ui.av.appendChild(btn('', 'Plus tard', function () { ui.av.hidden = true; }));
    root.appendChild(ui.av);
    ui.menu = el('div'); ui.menu.id = 'nv-menu'; ui.menu.hidden = true; ui.menu.setAttribute('role', 'dialog'); ui.menu.setAttribute('aria-label', 'Menu');
    root.appendChild(ui.menu);
    ui.toast = el('div'); ui.toast.id = 'nv-toast'; ui.toast.setAttribute('role', 'status'); ui.toast.hidden = true; root.appendChild(ui.toast);
    ui.toast.addEventListener('pointerenter', function (ev) { if (ev.pointerType !== 'touch') ui.survol = true; });
    ui.toast.addEventListener('pointerleave', function () { ui.survol = false; });
    doc.body.appendChild(root);
    sections.forEach(function (s) { s.node = s.body = s.err = null; s.monte = false; s.vue = null; });
    peintAdv();
  }

  function appliquerPv(quoi) {
    var n = parseInt(ui.amt.value, 10), r;
    if (isNaN(n) || n < 0 || (quoi !== 't' && !n)) { NV.annonce('Écris un nombre de points.'); ui.amt.focus(); return; }
    r = quoi === 'd' ? NV.d.pv(-n) : quoi === 's' ? NV.d.pv(n) : NV.d.pvTemp(n);
    if (r.ok && fermePv) fermePv(true);
    resultat(r, quoi === 'd' ? '−' + n + ' PV' : quoi === 's' ? '+' + n + ' PV' : 'PV temporaires : ' + n, true);
  }
  function basculerPv() {
    if (fermePv) { fermePv(true); return; }
    var lache;
    function ferme() {
      var dedans = ui.pvp.contains(doc.activeElement);
      ui.pvp.hidden = true; ui.pvb.setAttribute('aria-expanded', 'false'); fermePv = null;
      if (dedans && !ui.pvb.disabled) ui.pvb.focus({ preventScroll: true });
    }
    ui.pvp.hidden = false; ui.pvb.setAttribute('aria-expanded', 'true');
    lache = NV.couche(ferme);
    fermePv = function () { ferme(); lache(); };
  }

  /* ---------------- tableau du MJ ---------------- */
  function ouvrirTableau() {
    var r = NV.d.ouvrirTableau();
    if (!r.ok) { NV.annonce(r.raison); return; }
    ui.av.hidden = true;
    surveiller(function () { return w.tylBoardPlayer.state().open; }, function () { w.tylBoardPlayer.close(); });
  }

  /* ---------------- menu ---------------- */
  function source(id) { var b = $(id); return b && !b.hidden ? b : null; }
  function viaAncien(id) { return function () { var b = $(id); if (b) b.click(); }; }
  function entrees() {
    var l = [], e = etat || {};
    function add(t, fn, cond) { if (cond !== false) l.push([t, fn]); }
    add('Ma fiche', function () { NV.d.ouvrirFiche('pvEditBox'); }, !!e.pid);
    add('Aménager (ancienne vue)', function () { NV.ancienne(viaAncien('pvEditBtn')); }, !!source('pvEditBtn'));
    add('Chercher', function () { NV.ancienne(viaAncien('pvSrchBtn')); }, !!source('pvSrchBtn'));
    add('Règles de la table', function () { viaAncien('pvRulesBtn')(); surveiller(function () { return !$('rlOv').hidden; }, function () { $('rlOvX').click(); }); }, !!source('pvRulesBtn'));
    add('Progression', function () { viaAncien('pvProgBtn')(); surveiller(function () { return !$('clpOv').hidden; }, function () { $('clpOvX').click(); }); }, !!source('pvProgBtn'));
    add('Mes decks', function () { var r = NV.d.ouvrirDecks(); if (!r.ok) NV.annonce(r.raison); }, e.nbDecks > 0);
    add('Mon livre', function () { var r = NV.d.ouvrirLivre(); if (!r.ok) NV.annonce(r.raison); }, !!source('pvLivreBtn'));
    add('Saga : livre, carte, notes', function () { NV.va('saga'); }, !!NV.finDansBarre);   /* en combat, « Fin du tour » a pris la place de Saga dans la barre */
    add('Son et musique', son, !!source('pvSndTop') || !!source('pvSndBtn'));
    add('Changer de personnage', function () { NV.ancienne(viaAncien('pchange')); }, !!source('pchange'));
    add('Mon compte', viaAncien('pvAcctBtn'), !!source('pvAcctBtn'));
    add('Se déconnecter', viaAncien('pvOutBtn'), !!source('pvOutBtn'));
    add('Retour MJ', viaAncien('toMJ'), !!source('toMJ'));
    add('Ancienne vue', function () { choisir(false); });
    return l;
  }
  /* le panneau du son vit dans l'en-tête de l'ancienne vue : on l'en sort le temps de la nouvelle */
  function sortirSon() {
    var p = $('pvSndPop');
    if (!p || passe) return;
    passe = doc.createComment('nv:pvSndPop'); p.parentNode.insertBefore(passe, p); doc.body.appendChild(p);
    var x = btn('nv-son-x', 'Fermer le son', function () { p.classList.remove('open'); $('pvSndTop').setAttribute('aria-expanded', 'false'); });
    x.id = 'nv-son-x'; p.insertBefore(x, p.firstChild);
  }
  function rendreSon() {
    var p = $('pvSndPop'), x = $('nv-son-x');
    if (x) x.parentNode.removeChild(x);
    if (p && passe && passe.parentNode) { p.classList.remove('open'); passe.parentNode.insertBefore(p, passe); passe.parentNode.removeChild(passe); }
    passe = null;
  }
  function son() {
    var b = source('pvSndTop') || source('pvSndBtn');
    if (!b) return;
    b.click();
    surveiller(function () { return $('pvSndPop').classList.contains('open'); }, function () { var x = $('nv-son-x'); if (x) x.click(); });
  }
  function texte() { var z = parseInt(lsGet(LS_TXT), 10); return z === 115 || z === 130 ? z : 100; }
  function appliquerTexte() { doc.documentElement.style.fontSize = actif && texte() !== 100 ? texte() + '%' : ''; }
  function peindreMenu() {
    var m = ui.menu;
    m.textContent = '';
    var tete = el('div', 'nv-menu-tete'); tete.appendChild(el('h2', '', 'Menu'));
    var x = btn('nv-x', '', function () { if (fermeMenu) fermeMenu(); }); x.appendChild(icone('fermer')); x.setAttribute('aria-label', 'Fermer le menu'); tete.appendChild(x); m.appendChild(tete);
    var t = el('div', 'nv-txt'); t.setAttribute('role', 'group'); t.setAttribute('aria-label', 'Taille du texte'); t.appendChild(el('span', '', 'Texte'));
    [[100, 'A', 'normal'], [115, 'A+', 'grand'], [130, 'A++', 'très grand']].forEach(function (z) {
      var b = btn('', z[1], function () { lsSet(LS_TXT, z[0]); appliquerTexte(); [].forEach.call(t.querySelectorAll('button'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); }); });
      b.setAttribute('aria-label', 'Texte ' + z[2]); b.setAttribute('aria-pressed', texte() === z[0] ? 'true' : 'false'); t.appendChild(b);
    });
    m.appendChild(t);
    entrees().forEach(function (en) {
      /* après le clic : l'ancienne page ferme certains panneaux sur tout clic « à côté » */
      m.appendChild(btn('nv-mi', en[0], function () { if (fermeMenu) fermeMenu(); setTimeout(en[1], 0); }));
    });
    var who = $('pvOutWho');
    if (who && !who.hidden && who.textContent) m.appendChild(el('p', 'nv-soft', who.textContent));
    if (etat && etat.pid) m.appendChild(el('p', 'nv-soft', etat.mjEnLigne ? 'MJ en ligne' : 'MJ hors ligne'));
  }
  function basculerMenu() {
    if (fermeMenu) { fermeMenu(); return; }
    var lache;
    function ferme() { ui.menu.hidden = true; ui.menuBtn.setAttribute('aria-expanded', 'false'); fermeMenu = null; }
    peindreMenu(); ui.menu.hidden = false; ui.menuBtn.setAttribute('aria-expanded', 'true');
    lache = NV.couche(ferme);
    fermeMenu = function () { ferme(); lache(); ui.menuBtn.focus(); };
    var f = ui.menu.querySelector('button'); if (f) f.focus();
  }

  /* ---------------- peinture ---------------- */
  function ligne(e) {
    var l = [], c = (e.classes || []).map(function (k) { return k.n + ' ' + k.lv; }).join(' / ');
    if (c) l.push(c);
    if (e.race) l.push(e.race);
    if (e.vitesse) l.push('vitesse ' + e.vitesse);
    return l.join(', ');
  }
  /* le module du tableau arrive après coup : vérifié aussi à chaque synchro */
  function peindreBoutonTableau() { ui.tb.hidden = !w.tylBoardPlayer || P().isOwner() !== false; }
  function txt(n, t) { if (n.textContent !== t) n.textContent = t; }
  function peindre(forcer) {
    if (!actif || !ui) return;
    var e = etat || (etat = NV.d.etat()), pv = e.pv;
    root.setAttribute('data-lieu', lieu);
    txt(ui.nom, e.nom || 'Tylchronicle'); txt(ui.sous, ligne(e));
    var src = e.img || 'nv-img/bouclier.jpg';
    if (ui.img.getAttribute('src') !== src) { ui.img.src = src; ui.pht.hidden = !!e.img; }
    ui.por.setAttribute('aria-label', e.img ? 'Photo de ' + e.nom + ' : ouvrir la fiche' : 'Ajouter la photo du personnage (ouvre la fiche)');
    ui.por.disabled = !e.pid;
    var m = e.tableau.montre, B = w.tylBoardPlayer;
    peindreBoutonTableau();
    ui.tb.classList.toggle('nv-on-mj', m);
    ui.tb.setAttribute('aria-label', m ? 'Tableau du MJ : le MJ montre quelque chose' : 'Tableau du MJ'); ui.tb.title = 'Tableau du MJ';
    if (m && tableauVu !== (e.tableau.id || '1')) { tableauVu = e.tableau.id || '1'; ui.av.hidden = !!(B && B.state().open); }
    if (!m) { tableauVu = ''; ui.av.hidden = true; }
    $('nv-band').hidden = !e.pid;
    if (e.pid) {
      txt(ui.pvTxt, pv.act + ' / ' + pv.max + ' PV' + (pv.temp ? ' (+' + pv.temp + ')' : ''));
      ui.pvBar.style.width = Math.max(0, Math.min(100, pv.act / pv.max * 100)) + '%';
      ui.pvb.setAttribute('aria-label', 'Points de vie : ' + pv.act + ' sur ' + pv.max + (pv.temp ? ', plus ' + pv.temp + ' temporaires' : '') + '. Dégâts, soins, PV temporaires');
      txt(ui.ca, e.ca == null ? '?' : String(e.ca));
      ui.moins.disabled = ui.plus.disabled = !pv.modifiable;
      ui.pvb.disabled = !pv.modifiable;
      if (!pv.modifiable && fermePv) fermePv(true);
      ui.conc.hidden = ui.concFin.hidden = !e.conc; txt(ui.conc, e.conc ? 'Concentration : ' + e.conc : '');
      ui.concFin.disabled = e.lectureSeule;
      ui.pvRaison.hidden = !pv.raison; txt(ui.pvRaison, pv.raison || '');
      ui.info.hidden = !e.conc && !pv.raison;
    }
    ui.vide.hidden = !!e.pid; txt(ui.videTxt, e.pid ? '' : e.raison);
    ui.table.setAttribute('aria-current', lieu !== 'saga' ? 'page' : 'false'); ui.saga.setAttribute('aria-current', lieu === 'saga' ? 'page' : 'false');
    ui.nav.forEach(function (n) { n.setAttribute('aria-current', n.getAttribute('data-lieu') === lieu ? 'page' : 'false'); });
    majSections(e, forcer);
  }
  function surEtat(e) {
    etat = e; peindre(true);
    if (ui) { var t = e && e.attente ? 'Pas encore enregistré : nouvel essai en cours. Garde cette page ouverte.' : ''; if (ui.att.textContent !== t) ui.att.textContent = t;
      var q = (e && e.perte) || ''; if (ui.perteTxt.textContent !== q) ui.perteTxt.textContent = q; ui.perte.hidden = !q; }
  }

  /* ---------------- activation ---------------- */
  function veut() {
    var f = flag(), c = lsGet(LS_VUE), p = P();
    if (!f || !p || p.role() !== 'joueur') return false;
    if (c === '1') return true;
    if (c === '0') return false;
    return f === true;   /* le MJ aussi, dans sa « Vue joueuse » : il voit ce que voient les joueuses */
  }
  function charger() {
    if (charge) return;
    charge = true;
    var police = el('link'); police.rel = 'stylesheet'; police.href = 'https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;500;700;800&family=Caveat:wght@500;700&family=Metamorphous&display=swap'; doc.head.appendChild(police);
    MODULES.forEach(function (f) {
      var n;
      if (/\.css$/.test(f)) { n = el('link'); n.rel = 'stylesheet'; n.href = f; }
      else { n = el('script'); n.src = f; n.async = false; }
      doc.head.appendChild(n);
    });
  }
  function activer() {
    if (actif) return;
    actif = true; etat = null; lieu = 'heros';
    if (w.tylAuj && w.tylAuj.isOpen && w.tylAuj.isOpen()) w.tylAuj.close();
    construire(); doc.body.classList.add('nv-on'); sortirSon(); appliquerTexte();
    desabonne = NV.d.abonne(surEtat);
    surEtat(NV.d.etat());
    w.scrollTo(0, 0);
    charger();
  }
  function desactiver() {
    if (!actif) return;
    viderPile();
    actif = false;
    if (desabonne) desabonne();
    desabonne = null;
    if (NV.jets.ferme) { try { NV.jets.ferme(); } catch (e) { erreur('jets', e); } }
    rendreSon();
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = ui = null;
    doc.body.classList.remove('nv-on'); appliquerTexte();
  }
  function choisir(nouvelle) {
    lsSet(LS_VUE, nouvelle ? '1' : '0'); temporaire = false; choix = nouvelle;
    synchro();
  }
  var choix = null;   /* repli en mémoire si le stockage est refusé */
  NV.ancienne = function (fn) {
    temporaire = true; synchro();
    var lache = NV.couche(function () { temporaire = false; synchro(); });
    retourBtn = btn('nv-retour', 'Revenir à la nouvelle vue', function () { lache(); temporaire = false; synchro(); });
    doc.body.appendChild(retourBtn);
    if (fn) setTimeout(fn, 0);
  };
  function bouton(la) {
    var b = $('nv-essai'), vue = $('viewPlayer');
    /* sa propre ligne sous l'en-tête (dans la barre il était écrasé) ; dans #viewPlayer, il disparaît avec elle */
    if (la && !b && vue) { b = btn('nv-essai-btn', 'Nouvelle vue', function () { choisir(true); }, 'nv-essai'); vue.insertBefore(b, vue.firstChild); }
    else if (!la && b) b.parentNode.removeChild(b);
  }
  function synchro() {
    var p = P();
    if (!p || !flag()) return;
    var joueur = p.role() === 'joueur', v = joueur && !temporaire && (choix !== null && lsGet(LS_VUE) === null ? choix : veut());
    if (!joueur) temporaire = false;
    if (!temporaire && retourBtn) { if (retourBtn.parentNode) retourBtn.parentNode.removeChild(retourBtn); retourBtn = null; }
    if (v && !actif) activer();
    else if (!v && actif) desactiver();
    bouton(joueur && !actif && !temporaire);
    if (actif) { verifierSurveillees(); peindreBoutonTableau(); NV.d.verifie(); }
  }
  NV.synchro = synchro;

  var demarre = false;
  NV.boot = function (p) {
    if (demarre || !flag() || !p) return;
    demarre = true; pont = p; NV.d.brancher(p);
    P().surRendu(synchro);
    w.addEventListener('popstate', surRetour);
    w.addEventListener('resize', function () { if (actif) peindre(false); });
    doc.addEventListener('keydown', function (ev) { var f = actif && ev.key === 'Escape' && (fermeMenu || fermePv); if (f) { ev.preventDefault(); f(true); } });
    w.setInterval(synchro, 1000);
    synchro();
  };

  /* ---------------- sections provisoires : elles prouvent la coque, les vraies les remplacent ---------------- */
  function liste(box) { box.textContent = ''; var u = el('ul'); box.appendChild(u); return u; }
  function rangee(u, titre, sous, actions) {
    var li = el('li', 'nv-row'), d = el('div'); d.appendChild(el('b', '', titre)); if (sous) d.appendChild(el('p', 'nv-soft', sous)); li.appendChild(d);
    if (actions) { var a = el('div', 'nv-acts'); actions.forEach(function (x) { var b = btn('', x[0], x[1]); b.setAttribute('aria-label', x[2] || x[0]); b.disabled = !!x[3]; a.appendChild(b); }); li.appendChild(a); }
    u.appendChild(li);
  }
  function memo(el0, v) { var s = JSON.stringify(v); if (el0.nvSig === s) return true; el0.nvSig = s; return false; }
  var boites = {};
  function provisoire(id, lieuN, col, titre, rendre) {
    NV.section({ id: id, lieu: lieuN, col: col, ordre: 90, titre: titre, provisoire: true, monte: function (b) { boites[id] = b; }, maj: function (e) { rendre(boites[id], e); } });
  }
  provisoire('nv-prov-heros', 'heros', 2, 'Armes et repos', function (box, e) {
    if (memo(box, [e.attaques, e.lectureSeule])) return;
    var u = liste(box);
    e.attaques.forEach(function (a) { rangee(u, a.nom, (a.bonus >= 0 ? '+' : '') + a.bonus + ', ' + a.des.map(function (x) { return x.d + ' ' + x.t; }).join(' + ')); });
    [['c', 'Repos court'], ['l', 'Repos long']].forEach(function (k) { var b = btn('', k[1], function () { resultat(NV.d.repos(k[0]), k[1] + ' pris', true); }); b.disabled = e.lectureSeule; box.appendChild(b); });
  });
  provisoire('nv-prov-sorts', 'sorts', 2, 'Sorts', function (box, e) {
    if (memo(box, [e.emplacements, e.pacte, e.ressources, e.sorts, e.lectureSeule])) return;
    var u = liste(box);
    function empl(n, nom, x) {
      rangee(u, nom, x.reste + ' sur ' + x.max, [['−', function () { resultat(NV.d.emplacement(n, -1)); }, 'Dépenser : ' + nom, e.lectureSeule || !x.reste], ['+', function () { resultat(NV.d.emplacement(n, 1)); }, 'Récupérer : ' + nom, e.lectureSeule || x.reste >= x.max]]);
    }
    e.emplacements.forEach(function (x) { empl(x.niv, 'Niveau ' + x.niv, x); });
    if (e.pacte) empl('pacte', 'Pacte, niveau ' + e.pacte.niv, e.pacte);
    e.sorts.forEach(function (s) { rangee(u, s.n, (s.niv ? 'Niveau ' + s.niv : 'Tour de magie') + (s.temps ? ', ' + s.temps : '')); });
    if (!u.children.length) box.appendChild(el('p', 'nv-soft', 'Pas de sorts pour ce personnage.'));
  });
  provisoire('nv-prov-sac', 'sac', 3, 'Bourse et sac', function (box, e) {
    if (memo(box, [e.bourse, e.sac, e.objets])) return;
    var u = liste(box), c = e.bourse;
    rangee(u, c.po + ' po, ' + c.pa + ' pa, ' + c.pc + ' pc', c.pp || c.pe ? c.pp + ' pp, ' + c.pe + ' pe' : '');
    e.objets.forEach(function (o) { rangee(u, o.nom, o.charges ? o.charges.reste + ' charges sur ' + o.charges.max : ''); });
    e.sac.forEach(function (o) { rangee(u, o.nom, o.qte > 1 ? 'x' + o.qte : ''); });
  });
  provisoire('nv-prov-saga', 'saga', 1, 'Saga', function (box) {
    var n = NV.d.notes(), h = NV.d.histoire();
    if (memo(box, [n, h])) return;
    var u = liste(box);
    n.forEach(function (x) { rangee(u, x.titre, x.texte.slice(0, 120)); });
    h.forEach(function (x) { rangee(u, x.titre, x.date); });
    box.appendChild(btn('', 'Ouvrir mes notes', function () { NV.d.ouvrirFiche('pvNotesBox'); }));
    box.appendChild(btn('', 'Ouvrir mon livre', function () { var r = NV.d.ouvrirLivre(); if (!r.ok) NV.annonce(r.raison); }));
  });
})(window);
