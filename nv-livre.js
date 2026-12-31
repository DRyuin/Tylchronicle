/* nv-livre.js : « Mon livre » de la nouvelle vue. ES5.
   1) Le petit livre de la Saga : il AFFICHE les vraies pages (moteur livre-rendu.js, lecture seule par tylLivre.apercu) : rien n'y est saisi, rien n'y est enregistré.
   2) Le plein écran : c'est l'éditeur de livre.js, habillé (window.tylLivreHabit). Ses boutons sont DÉPLACÉS dans une barre d'icônes et remis à leur place à la fermeture.
      Aucun second chemin d'enregistrement : file hors ligne, verrou entre onglets et envois restent ceux de livre.js. */
(function (w) {
  'use strict';
  var NV = w.tylNV, doc = w.document;
  if (!NV || !NV.section) return;
  var el = NV.el;
  var ENCRES = [[0, 'Encre noire', '#2b170a'], [1, 'Ocre rouge', '#9c2413'], [6, 'Bleu fjord', '#1f4a66'], [4, 'Vert mousse', '#3f5a24']];
  var PAL = { 1: '#9c2413', 6: '#1f4a66', 4: '#3f5a24' };
  var P = {
    texte: '<path d="M5 8V5h16v3M13 5v16M9 21h8"/>', image: '<path d="M4 5h18v16H4zM4 18l6-6 5 5 3-3 4 4M17 9.5h.1"/>', forme: '<path d="M4 4h11v11H4zM17 11a6 6 0 1 1-6 8"/>',
    deplacer: '<path d="M13 3v20M3 13h20M9 7l4-4 4 4M9 19l4 4 4-4M7 9l-4 4 4 4M19 9l4 4-4 4"/>', sommaire: '<path d="M9 6h13M9 13h13M9 20h13M4 6h.1M4 13h.1M4 20h.1"/>',
    doigt: '<path d="M10 14V5a2 2 0 0 1 4 0v7l6 1.5a2 2 0 0 1 1.5 2.5L20 22h-8l-6-7a2 2 0 0 1 3-2z"/>', retablir: '<path d="M17 5l5 5-5 5M22 10H11a6 6 0 0 0 0 12h4"/>',
    corbeille: '<path d="M5 7h16M10 7V4h6v3M7 7l1 15h10l1-15M11 11v7M15 11v7"/>'
  };
  function icone(nom) {
    var s;
    if (!P[nom]) return NV.icone(nom);
    s = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 26 26'); s.setAttribute('class', 'nv-i'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    s.innerHTML = P[nom];   /* chemins constants ci-dessus, jamais une donnée */
    return s;
  }
  function $(id) { return doc.getElementById(id); }
  function btn(cls, texte, fn, nom) { var b = el('button', cls); b.type = 'button'; if (nom) b.appendChild(icone(nom)); if (texte) b.appendChild(el('span', '', texte)); if (fn) b.addEventListener('click', fn); return b; }
  function etiquette(b, t) { b.setAttribute('aria-label', t); b.title = t; return b; }
  function actif() { return !!(NV.actif && NV.actif()); }
  function reduit() { return !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function image(src) { var i = new w.Image(); i.src = src; return i; }
  var parchemin = image('nv-img/parchemin.jpg'), cuir = image('nv-img/cuir.jpg');

  function theme(T) {
    T.ink = '#2b170a'; T.paper = '#e6d2a6'; T.rule = '#a98c5a'; T.brass = '#8e5a14'; T.surface = '#fff3cf'; T.line = '#b59b6c'; T.pal = PAL;
    T.feuille = parchemin.complete && parchemin.naturalWidth ? parchemin : null;
    T.cuir = cuir.complete && cuir.naturalWidth ? cuir : null;
  }

  /* ---------------- moteur : chargé à la première visite ---------------- */
  function moteur(cb) {
    if (w.tylLivre) { cb(true); return; }
    if (!w.tylBoardModel || !w.tylBoardModel.need) { cb(false); return; }
    w.tylBoardModel.need(['livre.js'], function () { cb(!!w.tylLivre); });
  }

  /* ---------------- plein écran : habillage de l'éditeur ---------------- */
  var H = null;           /* état de l'habillage pendant que l'éditeur est ouvert */
  var demande = { page: '', genre: '', opener: null };

  function ouvrirPlein(genre, opener) {
    demande.genre = genre || ''; demande.page = L && L.vu ? L.vu.id : '';
    demande.opener = opener || doc.activeElement;
    moteur(function (ok) {
      if (!ok) { NV.annonce('Le livre n\'a pas pu se charger.', 'Vérifie ta connexion.'); return; }
      w.tylLivre.open(demande.opener);
    });
  }
  function deplacer(noeud, vers) {
    var p = doc.createComment('nv');
    if (!noeud) return null;
    noeud.parentNode.insertBefore(p, noeud); vers.appendChild(noeud);
    H.retours.push([noeud, p]);
    return noeud;
  }
  function ajouter(parent, noeud) { parent.appendChild(noeud); H.ajouts.push(noeud); return noeud; }
  function habillerBouton(b, nom) { if (!b) return; var s = icone(nom); b.insertBefore(s, b.firstChild); H.ajouts.push(s); }

  function monte(ov) {
    var bar = el('div', 'nv-lv-bar'), pv = $('lvPageView'), neuf, aide, stage = $('lvStage'), q = function (s) { return ov.querySelector(s); };
    H = { ov: ov, retours: [], ajouts: [], ecoutes: [], inks: [] };
    ov.classList.add('nv-lv');
    bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Outils du livre');
    ov.insertBefore(bar, ov.firstChild); H.ajouts.push(bar);
    function prendre(sel, nom) { var b = q(sel); if (!b) return; deplacer(b, bar); if (nom) habillerBouton(b, nom); }
    prendre('#lvClose', 'fermer'); prendre('[data-lv-tool="pen"]', 'plume'); prendre('[data-lv-tool="eraser"]', 'gomme');
    ENCRES.forEach(function (e) {
      var b = etiquette(btn('lv-btn nv-encre', '', function () { w.tylLivre.cmd.couleur(e[0]); }), e[1]);
      b.setAttribute('data-nv-encre', e[0]); b.style.setProperty('--nv-encre', e[2]);
      bar.appendChild(b); H.inks.push(b);
    });
    prendre('#lvUndo', 'defaire'); prendre('[data-lv-tool="text"]', 'texte'); prendre('#lvImgBtn', 'image'); prendre('#lvRedo', 'retablir');
    prendre('[data-lv-tool="shape"]', 'forme'); prendre('[data-lv-tool="move"]', 'deplacer'); prendre('#lvColorBtn'); prendre('#lvIdxBtn', 'sommaire'); prendre('#lvBack', 'gauche'); prendre('#lvFinger', 'doigt');
    habillerBouton($('lvPrev'), 'gauche'); habillerBouton($('lvNext'), 'droite');

    neuf = el('div', 'nv-lv-neuf');
    neuf.appendChild(btn('lv-btn', 'Page à écrire', function () { w.tylLivre.cmd.nouvelle('ecrire'); }, 'ecrire'));
    neuf.appendChild(btn('lv-btn', 'Page à dessiner', function () { w.tylLivre.cmd.nouvelle('dessiner'); }, 'dessiner'));
    ajouter(pv, neuf);
    aide = ajouter(pv, el('p', 'nv-lv-aide')); H.aide = aide;
    var sup = $('lvDelSel'); H.supTxt = sup.textContent; sup.textContent = 'Supprimer';

    /* le doigt tourne les pages quand il ne dessine pas (glissement horizontal, page ajustée) ; jamais pendant ou juste après le stylet */
    var g = null, stylet = 0, finStylet = 0;
    function ec(n, t, f) { n.addEventListener(t, f); H.ecoutes.push([n, t, f]); }
    ec(stage, 'pointerdown', function (e) {
      if (e.pointerType === 'pen') { stylet++; g = null; return; }
      if (e.pointerType !== 'touch' || !w.tylLivre) return;
      if (g) { g = null; return; }
      if (stylet || Date.now() - finStylet < 600 || w.tylLivre.cmd.doigtDessine() || !w.tylLivre.cmd.zoomAjuste()) return;
      g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now() };
    });
    function fin(e, annule) {
      var dx, dy, dt;
      if (e.pointerType === 'pen') { stylet = 0; finStylet = Date.now(); return; }
      if (!g || e.pointerId !== g.id) return;
      dx = e.clientX - g.x; dy = e.clientY - g.y; dt = Date.now() - g.t; g = null;
      if (!annule && dt < 900 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) w.tylLivre.cmd.tourner(dx < 0 ? 1 : -1);
      if (dx || dy) w.setTimeout(function () { if (H) w.tylLivre.cmd.recadrer(); }, 0);   /* la page revient à sa place (bout du livre, geste trop court) */
    }
    ec(stage, 'pointerup', function (e) { fin(e, false); peindreAide(); });
    ec(stage, 'pointercancel', function (e) { fin(e, true); });
    ec($('lvFinger'), 'click', function () { w.setTimeout(peindreAide, 0); });
  }
  function peindreAide() {
    if (!H || !w.tylLivre) return;
    var t = w.tylLivre.cmd.doigtDessine() ? 'Le doigt ou le stylet dessine. Les flèches tournent les pages.' : 'Le stylet dessine, le doigt tourne les pages.';
    if (H.aide.textContent !== t) H.aide.textContent = t;
  }
  function sync(o) {
    if (!H) return;
    if (o) H.inks.forEach(function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-nv-encre') === o.color ? 'true' : 'false'); });
    peindreAide();
  }
  function sommaire() {
    [].forEach.call($('lvList').querySelectorAll('.lv-del'), function (b) { b.textContent = ''; b.appendChild(icone('corbeille')); });
  }
  function pret() {
    var p = demande.page, genre = demande.genre;
    demande.page = demande.genre = '';
    if (genre) w.tylLivre.cmd.nouvelle(genre);
    else if (p) w.tylLivre.cmd.aller(p);
  }
  function demonte() {
    var i, n;
    if (!H) return;
    H.ecoutes.forEach(function (x) { x[0].removeEventListener(x[1], x[2]); });
    for (i = H.retours.length - 1; i >= 0; i--) { n = H.retours[i]; n[1].parentNode.insertBefore(n[0], n[1]); n[1].parentNode.removeChild(n[1]); }
    H.ajouts.forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); });
    $('lvDelSel').textContent = H.supTxt;
    H.ov.classList.remove('nv-lv');
    H = null;
  }
  function ferme() {
    demande.page = demande.genre = '';
    if (L) { L.suivre = true; L.rang = null; rafraichir(true); }
  }
  w.tylLivreHabit = { actif: actif, monte: monte, demonte: demonte, sync: sync, sommaire: sommaire, theme: theme, pret: pret, ferme: ferme };

  /* ---------------- petit livre de la Saga ---------------- */
  var L = null;
  function monteLivre(box) {
    var livre = el('div', 'nv-livre'), feuille = el('div', 'nv-feuille'), cv = el('canvas'), mot = el('p', 'nv-mot'), grand, nav = el('div', 'nv-tourne'), neuf = el('div', 'nv-neuf'), prev, next, pno = el('span', 'nv-pno nv-num');
    var alt = el('div', 'nv-vh'), coms = el('div', 'nv-coms'), titre = el('p', 'nv-ptitre');
    if (box.nvTete) box.nvTete.appendChild(el('span', 'nv-soft', 'Le MJ peut lire ton livre'));
    feuille.tabIndex = 0; feuille.setAttribute('role', 'button'); feuille.appendChild(cv); feuille.appendChild(mot);
    grand = etiquette(btn('nv-grand', '', function () { ouvrirPlein('', grand); }, 'grand'), 'Ouvrir le livre en plein écran');
    livre.appendChild(feuille); livre.appendChild(grand);
    prev = etiquette(btn('nv-fl', '', function () { tourner(-1); }, 'gauche'), 'Page précédente');
    next = etiquette(btn('nv-fl', '', function () { tourner(1); }, 'droite'), 'Page suivante');
    pno.setAttribute('aria-live', 'polite');
    nav.appendChild(prev); nav.appendChild(pno); nav.appendChild(next);
    var e1 = btn('', 'Page à écrire', function () { ouvrirPlein('ecrire', e1); }, 'ecrire');
    var e2 = btn('', 'Page à dessiner', function () { ouvrirPlein('dessiner', e2); }, 'dessiner');
    neuf.appendChild(e1); neuf.appendChild(e2);
    var retry = btn('nv-retry', 'Réessayer', function () { rafraichir(true); }); retry.hidden = true;
    [titre, livre, retry, nav, neuf, coms, alt].forEach(function (n) { box.appendChild(n); });
    L = { box: box, feuille: feuille, cv: cv, mot: mot, prev: prev, next: next, pno: pno, alt: alt, coms: coms, titre: titre, retry: retry, vu: null, rang: null, suivre: true, imgs: {}, gen: 0, t: 0, sig: '', largeur: 0 };
    dire('Ouverture du livre…');

    /* toucher la page ouvre le plein écran ; glisser la tourne */
    var g = null;
    feuille.addEventListener('pointerdown', function (e) { if (e.button > 0 || g) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    feuille.addEventListener('pointerup', function (e) {
      var dx, dy;
      if (!g || e.pointerId !== g.id) return;
      dx = e.clientX - g.x; dy = e.clientY - g.y; g = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) tourner(dx < 0 ? 1 : -1);
      else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) ouvrirPlein('', feuille);
    });
    feuille.addEventListener('pointercancel', function () { g = null; });
    feuille.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrirPlein('', feuille); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); tourner(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); tourner(1); }
    });
    var veille = w.setInterval(function () {
      if (!doc.body.contains(box)) { w.clearInterval(veille); w.removeEventListener('resize', surTaille); return; }
      if (!box.getClientRects().length) return;
      if (w.tylLivre && w.tylLivre.isOpen()) return;
      if (L.cv.clientWidth !== L.largeur) dessiner();
      if (Date.now() - L.t > 20000) rafraichir(false);
    }, 700);
    function surTaille() { if (L && L.box === box) dessiner(); }
    w.addEventListener('resize', surTaille);
  }
  function dire(t) { L.mot.textContent = t; L.mot.hidden = !t; }
  function tourner(d) {
    var v = L.vu, r;
    if (!v || !v.page) return;
    r = v.rang + d;
    if (r < 0 || r >= v.n) return;
    L.rang = r; L.suivre = r === v.n - 1;
    rafraichir(true, d);
  }
  function rafraichir(force, sens) {
    var g, box;
    if (!L) return;
    if (!force && Date.now() - L.t < 20000) return;
    g = ++L.gen; L.t = Date.now(); box = L.box;
    moteur(function (ok) {
      if (!L || L.box !== box || g !== L.gen) return;
      if (!ok) { echec(); return; }
      w.tylLivre.apercu(L.suivre ? null : L.rang).then(function (v) {
        if (!L || L.box !== box || g !== L.gen) return;
        montrer(v, sens);
      }, function () { if (L && L.box === box && g === L.gen) echec(); });
    });
  }
  function echec() {
    if (L.vu) return;   /* on garde la dernière page montrée */
    dire('Livre indisponible pour l\'instant (connexion ?). Rien n\'est perdu.'); L.retry.hidden = false;
  }
  function montrer(v, sens) {
    var sig = JSON.stringify([v.n, v.rang, v.id, v.page && [v.page.fond, v.page.titre, v.page.els], v.coms]), vieux = null, textes = [], dessins = 0;
    L.vu = v; L.retry.hidden = true;
    if (v.page) L.rang = v.rang;
    L.prev.disabled = !v.page || v.rang <= 0; L.next.disabled = !v.page || v.rang >= v.n - 1;
    L.pno.textContent = v.page ? 'Page ' + (v.rang + 1) + ' sur ' + v.n : 'Livre vide';
    L.titre.textContent = v.page ? v.page.titre : ''; L.titre.hidden = !L.titre.textContent;
    L.feuille.setAttribute('aria-label', v.page ? 'Ouvrir le livre en plein écran, page ' + (v.rang + 1) + ' sur ' + v.n : 'Ouvrir mon livre et écrire la première page');
    if (sig === L.sig) return;
    L.sig = sig;
    if (sens && !reduit()) vieux = copie();
    dire(v.page ? '' : 'Ton livre est vide. Touche pour écrire la première page.');
    while (L.alt.firstChild) L.alt.removeChild(L.alt.firstChild);
    while (L.coms.firstChild) L.coms.removeChild(L.coms.firstChild);
    if (v.page) {
      v.page.els.forEach(function (e) { if (e.t === 'bloc' || e.t === 'text') textes.push(e.tx); else dessins++; });
      textes.forEach(function (t) { L.alt.appendChild(el('p', '', t)); });
      if (dessins) L.alt.appendChild(el('p', '', dessins + (dessins > 1 ? ' dessins ou images' : ' dessin ou image') + ' sur cette page'));
      v.coms.forEach(function (c) { L.coms.appendChild(el('p', '', 'Le MJ : ' + c.texte)); });
    }
    dessiner();
    if (vieux) feuilleter(vieux, sens);
  }
  function copie() {
    var c = el('canvas', 'nv-vol');
    if (!L.cv.width) return null;
    c.width = L.cv.width; c.height = L.cv.height; c.setAttribute('aria-hidden', 'true');
    c.getContext('2d').drawImage(L.cv, 0, 0);
    return c;
  }
  function feuilleter(c, sens) {
    var f = L.feuille;
    [].forEach.call(f.querySelectorAll('.nv-vol'), function (o) { f.removeChild(o); });
    if (sens < 0) c.className += ' nv-arr';
    f.appendChild(c);
    function fin() { if (c.parentNode) c.parentNode.removeChild(c); }
    c.addEventListener('animationend', fin); w.setTimeout(fin, 900);
  }
  function source(a) {
    var c = L.imgs[a];
    if (!c) {
      c = L.imgs[a] = { ok: false, im: null };
      var box = L.box;
      w.tylLivre.imageApercu(a).then(function (im) {
        if (!L || L.box !== box) return;
        if (im) { c.ok = true; c.im = im; dessiner(); } else w.setTimeout(function () { if (L && L.imgs[a] === c) delete L.imgs[a]; }, 8000);
      });
    }
    return c;
  }
  function dessiner() {
    var cv, g, l, h, dpr, s, C, T, v, D = w.tylLivreDraw;
    if (!L || !D) return;
    cv = L.cv; v = L.vu; l = cv.clientWidth; L.largeur = l;
    if (!l) return;
    dpr = Math.min(w.devicePixelRatio || 1, 2); h = l / 0.8;
    cv.width = Math.round(l * dpr); cv.height = Math.round(h * dpr);
    g = cv.getContext('2d');
    if (!g || !v || !v.page) return;
    s = cv.width;
    T = {}; theme(T); T.cuir = null; T.feuille = null; T.paper = 'rgba(0,0,0,0)';   /* le parchemin et le cuir sont le fond CSS du livre */
    C = { s: s, ox: 0, oy: 0, dpr: dpr, ar: 0.8, z: 1, img: source };
    g.setTransform(s, 0, 0, s, 0, 0);
    D.drawSheet(g, v.page.fond, 0.8, C, T);
    D.drawEls(g, v.page.els, 0.8, C, T, '');
  }
  NV.section({ id: 'saga-livre', lieu: 'saga', col: 1, ordre: 1, titre: 'Mon livre',
    visible: function () { return !(w.TYL_CONFIG && w.TYL_CONFIG.livre === false); },
    monte: monteLivre, maj: function () { rafraichir(false); } });
})(window);
