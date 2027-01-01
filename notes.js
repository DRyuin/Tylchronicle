/* notes.js : notes des joueuses (ancienne vue « Histoire », onglet « Notes joueuses » de la campagne du MJ, pont de la nouvelle vue). ES5.
   Sorti d'app.js sans réécriture. Branché par app.js avec tylNotes.bind({ $, esc, int, myEntry, snapDoc, para, confirmed, armed, campagne, role, viewer, pid,
   syncState }) : ce qui change en cours de route (armed, role, viewer, pid, syncState) est lu par des fonctions.
   Entrées : attach(db) (base partagée) ou local() (sans base), puis mes, categories, noter, effacer (nouvelle vue), count, nouvelles, mjHTML (campagne),
   toutes, restaurer (sauvegarde), rendre (render()). noter rend { id, fin } ; fin n'est jamais rejetée : '' si l'écriture est confirmée, sinon la raison. */
(function (root) {
'use strict';

var $, esc, int, myEntry, snapDoc, para, confirmed, armed, campagne, role, viewer, pid, syncState;
var NOTE_CATS = ['Quête', 'PNJ', 'Lieu', 'Objet', 'Indice', 'Perso', 'Autre'], NOTES_LS = 'tylchronicle-notes-v1';
var notes = [], notesCol = null, nt = { q: '', cat: '', form: null, open: {}, built: false }, ntMj = { q: '', who: '', open: {} };
function nNorm(s) { var t = String(s || ''); try { t = t.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) { /* ignoré */ } return t.toLowerCase(); }
function nWhen(ts) { try { var d = new Date(int(ts, 0)); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
function nMine(n) { return viewer() ? n.who === viewer() : (!n.who && n.pid === pid()); }
function nMatch(n, q) { if (!q) return true; var hay = nNorm((n.title || '') + ' ' + (n.text || '') + ' ' + (n.cat || '') + ' ' + (n.pname || '')); return nNorm(q).split(/\s+/).filter(Boolean).every(function (w) { return hay.indexOf(w) >= 0; }); }
function nSorted(list) { return list.slice().sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || int(b.upd, 0) - int(a.upd, 0); }); }
var NSEEN_LS = 'tylchronicle-notes-seen', ntSeen = 0;
function nIsNew(n) { return int(n.upd, 0) > ntSeen; }
function nNewCount() { return notes.filter(nIsNew).length; }
function nPersist() { try { localStorage.setItem(NOTES_LS, JSON.stringify(notes)); } catch (e) { /* ignoré */ } }
function nItems(who) { return notes.filter(function (n) { return (n.who || '') === who; }).map(function (n) { var o = {}; ['id', 'title', 'text', 'cat', 'pin', 'at', 'upd', 'pid', 'pname', 'reply', 'rat'].forEach(function (k) { if (n[k] !== undefined && n[k] !== '') o[k] = n[k]; }); return o; }); }
/* rend une promesse jamais rejetée : '' si l'écriture est confirmée, sinon la raison (l'ancienne vue l'ignore) */
function nPush(who) {
var echec = function () { var m = 'Enregistrement impossible, réessaie.'; nMsg(m); return m; };
if (!notesCol || !who) { nPersist(); return Promise.resolve(syncState() === 'local' ? '' : 'Connexion à la base indisponible.'); }
var items = nItems(who), pn = '';
items.forEach(function (i) { if (i.pname) pn = i.pname; });
var data = { pname: pn, items: items, upd: Date.now() };
if (JSON.stringify(data).length > 240000) { var trop = 'Trop de texte dans tes notes : supprime les plus anciennes.'; nMsg(trop); return Promise.resolve(trop); }
try { var p = notesCol.doc(who).set(data); return Promise.resolve(p).then(function () { return ''; }, echec); } catch (e) { return Promise.resolve(echec()); }
}
function nSave(n, keepUpd) {
if (!keepUpd) n.upd = Date.now();
var found = false;
for (var i = 0; i < notes.length; i++) if (notes[i].id === n.id) { notes[i] = n; found = true; }
if (!found) notes.push(n);
return nPush(n.who || '');
}
function nMsg(t) { nt.msg = t; renderPvNotes(); }
function nDelete(id) {
var n = notes.filter(function (x) { return x.id === id; })[0];
notes = notes.filter(function (x) { return x.id !== id; });
if (n) nPush(n.who || '');
}
function nApply(snap) {
var out = [];
snap.docs.forEach(function (ds) {
var d = snapDoc(ds);
if (Array.isArray(d.items)) d.items.forEach(function (it) { var n = Object.assign({}, it); n.who = d.id; if (!n.pname) n.pname = d.pname || ''; out.push(n); });
});
notes = out; renderPvNotes(); renderMjNotesList(); if (role() !== 'joueur') campagne();
}
function nNoteHTML(n, mj) {
var open = mj ? (!!ntMj.q || !!ntMj.open[n.id]) : (nt.open[n.id] || !!nt.q);
var arm = 'ndel:' + n.id;
return '<details class="pnote" data-nid="' + esc(n.id) + '"' + (open ? ' open' : '') + '><summary>' + (n.pin ? '📌 ' : '') + (mj && nIsNew(n) ? '<span class="pnnew">nouveau</span> ' : '') + (n.reply ? '💬 ' : '') + '<b>' + esc(n.title || 'Sans titre') + '</b> <span class="pncat">' + esc(n.cat || 'Autre') + '</span> <span class="hint">' + (mj ? esc(n.pname || 'Joueuse') + ' · ' : '') + esc(nWhen(n.upd)) + '</span></summary>' +
'<div class="cpjr">' + (n.text ? para(n.text) : '<p class="hint">Note vide.</p>') + '</div>' +
(n.reply ? '<div class="pnreply"><b>Réponse du MJ</b> <span class="hint">' + esc(nWhen(n.rat)) + '</span>' + para(n.reply) + '</div>' : '') +
(mj ? '<label class="wzf">' + (n.reply ? 'Modifier ma réponse' : 'Répondre à ' + esc(n.pname || 'la joueuse')) + '<textarea rows="2" data-nrep="' + esc(n.id) + '">' + esc(n.reply || '') + '</textarea></label><div class="btnrow"><button type="button" class="btn sm primary" data-nt="rep" data-v="' + esc(n.id) + '">Envoyer la réponse</button><button type="button" class="btn sm danger' + (armed() === arm ? ' armed' : '') + '" data-nt="mjdel" data-v="' + esc(n.id) + '">' + (armed() === arm ? 'Confirmer ?' : 'Supprimer') + '</button></div>' : '<div class="btnrow"><button type="button" class="btn sm" data-nt="edit" data-v="' + esc(n.id) + '">Modifier</button><button type="button" class="btn sm" data-nt="pin" data-v="' + esc(n.id) + '">' + (n.pin ? 'Désépingler' : 'Épingler') + '</button><button type="button" class="btn sm danger' + (armed() === arm ? ' armed' : '') + '" data-nt="del" data-v="' + esc(n.id) + '">' + (armed() === arm ? 'Confirmer ?' : 'Supprimer') + '</button></div>') + '</details>';
}
function renderPvNotes() {
var box = $('pvNotes');
if (!box) return;
if (!nt.built) {
nt.built = true;
box.innerHTML = '<div class="rowf"><input type="search" id="pnq" placeholder="Chercher dans mes notes" aria-label="Chercher dans mes notes"><select id="pnc" aria-label="Catégorie"><option value="">Toutes</option>' + NOTE_CATS.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select><button type="button" class="btn sm primary" data-nt="new">+ Nouvelle note</button></div><p class="hint err" id="pnMsg" hidden></p><div id="pnForm"></div><p class="hint" id="pnCount"></p><div class="pnotes" id="pnList"></div><p class="hint">Tes notes sont enregistrées en ligne. Le MJ peut les lire.</p>';
}
var m = $('pnMsg'); if (m) { m.textContent = nt.msg || ''; m.hidden = !nt.msg; }
var mine = nSorted(notes.filter(nMine)), list = mine.filter(function (n) { return (!nt.cat || n.cat === nt.cat) && nMatch(n, nt.q); });
$('pnCount').textContent = mine.length ? (list.length === mine.length ? mine.length + ' note(s)' : list.length + ' sur ' + mine.length + ' note(s)') : '';
$('pnList').innerHTML = list.length ? list.map(function (n) { return nNoteHTML(n, false); }).join('') : '<p class="hint">' + (mine.length ? 'Aucune note ne correspond.' : 'Aucune note pour l\'instant. Clique sur « + Nouvelle note ».') + '</p>';
}
function nFormHTML() {
var f = nt.form, el = $('pnForm');
if (!el) return;
if (!f) { el.innerHTML = ''; return; }
el.innerHTML = '<div class="pnform"><label class="wzf">Titre<input type="text" id="pnT" value="' + esc(f.title) + '" placeholder="Ex. : Le marchand de Fendralis"></label><label class="wzf">Catégorie<select id="pnFc">' + NOTE_CATS.map(function (c) { return '<option' + (c === f.cat ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label><label class="wzf">Note<textarea id="pnX" rows="6" placeholder="Ce que tu veux retenir…">' + esc(f.text) + '</textarea></label><div class="btnrow"><button type="button" class="btn primary" data-nt="save">Enregistrer</button><button type="button" class="btn" data-nt="cancel">Annuler</button></div></div>';
}
function nNew(n) {
nt.form = n ? { id: n.id, title: n.title || '', cat: n.cat || 'Autre', text: n.text || '' } : { id: '', title: '', cat: 'Quête', text: '' };
var b = $('pvNotesBox'); if (b) b.open = true;
nFormHTML();
try { $('pnT').focus(); } catch (e) { /* ignoré */ }
}
function nAct(a, v) {
if (a === 'new') nNew(null);
else if (a === 'cancel') { nt.form = null; nFormHTML(); }
else if (a === 'edit') { var n = notes.filter(function (x) { return x.id === v; })[0]; if (n) nNew(n); }
else if (a === 'pin') { var p = notes.filter(function (x) { return x.id === v; })[0]; if (p) { var c = Object.assign({}, p, { pin: !p.pin }); nSave(c); renderPvNotes(); } }
else if (a === 'del') { if (!confirmed('ndel:' + v)) return; nDelete(v); renderPvNotes(); }
else if (a === 'save') {
var f = nt.form; if (!f) return;
f.title = ($('pnT') || {}).value || ''; f.text = ($('pnX') || {}).value || ''; f.cat = ($('pnFc') || {}).value || 'Autre';
if (!f.title.trim() && !f.text.trim()) { nMsg('Écris au moins un titre ou un texte.'); return; }
var old = f.id ? notes.filter(function (x) { return x.id === f.id; })[0] : null, e = myEntry();
var rec = Object.assign({}, old || {}, { id: f.id || ('n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)), who: viewer() || '', pname: (e && e.name) || (old && old.pname) || 'Joueuse', pid: pid() || '', title: f.title.trim() || 'Sans titre', text: f.text, cat: f.cat, pin: !!(old && old.pin), at: (old && old.at) || Date.now() });
nt.msg = ''; nSave(rec); nt.form = null; nFormHTML(); renderPvNotes();
}
}
function mjNotesAuthors() {
var m = {};
notes.forEach(function (n) { var k = n.who || n.pid || n.pname || '?'; if (!m[k]) m[k] = { k: k, name: n.pname || 'Joueuse', n: 0 }; m[k].n++; if (n.pname) m[k].name = n.pname; });
return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'fr'); });
}
function mjNotesListHTML() {
var list = notes.filter(function (n) { return (!ntMj.who || (n.who || n.pid || n.pname || '?') === ntMj.who) && nMatch(n, ntMj.q); }).sort(function (a, b) { return int(b.upd, 0) - int(a.upd, 0); });
return '<p class="hint' + (list.length === notes.length ? ' cp-double' : '') + '">' + list.length + ' note(s)' + (list.length !== notes.length ? ' sur ' + notes.length : '') + '</p>' + (list.length ? '<div class="pnotes">' + list.map(function (n) { return nNoteHTML(n, true); }).join('') + '</div>' : '<p class="hint">Aucune note.</p>');
}
function renderMjNotesList() { var el = $('mjNotesList'); if (!el || role() === 'joueur') return; var a = document.activeElement; if (a && a.tagName === 'TEXTAREA' && el.contains(a)) return; el.innerHTML = mjNotesListHTML(); }
function cpNotesHTML() {
var au = mjNotesAuthors();
return '<section class="panel"><div class="pbody"><h2 class="cph">Notes des joueuses</h2><p class="hint">Les notes arrivent ici en direct. Les joueuses ne savent pas quand tu les lis. Tu peux répondre (elles voient « Réponse du MJ ») ou supprimer une note.</p>' +
'<div class="btnrow"><button type="button" class="btn sm" data-nt="mjseen">Tout marquer comme lu' + (nNewCount() ? ' (' + nNewCount() + ' nouvelle(s))' : '') + '</button></div>' +
'<div class="rowf"><input type="search" id="mjnq" value="' + esc(ntMj.q) + '" placeholder="Chercher dans toutes les notes" aria-label="Chercher dans toutes les notes"></div>' +
'<div class="chips"><button type="button" class="chip' + (ntMj.who ? '' : ' on') + '" data-nt="mjwho" data-v="">Toutes (' + notes.length + ')</button>' + au.map(function (a) { return '<button type="button" class="chip' + (ntMj.who === a.k ? ' on' : '') + '" data-nt="mjwho" data-v="' + esc(a.k) + '">' + esc(a.name) + ' (' + a.n + ')</button>'; }).join('') + '</div>' +
'<div id="mjNotesList">' + mjNotesListHTML() + '</div></div></section>';
}

function attach(db) {
try { notesCol = db.collection('notes'); notesCol.onSnapshot(nApply, function () { notesCol = null; }); } catch (e) { notesCol = null; }
}
function local() {
try { var rn = localStorage.getItem(NOTES_LS); notes = rn ? JSON.parse(rn) : []; } catch (e) { notes = []; }
}
/* restauration d'une sauvegarde : rend le nombre de notes réécrites (0 sans base) */
function restaurer(list) {
function obj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
var total = 0;
if (notesCol) {
var by = {}; list.forEach(function (n) { if (obj(n) && n.id && n.who) { (by[n.who] = by[n.who] || []).push(n); } });
Object.keys(by).forEach(function (who) { var cur = notes.filter(function (x) { return x.who === who; }), ids = {}; by[who].forEach(function (n) { ids[n.id] = 1; }); cur.forEach(function (x) { if (!ids[x.id]) by[who].push(x); }); by[who].forEach(function (n) { n.who = who; var i = notes.map(function (x) { return x.id; }).indexOf(n.id); if (i >= 0) notes[i] = n; else notes.push(n); }); nPush(who); total += by[who].length; });
}
return total;
}
function noter(titre, texte, cat, e, id) {
id = id || 'n' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
var rec = { id: id, who: viewer() || '', pname: e.name, pid: pid() || '', title: titre, text: texte, cat: cat, pin: false, at: Date.now() };
var p = nSave(rec); renderPvNotes();
/* refusée : on la retire de la liste, sinon un envoi suivant la ferait réapparaître */
return { id: id, fin: p.then(function (m) { if (m && notes.indexOf(rec) >= 0) { notes.splice(notes.indexOf(rec), 1); renderPvNotes(); } return m; }) };
}

function bind(o) {
$ = o.$; esc = o.esc; int = o.int; myEntry = o.myEntry; snapDoc = o.snapDoc; para = o.para; confirmed = o.confirmed; armed = o.armed; campagne = o.campagne;
role = o.role; viewer = o.viewer; pid = o.pid; syncState = o.syncState;
try { ntSeen = int(localStorage.getItem(NSEEN_LS), 0); } catch (e) { ntSeen = 0; }
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-nt]') : null;
if (!b) return;
var a = b.getAttribute('data-nt'), v = b.getAttribute('data-v');
if (a === 'mjwho') { ntMj.who = v || ''; campagne(); return; }
if (a === 'mjseen') { ntSeen = Date.now(); try { localStorage.setItem(NSEEN_LS, String(ntSeen)); } catch (e) { /* ignoré */ } campagne(); return; }
if (a === 'rep' && role() !== 'joueur') {
var ta = document.querySelector('[data-nrep="' + v.replace(/"/g, '') + '"]'), nn = notes.filter(function (x) { return x.id === v; })[0];
if (ta && nn) { var c = Object.assign({}, nn, { reply: ta.value.trim(), rat: Date.now() }); if (!c.reply) { delete c.reply; delete c.rat; } nSave(c, true); renderMjNotesList(); }
return;
}
if (a === 'mjdel' && role() !== 'joueur') { if (!confirmed('ndel:' + v)) return; nDelete(v); renderMjNotesList(); campagne(); return; }
nAct(a, v);
});
document.addEventListener('input', function (ev) {
var t = ev.target;
if (!t || !t.id) return;
if (t.id === 'pnq') { nt.q = t.value; renderPvNotes(); }
else if (t.id === 'mjnq') { ntMj.q = t.value; renderMjNotesList(); }
});
document.addEventListener('change', function (ev) { var t = ev.target; if (t && t.id === 'pnc') { nt.cat = t.value; renderPvNotes(); } });
document.addEventListener('toggle', function (ev) { var t = ev.target; if (t && t.classList && t.classList.contains('pnote') && t.getAttribute('data-nid') && true) { if (role() === 'joueur') nt.open[t.getAttribute('data-nid')] = t.open; else ntMj.open[t.getAttribute('data-nid')] = t.open; } }, true);
}

root.tylNotes = { bind: bind, attach: attach, local: local, rendre: renderPvNotes, noter: noter, effacer: nDelete, mjHTML: cpNotesHTML, restaurer: restaurer,
mes: function () { return nSorted(notes.filter(nMine)); }, categories: function () { return NOTE_CATS; },
count: function () { return notes.length; }, nouvelles: nNewCount, toutes: function () { return JSON.parse(JSON.stringify(notes)); } };
})(window);
