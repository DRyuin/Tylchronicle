/* tableau-vue.js : vue et gestes d'une feuille dessinée (zone, zoom, déplacement, pincer, boucle de rendu à deux couches, capture du pointeur).
   Extrait du tableau blanc pour « Mon livre » (lot 9). tableau.js et tableau-joueuse.js ne l'utilisent PAS (ils gardent leur propre copie : aucun risque
   sur le tableau existant). Aucun réseau, aucune base, aucune écriture : le module ne fait que dessiner et transmettre des gestes.
   Usage : tylBoardView.create({ stage, cv, lv, ar, paint(g, V), live(g, V), tool: { down(pt, e), move(pt, e), up(pt, e), cancel() }, touchDraws(), onPen(), onView(V) }).
   Stylet / doigt / paume : un contact « pen » est prioritaire (il annule un contact tactile en cours) ; un contact tactile est IGNORÉ pendant un tracé au stylet et 500 ms après
   (paume) ; deux contacts tactiles = pincer / déplacer (le trait en cours est annulé, rien n'est enregistré) ; un doigt seul déplace la page si touchDraws() est faux.
   Repère des éléments : x en fraction de la largeur, y en fraction de la hauteur de la feuille (ar = largeur / hauteur). ES5. */
(function (root) {
  'use strict';
  var doc = root.document;
  var Z_MIN = 0.5, Z_MAX = 6, PALM_MS = 500;

  function create(o) {
    var stage = o.stage, cv = o.cv, lv = o.lv, pad = o.pad == null ? 8 : o.pad;
    var V = { z: 1, ox: 0, oy: 0, view: { z: 1, ox: 0, oy: 0 }, ren: { z: 1, ox: 0, oy: 0 }, Wf: 100, SW: 100, SH: 100, dpr: 1, ar: o.ar || 0.8, rafId: 0, needS: true, needL: true, dead: false };
    var ptrs = {}, nPtr = 0, mode = null, pinch = null, pan = null, penId = null, penUpAt = 0;

    function ratio() { return V.ar > 0 ? V.ar : 1; }
    /* Dimensions : la feuille tient dans la zone, marges comprises ; le canevas est plafonné à 2048 px de côté (mémoire des téléphones). */
    function layout() {
      var r = stage.getBoundingClientRect(), k;
      V.SW = Math.max(50, r.width); V.SH = Math.max(50, r.height);
      V.Wf = Math.max(40, Math.min(V.SW - 2 * pad, (V.SH - 2 * pad) * ratio()));
      V.dpr = Math.min(root.devicePixelRatio || 1, 2);
      k = Math.min(1, 2048 / (Math.max(V.SW, V.SH) * V.dpr));
      V.dpr = V.dpr * k;
      cv.width = lv.width = Math.max(1, Math.round(V.SW * V.dpr)); cv.height = lv.height = Math.max(1, Math.round(V.SH * V.dpr));
    }
    function fit() { V.view = { z: 1, ox: (V.SW - V.Wf) / 2, oy: (V.SH - V.Wf / ratio()) / 2 }; commit(); }
    function toNorm(cx, cy) {
      var r = stage.getBoundingClientRect(), v = V.view;
      return { x: (cx - r.left - v.ox) / (V.Wf * v.z), y: (cy - r.top - v.oy) / (V.Wf * v.z / ratio()) };
    }
    function toScreen(nx, ny) {
      var r = stage.getBoundingClientRect(), v = V.view;
      return { x: r.left + v.ox + nx * V.Wf * v.z, y: r.top + v.oy + ny * (V.Wf * v.z / ratio()) };
    }
    function clampView() {
      var w = V.Wf * V.view.z, h = w / ratio(), keep = 60;
      V.view.ox = Math.max(keep - w, Math.min(V.SW - keep, V.view.ox));
      V.view.oy = Math.max(keep - h, Math.min(V.SH - keep, V.view.oy));
    }
    /* Cache bitmap : pendant un geste, seule une transformation CSS déplace les deux couches ; le redessin a lieu à la fin. */
    function commit() {
      clampView();
      V.ren = { z: V.view.z, ox: V.view.ox, oy: V.view.oy };
      cv.style.transform = ''; lv.style.transform = '';
      V.needS = true; V.needL = true; frame();
      if (o.onView) o.onView(V);
    }
    function preview() {
      var s = V.view.z / V.ren.z, tx = V.view.ox - V.ren.ox * s, ty = V.view.oy - V.ren.oy * s, t = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
      cv.style.transform = t; lv.style.transform = t;
    }
    function zoomAt(f, cx, cy) {
      var z0 = V.view.z, z1 = Math.max(Z_MIN, Math.min(Z_MAX, z0 * f)), k = z1 / z0;
      V.view = { z: z1, ox: cx - (cx - V.view.ox) * k, oy: cy - (cy - V.view.oy) * k };
    }
    function stagePt(e) { var r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

    /* ---------- rendu ---------- */
    function frame() {
      if (V.dead || V.rafId) return;
      V.rafId = (root.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(function () { V.rafId = 0; if (!V.dead) paintAll(); });
    }
    function redraw(all) { if (all) V.needS = true; V.needL = true; frame(); }
    /* Couleurs du thème (clair / sombre) lues dans les variables CSS de la page. */
    function themeColors() {
      var cs = root.getComputedStyle(doc.documentElement), g = function (n, d) { var v = cs.getPropertyValue(n); return v ? v.replace(/^\s+|\s+$/g, '') : d; };
      return { ink: g('--ink', '#1d2924'), brass: g('--brass', '#a97514'), surface: g('--surface', '#fbfaf4'), line: g('--line', '#dad5c1'),
        paper: g('--lv-paper', '#f7f1dc'), rule: g('--lv-rule', '#cbbf98'), bg: g('--surface-2', '#ece8d9') };
    }
    /* Prépare g : effacé, repère « largeur de la feuille = 1 » (y des éléments multiplié par 1/ar par le dessin partagé). */
    function begin(g, cvs) {
      var s = V.dpr * V.ren.z * V.Wf;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cvs.width, cvs.height);
      g.setTransform(s, 0, 0, s, V.dpr * V.ren.ox, V.dpr * V.ren.oy);
      return { s: s, ox: V.dpr * V.ren.ox, oy: V.dpr * V.ren.oy, dpr: V.dpr, ar: ratio(), z: V.ren.z };
    }
    function paintAll() {
      var g, C;
      if (V.needS) { V.needS = false; g = cv.getContext('2d'); if (g) { C = begin(g, cv); g.save(); try { if (o.paint) o.paint(g, C, V); } catch (e) { /* un dessin raté ne bloque pas la suite */ } g.restore(); } }
      if (V.needL) { V.needL = false; g = lv.getContext('2d'); if (g) { C = begin(g, lv); g.save(); try { if (o.live) o.live(g, C, V); } catch (e2) { /* ignoré */ } g.restore(); } }
    }

    /* ---------- gestes ---------- */
    function count() { var k, n = 0; for (k in ptrs) if (Object.prototype.hasOwnProperty.call(ptrs, k)) n++; return n; }
    function two() { var k, a = []; for (k in ptrs) if (Object.prototype.hasOwnProperty.call(ptrs, k)) a.push(ptrs[k]); return a; }
    function endTool(cancel) {
      if (mode === 'tool' && o.tool) { try { if (cancel) o.tool.cancel(); } catch (e) { /* ignoré */ } }
    }
    function startPinch() {
      var a = two(), p0 = stagePt({ clientX: a[0].x, clientY: a[0].y }), p1 = stagePt({ clientX: a[1].x, clientY: a[1].y });
      endTool(true);   /* deux doigts : le trait en cours est annulé, rien n'est enregistré */
      mode = 'pinch';
      pinch = { d: Math.max(10, Math.sqrt((p1.x - p0.x) * (p1.x - p0.x) + (p1.y - p0.y) * (p1.y - p0.y))), cx: (p0.x + p1.x) / 2, cy: (p0.y + p1.y) / 2, v: { z: V.view.z, ox: V.view.ox, oy: V.view.oy } };
    }
    /* Le stylet touche : tout contact tactile en cours (paume posée avant, doigt qui dessine, pincer) est annulé, sans rien enregistrer. */
    function cancelTouches() {
      var k, had = false;
      for (k in ptrs) if (Object.prototype.hasOwnProperty.call(ptrs, k) && ptrs[k].type === 'touch') { delete ptrs[k]; had = true; }
      if (!had) return;
      endTool(true);
      pinch = null; pan = null; mode = null; nPtr = count();
      commit();   /* remet la vue (l'aperçu par transformation CSS est effacé) */
    }
    function onDown(e) {
      var pt, accept, p, type = e.pointerType || 'mouse';
      if (V.dead) return;
      if (type === 'mouse' && e.button !== 0 && e.button !== 1) return;
      if (type === 'pen') {
        if (o.onPen) { try { o.onPen(); } catch (x0) { /* ignoré */ } }
        if (penId !== null && ptrs[penId]) return;     /* un seul stylet */
        cancelTouches();
        penId = e.pointerId;
      } else if (type === 'touch' && ((penId !== null && ptrs[penId]) || Date.now() - penUpAt < PALM_MS)) {
        e.preventDefault(); return;                    /* paume : ignorée pendant le tracé au stylet et juste après */
      }
      if (nPtr >= 2) return;
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, type: e.pointerType || 'mouse' }; nPtr = count();
      try { stage.setPointerCapture(e.pointerId); } catch (x) { /* ignoré */ }
      if (nPtr === 2) { if (two()[0].type === 'touch' && two()[1].type === 'touch') startPinch(); e.preventDefault(); return; }
      if (e.pointerType === 'mouse' && e.button === 1) { mode = 'pan'; pan = { x: e.clientX, y: e.clientY, ox: V.view.ox, oy: V.view.oy }; e.preventDefault(); return; }
      if (e.pointerType === 'touch' && o.touchDraws && !o.touchDraws()) { mode = 'pan'; pan = { x: e.clientX, y: e.clientY, ox: V.view.ox, oy: V.view.oy }; e.preventDefault(); return; }
      pt = toNorm(e.clientX, e.clientY);
      accept = o.tool ? o.tool.down(pt, e) : false;
      mode = accept ? 'tool' : 'none';
      p = ptrs[e.pointerId]; if (p) p.tool = !!accept;
      e.preventDefault();
    }
    function onMove(e) {
      var p = ptrs[e.pointerId], a, p0, p1, d, cx, cy, s, list, i, pt;
      if (!p || V.dead) return;
      p.x = e.clientX; p.y = e.clientY;
      if (mode === 'tool') {
        list = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
        if (!list.length) list = [e];
        for (i = 0; i < list.length; i++) { pt = toNorm(list[i].clientX, list[i].clientY); o.tool.move(pt, list[i]); }
        e.preventDefault();
      } else if (mode === 'pan' && pan) {
        V.view = { z: V.view.z, ox: pan.ox + (e.clientX - pan.x), oy: pan.oy + (e.clientY - pan.y) }; clampView(); preview(); e.preventDefault();
      } else if (mode === 'pinch' && pinch && count() === 2) {
        a = two(); p0 = stagePt({ clientX: a[0].x, clientY: a[0].y }); p1 = stagePt({ clientX: a[1].x, clientY: a[1].y });
        d = Math.max(10, Math.sqrt((p1.x - p0.x) * (p1.x - p0.x) + (p1.y - p0.y) * (p1.y - p0.y))); cx = (p0.x + p1.x) / 2; cy = (p0.y + p1.y) / 2;
        s = Math.max(Z_MIN, Math.min(Z_MAX, pinch.v.z * d / pinch.d));
        V.view = { z: s, ox: cx - (pinch.cx - pinch.v.ox) * s / pinch.v.z, oy: cy - (pinch.cy - pinch.v.oy) * s / pinch.v.z };
        clampView(); preview(); e.preventDefault();
      }
    }
    function onUp(e, cancelled) {
      var p = ptrs[e.pointerId], pt, m = mode;
      if (!p) return;
      delete ptrs[e.pointerId]; nPtr = count();
      if (e.pointerId === penId) { penId = null; penUpAt = Date.now(); }
      try { stage.releasePointerCapture(e.pointerId); } catch (x) { /* ignoré */ }
      if (m === 'tool') {
        if (cancelled) { endTool(true); } else { pt = toNorm(e.clientX, e.clientY); try { o.tool.up(pt, e); } catch (er) { /* ignoré */ } }
        mode = null;
      } else if (m === 'pan') { pan = null; mode = null; commit(); }
      else if (m === 'pinch') { if (nPtr < 2) { pinch = null; mode = nPtr ? 'none' : null; commit(); } }
      else if (m === 'none' && !nPtr) mode = null;
      if (!nPtr && mode === 'none') mode = null;
    }
    function onWheel(e) {
      var p = stagePt(e), f;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) { f = Math.exp(-e.deltaY * 0.01); zoomAt(f, p.x, p.y); }
      else V.view = { z: V.view.z, ox: V.view.ox - e.deltaX, oy: V.view.oy - e.deltaY };
      clampView(); preview(); clearTimeout(V.wT); V.wT = setTimeout(commit, 120);
    }
    function onDownBound(e) { onDown(e); }
    function onUpBound(e) { onUp(e, false); }
    function onCancelBound(e) { onUp(e, true); }
    function onLostBound(e) { if (ptrs[e.pointerId] && mode === 'tool') onUp(e, true); }
    function onMenuBound(e) { e.preventDefault(); }
    stage.addEventListener('pointerdown', onDownBound);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUpBound);
    stage.addEventListener('pointercancel', onCancelBound);
    stage.addEventListener('lostpointercapture', onLostBound);
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('contextmenu', onMenuBound);

    V.layout = layout; V.fit = fit; V.toNorm = toNorm; V.toScreen = toScreen; V.redraw = redraw; V.commit = commit; V.themeColors = themeColors;
    V.setAr = function (ar) { V.ar = ar; };
    V.zoomBy = function (f) { zoomAt(f, V.SW / 2, V.SH / 2); commit(); };
    /* Vue « ajustée » (zoom 1, feuille centrée) ? Sert à montrer ou cacher le bouton « Ajuster ». */
    V.fitted = function () { return V.view.z === 1 && Math.abs(V.view.ox - (V.SW - V.Wf) / 2) < 2 && Math.abs(V.view.oy - (V.SH - V.Wf / ratio()) / 2) < 2; };
    V.busy = function () { return mode === 'tool' || mode === 'pinch'; };
    /* Retire TOUS les écouteurs posés sur la feuille et libère les canevas (iOS plafonne la mémoire des canevas) : rien ne reste après la fermeture, rien ne s'empile à la réouverture. */
    V.destroy = function () {
      V.dead = true; clearTimeout(V.wT);
      if (V.rafId && root.cancelAnimationFrame) root.cancelAnimationFrame(V.rafId);
      V.rafId = 0; ptrs = {}; nPtr = 0; mode = null; pinch = null; pan = null; penId = null;
      stage.removeEventListener('pointerdown', onDownBound); stage.removeEventListener('pointermove', onMove); stage.removeEventListener('pointerup', onUpBound);
      stage.removeEventListener('pointercancel', onCancelBound); stage.removeEventListener('lostpointercapture', onLostBound); stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('contextmenu', onMenuBound);
      try { cv.width = 0; cv.height = 0; lv.width = 0; lv.height = 0; } catch (e) { /* ignoré */ }
    };
    return V;
  }

  root.tylBoardView = { create: create, Z_MIN: Z_MIN, Z_MAX: Z_MAX };
})(typeof window !== 'undefined' ? window : this);
