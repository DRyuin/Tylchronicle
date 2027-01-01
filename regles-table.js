/* regles-table.js : les règles de la table (écran MJ #viewRules, fenêtre joueuse #rlOv, options automatiques, base « rules »). ES5. Sorti d'app.js sans réécriture.
   Branché par app.js avec tylRegles.bind({ $, esc, int, uid, base, setView }). Autres entrées : attach(db), localLoad(), mount('m'|'p'), on(option) ;
   pour la recherche globale : list() (TOUTES les règles, y compris MJ et masquées : l'appelant filtre), version() et open(id, mj). */
(function (root) {
'use strict';

var $, esc, int, uid, setView, RL_BASE;
var rcRev = { rl: 0 };   /* compteur de révision, lu par version() */
var RL_LS = 'tylchronicle-rules-v1';
var RL_ORDER = ['Combat', 'États', 'Caractéristiques', 'Création', 'Équipement', 'Dons', 'Aventure', 'Magie', 'Classes', 'Historiques', 'Objets', 'Rencontres', 'Pièges', 'Poisons', 'Maladies', 'Folie', 'Temps morts'];
var RL_MJ = { 'Rencontres': 1, 'Pièges': 1, 'Poisons': 1, 'Maladies': 1, 'Folie': 1, 'Temps morts': 1 };
var RL_HRD = [
['insta', 'Mort instantanée', 'Un coup qui amène un PJ à 0 PV (ou le frappe à 0 PV) avec des dégâts excédentaires au moins égaux à ses PV maximum le tue sur le coup.'],
['esq', 'Esquive', 'L’action Esquive pose l’état « Esquive » jusqu’au début du prochain tour : les attaques contre la créature ont le désavantage (appliqué aux jets automatiques).'],
['cov', 'Couvert', 'Les états « Couvert ½ » (+2 CA) et « Couvert ¾ » (+5 CA) s’ajoutent à la CA de la cible quand on calcule si une attaque touche.'],
['surp', 'Surprise', 'L’état « Surpris » fait sauter le premier tour de la créature (ni action, ni déplacement) et bloque sa réaction jusque-là.'],
['exh', 'Épuisement', 'À partir du niveau 3 d’épuisement, les attaques de la créature ont le désavantage (les autres niveaux restent à appliquer à la main).']
];
var rlDocs = {}, rlHR = {}, rlCol = null, rlBaseIx = {}, rlOpen = {}, rlEd = null, rlShowHid = false, rlArm = '', rlArmT = null, rlMsg = '', rlMounted = { m: false, p: false };
var rlSt = { m: { q: '', cat: '' }, p: { q: '', cat: '' } };
function rlOn(k) { return !!int(rlHR[k], 1); }
function rlNorm(v) {
v = v || {};
return { c: String(v.c || '').slice(0, 40), t: String(v.t || '').slice(0, 120), x: String(v.x || '').slice(0, 20000), hide: v.hide ? 1 : 0, mj: v.mj == null ? -1 : (v.mj ? 1 : 0) };
}
function rlLocalSave() { try { localStorage.setItem(RL_LS, JSON.stringify({ docs: rlDocs, hr: rlHR })); } catch (e) { /* ignoré */ } }
function rlLocalLoad() {
try { var r = JSON.parse(localStorage.getItem(RL_LS) || 'null'); if (r && r.docs) { Object.keys(r.docs).forEach(function (k) { rlDocs[k] = rlNorm(r.docs[k]); }); } if (r && r.hr) rlHR = r.hr; } catch (e) { /* ignoré */ }
}
function rlInit(db) {
try {
rlCol = db.collection('rules');
rlCol.onSnapshot(function (snap) {
var d = {}, hr = {};
snap.docs.forEach(function (ds) { var v = ds.data() || {}; if (ds.id === '_hr') hr = v; else d[ds.id] = rlNorm(v); });
rlDocs = d; rlHR = hr; rcRev.rl++; rlRefresh();
}, function () { rlCol = null; rlLocalLoad(); rcRev.rl++; rlRefresh(); });
} catch (e) { rlCol = null; rlLocalLoad(); }
}
function rlSet(id, doc) {
rlDocs[id] = doc; rcRev.rl++;
if (rlCol) { try { var p = rlCol.doc(id).set(doc); if (p && p.catch) p.catch(function () { rlMsg = 'Enregistrement impossible, réessaie.'; rlRefresh(); }); } catch (e) { rlMsg = 'Enregistrement impossible.'; } } else rlLocalSave();
rlRefresh();
}
function rlRemove(id) {
delete rlDocs[id]; rcRev.rl++;
if (rlCol) { try { var p = rlCol.doc(id).delete(); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (e) { /* ignoré */ } } else rlLocalSave();
rlRefresh();
}
function rlSetHR(k, on) {
rlHR[k] = on ? 1 : 0; rcRev.rl++;
if (rlCol) { try { var p = rlCol.doc('_hr').set(JSON.parse(JSON.stringify(rlHR))); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (e) { /* ignoré */ } } else rlLocalSave();
rlRefresh();
}
function rlAll() {
var out = [];
RL_BASE.forEach(function (b, i) {
var o = rlDocs[b.id], e = { id: b.id, c: b.c, t: b.t, x: b.x, base: 1, mod: 0, hide: 0, mj: RL_MJ[b.c] ? 1 : 0, o: i };
if (o) {
if (o.hide) e.hide = 1;
if (o.t && o.x) { e.c = o.c || b.c; e.t = o.t; e.x = o.x; e.mod = 1; if (o.mj >= 0) e.mj = o.mj; }
}
out.push(e);
});
Object.keys(rlDocs).forEach(function (id) {
if (rlBaseIx[id] != null) return;
var o = rlDocs[id];
if (!o.t || !o.x) return;
out.push({ id: id, c: o.c || 'Divers', t: o.t, x: o.x, base: 0, mod: 0, hide: o.hide ? 1 : 0, mj: o.mj > 0 ? 1 : 0, o: 100000 });
});
function co(c) { var i = RL_ORDER.indexOf(c); return i < 0 ? 100 : i; }
out.sort(function (a, b) { return co(a.c) - co(b.c) || (a.c < b.c ? -1 : a.c > b.c ? 1 : 0) || a.o - b.o || a.t.localeCompare(b.t, 'fr'); });
return out;
}
function rlQn(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function rlFmt(x) {
var lines = String(x).split('\n'), h = '', i = 0;
function cells(l) { return l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); }); }
while (i < lines.length) {
var l = lines[i];
if (/^\s*\|/.test(l)) {
var rows = [cells(l)]; i++;
while (i < lines.length && /^\s*\|/.test(lines[i]) && cells(lines[i]).length === rows[0].length) { rows.push(cells(lines[i])); i++; }
h += '<div class="rl-tw"><table class="rl-t"><thead><tr>' + rows[0].map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
rows.slice(1).map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
continue;
}
if (/^##\s/.test(l)) { h += '<h4>' + esc(l.slice(3)) + '</h4>'; i++; continue; }
if (/^\s*[•\-]\s/.test(l)) {
h += '<ul>';
while (i < lines.length && /^\s*[•\-]\s/.test(lines[i])) { h += '<li>' + esc(lines[i].replace(/^\s*[•\-]\s/, '')) + '</li>'; i++; }
h += '</ul>'; continue;
}
if (l.trim()) h += '<p>' + esc(l) + '</p>';
i++;
}
return h;
}
function rlVisible(mj) { return rlAll().filter(function (e) { return mj ? (rlShowHid || !e.hide) : (!e.hide && !e.mj); }); }
function rlCats(list) {
var seen = {}, out = [];
list.forEach(function (e) { if (!seen[e.c]) { seen[e.c] = 1; out.push(e.c); } });
return out;
}
function rlEntryHTML(e, mj, forceOpen) {
var open = forceOpen || rlOpen[e.id];
var h = '<details class="rl-e' + (e.hide ? ' hid' : '') + '" data-id="' + esc(e.id) + '"' + (open ? ' open' : '') + '><summary><b>' + esc(e.t) + '</b>' +
(e.mod ? '<span class="rl-tag">modifiée</span>' : '') + (!e.base ? '<span class="rl-tag">ajoutée</span>' : '') + (e.mj ? '<span class="rl-tag mj">MJ</span>' : '') + (e.hide ? '<span class="rl-tag off">masquée</span>' : '') + '</summary><div class="rl-body">' + rlFmt(e.x);
if (mj) {
h += '<div class="rl-btns">';
if (e.hide) h += '<button type="button" class="btn sm" data-rl="show:' + esc(e.id) + '">Réafficher</button>';
else {
h += '<button type="button" class="btn sm" data-rl="edit:' + esc(e.id) + '">Modifier</button>';
if (e.mod) h += '<button type="button" class="btn sm" data-rl="orig:' + esc(e.id) + '">Rétablir l’original</button>';
h += '<button type="button" class="btn sm' + (rlArm === 'del:' + e.id ? ' armed' : '') + '" data-rl="del:' + esc(e.id) + '">' + (rlArm === 'del:' + e.id ? 'Confirmer ?' : (e.base ? 'Masquer' : 'Supprimer')) + '</button>';
}
h += '</div>';
}
return h + '</div></details>';
}
function rlFillList(pre) {
var host = $('rlList_' + pre);
if (!host) return;
var mj = pre === 'm', st = rlSt[pre], list = rlVisible(mj), words = rlQn(st.q).split(/\s+/).filter(Boolean);
var sel = $('rlCat_' + pre);
if (sel) {
var cats = rlCats(list), cur = st.cat;
if (cur && cats.indexOf(cur) < 0) { cur = st.cat = ''; }
sel.innerHTML = '<option value="">Toutes les catégories (' + list.length + ')</option>' + cats.map(function (c) {
var n = list.filter(function (e) { return e.c === c; }).length;
return '<option value="' + esc(c) + '"' + (c === cur ? ' selected' : '') + '>' + esc(c) + ' (' + n + ')</option>';
}).join('');
}
var f = list.filter(function (e) {
if (st.cat && e.c !== st.cat) return false;
if (!words.length) return true;
var hay = rlQn(e.c + ' ' + e.t + ' ' + e.x);
return words.every(function (w) { return hay.indexOf(w) >= 0; });
});
if (!f.length) { host.innerHTML = '<p class="muted">Aucune règle ne correspond.</p>'; return; }
var fo = words.length > 0 && f.length <= 12, h = '', cur2 = null;
f.forEach(function (e) {
if (e.c !== cur2) { if (cur2 !== null) h += '</section>'; cur2 = e.c; h += '<section class="rl-cat"><h3>' + esc(e.c) + '</h3>'; }
h += rlEntryHTML(e, mj, fo);
});
host.innerHTML = h + '</section>';
}
function rlHrHTML() {
return RL_HRD.map(function (r) {
return '<label class="rl-hri"><input type="checkbox" data-rl="hr:' + r[0] + '"' + (rlOn(r[0]) ? ' checked' : '') + '><span><b>' + esc(r[1]) + '</b> — ' + esc(r[2]) + '</span></label>';
}).join('');
}
function rlEdHTML() {
if (!rlEd) return '';
var cats = rlCats(rlAll());
return '<section class="box rl-ed"><h2>' + (rlEd.id ? 'Modifier la règle' : 'Nouvelle règle') + '</h2>' +
'<div class="rl-row"><label>Catégorie<input type="text" id="rlEc" list="rlCl" maxlength="40" value="' + esc(rlEd.c) + '"></label><datalist id="rlCl">' + cats.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' +
'<label class="grow">Titre<input type="text" id="rlEt" maxlength="120" value="' + esc(rlEd.t) + '"></label></div>' +
'<label>Texte<textarea id="rlEx" rows="12" maxlength="20000">' + esc(rlEd.x) + '</textarea></label>' +
'<p class="muted sm">Mise en forme : « ## Titre » pour un sous-titre, « • » en début de ligne pour une puce, « | a | b | » pour un tableau (la première ligne est l’en-tête).</p>' +
'<label class="rl-hri"><input type="checkbox" id="rlEm"' + (rlEd.mj ? ' checked' : '') + '><span>Réservé au MJ (non visible par les joueuses)</span></label>' +
'<div class="rl-btns"><button type="button" class="btn primary" data-rl="save">Enregistrer</button><button type="button" class="btn" data-rl="cancel">Annuler</button></div></section>';
}
function rlStats() {
var all = rlAll(), mod = all.filter(function (e) { return e.mod; }).length, hid = all.filter(function (e) { return e.hide; }).length, add = all.filter(function (e) { return !e.base; }).length;
return all.length + ' règles · ' + mod + ' modifiée' + (mod > 1 ? 's' : '') + ' · ' + hid + ' masquée' + (hid > 1 ? 's' : '') + ' · ' + add + ' ajoutée' + (add > 1 ? 's' : '');
}
function rlMount(pre) {
var host = $(pre === 'm' ? 'rlMain' : 'rlOvBody');
if (!host) return;
var mj = pre === 'm';
host.innerHTML = '<div class="rl-bar"><input type="search" class="rl-q" data-pre="' + pre + '" placeholder="Chercher une règle (couvert, Esquive, agrippé, dons…)" aria-label="Chercher une règle" value="' + esc(rlSt[pre].q) + '">' +
'<select class="rl-cs" id="rlCat_' + pre + '" data-pre="' + pre + '" aria-label="Catégorie"></select>' +
(mj ? '<button type="button" class="btn primary" data-rl="new">+ Ajouter une règle</button>' : '') + '</div>' +
(mj ? '<div id="rlEd"></div><details class="box rl-hr" id="rlHr"><summary><h2 style="display:inline">Règles de table automatiques</h2></summary><div id="rlHrBox"></div></details>' +
'<div class="rl-tools"><span class="muted sm" id="rlStat"></span><label class="rl-hri"><input type="checkbox" data-rl="showhid"' + (rlShowHid ? ' checked' : '') + '><span>Afficher les règles masquées</span></label>' +
'<button type="button" class="btn sm" data-rl="restore" id="rlRestore">Restaurer les règles de base</button><span class="muted sm" id="rlMsg" aria-live="polite"></span></div>' : '') +
'<div id="rlList_' + pre + '"></div>';
rlMounted[pre] = true;
if (mj && $('rlEd')) $('rlEd').innerHTML = rlEdHTML();
rlRefresh();
}
function rlRefresh() {
['m', 'p'].forEach(function (pre) {
if (!rlMounted[pre]) return;
var host = $(pre === 'm' ? 'rlMain' : 'rlOvBody');
if (!host || !host.querySelector('.rl-bar')) return;
rlFillList(pre);
});
if (rlMounted.m && $('rlHrBox')) {
$('rlHrBox').innerHTML = rlHrHTML();
$('rlStat').textContent = rlStats();
$('rlMsg').textContent = rlMsg;
var rb = $('rlRestore'); if (rb) { rb.textContent = rlArm === 'restore' ? 'Confirmer la restauration ?' : 'Restaurer les règles de base'; rb.classList.toggle('armed', rlArm === 'restore'); }
}
}
function rlConfirm(key) {
if (rlArm === key) { rlArm = ''; clearTimeout(rlArmT); return true; }
rlArm = key; clearTimeout(rlArmT);
rlArmT = setTimeout(function () { rlArm = ''; rlRefresh(); }, 3500);
rlRefresh();
return false;
}
function rlEntryById(id) { var a = rlAll(), r = null; a.forEach(function (e) { if (e.id === id) r = e; }); return r; }
function rlAction(a, id, el) {
var e;
if (a === 'new') { rlEd = { id: '', c: rlSt.m.cat || 'Règles maison', t: '', x: '', mj: 0 }; }
else if (a === 'edit') { e = rlEntryById(id); if (!e) return; rlEd = { id: id, c: e.c, t: e.t, x: e.x, mj: e.mj }; }
else if (a === 'cancel') { rlEd = null; }
else if (a === 'save') {
var c = String($('rlEc').value || '').trim().slice(0, 40), t = String($('rlEt').value || '').trim().slice(0, 120), x = String($('rlEx').value || '').replace(/\s+$/, ''), m = $('rlEm').checked ? 1 : 0;
if (!t || !x) { rlMsg = 'Il faut un titre et un texte.'; rlRefresh(); return; }
if (!c) c = 'Règles maison';
var nid = rlEd.id || ('u' + uid() + uid()), old = rlDocs[nid], bi = rlBaseIx[nid];
if (bi != null && RL_BASE[bi].c === c && RL_BASE[bi].t === t && RL_BASE[bi].x === x && m === (RL_MJ[c] ? 1 : 0)) {
if (old && old.hide) rlSet(nid, { c: '', t: '', x: '', hide: 1, mj: -1 }); else rlRemove(nid);
} else rlSet(nid, { c: c, t: t, x: x, hide: old && old.hide ? 1 : 0, mj: m });
rlOpen[nid] = 1; rlEd = null; rlMsg = 'Règle enregistrée.';
}
else if (a === 'del') {
if (!rlConfirm('del:' + id)) return;
e = rlEntryById(id); if (!e) return;
if (e.base) { var od = rlDocs[id] || { c: '', t: '', x: '', mj: -1 }; od.hide = 1; rlSet(id, od); rlMsg = 'Règle masquée (réaffichable).'; }
else { rlRemove(id); rlMsg = 'Règle supprimée.'; }
}
else if (a === 'show') { var o2 = rlDocs[id]; if (o2) { if (o2.t && o2.x) { o2.hide = 0; rlSet(id, o2); } else rlRemove(id); } }
else if (a === 'orig') { rlRemove(id); rlMsg = 'Règle d’origine rétablie.'; }
else if (a === 'showhid') { rlShowHid = !!el.checked; }
else if (a === 'restore') {
if (!rlConfirm('restore')) return;
Object.keys(rlDocs).forEach(function (k) { if (rlBaseIx[k] != null) rlRemove(k); });
rlMsg = 'Règles de base restaurées (tes règles ajoutées sont conservées).';
}
else if (a === 'hr') { rlSetHR(id, !!el.checked); return; }
else if (a === 'ov') { $('rlOv').hidden = false; rlSt.p.q = rlSt.p.q || ''; rlMount('p'); return; }
else if (a === 'ovx') { $('rlOv').hidden = true; return; }
if ($('rlEd')) $('rlEd').innerHTML = rlEdHTML();
rlRefresh();
if (rlEd && $('rlEd')) { var ti = $('rlEt'); if (ti) { ti.focus(); $('rlEd').scrollIntoView({ block: 'nearest' }); } }
}
/* signature pour l'index de la recherche : change à chaque modification des règles */
function rlVersion() {
return rcRev.rl + '#' + Object.keys(rlDocs).map(function (k) { var d = rlDocs[k]; return k + (d.hide ? 'h' : '') + (d.mj > 0 ? 'm' : '') + String(d.t || '').length + '.' + String(d.x || '').length; }).join(',');
}
function rlOuvrir(id, mj) {
var r = rlEntryById(id);
if (!r) return;
rlOpen[id] = 1;
if (mj) { rlSt.m.q = r.t; rlSt.m.cat = ''; setView('rules'); }
else { rlSt.p.q = r.t; rlSt.p.cat = ''; rlAction('ov', '', null); }
}
function bind(dep) {
$ = dep.$; esc = dep.esc; int = dep.int; uid = dep.uid; setView = dep.setView; RL_BASE = dep.base;
RL_BASE.forEach(function (b, i) { rlBaseIx[b.id] = i; });
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-rl]') : null;
if (b) { var k = String(b.dataset.rl), ix = k.indexOf(':'); rlAction(ix < 0 ? k : k.slice(0, ix), ix < 0 ? '' : k.slice(ix + 1), b); return; }
if (ev.target && ev.target.id === 'rlOv') $('rlOv').hidden = true;
});
document.addEventListener('input', function (ev) {
var t = ev.target;
if (t && t.classList && t.classList.contains('rl-q')) { rlSt[t.dataset.pre].q = t.value; rlFillList(t.dataset.pre); }
});
document.addEventListener('change', function (ev) {
var t = ev.target;
if (t && t.classList && t.classList.contains('rl-cs')) { rlSt[t.dataset.pre].cat = t.value; rlFillList(t.dataset.pre); }
});
document.addEventListener('toggle', function (ev) {
var d = ev.target;
if (d && d.classList && d.classList.contains('rl-e')) rlOpen[d.dataset.id] = d.open ? 1 : 0;
}, true);
document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && $('rlOv') && !$('rlOv').hidden) $('rlOv').hidden = true; });
$('pvRulesBtn').addEventListener('click', function () { rlAction('ov', '', null); });
$('rlOvX').addEventListener('click', function () { $('rlOv').hidden = true; });
}

root.tylRegles = { bind: bind, attach: rlInit, localLoad: rlLocalLoad, mount: rlMount, on: rlOn, list: rlAll, version: rlVersion, open: rlOuvrir };
})(window);
