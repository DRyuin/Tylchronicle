/* objets.js : objets magiques (catalogue du MJ, « Donner à… », objets donnés, informations masquées, charges) et « Mes objets magiques » des joueuses. ES5.
   Sorti d'app.js sans réécriture. Branché par app.js avec tylObjets.bind({ $, esc, int, uid, fold, libById, hasTag, logLine, uxToast, snAuto, asgOf,
   libSave, items, lib, libCol, actCol, role, myViewer, pv }) : ce qui change en cours de route (items, lib, libCol, actCol, role, myViewer, pv) est lu
   par des fonctions. Secrets du MJ : aucune donnée n'est posée sur window ; bind ne répond qu'une fois et rend l'interface à app.js seul.
   Entrées : tylObjets.attach(db) (base partagée), puis l'objet rendu par bind : local() (sans base), prot (textes protégés), sale (Bibliothèque changée),
   act (demande d'harmonisation), rendre (Mes objets), chSync et charges (repos), pont et recherche (le reste). */
(function (root) {
'use strict';

var $, esc, int, uid, fold, libById, hasTag, logLine, uxToast, snAuto, asgOf, libSave, items, lib, libCol, actCol, role, myViewer, pv;
var MI = root.TD.MI, branche = false;

var MIR = { 'courant': 'Courant', 'peu courant': 'Peu courant', 'rare': 'Rare', 'très rare': 'Très rare', 'légendaire': 'Légendaire', 'artefact': 'Artefact' };
var MIR_K = Object.keys(MIR); MIR['?'] = 'Rareté non précisée';
var MIT = { 'Objet merveilleux': '✨', 'Arme': '⚔️', 'Armure': '🛡️', 'Anneau': '💍', 'Baguette': '🪄', 'Bâton': '🦯', 'Sceptre': '🔱', 'Potion': '🧪', 'Parchemin': '📜' };
var mif = { q: '', ty: '', ra: '', at: false, own: false, shown: 30, open: {}, ready: false, only: -1, rk: '' };
/* Objets perso (fiches « Objet » de la Bibliothèque, collection « items ») montrés dans ce panneau.
RÈGLE (à changer ici) : skip = catégories jamais montrées ; strict = catégories montrées seulement si
le nom, le bonus ou le texte contient « magique » ou +1/+2/+3 (ex. strict: ['Arme', 'Armure', 'Bouclier']). */
var MI_LIB_RULE = { skip: ['Outil', 'Équipement'], strict: [], kw: /magique|\+\s?[1-3](?![0-9])/i };
var MI_LIB_TY = { 'Objet magique': 'Objet merveilleux', 'Arme': 'Arme', 'Armure': 'Armure', 'Bouclier': 'Armure', 'Potion': 'Potion', 'Parchemin': 'Parchemin', 'Anneau': 'Anneau', 'Divers': 'Objet merveilleux', 'Outil': 'Objet merveilleux', 'Équipement': 'Objet merveilleux' };
var MI_LIB_RK = { 'Commun': 'courant', 'Peu commun': 'peu courant', 'Rare': 'rare', 'Très rare': 'très rare', 'Légendaire': 'légendaire', 'Artefact': 'artefact' };
var miLibC = { dirty: true, ref: null, list: [], all: [], byId: {}, byI: {}, idx: {}, next: 100000 }, miLibT = 0;
function miRc(mk) { return mk === '?' ? 'unk' : String(mk).replace(/ /g, '-'); }
function miLibOk(e) {
if (MI_LIB_RULE.skip.indexOf(e.icat) >= 0) return false;
if (MI_LIB_RULE.strict.indexOf(e.icat) >= 0) return MI_LIB_RULE.kw.test(e.name + ' ' + e.bonus + ' ' + e.desc);
return true;
}
function miLibTy(e) { if (e.icat === 'Baguette ou bâton') return /b[âa]ton/i.test(e.name) ? 'Bâton' : 'Baguette'; return MI_LIB_TY[e.icat] || 'Objet merveilleux'; }
function miLibText(e) {
var ps = String(e.desc || '').replace(/\r/g, '').split(/\n/).map(function (p) { return p.trim(); }).filter(function (p) { return p; }), ex = [];
if (e.bonus) ex.push('Bonus : ' + e.bonus);
if (e.dmg) ex.push('Dégâts : ' + e.dmg);
if (e.value) ex.push('Valeur : ' + e.value + (/po\b/i.test(e.value) ? '' : ' po'));
if (ex.length) ps.push(ex.join(' · '));
return ps.length ? ps.join('\n\n') : 'Pas de description.';
}
function miLib() {
if (!miLibC.dirty && miLibC.ref === items()) return miLibC.list;
var byId = {}, byI = {};
var list = items().map(function (e) {
var i = miLibC.idx[e.id]; if (i == null) i = miLibC.idx[e.id] = miLibC.next++;
var o = { n: e.name, ty: miLibTy(e), lc: e.icat, r: e.rraw, mk: MI_LIB_RK[e.rraw] || '?', a: e.attune ? 1 : 0, ah: '', x: miLibText(e), i: i, own: 1, lib: e.id, img: e.img || '', ok: miLibOk(e) };
o.q = fold(o.n + ' ' + o.lc + ' ' + o.ty + ' ' + o.x);
byId[e.id] = o; byI[i] = o;
return o;
}).filter(function (o) { return o.ok; });
miLibC.list = list; miLibC.byId = byId; miLibC.byI = byI; miLibC.ref = items(); miLibC.dirty = false;
miLibC.all = MI.concat(list).sort(function (a, b) { return a.n.localeCompare(b.n, 'fr'); });
return list;
}
function miAll() { miLib(); return miLibC.all; }
function miAt(i) { i = int(i, -1); if (i >= 0 && i < MI.length) return MI[i]; miLib(); var o = miLibC.byI[i]; return o && o.ok ? o : null; }
function miLibGet(id) { miLib(); return miLibC.byId[id] || null; }
function miLibDirty() {
miLibC.dirty = true;
if (miLibT) return;
miLibT = setTimeout(function () {
miLibT = 0;
try { var pn = $('miPanel'); $('micount').textContent = ' · ' + miAll().length; if (pn && pn.open && $('milist').firstChild) renderItems(); } catch (e) { /* ignoré */ }
try { migRefresh(); } catch (e2) { /* ignoré */ }
}, 0);
}
function miPrepare() {
var rx = /(artefact|légendaire|très rare|peu courant|rare|courant)/;
MI.forEach(function (o, i) { var m = String(o.r).toLowerCase().match(rx); o.mk = m ? m[1] : 'rare'; o.i = i; o.q = fold(o.n + ' ' + o.ty + ' ' + o.x); });
}
function miProtApply(d) {
if (!d || !Array.isArray(d.items)) return;
var by = {}, any = false;
d.items.forEach(function (o) { if (o && typeof o.n === 'string' && typeof o.x === 'string') by[o.n] = o.x.slice(0, 20000); });
MI.forEach(function (o, i) {
var it = d.items[i], x = it && it.n === o.n && typeof it.x === 'string' ? it.x.slice(0, 20000) : by[o.n];
if (typeof x === 'string' && x) { o.x = x; o.q = fold(o.n + ' ' + o.ty + ' ' + o.x); any = true; }
});
if (any) miLibDirty();
}
function miMatch(o, skip) {
if (skip !== 'ty' && mif.ty && o.ty !== mif.ty) return false;
if (skip !== 'ra' && mif.ra && o.mk !== mif.ra) return false;
if (mif.at && !o.a) return false;
if (skip !== 'own' && mif.own && !o.own) return false;
if (mif.q && o.q.indexOf(mif.q) < 0) return false;
return true;
}
function miRar(o) { return o.r.length > 22 ? MIR[o.mk] + ' (selon le modèle)' : MIR[o.mk]; }
function miRow(o) {
var open = !!mif.open[o.i], ic = MIT[o.ty] || '✨', h = '<li class="mic r-' + miRc(o.mk) + (open ? ' open' : '') + '" data-mi="' + o.i + '"><button type="button" class="mih" data-mit="1" aria-expanded="' + open + '"><span class="mimed' + (o.img ? ' mimg' : '') + '" aria-hidden="true">' + (o.img ? '<img src="' + esc(o.img) + '" alt="" loading="lazy">' : ic) + '</span><span class="mit"><b>' + esc(o.n) + (o.own ? ' <span class="mi-own">Perso</span>' : '') + '</b><span class="mis">' + esc(o.lc || o.ty) + ' · <i>' + esc(miRar(o)) + '</i>' + (o.a ? ' · ✦ harmonisation' : '') + '</span></span><span class="chev" aria-hidden="true">' + (open ? '−' : '+') + '</span></button>';
if (open) h += miBody(o) + miGiveHTML(o);
return h + '</li>';
}
function renderItems() {
var all = miAll(), rq = all.some(function (o) { return o.mk === '?'; });
if (!rq && mif.ra === '?') mif.ra = '';
var res = all.filter(function (o) { return miMatch(o); });
if (mif.only >= 0) { var oo = miAt(mif.only); res = oo ? [oo] : []; }
var tc = {}, rc = {}, oc = 0;
all.forEach(function (o) { if (miMatch(o, 'ty')) tc[o.ty] = (tc[o.ty] || 0) + 1; if (miMatch(o, 'ra')) rc[o.mk] = (rc[o.mk] || 0) + 1; if (o.own && miMatch(o, 'own')) oc++; });
var rk = MIR_K.concat(rq ? ['?'] : []);
if (!mif.ready) {
var ts = Object.keys(MIT);
$('mity').innerHTML = ts.map(function (t) { return '<button type="button" class="chip" data-mty="' + esc(t) + '">' + MIT[t] + ' ' + esc(t) + '<span class="n"></span></button>'; }).join('');
mif.ready = true;
}
if (mif.rk !== rk.join('|')) {
$('mira').innerHTML = rk.map(function (k) { return '<button type="button" class="chip" data-mra="' + esc(k) + '"' + (k === '?' ? ' title="Rareté non précisée"' : '') + '>' + esc(k === '?' ? '? non précisée' : MIR[k]) + '<span class="n"></span></button>'; }).join('');
mif.rk = rk.join('|');
}
var ob = $('miownb'); if (ob) { ob.classList.toggle('on', mif.own); ob.setAttribute('aria-pressed', mif.own ? 'true' : 'false'); ob.querySelector('.n').textContent = ' ' + oc; }
Array.prototype.forEach.call($('mity').children, function (b) { var t = b.dataset.mty, on = mif.ty === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.querySelector('.n').textContent = ' ' + (tc[t] || 0); });
Array.prototype.forEach.call($('mira').children, function (b) { var t = b.dataset.mra, on = mif.ra === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.querySelector('.n').textContent = ' ' + (rc[t] || 0); });
$('micount').textContent = ' · ' + all.length;
$('mires').textContent = mif.only >= 0 ? 'Objet tiré au hasard (touche Réinitialiser ou un filtre pour revenir à la liste)' : res.length + ' objet' + (res.length > 1 ? 's' : '') + (res.length === all.length ? '' : ' sur ' + all.length);
$('milist').innerHTML = res.slice(0, mif.shown).map(miRow).join('') || '<li class="muted">Aucun objet ne correspond.</li>';
$('mimore').hidden = res.length <= mif.shown;
}
function miParas(o) { return o.ps ? o.ps.map(function (p) { return typeof p === 'number' ? '' : String(p); }) : String(o.x || '').split(/\n{2,}/); }
function miBody(o, hd, nm) {
var ic = MIT[o.ty] || '✨', hp = {};
hd = hd || {};
(hd.par || []).forEach(function (j) { hp[j] = 1; });
return '<div class="mibody">' + (o.img && !hd.nom ? '<img class="mi-pic" src="' + esc(o.img) + '" alt="">' : '<span class="mi-ico" aria-hidden="true">' + ic + '</span>') + '<h4 class="mi-title">' + esc(hd.nom ? (nm || 'Objet inconnu') : o.n) + '</h4><p class="mi-sub">' + esc(o.lc || o.ty) + '</p><div class="mi-rib"><span>' + (hd.rar ? 'Rareté : ?' : esc(MIR[o.mk] || o.mk)) + '</span>' + (o.a && !hd.har ? '<span class="at">Harmonisation requise' + (o.ah ? ' : ' + esc(o.ah) : '') + '</span>' : '') + '</div><div class="mi-div" aria-hidden="true">✦ ✦ ✦</div>' +
'<div class="mi-txt">' + miParas(o).map(function (p, j) {
var gone = !!o.ps && typeof o.ps[j] === 'number';
if (!hp[j] && !gone) return '<p>' + esc(p.trim()) + '</p>';
var ln = Math.min(10, Math.max(1, gone ? int(o.ps[j], 1) : Math.ceil(p.trim().length / 75)));
return '<div class="mi-unk" style="min-height:' + (ln * 1.55).toFixed(2) + 'em"><b aria-hidden="true">▒▒▒</b> Propriété encore inconnue</div>';
}).join('') + '</div>' +
(!hd.rar && String(o.r || '').length > 22 ? '<p class="mi-note">Rareté : ' + esc(o.r) + '</p>' : '') + '</div>';
}
var MIG_LS = 'tylchronicle-mgifts-v1', MIG_MAX = 3, migCol = null, migs = [], migByN = null, migMsg = {}, pmi = { open: {}, msg: '', sig: '' }, migHidD = {}, migHidOpen = {};
function miByName(n) {
if (!migByN) { migByN = {}; MI.forEach(function (o) { migByN[o.n] = o; }); }
return migByN[n] || null;
}
function migHash(t) {
t = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 4000);
var h = 2166136261;
for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
return h.toString(16);
}
function migPcOf(o, h) {
var hp = {}, hh = {}, src = miParas(o).slice(0, 64);
((h && h.par) || []).forEach(function (j) { hp[j] = 1; });
src.forEach(function (p, j) {
var gone = !!o.ps && typeof o.ps[j] === 'number';
if (gone) { if (o.hh && o.hh[j]) hh[j] = o.hh[j]; }
else if (hp[j]) hh[j] = migHash(p);
});
return { ty: String(o.ty || '').slice(0, 40), lc: String(o.lc || o.ty || '').slice(0, 40), r: h && h.rar ? '' : String(o.r || '').slice(0, 40), mk: h && h.rar ? '?' : (MIR[o.mk] ? o.mk : '?'), a: o.a ? 1 : 0,
ps: miParas(o).slice(0, 64).map(function (p, j) {
var gone = !!o.ps && typeof o.ps[j] === 'number';
if (hp[j] || gone) return gone ? Math.min(10, Math.max(1, int(o.ps[j], 1))) : Math.min(10, Math.max(1, Math.ceil(p.trim().length / 75)));
return p.trim().slice(0, 4000);
}), hh: hh };
}
function migPcNorm(c) {
if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
return { ty: String(c.ty || 'Objet merveilleux').slice(0, 40), lc: String(c.lc || c.ty || '').slice(0, 40), r: String(c.r || '').slice(0, 40), mk: MIR[c.mk] ? String(c.mk) : '?', a: c.a ? 1 : 0,
ps: (Array.isArray(c.ps) ? c.ps : []).slice(0, 64).map(function (p) { return typeof p === 'number' ? Math.min(10, Math.max(1, int(p, 1))) : String(p == null ? '' : p).slice(0, 4000); }), hh: (function (x) {
var r = {};
if (x && typeof x === 'object' && !Array.isArray(x)) Object.keys(x).map(function (k) { return int(k, -1); }).filter(function (k) { return k >= 0 && k < 64; }).sort(function (a, b) { return a - b; }).forEach(function (k) { var v = String(x[k] || ''); if (/^[0-9a-f]{1,8}$/.test(v)) r[k] = v; });
return r;
})(c.hh) };
}
function migStale(g) {
if (!g.lib) return 0;
var lv = miLibGet(g.lib);
if (!lv) return 2;
return lv.n === g.objet && g.pc && JSON.stringify(migPcOf(lv, g.hid)) === JSON.stringify(g.pc) ? 0 : 1;
}
/* nouveau masquage après modification de la fiche : un paragraphe reste caché si son empreinte était cachée,
et tout paragraphe nouveau ou modifié (absent des paragraphes visibles de la copie) est caché par prudence */
function migRemap(g, lv) {
var c = g.pc || { ps: [], hh: {} }, hid = {}, vis = {}, par = [], nw = 0, h0 = g.hid || {};
Object.keys(c.hh || {}).forEach(function (k) { hid[c.hh[k]] = 1; });
c.ps.forEach(function (p) { if (typeof p === 'string') vis[p.replace(/\s+/g, ' ').trim().slice(0, 4000)] = 1; });
miParas(lv).slice(0, 64).forEach(function (p, j) {
var t = p.replace(/\s+/g, ' ').trim().slice(0, 4000);
if (hid[migHash(p)]) par.push(j);
else if (!vis[t]) { par.push(j); nw++; }
});
return { hid: migHidNorm({ nom: h0.nom, rar: h0.rar, har: h0.har && lv.a, par: par }), nw: nw };
}
function migPcObj(g) {
var c = g.pc, lv = miLibGet(g.lib);
return { n: g.objet, ty: c.ty, lc: c.lc, r: c.r, mk: c.mk, a: c.a, ah: '', ps: c.ps, hh: c.hh, x: '', i: -1, own: 1, lib: g.lib, img: lv && lv.img && !(g.hid && g.hid.nom) ? lv.img : '' };
}
function migObj(g) {
if (g.lib) { var lv = role() !== 'joueur' ? miLibGet(g.lib) : null; if (lv) return lv; if (g.pc) return migPcObj(g); }
return miByName(g.objet) || { n: g.objet, ty: 'Objet merveilleux', r: 'rare', mk: 'rare', a: 0, x: 'Objet hors du Guide du maître.', i: -1 }; }
function migNorm(x, id) {
if (!x || typeof x !== 'object') x = {};
var o = { id: String(id), objet: String(x.objet || '').slice(0, 120), pid: String(x.pid || '').slice(0, 80), note: String(x.note || '').slice(0, 300), date: int(x.date, 0), harm: !!x.harm, hby: String(x.hby || '').slice(0, 80), hid: migHidNorm(x.hid), alias: String(x.alias || '').slice(0, 80), lib: String(x.lib || '').slice(0, 80), pc: x.lib ? migPcNorm(x.pc) : null };
/* charges d'un objet (nouvelle vue) : conservées telles quelles quand le champ existe, rien sinon */
if (x.charges && (int(x.charges.max, 0) > 0 || x.charges.max === 0)) { o.charges = { max: Math.min(99, int(x.charges.max, 0)), recharge: x.charges.recharge === 'c' ? 'c' : 'l' }; if (o.charges.max && typeof x.charges.vis === 'boolean') o.charges.vis = x.charges.vis; }   /* max 0 : champ vidé exprès par le MJ */
return o;
}
function migHidNorm(h) {
if (!h || typeof h !== 'object') return null;
var par = [], seen = {};
(Array.isArray(h.par) ? h.par : []).forEach(function (v) { var n = int(v, -1); if (n >= 0 && n < 64 && !seen[n]) { seen[n] = 1; par.push(n); } });
par.sort(function (a, b) { return a - b; });
var r = { nom: !!h.nom, rar: !!h.rar, har: !!h.har, par: par };
return r.nom || r.rar || r.har || par.length ? r : null;
}
function migNm(g) { return g.hid && g.hid.nom ? (g.alias || 'Objet inconnu') : g.objet; }
function migBodyOf(g) {
var b = { id: g.id, objet: g.objet, pid: g.pid, note: g.note, date: g.date, harm: !!g.harm, hby: g.harm ? (g.hby || g.pid) : '' };
if (g.hid) b.hid = { nom: !!g.hid.nom, rar: !!g.hid.rar, har: !!g.hid.har, par: (g.hid.par || []).slice() };
if (g.alias) b.alias = g.alias;
if (g.charges) { b.charges = { max: g.charges.max, recharge: g.charges.recharge }; if (typeof g.charges.vis === 'boolean') b.charges.vis = g.charges.vis; }
if (g.lib) { b.lib = g.lib; if (g.pc) b.pc = { ty: g.pc.ty, lc: g.pc.lc, r: g.pc.r, mk: g.pc.mk, a: g.pc.a, ps: g.pc.ps.slice(), hh: JSON.parse(JSON.stringify(g.pc.hh || {})) }; }
return b;
}
function migGet(id) { for (var i = 0; i < migs.length; i++) if (migs[i].id === id) return migs[i]; return null; }
function migPjs() { return lib().filter(function (x) { return hasTag(x, 'PJ') || x.kind === 'pj'; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'fr'); }); }
function migWho(pid) { if (pid === 'all') return 'Tout le groupe'; var e = libById(pid); return e ? e.name : pid; }
function migApply(list) {
migs = list.filter(function (g) { return g.objet && g.pid; }).sort(function (a, b) { return a.date - b.date || (a.id < b.id ? -1 : 1); });
migRefresh();
}
function migRefresh() {
try { renderMig(); } catch (e) { /* ignoré */ }
try { Array.prototype.forEach.call(document.querySelectorAll('#milist [data-migo]'), function (bx) { var o = miAt(bx.getAttribute('data-migo')), p = bx.querySelector('.mig-had'); if (o && p) p.textContent = migHadTxt(o); }); } catch (e2) { /* ignoré */ }
try { renderPvMi(); } catch (e3) { /* ignoré */ }
}
function migLocal() {
var raw = null; try { raw = JSON.parse(localStorage.getItem(MIG_LS) || '[]'); } catch (e) { raw = []; }
var list = [];
(Array.isArray(raw) ? raw : []).forEach(function (x) { if (x && typeof x === 'object' && !Array.isArray(x)) list.push(migNorm(x, x.id || uid() + uid())); });
migApply(list);
}
function migStore() { try { localStorage.setItem(MIG_LS, JSON.stringify(migs.map(migBodyOf))); return true; } catch (e) { uxToast('Stockage du navigateur plein : le changement ne vaut que pour cette session.'); return false; } }
function migPut(g, onFail) {
migs = migs.filter(function (x) { return x.id !== g.id; }); migs.push(g);
migApply(migs.slice());
if (migCol) {
try { var p = migCol.doc(g.id).set(migBodyOf(g)); if (p && p.catch) p.catch(function (e) { if (onFail) onFail(e); else uxToast('Enregistrement impossible (droits de la base ?).'); }); }
catch (e0) { if (onFail) onFail(e0); }
} else migStore();
}
function migDel(id) {
migs = migs.filter(function (x) { return x.id !== id; });
migApply(migs.slice());
if (migCol) { try { var p = migCol.doc(id).delete(); if (p && p.catch) p.catch(function () { uxToast('Retrait impossible (droits de la base ?).'); }); } catch (e) { /* ignoré */ } }
else migStore();
}
function migHarmN(pid, skip) { return migs.filter(function (g) { return g.id !== skip && g.harm && (g.pid === 'all' ? (g.hby || '') === pid : g.pid === pid) && migObj(g).a; }).length; }
/* Charges d'un objet (MJ) : « Charges » vide ou 1 à 99, « Recharge ». La valeur lue dans le texte n'est que proposée.
   Don existant : mgifts.charges ; « Donner à… » : brouillon migChD. Dépense : library/<pid>.x.chg[don] (écrite par la joueuse). */
var migChD = {};
function migChProp(o) {
var t = miParas(o).join(' ').toLowerCase(), W = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, vingt: 20 };
var N = '(\\d{1,2}|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|vingt)', max = 0, m, re, v;
function num(x) { return W[x] || int(x, 0); }
re = new RegExp('(?:^|[^a-zà-ÿ0-9])' + N + '\\s+charges?(?![a-zà-ÿ])', 'g');
while ((m = re.exec(t))) { v = num(m[1]); if (v > max) max = v; }
if (max) return { max: max, rec: /aube/.test(t) ? 'l' : /repos court/.test(t) ? 'c' : 'l' };
m = new RegExp('(?:^|[^a-zà-ÿ0-9])' + N + '(?:\\s+fois\\s+(?:par|chaque)\\s+|\\s*(?:fois)?\\s*/\\s*)(jour|aube|repos(?:\\s+court|\\s+long)?)').exec(t);
return m && num(m[1]) ? { max: num(m[1]), rec: /court/.test(m[2]) ? 'c' : 'l' } : null;
}
function migChSt(k) {
if (k.charAt(0) === 'o') return migChD[k.slice(1)] || { max: '', rec: 'l' };
var g = migGet(k.slice(1)), c = g && g.charges;
return c ? { max: c.max || '', rec: c.recharge, vis: c.vis, vide: !c.max } : { max: '', rec: 'l' };
}
/* texte qui parle de charges et rien de saisi (ni vidé) : signalé au MJ, jamais écrit sans son clic */
function migChAFaire(g, o) { return !g.charges && (!!migChProp(o) || /(^|[^a-zà-ÿ])charges(?![a-zà-ÿ])|fois\s+(par|chaque)\s+(jour|aube|repos)/i.test(miParas(o).join(' '))); }
/* ce que la joueuse lit du pouvoir : jamais un paragraphe masqué (nouvelle vue : dés et effet de « Utiliser ») */
function migTexteVu(g) {
var o = migObj(g), hp = {};
((g.hid && g.hid.par) || []).forEach(function (j) { hp[j] = 1; });
return miParas(o).filter(function (t, j) { return !hp[j] && !(o.ps && typeof o.ps[j] === 'number'); }).join('\n\n');
}
function migChUsed(g) {
var n = lib().reduce(function (t, f) { return t + Math.max(0, int(f.x && f.x.chg && f.x.chg[g.id], 0)); }, 0);
return Math.min(n, g.charges ? g.charges.max : 0);
}
function migChReste(g) { return 'Il en reste ' + (g.charges.max - migChUsed(g)) + ' sur ' + g.charges.max; }
function migChExtra(k, o) {
var st = migChSt(k), ek = esc(k), h = '', p;
if (!st.max) {
var don = k.charAt(0) === 'g' ? migGet(k.slice(1)) : null;
if (don && migChAFaire(don, o)) h = '<span class="mig-chg-afaire">Charges à régler</span>';
p = migChProp(o);
return h + (p ? '<button type="button" class="btn sm" data-chgb="prop">Proposer : ' + p.max + ' charge' + (p.max > 1 ? 's' : '') + ', repos ' + (p.rec === 'c' ? 'court' : 'long') + '</button>' : ''); }
if (migHidCnt(migHidSt(k), o)) h += '<label class="check" for="chgv-' + ek + '"><input type="checkbox" id="chgv-' + ek + '" data-chgf="vis"' + (st.vis === true ? ' checked' : '') + '> Charges visibles par la joueuse</label>';
if (k.charAt(0) === 'g') { var g = migGet(k.slice(1)); if (g && g.charges && g.charges.max) h += '<span class="mig-chg-reste" data-chgr="' + esc(g.id) + '">' + migChReste(g) + '</span><button type="button" class="btn sm" id="chgz-' + ek + '" data-chgb="reset">Remettre au maximum</button>'; }
return h;
}
function migChBlock(k, o) {
var st = migChSt(k), ek = esc(k);
return '<div class="mig-chg" data-chgk="' + ek + '"><label for="chgm-' + ek + '">Charges</label><input type="number" min="1" max="99" step="1" inputmode="numeric" id="chgm-' + ek + '" data-chgf="max" value="' + (st.max || '') + '">' +
'<label for="chgr-' + ek + '">Recharge</label><select id="chgr-' + ek + '" data-chgf="rec"><option value="l"' + (st.rec === 'c' ? '' : ' selected') + '>repos long (ou à l\'aube)</option><option value="c"' + (st.rec === 'c' ? ' selected' : '') + '>repos court</option></select>' +
'<span class="mig-chg-x">' + migChExtra(k, o) + '</span></div>';
}
function migChSet(k, st) {
var o = migHidObj(k); if (!o) return;
if (k.charAt(0) === 'o') {
migChD[k.slice(1)] = st;
var bx = document.querySelector('[data-chgk="' + k + '"] .mig-chg-x'); if (bx) bx.innerHTML = migChExtra(k, o);
return;
}
var g = migGet(k.slice(1)); if (!g) return;
var ng = migNorm(migBodyOf(g), g.id);
if (st.max) { ng.charges = { max: st.max, recharge: st.rec }; if (typeof st.vis === 'boolean') ng.charges.vis = st.vis; } else if (st.vide) ng.charges = { max: 0, recharge: st.rec }; else delete ng.charges;
if (JSON.stringify(migBodyOf(ng)) !== JSON.stringify(migBodyOf(g))) migPut(ng);
}
function migChChange(e) {
var t = e.target, f = t && t.getAttribute('data-chgf'), bx = f ? t.closest('[data-chgk]') : null; if (!bx) return;
var k = bx.getAttribute('data-chgk'), st = migChSt(k), n = int(bx.querySelector('[data-chgf="max"]').value, 0);
var nv = { max: n > 0 ? Math.min(99, n) : '', rec: bx.querySelector('[data-chgf="rec"]').value === 'c' ? 'c' : 'l' };
nv.vide = !nv.max && (f === 'max' || !!st.vide);
if (f === 'vis') nv.vis = !!t.checked; else if (typeof st.vis === 'boolean') nv.vis = st.vis;
if (f === 'max') bx.querySelector('[data-chgf="max"]').value = nv.max;
migChSet(k, nv);
}
function migChReset(g) {
lib().forEach(function (f) {
if (!(f.x && f.x.chg && int(f.x.chg[g.id], 0) > 0)) return;
f.x.chg[g.id] = 0;
if (!libCol()) { libSave(f); return; }
var chg = {}; chg[g.id] = 0;   /* ce seul champ, en fusion : jamais la fiche entière */
libCol().doc(f.id).update({ x: { chg: chg } }).catch(function () { uxToast('Enregistrement impossible (droits de la base ?).'); });
});
migChSync();
}
/* la joueuse a dépensé une charge : le reste affiché suit, sans redessiner la liste (saisie en cours préservée) */
function migChSync() {
if (role() === 'joueur') return;
Array.prototype.forEach.call(document.querySelectorAll('[data-chgr]'), function (n) { var g = migGet(n.getAttribute('data-chgr')); if (g && g.charges && g.charges.max) n.textContent = migChReste(g); });
}
function migChClick(e) {
var b = e.target.closest('[data-chgb]'), bx = b ? b.closest('[data-chgk]') : null; if (!bx) return;
var k = bx.getAttribute('data-chgk'), o = migHidObj(k);
if (b.getAttribute('data-chgb') === 'reset') { var g = migGet(k.slice(1)); if (g) migChReset(g); return; }
var p = o && migChProp(o); if (!p) return;
var st = migChSt(k);
bx.querySelector('[data-chgf="max"]').value = p.max; bx.querySelector('[data-chgf="rec"]').value = p.rec;
migChSet(k, { max: p.max, rec: p.rec, vis: st.vis });
}
function miGiveHTML(o) {
if (role() === 'joueur' || o.i < 0) return '';
var pjs = migPjs();
return '<div class="mig" data-migo="' + o.i + '"><h5>🎁 Donner à…</h5>' +
(pjs.length ? '<div class="mig-who" role="group" aria-label="Joueuses qui reçoivent l\'objet">' + pjs.map(function (e) { return '<label><input type="checkbox" data-migp="' + esc(e.id) + '"> ' + esc(e.name) + '</label>'; }).join('') + '<label><input type="checkbox" data-migp="all"> <b>Tout le groupe</b></label></div>' : '<p class="mig-had">Aucune fiche de PJ dans la bibliothèque.</p>') +
'<div class="mig-row"><input type="text" maxlength="300" id="mign-' + o.i + '" placeholder="Note facultative (trouvé dans la crypte…)" aria-label="Note pour la joueuse"><button type="button" class="btn sm primary" data-mig="give" data-mio="' + o.i + '">Donner</button></div>' +
migHidBlock('o' + o.i, o) + migChBlock('o' + o.i, o) +
'<p class="mig-msg" role="status">' + esc(migMsg[o.i] || '') + '</p>' +
'<p class="mig-had">' + esc(migHadTxt(o)) + '</p></div>';
}
function migHidSt(k) {
var h = null, al = '';
if (k.charAt(0) === 'o') { var d = migHidD[k.slice(1)]; if (d) { h = d.hid; al = d.alias; } }
else { var g = migGet(k.slice(1)); if (g) { h = g.hid; al = g.alias; } }
h = h || {};
return { nom: !!h.nom, rar: !!h.rar, har: !!h.har, par: (h.par || []).slice(), alias: al || '' };
}
function migHidObj(k) { if (k.charAt(0) === 'o') return miAt(k.slice(1)); var g = migGet(k.slice(1)); return g ? migObj(g) : null; }
function migHidCnt(st, o) { return (st.nom ? 1 : 0) + (st.rar ? 1 : 0) + (st.har && o.a ? 1 : 0) + st.par.length; }
function migHidTogTxt(st, o) { var n = migHidCnt(st, o); return '🕶 Masquer des informations' + (n ? ' · ' + n + ' masquée' + (n > 1 ? 's' : '') : ''); }
function migHidBlock(k, o) {
var op = !!migHidOpen[k], st = migHidSt(k), ek = esc(k);
return '<button type="button" class="btn sm mhd-tog" id="mhb-' + ek + '" data-mha="tog" data-mhk="' + ek + '" aria-expanded="' + op + '" aria-controls="mhd-' + ek + '">' + esc(migHidTogTxt(st, o)) + '</button>' +
'<div class="mhd" id="mhd-' + ek + '" data-mhk="' + ek + '" role="group" aria-label="Informations masquées à la joueuse"' + (op ? '' : ' hidden') + '>' + (op ? migHidHTML(k, o, st) : '') + '</div>';
}
function migHidHTML(k, o, st) {
var ek = esc(k), id = 'mhc-' + ek + '-', hp = {};
st.par.forEach(function (j) { hp[j] = 1; });
function cb(f, lab, on) { return '<label class="check" for="' + id + f + '"><input type="checkbox" id="' + id + f + '" data-mhf="' + f + '"' + (on ? ' checked' : '') + '> ' + lab + '</label>'; }
return '<p class="mhd-help">Coche ce que la joueuse ne doit pas voir ; décoche pour le révéler (mise à jour immédiate). Le masquage cache l\'information à l\'écran et dans les données partagées. Les textes des objets étant embarqués dans la page, un joueur très technique pourrait encore les lire dans le code.' + (o.own ? ' Objet perso : le don ne contient que les paragraphes visibles (le texte complet reste dans ta Bibliothèque).' : '') + '</p>' +
'<div class="mhd-al">' + cb('nom', 'Cacher le nom', st.nom) + '<label for="' + id + 'alias">alias :</label><input type="text" maxlength="80" id="' + id + 'alias" data-mhf="alias" value="' + esc(st.alias) + '" placeholder="Objet inconnu"></div>' +
cb('rar', 'Cacher la rareté', st.rar) + (o.a ? cb('har', 'Cacher l\'harmonisation requise', st.har) : '') +
'<div class="btnrow"><button type="button" class="btn sm" id="' + id + 'all" data-mha="all" data-mhk="' + ek + '">Tout cacher sauf la catégorie</button><button type="button" class="btn sm" id="' + id + 'none" data-mha="none" data-mhk="' + ek + '">Tout révéler</button></div>' +
'<h6 id="' + id + 'ph">Paragraphes du texte (cochés = cachés)</h6><ul class="mhd-ps" aria-labelledby="' + id + 'ph">' + miParas(o).map(function (p, j) {
var t = p.replace(/\s+/g, ' ').trim(); if (t.length > 80) t = t.slice(0, 79) + '…';
return '<li>' + '<label for="' + id + 'p' + j + '"><input type="checkbox" id="' + id + 'p' + j + '" data-mhf="p" data-mhi="' + j + '"' + (hp[j] ? ' checked' : '') + '><span>§' + (j + 1) + ' · ' + esc(t) + '</span></label></li>';
}).join('') + '</ul>';
}
function migHidSet(k, st) {
var o = migHidObj(k); if (!o) return;
var h = migHidNorm({ nom: st.nom, rar: st.rar, har: st.har && o.a, par: st.par }), al = String(st.alias || '').trim().slice(0, 80);
if (k.charAt(0) === 'o') {
migHidD[k.slice(1)] = { hid: h, alias: al };
var pn = $('mhd-' + k), tb = $('mhb-' + k), foc = document.activeElement && document.activeElement.id;
if (tb) tb.textContent = migHidTogTxt(migHidSt(k), o);
var cx = document.querySelector('[data-chgk="' + k + '"] .mig-chg-x'); if (cx) cx.innerHTML = migChExtra(k, o);
if (pn && migHidOpen[k]) { pn.innerHTML = migHidHTML(k, o, migHidSt(k)); if (foc && $(foc)) try { $(foc).focus(); } catch (e) { /* ignoré */ } }
return;
}
var g = migGet(k.slice(1)); if (!g) return;
var ng = migNorm(migBodyOf(g), g.id); ng.hid = h; ng.alias = al;
if (ng.lib) ng.pc = migPcOf(o, h);
if (JSON.stringify(migBodyOf(ng)) !== JSON.stringify(migBodyOf(g))) migPut(ng);
}
function migHidClick(e) {
var b = e.target.closest('[data-mha]'); if (!b) return;
var k = b.getAttribute('data-mhk'), a = b.getAttribute('data-mha'), o = migHidObj(k); if (!k || !o) return;
if (a === 'tog') {
migHidOpen[k] = !migHidOpen[k];
var pn = $('mhd-' + k);
b.setAttribute('aria-expanded', migHidOpen[k] ? 'true' : 'false');
if (pn) { pn.hidden = !migHidOpen[k]; pn.innerHTML = migHidOpen[k] ? migHidHTML(k, o, migHidSt(k)) : ''; }
return;
}
var st = migHidSt(k);
if (a === 'all') { st.nom = true; st.rar = true; st.har = !!o.a; st.par = miParas(o).map(function (p, j) { return j; }); }
else if (a === 'none') { st.nom = false; st.rar = false; st.har = false; st.par = []; }
else return;
migHidSet(k, st);
}
function migHidChange(e) {
var t = e.target, f = t && t.getAttribute('data-mhf'), pn = f ? t.closest('[data-mhk]') : null; if (!pn) return;
var k = pn.getAttribute('data-mhk'), st = migHidSt(k);
if (f === 'alias') st.alias = String(t.value || '');
else if (f === 'p') { var j = int(t.getAttribute('data-mhi'), -1); st.par = st.par.filter(function (x) { return x !== j; }); if (t.checked && j >= 0) st.par.push(j); }
else if (f === 'nom' || f === 'rar' || f === 'har') st[f] = !!t.checked;
else return;
migHidSet(k, st);
}
function migHadTxt(o) {
var cnt = {}, ks = [];
migs.forEach(function (g) { if (o.lib ? g.lib !== o.lib : (g.lib || g.objet !== o.n)) return; if (!cnt[g.pid]) ks.push(g.pid); cnt[g.pid] = (cnt[g.pid] || 0) + 1; });
return ks.length ? 'Déjà donné : ' + ks.map(function (p) { return migWho(p) + (cnt[p] > 1 ? ' ×' + cnt[p] : ''); }).join(', ') : '';
}
function migGive(i) {
var o = miAt(i), box = document.querySelector('#milist [data-migo="' + i + '"]');
if (!o || !box) return;
var sel = Array.prototype.map.call(box.querySelectorAll('[data-migp]:checked'), function (c) { return c.getAttribute('data-migp'); });
if (sel.indexOf('all') >= 0) sel = ['all'];
var nt = $('mign-' + i) ? String($('mign-' + i).value || '').trim().slice(0, 300) : '';
if (!sel.length) { migMsg[i] = 'Coche au moins une joueuse (ou « Tout le groupe »).'; var li0 = box.closest('[data-mi]'); if (li0) li0.outerHTML = miRow(o); return; }
var now = Date.now();
var hd = migHidD[i] || {}, hh = migHidNorm(hd.hid), hal = hd.alias || '';
sel.forEach(function (pid, k) { var ng = { id: 'g' + uid() + uid(), objet: o.n, pid: pid, note: nt, date: now + k, harm: false, hby: '', hid: migHidNorm(hh), alias: hal }; if (o.lib) { ng.lib = o.lib; ng.pc = migPcOf(o, hh); } var ch = migChD[i]; if (ch && (ch.max || ch.vide)) ng.charges = { max: ch.max || 0, recharge: ch.rec }; if (ng.charges && typeof ch.vis === 'boolean') ng.charges.vis = ch.vis; migPut(ng); });
delete migChD[i];
snAuto('obj', 'Objet donné : ' + (hh && hh.nom ? (hal || 'Objet inconnu') : o.n) + ' à ' + sel.map(migWho).join(', '), hh && hh.nom ? 'Vrai nom (secret) : ' + o.n : '');
migMsg[i] = o.n + ' donné à ' + sel.map(migWho).join(', ') + (hh ? ' (informations masquées' + (hh.nom ? ', vu comme « ' + (hal || 'Objet inconnu') + ' »' : '') + ')' : '') + '.';
var li = document.querySelector('#milist [data-mi="' + i + '"]'); if (li) li.outerHTML = miRow(o);
uxToast(migMsg[i]);
}
function renderMig() {
var el = $('migList'); if (!el) return;
$('migcnt').textContent = migs.length ? ' · ' + migs.length : '';
if (role() === 'joueur') return;
var aFaire = migs.filter(function (g) { return migChAFaire(g, migObj(g)); }).length;
if (aFaire) $('migcnt').textContent += ' · ' + aFaire + ' à régler';
if (!migs.length) { el.innerHTML = '<p class="hint">Aucun objet donné pour l\'instant. Ouvre un objet ci-dessous et utilise « Donner à… ».</p>'; return; }
var by = {}, ord = [];
migs.forEach(function (g) { if (!by[g.pid]) { by[g.pid] = []; ord.push(g.pid); } by[g.pid].push(g); });
ord.sort(function (a, b) { return a === 'all' ? -1 : b === 'all' ? 1 : migWho(a).localeCompare(migWho(b), 'fr'); });
var foc = document.activeElement && document.activeElement.id;
el.innerHTML = ord.map(function (p) {
return '<div class="mig-grp"><h5>' + esc(migWho(p)) + ' · ' + by[p].length + '</h5>' + by[p].map(function (g) {
var o = migObj(g);
return '<div class="mig-it"><b>' + (MIT[o.ty] || '✨') + ' ' + esc(g.objet) + (g.lib ? ' <span class="mi-own">Perso</span>' : '') + '</b>' + (g.hid && g.hid.nom ? '<span class="mig-hid">vu comme « ' + esc(migNm(g)) + ' »</span>' : '') + (g.harm ? '<span class="mig-h">✦ harmonisé' + (g.pid === 'all' && g.hby ? ' (' + esc(migWho(g.hby)) + ')' : '') + '</span>' : '') +
'<input type="text" maxlength="300" id="migN-' + esc(g.id) + '" data-mign="' + esc(g.id) + '" value="' + esc(g.note) + '" placeholder="Note (facultative)" aria-label="Note pour ' + esc(g.objet) + '">' +
'<button type="button" class="btn sm" data-mig="del" data-g="' + esc(g.id) + '" aria-label="Retirer ' + esc(g.objet) + ' à ' + esc(migWho(g.pid)) + '">Retirer</button>' + migUpdHTML(g) + (migStale(g) === 1 ? '' : migHidBlock('g' + g.id, o)) + migChBlock('g' + g.id, o) + '</div>';
}).join('') + '</div>';
}).join('');
if (foc && $(foc) && (foc.indexOf('migN-') === 0 || foc.indexOf('mhc-g') === 0 || foc.indexOf('mhb-g') === 0 || /^chg[mrvz]-g/.test(foc))) try { $(foc).focus(); } catch (e) { /* ignoré */ }
}
function migUpdHTML(g) {
if (!g.lib) return '';
var st = migStale(g), ei = esc(g.id);
if (st === 2) return '<span class="mig-stale">Fiche absente de la Bibliothèque : la joueuse garde la copie reçue.</span>';
if (!st) return '';
return '<span class="mig-stale" id="migS-' + ei + '">La fiche a changé dans la Bibliothèque depuis le don. Mets la copie à jour avant de changer le masquage : les paragraphes nouveaux ou modifiés resteront cachés jusqu\'à ce que tu les révèles.</span><button type="button" class="btn sm" data-mig="upd" data-g="' + ei + '" aria-describedby="migS-' + ei + '">Mettre à jour la copie</button>';
}
function pmiMine() { var me = pv().pid; return me ? migs.filter(function (g) { return g.pid === me || g.pid === 'all'; }) : []; }
function renderPvMi(force) {
var el = $('pvMi'), bx = $('pvMiBox'); if (!el || !bx) return;
var mine = pmiMine(), me = pv().pid, n = migHarmN(me);
$('pvMiCnt').textContent = mine.length ? ' · ' + mine.length : '';
if (!bx.open) { pmi.sig = ''; return; }
var sig = me + '|' + pmi.msg + '|' + JSON.stringify(mine) + '|' + JSON.stringify(pmi.open);
if (sig === pmi.sig && !force) return;
pmi.sig = sig;
if (!mine.length) { el.innerHTML = '<p class="hint">Tu n\'as pas encore d\'objet magique. Quand le MJ t\'en confiera un, il apparaîtra ici tout seul. ✨</p>'; return; }
var anyA = mine.some(function (g) { return migObj(g).a && !(g.hid && g.hid.har); }) || n > 0;
el.innerHTML = '<div class="pmi-top">' + (anyA ? '<span class="pmi-cnt">Harmonisation : ' + n + '/' + MIG_MAX + '</span>' : '<span class="hint">Aucun de tes objets ne demande d\'harmonisation.</span>') + '</div>' +
'<p class="mig-msg" role="status" aria-live="polite">' + esc(pmi.msg) + '</p>' +
'<ul class="milist">' + mine.map(function (g) {
var o = migObj(g), open = !!pmi.open[g.id], hd = g.hid || {}, ic = hd.nom ? '❓' : (MIT[o.ty] || '✨'), other = g.pid === 'all' && g.harm && g.hby && g.hby !== me, av = o.a && !hd.har;
var h = '<li class="mic r-' + (hd.rar ? 'unk' : miRc(o.mk)) + (open ? ' open' : '') + '"><button type="button" class="mih" data-pmi="tog" data-g="' + esc(g.id) + '" aria-expanded="' + open + '" aria-controls="pmib-' + esc(g.id) + '"><span class="mimed' + (o.img && !hd.nom ? ' mimg' : '') + '" aria-hidden="true">' + (o.img && !hd.nom ? '<img src="' + esc(o.img) + '" alt="" loading="lazy">' : ic) + '</span><span class="mit"><b>' + esc(migNm(g)) + '</b><span class="mis">' + esc(o.lc || o.ty) + ' · <i>' + (hd.rar ? '?' : esc(MIR[o.mk] || o.mk)) + '</i>' + (g.pid === 'all' ? ' · objet du groupe' : '') + (av ? (g.harm ? ' · ✦ harmonisé' + (other ? ' (' + esc(migWho(g.hby)) + ')' : '') : ' · ✦ harmonisation') : '') + '</span></span><span class="chev" aria-hidden="true">' + (open ? '−' : '+') + '</span></button>';
if (open) {
h += '<div id="pmib-' + esc(g.id) + '">' + miBody(o, g.hid, migNm(g)) + '<div class="pmi-x">' + (g.note ? '<p class="pmi-note">📜 <b>Note du MJ :</b> ' + esc(g.note) + '</p>' : '') +
(av ? '<label class="check" for="pmih-' + esc(g.id) + '"><input type="checkbox" id="pmih-' + esc(g.id) + '" data-pmih="' + esc(g.id) + '"' + (g.harm ? ' checked' : '') + (other ? ' disabled' : '') + '> Harmonisé' + (other ? ' (par ' + esc(migWho(g.hby)) + ')' : '') + '</label>' : '') + '</div></div>';
}
return h + '</li>';
}).join('') + '</ul>';
}
function pmiHarm(id, on) {
var g = migGet(id), me = pv().pid;
if (!g || !me || (g.pid !== me && g.pid !== 'all') || !migObj(g).a) return;
if (g.pid === 'all' && g.harm && g.hby && g.hby !== me) return;
if (on && migHarmN(me, id) >= MIG_MAX) { pmi.msg = 'Tu es déjà harmonisée avec ' + MIG_MAX + ' objets (le maximum). Retire l\'harmonisation d\'un autre objet avant celui-ci.'; renderPvMi(true); return; }
pmi.msg = '';
var old = migBodyOf(g), ng = migNorm(migBodyOf(g), g.id);
ng.harm = !!on; ng.hby = on ? me : '';
migPut(ng, function () {
migs = migs.filter(function (x) { return x.id !== id; }); migs.push(migNorm(old, id)); migApply(migs.slice());
if (!actCol()) { pmi.msg = 'Enregistrement impossible : connexion au MJ indisponible.'; renderPvMi(true); return; }
pmi.msg = 'Demande envoyée au MJ : l\'harmonisation s\'affichera dès qu\'il l\'aura enregistrée.';
renderPvMi(true);
try { var p = actCol().doc(uid() + uid()).set({ t: 'mih', g: id, h: on ? 1 : 0, pid: me, ts: Date.now(), from: myViewer() }); if (p && p.catch) p.catch(function () { pmi.msg = 'Envoi impossible : demande au MJ un accès Contributeur.'; renderPvMi(true); }); } catch (e) { /* ignoré */ }
});
}
function migFromAct(a) {
var g = migGet(String(a.g || '')), pid = String(a.pid || ''), on = !!int(a.h, 0);
if (!g || !pid || (g.pid !== pid && g.pid !== 'all') || !migObj(g).a) return;
var as = a.from ? asgOf(a.from) : null;
if (as && as.pid && as.pid !== pid) return;
if (g.pid === 'all' && g.harm && g.hby && g.hby !== pid) return;
if (on && migHarmN(pid, g.id) >= MIG_MAX) { logLine(migWho(pid) + ' : harmonisation refusée (déjà ' + MIG_MAX + ' objets)'); return; }
var ng = migNorm(migBodyOf(g), g.id); ng.harm = on; ng.hby = on ? pid : '';
migPut(ng);
logLine(migWho(pid) + (on ? ' s\'harmonise avec ' : ' rompt l\'harmonisation avec ') + migNm(g));
}
function migEcoute() {
var ml = $('milist'), gl = $('migList'), pb = $('pvMi'), bx = $('pvMiBox');
if (ml) ml.addEventListener('click', function (e) { var b = e.target.closest('[data-mig="give"]'); if (b) migGive(int(b.getAttribute('data-mio'), -1)); });
[ml, gl].forEach(function (c) { if (c) { c.addEventListener('click', migHidClick); c.addEventListener('change', migHidChange); c.addEventListener('click', migChClick); c.addEventListener('change', migChChange); } });
if (gl) {
gl.addEventListener('click', function (e) {
var u = e.target.closest('[data-mig="upd"]'), gu = u ? migGet(u.getAttribute('data-g')) : null, lv = gu && gu.lib ? miLibGet(gu.lib) : null;
if (!gu || !lv) return;
var rm = migRemap(gu, lv), ng = migNorm(migBodyOf(gu), gu.id); ng.objet = lv.n; ng.hid = rm.hid; ng.pc = migPcOf(lv, ng.hid);
migPut(ng); uxToast('Copie mise à jour : ' + lv.n + ' (' + migWho(gu.pid) + ')' + (rm.nw ? ' · ' + rm.nw + ' paragraphe' + (rm.nw > 1 ? 's' : '') + ' nouveau' + (rm.nw > 1 ? 'x' : '') + ' ou modifié' + (rm.nw > 1 ? 's' : '') + ' caché' + (rm.nw > 1 ? 's' : '') + ' : révèle-le' + (rm.nw > 1 ? 's' : '') + ' avec 🕶.' : '.'));
});
gl.addEventListener('click', function (e) { var b = e.target.closest('[data-mig="del"]'); if (!b) return; var g = migGet(b.getAttribute('data-g')); if (g) { migDel(g.id); uxToast(g.objet + ' retiré à ' + migWho(g.pid) + '.'); } });
gl.addEventListener('change', function (e) { var t = e.target, id = t && t.getAttribute('data-mign'), g = id ? migGet(id) : null; if (!g) return; var ng = migNorm(migBodyOf(g), g.id); ng.note = String(t.value || '').trim().slice(0, 300); if (ng.note !== g.note) migPut(ng); });
}
if (pb) {
pb.addEventListener('click', function (e) { var b = e.target.closest('[data-pmi="tog"]'); if (!b) return; var id = b.getAttribute('data-g'); pmi.open[id] = !pmi.open[id]; renderPvMi(true); var nb = pb.querySelector('[data-pmi="tog"][data-g="' + id + '"]'); if (nb) nb.focus(); });
pb.addEventListener('change', function (e) { var t = e.target, id = t && t.getAttribute('data-pmih'); if (!id) return; pmiHarm(id, t.checked); var nb = $('pmih-' + id); if (nb) nb.focus(); });
}
if (bx) bx.addEventListener('toggle', function () { if (bx.open) renderPvMi(true); });
['migBox', 'miPanel'].forEach(function (k) { var d = $(k); if (d) d.addEventListener('toggle', function () { if (d.open) renderMig(); }); });
}
function miChanged() { mif.shown = 30; mif.only = -1; renderItems(); }
function miEcoute() {
var pn = $('miPanel');
if (!pn) return;
$('micount').textContent = ' · ' + MI.length;
pn.addEventListener('toggle', function () { if (pn.open && !$('milist').firstChild) renderItems(); });
$('miq').addEventListener('input', function () { mif.q = fold($('miq').value.trim()); miChanged(); });
$('miat').addEventListener('change', function () { mif.at = $('miat').checked; miChanged(); });
$('miown').addEventListener('click', function (e) { if (!e.target.closest('[data-mown]')) return; mif.own = !mif.own; miChanged(); });
$('mity').addEventListener('click', function (e) { var b = e.target.closest('[data-mty]'); if (!b) return; mif.ty = mif.ty === b.dataset.mty ? '' : b.dataset.mty; miChanged(); });
$('mira').addEventListener('click', function (e) { var b = e.target.closest('[data-mra]'); if (!b) return; mif.ra = mif.ra === b.dataset.mra ? '' : b.dataset.mra; miChanged(); });
$('mimore').addEventListener('click', function () { mif.shown += 30; renderItems(); });
$('mirst').addEventListener('click', function () { mif.q = ''; mif.ty = ''; mif.ra = ''; mif.at = false; mif.own = false; mif.open = {}; $('miq').value = ''; $('miat').checked = false; miChanged(); });
$('mirnd').addEventListener('click', function () {
var res = miAll().filter(function (o) { return miMatch(o); });
if (!res.length) return;
var o = res[Math.floor(Math.random() * res.length)];
mif.open = {}; mif.open[o.i] = true; mif.only = o.i; renderItems();
var el = $('milist').firstChild; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
});
$('milist').addEventListener('click', function (e) {
var b = e.target.closest('[data-mit]'), li = b && b.closest('[data-mi]');
if (!li) return;
var i = int(li.dataset.mi, -1);
var o = miAt(i); if (!o) return;
mif.open[i] = !mif.open[i];
li.outerHTML = miRow(o);
});
}

/* repos : charges des objets rendues (long : toutes ; court : recharge « court »), cachées comprises, sans rien afficher. Chaque fiche ne remet que SA dépense (objet du groupe).
   UN seul endroit : les deux vues et le MJ passent par tkRest. */
function tkCharges(e, long) {
var n = 0;
migs.forEach(function (g) {
var c = (g.pid === e.id || g.pid === 'all') && g.charges;
if (c && int(c.max, 0) > 0 && (long || c.recharge === 'c') && e.x && e.x.chg && int(e.x.chg[g.id], 0) > 0) { e.x.chg[g.id] = 0; n++; }
});
return n;
}

function attach(db) {
try { migCol = db.collection('mgifts'); migCol.onSnapshot(function (snap) { migApply(snap.docs.map(function (ds) { return migNorm(ds.data() || {}, ds.id); })); }, function () { migCol = null; migLocal(); }); } catch (e) { migCol = null; migLocal(); }
}

/* une seule fois : un second appel (console) ne rend rien */
function bind(d) {
if (branche) return null;
branche = true;
$ = d.$; esc = d.esc; int = d.int; uid = d.uid; fold = d.fold; libById = d.libById; hasTag = d.hasTag; logLine = d.logLine; uxToast = d.uxToast;
snAuto = d.snAuto; asgOf = d.asgOf; libSave = d.libSave; items = d.items; lib = d.lib; libCol = d.libCol; actCol = d.actCol; role = d.role; myViewer = d.myViewer; pv = d.pv;
miPrepare(); migEcoute(); miEcoute();
return {
local: migLocal, prot: miProtApply, sale: miLibDirty, act: migFromAct, rendre: renderPvMi, chSync: migChSync, charges: tkCharges,
mine: pmiMine, obj: migObj, nm: migNm, paras: miParas, texteVu: migTexteVu, harmoniser: pmiHarm,
rarete: function (mk) { return MIR[mk] || mk || ''; }, msg: function () { return pmi.msg || ''; },
chercher: function (n) { mif.q = fold(n); $('miq').value = n; miChanged(); },
existe: function (id) { return !!migGet(id); }, ouvrir: function (id) { pmi.open[id] = true; }
};
}

root.tylObjets = { bind: bind, attach: attach };
})(window);
