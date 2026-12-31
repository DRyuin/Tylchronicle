/* livre-rendu.js : dessin d'une page de « Mon livre » (fond de page, zones de texte, éléments du tableau) et sélection par le toucher.
   Utilise tableau-rendu.js (drawEl : traits, formes, flèches, texte d'une ligne, images) SANS le modifier. Aucun réseau, aucune base.
   Tout texte est dessiné par fillText (jamais d'HTML). Repère : x en fraction de la largeur, y en fraction de la hauteur (ar = largeur / hauteur). ES5. */
(function (root) {
  'use strict';
  var PAL = [null, '#d9453b', '#e07b1f', '#d4a00a', '#3fa34d', '#1fa8a0', '#3b82d6', '#8e5bd0', '#d6579b', '#9a6b3f', '#8a918c', null];
  var LH = 1.3, MEASURE = 1000, cache = {}, cacheN = 0, mctx = null, imgSrc = null;
  /* Les images viennent de livre.js (bucket privé) : fn(a) -> { ok, im } ; sans source, un cadre vide est dessiné. */
  function setImgSource(fn) { imgSrc = fn; }

  function colorOf(c, theme) {
    if (typeof c === 'string') return c;
    if (c === 0) return theme.ink;
    if (c === 11) return theme.brass;
    if (theme.pal && theme.pal[c]) return theme.pal[c];   /* encres de l'habillage (nouvelle vue) : mêmes numéros, autres teintes */
    return PAL[c] || theme.ink;
  }
  function measurer() {
    if (mctx) return mctx;
    try { mctx = root.document.createElement('canvas').getContext('2d'); } catch (e) { mctx = null; }
    return mctx;
  }
  function textW(s, fs) { var g = measurer(); if (!g) return s.length * fs * 0.5; g.font = (fs * MEASURE) + 'px Alegreya Sans, sans-serif'; return g.measureText(s).width / MEASURE; }
  /* Retour à la ligne d'une zone de texte, en unités de largeur de page (indépendant du zoom). */
  function blocLines(e) {
    var key = e.id + '|' + e.fs + '|' + e.w + '|' + e.tx, hit = cache[key], out = [], paras, i, words, line, j, w, t, k;
    if (hit) return hit;
    paras = String(e.tx).split('\n');
    for (i = 0; i < paras.length; i++) {
      words = paras[i].split(' '); line = '';
      for (j = 0; j < words.length; j++) {
        w = words[j]; t = line ? line + ' ' + w : w;
        if (textW(t, e.fs) <= e.w || !line) {
          if (!line && textW(w, e.fs) > e.w) {   /* mot plus long que la zone : coupé par lettres */
            t = '';
            for (k = 0; k < w.length; k++) { if (t && textW(t + w.charAt(k), e.fs) > e.w) { out.push(t); t = ''; } t += w.charAt(k); }
            line = t;
          } else line = t;
        } else { out.push(line); line = w; }
      }
      out.push(line);
    }
    if (cacheN > 400) { cache = {}; cacheN = 0; }
    cache[key] = out; cacheN++;
    return out;
  }
  function blocBox(e, ar) { var n = blocLines(e).length; return { x: e.x, y: e.y, w: e.w, h: n * e.fs * LH * ar }; }
  function elBox(e, ar, M) { return e.t === 'bloc' ? blocBox(e, ar) : M.elBox(e, ar); }
  /* Élément le plus haut touché en (x, y) ; tol en fraction de largeur. */
  function hit(els, x, y, tol, ar, M) {
    var i, e, b;
    for (i = els.length - 1; i >= 0; i--) {
      e = els[i];
      if (e.t === 'bloc') {
        b = blocBox(e, ar);
        if (x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol * ar && y <= b.y + b.h + tol * ar) return e.id;
      } else if (M.hitTest([e], x, y, tol, ar)) return e.id;
    }
    return null;
  }

  function drawBloc(g, e, ar, C, col) {
    var lines = blocLines(e), i, k = 1 / ar;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = col; g.font = Math.max(6, e.fs * C.s) + 'px Alegreya Sans, sans-serif'; g.textBaseline = 'top';
    for (i = 0; i < lines.length; i++) g.fillText(lines[i], C.ox + e.x * C.s, C.oy + (e.y * k + i * e.fs * LH) * C.s);
    g.restore();
  }

  /* ---------- fonds de page (modèles) ---------- */
  function line(g, x0, y0, x1, y1) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  function drawFond(g, fond, ar, C, T) {
    var k = 1 / ar, hair = Math.max(0.0016, 1 / C.s), y, x, r;
    g.save(); g.strokeStyle = T.rule; g.lineWidth = hair; g.lineCap = 'round';
    if (fond === 'lignee') {
      for (y = 0.16; y < k - 0.05; y += 0.05) line(g, 0.06, y, 0.94, y);
      g.strokeStyle = T.brass; g.globalAlpha = 0.55; line(g, 0.13, 0.04, 0.13, k - 0.04);
    } else if (fond === 'carte') {
      for (x = 0.1; x < 0.999; x += 0.1) line(g, x, 0.04, x, k - 0.04);
      for (y = 0.1; y < k - 0.04; y += 0.1) line(g, 0.04, y, 0.96, y);
      g.globalAlpha = 1; g.strokeStyle = T.brass; g.lineWidth = hair * 2; g.strokeRect(0.04, 0.04, 0.92, k - 0.08);
      /* rose des vents : cercle, aiguille nord pleine */
      g.beginPath(); g.arc(0.87, 0.14, 0.045, 0, 6.2832); g.stroke();
      g.fillStyle = T.brass; g.beginPath(); g.moveTo(0.87, 0.085); g.lineTo(0.88, 0.14); g.lineTo(0.86, 0.14); g.closePath(); g.fill();
      line(g, 0.87, 0.14, 0.87, 0.195);
    } else if (fond === 'portrait') {
      g.strokeStyle = T.brass; g.lineWidth = hair * 2; g.strokeRect(0.12, 0.07, 0.76, 0.86);
      g.strokeStyle = T.rule; g.lineWidth = hair * 1.5;
      g.save(); g.beginPath(); g.translate(0.5, 0.5); g.scale(0.27, 0.38); g.arc(0, 0, 1, 0, 6.2832); g.restore(); g.stroke();
      for (r = 0; r < 3; r++) line(g, 0.12, 1.02 + r * 0.07, r === 0 ? 0.88 : 0.7, 1.02 + r * 0.07);
    }
    g.restore();
  }
  /* Feuille entière : ombre portée, papier, fond. */
  function drawSheet(g, fond, ar, C, T) {
    var k = 1 / ar;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.28)'; g.shadowBlur = 10 * (C.dpr || 1); g.shadowOffsetY = 2 * (C.dpr || 1);
    if (T.cuir) { g.drawImage(T.cuir, -0.035, -0.035, 1.07, k + 0.07); g.shadowColor = 'transparent'; g.fillStyle = T.line; g.fillRect(0.006, 0.006, 1.006, k); }
    g.fillStyle = T.paper; g.fillRect(0, 0, 1, k);
    if (T.feuille) g.drawImage(T.feuille, 0, 0, 1, k);
    g.restore();
    g.save(); g.beginPath(); g.rect(0, 0, 1, k); g.clip();
    drawFond(g, fond, ar, C, T);
    g.restore();
  }
  function drawEls(g, els, ar, C, T, skipId) {
    var i, e, R = root.tylBoardDraw, K = { colorOf: function (c) { return colorOf(c, T); }, theme: T, img: function (a) { var f = C.img || imgSrc, o = f ? f(a) : null; return o || { ok: false, im: null }; }, s: C.s, ox: C.ox, oy: C.oy, mj: false, dpr: C.dpr };
    g.save(); g.beginPath(); g.rect(0, 0, 1, 1 / ar); g.clip();
    for (i = 0; i < els.length; i++) {
      e = els[i];
      if (skipId && e.id === skipId) continue;
      if (e.t === 'bloc') drawBloc(g, e, ar, C, colorOf(e.c, T));
      else if (R) R.drawEl(g, e, ar, K);
    }
    g.restore();
  }
  function drawSelection(g, b, ar, C, T) {
    var k = 1 / ar, pad = 0.008;
    g.save(); g.strokeStyle = T.brass; g.lineWidth = Math.max(0.0025, 1.5 / C.s); g.setLineDash([0.012, 0.008]);
    g.strokeRect(b.x - pad, b.y * k - pad, b.w + 2 * pad, b.h * k + 2 * pad); g.restore();
  }

  root.tylLivreDraw = { setImgSource: setImgSource, colorOf: colorOf, PAL: PAL, blocLines: blocLines, blocBox: blocBox, elBox: elBox, hit: hit, drawSheet: drawSheet, drawEls: drawEls, drawSelection: drawSelection, LH: LH };
})(typeof window !== 'undefined' ? window : this);
