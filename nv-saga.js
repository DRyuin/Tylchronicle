/* nv-saga.js : Saga de la nouvelle vue : « Noter vite » et mes notes, « L'histoire jusqu'ici », la carte de Midgard. ES5.
   Tout passe par tylNV.d (notes, noter, effacerNote, histoire) : aucune écriture ici. Jamais innerHTML avec une donnée.
   Le LIEU d'une note n'a pas de champ : une marque lisible « [Lieu : Kargdrum] » est ajoutée à la fin du texte (visible aussi dans l'ancienne vue et chez le MJ), reconnue ici pour la carte. */
(function (w) {
  'use strict';
  var NV = w.tylNV, doc = w.document;
  if (!NV || !NV.section) return;
  var el = NV.el;
  /* coordonnées sur la carte 1024 x 768 (maquette validée) */
  var VILLES = [['Vindholme', 140, 55], ['Zyrdhal', 222, 180, 'Royaume du désert'], ['Kargdrum', 280, 365, 'Citadelle naine, creusée dans la montagne'], ['Skarthal', 442, 372], ['Nocthrae', 328, 550, 'Cité des elfes noirs'],
    ['Yggdrastad', 483, 285, 'Capitale de Midgard'], ['Eryndor', 680, 145], ['Auralys', 735, 285, 'Cité des mages'], ['Lunemyr', 613, 335], ['Fendralis', 733, 392], ['Grivhalden', 563, 428], ['Cindralith', 672, 468],
    ['Flamirys', 580, 645], ['Gorgrondar', 90, 650], ['Nidrashol', 800, 655, 'Terre inexplorée']];
  var LIEU_RE = /\s*\[Lieu : ([^\]\n]{1,40})\]\s*$/;
  var LS = 'tyl-nv-note-', NOTES_MAX = 200000, ville = 5;

  function fold(s) { s = String(s || '').toLowerCase(); if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return s.replace(/^\s+|\s+$/g, ''); }
  function villeDe(nom) { var i, f = fold(nom); for (i = 0; i < VILLES.length; i++) if (fold(VILLES[i][0]) === f) return i; return -1; }
  /* note de la façade -> { phrase sans la marque, lieu } */
  function lire(n) {
    var m = LIEU_RE.exec(n.texte), t = m ? n.texte.slice(0, m.index) : n.texte, i = m ? villeDe(m[1]) : -1;
    return { texte: t, lieu: m ? (i >= 0 ? VILLES[i][0] : m[1]) : '', ville: i };
  }
  function btn(cls, texte, fn) { var b = el('button', cls, texte); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  function vider(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function lsGet(k) { try { return w.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v) w.localStorage.setItem(k, v); else w.localStorage.removeItem(k); } catch (e) { /* stockage refusé */ } }
  /* les notes et les résumés changent sans que l'état du personnage change : chaque section regarde elle-même, tant qu'elle est à l'écran */
  function veille(noeud, fn) {
    var t = w.setInterval(function () {
      if (!doc.body.contains(noeud)) { w.clearInterval(t); return; }
      if (noeud.getClientRects().length) fn();
    }, 1200);
  }

  /* ---------------- noter vite et mes notes ---------------- */
  var N = null;
  function monteNotes(box) {
    var form = el('form', 'nv-nf'), ta = el('textarea'), rang = el('div', 'nv-nf-rang'), cat = el('select'), lieu = el('select'), go = el('button', 'nv-go', 'Noter'), o, msg = el('p', 'nv-nf-msg'), ul = el('ul', 'nv-notes');
    ta.rows = 2; ta.maxLength = 300; ta.id = 'nv-nt'; ta.setAttribute('aria-label', 'Ta note, une phrase'); ta.placeholder = 'Un nom, un indice, une dette…';
    cat.id = 'nv-nc'; cat.setAttribute('aria-label', 'Catégorie de la note');
    NV.d.categoriesNotes().forEach(function (c) { o = el('option', '', c); o.value = c; cat.appendChild(o); });
    cat.value = 'Autre';
    lieu.id = 'nv-nl'; lieu.setAttribute('aria-label', 'Lieu de la note (facultatif)');
    o = el('option', '', 'Sans lieu'); o.value = ''; lieu.appendChild(o);
    VILLES.forEach(function (v) { o = el('option', '', v[0]); o.value = v[0]; lieu.appendChild(o); });
    go.type = 'submit';
    msg.setAttribute('role', 'status'); msg.hidden = true;
    rang.appendChild(cat); rang.appendChild(lieu); rang.appendChild(go);
    form.appendChild(ta); form.appendChild(rang); form.appendChild(msg);
    box.appendChild(form); box.appendChild(ul);
    box.appendChild(el('p', 'nv-soft nv-petit', 'Le MJ peut lire tes notes.'));
    N = { box: box, ta: ta, cat: cat, lieu: lieu, go: go, msg: msg, ul: ul, sig: null, pid: null, confirme: '', envoi: null, essai: null, bloque: false };
    ta.addEventListener('input', function () { if (N.pid) lsSet(LS + N.pid, ta.value); if (!N.envoi) dire(''); });
    form.addEventListener('submit', noter);
    veille(box, peindreNotes);
  }
  function dire(t) { N.msg.textContent = t; N.msg.hidden = !t; }
  function noter(ev) {
    var phrase, titre, r, taille, cle, envoi;
    ev.preventDefault();
    if (N.envoi) return;
    phrase = N.ta.value.replace(/^\s+|\s+$/g, '');
    if (!phrase) { N.ta.focus(); dire('Écris quelque chose.'); return; }
    if (w.navigator.onLine === false) { dire('Hors ligne : ta phrase reste ici. Touche « Noter » quand le réseau revient.'); return; }
    taille = JSON.stringify(NV.d.notes()).length;
    if (taille + phrase.length > NOTES_MAX) { dire('Ton carnet est plein : efface de vieilles notes. Ta phrase reste ici.'); return; }
    titre = phrase.replace(/\s+/g, ' ');
    if (titre.length > 80) titre = titre.slice(0, 77) + '…';
    /* même phrase renvoyée après un refus ou un silence : même identifiant, donc jamais deux notes */
    cle = JSON.stringify([N.pid, phrase, N.lieu.value, N.cat.value]);
    r = NV.d.noter({ titre: titre, texte: N.lieu.value ? phrase + '\n[Lieu : ' + N.lieu.value + ']' : phrase, cat: N.cat.value, id: N.essai && N.essai.cle === cle ? N.essai.id : '' });
    if (!r.ok) { dire(r.raison); return; }
    N.essai = { cle: cle, id: r.id };
    envoi = N.envoi = { pid: N.pid, valeur: N.ta.value, lieu: N.lieu.value };
    N.go.disabled = true; dire('Envoi…');
    envoi.delai = w.setTimeout(function () { liberer(envoi, 'Pas encore de confirmation du serveur. Ta phrase reste ici.'); }, 15000);
    r.fin.then(function (f) {
      w.clearTimeout(envoi.delai);
      if (!f.ok) { liberer(envoi, f.raison + ' Ta phrase reste ici.'); peindreNotes(); if (C) peindreLieu(true); return; }
      /* confirmée : on ne vide que la phrase envoyée, pas ce qui a été retapé depuis */
      if (lsGet(LS + envoi.pid) === envoi.valeur) lsSet(LS + envoi.pid, '');
      if (N.pid === envoi.pid && N.ta.value === envoi.valeur) N.ta.value = '';
      N.essai = null;
      if (envoi.lieu) { ville = villeDe(envoi.lieu); if (C) C.choisi = true; }
      liberer(envoi, 'Noté.'); peindreNotes(); if (C) peindreLieu(true);
    });
    peindreNotes();
  }
  function liberer(envoi, message) {
    if (N.envoi === envoi) { N.envoi = null; N.go.disabled = N.bloque; }
    dire(message);
  }
  function ligneNote(n) {
    var l = lire(n), li = el('li'), corps = el('div', 'nv-note-c'), acts = el('div', 'nv-note-a'), t = n.titre.replace(/…$/, ''), meta = [], x, simple = l.texte.replace(/\s+/g, ' ');
    li.setAttribute('data-note', n.id);
    if (n.titre && simple.indexOf(t) !== 0) corps.appendChild(el('b', 'nv-note-t', n.titre));
    if (l.texte) corps.appendChild(el('p', 'nv-note-x', l.texte));
    if (n.epingle) meta.push('Épinglée');
    if (n.cat) meta.push(n.cat);
    if (l.lieu) meta.push(l.lieu);
    corps.appendChild(el('small', 'nv-soft', meta.join(' · ')));
    if (n.reponse) corps.appendChild(el('p', 'nv-note-r', 'Le MJ : ' + n.reponse));
    if (N.confirme === n.id) {
      x = btn('nv-danger', 'Effacer pour de bon', function () {
        var r = NV.d.effacerNote(n.id);
        N.confirme = ''; dire(r.ok ? 'Note effacée.' : r.raison); peindreNotes(); if (C) peindreLieu(true); N.ta.focus();
      });
      acts.appendChild(x);
      acts.appendChild(btn('', 'Garder', function () { N.confirme = ''; peindreNotes(); viser(n.id); }));
    } else {
      x = btn('', 'Effacer', function () { N.confirme = n.id; peindreNotes(); viser(n.id); });
      x.setAttribute('aria-label', 'Effacer la note : ' + (n.titre || l.texte).slice(0, 60));
      acts.appendChild(x);
    }
    li.appendChild(corps); li.appendChild(acts);
    return li;
  }
  /* après un clic, le focus reste sur la même note (dernier bouton : « Garder » ou « Effacer ») */
  function viser(id) {
    var i, c = N.ul.children, b;
    for (i = 0; i < c.length; i++) if (c[i].getAttribute('data-note') === id) { b = c[i].querySelectorAll('button'); if (b.length) b[b.length - 1].focus(); return; }
  }
  function peindreNotes() {
    var l, sig, e, li;
    if (!N) return;
    l = NV.d.notes(); sig = JSON.stringify([l, N.confirme]);
    if (sig === N.sig) return;
    N.sig = sig; vider(N.ul);
    l.forEach(function (n) { N.ul.appendChild(ligneNote(n)); });
    if (!l.length) { li = el('li', 'nv-soft', 'Aucune note pour l\'instant.'); N.ul.appendChild(li); }
    if (C) peindreLieu(false);
  }
  function majNotes(e) {
    if (!N) return;
    if (e.pid !== N.pid) { N.pid = e.pid; N.ta.value = lsGet(LS + e.pid) || ''; N.confirme = ''; N.sig = null; }
    N.ta.disabled = N.cat.disabled = N.lieu.disabled = false;
    N.bloque = !!e.lectureSeule; N.go.disabled = N.bloque || !!N.envoi;
    if (e.lectureSeule) dire(e.raison);
    peindreNotes();
  }

  /* ---------------- l'histoire jusqu'ici ---------------- */
  var H = null, ouverts = {};
  function monteHistoire(box) {
    var racine = box.closest('#nv');
    H = { box: box, sig: null }; ouverts = {}; veille(box, peindreHistoire);
    /* quitter la Saga referme tout : un résumé ouvert ne le reste que tant qu'elle est sur la page */
    if (racine && w.MutationObserver) new w.MutationObserver(function () {
      if (racine.getAttribute('data-lieu') === 'saga') return;
      ouverts = {}; [].forEach.call(box.querySelectorAll('details'), function (d) { d.open = false; });
    }).observe(racine, { attributes: true, attributeFilter: ['data-lieu'] });
  }
  function peindreHistoire() {
    var l, sig, focus = null;
    if (!H) return;
    l = NV.d.histoire(); sig = JSON.stringify(l);
    if (sig === H.sig) return;
    H.sig = sig;
    if (H.box.contains(doc.activeElement)) focus = doc.activeElement.parentNode.getAttribute('data-cle');
    vider(H.box);
    if (!l.length) { H.box.appendChild(el('p', 'nv-soft', 'Le MJ n\'a pas encore publié de résumé.')); return; }
    l.forEach(function (h) {
      var d = el('details', 'nv-hist'), s = el('summary'), cle = h.titre + '|' + h.date;
      d.setAttribute('data-cle', cle);
      s.appendChild(el('span', 'nv-hist-t', h.titre)); if (h.date) s.appendChild(el('small', 'nv-soft', h.date));
      d.appendChild(s);
      h.texte.split('\n\n').forEach(function (p) { if (p) d.appendChild(el('p', '', p)); });
      d.open = !!ouverts[cle];   /* tous fermés à l'arrivée */
      s.addEventListener('click', function () { ouverts[cle] = !d.open; });
      H.box.appendChild(d);
      if (focus === cle) s.focus();
    });
  }

  /* ---------------- la carte ---------------- */
  var C = null;
  function monteCarte(box) {
    var cadre = el('div', 'nv-carte'), fond = el('div', 'nv-cm'), img = el('img'), sel = el('select', 'nv-ls'), info = el('div', 'nv-lx'), acts = el('span', 'nv-acts'), moins, plus, glisse = null;
    cadre.tabIndex = 0; cadre.setAttribute('data-defile', ''); cadre.setAttribute('role', 'region'); cadre.setAttribute('aria-label', 'Carte de Midgard : glisse pour te déplacer, ou choisis un lieu dans la liste');
    img.src = 'nv-img/carte.webp'; img.alt = 'Carte de Midgard'; img.draggable = false;
    fond.appendChild(img);
    VILLES.forEach(function (v, i) {
      var b = btn('nv-vil', '', function () { if (C.glisse) return; C.choisi = true; aller(i, true); });
      b.setAttribute('data-ville', i); b.style.left = (v[1] / 10.24) + '%'; b.style.top = (v[2] / 7.68) + '%';
      fond.appendChild(b);
    });
    cadre.appendChild(fond);
    VILLES.forEach(function (v, i) { var o = el('option', '', v[0]); o.value = String(i); sel.appendChild(o); });
    sel.setAttribute('aria-label', 'Aller à un lieu');
    sel.addEventListener('change', function () { C.choisi = true; aller(+sel.value, true); });
    info.setAttribute('aria-live', 'polite');
    moins = btn('nv-pm', '−', function () { zoom(C.z / 1.4); }); moins.setAttribute('aria-label', 'Dézoomer la carte');
    plus = btn('nv-pm', '+', function () { zoom(C.z * 1.4); }); plus.setAttribute('aria-label', 'Zoomer la carte');
    acts.appendChild(moins); acts.appendChild(plus);
    if (box.nvTete) box.nvTete.appendChild(acts);
    box.appendChild(cadre); box.appendChild(sel); box.appendChild(info);
    C = { box: box, cadre: cadre, fond: fond, sel: sel, info: info, moins: moins, plus: plus, z: 0, sig: null, glisse: false, groupe: -1, choisi: false, touche: false, depuis: 0 };
    /* dès que la joueuse a touché la carte, on ne la déplace plus à sa place */
    ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(function (t) { [cadre, acts, sel].forEach(function (n) { n.addEventListener(t, function () { C.touche = true; }, { passive: true }); }); });
    /* à la souris : glisser (au doigt, le défilement du navigateur suffit) */
    cadre.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType !== 'mouse' || ev.button !== 0) return;
      C.glisse = false; glisse = { x: ev.clientX, y: ev.clientY, l: cadre.scrollLeft, t: cadre.scrollTop };
      ev.preventDefault();
    });
    function bouge(ev) {
      if (!glisse) return;
      if (!(ev.buttons & 1)) { glisse = null; return; }
      if (Math.abs(ev.clientX - glisse.x) + Math.abs(ev.clientY - glisse.y) > 5) C.glisse = true;
      cadre.scrollLeft = glisse.l - (ev.clientX - glisse.x); cadre.scrollTop = glisse.t - (ev.clientY - glisse.y);
    }
    function lache() { glisse = null; if (C && C.glisse) w.setTimeout(function () { if (C) C.glisse = false; }, 0); }
    cadre.addEventListener('pointermove', bouge); cadre.addEventListener('pointerup', lache); cadre.addEventListener('pointerleave', lache);
    veille(box, function () { if (!C.z) cadrer(); });
    w.setTimeout(cadrer, 0);
  }
  /* la ville du groupe, choisie par le MJ ('' : aucun repère). La carte n'est recentrée qu'à l'ouverture, jamais sous le doigt. */
  function groupe(nom) {
    var i = nom ? villeDe(nom) : -1;
    if (!C || i === C.groupe) return;
    C.groupe = i;
    if (i >= 0 && !C.choisi && !C.touche) ville = i;
    peindreLieu(true);
    if (!C.touche && i >= 0 && C.z && Date.now() - C.depuis < 4000) aller(i, true, true);
  }
  /* premier affichage : zoom lisible, centré sur la ville du groupe, sinon la ville choisie */
  function cadrer() {
    if (!C || C.z || !C.cadre.clientWidth) return;
    groupe(NV.d.etat().lieuGroupe);
    C.depuis = Date.now();
    zoom(w.innerWidth < 760 ? 2.4 : 1.25, VILLES[ville][1] / 1024, VILLES[ville][2] / 768);
  }
  function zoom(z, cx, cy) {
    var c, m, lw;
    if (!C || !C.cadre.clientWidth) return;
    c = C.cadre; m = C.fond; lw = c.clientWidth;
    if (cx == null) { cx = (c.scrollLeft + lw / 2) / (m.offsetWidth || lw); cy = (c.scrollTop + c.clientHeight / 2) / (m.offsetWidth * 0.75 || 1); }
    C.z = Math.max(1, Math.min(4, z));
    m.style.width = (C.z * 100) + '%';
    c.scrollLeft = cx * m.offsetWidth - lw / 2; c.scrollTop = cy * m.offsetWidth * 0.75 - c.clientHeight / 2;
    C.moins.disabled = C.z <= 1; C.plus.disabled = C.z >= 4;
  }
  function aller(i, centrer, net) {
    var c = C.cadre, m = C.fond, doux = !net && !(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches), x, y;
    ville = i; peindreLieu(true);
    if (!centrer) return;
    x = VILLES[i][1] / 1024 * m.offsetWidth - c.clientWidth / 2; y = VILLES[i][2] / 768 * m.offsetWidth * 0.75 - c.clientHeight / 2;
    if (c.scrollTo && doux) c.scrollTo({ left: x, top: y, behavior: 'smooth' }); else { c.scrollLeft = x; c.scrollTop = y; }
  }
  function peindreLieu(force) {
    var notes, ici = [], compte = {}, sig, v, ul;
    if (!C) return;
    notes = NV.d.notes().map(lire);
    notes.forEach(function (l) { if (l.ville < 0) return; compte[l.ville] = (compte[l.ville] || 0) + 1; if (l.ville === ville) ici.push(l.texte); });
    sig = JSON.stringify([ville, compte, ici, C.groupe]);
    if (sig === C.sig && !force) return;
    C.sig = sig;
    [].forEach.call(C.fond.querySelectorAll('.nv-vil'), function (b) {
      var i = +b.getAttribute('data-ville'), k = compte[i] || 0;
      b.classList.toggle('nv-n', k > 0); b.setAttribute('aria-pressed', i === ville ? 'true' : 'false');
      b.classList.toggle('nv-ici', i === C.groupe);
      b.setAttribute('aria-label', VILLES[i][0] + (k ? ', ' + k + ' note' + (k > 1 ? 's' : '') : '') + (i === C.groupe ? ', tu es ici' : ''));
    });
    [].forEach.call(C.sel.options, function (o, i) { o.textContent = VILLES[i][0] + (i === C.groupe ? ' (Tu es ici)' : ''); });
    C.sel.value = String(ville);
    v = VILLES[ville]; vider(C.info);
    C.info.appendChild(el('h3', '', v[0]));
    if (ville === C.groupe) C.info.appendChild(el('p', 'nv-ici-t', 'Tu es ici'));
    if (v[3]) C.info.appendChild(el('p', 'nv-soft', v[3]));
    if (!ici.length) { C.info.appendChild(el('p', 'nv-soft', 'Aucune note ici.')); return; }
    ul = el('ul');
    ici.forEach(function (t) { ul.appendChild(el('li', '', t)); });
    C.info.appendChild(ul);
  }

  NV.section({ id: 'saga-notes', lieu: 'saga', col: 2, ordre: 1, titre: 'Noter vite', monte: monteNotes, maj: majNotes });
  NV.section({ id: 'saga-histoire', lieu: 'saga', col: 2, ordre: 2, titre: 'L\'histoire jusqu\'ici', monte: monteHistoire, maj: peindreHistoire });
  NV.section({ id: 'saga-carte', lieu: 'saga', col: 3, ordre: 1, titre: 'Midgard', monte: monteCarte, maj: function (e) { groupe(e.lieuGroupe); peindreLieu(false); cadrer(); } });
})(window);
