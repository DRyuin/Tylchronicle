/* livre-modele.js : modèle PUR de « Mon livre » (lot 9) : formats de la page et du sommaire, plafonds, opérations sur l'ordre des pages, recherche.
   Aucun accès au réseau, à la base ni au DOM : chargé par livre.js (navigateur) et testé sous Node. ES5.
   S'appuie sur tableau-modele.js (normEl, simplify, strokeFromPoints, hitTest, makeHistory, utf8Len…) sans le modifier.
   Formats = ceux de la migration 022 (page livre/<uid>_<id>, sommaire livre/<uid>). Le rang d'une page (n) n'est JAMAIS stocké : il vit dans le sommaire. */
(function (root) {
  'use strict';
  var BM = (typeof module === 'object' && module && module.exports && typeof require === 'function') ? require('./tableau-modele.js') : root.tylBoardModel;
  if (!BM) return;
  var hasOwn = Object.prototype.hasOwnProperty;

  /* Plafonds : l'interface prévient AVANT la base (la base les impose aussi : migration 022). */
  var LIM = { pages: 60, els: 300, texts: 40, imgs: 8, text: 200, bloc: 4000, pts: 12000, pageBytes: 200000, pageSafe: 185000, somBytes: 16384, somSafe: 15000,
    titre: 80, titreLivre: 60, undo: 50, ar: 0.8, bookImgs: 200, imgBytes: 307200, imgTarget: 290000 };
  var FONDS = ['vierge', 'lignee', 'carte', 'portrait'];
  var FOND_NOM = { vierge: 'Vierge', lignee: 'Lignée', carte: 'Carte', portrait: 'Portrait' };
  var MOTIFS = ['uni', 'cuir', 'toile'];
  var TH = [0.004, 0.008, 0.016];            /* épaisseurs du stylo (fraction de la largeur de la page) */
  var FS = [0.05, 0.065, 0.09];              /* tailles du texte : petit, moyen, grand */
  var ID_RE = /^[a-z0-9]{8}$/, IMG_RE = /^l:[0-9a-f]{32}\.(webp|jpg)$/;
  var PTS_T = { stroke: 1, arrow: 1 };

  function num(v, lo, hi, d) { return BM.num(v, lo, hi, d); }
  function newId() { return BM.newId(); }
  /* Titre : une ligne, sans caractère de contrôle (la base les refuse), SANS caractère invisible ni d'inversion du sens de lecture (U+202E, U+200B, U+2028…:
     la base les refuse aussi, audit L2), coupé à n caractères. */
  var INVIS = /[\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;
  function cleanTitle(s, n) { return String(s == null ? '' : s).replace(INVIS, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').replace(/^ | $/g, '').slice(0, n); }
  function cleanTitleLive(s, n) { return String(s == null ? '' : s).replace(INVIS, '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n); }
  /* Attentes (ms) : nouvel envoi d'une page (2, 5, puis 8 s au plus : l'écriture ne reste jamais longtemps en retard) ; nouvelle tentative de suppression hors ligne (espacement progressif). */
  var SEND_WAIT = [2000, 5000, 8000], DEL_WAIT = [5000, 10000, 20000, 40000, 60000];
  function sendDelay(n) { return SEND_WAIT[Math.max(0, Math.min(n, SEND_WAIT.length - 1))]; }
  function delDelay(n) { return DEL_WAIT[Math.max(0, Math.min(n, DEL_WAIT.length - 1))]; }
  function isFond(f) { return typeof f === 'string' && hasOwn.call({ vierge: 1, lignee: 1, carte: 1, portrait: 1 }, f); }
  /* Taille estimée du document tel que la base la compte (jsonb en texte : un espace après chaque « : » et « , »). Surestimée à dessein. */
  function dbBytes(v) {
    var t;
    try { t = JSON.stringify(v); } catch (e) { return 1e9; }
    if (t === undefined) return 1e9;
    return BM.utf8Len(t) + (t.match(/[:,]/g) || []).length;
  }

  /* ---------- éléments ---------- */
  function normBloc(r) {
    var e;
    if (typeof r.tx !== 'string') return null;
    e = { id: (typeof r.id === 'string' && ID_RE.test(r.id)) ? r.id : newId(), t: 'bloc', x: num(r.x, -0.5, 1.5, 0.1), y: num(r.y, -0.5, 1.5, 0.1), w: num(r.w, 0.1, 1, 0.6),
      tx: r.tx.replace(/\u0000/g, '').slice(0, LIM.bloc), fs: num(r.fs, 0.02, 0.2, FS[1]), c: BM.normColor(r.c) };
    if (!e.tx) return null;
    return e;
  }
  function normImg(r) {
    if (typeof r.a !== 'string' || !IMG_RE.test(r.a)) return null;
    return { id: (typeof r.id === 'string' && ID_RE.test(r.id)) ? r.id : newId(), t: 'img', a: r.a, x: num(r.x, -1, 2, 0), y: num(r.y, -1, 2, 0), w: num(r.w, 0.005, 2, 0.3), r: num(r.r, 0.05, 20, 1) };
  }
  /* Un élément du livre : stroke, text, shape, arrow (règles du tableau), bloc, img (clé « l: »). Rien d'autre (ni jeton, ni mur, ni règle, ni caché). */
  function normEl(r) {
    var t, e, copy, k;
    if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
    t = r.t;
    if (t === 'bloc') return normBloc(r);
    if (t === 'img') return normImg(r);
    if (t !== 'stroke' && t !== 'text' && t !== 'shape' && t !== 'arrow') return null;
    copy = {}; for (k in r) if (hasOwn.call(r, k) && k !== 'hid' && k !== 'lk' && k !== 'cid' && k !== 'lb' && k !== 'z' && k !== 'rot') copy[k] = r[k];
    e = BM.normEl(copy);
    if (!e) return null;
    delete e.hid; delete e.lk; delete e.lb; delete e.z; delete e.rot;
    return e;
  }
  function countPts(els) {
    var n = 0, i;
    for (i = 0; i < els.length; i++) if (els[i].pts) n += els[i].pts.length / 2;
    return n;
  }
  function counts(els) {
    var c = { els: els.length, texts: 0, imgs: 0, pts: countPts(els) }, i;
    for (i = 0; i < els.length; i++) { if (els[i].t === 'text' || els[i].t === 'bloc') c.texts++; else if (els[i].t === 'img') c.imgs++; }
    return c;
  }

  /* ---------- stylet : pression rendue par l'épaisseur ----------
     La base (022) refuse tout champ en plus : un geste est découpé en traits de trois épaisseurs, qui partagent un préfixe d'identifiant « zp » + 4 caractères
     (la gomme et le déplacement les traitent comme UN geste). Au plus 8 morceaux ; page déjà chargée = un seul trait d'épaisseur moyenne. */
  var PRS_K = [0.6, 1, 1.5], PRS_MAX = 8, GESTE_RE = /^zp[a-z0-9]{6}$/;
  function niveau(p) { p = +p; if (!(p > 0)) return 1; return p < 0.3 ? 0 : p > 0.7 ? 2 : 1; }
  function memeGeste(a, b) { return a === b || (GESTE_RE.test(a) && GESTE_RE.test(b) && a.slice(0, 6) === b.slice(0, 6)); }
  function morceaux(niv, min) {
    var r = [], i, n, x;
    for (i = 0; i < niv.length; i++) if (!r.length || r[r.length - 1][1] !== niv[i]) r.push([i, niv[i]]);
    for (i = 0; i < r.length && r.length > 1;) {
      n = (i + 1 < r.length ? r[i + 1][0] : niv.length) - r[i][0];
      if (n >= min) { i++; continue; }
      if (i === 0) { r[1][0] = 0; r.shift(); } else r.splice(i, 1);
    }
    for (x = r.length - 1; x > 0; x--) if (r[x][1] === r[x - 1][1]) r.splice(x, 1);
    return r;
  }
  function epais(th, n) { return Math.round(Math.max(0.002, Math.min(0.03, th * PRS_K[n])) * 10000) / 10000; }
  /* pts : [[x,y]…], prs : pression de chaque point ; page : pour les plafonds (null = aperçu pendant le geste). Rend une liste de traits. */
  function traitsPression(pts, prs, color, th, ar, page) {
    var niv = pts.map(function (p, i) { return niveau(prs[i]); }), min = 4, r = morceaux(niv, min), base, i, somme = 0;
    while (r.length > PRS_MAX) { min *= 2; r = morceaux(niv, min); }
    if (page && page.els.length + r.length > LIM.els - 60) { for (i = 0; i < niv.length; i++) somme += niv[i]; r = [[0, Math.round(somme / niv.length)]]; }
    base = 'zp' + newId().slice(0, 4);
    return r.map(function (m, k) {
      var fin = k + 1 < r.length ? r[k + 1][0] + 1 : pts.length;   /* un point commun : pas de trou */
      return BM.strokeFromPoints(pts.slice(m[0], fin), color, epais(th, m[1]), ar, r.length > 1 ? base + (k < 10 ? '0' : '') + k : null);
    });
  }

  /* ---------- page ---------- */
  function normPage(raw, id) {
    var els = [], seen = {}, i, e, c, src;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {};
    src = Array.isArray(raw.els) ? raw.els : [];
    c = { texts: 0, imgs: 0, pts: 0 };
    for (i = 0; i < src.length && els.length < LIM.els; i++) {
      e = normEl(src[i]);
      if (!e) continue;
      if (seen[e.id]) e.id = newId();
      if ((e.t === 'text' || e.t === 'bloc') && c.texts >= LIM.texts) continue;
      if (e.t === 'img' && c.imgs >= LIM.imgs) continue;
      if (e.pts && c.pts + e.pts.length / 2 > LIM.pts) continue;
      seen[e.id] = 1;
      if (e.t === 'text' || e.t === 'bloc') c.texts++; else if (e.t === 'img') c.imgs++;
      if (e.pts) c.pts += e.pts.length / 2;
      els.push(e);
    }
    return { v: 1, id: id, titre: cleanTitle(raw.titre, LIM.titre), fond: isFond(raw.fond) ? raw.fond : 'vierge', els: els, maj: num(raw.maj, 0, 9e15, 0) };
  }
  function newPage(id, fond, now) { return { v: 1, id: id, titre: '', fond: isFond(fond) ? fond : 'vierge', els: [], maj: now || 0 }; }
  /* Peut-on ajouter cet élément ? { ok, msg } : le message est dit à la joueuse AVANT que la base ne refuse. */
  function canAdd(page, el) {
    var c = counts(page.els), t = { v: page.v, id: page.id, titre: page.titre, fond: page.fond, els: page.els.concat([el]), maj: page.maj };
    if (c.els + 1 > LIM.els) return { ok: false, why: 'els', msg: 'La page est pleine : ' + LIM.els + ' éléments au plus. Ajoute une nouvelle page.' };
    if ((el.t === 'text' || el.t === 'bloc') && c.texts + 1 > LIM.texts) return { ok: false, why: 'texts', msg: 'Trop de zones de texte sur cette page : ' + LIM.texts + ' au plus.' };
    if (el.t === 'img' && c.imgs + 1 > LIM.imgs) return { ok: false, why: 'imgs', msg: 'Trop d\'images sur cette page : ' + LIM.imgs + ' au plus.' };
    if (el.pts && c.pts + el.pts.length / 2 > LIM.pts) return { ok: false, why: 'pts', msg: 'Trop de traits sur cette page : ajoute une nouvelle page.' };
    if (dbBytes(t) > LIM.pageSafe) return { ok: false, why: 'size', msg: 'La page est trop chargée (200 Ko au plus). Ajoute une nouvelle page.' };
    return { ok: true };
  }
  function pageFits(page) { return dbBytes(page) <= LIM.pageSafe; }
  /* Forme envoyée à la base : normalisée, sans champ inconnu. */
  function pageOut(page, now) { var p = normPage(page, page.id); p.maj = now; return p; }


  /* ---------- images (bucket privé « livres ») ---------- */
  /* Nom d'une image : « l:<32 hex>.webp|jpg » (le dossier <uid> est implicite). rnd = 16 octets (tests) ; sinon crypto du navigateur / de Node. */
  function imgName(ext, rnd) {
    var a = rnd, i, h, s = '', c;
    if (!a) {
      a = new Uint8Array(16);
      c = (typeof crypto !== 'undefined') ? crypto : (root && root.crypto) || null;
      if (!c || !c.getRandomValues) { try { c = require('crypto').webcrypto; } catch (e) { c = null; } }
      if (!c || !c.getRandomValues) throw new Error('crypto indisponible');
      c.getRandomValues(a);
    }
    for (i = 0; i < 16; i++) { h = (a[i] & 255).toString(16); s += (h.length < 2 ? '0' : '') + h; }
    return 'l:' + s + '.' + (ext === 'webp' ? 'webp' : 'jpg');
  }
  function isImgName(a) { return typeof a === 'string' && IMG_RE.test(a); }
  /* Images citées par une liste d'éléments (sans doublon). */
  function imgRefs(els) {
    var out = [], seen = {}, i;
    for (i = 0; i < els.length; i++) if (els[i].t === 'img' && isImgName(els[i].a) && !seen[els[i].a]) { seen[els[i].a] = 1; out.push(els[i].a); }
    return out;
  }
  /* Parmi « vues » (tout ce que la page a cité pendant la session), celles qui ne sont plus dans els : à supprimer du bucket. */
  function orphans(seen, els) {
    var cur = {}, i, out = [];
    imgRefs(els).forEach(function (a) { cur[a] = 1; });
    for (i = 0; i < seen.length; i++) if (!cur[seen[i]]) out.push(seen[i]);
    return out;
  }
  /* Place une image de w x h pixels au milieu de la page (ar = largeur / hauteur de la page) : au plus 80 % de la largeur ET de la hauteur. */
  function placeImg(pw, ph, ar) {
    var r = Math.max(0.05, Math.min(20, pw / Math.max(1, ph))), w = Math.min(0.8, 0.8 * r / ar);
    return { x: Math.round((1 - w) / 2 * 1000) / 1000, y: Math.round(Math.max(0, (1 - w * ar / r) / 2) * 1000) / 1000, w: Math.round(w * 1000) / 1000, r: Math.round(r * 1000) / 1000 };
  }
  /* Place pour une image de plus dans le livre (compteur = fichiers déjà dans le bucket) : { ok, msg }. */
  function canAddBookImg(count) {
    return count >= LIM.bookImgs ? { ok: false, msg: 'Ton livre contient déjà ' + LIM.bookImgs + ' images (le maximum) : supprime-en une pour en ajouter.' } : { ok: true };
  }

  /* ---------- sommaire ---------- */
  var COVER_N = 12;
  function normSommaire(raw) {
    var o = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {}, ordre = [], seen = {}, i, e, src = Array.isArray(o.ordre) ? o.ordre : [], cv = (o.couv && typeof o.couv === 'object') ? o.couv : {};
    for (i = 0; i < src.length && ordre.length < LIM.pages; i++) {
      e = src[i];
      if (!e || typeof e.id !== 'string' || !ID_RE.test(e.id) || seen[e.id]) continue;
      seen[e.id] = 1;
      ordre.push({ id: e.id, t: cleanTitle(e.t, LIM.titre), maj: num(e.maj, 0, 9e15, 0) });
    }
    return { v: 1, titre: cleanTitle(o.titre, LIM.titreLivre), couv: { c: Math.round(num(cv.c, 0, COVER_N - 1, 0)), motif: MOTIFS.indexOf(cv.motif) >= 0 ? cv.motif : 'cuir' }, ordre: ordre, maj: num(o.maj, 0, 9e15, 0) };
  }
  function newSommaire(firstId, now) {
    return { v: 1, titre: 'Mon livre', couv: { c: 0, motif: 'cuir' }, ordre: firstId ? [{ id: firstId, t: '', maj: now || 0 }] : [], maj: now || 0 };
  }
  function indexOf(som, id) { var i; for (i = 0; i < som.ordre.length; i++) if (som.ordre[i].id === id) return i; return -1; }
  function copySom(som) { return normSommaire(JSON.parse(JSON.stringify(som))); }
  function canAddPage(som) { return som.ordre.length < LIM.pages ? { ok: true } : { ok: false, msg: 'Ton livre est plein : ' + LIM.pages + ' pages au plus. Supprime une page pour en ajouter une.' }; }
  function addPage(som, id, now) {
    var s;
    if (!canAddPage(som).ok) return null;
    s = copySom(som); s.ordre.push({ id: id, t: '', maj: now || 0 }); s.maj = now || 0;
    return dbBytes(s) > LIM.somSafe ? null : s;
  }
  function removePage(som, id) { var s = copySom(som), i = indexOf(s, id); if (i < 0) return s; s.ordre.splice(i, 1); return s; }
  /* Déplace la page d'un rang (delta -1 ou +1) ; null si impossible. */
  function movePage(som, id, delta) {
    var s = copySom(som), i = indexOf(s, id), j = i + delta, t;
    if (i < 0 || j < 0 || j >= s.ordre.length) return null;
    t = s.ordre[i]; s.ordre[i] = s.ordre[j]; s.ordre[j] = t;
    return s;
  }
  function setPageTitle(som, id, titre, now) {
    var s = copySom(som), i = indexOf(s, id);
    if (i < 0) return null;
    s.ordre[i].t = cleanTitle(titre, LIM.titre); if (now) s.ordre[i].maj = now;
    return dbBytes(s) > LIM.somSafe ? null : s;
  }
  function touchPage(som, id, now) { var s = copySom(som), i = indexOf(s, id); if (i < 0) return s; s.ordre[i].maj = now; return s; }
  function setBookTitle(som, titre) { var s = copySom(som); s.titre = cleanTitle(titre, LIM.titreLivre); return s; }
  function setCover(som, c, motif) {
    var s = copySom(som);
    if (c != null) s.couv.c = Math.round(num(c, 0, COVER_N - 1, 0));
    if (motif != null && MOTIFS.indexOf(motif) >= 0) s.couv.motif = motif;
    return s;
  }
  /* Rang affiché (1 = première page) ; 0 si inconnue. */
  function rank(som, id) { return indexOf(som, id) + 1; }
  /* Le sommaire du livre se lit toujours : titre vide = « Mon livre », page sans titre = « Page n ». */
  function bookTitle(som) { return som.titre || 'Mon livre'; }
  function pageLabel(som, i) { return som.ordre[i].t || ('Page ' + (i + 1)); }

  /* ---------- recherche ---------- */
  function fold(s) {
    s = String(s == null ? '' : s).toLowerCase();
    if (s.normalize) { try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) { /* ignoré */ } }
    return s.replace(/œ/g, 'oe').replace(/æ/g, 'ae');
  }
  function snippet(tx, at, len) {
    var a = Math.max(0, at - 24), b = Math.min(tx.length, at + len + 40), s = tx.slice(a, b).replace(/\s+/g, ' ');
    return (a > 0 ? '… ' : '') + s + (b < tx.length ? ' …' : '');
  }
  /* pages : { id: page chargée } ; cherche dans les titres (sommaire et page) et dans le texte des zones de texte. Résultats dans l'ordre du livre. */
  function search(som, pages, q) {
    var n = fold(q).replace(/^\s+|\s+$/g, ''), out = [], i, id, p, j, e, k, w;
    if (n.length < 2) return out;
    for (i = 0; i < som.ordre.length && out.length < 60; i++) {
      id = som.ordre[i].id; p = pages[id];
      k = fold(som.ordre[i].t);
      if (k.indexOf(n) >= 0) { out.push({ id: id, n: i + 1, ou: 'titre', extrait: som.ordre[i].t }); continue; }
      if (!p) continue;
      for (j = 0; j < p.els.length; j++) {
        e = p.els[j];
        if (e.t !== 'text' && e.t !== 'bloc') continue;
        w = fold(e.tx).indexOf(n);
        if (w >= 0) { out.push({ id: id, n: i + 1, ou: 'texte', extrait: snippet(e.tx, w, n.length) }); break; }
      }
    }
    return out;
  }

  var api = { traitsPression: traitsPression, memeGeste: memeGeste, sendDelay: sendDelay, delDelay: delDelay, LIM: LIM, FONDS: FONDS, FOND_NOM: FOND_NOM, MOTIFS: MOTIFS, TH: TH, FS: FS, COVER_N: COVER_N, newId: newId, cleanTitle: cleanTitle, cleanTitleLive: cleanTitleLive, isFond: isFond, dbBytes: dbBytes,
    normEl: normEl, imgName: imgName, isImgName: isImgName, imgRefs: imgRefs, orphans: orphans, placeImg: placeImg, canAddBookImg: canAddBookImg, counts: counts, countPts: countPts, normPage: normPage, newPage: newPage, canAdd: canAdd, pageFits: pageFits, pageOut: pageOut,
    normSommaire: normSommaire, newSommaire: newSommaire, indexOf: indexOf, canAddPage: canAddPage, addPage: addPage, removePage: removePage, movePage: movePage,
    setPageTitle: setPageTitle, touchPage: touchPage, setBookTitle: setBookTitle, setCover: setCover, rank: rank, bookTitle: bookTitle, pageLabel: pageLabel, fold: fold, search: search };
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root) root.tylLivreModel = api;
})(typeof window !== 'undefined' ? window : this);
