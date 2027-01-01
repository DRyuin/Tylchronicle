/* progression.js : tableau de progression des classes (onglet MJ #viewProg, fenêtre joueuse #clpOv). ES5. Sorti d'app.js sans réécriture.
   Branché par app.js avec tylProg.bind({ $, esc, int, myEntry, classesFromX, pcol, data, role }) : data() rend les classes (contenu protégé, arrive
   après la connexion, jamais dans ce fichier) et role() le rôle. Entrées : mount('m'|'p') dessine, ix(nom) et subIx(classe, nom) retrouvent. */
(function (root) {
'use strict';

var $, esc, int, myEntry, classesFromX, PCOL, clpData, role;
var CLP_COL = { Barbare: '#A4471F', Guerrier: '#7A5A3A', Moine: '#2A7D86', Roublard: '#4B5368' };
var CLP_ALIAS = { 'Druide (enfant de la mer)': 'Druide' };
var CLP_SUBA = { 'Voie du guerrier totem': 'Voie du guerrier totémique', 'Duperie': 'Domaine de la ruse', 'Voie de la paume': 'Voie de la main ouverte', 'Escroc arcanique': 'Arnaqueur arcanique' };
var CLP_TIER = { 1: 1, 5: 1, 11: 1, 17: 1 };
var CLP_XL = { sorts_de_domaine: 'Sorts de domaine', sorts_de_serment: 'Sorts de serment', liste_sorts_etendue: 'Liste de sorts étendue', sorts_de_cercle_par_terrain: 'Sorts de cercle selon le terrain',
table_incantation: 'Table d\'incantation', manoeuvres: 'Manœuvres', disciplines_elementaires: 'Disciplines élémentaires', invocations_occultes: 'Invocations occultes',
tours: 'Tours de magie connus', sorts_connus: 'Sorts connus', emplacements: 'Emplacements', prerequis: 'Prérequis' };
var CLP_LS = 'tylchronicle-clp-v1';
var clpSt = { m: { c: -1, s: {}, me: null, touched: false }, p: { c: -1, s: {}, me: null, touched: false } };
function clpCol(d) { return (typeof PCOL !== 'undefined' && PCOL[d.nom]) || CLP_COL[d.nom] || '#5A5F73'; }
function clpIx(n) { n = CLP_ALIAS[n] || n; for (var i = 0; i < clpData().length; i++) if (clpData()[i].nom === n) return i; return -1; }
function clpSubIx(d, n) {
if (!n) return -1;
var t = String(CLP_SUBA[n] || n).toLowerCase(), i;
for (i = 0; i < d.sous_classes.length; i++) if (d.sous_classes[i].nom.toLowerCase() === t) return i;
for (i = 0; i < d.sous_classes.length; i++) { var m = d.sous_classes[i].nom.toLowerCase(); if (m.length > t.length && m.slice(-t.length - 1) === ' ' + t) return i; }
return -1;
}
function clpMe() {
try {
if (role() !== 'joueur') return null;
var e = myEntry();
if (!e || !e.x) return null;
var out = { first: -1, nm: e.name || '' }, list = classesFromX(e.x);
list.forEach(function (c) {
var ci = clpIx(c.n);
if (ci < 0 || out[ci]) return;
out[ci] = { lv: c.lv, si: clpSubIx(clpData()[ci], c.sub) };
if (out.first < 0) out.first = ci;
});
return out.first < 0 ? null : out;
} catch (x) { return null; }
}
function clpVerif(o, sub) { return !!(o && (o.verif || o.origine)) || !!(sub && (sub.verif || sub.origine)); }
function clpVTag(o, sub) {
if (!clpVerif(o, sub)) return '';
var t = (o && o.origine) || (sub && sub.origine) || 'Donnée lue par OCR, à relire dans le Manuel des joueurs';
return ' <span class="clp-v" title="' + esc(t) + '">à vérifier</span>';
}
function clpCell(v) { return v === null || v === undefined || v === '' ? '<span class="muted" aria-label="aucun">—</span>' : esc(v); }
function clpPick(pre) {
var st = clpSt[pre];
return '<div class="clp-pick" role="group" aria-label="Classe">' + clpData().map(function (d, i) {
return '<button type="button" data-clp="cls:' + i + '" aria-pressed="' + (st.c === i) + '" style="--cc:' + clpCol(d) + '"><i aria-hidden="true"></i>' + esc(d.nom) + (st.me && st.me[i] ? '<em title="Classe de ta fiche">niv. ' + esc(st.me[i].lv) + '</em>' : '') + '</button>';
}).join('') + '</div>';
}
function clpXLb(x) { return CLP_XL[x] || String(x).replace(/_/g, ' '); }
function clpXBody(v) {
var h = '', lb = clpXLb;
if (Array.isArray(v)) {
h = '<ul class="clp-xl">' + v.map(function (o) {
if (!o || typeof o !== 'object') return '<li>' + esc(o) + '</li>';
var r = '<li>' + (o.nom ? '<b>' + esc(o.nom) + '</b>' : '');
Object.keys(o).forEach(function (f) { if (f === 'nom' || o[f] === null || o[f] === '') return; r += (f === 'effet' || f === 'explication' ? ' : ' + esc(o[f]) : ' <span class="muted">(' + esc(lb(f)) + ' : ' + esc(o[f]) + ')</span>'); });
return r + '</li>';
}).join('') + '</ul>';
} else if (v && typeof v === 'object') {
var ks = Object.keys(v), num = ks.every(function (x) { return /^\d+$/.test(x); });
if (num) {
var inner = ks.some(function (x) { return v[x] && typeof v[x] === 'object'; }), cols = [];
if (inner) ks.forEach(function (x) { Object.keys(v[x] || {}).forEach(function (f) { if (cols.indexOf(f) < 0) cols.push(f); }); });
h = '<div class="clp-tw"><table class="clp-t"><thead><tr><th scope="col">Niveau</th>' + (inner ? cols.map(function (f) { return '<th scope="col">' + esc(lb(f)) + '</th>'; }).join('') : '<th scope="col">Sorts</th>') + '</tr></thead><tbody>' +
ks.map(function (x) { return '<tr><td class="lv">' + esc(x) + '</td>' + (inner ? cols.map(function (f) { return '<td>' + clpCell((v[x] || {})[f]) + '</td>'; }).join('') : '<td>' + clpCell(v[x]) + '</td>') + '</tr>'; }).join('') + '</tbody></table></div>';
} else {
h = ks.map(function (x) { return '<h4>' + esc(x) + '</h4>' + (v[x] && typeof v[x] === 'object' ? clpXBody(v[x]) : '<p>' + esc(v[x]) + '</p>'); }).join('');
}
} else h = '<p>' + esc(v) + '</p>';
return h;
}
function clpExtra(k, v) { return '<details class="clp-more"><summary>' + esc(clpXLb(k)) + (Array.isArray(v) ? ' (' + v.length + ')' : '') + '</summary><div>' + clpXBody(v) + '</div></details>'; }
function clpBody(pre) {
var st = clpSt[pre], ci = st.c, d = clpData()[ci];
if (!d) return '';
var me = st.me && st.me[ci], si = st.s[ci] != null ? st.s[ci] : (me ? me.si : -1), sub = si >= 0 ? d.sous_classes[si] : null;
var cols = [];
d.niveaux.forEach(function (n) { Object.keys(n.colonnes || {}).forEach(function (k) { if (cols.indexOf(k) < 0) cols.push(k); }); });
var subLv = {};
if (sub) sub.aptitudes.forEach(function (a, j) { (subLv[a.niv] = subLv[a.niv] || []).push(j); });
var h = '<section class="clp-head"><h2>' + esc(d.nom) + '</h2><p>' + esc(d.resume || '') + '</p><dl class="clp-facts">' +
'<div class="dv"><dt>Dé de vie</dt><dd>' + esc(d.des_vie || '—') + '</dd></div><div><dt>Caractéristique d\'incantation</dt><dd>' + esc(d.carac_incantation || '—') + '</dd></div></dl>' +
'<p class="clp-src">Source : ' + esc(d.source || '') + '</p>' +
(me ? '<p class="clp-me">★ Ta fiche' + (st.me.nm ? ' (' + esc(st.me.nm) + ')' : '') + ' : ' + esc(d.nom) + ' niveau ' + esc(me.lv) + '. Ta ligne est surlignée dans le tableau.</p>' : '') + '</section>';
if (d.sous_classes.length) {
h += '<section class="clp-sec"><h3>Sous-classe</h3><div class="clp-subs" role="group" aria-label="Sous-classe">' +
'<button type="button" class="chip" data-clp="sub:-1" aria-pressed="' + (si < 0) + '">Aucune</button>' +
d.sous_classes.map(function (o, j) { return '<button type="button" class="chip" data-clp="sub:' + j + '" aria-pressed="' + (si === j) + '">' + esc(o.nom) + (o.niveau_obtention ? ' <small>niv. ' + esc(o.niveau_obtention) + '</small>' : '') + clpVTag(o) + (me && me.si === j ? ' <small>★</small>' : '') + '</button>'; }).join('') + '</div></section>';
}
h += '<section class="clp-sec"><h3>Tableau de progression</h3><p class="clp-legend"><span><i class="clp-dot" aria-hidden="true"></i>Aptitude de classe</span>' + (sub ? '<span><i class="clp-dot ss" aria-hidden="true"></i>' + esc(sub.nom) + '</span>' : '') + '<span>Touche une aptitude pour lire son explication.</span></p>' +
'<div class="clp-tw"><table class="clp-t" id="clpT_' + pre + '" aria-label="Progression : ' + esc(d.nom) + '"><thead><tr><th scope="col">Niveau</th><th scope="col">Bonus de maîtrise</th><th scope="col">Aptitudes</th>' +
cols.map(function (k) { return '<th scope="col">' + esc(k) + '</th>'; }).join('') + '</tr></thead><tbody>';
d.niveaux.forEach(function (n) {
var L = n.niv, isMe = me && me.lv === L;
h += '<tr data-lv="' + L + '" class="' + (CLP_TIER[L] ? 'tier' : '') + (isMe ? ' me' : '') + '"' + (isMe ? ' aria-current="true"' : '') + '><td class="lv">' + L + (isMe ? '<span class="clp-you">toi</span>' : '') + '</td><td class="pb">+' + esc(n.maitrise) + '</td><td class="ap">' +
(n.aptitudes || []).map(function (a, k) { return '<button type="button" class="clp-a" data-clp="a:' + L + ':' + k + '" aria-expanded="false" aria-controls="clpx_' + pre + '_' + L + '_' + k + '">' + esc(a) + clpVTag(d.aptitudes[a]) + '</button>'; }).join('') +
(subLv[L] || []).map(function (j) { var a = sub.aptitudes[j]; return '<button type="button" class="clp-a ss" data-clp="s:' + j + '" aria-expanded="false" aria-controls="clpx_' + pre + '_s' + j + '">' + esc(a.nom) + clpVTag(a, sub) + '</button>'; }).join('') +
(!(n.aptitudes || []).length && !(subLv[L] || []).length ? '<span class="muted">—</span>' : '') + '</td>' +
cols.map(function (k) { return '<td>' + clpCell((n.colonnes || {})[k]) + '</td>'; }).join('') + '</tr>';
});
h += '</tbody></table></div></section>';
var occ = {}, grp = {}, lvs = [];
d.niveaux.forEach(function (n) { (n.aptitudes || []).forEach(function (a) { (occ[a] = occ[a] || []).push(n.niv); }); });
function add(L, html) { if (!grp[L]) { grp[L] = []; lvs.push(L); } grp[L].push(html); }
Object.keys(d.aptitudes).forEach(function (a) {
var o = d.aptitudes[a], L = int(o.niv, (occ[a] || [1])[0]), more = (occ[a] || []).filter(function (x) { return x !== L; });
add(L, '<article class="clp-it"><b>' + esc(a) + '</b>' + clpVTag(o) + (more.length ? '<span class="clp-xm">aussi ' + (more.length > 1 ? 'aux niveaux ' : 'au niveau ') + more.join(', ') + '</span>' : '') + '<p>' + esc(o.explication || '') + '</p></article>');
});
if (sub) sub.aptitudes.forEach(function (a) { add(int(a.niv, 1), '<article class="clp-it ss"><b>' + esc(a.nom) + '</b>' + clpVTag(a, sub) + '<span class="clp-xm">' + esc(sub.nom) + '</span><p>' + esc(a.explication || '') + '</p></article>'); });
lvs.sort(function (a, b) { return a - b; });
h += '<section class="clp-sec"><h3>Toutes les aptitudes' + (sub ? ' (avec ' + esc(sub.nom) + ')' : '') + '</h3><ol class="clp-all">' + lvs.map(function (L) {
return '<li><span class="clp-lvb"><small>Niv.</small>' + L + '</span><div class="clp-its">' + grp[L].join('') + '</div></li>';
}).join('') + '</ol></section>';
var ex = [];
Object.keys(d).forEach(function (k) { if (['nom', 'des_vie', 'carac_incantation', 'resume', 'niveaux', 'aptitudes', 'sous_classes', 'source'].indexOf(k) < 0) ex.push(clpExtra(k, d[k])); });
if (sub) Object.keys(sub).forEach(function (k) { if (['nom', 'aptitudes', 'niveau_obtention', 'verif', 'origine'].indexOf(k) < 0) ex.push(clpExtra(k, sub[k])); });
if (ex.length) h += '<section class="clp-sec"><h3>Compléments</h3>' + ex.join('') + '</section>';
return h;
}
function clpShow(pre) {
var root = $('clp_' + pre);
if (!root) return;
var d = clpData()[clpSt[pre].c];
if (!d) { $('clpP_' + pre).innerHTML = ''; $('clpB_' + pre).innerHTML = '<p class="muted">Contenu protégé non chargé (disponible après connexion).</p>'; return; }
root.style.setProperty('--cc', clpCol(d));
$('clpP_' + pre).innerHTML = clpPick(pre);
$('clpB_' + pre).innerHTML = clpBody(pre);
}
function clpMount(pre) {
var host = $(pre === 'm' ? 'clpMain' : 'clpOvBody'), st = clpSt[pre];
if (!host) return;
if (pre === 'p') st.me = clpMe();
if (pre === 'p' && st.me && !st.touched) st.c = st.me.first;
if (st.c < 0 && pre === 'm') { try { st.c = clpIx(localStorage.getItem(CLP_LS) || ''); } catch (x) { st.c = -1; } }
if (st.c < 0) st.c = 0;
host.innerHTML = '<div class="clp" id="clp_' + pre + '" data-pre="' + pre + '"><p class="clp-intro">Tableau de progression de chaque classe, du niveau 1 au niveau 20, avec l\'explication de chaque aptitude (Manuel des joueurs, D&amp;D 5e).</p><div id="clpP_' + pre + '"></div><div class="clp-body" id="clpB_' + pre + '" aria-live="polite"></div></div>';
clpShow(pre);
}
function clpTog(pre, b) {
var id = b.getAttribute('aria-controls'), row = $(id), open = b.getAttribute('aria-expanded') === 'true';
if (!row) {
var st = clpSt[pre], d = clpData()[st.c], k = String(b.dataset.clp).split(':'), tr = b.closest('tr'), nm, o, sub = null, meta, L = int(tr.dataset.lv, 1);
if (k[0] === 'a') { nm = (d.niveaux[L - 1].aptitudes || [])[int(k[2], 0)]; o = d.aptitudes[nm] || {}; meta = 'Niveau ' + L + ' · aptitude de classe'; }
else { sub = d.sous_classes[st.s[st.c] != null ? st.s[st.c] : -1] || null; o = sub ? sub.aptitudes[int(k[1], 0)] : null; if (!o) return; nm = o.nom; meta = 'Niveau ' + L + ' · ' + sub.nom; }
row = document.createElement('tr');
row.id = id; row.className = 'clp-x' + (sub ? ' ss' : '');
row.innerHTML = '<td colspan="' + tr.children.length + '"><div class="clp-xd"><b>' + esc(nm || '') + '</b>' + clpVTag(o, sub) + '<span class="clp-xm">' + esc(meta) + '</span><p>' + esc((o && o.explication) || 'Pas d\'explication dans les données.') + '</p></div></td>';
var ref = tr;
while (ref.nextElementSibling && ref.nextElementSibling.classList.contains('clp-x')) ref = ref.nextElementSibling;
ref.parentNode.insertBefore(row, ref.nextSibling);
open = false;
}
row.hidden = open;
b.setAttribute('aria-expanded', open ? 'false' : 'true');
}
function clpOvOpen() { $('clpOv').hidden = false; clpMount('p'); try { $('clpOvX').focus(); } catch (x) { /* ignoré */ } }
function clpOvClose() { if ($('clpOv').hidden) return; $('clpOv').hidden = true; try { $('pvProgBtn').focus(); } catch (x) { /* ignoré */ } }
function brancher() {
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-clp]') : null;
if (!b) { if (ev.target && ev.target.id === 'clpOv') clpOvClose(); return; }
var root = b.closest('.clp'), pre = root && root.dataset.pre;
if (!pre || !clpSt[pre]) return;
var st = clpSt[pre], k = String(b.dataset.clp).split(':');
if (k[0] === 'cls') {
st.c = int(k[1], 0); st.touched = true;
if (pre === 'm') { try { localStorage.setItem(CLP_LS, clpData()[st.c].nom); } catch (x) { /* ignoré */ } }
clpShow(pre);
var nb = root.querySelector('[data-clp="cls:' + st.c + '"]'); if (nb) nb.focus();
} else if (k[0] === 'sub') {
st.s[st.c] = int(k[1], -1); clpShow(pre);
var sb = root.querySelector('[data-clp="sub:' + st.s[st.c] + '"]'); if (sb) sb.focus();
} else if (k[0] === 'a' || k[0] === 's') clpTog(pre, b);
});
document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && $('clpOv') && !$('clpOv').hidden) clpOvClose(); });
$('pvProgBtn').addEventListener('click', clpOvOpen);
$('clpOvX').addEventListener('click', clpOvClose);
}

root.tylProg = {
bind: function (dep) {
$ = dep.$; esc = dep.esc; int = dep.int; myEntry = dep.myEntry; classesFromX = dep.classesFromX; PCOL = dep.pcol; clpData = dep.data; role = dep.role;
brancher();
},
mount: clpMount, ix: clpIx, subIx: clpSubIx
};
})(window);
