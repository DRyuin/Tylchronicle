/* livre-image.js : images de « Mon livre » (lot 9, tranche 4) : lecture du CONTENU du fichier, refus du SVG et des faux fichiers, refus des « bombes de
   décompression » avant tout décodage, réduction et ré-encodage dans le navigateur (webp, sinon jpeg) à 300 Ko au plus. Aucun réseau, aucune base :
   l'envoi est fait par livre.js (capacité « livres », bucket PRIVÉ). Jamais le bucket « assets ». S'appuie sur tableau-modele.js (sniffType, imgDims, imgTooBig, fitSize). ES5. */
(function (root) {
  'use strict';
  var doc = root.document, BM = root.tylBoardModel;
  if (!doc || !BM) return;
  var TARGET = 290000, HARD = 307200, MAX_FILE = 30 * 1024 * 1024;
  /* Essais successifs : côté le plus long et qualité, de plus en plus petits. */
  var TRIES = [{ side: 1280, q: 0.82 }, { side: 1024, q: 0.72 }, { side: 800, q: 0.62 }, { side: 640, q: 0.52 }, { side: 480, q: 0.42 }];
  var TOO_BIG = 'Image refusée : dimensions trop grandes (40 mégapixels et 12 000 px de côté au plus).';
  var webpOk = null;

  function readHead(file) {
    return new Promise(function (res, rej) {
      var fr = new root.FileReader();
      fr.onload = function () { res(new Uint8Array(fr.result)); }; fr.onerror = function () { rej(new Error('lecture')); };
      fr.readAsArrayBuffer(file.slice(0, 262144));   /* en-tête : type + dimensions, jamais le nom ni le type déclaré */
    });
  }
  function decode(file) {
    return new Promise(function (res, rej) {
      var u = root.URL.createObjectURL(file), im = new root.Image();
      im.onload = function () { root.URL.revokeObjectURL(u); res(im); };
      im.onerror = function () { root.URL.revokeObjectURL(u); rej(new Error('décodage')); };
      im.src = u;
    });
  }
  /* Décodage direct à la taille utile (jamais le plein format d'un appareil photo en mémoire) : createImageBitmap(fichier, { resizeWidth | resizeHeight }) ; sans lui (ou en cas d'échec) : décodage ordinaire. */
  function decodeSmall(file, d) {
    var side = TRIES[0].side, o;
    if (d && root.createImageBitmap && (d.w > side || d.h > side)) {
      o = { resizeQuality: 'high', imageOrientation: 'from-image' };
      if (d.w >= d.h) o.resizeWidth = Math.min(d.w, side); else o.resizeHeight = Math.min(d.h, side);
      return root.createImageBitmap(file, o).then(function (bm) { return bm; }, function () { return decode(file); });
    }
    return decode(file);
  }
  function toBlob(cv, type, q) { return new Promise(function (res) { try { cv.toBlob(function (b) { res(b); }, type, q); } catch (e) { res(null); } }); }
  /* Le navigateur sait-il écrire du webp ? (Safari renvoie du PNG : on passe alors au jpeg.) */
  function canWebp() {
    if (webpOk !== null) return Promise.resolve(webpOk);
    var c = doc.createElement('canvas'); c.width = c.height = 2;
    return toBlob(c, 'image/webp', 0.8).then(function (b) { webpOk = !!(b && b.type === 'image/webp'); return webpOk; });
  }
  function encode(im, webp) {
    var best = null, i = 0, nat = { w: im.naturalWidth || im.width, h: im.naturalHeight || im.height }, type = webp ? 'image/webp' : 'image/jpeg';
    function one() {
      var t = TRIES[i], sz = BM.fitSize(nat.w, nat.h, t.side), cv = doc.createElement('canvas'), g;
      cv.width = sz.w; cv.height = sz.h; g = cv.getContext('2d');
      if (!webp) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, sz.w, sz.h); }   /* jpeg n'a pas de transparence : fond blanc */
      g.drawImage(im, 0, 0, sz.w, sz.h);
      return toBlob(cv, type, t.q).then(function (b) {
        cv.width = cv.height = 0;   /* libère la mémoire du canevas d'essai (iOS plafonne la mémoire des canevas) */
        if (!b || b.type !== type) throw new Error('encodage');
        if (!best || b.size < best.blob.size) best = { blob: b, w: sz.w, h: sz.h };
        i++;
        if (b.size <= TARGET || i >= TRIES.length) return best;
        return one();
      });
    }
    return one();
  }
  /* Fichier -> { blob (webp|jpeg <= 300 Ko), ext ('webp'|'jpg'), w, h } ; sinon rejette une Error au message en français, prêt à afficher. */
  function prepare(file) {
    if (!file || typeof file.size !== 'number') return Promise.reject(new Error('Ce fichier n\'est pas une image reconnue (PNG, JPEG, WebP, GIF ou AVIF).'));
    if (file.size > MAX_FILE) return Promise.reject(new Error('Fichier trop gros (30 Mo au plus).'));
    return readHead(file).then(function (head) {
      var ty = BM.sniffType(head), d;
      if (ty === 'svg') throw new Error('SVG non accepté : exporte-le en PNG ou JPEG.');
      if (!ty) throw new Error('Ce fichier n\'est pas une image reconnue (PNG, JPEG, WebP, GIF ou AVIF).');
      d = BM.imgDims(head);   /* dimensions lues dans l'en-tête : refus AVANT tout décodage */
      if (d && BM.imgTooBig(d.w, d.h)) throw new Error(TOO_BIG);
      return decodeSmall(file, d);
    }).then(function (im) {
      if (BM.imgTooBig(im.naturalWidth || im.width || 0, im.naturalHeight || im.height || 0)) throw new Error(TOO_BIG);
      return canWebp().then(function (w) { return encode(im, w); }).then(function (r) { if (im.close) { try { im.close(); } catch (e) { /* ignoré */ } } return r; }, function (e) { if (im.close) { try { im.close(); } catch (e2) { /* ignoré */ } } throw e; });
    }).then(function (r) {
      if (r.blob.size > HARD) throw new Error('Image trop lourde même réduite : choisis une image plus simple.');
      return { blob: r.blob, ext: r.blob.type === 'image/webp' ? 'webp' : 'jpg', w: r.w, h: r.h };
    }, function (e) {
      var m = e && e.message ? String(e.message) : '';
      if (/^(SVG|Ce fichier|Image |Fichier)/.test(m)) throw e;
      throw new Error('Image illisible ou refusée (' + m.slice(0, 40) + ').');
    });
  }
  /* Fichier image d'un évènement « paste » (null si le presse-papiers ne contient pas de fichier image). */
  function fromPaste(ev) {
    var cd = ev && ev.clipboardData, i, it;
    if (!cd) return null;
    if (cd.files && cd.files.length) { for (i = 0; i < cd.files.length; i++) if (/^image\//.test(cd.files[i].type || '')) return cd.files[i]; }
    if (cd.items) for (i = 0; i < cd.items.length; i++) { it = cd.items[i]; if (it.kind === 'file' && /^image\//.test(it.type || '')) return it.getAsFile(); }
    return null;
  }
  /* en-tête (256 Ko) d'un fichier ou d'un blob : lu pour en connaître le type et les dimensions AVANT de le décoder */
  root.tylLivreImg = { head: readHead, prepare: prepare, fromPaste: fromPaste, TARGET: TARGET, HARD: HARD };
})(typeof window !== 'undefined' ? window : this);
