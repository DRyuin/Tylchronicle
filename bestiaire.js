/* bestiaire.js : le bestiaire du MJ (panneau « Bestiaire », recherche, filtres, tags, fiche d'un monstre, créatures créées par le MJ). ES5.
   Sorti d'app.js sans réécriture. Branché par app.js avec tylBestiaire.bind({ $, esc, int, uid, fold, crNum, PAGE, PENCIL, ROLE_TAGS, lib, campOf, defType,
   libById, libSave, editEntry, addCreatures, hideTip }) : la bibliothèque (lib) change en cours de route, elle est lue par une fonction.
   Après bind : liste() (créatures de data.js et du MJ), map (par identifiant) et types (mêmes objets du début à la fin), sync() (créatures du MJ),
   construire() (panneau), fiche(r), notes(r) (texte pour la bulle), chercher(nom). */
(function (root) {
'use strict';

var bMap = {}, bTypes = [];
var api = { map: bMap, types: bTypes };

api.bind = function (o) {
var $ = o.$, esc = o.esc, int = o.int, uid = o.uid, fold = o.fold, crNum = o.crNum, PAGE = o.PAGE, PENCIL = o.PENCIL, ROLE_TAGS = o.ROLE_TAGS, lib = o.lib, campOf = o.campOf, defType = o.defType;
var libById = o.libById, libSave = o.libSave, editEntry = o.editEntry, addCreatures = o.addCreatures, hideTip = o.hideTip;
var BEST = root.TD.BEST;
var BZ = ['TP', 'P', 'M', 'G', 'TG', 'Gig'];
var BZN = { TP: 'Très petite', P: 'Petite', M: 'Moyenne', G: 'Grande', TG: 'Très grande', Gig: 'Gigantesque' };
var BCATS = ['Monstres', 'Animaux', 'PNJ'];
var BSORT = [['n', 'Nom'], ['f', 'FP (niveau de menace)'], ['h', 'Points de vie'], ['c', 'Classe d\'armure'], ['t', 'Type'], ['z', 'Taille']];
var BF_LS = 'tylchronicle-bf-v1';
var bf = { q: '', cat: '', types: [], tags: [], z: '', fmin: '', fmax: '', leg: false, sort: 'n', dir: 1 };
var bShown = PAGE;
var BASE = BEST.slice(), customSig = '';
BEST.forEach(function (r) {
r.fn = crNum(r.f); r.sn = fold(r.n + ' ' + r.e); bMap[r.i] = r;
if (bTypes.indexOf(r.t) < 0) bTypes.push(r.t);
});
bTypes.sort(function (a, b) { return a.localeCompare(b, 'fr'); });
function monSheetHTML(r) {
var d = r.d, ab = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'];
function ln(l, v) { return v ? '<p class="mline"><b>' + l + '</b> ' + esc(v) + '</p>' : ''; }
function sec(title, arr) {
if (!arr || !arr.length) return '';
return (title ? '<h4>' + title + '</h4>' : '') + arr.map(function (x) {
return x[0] ? '<p class="mt"><b><i>' + esc(x[0]) + (x[1] ? '.' : '') + '</i></b>' + (x[1] ? ' ' + esc(x[1]) : '') + '</p>' : '<p class="mt">' + esc(x[1]) + '</p>';
}).join('');
}
var h = '<h3>' + esc(r.n) + (r.l ? ' <span class="leg" title="Légendaire">★</span>' : '') + '</h3><p class="mtype">' + esc(d.ty) + '</p>' +
ln('Classe d\'armure', d.ca) + ln('Points de vie', d.hd) + ln('Vitesse', r.v) +
'<div class="mab">' + ab.map(function (a, i) { var s = d.st[i], m = Math.floor((s - 10) / 2); return '<div><span>' + a + '</span><b>' + s + ' (' + (m >= 0 ? '+' : '−') + Math.abs(m) + ')</b></div>'; }).join('') + '</div>' +
ln('Jets de sauvegarde', d.sv) + ln('Compétences', d.sk) + ln('Vulnérabilités', d.vu) + ln('Résistances', d.re) + ln('Immunités aux dégâts', d.im) + ln('Immunités aux états', d.ci) +
ln('Sens', d.se) + ln('Langues', d.la) + ln('Puissance', d.px + (d.pb ? ' · maîtrise ' + d.pb : ''));
if (d.x) h += '<p class="mnote">Détail des capacités non disponible pour cette créature (contenu non libre) : seuls les noms sont listés.' + (r.a ? ' Attaques connues : ' + esc(r.a.split(' | ')[0].split(' · ').join(' · ')) : '') + '</p>';
h += sec('', d.tr) + sec('Actions', d.ac_) + sec('Actions bonus', d.bo) + sec('Réactions', d.rx) + sec('Actions légendaires', d.lg) + sec('Actions mythiques', d.my);
return h;
}
function openMonSheet(r) {
if (!r || !r.d) return;
var old = $('monOv'); if (old) old.remove();
var ov = document.createElement('div'); ov.id = 'monOv';
ov.innerHTML = '<div class="mbox" role="dialog" aria-label="Fiche de ' + esc(r.n) + '">' + monSheetHTML(r) + '<div class="mbtn"><button type="button" class="btn sm primary" data-m="add">+ Ajouter au combat</button><button type="button" class="btn sm" data-m="x">Fermer</button></div></div>';
document.body.appendChild(ov);
ov.addEventListener('click', function (e) {
var t = e.target, a = t && t.getAttribute && t.getAttribute('data-m');
if (t === ov || a === 'x') { ov.remove(); return; }
if (a === 'add') { addCreatures({ n: r.n, ac: r.c, hp: r.h, b: r.b == null ? 0 : r.b, libId: '', cid: r.i }, 'mj', 1, null); ov.remove(); }
});
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var o = $('monOv'); if (o) o.remove(); } });
function bNotes(r) {
if (r.custom) return 'FP ' + r.f + ' · ' + r.t + ' · ' + BZN[r.z] + ' · Création perso' + (r.notes ? '\n' + r.notes : '');
var l = ['FP ' + r.f + ' · ' + r.t + (r.s ? ' (' + r.s + ')' : '') + ' · ' + BZN[r.z] + (r.l ? ' · Légendaire' : '')];
if (r.v) l.push('Vitesse : ' + r.v);
if (r.a) {
var p = r.a.split(' | ');
if (p[0]) l.push(p[0].split(' · ').join('\n'));
if (p[1]) l.push('Capacités : ' + p[1]);
}
return l.join('\n');
}
function bLoad() {
try {
var x = JSON.parse(localStorage.getItem(BF_LS) || 'null');
if (!x) return;
if (typeof x.q === 'string') bf.q = x.q.slice(0, 60);
if (BCATS.indexOf(x.cat) >= 0) bf.cat = x.cat;
if (Array.isArray(x.types)) bf.types = x.types.filter(function (t) { return bTypes.indexOf(t) >= 0; });
if (Array.isArray(x.tags)) bf.tags = x.tags.filter(function (t) { return typeof t === 'string'; }).slice(0, 10);
if (BZ.indexOf(x.z) >= 0) bf.z = x.z;
if (x.fmin !== '' && !isNaN(+x.fmin)) bf.fmin = String(+x.fmin);
if (x.fmax !== '' && !isNaN(+x.fmax)) bf.fmax = String(+x.fmax);
bf.leg = !!x.leg;
if (BSORT.some(function (s) { return s[0] === x.sort; })) bf.sort = x.sort;
bf.dir = x.dir === -1 ? -1 : 1;
} catch (e) { /* filtres par défaut */ }
}
function bSave() { try { localStorage.setItem(BF_LS, JSON.stringify(bf)); } catch (e) { /* ignoré */ } }
function bMatch(r, skip) {
if (bf.q && r.sn.indexOf(fold(bf.q.trim())) < 0) return false;
if (skip !== 'cat' && bf.cat && r.k !== bf.cat) return false;
if (skip !== 'type' && bf.types.length && bf.types.indexOf(r.t) < 0) return false;
if (skip !== 'tag' && bf.tags.length && !bf.tags.every(function (t) { return (r.tg || []).indexOf(t) >= 0; })) return false;
if (bf.z && r.z !== bf.z) return false;
if (bf.fmin !== '' && r.fn < +bf.fmin) return false;
if (bf.fmax !== '' && r.fn > +bf.fmax) return false;
if (bf.leg && !r.l) return false;
return true;
}
function bCmp(a, b) {
var v = 0;
if (bf.sort === 'n') v = a.n.localeCompare(b.n, 'fr');
else if (bf.sort === 'f') v = a.fn - b.fn;
else if (bf.sort === 'h') v = a.h - b.h;
else if (bf.sort === 'c') v = a.c - b.c;
else if (bf.sort === 't') v = a.t.localeCompare(b.t, 'fr');
else if (bf.sort === 'z') v = BZ.indexOf(a.z) - BZ.indexOf(b.z);
return v * bf.dir || a.n.localeCompare(b.n, 'fr');
}
function bRow(r) {
return '<li class="brow" data-tip="b:' + esc(r.i) + '" data-bid="' + esc(r.i) + '">' +
'<div class="binfo"><span class="bname">' + esc(r.n) + (r.l ? ' <span class="leg" title="Légendaire">★</span>' : '') + (r.custom ? ' <span class="leg" title="Création perso">✎</span>' : '') + '</span>' +
'<span class="bmeta">FP ' + esc(r.f) + ' · CA ' + r.c + ' · PV ' + r.h + ' · ' + esc(r.t) + ' · ' + esc(r.z) + '</span></div>' +
(r.d ? '<button type="button" class="btn sm" data-bact="sheet" aria-label="Fiche de ' + esc(r.n) + '">Fiche</button>' : '') + '<button type="button" class="btn sm" data-bact="add" aria-label="Ajouter ' + esc(r.n) + ' au combat">+ Ajouter</button>' +
(r.custom ? '<button type="button" class="btn sm" data-bact="edit" title="Modifier" aria-label="Modifier ' + esc(r.n) + '">' + PENCIL + '</button>' : '<button type="button" class="btn sm" data-bact="keep" title="Garder dans ma bibliothèque" aria-label="Garder ' + esc(r.n) + ' dans la bibliothèque">☆</button>') + '</li>';
}
function renderBest() {
var res = BEST.filter(function (r) { return bMatch(r); }).sort(bCmp);
var cc = {}, tc = {}, allc = 0;
BEST.forEach(function (r) {
if (bMatch(r, 'cat')) { cc[r.k] = (cc[r.k] || 0) + 1; allc++; }
if (bMatch(r, 'type')) tc[r.t] = (tc[r.t] || 0) + 1;
});
var cb = $('bcat').children;
for (var i = 0; i < cb.length; i++) {
var k = cb[i].dataset.cat, n = k ? (cc[k] || 0) : allc;
cb[i].classList.toggle('on', bf.cat === k);
cb[i].setAttribute('aria-pressed', bf.cat === k ? 'true' : 'false');
cb[i].querySelector('.n').textContent = n;
}
var tb = $('btype').children;
for (var j = 0; j < tb.length; j++) {
var t = tb[j].dataset.type, on = bf.types.indexOf(t) >= 0, m = tc[t] || 0;
tb[j].classList.toggle('on', on);
tb[j].setAttribute('aria-pressed', on ? 'true' : 'false');
tb[j].querySelector('.n').textContent = m;
tb[j].hidden = !on && m === 0;
}
renderBTags();
$('bdir').textContent = bf.dir === 1 ? 'Croissant ↑' : 'Décroissant ↓';
$('bcount').textContent = '· ' + BEST.length;
$('bres').textContent = res.length + ' créature' + (res.length > 1 ? 's' : '') + ' sur ' + BEST.length;
$('blist').innerHTML = res.length ? res.slice(0, bShown).map(bRow).join('') : '<li class="hint">Aucune créature ne correspond. Élargis les filtres.</li>';
$('bmore').hidden = res.length <= bShown;
$('bmore').textContent = 'Afficher plus (' + (res.length - bShown) + ' restantes)';
hideTip();
}
function bChanged() { bShown = PAGE; bSave(); renderBest(); }
function buildBestUI() {
bLoad();
$('bs').value = bf.q;
$('bcat').innerHTML = ['<button type="button" class="chip" data-cat="">Toutes<span class="n"></span></button>'].concat(BCATS.map(function (c) {
return '<button type="button" class="chip" data-cat="' + c + '">' + c + '<span class="n"></span></button>';
})).join('');
$('btype').innerHTML = bTypes.map(function (t) {
return '<button type="button" class="chip" data-type="' + esc(t) + '">' + esc(t) + '<span class="n"></span></button>';
}).join('');
$('bz').innerHTML = '<option value="">Toutes</option>' + BZ.map(function (z) { return '<option value="' + z + '">' + BZN[z] + ' (' + z + ')</option>'; }).join('');
$('bz').value = bf.z;
$('bsort').innerHTML = BSORT.map(function (s) { return '<option value="' + s[0] + '">' + s[1] + '</option>'; }).join('');
$('bsort').value = bf.sort;
var cr = [['0', 0], ['1/8', 0.125], ['1/4', 0.25], ['1/2', 0.5]];
for (var n = 1; n <= 30; n++) cr.push([String(n), n]);
var opts = cr.map(function (x) { return '<option value="' + x[1] + '">' + x[0] + '</option>'; }).join('');
$('bfmin').innerHTML = '<option value="">Aucun</option>' + opts;
$('bfmax').innerHTML = '<option value="">Aucun</option>' + opts;
$('bfmin').value = bf.fmin; $('bfmax').value = bf.fmax;
$('bleg').checked = bf.leg;
renderBest();
}
$('bs').addEventListener('input', function () { bf.q = $('bs').value; bChanged(); });
$('bcat').addEventListener('click', function (e) {
var b = e.target.closest('[data-cat]');
if (!b) return;
bf.cat = b.dataset.cat; bChanged();
});
$('btype').addEventListener('click', function (e) {
var b = e.target.closest('[data-type]');
if (!b) return;
var i = bf.types.indexOf(b.dataset.type);
if (i >= 0) bf.types.splice(i, 1); else bf.types.push(b.dataset.type);
bChanged();
});
$('bz').addEventListener('change', function () { bf.z = $('bz').value; bChanged(); });
$('bsort').addEventListener('change', function () { bf.sort = $('bsort').value; bChanged(); });
$('bfmin').addEventListener('change', function () { bf.fmin = $('bfmin').value; bChanged(); });
$('bfmax').addEventListener('change', function () { bf.fmax = $('bfmax').value; bChanged(); });
$('bleg').addEventListener('change', function () { bf.leg = $('bleg').checked; bChanged(); });
$('bdir').addEventListener('click', function () { bf.dir = -bf.dir; bChanged(); });
$('bmore').addEventListener('click', function () { bShown += PAGE; renderBest(); });
$('breset').addEventListener('click', function () {
bf = { q: '', cat: '', types: [], tags: [], z: '', fmin: '', fmax: '', leg: false, sort: bf.sort, dir: bf.dir };
$('bs').value = ''; $('bz').value = ''; $('bfmin').value = ''; $('bfmax').value = ''; $('bleg').checked = false;
bChanged();
});
$('blist').addEventListener('click', function (e) {
var b = e.target.closest('[data-bact]');
var row = b && b.closest('[data-bid]');
var r = row && bMap[row.dataset.bid];
if (!r) return;
if (b.dataset.bact === 'sheet') { openMonSheet(r); return; }
if (b.dataset.bact === 'edit') {
var le = libById(r.lid);
if (le) editEntry(le);
} else if (b.dataset.bact === 'add') {
var q = Math.max(1, Math.min(20, int($('bq2').value, 1)));
addCreatures({ n: r.n, ac: r.c, hp: r.h, b: r.b == null ? 0 : r.b, libId: r.custom ? r.lid : '', cid: r.custom ? '' : r.i }, 'mj', q, null);
} else {
libSave({ id: uid(), kind: 'mj', name: r.n, ac: r.c, hp: r.h, b: r.b == null ? 0 : r.b, notes: bNotes(r), img: '' });
b.textContent = '✓'; b.disabled = true;
}
});
function syncCustomBest() {
if (typeof BASE === 'undefined') return;
var cust = lib().filter(function (e) { return e.kind === 'mj' && e.cat; });
var sig = JSON.stringify(cust.map(function (e) { return [e.id, e.name, e.ac, e.hp, e.b, e.cat, e.type, e.z, e.fp, e.notes, e.tags]; }));
if (sig === customSig) return;
customSig = sig;
Object.keys(bMap).forEach(function (k) { if (bMap[k].custom) delete bMap[k]; });
BEST = BASE.concat(cust.map(function (e) {
var r = { i: 'lib-' + e.id, n: e.name, e: '', t: e.type || defType(campOf(e)), s: '', z: e.z || 'M', f: e.fp || '0', c: e.ac, h: e.hp, b: e.b, l: 0, k: e.cat, v: '', a: '', o: 'Perso', custom: 1, lid: e.id, notes: e.notes, tg: e.tags || [] };
r.fn = crNum(r.f); if (isNaN(r.fn)) r.fn = 0;
r.sn = fold(r.n); bMap[r.i] = r; return r;
}));
renderBest();
}
function bTagList() {
var cnt = {};
BEST.forEach(function (r) { if (r.custom && bMatch(r, 'tag')) (r.tg || []).forEach(function (t) { if (ROLE_TAGS.indexOf(t) < 0) cnt[t] = (cnt[t] || 0) + 1; }); });
return cnt;
}
function renderBTags() {
var host = $('btags');
if (!host) return;
var cnt = bTagList(), names = Object.keys(cnt).sort(function (a, b) { return a.localeCompare(b, 'fr'); });
(bf.tags || []).forEach(function (t) { if (names.indexOf(t) < 0) names.push(t); });
host.hidden = !names.length;
host.innerHTML = names.length ? '<span class="sm muted">Tags :</span> ' + names.map(function (t) {
var on = (bf.tags || []).indexOf(t) >= 0;
return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-btag="' + esc(t) + '" aria-pressed="' + on + '">' + esc(t) + '<span class="n">' + (cnt[t] || 0) + '</span></button>';
}).join('') : '';
}
document.addEventListener('click', function (ev) {
var b = ev.target.closest ? ev.target.closest('[data-btag]') : null;
if (!b) return;
var t = b.dataset.btag, i = bf.tags.indexOf(t);
if (i >= 0) bf.tags.splice(i, 1); else bf.tags.push(t);
bChanged();
});

api.liste = function () { return BEST; };
api.sync = syncCustomBest;
api.construire = buildBestUI;
api.fiche = openMonSheet;
api.notes = bNotes;
api.chercher = function (n) { bf.q = n; $('bs').value = n; bChanged(); };
};

root.tylBestiaire = api;
})(window);
