(function () {
'use strict';

var CDESC = {
'Aveuglé': 'Ne voit plus : rate automatiquement les tests de vue. Attaques contre lui avec avantage, ses attaques avec désavantage.',
'Charmé': 'Ne peut pas attaquer le charmeur ni le cibler d\u2019effets nuisibles. Le charmeur a l\u2019avantage aux interactions sociales avec lui.',
'Assourdi': 'N\u2019entend plus : rate automatiquement les tests qui demandent l\u2019ouïe.',
'Effrayé': 'Désavantage aux jets de caractéristique et d\u2019attaque tant que la source de peur est en vue. Ne peut pas s\u2019en rapprocher volontairement.',
'Agrippé': 'Vitesse réduite à 0 (sans bonus de vitesse). Prend fin si l\u2019agrippeur est neutralisé ou éloigné.',
'Neutralisé': 'Ne peut effectuer ni action ni réaction.',
'Invisible': 'Impossible à voir sans magie ou sens spécial. Ses attaques ont l\u2019avantage, celles contre lui ont le désavantage.',
'Paralysé': 'Neutralisé, ne bouge ni ne parle. Rate ses JdS de For et Dex. Attaques contre lui avec avantage ; touche = critique si l\u2019attaquant est à 1,5 m.',
'Pétrifié': 'Transformé en substance solide : neutralisé, poids x10, ne vieillit plus. Rate ses JdS de For et Dex, résistance à tous les dégâts, immunisé au poison et aux maladies.',
'Empoisonné': 'Désavantage aux jets d\u2019attaque et aux tests de caractéristique.',
'À terre': 'Ne peut que ramper (ou se relever en dépensant la moitié de sa vitesse). Désavantage à ses attaques. Attaques au corps à corps contre lui avec avantage, à distance avec désavantage.',
'Entravé': 'Vitesse 0. Attaques contre lui avec avantage, ses attaques et ses JdS de Dex avec désavantage.',
'Étourdi': 'Neutralisé, ne bouge pas, parle avec difficulté. Rate ses JdS de For et Dex. Attaques contre lui avec avantage.',
'Inconscient': 'Neutralisé, lâche ce qu\u2019il tient, tombe à terre. Rate ses JdS de For et Dex. Attaques contre lui avec avantage ; critique au corps à corps à 1,5 m.',
'Esquive': 'A utilisé l\u2019action Esquive : les attaques contre elle ont le désavantage (si elle voit l\u2019attaquant) et elle a l\u2019avantage à ses JdS de Dex. Prend fin au début de son prochain tour.',
'Couvert ½': 'Demi-couvert : +2 à la CA et aux JdS de Dex.',
'Couvert ¾': 'Trois-quarts de couvert : +5 à la CA et aux JdS de Dex.',
'Surpris': 'Surpris : ne peut ni se déplacer, ni agir, ni utiliser de réaction pendant son premier tour de combat.',
'Épuisement': 'Niveaux cumulatifs (clic : +1, après le niveau 6 l\u2019état disparaît). 1 désavantage aux tests · 2 vitesse ÷2 · 3 désavantage aux attaques et JdS · 4 PV max ÷2 · 5 vitesse 0 · 6 mort.',
'Concentration': 'Maintient un sort : JdS de Constitution (DD 10 ou moitié des dégâts reçus) à chaque dégât, sinon le sort prend fin.',
'Inspiré': 'Bénéficie d\u2019un dé d\u2019inspiration (ex. bardique) à ajouter à un jet d\u2019attaque, de caractéristique ou de sauvegarde.'
};
function cdesc(x) { return CDESC[x] || ''; }
var COND = ['Aveuglé', 'Charmé', 'Assourdi', 'Effrayé', 'Agrippé', 'Neutralisé', 'Invisible', 'Paralysé', 'Pétrifié', 'Empoisonné', 'À terre', 'Entravé', 'Étourdi', 'Inconscient', 'Concentration', 'Inspiré', 'Épuisement', 'Esquive', 'Couvert ½', 'Couvert ¾', 'Surpris'];
var DICE = [4, 6, 8, 10, 12, 20, 100];
var LS_KEY = 'tylchronicle-combat-v1';
var LIB_LS = 'tylchronicle-lib-v1';
var IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/;
var PENCIL = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

var S = { round: 1, activeId: null, example: false, env: '', map: null, won: null, fx: { n: 0, k: '', src: '', dst: '', v: 0, txt: '', cap: '' }, oa: [], combatants: [], log: [] };
/* Combat simplifié : drapeau central (combat-simple.js). Mode absent = Simplifié (H9) une fois l'état chargé ; avant le chargement, ou sans combat-simple.js : comportement d'avant (Complet). */
function simple() { return loaded && !!(window.tylCS && window.tylCS.simple(S)); }
function csKeepMode(m) { if (m) S.mode = m; else delete S.mode; }
function csPre() { try { document.body.classList.toggle('cs-simple', simple()); } catch (e) { /* ignoré */ } }
function csPost() { try { if (window.tylCS && window.tylCS.sync) window.tylCS.sync(); } catch (e) { /* ignoré */ } try { if (window.tylPJ && window.tylPJ.sync) window.tylPJ.sync(); } catch (e) { /* ignoré */ } try { if (window.tylTK && window.tylTK.sync) window.tylTK.sync(); } catch (e) { /* ignoré */ } }
var lib = [];
var libCol = null;
var libLoaded = false;
var loaded = false;
var undoStack = [], redoStack = [], mutSeq = 0;
var editing = {};
var picking = {};
var amounts = {};
var armed = null;
var armTimer = null;
var syncState = 'loading';
var dice = [];
var docRef = null;
var lastSer = '';
/* Combat simplifié côté joueuse (non-propriétaire) : S est construit depuis combatview/live, ou depuis combat/state lavé (csRaw = dernier état brut reçu, csRawAt = son updatedAt).
   csLave = S est une version lavée : jamais réécrite dans combat/state. Le MJ (isOwner === true) n'est jamais lavé, même en « Vue joueuse » (C1). */
var csRaw = null, csRawAt = 0, csLave = false;
var dbTimer = null, dbBusy = false, dbDirty = false;
var localState = null;
var form = null;
var formImg = '';
var tipKey = null;

function $(id) { return document.getElementById(id); }
function uid() { return Math.random().toString(36).slice(2, 9); }
function d(n) { return Math.floor(Math.random() * n) + 1; }
var dfxBuf = [], dfxTm = 0, dfxHide = 0;
function dr(n) { var v = d(n); dfxBuf.push([n, v]); if (!dfxTm) dfxTm = setTimeout(dfxFlush, 0); return v; }
var DFX_SH = { 4: '50,6 94,88 6,88', 6: '12,12 88,12 88,88 12,88', 8: '50,4 92,50 50,96 8,50', 10: '50,4 90,38 50,96 10,38', 12: '50,5 93,38 77,92 23,92 7,38', 20: '50,3 91,26 91,74 50,97 9,74 9,26', 100: '50,4 90,38 50,96 10,38' };
function dfxFlush() {
var b = dfxBuf; dfxBuf = []; dfxTm = 0;
if (!b.length || !document.body) return;
var host = $('dfx');
if (!host) { host = document.createElement('div'); host.id = 'dfx'; host.setAttribute('aria-hidden', 'true'); document.body.appendChild(host); }
var more = b.length > 8 ? b.length - 8 : 0, red = tokReduced();
b = b.slice(0, 8);
host.className = '';
host.innerHTML = b.map(function (x, i) {
var sh = DFX_SH[x[0]] || DFX_SH[6], tag = x[0] === 20 && x[1] === 20 ? ' c20' : x[0] === 20 && x[1] === 1 ? ' c1' : '';
return '<span class="dfx-d' + tag + (red ? ' still' : '') + '" style="animation-delay:' + (i * 70) + 'ms" data-v="' + x[1] + '" data-s="' + x[0] + '"><svg viewBox="0 0 100 100"><polygon points="' + sh + '"/></svg><b>' + (red ? x[1] : '?') + '</b></span>';
}).join('') + (more ? '<span class="dfx-more">+' + more + '</span>' : '');
if (dfxHide) clearTimeout(dfxHide);
host.hidden = false;
if (!red) {
var els = host.querySelectorAll('.dfx-d'), t0 = Date.now();
var iv = setInterval(function () {
var el = $('dfx'); if (!el || el.firstChild !== els[0] && !el.contains(els[0])) { clearInterval(iv); return; }
var done = Date.now() - t0 > 760;
for (var i = 0; i < els.length; i++) {
var s = int(els[i].getAttribute('data-s'), 6);
els[i].lastChild.textContent = done ? els[i].getAttribute('data-v') : String(s === 100 ? d(100) : d(s));
if (done) els[i].classList.add('stop');
}
if (done) clearInterval(iv);
}, 70);
}
dfxHide = setTimeout(function () { host.classList.add('out'); dfxHide = setTimeout(function () { host.hidden = true; host.innerHTML = ''; }, 350); }, red ? 1800 : 2700);
}
function esc(s) { return String(s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
function int(v, fb) { var n = parseInt(v, 10); return isNaN(n) ? fb : n; }
/* personnage-regles.js ; s'il manque : message en console et valeurs neutres, pour que la page s'affiche */
var PERSO = window.tylPerso || (console.error('personnage-regles.js absent : races, classes et traits indisponibles. Recharge la page.'), {
  SUB2: {}, RACES: [], CLASSES: [], BASEF: {}, SUBS: {}, raceByName: function () { return null; }, classByName: function () { return null; }, mod10: function () { return 0; },
  subDef: function () { return null; }, sub2Def: function () { return null; }, sub2On: function () { return false; }, hbOk: function () { return true; },
  subOptHTML: function () { return '<option value=""></option>'; }, baseTraits: function () { return ''; }, subTraits: function () { return ''; },
  classesFromX: function (x) { return x && x.classes && x.classes.length ? x.classes : [{ n: String((x && x.classe) || ''), lv: int(x && x.niveau, 5), sub: String((x && x.sub) || ''), sub2: String((x && x.sub2) || '') }]; },
  classLine: function () { return ''; }
});
var SUBS = PERSO.SUBS, SUB2 = PERSO.SUB2, RACES = PERSO.RACES, CLASSES = PERSO.CLASSES, BASEF = PERSO.BASEF, raceByName = PERSO.raceByName;
var classByName = PERSO.classByName, mod10 = PERSO.mod10, subDef = PERSO.subDef, sub2Def = PERSO.sub2Def, sub2On = PERSO.sub2On, hbOk = PERSO.hbOk;
var subOptHTML = PERSO.subOptHTML, baseTraits = PERSO.baseTraits, subTraits = PERSO.subTraits, classesFromX = PERSO.classesFromX, classLine = PERSO.classLine;
function sgn(n) { return n >= 0 ? '+' + n : '−' + Math.abs(n); }
function fold(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function crNum(f) { if (f.indexOf('/') > 0) { var p = f.split('/'); return +p[0] / +p[1]; } return parseFloat(f); }
function byId(id) { for (var i = 0; i < S.combatants.length; i++) if (S.combatants[i].id === id) return S.combatants[i]; return null; }
function libById(id) { for (var i = 0; i < lib.length; i++) if (lib[i].id === id) return lib[i]; return null; }
function libFor(c) {
var e = c.libId ? libById(c.libId) : null;
if (e) return e;
for (var i = 0; i < lib.length; i++) if (lib[i].name === c.base && lib[i].kind === c.kind) return lib[i];
return null;
}
function sorted() {
var all = S.combatants, ids = {}, out = [], seen = {};
all.forEach(function (c) { ids[c.id] = c; });
function kids(p) {
all.filter(function (k) { return k.owner === p.id && k.id !== p.id && !seen[k.id]; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'fr'); }).forEach(function (k) { seen[k.id] = 1; out.push(k); kids(k); });
}
all.filter(function (c) { return !(c.owner && ids[c.owner] && c.owner !== c.id); }).sort(function (a, b) { return (b.init - a.init) || (b.b - a.b) || a.name.localeCompare(b.name, 'fr'); }).forEach(function (c) { seen[c.id] = 1; out.push(c); kids(c); });
all.forEach(function (c) { if (!seen[c.id]) { seen[c.id] = 1; out.push(c); } });
return out;
}
var FAM = ['Chat', 'Corbeau', 'Chouette', 'Faucon', 'Rat', 'Belette', 'Chauve-souris', 'Crabe', 'Hippocampe', 'Lézard', 'Araignée', 'Serpent venimeux', 'Pieuvre', 'Grenouille', 'Aigle', 'Molosse', 'Loup', 'Panthère', 'Poney', 'Mule', 'Sanglier', 'Ours noir', 'Pseudodragon', 'Diablotin', 'Quasit', 'Esprit follet'];
var sumSt = {};
function famList() {
var out = [];
FAM.forEach(function (n) { for (var i = 0; i < best().length; i++) if (best()[i].n === n) { out.push(best()[i]); break; } });
best().forEach(function (r) { if (r.custom && out.indexOf(r) < 0 && (r.k === 'Animaux' || /familier|compagnon/i.test((libById(r.lid) || {}).tags ? libById(r.lid).tags.join(' ') : ''))) out.push(r); });
return out;
}
function sumOf(id) { return sumSt[id] || (sumSt[id] = { q: '', cid: '', n: '', ac: '', hp: '', al: false, mem: false }); }
function oFromBest(r) { return { n: r.n, ac: r.c, hp: r.h, b: r.b == null ? 0 : r.b, cid: r.custom ? '' : r.i, libId: r.custom ? r.lid : '' }; }
function petC(e, owner) {
var p = e && e.x && e.x.pet;
if (!p || !p.n) return null;
var k = makeC({ n: p.n, ac: int(p.ac, 10), hp: Math.max(1, int(p.hp, 1)), b: int(p.b, 0), cid: p.cid || '', libId: p.libId || '' }, 'mj', owner.init, p.n, p.n);
k.owner = owner.id; k.atk = String(p.atk || '').slice(0, 200);
return k;
}
function savePet(entry, o) {
if (!entry || entry.kind !== 'pj') return;
var n = JSON.parse(JSON.stringify(entry));
n.x = n.x || {};
if (o) n.x.pet = { n: o.n, ac: int(o.ac, 10), hp: Math.max(1, int(o.hp, 1)), b: int(o.b, 0), cid: o.cid || '', libId: o.libId || '', atk: String(o.atk || '').slice(0, 200) };
else delete n.x.pet;
libSave(n);
}
function summon(owner, o, already, mem) {
var base = String(o.n || 'Familier').slice(0, 40), cnt = S.combatants.filter(function (x) { return x.base === base; }).length;
var k = makeC({ n: base, ac: Math.max(0, int(o.ac, 10)), hp: Math.max(1, int(o.hp, 1)), b: int(o.b, 0), cid: o.cid || '', libId: o.libId || '' }, 'mj', owner.init, cnt ? base + ' ' + (cnt + 1) : base, base);
k.owner = owner.id; k.atk = String(o.atk || '').slice(0, 200);
mutate(function () { S.combatants.push(k); }, already ? owner.name + ' a déjà son compagnon : ' + k.name + ' (il joue juste après)' : owner.name + ' invoque ' + k.name + ' (il joue juste après)');
if (mem) savePet(libFor(owner), o);
}
function sumHTML(c) {
var s = sumOf(c.id), q = fold(s.q.trim()), res;
if (q) res = best().filter(function (r) { return fold(r.n + ' ' + r.e).indexOf(q) >= 0; }).slice(0, 12); else res = famList().slice(0, 30);
var e = libFor(c), pet = e && e.x && e.x.pet;
return '<div class="sumbox"><b>Familier ou compagnon de ' + esc(c.name) + '</b><p class="hint">Il joue juste après lui, avec la même initiative.</p>' +
'<input type="search" data-sum="q" data-key="sumq:' + esc(c.id) + '" placeholder="Chercher dans le bestiaire (chat, loup…)" value="' + esc(s.q) + '" aria-label="Chercher une créature">' +
'<div class="chips">' + res.map(function (r) { return '<button type="button" class="chip' + (s.cid === r.i ? ' on' : '') + '" data-act="sumpick" data-r="' + esc(r.i) + '">' + esc(r.n) + '</button>'; }).join('') + '</div>' +
'<div class="editgrid"><label class="wide">Nom<input type="text" data-sum="n" data-key="sumn:' + esc(c.id) + '" value="' + esc(s.n) + '"></label>' +
'<label>CA<input type="number" inputmode="numeric" data-sum="ac" data-key="suma:' + esc(c.id) + '" value="' + esc(s.ac) + '"></label>' +
'<label>PV<input type="number" inputmode="numeric" data-sum="hp" data-key="sumh:' + esc(c.id) + '" value="' + esc(s.hp) + '"></label>' +
'<label class="wide">Attaque (facultatif)<input type="text" data-sum="atk" data-key="suma2:' + esc(c.id) + '" placeholder="Morsure +4 (1d6+2 perforant)" value="' + esc(s.atk || '') + '"></label></div>' +
'<label class="check"><input type="checkbox" data-sum="al"' + (s.al ? ' checked' : '') + '> Déjà invoqué (pas de message d\'invocation)</label>' +
(e && e.kind === 'pj' ? '<label class="check"><input type="checkbox" data-sum="mem"' + (s.mem ? ' checked' : '') + '> Garder sur la fiche : il rejoindra ses prochains combats</label>' : '') +
'<div class="btnrow"><button type="button" class="btn sm primary" data-act="sumgo">Ajouter au combat</button>' + (pet ? '<button type="button" class="btn sm" data-act="petforget">Oublier ' + esc(pet.n) + ' (fiche)</button>' : '') + '</div></div>';
}
function initials(n) {
var p = String(n).trim().split(/\s+/);
return ((p[0] ? p[0].charAt(0) : '?') + (p[1] ? p[1].charAt(0) : '')).toUpperCase();
}
function avatar(img, name, kind, size) {
var inner = img ? '<img alt="" src="' + img + '">' : '<span class="ph">' + esc(initials(name)) + '</span>';
return '<span class="avatar ' + kind + (size ? ' ' + size : '') + '">' + inner + '</span>';
}

var ROLE_TAGS = ['PJ', 'PNJ', 'Monstre', 'Animal'];
var ROLE_CAT = { 'PJ': '', 'PNJ': 'PNJ', 'Monstre': 'Monstres', 'Animal': 'Animaux' };
var ROLE_HINT = { 'PJ': 'Les joueuses peuvent le choisir, le jouer et le modifier.', 'PNJ': 'Seul le MJ peut le modifier.', 'Monstre': 'Seul le MJ peut le modifier.', 'Animal': 'Seul le MJ peut le modifier.' };
var SUG_TAGS = ['Allié', 'Ennemi', 'Neutre', 'Boss', 'Élite', 'Sbire', 'Légendaire', 'Familier', 'Invocation', 'Compagnon', 'Marchand', 'Guilde Orlyris', 'Cirque', 'Culte', 'Quête', 'Mort-vivant', 'Humanoïde', 'Bête', 'Dragon', 'Fiélon', 'Féerique', 'Élémentaire', 'Géant', 'Aberration', 'Artificiel', 'Plante', 'Vase', 'Volant', 'Aquatique', 'Soigneur', 'Tank', 'Lanceur de sorts', 'Discret', 'Absent'];
function cleanTags(a) {
var out = [];
(Array.isArray(a) ? a : []).forEach(function (t) { t = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 24); if (t && out.indexOf(t) < 0 && out.length < 14) out.push(t); });
return out;
}
function roleOfTags(tags) { for (var i = 0; i < tags.length; i++) if (ROLE_TAGS.indexOf(tags[i]) >= 0) return tags[i]; return ''; }
function defaultRole(x) { return x.kind === 'pj' ? 'PJ' : x.cat === 'PNJ' ? 'PNJ' : x.cat === 'Animaux' ? 'Animal' : 'Monstre'; }
function hasTag(e, t) { return !!(e && e.tags && e.tags.indexOf(t) >= 0); }
function roleOfEntry(e) { return e ? (roleOfTags(e.tags || []) || defaultRole(e)) : ''; }
function tagPills(tags, role) {
return (role ? '<span class="tgp role">' + esc(role) + '</span>' : '') + tags.filter(function (t) { return ROLE_TAGS.indexOf(t) < 0; }).map(function (t) { return '<span class="tgp">' + esc(t) + '</span>'; }).join('');
}
function allTagNames() {
var seen = {}, out = [];
SUG_TAGS.forEach(function (t) { if (!seen[t]) { seen[t] = 1; out.push(t); } });
lib.forEach(function (e) { (e.tags || []).forEach(function (t) { if (ROLE_TAGS.indexOf(t) < 0 && !seen[t]) { seen[t] = 1; out.push(t); } }); });
return out;
}
var TERR = {
s: { n: 'Dalles', c: 'tr-s' }, w: { n: 'Planches', c: 'tr-w' }, g: { n: 'Herbe', c: 'tr-g' }, d: { n: 'Terre', c: 'tr-d' }, a: { n: 'Sable', c: 'tr-a' },
n: { n: 'Neige', c: 'tr-n' }, c: { n: 'Tapis', c: 'tr-c' }, e: { n: 'Eau', c: 'tr-e', df: 1, bk: 1 }, m: { n: 'Boue', c: 'tr-m', df: 1 }, l: { n: 'Lave', c: 'tr-l', df: 1, bk: 1 },
i: { n: 'Glace', c: 'tr-i', df: 1 }, r: { n: 'Gravats', c: 'tr-r', df: 1 }, v: { n: 'Abîme', c: 'tr-v', bk: 1 }
};
var TERR_ORDER = 'swgdancemlirvpqhtf';
TERR.p = { n: 'Pavés', c: 'tr-p' }; TERR.q = { n: 'Grandes dalles', c: 'tr-q' }; TERR.h = { n: 'Prairie', c: 'tr-h' }; TERR.t = { n: 'Lande', c: 'tr-t' }; TERR.f = { n: 'Parquet', c: 'tr-f' };
var PRG = ['Structures', 'Mobilier', 'Nature', 'Mystique', 'Pièges', 'Trésors', 'Repères', '⭐ Perso', '🍺 Taverne', '🏘 Village', '🛋 Mobilier (dessus)', '🔥 Feux', '⚰ Cimetière', '🌉 Ponts', '🐾 Vie & PNJ', '🍻 Sur les tables', '💡 Lumières'];
var PRO = [0, 1, 15, 10, 8, 9, 14, 2, 11, 16, 12, 13, 3, 4, 5, 6, 7];
var PR = {
door: { e: '🚪', n: 'Porte', g: 0, op: 'door', ls: 1 }, gate: { e: '🚧', n: 'Herse', g: 0, op: 'door' }, stairs: { e: '🪜', n: 'Escalier / échelle', g: 0, op: 'portal' },
pillar: { e: '🏛️', n: 'Colonne', g: 0, bl: 1, ls: 1 }, tent: { e: '⛺', n: 'Tente', g: 0, bl: 1 }, hut: { e: '🛖', n: 'Cabane', g: 0, bl: 1, ls: 1 }, sign: { e: '🪧', n: 'Panneau', g: 0, op: 'read', bl: 1 },
table: { e: '🍽️', n: 'Table', g: 1, bl: 1 }, chair: { e: '🪑', n: 'Chaise', g: 1 }, bed: { e: '🛏️', n: 'Lit', g: 1, bl: 1 }, shelf: { e: '📚', n: 'Étagère', g: 1, bl: 1, op: 'read' },
barrel: { e: '🛢️', n: 'Tonneau', g: 1, bl: 1 }, crate: { e: '📦', n: 'Caisse', g: 1, bl: 1 }, vase: { e: '🏺', n: 'Vase', g: 1 }, mirror: { e: '🪞', n: 'Miroir', g: 1 },
rack: { e: '🗡️', n: 'Râtelier d\'armes', g: 1, bl: 1 }, anvil: { e: '⚒️', n: 'Enclume', g: 1, bl: 1 }, pot: { e: '🍲', n: 'Marmite', g: 1, bl: 1 },
brazier: { e: '🔥', n: 'Brasier', g: 1, bl: 1, lt: 1 }, candle: { e: '🕯️', n: 'Bougie', g: 1, lt: 1 }, lantern: { e: '🏮', n: 'Lanterne', g: 1, lt: 1 },
pine: { e: '🌲', n: 'Sapin', g: 2, bl: 1 }, tree: { e: '🌳', n: 'Arbre', g: 2, bl: 1 }, bush: { e: '🌿', n: 'Buisson', g: 2 }, rock: { e: '🪨', n: 'Rocher', g: 2, bl: 1, ls: 1 },
shroom: { e: '🍄', n: 'Champignons', g: 2 }, flower: { e: '🌸', n: 'Fleurs', g: 2 }, log: { e: '🪵', n: 'Tronc', g: 2, bl: 1 }, camp: { e: '🏕️', n: 'Feu de camp', g: 2, lt: 1 },
crystal: { e: '🔮', n: 'Cristal', g: 3, bl: 1, lt: 1, op: 'use' }, portal: { e: '🌀', n: 'Portail', g: 3, op: 'portal', lt: 1 }, statue: { e: '🗿', n: 'Statue', g: 3, bl: 1 },
grave: { e: '🪦', n: 'Tombe', g: 3, bl: 1, op: 'read' }, coffin: { e: '⚰️', n: 'Cercueil', g: 3, bl: 1, op: 'chest' }, rune: { e: '✨', n: 'Runes', g: 3, op: 'use', lt: 1 },
fount: { e: '⛲', n: 'Fontaine', g: 3, bl: 1, op: 'use' }, book: { e: '📖', n: 'Grimoire', g: 3, op: 'read' }, skull: { e: '💀', n: 'Ossements', g: 3 }, bones: { e: '🦴', n: 'Os', g: 3 },
blood: { e: '🩸', n: 'Sang', g: 3 }, web: { e: '🕸️', n: 'Toile d\'araignée', g: 3 },
lever: { e: '🕹️', n: 'Levier', g: 4, bl: 1, op: 'lever' }, plate: { e: '🔘', n: 'Plaque de pression', g: 4, op: 'plate' }, trap: { e: '🪤', n: 'Piège', g: 4, op: 'trap', hid: 1 },
spikes: { e: '🔻', n: 'Pointes', g: 4, op: 'trap' }, pit: { e: '🕳️', n: 'Fosse', g: 4, op: 'trap' }, bell: { e: '🔔', n: 'Cloche d\'alarme', g: 4, op: 'use' },
chest: { e: '🧰', n: 'Coffre', g: 5, bl: 1, op: 'chest' }, gold: { e: '💰', n: 'Trésor', g: 5, op: 'chest' }, gem: { e: '💎', n: 'Gemme', g: 5, op: 'chest' },
key: { e: '🗝️', n: 'Clé', g: 5, op: 'chest' }, potion: { e: '🧪', n: 'Potion', g: 5, op: 'chest' }, scroll: { e: '📜', n: 'Parchemin', g: 5, op: 'read' },
spawna: { e: '⭐', n: 'Départ des joueuses', g: 6, mk: 1 }, spawne: { e: '👹', n: 'Départ des monstres', g: 6, mk: 1 }, flag: { e: '🚩', n: 'Repère', g: 6 },
lum_torche: { e: '🔥', n: 'Lumière de torche', g: 16, mk: 1, li: 1, lr: 3, lcl: 'w' }, lum_lampe: { e: '🏮', n: 'Lumière de lanterne', g: 16, mk: 1, li: 1, lr: 4, lcl: 'w' },
lum_lune: { e: '🌙', n: 'Clair de lune', g: 16, mk: 1, li: 1, lr: 6, lcl: 'c' }, lum_magie: { e: '✨', n: 'Lueur magique', g: 16, mk: 1, li: 1, lr: 3, lcl: 'm' },
lum_feu: { e: '🔴', n: 'Lueur rougeoyante', g: 16, mk: 1, li: 1, lr: 4, lcl: 'r' }, lum_vert: { e: '🟢', n: 'Lueur verte', g: 16, mk: 1, li: 1, lr: 3, lcl: 'g' }, lum_soleil: { e: '☀️', n: 'Grande lumière', g: 16, mk: 1, li: 1, lr: 9, lcl: 'h' }, note: { e: '📍', n: 'Note du MJ', g: 6, mk: 1 }
};
var LCOL = { w: ['Chaude (feu)', '255,200,110'], h: ['Blanche', '255,250,235'], c: ['Froide (lune)', '150,190,255'], m: ['Magique (violet)', '190,140,255'], r: ['Rouge', '255,110,80'], g: ['Verte', '130,255,170'] };
var AMBS = [['', 'Plein jour'], ['dusk', 'Crépuscule'], ['night', 'Nuit'], ['dark', 'Obscurité']];
var SKILLS = ['Athlétisme', 'Acrobaties', 'Discrétion', 'Escamotage', 'Arcanes', 'Histoire', 'Investigation', 'Nature', 'Religion', 'Dressage', 'Intuition', 'Médecine', 'Perception', 'Survie', 'Persuasion', 'Tromperie', 'Intimidation', 'Représentation', 'Outils de voleur', 'Force brute'];
var CI_RE = /^c_[a-z0-9]{1,10}$/, CI_IMG = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+\/=]{20,14000}$/, OPS = ['door', 'chest', 'lever', 'plate', 'trap', 'use', 'read', 'portal'];
var OP_NAMES = [['', 'Aucune (décor)'], ['door', 'Porte (s\'ouvre / se ferme)'], ['chest', 'Coffre / trésor'], ['lever', 'Levier'], ['plate', 'Plaque de pression'], ['trap', 'Piège'], ['use', 'Objet utilisable (soin, effet…)'], ['read', 'À lire / examiner'], ['portal', 'Portail / escalier']];
var CIL = {};
function normKind(o) {
if (!o || typeof o !== 'object') return null;
var op = OPS.indexOf(o.op) >= 0 ? o.op : '', k = { e: String(o.e || '').slice(0, 8) || '📦', n: String(o.n || 'Objet').trim().slice(0, 30) || 'Objet', g: 7, custom: 1 };
if (CI_IMG.test(String(o.img || ''))) k.img = o.img;
if (o.bl) k.bl = 1; if (o.ls) k.ls = 1; if (o.lt) k.lt = 1; if (o.hid) k.hid = 1; if (o.cn) k.cn = [-1, -1, 1, 1]; if (o.ti) k.ti = 1; if (o.sf) k.sf = 1; if (op) k.op = op;
return k;
}
function cleanCI(ci) {
var out = {}, n = 0;
if (ci && typeof ci === 'object' && !Array.isArray(ci)) Object.keys(ci).forEach(function (id) { if (n >= 24 || !CI_RE.test(id) || PR[id]) return; var k = normKind(ci[id]); if (k) { out[id] = k; n++; } });
return out;
}
function kindOf(k) { return PR[k] || (S && S.map && S.map.ci && S.map.ci[k]) || CIL[k] || null; }
function clp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function mapRows(a, w, h, ok, fill) {
var out = [], y, x;
for (y = 0; y < h; y++) {
var r = Array.isArray(a) && typeof a[y] === 'string' ? a[y] : '', s = '';
for (x = 0; x < w; x++) { var ch = r.charAt(x); s += ch && ok(ch) ? ch : fill; }
out.push(s);
}
return out;
}
function fnum(v, lo, hi, d) { var n = parseFloat(v); if (!isFinite(n)) n = d; return Math.min(hi, Math.max(lo, Math.round(n * 100) / 100)); }
function normBg(b, w, h) {
if (!b || typeof b !== 'object') return null;
var u = String(b.u || '');
if (!(u === 'g' || /^a:[\w-]{4,64}$/.test(u))) return null;
return { u: u, x: fnum(b.x, -60, 120, 0), y: fnum(b.y, -60, 120, 0), w: fnum(b.w, 1, 200, w), h: fnum(b.h, 1, 200, h) };
}
function normProp(p, w, h, ci) {
if (!p || typeof p !== 'object' || !(PR[p.k] || (ci && ci[p.k]))) return null;
var x = int(p.x, -1), y = int(p.y, -1);
if (x < 0 || y < 0 || x >= w || y >= h) return null;
var o = {
id: String(p.id || '').replace(/[^\w-]/g, '').slice(0, 12) || uid(), k: String(p.k), x: x, y: y, n: String(p.n || '').slice(0, 40), t: String(p.t || '').slice(0, 400),
v: p.v === 0 || p.v === '0' || p.v === false ? 0 : 1, st: p.st ? 1 : 0, lc: p.lc ? 1 : 0, sk: String(p.sk || '').slice(0, 24), dc: clp(int(p.dc, 0), 0, 40), hp: clp(int(p.hp, 0), -200, 200),
us: clp(int(p.us, -1), -1, 99), lt: String(p.lt || '').slice(0, 240), lk: String(p.lk || '').replace(/[^\w-]/g, '').slice(0, 12), dm: String(p.dm || '').slice(0, 60)
};
if (p.wd === 0 || p.wd === 1 || p.wd === '0' || p.wd === '1') o.wd = int(p.wd, 1) ? 1 : 0;
var fx = fnum(p.dx, -1, 1, 0), fy = fnum(p.dy, -1, 1, 0), fs = fnum(p.sc, 0.25, 4, 1), fr = Math.round(fnum(p.rt, -180, 180, 0));
if (p.lr != null) o.lr = clp(int(p.lr, 3), 1, 14); if (LCOL[p.lcl]) o.lcl = p.lcl;
if (fx) o.dx = fx; if (fy) o.dy = fy; if (fs !== 1) o.sc = fs; if (fr) o.rt = fr;
return o;
}
function normLayers(m, w, h, ci, seen, used) {
function inb(k) { var p = k.split(','); return int(p[0], 0) < w && int(p[1], 0) < h; }
var L = {
wl: strList(m.wl).filter(inb), iw: strList(m.iw).filter(inb), io: strList(m.io).filter(inb), df: strList(m.df).filter(inb),
tr: mapRows(m.tr, w, h, function (c) { return c === '.' || !!TERR[c]; }, '.'), fg: mapRows(m.fg, w, h, function (c) { return c === '0' || c === '1'; }, '0'), ex: mapRows(m.ex, w, h, function (c) { return c === '0' || c === '1'; }, '0'),
ok: strList(m.ok).filter(inb), tp: String(m.tp || '').replace(/[^elv]/g, '').replace(/(.)(?=.*\1)/g, ''),
am: /^(dusk|night|dark)$/.test(String(m.am || '')) ? String(m.am) : '', pr: [], bg: normBg(m.bg, w, h)
};
(Array.isArray(m.pr) ? m.pr : []).slice(0, 200).forEach(function (p) {
var q = normProp(p, w, h, ci);
if (!q) return;
while (seen[q.id]) q.id = uid();
seen[q.id] = 1; L.pr.push(q); if (ci[q.k]) used[q.k] = 1;
});
return L;
}
function normalizeMap(m) {
if (!m || typeof m !== 'object') return null;
var w = clp(int(m.w, 14), 6, 40), h = clp(int(m.h, 9), 4, 28), seen = {}, ci = cleanCI(m.ci), used = {};
var out = normLayers(m, w, h, ci, seen, used);
out.on = !!m.on; out.w = w; out.h = h; out.ci = {};
out.fa = clp(int(m.fa, 0), 0, 2); out.fr = clp(int(m.fr, 8), 2, 20); out.nm = String(m.nm || '').slice(0, 40); out.f0 = String(m.f0 || '').slice(0, 30); out.fl = [];
(Array.isArray(m.fl) ? m.fl : []).slice(0, 5).forEach(function (f) {
if (!f || typeof f !== 'object') return;
var L = normLayers(f, w, h, ci, seen, used);
L.nm = String(f.nm || '').slice(0, 30);
out.fl.push(L);
});
Object.keys(used).forEach(function (k) { out.ci[k] = ci[k]; });
return out;
}
function strList(a) { return (Array.isArray(a) ? a : []).filter(function (k) { return /^\d{1,2},\d{1,2}$/.test(String(k)); }).map(String).slice(0, 1200); }
function normalize(st) {
var out = { round: Math.max(1, int(st.round, 1)), activeId: st.activeId || null, example: !!st.example, map: normalizeMap(st.map), done: Array.isArray(st.done) ? st.done.map(function (x) { return String(x).slice(0, 40); }).slice(0, 40) : [], won: st.won && st.won.n ? { n: int(st.won.n, 0), r: int(st.won.r, 1) } : null, env: /^[a-z]{3,12}$/.test(String(st.env || '')) ? String(st.env) : '', fx: st.fx && typeof st.fx === 'object' ? { n: int(st.fx.n, 0), k: String(st.fx.k || '').slice(0, 8), src: String(st.fx.src || '').slice(0, 40), dst: String(st.fx.dst || '').slice(0, 40), v: int(st.fx.v, 0), txt: String(st.fx.txt || '').slice(0, 160), cap: String(st.fx.cap || '').slice(0, 40) } : { n: 0, k: '', src: '', dst: '', v: 0, txt: '' }, gap: st.gap ? 1 : 0, gapN: String(st.gapN || '').slice(0, 40), combatants: [], log: Array.isArray(st.log) ? st.log.slice(0, 40) : [] };
if (st.mode === 'full' || st.mode === 'simple') out.mode = st.mode;
if (window.tylCoups && Array.isArray(st.coups) && st.coups.length) out.coups = window.tylCoups.cleanCoups(st.coups);
if (window.tylCoups && Array.isArray(st.attente) && st.attente.length) out.attente = window.tylCoups.cleanAttente(st.attente);
out.oa = (Array.isArray(st.oa) ? st.oa : []).filter(function (o) { return o && o.id && o.m && o.h; }).slice(0, 8).map(function (o) { return { id: String(o.id).slice(0, 20), m: String(o.m).slice(0, 40), h: String(o.h).slice(0, 40) }; });
(Array.isArray(st.combatants) ? st.combatants : []).forEach(function (c) {
if (!c || typeof c !== 'object') return;
out.combatants.push({
p: Array.isArray(c.p) && c.p.length === 2 ? [int(c.p[0], 0), int(c.p[1], 0)] : null, fl: clp(int(c.fl, 0), 0, 5), mv: Math.max(0, int(c.mv, 0)), dash: int(c.dash, 0) ? 1 : 0, md: int(c.md, 0) ? 1 : 0, dg: int(c.dg, 0) ? 1 : 0,
id: c.id || uid(), name: String(c.name || 'Combattant'), base: String(c.base || c.name || 'Combattant'), libId: String(c.libId || ''), cid: String(c.cid || ''), owner: String(c.owner || ''),
kind: c.kind === 'pj' ? 'pj' : 'mj', ac: int(c.ac, 10), hp: int(c.hp, 0), max: Math.max(1, int(c.max, 1)),
temp: Math.max(0, int(c.temp, 0)), b: int(c.b, 0), init: int(c.init, 0), ex: Math.max(0, Math.min(6, int(c.ex, 0))),
conds: Array.isArray(c.conds) ? c.conds.slice() : [], notes: String(c.notes || ''), tags: cleanTags(c.tags),
pw: c.pw && typeof c.pw === 'object' && !Array.isArray(c.pw) ? c.pw : {}, lg: c.lg && typeof c.lg === 'object' ? { max: Math.max(1, int(c.lg.max, 3)), used: Math.max(0, int(c.lg.used, 0)) } : null, atk: String(c.atk || '').slice(0, 200), dsv: !!c.dsv,
ds: { s: int(c.ds && c.ds.s, 0), f: int(c.ds && c.ds.f, 0) },
pa: cleanPA(c.pa), lr: cleanLR(c.lr), sh: Math.max(0, Math.min(5, int(c.sh, 0))), co: window.tylCoups ? window.tylCoups.cleanCo(c.co) : null,
eco: { g: Math.max(0, Math.min(3, int(c.eco && c.eco.g, 0))), a: int(c.eco && c.eco.a, 0) ? 1 : 0, n: Math.max(0, int(c.eco && c.eco.n, 0)), b: int(c.eco && c.eco.b, 0) ? 1 : 0, r: int(c.eco && c.eco.r, 0) ? 1 : 0, bs: Math.min(2, Math.max(0, int(c.eco && c.eco.bs, 0))) }
});
var lc = out.combatants[out.combatants.length - 1];
if (c.ko) lc.ko = c.ko === 2 ? 2 : 1;   /* « Inconscient » posé par l'appli à 0 PV (retiré au soin) */
if (Array.isArray(c.cr) && c.cr.length) lc.cr = c.cr.map(function (x) { return Math.max(1, Math.min(999, int(x, 10))); }).slice(-6);   /* rappels de concentration en attente (DD) */
if (Array.isArray(c.dur) && c.dur.length) { var dn = window.tylCS && window.tylCS.durNorm ? window.tylCS.durNorm(c.dur) : []; if (dn.length) lc.dur = dn; }   /* durées d'effets en rounds (lot 4) */
if (c.hid) out.combatants[out.combatants.length - 1].hid = 1;
});
var nF = out.map && out.map.fl ? 1 + out.map.fl.length : 1;
out.combatants.forEach(function (c) { if (c.fl >= nF) { c.fl = 0; } });
return out;
}
function normLib(x, id) {
var img = typeof x.img === 'string' && IMG_RE.test(x.img) ? x.img : '';
var tg = cleanTags(x.tags), role = roleOfTags(tg) || defaultRole(x);
tg = [role].concat(tg.filter(function (t) { return ROLE_TAGS.indexOf(t) < 0; }));
if (role === 'PJ') x = Object.assign({}, x, { cat: '' }); else if (!x.cat || x.cat !== ROLE_CAT[role]) x = Object.assign({}, x, { cat: ROLE_CAT[role] });
var nl = { id: String(id), tags: tg, kind: role === 'PJ' ? 'pj' : 'mj', name: String(x.name || 'Sans nom'), ac: int(x.ac, 10), hp: Math.max(1, int(x.hp, 1)), b: int(x.b, 0), notes: String(x.notes || ''), img: img,
ct: String(x.ct || ''), x: x.x && typeof x.x === 'object' && !Array.isArray(x.x) ? x.x : null,
cat: ['Monstres', 'Animaux', 'PNJ'].indexOf(x.cat) >= 0 ? x.cat : '', type: String(x.type || ''), fp: String(x.fp || ''), z: ['TP', 'P', 'M', 'G', 'TG', 'Gig'].indexOf(x.z) >= 0 ? x.z : 'M' };
if (x.hpc != null) nl.hpc = int(x.hpc, 0); if (x.hpt != null) nl.hpt = int(x.hpt, 0);   /* lot 7 : PV actuels / temporaires (pv-modele.js) */
return nl;
}
function sortLib() { lib.sort(function (a, b) { return a.name.localeCompare(b.name, 'fr'); }); }

function setSync(state) { syncState = state; renderSync(); }
function renderSync() {
var t = { loading: 'Chargement…', shared: 'Partagé et sauvegardé', local: 'Sauvegarde sur cet appareil seulement', error: 'Échec de la sauvegarde, réessaie', readonly: 'Lecture seule : tu ne peux pas modifier ce combat' };
$('sync').textContent = t[syncState] || '';
if ($('psync')) $('psync').textContent = t[syncState] || '';
}
function save() {
try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { /* stockage indisponible */ }
if (docRef && !csLave) { dbDirty = true; clearTimeout(dbTimer); dbTimer = setTimeout(flushDb, 120); try { if (window.tylPV) window.tylPV.mirror(); } catch (e) { /* ignoré */ } }
}
function flushDb() {
if (csLave) { dbDirty = false; return; }
if (dbBusy || !dbDirty || !docRef) return;
dbBusy = true; dbDirty = false;
var ser = JSON.stringify(S);
lastSer = ser;
var wts = Date.now(), wfail = false;
docRef.set({ state: JSON.parse(ser), updatedAt: wts }).then(function () {
setSync('shared');
fast.lastTs = wts;
if (role !== 'joueur' && mayProcess()) fastEmit('sync', { t: wts });
}).catch(function (e) {
if (e && e.code === 'invalid_argument') setSync('readonly');
else { setSync('error'); wfail = true; dbDirty = true; }
}).then(function () {
dbBusy = false;
if (dbDirty) { clearTimeout(dbTimer); dbTimer = setTimeout(flushDb, wfail ? 3000 : 40); }
});
}
function onRemote(snap) {
if (snap.metadata && snap.metadata.hasPendingWrites) return;
var first = !loaded;
loaded = true;
if (snap.exists) {
var data = snap.data();
var st = data && data.state;
if (data && data.updatedAt) fast.lastTs = data.updatedAt;
if (st && Array.isArray(st.combatants) && !dbDirty && !dbBusy) {
var ser = JSON.stringify(st);
if (ser !== lastSer) { try { if (csMustLave()) { lastSer = ser; csRaw = st; csRawAt = data.updatedAt || Date.now(); csPlayerApply(); } else { var ns = normalize(st); lastSer = ser; S = ns; csLave = false; csRaw = st; csRawAt = data.updatedAt || Date.now(); undoStack = []; redoStack = []; if (role === 'joueur' && pv.opt) optApply(); } } catch (err) { lastSer = ser; } }
}
} else if (first && localState) {
if (!csMustLave()) S = normalize(localState);
else if (!csPlayerApply()) { try { S = normalize(window.tylPJ.lave(localState)); csLave = true; } catch (err) { /* ignoré */ } }
}
if (syncState === 'loading' || syncState === 'error') setSync('shared');
render();
}

function csMustLave() { return !!window.tylPJ && isOwner !== true && (role === 'joueur' || isOwner === false); }
/* joueuse : S = vue publiée si elle est utilisable, sinon dernier combat/state lavé. Retourne vrai si S a été remplacé. */
function csPlayerApply() {
if (!csMustLave()) return false;
var P = window.tylPJ, v = null, ns = null;
try { v = P.view ? P.view() : null; if (v) ns = normalize(P.fromView(v)); else if (csRaw) ns = normalize(P.lave(csRaw)); } catch (e) { ns = null; }
if (!ns) return false;
S = ns; csLave = true; undoStack = []; redoStack = [];
if (role === 'joueur' && pv.opt) optApply();
return true;
}
/* changement de rôle ou de droits : redevenu MJ avec un S lavé => on reprend l'état réel (C1) ; devenu joueuse => on lave */
function csRoleSync() {
if (csMustLave()) { if (!csLave) csPlayerApply(); return; }
if (!csLave) return;
csLave = false;
if (csRaw) { try { S = normalize(csRaw); lastSer = JSON.stringify(csRaw); } catch (e) { lastSer = ''; } } else lastSer = '';
undoStack = []; redoStack = [];
fast.lastTs = 0; setTimeout(function () { pollState(true); }, 0);
}
/* action de joueuse appliquée hors de la pile « Annuler » du MJ (I2) : la même modification est reportée dans les états mémorisés */
function csQuiet(c, fn) {
fn(c);
function patch(list) { return list.map(function (ser) { try { var o = JSON.parse(ser), a = o && Array.isArray(o.combatants) ? o.combatants : [], i; for (i = 0; i < a.length; i++) if (a[i] && a[i].id === c.id) { fn(a[i]); return JSON.stringify(o); } } catch (e) { /* ignoré */ } return ser; }); }
undoStack = patch(undoStack); redoStack = patch(redoStack);
render(); save();
}

var toastT = 0, saveNote = '';
function toast(msg, err) {
try {
var el = document.getElementById('toast');
if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
el.textContent = msg; el.className = err ? 'err' : ''; el.hidden = false;
clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, err ? 9000 : 2600);
} catch (x) { /* ignoré */ }
}
function libMsg(text) {
var el = $('libmsg');
if (el) { el.textContent = text || ''; el.hidden = !text; }
if (text) toast(text, true);
}
function libOk() { if (saveNote) { toast(saveNote); saveNote = ''; } }
function persistLib() {
try { localStorage.setItem(LIB_LS, JSON.stringify(lib)); } catch (e) { libMsg('Stockage de cet appareil plein : retire une image.'); }
}
var cfl = null, pvEBase = null;
var CF_LBL = { name: 'nom', ac: 'CA', hp: 'PV', b: 'initiative', notes: 'notes', img: 'image', cat: 'catégorie', type: 'type', fp: 'FP', z: 'taille', tags: 'étiquettes', ct: 'catégorie',
'x.race': 'race', 'x.classes': 'classes', 'x.speed': 'vitesse', 'x.ab': 'caractéristiques', 'x.traits': 'traits', 'x.equip': 'équipement', 'x.sorts': 'sorts', 'x.abil': 'notes personnelles', 'x.atk': 'attaques', 'x.sheet': 'feuille de personnage', 'x.use': 'ressources', 'x.xp': 'expérience', 'x.niveau': 'niveau', 'x.classe': 'classe', 'x.sub': 'sous-classe', 'x.sub2': 'sous-classe 2', 'x.ac': 'CA', 'x.hp': 'PV', 'x.b': 'initiative' };
function sj(v) {
if (v === undefined) return 'u';
if (v === null || typeof v !== 'object') return JSON.stringify(v);
if (Array.isArray(v)) return '[' + v.map(sj).join(',') + ']';
return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + sj(v[k]); }).join(',') + '}';
}
function libDiff(body, ref) {
var ch = {}, keys = [];
Object.keys(body).forEach(function (k) {
if (k === 'x') return;
if (sj(body[k]) !== sj(ref ? ref[k] : undefined)) { ch[k] = body[k]; keys.push(k); }
});
if (body.x) Object.keys(body.x).forEach(function (xk) {
if (sj(body.x[xk]) !== sj(ref && ref.x ? ref.x[xk] : undefined)) { ch.x = ch.x || {}; ch.x[xk] = body.x[xk]; keys.push('x.' + xk); }
});
return { ch: ch, keys: keys };
}
function cfVal(o, k) { var pp = k.split('.'); return pp.length > 1 ? (o && o.x ? o.x[pp[1]] : undefined) : (o ? o[k] : undefined); }
function libSave(e, base, after, mode) {
var old = libById(e.id), tg = cleanTags(e.tags || (old && old.tags) || []);
try { if (old) shBakPut(old); } catch (er) { /* sauvegarde locale facultative */ }
var body = { tags: tg, kind: e.kind, name: e.name, ac: e.ac, hp: e.hp, b: e.b, notes: e.notes, img: e.img, cat: e.cat || '', type: e.type || '', fp: e.fp || '', z: e.z || 'M', ct: e.ct || (old && old.ct) || '' };
if (e.x) body.x = e.x; else if (old && old.x) body.x = old.x;
if (window.tylPV) window.tylPV.keep(body, e, old);   /* lot 7 : hpc / hpt conservés, plafonnés au PV max */
if (body.x && old && old.x && old.x.sheet && body.x.sheet === undefined) { body.x = Object.assign({}, body.x, { sheet: old.x.sheet }); }
if (libCol) {
libMsg('');
var fail = function (err) { saveNote = ''; libMsg(err && err.code === 'invalid_argument' ? 'Enregistrement impossible : tu es en lecture seule.' : 'Enregistrement impossible, réessaie.' + (err && (err.code || err.message) ? ' (' + (err.code || String(err.message).slice(0, 80)) + ')' : '')); };
if (old) {
var d = libDiff(body, base || old), conf = [];
if (base) d.keys = d.keys.filter(function (k) {
if (sj(cfVal(body, k)) !== sj(cfVal(old, k))) return true;
var pp = k.split('.'); if (pp.length > 1) { delete d.ch.x[pp[1]]; if (!Object.keys(d.ch.x).length) delete d.ch.x; } else delete d.ch[k];
return false;
});
if (base && mode !== 'mine') conf = d.keys.filter(function (k) { return sj(cfVal(old, k)) !== sj(cfVal(base, k)); });
if (conf.length) {
if (mode === 'theirs') {
conf.forEach(function (k) { var pp = k.split('.'); if (pp.length > 1) { delete d.ch.x[pp[1]]; if (!Object.keys(d.ch.x).length) delete d.ch.x; } else delete d.ch[k]; });
} else { cfl = { e: e, base: base, keys: conf, after: after }; renderCf(); return 'conflict'; }
}
cfl = null; renderCf();
if (old === e && !base) {
libCol.doc(e.id).set(body).then(libOk, fail);
} else if (!Object.keys(d.ch).length) { libOk();
} else if (Object.keys(d.ch).length) {
try { libCol.doc(e.id).update(d.ch).then(libOk, function (err) { libCol.doc(e.id).set(body).then(libOk, fail); }); } catch (x) { libCol.doc(e.id).set(body).then(libOk, fail); }
}
} else {
libCol.doc(e.id).set(body).then(libOk, fail);
}
} else {
var found = false;
e = normLib(Object.assign({}, e, { tags: tg }), e.id);
for (var i = 0; i < lib.length; i++) if (lib[i].id === e.id) { lib[i] = e; found = true; }
if (!found) lib.push(e);
sortLib(); persistLib(); render();
}
if (after) after();
return 'ok';
}
function renderCf() {
var el = $('cfBanner');
if (!el) return;
if (!cfl) { el.hidden = true; el.innerHTML = ''; return; }
var names = []; cfl.keys.forEach(function (k) { var l = CF_LBL[k] || k; if (names.indexOf(l) < 0) names.push(l); });
el.hidden = false;
el.innerHTML = '<b>« ' + esc(cfl.e.name || 'Cette fiche') + ' » a été modifiée par quelqu\'un d\'autre pendant que tu la modifiais.</b><span>Champs concernés : ' + esc(names.join(', ')) + '.</span><div class="btnrow"><button type="button" class="btn sm primary" data-cfl="mine">Garder ma version</button><button type="button" class="btn sm" data-cfl="theirs">Garder la version de l\'autre</button><button type="button" class="btn sm" data-cfl="cancel">Annuler (revenir à la fiche)</button></div>';
}
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-cfl]') : null;
if (!b || !cfl) return;
var c = cfl, a = b.getAttribute('data-cfl'); cfl = null; renderCf();
if (a === 'cancel') return;
libSave(c.e, c.base, c.after, a);
});
function libDelete(id) {
var before = lib;
lib = lib.filter(function (e) { return e.id !== id; });
if (libCol) {
var fail = function () { lib = before; sortLib(); render(); libMsg('Suppression impossible (droits ou connexion), réessaie.'); };
try { var pr = libCol.doc(id).delete(); if (pr && pr.catch) pr.catch(fail); } catch (x) { fail(); return; }
render();
} else {
persistLib(); render();
}
}
function cropDialog(img, cb) {
var old = document.getElementById('cropOv'); if (old) old.remove();
var F = Math.max(200, Math.min(300, window.innerWidth - 90));
var iw = img.width, ih = img.height;
var cover = Math.max(F / iw, F / ih), contain = Math.min(F / iw, F / ih);
var sc = cover, ox = (F - iw * sc) / 2, oy = (F - ih * sc) / 2;
var ov = document.createElement('div'); ov.id = 'cropOv';
ov.innerHTML = '<div class="cbox" role="dialog" aria-label="Recadrer l\'image"><h3>Recadrer l\'image</h3>' +
'<div class="cfr" style="width:' + F + 'px;height:' + F + 'px"><canvas width="' + F + '" height="' + F + '"></canvas></div>' +
'<label class="hint">Zoom<input type="range" min="0" max="100" value="' + Math.round(100 * Math.log(cover / contain) / Math.log(4 * cover / contain)) + '"></label>' +
'<p class="hint">Glisse l\'image pour la déplacer.</p>' +
'<div class="crow"><button type="button" class="btn sm" data-c="cancel">Annuler</button><button type="button" class="btn sm" data-c="full">Image entière</button><button type="button" class="btn sm primary" data-c="ok">Valider</button></div></div>';
document.body.appendChild(ov);
var cv = ov.querySelector('canvas'), ctx = cv.getContext('2d'), rg = ov.querySelector('input');
function clamp() {
var w = iw * sc, hh = ih * sc;
ox = w <= F ? (F - w) / 2 : Math.min(0, Math.max(F - w, ox));
oy = hh <= F ? (F - hh) / 2 : Math.min(0, Math.max(F - hh, oy));
}
function draw() {
clamp(); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, F, F);
ctx.drawImage(img, ox, oy, iw * sc, ih * sc);
}
function setZoom(ns) {
var cx = F / 2, cy = F / 2;
ox = cx - (cx - ox) * ns / sc; oy = cy - (cy - oy) * ns / sc; sc = ns; draw();
}
rg.addEventListener('input', function () {
setZoom(contain * Math.pow(4 * cover / contain, rg.value / 100));
});
var drag = null;
cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, ox: ox, oy: oy }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ignoré */ } });
cv.addEventListener('pointermove', function (e) { if (!drag) return; ox = drag.ox + e.clientX - drag.x; oy = drag.oy + e.clientY - drag.y; draw(); });
function end() { drag = null; }
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
cv.addEventListener('wheel', function (e) {
e.preventDefault();
var v = Math.max(0, Math.min(100, Number(rg.value) + (e.deltaY < 0 ? 4 : -4)));
rg.value = v; setZoom(contain * Math.pow(4 * cover / contain, v / 100));
}, { passive: false });
function encode(src, sx, sy, sw, sh, ow, oh) {
var c2 = document.createElement('canvas'); c2.width = ow; c2.height = oh;
var x2 = c2.getContext('2d'); x2.fillStyle = '#ffffff'; x2.fillRect(0, 0, ow, oh);
x2.drawImage(src, sx, sy, sw, sh, 0, 0, ow, oh);
var q = 0.82, out = c2.toDataURL('image/jpeg', q);
while (out.length > 150000 && q > 0.35) { q -= 0.1; out = c2.toDataURL('image/jpeg', q); }
return out;
}
ov.addEventListener('click', function (e) {
var a = e.target && e.target.getAttribute && e.target.getAttribute('data-c');
if (!a) return;
if (a === 'cancel') { ov.remove(); return; }
var out;
if (a === 'full') {
var r = Math.min(1, 320 / Math.max(iw, ih));
out = encode(img, 0, 0, iw, ih, Math.max(1, Math.round(iw * r)), Math.max(1, Math.round(ih * r)));
} else {
var O = 320, k = O / F, c3 = document.createElement('canvas'); c3.width = O; c3.height = O;
var x3 = c3.getContext('2d'); x3.fillStyle = '#fff'; x3.fillRect(0, 0, O, O);
x3.drawImage(img, ox * k, oy * k, iw * sc * k, ih * sc * k);
out = encode(c3, 0, 0, O, O, O, O);
}
ov.remove(); cb(out);
});
draw();
}
function fileToDataURL(file, cb) {
var reader = new FileReader();
reader.onerror = function () { libMsg('Image illisible.'); };
reader.onload = function () {
var img = new Image();
img.onerror = function () { libMsg('Image illisible.'); };
img.onload = function () { cropDialog(img, cb); };
img.src = reader.result;
};
reader.readAsDataURL(file);
}

function mutate(fn, msg) {
mutSeq++; redoStack = [];
undoStack.push(JSON.stringify(S));
if (undoStack.length > 30) undoStack.shift();
fn();
koSync(); durSync();
var text = typeof msg === 'function' ? msg() : msg;
if (text) S.log.unshift('Round ' + S.round + ' · ' + text);
S.log = S.log.slice(0, 40);
S.example = false;
mapPlaceNew(); checkVictory();
render();
save();
}
/* PJ (ou créature avec jets contre la mort) à 0 PV = « Inconscient » automatique, retiré au soin ; au-dessus de 0 PV, les jets contre la mort repartent de zéro.
   c.ko = 1 : l'état a été posé par l'appli (retiré au soin) ; c.ko = 2 : déjà posé à la main, ou retiré à la main à 0 PV (on n'y touche plus).
   Un Inconscient posé à la main reste donc après un soin. Les monstres sans jets contre la mort sont « hors combat » : rien. */
function koSync() {
var list = (S && S.combatants) || [];
for (var i = 0; i < list.length; i++) {
var c = list[i];
if (!c || !c.conds || !(c.kind === 'pj' || c.dsv)) continue;
if (c.hp <= 0) {
if (c.ko === 1 && c.conds.indexOf('Inconscient') < 0) c.ko = 2;
else if (!c.ko) { if (c.conds.indexOf('Inconscient') < 0) { c.conds.push('Inconscient'); c.ko = 1; } else c.ko = 2; }
} else {
if (c.ko === 1) c.conds = c.conds.filter(function (x) { return x !== 'Inconscient'; });
if (c.ko) delete c.ko;
if (c.ds && (c.ds.s || c.ds.f)) c.ds = { s: 0, f: 0 };
}
}
}
function undo() {
if (!undoStack.length) return;
mutSeq++;
redoStack.push(JSON.stringify(S)); if (redoStack.length > 30) redoStack.shift();
var md0 = S.mode, won0 = !!S.won; S = normalize(JSON.parse(undoStack.pop())); csKeepMode(md0);
if (won0 && !S.won && window.tylPV) window.tylPV.restart(S, true);   /* lot 7 : victoire annulée = les PJ repartent de leur fiche */
render(); save(); uxToast('↶ Action annulée');
}
function redo() {
if (!redoStack.length) return;
mutSeq++;
undoStack.push(JSON.stringify(S)); if (undoStack.length > 30) undoStack.shift();
var md1 = S.mode, won1 = !!S.won; S = normalize(JSON.parse(redoStack.pop())); csKeepMode(md1);
if (won1 && !S.won && window.tylPV) window.tylPV.restart(S, true);
render(); save(); uxToast('↷ Action rétablie');
}
function uxToast(t) {
var el = $('mjToast');
if (!el || role === 'joueur') return;
el.className = 'mj-toast info'; void el.offsetWidth; el.className = 'mj-toast show info'; el.textContent = t;
clearTimeout(mjToastT); mjToastT = setTimeout(function () { el.className = 'mj-toast info'; }, 2500);
}
document.addEventListener('keydown', function (e) {
if (role === 'joueur' || !(e.ctrlKey || e.metaKey) || e.altKey) return;
var t = e.target, tg = t && t.tagName, k = String(e.key).toLowerCase();
if (tg === 'TEXTAREA' || tg === 'SELECT' || (t && t.isContentEditable) || (tg === 'INPUT' && /^(text|number|search|password|email|url|tel|)$/.test(t.type || ''))) return;
if (!$('viewCombat') || $('viewCombat').offsetParent === null) return;
if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
});
function makeC(o, kind, init, name, base) {
var c0 = {
id: uid(), name: name, base: base, libId: o.libId || '', cid: o.cid || '', owner: o.owner || '', kind: kind, ac: o.ac, hp: o.hp, max: o.hp, temp: 0, b: o.b,
init: init != null ? init : d(20) + o.b, conds: [], notes: '', ds: { s: 0, f: 0 }
};
if (o.hid) c0.hid = 1;
if (kind === 'pj' && o.libId && o.hpc == null) { var fe = libById(o.libId); if (fe && fe.hpc != null) o = { hpc: fe.hpc, hpt: fe.hpt }; }   /* toute entrée liée à une fiche part des PV de la fiche */
if (kind === 'pj' && o.hpc != null && window.tylPV) window.tylPV.start(c0, o);   /* lot 7 : PV de départ = PV de la fiche */
return c0;
}
function addCreatures(o, kind, qty, init) {
var existing = S.combatants.filter(function (c) { return c.base === o.n; }).length;
var made = [];
for (var i = 0; i < qty; i++) {
var numbered = qty > 1 || existing > 0;
var name = numbered ? o.n + ' ' + (existing + i + 1) : o.n;
made.push(makeC(o, kind, init, name, o.n));
}
var pets = [];
if (kind === 'pj' && o.libId) made.forEach(function (c) { var pc = petC(libById(o.libId), c); if (pc) pets.push(pc); });
mutate(function () { made.forEach(function (c) { S.combatants.push(c); }); pets.forEach(function (c) { S.combatants.push(c); }); }, function () {
return 'Ajout : ' + (qty > 1 ? qty + ' × ' + o.n : o.n);
});
}
function entryToO(e) { return { n: e.name, ac: e.ac, hp: e.hp, b: e.b, libId: e.id, hpc: e.hpc, hpt: e.hpt }; }
function addGroup() {
var present = {};
S.combatants.forEach(function (c) { if (c.kind === 'pj') { present[c.base] = true; if (c.libId) present[c.libId] = true; } });
var todo = lib.filter(function (e) { return e.kind === 'pj' && !present[e.name] && !present[e.id]; });
if (!todo.length) return;
mutate(function () { todo.forEach(function (e) { var cc = makeC(entryToO(e), 'pj', null, e.name, e.name), pc = petC(e, cc); S.combatants.push(cc); if (pc) S.combatants.push(pc); }); }, 'Le groupe rejoint le combat');
}
function ecoOf(c) { var e = (c && c.eco) || {}; return { g: Math.max(0, Math.min(3, int(e.g, 0))), a: int(e.a, 0) ? 1 : 0, n: Math.max(0, int(e.n, 0)), b: int(e.b, 0) ? 1 : 0, r: int(e.r, 0) ? 1 : 0, bs: Math.min(2, Math.max(0, int(e.bs, 0))) }; }
function ecoReset(c) { if (c) { if (c.conds && c.conds.indexOf('Esquive') >= 0) c.conds = c.conds.filter(function (x) { return x !== 'Esquive'; }); c.eco = { a: 0, n: 0, b: 0, r: 0, bs: 0, g: 0 }; c.mv = 0; c.dash = 0; c.md = 0; c.dg = 0; c.lr = null; if (c.sh) { c.ac = Math.max(0, int(c.ac, 10) - c.sh); c.sh = 0; } } }
function extraAtk(c) {
var e = c ? libFor(c) : null, best = 1;
try {
var mm = /(?:multiattaque|attaques? multiples?)[^\n]{0,200}?\b(deux|trois|quatre|cinq|six|\d)\s+attaques/i.exec(ctext(c));
if (mm) best = Math.max(1, Math.min(6, { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 }[mm[1].toLowerCase()] || int(mm[1], 1)));
} catch (x0) { /* ignoré */ }
if (!e || !e.x) return best;
classesFromX(e.x).forEach(function (k) {
var lv = int(k.lv, 0);
if (k.n === 'Guerrier') best = Math.max(best, lv >= 20 ? 4 : lv >= 11 ? 3 : lv >= 5 ? 2 : 1);
else if (/^(Barbare|Paladin|Rôdeur|Moine)$/.test(k.n) && lv >= 5) best = Math.max(best, 2);
else if (k.n === 'Barde' && lv >= 6 && /vaillance|bravoure|valor/i.test(k.sub + ' ' + k.sub2)) best = Math.max(best, 2);
});
return best;
}
function critMin(c) {
var e = c ? libFor(c) : null, m = 20;
if (!e || !e.x) return m;
classesFromX(e.x).forEach(function (k) { if (k.n === 'Guerrier' && k.sub === 'Champion' && k.lv >= 3) m = Math.min(m, k.lv >= 15 ? 18 : 19); });
return m;
}
function canJoin() { return !S.example || !!(S.activeId && byId(S.activeId)); }
function combatReal() { if (S.activeId && byId(S.activeId)) return true; return !S.example && S.combatants.some(function (x) { return x.kind === 'mj' && x.hp > 0 && !x.owner; }); }
function spellKind(r) { var t = String((r && r.t) || '').toLowerCase(); return /bonus/.test(t) ? 'b' : /réaction/.test(t) ? 'r' : 'a'; }
function ecoCan(c, k, o) {
o = o || {};
if (!S.activeId || !c) return '';
var e = ecoOf(c);
if (k !== 'r' && S.activeId !== c.id) return 'n\'est pas en train de jouer son tour';
if (k === 'r' && rlOn('surp') && condHas(c, 'Surpris')) return 'est surpris : pas de réaction avant la fin de son premier tour';
if (k === 'r') return e.r ? 'a déjà utilisé sa réaction (elle revient au début de son prochain tour)' : '';
if (k === 'b') return e.b ? 'a déjà utilisé son action bonus ce tour' : (o.spell && e.bs === 2 ? 'a déjà lancé un sort avec son action : pas de sort en action bonus (un seul sort de niveau 1+ par tour)' : '');
if (o.atk) { if (e.a && !(e.n > 0 && e.n < extraAtk(c))) return e.a && e.n > 0 ? 'a déjà fait toutes ses attaques ce tour' : 'a déjà utilisé son action ce tour'; return ''; }
if (e.a) return 'a déjà utilisé son action ce tour';
if (o.spell && o.lvl > 0 && e.bs === 1) return 'a lancé un sort en action bonus : il ne peut lancer qu\'un sort mineur avec son action';
return '';
}
function ecoApply(c, k, o) {
o = o || {};
mutate(function () {
var e = ecoOf(c);
if (k === 'a') { e.a = 1; if (o.atk) e.n += 1; }
else if (k === 'b') { e.b = 1; if (o.spell) e.bs = 1; }
if (k === 'a' && o.spell && o.lvl > 0 && !e.bs) e.bs = 2;
else if (k === 'r') e.r = 1;
c.eco = e;
}, null);
}
function ecoExtra(c, why) {
if (!c || S.activeId !== c.id) return 'n\'est pas en train de jouer son tour';
var e = ecoOf(c);
if (!e.a) return 'n\'a pas encore utilisé son action : inutile d\'en demander une autre';
if (e.g >= 2) return 'a déjà gagné deux actions supplémentaires ce tour';
mutate(function () { var e1 = ecoOf(c); e1.a = 0; e1.n = 0; e1.g = Math.min(3, e1.g + 1); c.eco = e1; }, c.name + ' gagne une action supplémentaire' + (why ? ' (' + why + ')' : ''));
return '';
}
function step(dir) {
var list = sorted();
if (!list.length) return;
S.combatants.filter(function (o) { return o.pa; }).forEach(autoPA);
var round0 = S.round, skipped = [], rcBack = [], ended = [];
var started = !!S.activeId && !!byId(S.activeId), gap0 = !!S.gap;
mutate(function () {
Object.keys(flows).forEach(function (fk) { var ff = flows[fk]; if (fk !== 'sp' && ff && (ff.step === 'done' || ff.step === 'miss' || fk === S.activeId)) delete flows[fk]; });
if (S.activeId && typeof multiSt === 'object' && multiSt) delete multiSt[S.activeId];
var prevC = byId(S.activeId); if (prevC) { var pe = ecoOf(prevC); prevC.eco = { a: 0, n: 0, b: 0, r: pe.r, bs: 0, g: 0 }; if (dir < 0 && CSD()) CSD().durUntick(prevC, S.round); }
function durBegin(c) { if (dir > 0 && c && CSD()) CSD().durTick(c, S.round).forEach(function (k) { ended.push(k + ' (' + c.name + ')'); }); }
function ok(c) { return !(c.kind === 'mj' && c.hp <= 0 && !c.dsv); }
skipped = [];
function surp(c) { if (rlOn('surp') && condHas(c, 'Surpris')) { c.conds = c.conds.filter(function (x) { return x !== 'Surpris'; }); skipped.push(c.name); return true; } return false; }
var idx = -1;
for (var k = 0; k < list.length; k++) if (list[k].id === S.activeId) idx = k;
var i = idx, gapGo = false, wasGap = !!S.gap;
if (idx < 0 && S.gap) {
var gp = -1;
if (S.gapN) for (var g2 = 0; g2 < list.length; g2++) if (list[g2].id === S.gapN) gp = g2;
if (!S.gapN) { i = dir > 0 ? list.length - 1 : list.length; gapGo = true; }
else if (gp >= 0) { i = dir > 0 ? gp - 1 : gp; gapGo = true; }
S.gap = 0; S.gapN = '';
}
if (idx < 0 && !gapGo) {
var f = null;
for (var j = 0; j < list.length; j++) if (ok(list[j])) { if (surp(list[j])) continue; f = list[j]; break; }
if (!wasGap && (!S.round || S.round <= 1)) rcClearAll();
S.gap = 0; S.gapN = '';
if (S.won && window.tylPV) window.tylPV.restart(S);   /* lot 7 : les PJ repartent de leur fiche */
S.activeId = (f || list[0]).id; ecoReset(f || list[0]); S.won = null; crClear();
if (!S.round || S.round < 1) S.round = 1;
durBegin(f || list[0]);
return;
}
var wrapped = 0;
for (var n = 0; n < list.length; n++) {
i += dir;
if (i >= list.length) { i = 0; wrapped++; }
if (i < 0) { i = list.length - 1; wrapped--; }
if (ok(list[i])) { if (surp(list[i])) continue; break; }
}
S.activeId = list[i].id; ecoReset(list[i]); S.oa = []; crClear();
fxCap = ''; setFx('turn', list[i].id, '', 0, '');
S.round = Math.max(1, S.round + wrapped);
durBegin(list[i]);
if (list[i].lg) list[i].lg.used = 0;
rcBack = [];
var rcB4 = {}; Object.keys(list[i].pw || {}).forEach(function (k) { if (k.charAt(0) !== '@' && k.indexOf('__') !== 0 && int(list[i].pw['@' + k], 0)) rcB4[k] = 1; });
rcRoundSync();
Object.keys(rcB4).forEach(function (k) { if (!int(list[i].pw && list[i].pw[k], 0)) rcBack.push(k); });
}, function () {
var m0 = !started && !gap0 ? 'Le combat commence' : S.round !== round0 ? 'Début du round ' + S.round : gap0 ? 'Au tour de ' + (byId(S.activeId) ? byId(S.activeId).name : '?') : null;
if (rcBack.length) m0 = (m0 ? m0 + ' · ' : '') + rcBack.join(', ') + ' : rechargé' + (rcBack.length > 1 ? 's' : '') + ' (prêt à l\'emploi)';
if (ended.length) m0 = (m0 ? m0 + ' · ' : '') + '⏱ effet terminé : ' + ended.join(', ');
if (skipped.length) { var sm = skipped.join(', ') + (skipped.length > 1 ? ' sont surpris : leur tour est ignoré' : ' est surpris : son tour est ignoré'); m0 = m0 ? m0 + ' · ' + sm : sm; }
return m0;
});
if (ended.length) uxToast('⏱ ' + ended.join(', ') + ' : effet terminé');
rcRemind();
}
/* ---- durées d'effets en rounds (lot 4). Modèle pur et règle de décompte : combat-simple.js (tylCS.dur*). c.dur = [{ k, n, l, s }], optionnel : sans lui rien ne change. ---- */
var durF = {};   /* champs du formulaire « Durée » par combattant (survivent au re-rendu) */
function CSD() { return window.tylCS && window.tylCS.durTick ? window.tylCS : null; }
function durOf(c, k) { var a = c && c.dur || []; for (var i = 0; i < a.length; i++) if (a[i].k === k) return a[i]; return null; }
/* un état retiré (à la main, par une règle…) emporte sa durée */
function durSync() {
(S.combatants || []).forEach(function (c) {
if (!c.dur) return;
c.dur = c.dur.filter(function (e) { return COND.indexOf(e.k) < 0 || (c.conds && c.conds.indexOf(e.k) >= 0); });
if (!c.dur.length) delete c.dur;
});
}
function durNum(e) { return e.n > 0 ? ' <b class="dur-n" title="' + e.n + ' round' + (e.n > 1 ? 's' : '') + ' restant' + (e.n > 1 ? 's' : '') + '">' + e.n + '</b>' : ' <b class="dur-n z" title="Durée écoulée">0</b>'; }
/* texte joueuse (Complet et Simplifié) : seulement les effets de ses propres personnages */
function durPv(e) { return ' · ' + (e.n > 0 ? '<b class="dur-n">' + e.n + '</b> round' + (e.n > 1 ? 's' : '') + ' restant' + (e.n > 1 ? 's' : '') : '<b class="dur-n z">0</b> effet terminé'); }
function durPvFree(c) { return ((c && c.dur) || []).filter(function (e) { return COND.indexOf(e.k) < 0; }).map(function (e) { return '<div><b>' + esc(e.k) + '</b>' + durPv(e) + '</div>'; }).join(''); }
function durEndHTML(c) {
return (c.dur || []).map(function (e) {
if (e.n > 0) return '';
return '<div class="conc-rem dur-end" role="alert"><span>⏱ <b>' + esc(e.k) + '</b> (' + esc(c.name) + ') : effet terminé</span><span class="dur-btns">' +
'<button type="button" class="btn sm" data-act="durrm" data-k="' + esc(e.k) + '" aria-label="Retirer l\'effet ' + esc(e.k) + ' de ' + esc(c.name) + '">Retirer</button>' +
'<button type="button" class="btn sm" data-act="durp" data-k="' + esc(e.k) + '" aria-label="Prolonger l\'effet ' + esc(e.k) + ' de ' + esc(c.name) + ' d\'un round">Prolonger +1</button></span></div>';
}).join('');
}
function durFree(c) {
return (c.dur || []).filter(function (e) { return COND.indexOf(e.k) < 0; }).map(function (e) {
return '<button type="button" class="chip on dur-chip" data-act="durx" data-k="' + esc(e.k) + '" title="' + esc(e.k + ' : ' + e.n + ' round(s) (clic : retirer)') + '">' + esc(e.k) + durNum(e) + ' ×</button>';
}).join('');
}
function durForm(c) {
var f = durF[c.id] || {};
return '<div class="durform" role="group" aria-label="Durée en rounds">' +
'<label>Effet (état ou sort)<input type="text" list="durL-' + esc(c.id) + '" maxlength="40" autocomplete="off" data-durf="k" data-key="durk:' + esc(c.id) + '" value="' + esc(f.k || '') + '" placeholder="Aveuglé, Bénédiction…"></label>' +
'<datalist id="durL-' + esc(c.id) + '">' + COND.filter(function (x) { return x !== 'Épuisement'; }).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
'<label>Durée<input type="text" maxlength="12" autocomplete="off" data-durf="v" data-key="durv:' + esc(c.id) + '" value="' + esc(f.v || '') + '" placeholder="10 rounds, 1 minute"></label>' +
'<button type="button" class="btn sm" data-act="duradd">Durée +</button>' +
'<p class="hint dur-hint">Le compteur baisse de 1 au début du tour de celui qui porte l\'effet. À 0, une alerte te laisse retirer ou prolonger : rien n\'est retiré tout seul.</p></div>';
}
function durAdd(c, li) {
var CS = CSD();
if (!CS) return;
var f = durF[c.id] = durF[c.id] || { k: '', v: '' };
var ik = li && li.querySelector('[data-durf="k"]'), iv = li && li.querySelector('[data-durf="v"]');
if (ik) f.k = ik.value; if (iv) f.v = iv.value;
var label = String(f.k || '').replace(/\s+/g, ' ').replace(/^ | $/g, '').slice(0, 40), n = CS.durParse(f.v), kk = '';
COND.forEach(function (x) { if (fold(x) === fold(label)) kk = x; });
if (kk === 'Épuisement') { uxToast('Épuisement : se règle par niveaux, pas par rounds'); return; }
if (!label || !n) {
var bad = li && li.querySelector(!label ? '[data-durf="k"]' : '[data-durf="v"]');
if (bad) { bad.setAttribute('aria-invalid', 'true'); bad.focus(); }
uxToast(!label ? 'Indique l\'effet (état ou sort)' : 'Durée illisible : écris par exemple « 10 rounds » ou « 1 minute »');
return;
}
if (kk) label = kk;
mutate(function () {
var list = sorted(), ia = -1, ib = -1, i;
for (i = 0; i < list.length; i++) { if (list[i].id === S.activeId) ia = i; if (list[i].id === c.id) ib = i; }
var started = ia >= 0;
var arr = (c.dur || []).filter(function (e) { return e.k !== label; });
arr.push({ k: label, n: n, l: 0, s: !started || ib <= ia ? S.round : 0 });
c.dur = CS.durNorm(arr.slice(-12));
if (kk && c.conds.indexOf(kk) < 0) c.conds.push(kk);
durF[c.id] = { k: '', v: '' };
}, function () { return c.name + ' : ' + label + ' pour ' + n + ' round' + (n > 1 ? 's' : ''); });
}
function durAct(act, c, k) {
var e = durOf(c, k);
if (!e) return;
if (act === 'durp') { mutate(function () { e.n = Math.min(999, e.n + 1); }, function () { return c.name + ' : ' + k + ' prolongé d\'un round (' + e.n + ')'; }); return; }
mutate(function () {
c.dur = (c.dur || []).filter(function (x) { return x.k !== k; });
if (!c.dur.length) delete c.dur;
if (COND.indexOf(k) >= 0 && k !== 'Épuisement') c.conds = c.conds.filter(function (x) { return x !== k; });
}, function () { return c.name + ' : ' + k + ' retiré' + (act === 'durrm' ? ' (durée écoulée)' : ''); });
}
function crClear() { S.combatants.forEach(function (x) { if (x.cr) delete x.cr; }); }
function gapMark(gone) {
var list = sorted(), idx = -1, k;
for (k = 0; k < list.length; k++) if (list[k].id === S.activeId) idx = k;
if (idx < 0) return;
var nx = '';
for (k = idx + 1; k < list.length; k++) if (!gone(list[k])) { nx = list[k].id; break; }
S.gap = 1; S.gapN = nx;
}
function gapEnd() {
if (!S.gap) return false;
if (S.combatants.filter(function (c) { return !isAlly(c) && !isNeutral(c) && c.hp > 0; }).length) return false;
var r = S.round;
S.won = { n: Date.now(), r: r }; S.activeId = null; S.round = 1; S.gap = 0; S.gapN = '';
rcClearAll(); S.combatants.forEach(ecoReset);
S.log.unshift('Round ' + r + ' · Victoire ! Plus aucun ennemi : fin du combat'); S.log = S.log.slice(0, 40);
return true;
}
function takeDmg(c, n, crit) {
var hp0 = c.hp, r = takeDmg0(c, n, crit);
try { snOnDmg(c, hp0); } catch (e) { /* ignoré */ }
return r + concHit(c, n);
}
function takeDmg0(c, n, crit) {
var rest = n, was0 = c.hp <= 0, hp0 = c.hp;
if (c.temp > 0) { var ta = Math.min(c.temp, rest); c.temp -= ta; rest -= ta; }
c.hp = Math.max(0, c.hp - rest);
if (rlOn('insta') && rest > 0 && (c.kind === 'pj' || c.dsv) && c.ds) {
var over = was0 ? rest : rest - hp0;
if (over >= c.max) { c.ds.f = 3; c.ds.s = 0; return ' · mort instantanée (' + over + ' dégâts au-delà de 0, PV max ' + c.max + ')'; }
}
if (was0 && rest > 0 && c.kind === 'pj' && c.ds && c.ds.s >= 3 && c.ds.f < 3) {
c.ds = { s: 0, f: Math.min(3, crit ? 2 : 1) };
return ' · n\u2019est plus stabilisé : échec au jet contre la mort (' + c.ds.f + '/3)';
}
if (was0 && rest > 0 && c.kind === 'pj' && c.ds && c.ds.s < 3 && c.ds.f < 3) {
c.ds.f = Math.min(3, c.ds.f + (crit ? 2 : 1));
return ' · échec au jet contre la mort (' + c.ds.f + '/3)' + (c.ds.f >= 3 ? ', meurt' : '');
}
return '';
}
function hpChange(id, kind) {
var c = byId(id);
var n = int(amounts[id], 0);
if (!c) return;
if (n < 1) { var el = document.querySelector('[data-key="amt:' + id + '"]'); if (el) el.focus(); return; }
amounts[id] = '';
var dsn = '';
mutate(function () {
if (kind === 'dmg') {
dsn = takeDmg(c, n, false);
} else if (kind === 'heal') {
var wasDown = c.hp <= 0;
c.hp = Math.min(c.max, c.hp + n);
if (wasDown && c.hp > 0) c.ds = { s: 0, f: 0 };
} else {
c.temp = Math.max(c.temp, n);
}
}, function () {
if (kind === 'dmg') return c.name + ' −' + n + ' PV (' + c.hp + '/' + c.max + ')' + (c.hp <= 0 ? ', tombe à 0' : '') + dsn;
if (kind === 'heal') return c.name + ' +' + n + ' PV (' + c.hp + '/' + c.max + ')';
return c.name + ' : ' + c.temp + ' PV temporaires';
});
}
function arm(key) {
armed = key; clearTimeout(armTimer);
armTimer = setTimeout(function () { armed = null; render(); }, 3500);
render();
}
function confirmed(key) { if (armed === key) { armed = null; clearTimeout(armTimer); return true; } arm(key); return false; }

function cardImage(c, file) {
if (!file) return;
fileToDataURL(file, function (url) {
var e = libFor(c);
var n = e ? JSON.parse(JSON.stringify(e)) : { id: uid(), kind: c.kind, name: c.base || c.name, ac: c.ac, hp: c.max, b: c.b, notes: '' };
n.img = url;
libSave(n);
if (c.libId !== n.id) mutate(function () { c.libId = n.id; }, null);
});
}
function cardToLib(c) {
var e = libFor(c);
var n = e ? JSON.parse(JSON.stringify(e)) : { id: uid(), kind: c.kind, name: c.base || c.name, notes: '', img: '' };
n.ac = c.ac; n.hp = c.max; n.b = c.b; n.kind = c.kind;
libSave(n);
mutate(function () { c.libId = n.id; }, c.name + ' : bibliothèque ' + (e ? 'mise à jour' : 'enrichie'));
}

function renderFormImg() { $('limgprev').className = 'avatar lg ' + ($('lk').value === 'pj' ? 'pj' : 'mj'); $('limgprev').innerHTML = formImg ? '<img alt="" src="' + formImg + '">' : '<span class="ph">' + esc(initials($('ln').value || '?')) + '</span>'; }
function openForm(mode, kind, entry) {
form = { mode: mode, id: entry ? entry.id : null, base: entry && mode === 'edit' ? JSON.parse(JSON.stringify(entry)) : null };
formImg = entry ? entry.img : '';
$('ltitle').textContent = mode === 'edit' ? 'Modifier ' + entry.name : ({ pj: 'Nouveau PJ', pnj: 'Nouveau PNJ', an: 'Nouvel animal' }[kind] || 'Nouveau monstre');
$('ln').value = entry ? entry.name : '';
$('lk').value = entry ? campOf(entry) : kind;
$('lt').value = entry && entry.type ? entry.type : defType($('lk').value);
$('lz').value = entry && entry.z ? entry.z : 'M';
$('lfp').value = entry && entry.fp ? entry.fp : '1';
syncCamp();
$('lac').value = entry ? entry.ac : (kind === 'pj' ? 12 : 12);
$('lhp').value = entry ? entry.hp : (kind === 'pj' ? 30 : 20);
$('lb').value = entry ? entry.b : 0;
$('lnotes').value = entry ? entry.notes : '';
$('lq').value = 1; $('li').value = ''; $('lkeep').checked = true;
$('limgfile').value = '';
$('newonly').hidden = mode === 'edit';
$('lAdd').hidden = mode === 'edit';
$('lDel').hidden = mode !== 'edit';
$('lSave').textContent = mode === 'edit' ? 'Enregistrer' : 'Enregistrer sans ajouter';
$('lform').hidden = false;
renderFormImg();
$('lform').scrollIntoView({ block: 'nearest' });
$('ln').focus();
libMsg('');
}
function closeForm() { form = null; formImg = ''; $('lform').hidden = true; armed = null; renderManage(); renderFormBtns(); }
function renderFormBtns() { var b = $('lDel'); b.textContent = armed === 'ldel' ? 'Confirmer la suppression ?' : 'Supprimer'; b.classList.toggle('armed', armed === 'ldel'); }
var CAMP_CAT = { mj: 'Monstres', an: 'Animaux', pnj: 'PNJ' };
function campOf(e) { return e.kind === 'pj' ? 'pj' : e.cat === 'Animaux' ? 'an' : e.cat === 'PNJ' ? 'pnj' : 'mj'; }
function defType(camp) { return camp === 'an' ? 'Bête' : camp === 'pnj' ? 'Humanoïde' : 'Monstruosité'; }
function syncCamp() {
var pj = $('lk').value === 'pj';
Array.prototype.forEach.call(document.querySelectorAll('#lform .mjonly'), function (el) { el.hidden = pj; });
}
function readForm() {
return {
name: $('ln').value.trim() || 'Sans nom', kind: $('lk').value === 'pj' ? 'pj' : 'mj', cat: CAMP_CAT[$('lk').value] || '', type: $('lt').value, z: $('lz').value, fp: $('lfp').value.trim() || '0',
ac: int($('lac').value, 10), hp: Math.max(1, int($('lhp').value, 1)), b: int($('lb').value, 0),
notes: $('lnotes').value.trim(), img: formImg
};
}

/* '' si un jet contre la mort est possible ; 'mort' (3 échecs) ou 'stabilisé' (3 réussites) sinon */
function dsOff(c) { var d = c && c.ds; return d && d.f >= 3 ? 'mort' : d && d.s >= 3 ? 'stabilisé' : ''; }
function deathHTML(c) {
function dots(t, count) {
var h = '';
for (var i = 1; i <= 3; i++) h += '<button type="button" class="dot ' + t + '" data-act="ds" data-t="' + t + '" data-i="' + i + '" aria-pressed="' + (count >= i) + '" aria-label="' + (t === 's' ? 'Réussite ' : 'Échec ') + i + '"></button>';
return h;
}
var status = c.ds.s >= 3 ? ' · stabilisé' : c.ds.f >= 3 ? ' · mort' : '';
return '<div class="death"><strong>Jets contre la mort' + status + '</strong><span class="grp">Réussites ' + dots('s', c.ds.s) + '</span><span class="grp">Échecs ' + dots('f', c.ds.f) + '</span></div>';
}
function cardTags(c, e) { return tagPills(((e && e.tags) || []).concat(c.tags || []), ''); }
function cardHTML(c) {
var isAct = c.id === S.activeId;
var down = c.hp <= 0;
var out = down && c.kind === 'mj' && !c.dsv;
var downPJ = down && (c.kind === 'pj' || !!c.dsv);
var pct = Math.max(0, Math.min(100, c.hp / c.max * 100));
var lvl = pct > 50 ? '' : pct > 25 ? 'warn' : 'bad';
var e = libFor(c);
var chips = c.conds.map(function (x) { var de = durOf(c, x); return '<button type="button" class="chip on" data-act="cond" data-c="' + esc(x) + '" title="' + esc(x + ' — ' + cdesc(x) + (de ? ' · ' + de.n + ' round(s) restant(s)' : '') + (x === 'Épuisement' ? '' : ' (clic : retirer)')) + '">' + esc(condLbl(c, x)) + (de ? durNum(de) : '') + (x === 'Épuisement' ? '' : ' ×') + '</button>'; }).join('') + durFree(c);
var picker = '';
if (picking[c.id]) {
picker = '<div class="chips" role="group" aria-label="États">' + COND.map(function (x) {
var on = c.conds.indexOf(x) >= 0;
return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="cond" data-c="' + esc(x) + '" title="' + esc(x + ' — ' + cdesc(x)) + '" aria-pressed="' + on + '">' + esc(condLbl(c, x)) + '</button>';
}).join('') + '</div>' + durForm(c);
}
var edit = '';
if (editing[c.id]) {
edit = '<div class="editgrid">' +
'<label class="wide">Nom<input type="text" data-key="name:' + c.id + '" data-field="name" value="' + esc(c.name) + '"></label>' +
'<label>Camp<select data-key="kind:' + c.id + '" data-field="kind"><option value="mj"' + (c.kind === 'mj' ? ' selected' : '') + '>Monstre</option><option value="pj"' + (c.kind === 'pj' ? ' selected' : '') + '>PJ</option></select></label>' +
'<label>CA<input type="number" inputmode="numeric" data-key="ac:' + c.id + '" data-field="ac" value="' + c.ac + '"></label>' +
'<label>PV actuels<input type="number" inputmode="numeric" data-key="hp:' + c.id + '" data-field="hp" value="' + c.hp + '"></label>' +
'<label>PV max<input type="number" inputmode="numeric" data-key="max:' + c.id + '" data-field="max" value="' + c.max + '"></label>' +
'<label>PV temporaires<input type="number" inputmode="numeric" data-key="temp:' + c.id + '" data-field="temp" value="' + c.temp + '"></label>' +
'<label>Bonus d\'init.<input type="number" inputmode="numeric" data-key="b:' + c.id + '" data-field="b" value="' + c.b + '"></label>' +
'<label class="wide">Note de combat<input type="text" data-key="notes:' + c.id + '" data-field="notes" value="' + esc(c.notes) + '" placeholder="Résistances, concentration, tactique…"></label>' +
'<label class="wide">Tags en combat (séparés par des virgules)<input type="text" data-key="tags:' + c.id + '" data-field="tags" value="' + esc((c.tags || []).join(', ')) + '" placeholder="Ciblé, Prioritaire, Charmé par Selka…"></label>' +
'<label class="wide">Image<input type="file" accept="image/*" data-field="img"></label>' +
'<div class="wide"><button type="button" class="btn sm" data-act="tolib">' + (e ? 'Mettre à jour la bibliothèque' : 'Enregistrer dans la bibliothèque') + '</button></div>' +
'</div>';
}
var delKey = 'del:' + c.id;
return '<li class="card' + (isAct ? ' active' : '') + (out ? ' dead' : '') + '" data-id="' + esc(c.id) + '" data-tip="c:' + esc(c.id) + '">' +
'<div class="initcol"><input class="initin" type="number" inputmode="numeric" value="' + c.init + '" data-key="init:' + c.id + '" data-field="init" aria-label="Initiative de ' + esc(c.name) + '"><span class="mini">Init.</span></div>' +
'<div class="body">' +
'<div class="head">' + avatar(e && e.img, c.name, c.kind) + '<span class="tag ' + c.kind + '">' + esc(e ? roleOfEntry(e) : (c.kind === 'pj' ? 'PJ' : 'Monstre')) + '</span><strong class="name">' + esc(c.name) + '</strong>' +
(isAct ? '<span class="now-pill">Tour en cours</span>' : '') + (out ? '<span class="state">Hors combat</span>' : '') + (downPJ ? '<span class="state bad">À terre</span>' : '') +
'<span class="ac">CA <b>' + c.ac + '</b></span></div>' +
'<div class="hpline"><div class="hpbar ' + lvl + '" role="img" aria-label="PV ' + c.hp + ' sur ' + c.max + '"><i style="width:' + pct + '%"></i></div>' +
'<div class="hptxt"><b>' + c.hp + '</b> / ' + c.max + (c.temp > 0 ? ' <span class="temp">+' + c.temp + ' temp.</span>' : '') + '</div></div>' +
'<div class="dmg"><input class="amt" type="number" inputmode="numeric" min="1" placeholder="Montant" value="' + esc(amounts[c.id] || '') + '" data-key="amt:' + c.id + '" aria-label="Montant pour ' + esc(c.name) + '">' +
'<button type="button" class="btn sm danger" data-act="dmg">Dégâts</button><button type="button" class="btn sm heal" data-act="heal">Soin</button><button type="button" class="btn sm" data-act="temp">PV temp.</button></div>' +
(downPJ ? deathHTML(c) : '') + crHTML(c) + durEndHTML(c) +
ecoChips(c) +
(chips ? '<div class="chips">' + chips + '</div>' : '') +
(cardTags(c, e) ? '<div class="tgs">' + cardTags(c, e) + '</div>' : '') +
(c.notes ? '<p class="notes">' + esc(c.notes) + '</p>' : '') +
'<div class="tools"><button type="button" class="btn sm" data-act="acts" aria-expanded="' + !!actsOpen[c.id] + '">' + (actsOpen[c.id] ? 'Fermer les actions' : 'Actions') + '</button>' + (c.cid && bMap[c.cid] && bMap[c.cid].d ? '<button type="button" class="btn sm" data-act="sheet">Fiche</button>' : '') + '<button type="button" class="btn sm" data-act="picker" aria-expanded="' + !!picking[c.id] + '">' + (picking[c.id] ? 'Fermer les états' : '+ État') + '</button>' +
'<button type="button" class="btn sm" data-act="edit" aria-expanded="' + !!editing[c.id] + '">' + (editing[c.id] ? 'Fermer' : 'Modifier') + '</button>' +
'<button type="button" class="btn sm' + (armed === delKey ? ' armed' : '') + '" data-act="del">' + (armed === delKey ? 'Confirmer ?' : 'Retirer') + '</button></div>' +
picker + actsHTML(c) + edit +
'</div></li>';
}
var _cardHTML = cardHTML;
cardHTML = function (c) {
var h = _cardHTML(c), ow = c.owner ? byId(c.owner) : null;
if (ow) { h = h.replace('<li class="card', '<li class="card kid').replace('<strong class="name">', '<span class="tgp kidp">Familier de ' + esc(ow.name) + '</span> <strong class="name">'); }
h = h.replace('<button type="button" class="btn sm" data-act="edit"', '<button type="button" class="btn sm" data-act="sum" aria-expanded="' + !!sumOf(c.id).open + '">' + (sumOf(c.id).open ? 'Fermer familier' : '+ Familier') + '</button><button type="button" class="btn sm" data-act="edit"');
if (sumOf(c.id).open) h = h.replace(/<\/div><\/li>$/, sumHTML(c) + '</div></li>');
var te = libFor(c);
if (te && (c.kind === 'pj' || te.ct === 'pj' || (te.x && te.x.classes && te.x.classes[0] && te.x.classes[0].n))) h = h.replace(/<\/div><\/li>$/, trackCard(te, c) + '</div></li>');
if (te && role !== 'joueur' && (c.kind === 'pj' || te.ct === 'pj' || te.ct === 'pnj')) h = h.replace(/<\/div><\/li>$/, spmjHTML(te) + '</div></li>');
return h;
};
var INSP_MAX = 9, shLast = null;
function inspN(sh) { var v = sh && sh.insp; if (v === true) return 1; return Math.max(0, Math.min(9, int(v, 0))); }
function inspBadge(e) {
var n = inspN(shOf(e));
if (role === 'joueur') return n ? '<span class="inspb" title="Points d\'inspiration">✦ ' + n + '</span>' : '';
return '<span class="inspb" title="Points d\'inspiration de ' + esc(e.name) + '">✦ <b>' + n + '</b><button type="button" data-inspmj="-1" data-pid="' + esc(e.id) + '" aria-label="Retirer un point d\'inspiration à ' + esc(e.name) + '">−</button><button type="button" data-inspmj="1" data-pid="' + esc(e.id) + '" aria-label="Donner un point d\'inspiration à ' + esc(e.name) + '">+</button></span>';
}
var _cardHTML162 = cardHTML;
cardHTML = function (c) {
var h = _cardHTML162(c), te = libFor(c);
if (te && hasTag(te, 'PJ')) h = h.replace('<span class="ac">', inspBadge(te) + '<span class="ac">');
return h;
};
function inspHTML(e) {
var n = inspN(shOf(e));
return '<div class="shv"><span>Points d\'inspiration</span><b>' + (n ? '✦ ' + n : '<i class="nil">0</i>') + '</b></div>';
}
function inspActHTML(e) {
var n = inspN(shOf(e));
if (!shRO) return '<p class="hint" style="margin:0">Les points d\'inspiration sont donnés ou retirés par le MJ.</p>';
return '<div class="btnrow inspr">' + (n ? '<button type="button" class="btn sm" data-insp="spend">Dépenser pour relancer un échec</button><span class="hint">1 point = relancer un jet raté (noté au journal).</span>' : '<span class="hint">Pas de point d\'inspiration : le MJ en donne pour une belle action ou un bon jeu de rôle.</span>') + '</div>';
}
function inspCfHTML(sh) { return '<label class="shf"><span>Points d\'inspiration (0 à ' + INSP_MAX + ')</span><input type="number" min="0" max="' + INSP_MAX + '" data-cfs="insp" value="' + inspN(sh) + '"></label>'; }
function inspSpend(why) {
var e = myEntry();
if (!e || !hasTag(e, 'PJ')) return false;
var k = inspN(shOf(e));
if (k < 1) { toast('Tu n\'as plus de point d\'inspiration.', true); return false; }
shWrite(function (sh) { var v = inspN(sh) - 1; if (v > 0) sh.insp = v; else delete sh.insp; });
var c = myC(), txt = 'dépense 1 point d\'inspiration ' + why + ' (reste ' + (k - 1) + ')';
if (actCol) sendAction({ t: 'say', actor: c ? c.id : '', who: e.name, text: txt });
else toast(e.name + ' ' + txt + '.');
return true;
}
function inspMj(id, dl) {
var e0 = libById(id);
if (!e0 || role === 'joueur') return;
var e = JSON.parse(JSON.stringify(e0));
e.x = e.x || {};
if (!e.x.sheet || typeof e.x.sheet !== 'object' || Array.isArray(e.x.sheet)) e.x.sheet = {};
var a = inspN(e.x.sheet), b = Math.max(0, Math.min(INSP_MAX, a + dl));
if (a === b && e.x.sheet.insp !== true) { uxToast(b ? 'Maximum : ' + INSP_MAX + ' points d\'inspiration.' : e.name + ' n\'a aucun point d\'inspiration.'); return; }
if (b) e.x.sheet.insp = b; else delete e.x.sheet.insp;
libSave(e);
uxToast('✦ ' + e.name + ' : ' + b + ' point' + (b > 1 ? 's' : '') + ' d\'inspiration');
if (a !== b) logLine('Le MJ ' + (dl > 0 ? 'donne' : 'retire') + ' 1 point d\'inspiration à ' + e.name + ' (total ' + b + ')');
}
(function () {
var st = document.createElement('style');
st.textContent = '#inspPop{position:fixed;z-index:61;top:64px;right:12px;width:min(340px,calc(100vw - 24px));max-height:calc(100vh - 90px);overflow:auto;box-sizing:border-box;background:var(--surface);color:var(--ink);border:1px solid var(--brass);border-radius:12px;box-shadow:var(--shadow);padding:10px 12px}#inspPop[hidden]{display:none}#inspPop h3{margin:0 0 6px;font-size:1rem}#inspPop .ip-r{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)}#inspPop .ip-n{flex:1;min-width:0;overflow-wrap:anywhere;font-weight:700}#inspPop .ip-v{min-width:2.2em;text-align:center;font-variant-numeric:tabular-nums}#inspPop .btn{min-height:36px;min-width:40px;padding:0 10px}#inspPop .ip-f{display:flex;gap:8px;justify-content:space-between;align-items:center;margin-top:8px}';
document.head.appendChild(st);
var pop = document.createElement('section');
pop.id = 'inspPop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Donner des points d\'inspiration');
document.body.appendChild(pop);
function pjs() { var o = [], i; for (i = 0; i < lib.length; i++) if (hasTag(lib[i], 'PJ')) o.push(lib[i]); return o; }
function render() {
var L = pjs(), h = '<h3>✦ Donner de l\'inspiration</h3>', i;
if (!L.length) h += '<p class="hint">Aucun personnage joueur dans la Bibliothèque.</p>';
for (i = 0; i < L.length; i++) {
h += '<div class="ip-r"><span class="ip-n">' + esc(L[i].name) + '</span><button type="button" class="btn" data-inspmj="-1" data-pid="' + esc(L[i].id) + '" aria-label="Retirer un point à ' + esc(L[i].name) + '">−</button><b class="ip-v">✦ ' + inspN(shOf(L[i])) + '</b><button type="button" class="btn primary" data-inspmj="1" data-pid="' + esc(L[i].id) + '" aria-label="Donner un point à ' + esc(L[i].name) + '">+1</button></div>';
}
h += '<div class="ip-f"><button type="button" class="btn" data-inspall="1">+1 pour tout le monde</button><button type="button" class="btn sm" data-inspclose="1">Fermer</button></div>';
pop.innerHTML = h;
}
function close() { pop.hidden = true; var b = document.getElementById('inspBtn'); if (b) b.setAttribute('aria-expanded', 'false'); }
function later() { setTimeout(function () { if (!pop.hidden) render(); }, 350); }
document.addEventListener('click', function (ev) {
var t = ev.target; if (!t || !t.closest) return;
if (t.closest('#inspBtn')) {
if (role === 'joueur') return;
if (pop.hidden) { render(); pop.hidden = false; document.getElementById('inspBtn').setAttribute('aria-expanded', 'true'); } else close();
return;
}
if (t.closest('[data-inspclose]')) { close(); return; }
if (t.closest('[data-inspall]')) { var L = pjs(), i; for (i = 0; i < L.length; i++) inspMj(L[i].id, 1); later(); return; }
if (t.closest('#inspPop') && t.closest('[data-inspmj]')) { later(); return; }
if (!pop.hidden && !t.closest('#inspPop')) close();
});
document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !pop.hidden) close(); });
})();
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-inspmj],[data-insp]') : null;
if (!b) return;
if (b.hasAttribute('data-inspmj')) { if (role !== 'joueur') inspMj(b.getAttribute('data-pid'), int(b.getAttribute('data-inspmj'), 0)); return; }
var a = b.getAttribute('data-insp');
if (a === 'spend') { inspSpend('pour relancer un jet raté'); return; }
if (a === 'reroll') {
var L = shLast, e = myEntry();
if (!L || !e || inspN(shOf(e)) < 1) return;
var n = dr(20), was = L.n + L.b, now = n + L.b;
shLast = null;
shRes = L.l + ' — relance (−1 inspiration) : ' + n + ' ' + sgn(L.b) + ' = ' + now + (n === 20 ? ' (20 naturel !)' : n === 1 ? ' (1 naturel)' : '') + ' · avant : ' + was;
inspSpend('pour relancer un jet raté (' + L.l + ' : ' + was + ' → ' + now + ')');
shSig.pvShAb = ''; try { shRender(); } catch (er) { /* l'écran se redessinera au prochain changement */ }
}
});

/* ---------- p162 : traits de race et de classe, fusion ligne par ligne (« Nom : description ») sans jamais effacer ----------
même nom (sans accents ni casse) + texte équivalent : rien ; même nom + texte différent : référence ajoutée à la suite ;
absent : ligne ajoutée. Classes : CLP_DATA (niveaux ≤ niveau du perso, sous-classe si choisie) ; classes maison : BASEF / SUBS. */
var TR_C = {
VN: ['Vision dans le noir', 'Jusqu\'à # m, tu vois en lumière faible comme en lumière vive, et dans le noir comme en lumière faible (sans les couleurs).'],
SA: ['Sens aiguisés', 'Tu maîtrises la compétence Perception.'],
AF: ['Ascendance féerique', 'Avantage aux jets de sauvegarde contre l\'état charmé ; la magie ne peut pas t\'endormir.'],
TR: ['Transe', 'Tu ne dors pas : 4 heures de méditation consciente te reposent autant que 8 heures de sommeil.'],
AE: ['Entraînement aux armes elfiques', 'Maîtrise de l\'épée longue, de l\'épée courte, de l\'arc court et de l\'arc long.'],
RN: ['Résilience naine', 'Avantage aux jets de sauvegarde contre le poison et résistance aux dégâts de poison.'],
EN: ['Entraînement aux armes naines', 'Maîtrise de la hache d\'armes, de la hachette, du marteau léger et du marteau de guerre.'],
ON: ['Maîtrise des outils', 'Maîtrise d\'un outil d\'artisan au choix : outils de forgeron, matériel de brasseur ou outils de maçon.'],
CP: ['Connaissance de la pierre', 'Pour un test d\'Intelligence (Histoire) sur l\'origine d\'un ouvrage de pierre, tu ajoutes le double de ton bonus de maîtrise.'],
VI: ['Vitesse naine', 'Ta vitesse n\'est pas réduite par le port d\'une armure lourde.'],
CH: ['Chanceux', 'Sur un 1 au d20 d\'une attaque, d\'un test ou d\'un jet de sauvegarde, tu relances le dé et gardes le nouveau résultat.'],
BR: ['Brave', 'Avantage aux jets de sauvegarde contre l\'état effrayé.'],
AH: ['Agilité halfeline', 'Tu peux traverser l\'espace d\'une créature d\'une taille supérieure à la tienne.'],
RG: ['Ruse gnome', 'Avantage aux jets de sauvegarde d\'Intelligence, de Sagesse et de Charisme contre la magie.'],
LG: ['Langue supplémentaire', 'Tu parles, lis et écris une langue de plus, au choix.']
};
var RACE_REF = {
'Humain': ['M', 0, 'commun + une langue au choix', 'Augmentation de caractéristiques:+1 à chacune des six caractéristiques (règle de base ; pour l\'humain variante, choisis la race « Humain (variante) »).|LG'],
'Humain (variante)': ['M', 0, 'commun + une langue au choix', 'Caractéristiques au choix:+1 à deux caractéristiques différentes de ton choix.|Compétence:Tu maîtrises une compétence de ton choix.|Don:Tu obtiens un don de ton choix dès le niveau 1.|LG'],
'Haut-elfe': ['M', 18, 'commun, elfique + une langue au choix', 'VN|SA|AF|TR|AE|Sort mineur:Tu connais un sort mineur de la liste du magicien ; l\'Intelligence sert à le lancer.|LG'],
'Elfe des bois': ['M', 18, 'commun, elfique', 'VN|SA|AF|TR|AE|Pied léger:Ta vitesse de base passe à 10,5 m.|Cachette naturelle:Tu peux tenter de te cacher même si tu n\'es que légèrement masqué par le feuillage, une forte pluie, la neige ou la brume.'],
'Drow': ['M', 36, 'commun, elfique', 'VN|Sensibilité au soleil:Désavantage aux attaques et aux tests de Sagesse (Perception) liés à la vue quand toi, ta cible ou ce que tu observes est en plein soleil.|AF|TR|Magie drow:Tu connais le sort mineur lumières dansantes ; lueurs féeriques au niveau 3 et ténèbres au niveau 5, chacun 1 fois par repos long (Charisme).|Entraînement aux armes drows:Maîtrise de la rapière, de l\'épée courte et de l\'arbalète de poing.'],
'Nain des collines': ['M', 18, 'commun, nain', 'VN|VI|RN|EN|ON|CP|Ténacité naine:+1 point de vie maximum au niveau 1, puis +1 à chaque niveau gagné.'],
'Nain des montagnes': ['M', 18, 'commun, nain', 'VN|VI|RN|EN|ON|CP|Formation aux armures naines:Maîtrise des armures légères et intermédiaires.'],
'Halfelin pied-léger': ['P', 0, 'commun, halfelin', 'CH|BR|AH|Discrétion naturelle:Tu peux tenter de te cacher derrière une créature d\'au moins une taille de plus que toi.'],
'Halfelin robuste': ['P', 0, 'commun, halfelin', 'CH|BR|AH|Résistance des robustes:Avantage aux jets de sauvegarde contre le poison et résistance aux dégâts de poison.'],
'Demi-elfe': ['M', 18, 'commun, elfique + une langue au choix', 'VN|AF|Polyvalence:Tu maîtrises deux compétences de ton choix.|Caractéristiques au choix:+2 en Charisme et +1 à deux autres caractéristiques de ton choix.'],
'Demi-orc': ['M', 18, 'commun, orc', 'VN|Menaçant:Tu maîtrises la compétence Intimidation.|Endurance implacable:Quand tu tombes à 0 PV sans être tué sur le coup, tu restes à 1 PV ; 1 fois par repos long.|Attaques sauvages:Sur un coup critique au corps à corps avec une arme, tu lances un dé de dégâts de l\'arme en plus.'],
'Drakéide': ['M', 0, 'commun, draconique', 'Ascendance draconique:Tu choisis un type de dragon : il fixe le type de dégâts et la forme de ton souffle, ainsi que ta résistance.|Souffle:Action : cône de 4,5 m ou ligne de 1,5 × 9 m selon l\'ascendance ; sauvegarde DD 8 + mod. de CON + maîtrise, 2d6 dégâts (3d6 niv. 6, 4d6 niv. 11, 5d6 niv. 16), moitié si réussite ; 1 fois par repos court ou long.|Résistance aux dégâts:Résistance au type de dégâts de ton ascendance draconique.'],
'Gnome des forêts': ['P', 18, 'commun, gnome', 'VN|RG|Illusionniste-né:Tu connais le sort mineur illusion mineure (Intelligence).|Communication avec les petits animaux:Par des sons et des gestes, tu fais comprendre des idées simples aux bêtes de taille P ou plus petites.'],
'Gnome des roches': ['P', 18, 'commun, gnome', 'VN|RG|Connaissances en artisanat:Pour un test d\'Intelligence (Histoire) sur un objet magique, alchimique ou technologique, tu ajoutes le double de ton bonus de maîtrise.|Bricoleur:Avec des outils de bricoleur, 1 heure et 10 po de matériaux, tu fabriques un petit mécanisme (jouet, briquet, boîte à musique).'],
'Tieffelin': ['M', 18, 'commun, infernal', 'VN|Résistance infernale:Résistance aux dégâts de feu.|Héritage infernal:Tu connais le sort mineur thaumaturgie ; représailles infernales (niveau 2) au niveau 3 et ténèbres au niveau 5, chacun 1 fois par repos long (Charisme).']
};
function trNm(n) { return String(n || '').replace(/\s+:\s+/g, ' – ').replace(/\s+/g, ' ').trim().slice(0, 58); }
function trKey(n) { return fold(n).replace(/^[\s•\-*·]+/, '').replace(/^niv\.?\s*\d+\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
function trNorm(t) { return fold(t).replace(/[^a-z0-9]+/g, ''); }
function trEqv(have, ref) {
var x = trNorm(have), y = trNorm(ref);
if (!x || !y) return x === y;
return x === y || (y.length >= 8 && x.indexOf(y) >= 0) || (x.length >= 12 && y.indexOf(x) >= 0);
}
function trRace(rn) {
var r = raceByName(rn), k = fold(rn || '').trim();
if (r || !k) return r;
RACES.forEach(function (g) { g.o.forEach(function (o) { if (!r && fold(o.n) === k) r = o; }); });
return r;
}
function trRaceAdd(r, add) {
var R = RACE_REF[r.n], sz = R ? R[0] : (r.z || 'M'), vn = R ? R[1] : 0;
if (!R) r.tr.forEach(function (t) { var m = /dans l[e'’]\s*(?:noir|obscurit[ée])\s+(\d+)\s*m/i.exec(t); if (m) vn = int(m[1], 0); });
add('Race (' + r.n + ')', 'Taille ' + ((WZ_SZ && WZ_SZ[sz]) || sz) + ' · vitesse ' + r.sp + (vn ? ' · vision dans le noir ' + vn + ' m' : '') + (R ? ' · langues : ' + R[2] : '') + ' · caractéristiques : ' + asiText(r) + '.',
[asiText(r) + ' · Vitesse ' + r.sp + ' · ' + r.tr.join(' ; ') + '.']);
if (R) R[3].split('|').forEach(function (t) { var c = TR_C[t], i = t.indexOf(':'); if (c) add(c[0], c[1].replace('#', vn || 18)); else if (i > 0) add(t.slice(0, i), t.slice(i + 1)); });
else r.tr.forEach(function (t) {
var i = t.indexOf(' : '), m;
if (/^vision dans l/i.test(t)) add(TR_C.VN[0], TR_C.VN[1].replace('#', vn || 18));
else if (i > 0) add(t.slice(0, i), t.slice(i + 3));
else if ((m = /^(.*?)\s*\((.+)\)\s*$/.exec(t))) add(m[1], m[2]);
else add(t, 'Trait racial (' + r.n + ').');
});
}
function trCls(c, add, vr) {
var cn = c.n, lv = c.lv, bf = BASEF[cn], sd = subDef(cn), sfs = sd && c.sub ? sd.o[c.sub] : null, ix = -1, d2 = sub2Def(cn);
if (bf) bf.forEach(function (f) { vr(f[1], f[2]); });
if (sfs) sfs.forEach(function (f) { if (f[2]) vr(f[1], f[2]); });
if (!bf || cn === 'Guerrier') { ix = clpIx(cn); if (ix < 0) ix = clpIx(cn.replace(/\s*\(.*$/, '')); }
if (ix >= 0) {
var Dd = CLP_DATA[ix], seen = {}, list = [];
Dd.niveaux.forEach(function (nv) {
if (int(nv.niv, 1) > lv) return;
(nv.aptitudes || []).forEach(function (a) {
var o = Dd.aptitudes[a], m = /^(.*?)\s*\(([^)]*)\)$/.exec(a), k = m && !/^niveau/i.test(m[2]) ? m[1] : a;
if (!o || /^Aptitude /.test(a)) return;
var it = { n: a, d: o.explication || '' };
if (seen.hasOwnProperty(k)) list[seen[k]] = it; else { seen[k] = list.length; list.push(it); }
});
});
list.forEach(function (it) { add(it.n, it.d); });
var si = clpSubIx(Dd, c.sub);
if (si >= 0) { Dd.sous_classes[si].aptitudes.forEach(function (a) { if (int(a.niv, 1) <= lv) add(a.nom, a.explication || ''); }); sfs = null; }
} else if (bf) bf.forEach(function (f) { if (f[0] <= lv) add(f[1], f[2]); });
if (sfs && lv >= sd.lv) sfs.forEach(function (f) { if (f[0] <= lv) add(f[1], f[2] || sd.l + ' (' + c.sub + ').'); });
if (d2 && sub2On(d2, c.sub) && c.sub2 && d2.o[c.sub2] != null && lv >= d2.lv) add(d2.l + ' (' + c.sub2 + ')', String(d2.o[c.sub2] || c.sub2));
}
function trRefOf(rn, cls) {
var out = [], seen = {}, vars = {};
function vr(n, d) { var k = trKey(n); if (k && d) (vars[k] = vars[k] || []).push(String(d)); }
function add(n, d, v) {
n = trNm(n);
var k = trKey(n);
if (!k || seen[k]) return;
seen[k] = 1;
out.push({ n: n, d: String(d || '').replace(/\s*\n\s*/g, ' ').trim() || 'Trait de référence.', v: v || [], k: k });
}
var r = trRace(rn);
if (r) trRaceAdd(r, add);
(cls || []).forEach(function (c) { if (c && c.n) trCls({ n: String(c.n), lv: Math.max(1, Math.min(20, int(c.lv, 1))), sub: String(c.sub || ''), sub2: String(c.sub2 || '') }, add, vr); });
out.forEach(function (it) { if (vars[it.k]) it.v = it.v.concat(vars[it.k]); });
return out;
}
function trMerge(text, ref) {
var src = String(text || '').replace(/\r/g, ''), out = src ? src.split('\n') : [], idx = {}, st = { add: 0, same: 0, diff: 0 };
out.forEach(function (l, i) { var it = lsplit(l.trim(), 'traits'), k = it.n ? trKey(it.n) : ''; if (k) (idx[k] = idx[k] || []).push(i); });
ref.forEach(function (r) {
var hit = idx.hasOwnProperty(r.k) ? idx[r.k] : null, tag = '(+ version de référence : ' + r.d + ')';
if (!hit) {
if (!st.add) while (out.length && !out[out.length - 1].trim()) out.pop();
out.push(r.n + ' : ' + r.d); idx[r.k] = [out.length - 1]; st.add++; return;
}
var ok = hit.some(function (i) { var d = lsplit(out[i].trim(), 'traits').d; return out[i].indexOf(tag) >= 0 || trEqv(d, r.d) || r.v.some(function (v) { return trEqv(d, v); }); });
if (ok) { st.same++; return; }
out[hit[0]] = out[hit[0]].replace(/\s+$/, '') + ' ' + tag; st.diff++;
});
var t = out.join('\n');
return { text: t, st: st, changed: t !== src };
}
function trPlan(e) { var x = (e && e.x) || {}; return trMerge(x.traits || '', trRefOf(x.race || '', classesFromX(x).filter(function (c) { return c.n; }))); }
function trSum(st) {
function p(n, w) { return n + ' ' + w + (n > 1 ? 's' : ''); }
return p(st.add, 'ajouté') + ' · ' + p(st.same, 'déjà présent') + ' · ' + p(st.diff, 'ajouté') + ' en plus car différent' + (st.diff > 1 ? 's' : '');
}
function trWrite(e, txt) { var n = JSON.parse(JSON.stringify(e)); n.x = n.x || {}; n.x.traits = txt; libSave(n); }
function trAutoPv() {
if (!$('pvetr') || !$('pver')) return;
var cur = listRead('pvetr'), r = trMerge(cur, trRefOf($('pver').value, mcRead('pve-mc')));
if (!r.changed) return;
listSet('pvetr', r.text);
toast('Traits complétés : ' + trSum(r.st) + '.');
}
function trAutoCf(base) {
var el = $('cf-traits');
if (!el || !$('cf-race')) return;
var r = trMerge(base != null ? base : el.value, trRefOf($('cf-race').value, mcRead('cf-mc')));
if (r.text !== el.value) el.value = r.text;
}
var trMe = { msg: '', undo: null };
function trMeHTML(e) {
if (!e || !hasTag(e, 'PJ')) return '';
return '<div class="btnrow"><button type="button" class="btn sm" data-trme="go">✨ Compléter ma fiche</button>' + (trMe.undo && trMe.undo.id === e.id ? '<button type="button" class="btn sm" data-trme="undo">Annuler le complément</button>' : '') + '</div>' +
(trMe.msg ? '<p class="hint" role="status">' + esc(trMe.msg) + '</p>' : '<p class="hint">Ajoute les traits de ta race et les capacités de ta classe jusqu\'à ton niveau. Rien de ce que tu as écrit n\'est effacé.</p>');
}
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-trme]') : null;
if (!b) return;
var e = myEntry(), a = b.getAttribute('data-trme');
if (!e || !hasTag(e, 'PJ')) return;
if (a === 'go') {
var r = trPlan(e);
if (!r.changed) trMe.msg = 'Ta fiche est déjà complète : ' + trSum(r.st) + '.';
else { trMe.undo = { id: e.id, before: (e.x && e.x.traits) || '', after: r.text }; trWrite(e, r.text); trMe.msg = 'Fiche complétée : ' + trSum(r.st) + '.'; }
} else if (a === 'undo' && trMe.undo) {
var u = trMe.undo; trMe.undo = null;
if (((e.x && e.x.traits) || '') === u.after) { trWrite(e, u.before); trMe.msg = 'Complément annulé : tes traits sont revenus comme avant.'; }
else trMe.msg = 'Annulation impossible : tes traits ont été modifiés depuis.';
}
renderPvEdit();
});
var trAll = { st: '', plan: null, undo: null, msg: '' };
function trAllPlan() {
var pjs = lib.filter(function (e) { return hasTag(e, 'PJ'); }), ch = [], tot = { add: 0, same: 0, diff: 0 };
pjs.forEach(function (e) { var r = trPlan(e); tot.add += r.st.add; tot.same += r.st.same; tot.diff += r.st.diff; if (r.changed) ch.push({ id: e.id, name: e.name, r: r }); });
return { n: pjs.length, ch: ch, tot: tot };
}
function renderTrAll() {
var el = $('trAllOut'), p = trAll.plan, h = '';
if (!el) return;
if (trAll.st === 'ask' && p) {
var m = p.tot.add + p.tot.diff, nj = p.ch.length;
if (!nj) h = '<p class="muted">Les ' + p.n + ' fiches PJ sont déjà complètes (' + p.tot.same + ' traits déjà présents).</p>';
else h = '<div class="trbox"><b>' + nj + ' joueuse' + (nj > 1 ? 's' : '') + ', ' + m + ' trait' + (m > 1 ? 's' : '') + ' à ajouter</b><br><span class="muted">' + p.tot.add + ' absent' + (p.tot.add > 1 ? 's' : '') + ' · ' + p.tot.diff + ' version' + (p.tot.diff > 1 ? 's' : '') + ' de référence ajoutée' + (p.tot.diff > 1 ? 's' : '') + ' en plus (texte différent) · ' + p.tot.same + ' déjà présent' + (p.tot.same > 1 ? 's' : '') + '</span>' +
'<ul>' + p.ch.map(function (c) { return '<li>' + esc(c.name) + ' : +' + c.r.st.add + (c.r.st.diff ? ' · ' + c.r.st.diff + ' en plus' : '') + '</li>'; }).join('') + '</ul>' +
'<p class="muted" style="margin:0 0 6px">Rien n\'est effacé ni remplacé : les textes déjà écrits restent tels quels.</p><div class="btnrow"><button type="button" class="btn sm primary" data-trall="ok">Confirmer et compléter</button><button type="button" class="btn sm" data-trall="no">Annuler</button></div></div>';
} else if (trAll.msg) h = '<p class="muted">' + esc(trAll.msg) + '</p>' + (trAll.undo ? '<div class="btnrow"><button type="button" class="btn sm" data-trall="undo">Annuler le complément</button></div>' : '');
el.innerHTML = h;
}
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-trall]') : null;
if (!b || role === 'joueur') return;
var a = b.getAttribute('data-trall');
if (a === 'scan') { trAll.plan = trAllPlan(); trAll.st = 'ask'; trAll.msg = ''; }
else if (a === 'no') { trAll.st = ''; trAll.plan = null; trAll.msg = 'Rien n\'a été modifié.'; }
else if (a === 'ok') {
var p = trAllPlan(), u = [];
p.ch.forEach(function (c) { var e = libById(c.id); if (!e) return; u.push({ id: c.id, before: (e.x && e.x.traits) || '', after: c.r.text }); trWrite(e, c.r.text); });
trAll.undo = u.length ? u : null; trAll.st = ''; trAll.plan = null;
trAll.msg = u.length ? 'Fiches complétées : ' + u.length + ' joueuse' + (u.length > 1 ? 's' : '') + ' — ' + trSum(p.tot) + '.' : 'Toutes les fiches étaient déjà complètes.';
} else if (a === 'undo' && trAll.undo) {
var ok = 0, sk = 0;
trAll.undo.forEach(function (x) { var e = libById(x.id); if (e && ((e.x && e.x.traits) || '') === x.after) { trWrite(e, x.before); ok++; } else sk++; });
trAll.undo = null;
trAll.msg = 'Complément annulé sur ' + ok + ' fiche' + (ok > 1 ? 's' : '') + (sk ? ' (' + sk + ' modifiée' + (sk > 1 ? 's' : '') + ' depuis, laissée' + (sk > 1 ? 's' : '') + ' telle' + (sk > 1 ? 's' : '') + ' quelle' + (sk > 1 ? 's' : '') + ')' : '') + '.';
}
renderTrAll();
});
function ecoChips(c) {
if (!S.activeId) return '';
var e = ecoOf(c), x = extraAtk(c);
function ch(k, lbl, on) { return '<button type="button" class="ecochip' + (on ? ' used' : '') + '" data-act="eco" data-k="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="Touche pour marquer comme utilisée ou disponible">' + lbl + '</button>'; }
return '<div class="eco" role="group" aria-label="Actions du tour">' + ch('a', 'Action' + (e.n ? ' (' + e.n + (x > 1 ? '/' + x : '') + ' att.)' : ''), e.a) + ch('b', 'Bonus', e.b) + ch('r', 'Réaction', e.r) + '</div>';
}
function renderList() {
var listEl = $('list');
var ae = document.activeElement, key = null, s0 = null, s1 = null;
if (ae && listEl.contains(ae) && ae.dataset && ae.dataset.key) {
key = ae.dataset.key;
try { s0 = ae.selectionStart; s1 = ae.selectionEnd; } catch (e) { s0 = null; }
}
var list = sorted();
var shO = listEl.querySelector('.sped.open'), shT = shO ? shO.scrollTop : 0;
listEl.innerHTML = list.map(cardHTML).join('');
try { if (window.tylCS && window.tylCS.decorate) window.tylCS.decorate(listEl); } catch (e) { /* ignoré */ }
try { if (window.tylTK && window.tylTK.decorate) window.tylTK.decorate(listEl); } catch (e) { /* ignoré */ }
if (shT) { shO = listEl.querySelector('.sped.open'); if (shO) shO.scrollTop = shT; }
if (key) {
var el = listEl.querySelector('[data-key="' + key + '"]');
if (el) { el.focus(); if (s0 != null) { try { el.setSelectionRange(s0, s1); } catch (e) { /* champ numérique */ } } }
}
var empty = list.length === 0;
$('empty').hidden = !empty;
$('emptyText').textContent = loaded ? 'Aucun combattant pour l\'instant. Ajoute tout le groupe en un clic, un monstre depuis le Bestiaire, ou un PJ depuis la Bibliothèque.' : 'Chargement du combat…';
$('addAllEmpty').hidden = !loaded;
}
function tileHTML(e) {
return '<div class="tile" data-tip="l:' + esc(e.id) + '" data-lid="' + esc(e.id) + '" title="' + esc((e.tags || []).join(', ')) + '">' +
'<button type="button" class="tile-add" data-lact="add" aria-label="Ajouter ' + esc(e.name) + ' au combat">' + avatar(e.img, e.name, e.kind, 'sm') + '<span class="tname">' + esc(e.name) + '</span></button>' +
'<button type="button" class="tile-edit" data-lact="edit" aria-label="Modifier ' + esc(e.name) + '">' + PENCIL + '</button></div>';
}
function syncCustomBest() { try { window.tylBestiaire.sync(); } catch (e) { /* ignoré */ } }
var libTags = [];
$('libtags').addEventListener('click', function (e) {
var b = e.target.closest('[data-ltag]');
if (!b) return;
var t = b.dataset.ltag, i = libTags.indexOf(t);
if (i >= 0) libTags.splice(i, 1); else libTags.push(t);
renderLib();
});
function renderLib() {
syncCustomBest();
var cnt = {};
lib.forEach(function (e) { if (e.kind === 'pj') (e.tags || []).forEach(function (t) { cnt[t] = (cnt[t] || 0) + 1; }); });
var names = Object.keys(cnt).sort(function (a, b) { return (ROLE_TAGS.indexOf(a) < 0 ? 9 : ROLE_TAGS.indexOf(a)) - (ROLE_TAGS.indexOf(b) < 0 ? 9 : ROLE_TAGS.indexOf(b)) || a.localeCompare(b, 'fr'); });
libTags = libTags.filter(function (t) { return cnt[t]; });
$('libtags').innerHTML = names.length > 1 ? names.map(function (t) { return '<button type="button" class="chip' + (libTags.indexOf(t) >= 0 ? ' on' : '') + '" data-ltag="' + esc(t) + '" aria-pressed="' + (libTags.indexOf(t) >= 0) + '">' + esc(t) + ' <span class="n">' + cnt[t] + '</span></button>'; }).join('') : '';
function fill(id, kind, none) {
var items = lib.filter(function (e) { return e.kind === kind && libTags.every(function (t) { return hasTag(e, t); }); });
$(id).innerHTML = items.length ? items.map(tileHTML).join('') : '';
if (!items.length) $(id).innerHTML = '<p class="hint" style="grid-column:1/-1">' + (libLoaded ? none : 'Chargement…') + '</p>';
}
fill('tilesPj', 'pj', 'Aucun PJ. Crée-en un avec « + Nouveau PJ ».');
}
function renderBar() {
$('round').textContent = S.round;
var has = S.combatants.length > 0;
var started = !!S.activeId && !!byId(S.activeId);
$('next').textContent = started ? 'Tour suivant ›' : 'Démarrer le combat';
$('next').disabled = !has;
$('prev').disabled = !started;
$('stop').hidden = !started;
$('stop').textContent = armed === 'btn:stop' ? 'Confirmer l\'arrêt ?' : 'Stop combat';
$('stop').classList.toggle('armed', armed === 'btn:stop');
$('undo').disabled = undoStack.length === 0; $('redo').disabled = redoStack.length === 0;
$('banner').hidden = !S.example;
var a = byId(S.activeId);
var now = $('now');
if (!has) { now.hidden = true; return; }
now.hidden = false;
if (a) {
now.innerHTML = simple() ? window.tylCS.nowHTML(a) : mtHTML(a);
mtAuto(a);
} else {
mtClear();
now.textContent = 'Le combat n\'a pas commencé. Vérifie les initiatives, puis lance le premier tour.';
}
}
var jdOpen = null;
function jdIsOpen() {
if (jdOpen === null) {
try { var v = localStorage.getItem('tylchronicle-jdock'); jdOpen = v === null ? window.innerWidth >= 1000 : v === '1'; } catch (e) { jdOpen = false; }
}
return jdOpen;
}
var EV_K = {
crit: ['⭐', 'Coup critique'], ko: ['☠', 'À terre'], win: ['🏆', 'Victoire'], hit: ['💥', 'Touché'], heal: ['💚', 'Soin'], miss: ['💨', 'Raté'],
spell: ['✨', 'Sort'], on: ['🟢', 'En ligne'], off: ['⚪', 'Hors ligne'], move: ['👣', 'Déplacement'], warn: ['⚠', 'Attention'], dice: ['🎲', 'Jet'], turn: ['⚔', 'Au tour de'], mine: ['⭐', 'À toi !'], info: ['•', 'Combat']
};
function evText(l) { return String(l || '').replace(/^Round \d+ · /, ''); }
function evKind(l) {
var t = evText(l);
if (/ est en ligne$/.test(t)) return 'on';
if (/ s'est déconnecté/.test(t)) return 'off';
if (/Victoire|tous les ennemis sont vaincus/i.test(t)) return 'win';
if (/tombe à 0|est à terre|meurt|est mort/i.test(t)) return 'ko';
if (/critique|20 naturel/i.test(t) && !/échec critique/i.test(t)) return 'crit';
if (/inflige| −\d+ PV|\bdégâts\b.*\d/i.test(t)) return 'hit';
if (/soigne| \+\d+ PV/i.test(t)) return 'heal';
if (/refusé|impossible|ne peut pas|trop loin|verrouillé|pas son tour|échec critique/i.test(t)) return /échec critique/i.test(t) ? 'miss' : 'warn';
if (/rate\.|raté|rate |aucune touche|sauvegarde réussie/i.test(t)) return 'miss';
if (/^🎲/.test(t)) return 'dice';
if (/lance |^Sort :/i.test(t)) return 'spell';
if (/se déplace|déplacement|\bfonce\b|se désengage/i.test(t)) return 'move';
return 'info';
}
var evKey = '', evTurnKey = '', evT0 = Date.now();
function evActive() {
if (simple()) return false;
if (role === 'joueur') return !!myC() && pv.view !== 'classic' && !(typeof pvEdit !== 'undefined' && pvEdit);
var b = $('mjSceneBox'); return !!b && b.open && view === 'combat';
}
function evPush(kind, text, sub, ms) {
var host = $('evBan');
if (!host) { host = document.createElement('div'); host.id = 'evBan'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
var k = EV_K[kind] || EV_K.info, el = document.createElement('div');
el.className = 'ev ev-' + kind;
el.innerHTML = '<i aria-hidden="true">' + k[0] + '</i><div><small>' + esc(sub || k[1]) + '</small>' + esc(text) + '</div>';
host.appendChild(el);
while (host.children.length > 3) host.removeChild(host.firstChild);
setTimeout(function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 450); }, ms || 6000);
}
function evCheck() {
var head = S.log && S.log[0] ? String(S.log[0]) : '', act = byId(S.activeId), tk = act && !S.won ? S.activeId + ':' + S.round : '';
var show = evActive();
var warm = Date.now() - evT0 < 2500;
if (head !== evKey) {
evKey = head;
if (head && !warm && show) { var kd = evKind(head); if (kd === 'crit' || kd === 'ko' || kd === 'win' || kd === 'warn') evPush(kd, evText(head), null, kd === 'crit' || kd === 'ko' || kd === 'win' ? 9000 : 6000); }
}
if (tk !== evTurnKey) evTurnKey = tk; /* le tour est déjà annoncé dans le bandeau Round de la scène */
}
function renderLog() {
var el = $('log'), dk = $('jdock');
if (!el || !dk) return;
var open = jdIsOpen(), lg = S.log || [];
var cp = {}, pris = {};
(S.coups || []).forEach(function (r) { if (!r.fait && role !== 'joueur') (cp[r.ligne] = cp[r.ligne] || []).push(r.id); });
/* demandes « À valider » : toujours en tête, même quand leur ligne est ancienne */
var att = role !== 'joueur' && window.tylCoups ? window.tylCoups.cleanAttente(S.attente) : [], dj = {};
att.forEach(function (r) { dj[r.ligne] = 1; });
var vus = lg.filter(function (l) { return !dj[l]; });
var tete = att.map(function (r) { return '<li class="lk lk-att"><span><b>À valider :</b> ' + esc(r.txt) + ' <small>' + esc(r.why) + '</small></span><span class="att-b"><button type="button" class="btn sm" data-coup-ok="' + esc(r.id) + '">Appliquer</button><button type="button" class="btn sm" data-coup-non="' + esc(r.id) + '">Refuser</button></span></li>'; }).join('');
el.innerHTML = tete || vus.length ? tete + vus.slice(0, 14).map(function (l, i) { var k = evKind(l); return '<li class="lk lk-' + k + (i === 0 ? ' new' : '') + '"><i aria-hidden="true">' + (EV_K[k] ? EV_K[k][0] : '•') + '</i> ' + esc(l) + (cp[l] && cp[l][pris[l] = (pris[l] || 0)] ? ' <button type="button" class="btn sm" data-coup="' + esc(cp[l][pris[l]++]) + '">Annuler</button>' : '') + '</li>'; }).join('') : '<li>Rien pour l\'instant.</li>';
var pa = $('jdAtt');
if (pa) { pa.hidden = open || !att.length; pa.textContent = att.length + ' à valider'; }
dk.classList.toggle('open', open);
$('jdBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
$('jdLast').textContent = open ? '' : (lg[0] ? String(lg[0]).replace(/^Round \d+ · /, '') : 'Rien pour l\'instant.');
}
document.addEventListener('click', function (ev) {
var cb = ev.target && ev.target.closest ? ev.target.closest('#log [data-coup]') : null;
if (cb) { coupsAnnule(cb.getAttribute('data-coup')); return; }
var cd = ev.target && ev.target.closest ? ev.target.closest('#log [data-coup-ok], #log [data-coup-non]') : null;
if (cd) { coupsDecide(cd.getAttribute('data-coup-ok') || cd.getAttribute('data-coup-non'), cd.hasAttribute('data-coup-ok')); return; }
var b = ev.target && ev.target.closest ? ev.target.closest('#jdBtn') : null;
if (!b) return;
jdOpen = !jdIsOpen();
try { localStorage.setItem('tylchronicle-jdock', jdOpen ? '1' : '0'); } catch (e) { /* ignoré */ }
renderLog();
});
function renderManage() {
var map = { rmMj: ['Retirer tous les monstres', 'Confirmer : retirer les monstres ?'], wipe: ['Tout vider', 'Confirmer : tout vider ?'] };
Object.keys(map).forEach(function (id) {
var b = $(id), on = armed === 'btn:' + id;
b.textContent = on ? map[id][1] : map[id][0];
b.classList.toggle('armed', on);
});
}
function render() { csPre(); coupsVoir(); try { rcSync(); } catch (e) { /* ignoré */ } renderMjScene(); renderBar(); renderList(); renderLib(); renderLog(); renderManage(); renderSync(); renderFormBtns(); renderSpellFlow(); renderCreateList(); refreshTip(); renderPlayer(); renderPvNotes(); renderSnd(); renderPlayersPanel(); renderEnc(); renderCamp(); evCheck(); snWatch(); try { spedMountAll(); } catch (e) { /* ignoré */ } csPost(); }

function tipData(key) {
var p = key.split(':'), id = p.slice(1).join(':');
if (p[0] === 'c') {
var c = byId(id);
if (!c) return null;
var e = libFor(c);
return { role: e ? roleOfEntry(e) : (c.kind === 'pj' ? 'PJ' : 'Monstre'), tags: (e ? e.tags : []).concat(c.tags || []), name: c.name, kind: c.kind, ac: c.ac, hp: c.hp + ' / ' + c.max + (c.temp > 0 ? ' (+' + c.temp + ')' : ''), b: c.b, init: c.init, conds: c.conds, notes: e ? e.notes : (c.cid && bMap[c.cid] ? bNotes(bMap[c.cid]) : ''), cnote: c.notes, img: e ? e.img : '' };
}
if (p[0] === 'b') {
var r = bMap[id];
if (!r) return null;
return { name: r.n, kind: 'mj', ac: r.c, hp: r.h + ' PV', b: r.b, conds: [], notes: bNotes(r), cnote: '', img: '' };
}
var l = libById(id);
if (!l) return null;
return { role: roleOfEntry(l), tags: l.tags || [], name: l.name, kind: l.kind, ac: l.ac, hp: l.hp + ' PV', b: l.b, conds: [], notes: l.notes, cnote: '', img: l.img };
}
function tipHTML(t) {
var img = t.img ? '<img alt="" src="' + t.img + '">' : '<span class="ph">' + esc(initials(t.name)) + '</span>';
return '<div class="tip-img">' + img + '</div><div class="tip-body">' +
'<div class="tip-head"><span class="tag ' + t.kind + '">' + esc(t.role || (t.kind === 'pj' ? 'PJ' : 'Monstre')) + '</span><strong>' + esc(t.name) + '</strong></div>' +
((t.tags || []).filter(function (x) { return ROLE_TAGS.indexOf(x) < 0; }).length ? '<div class="tgs">' + tagPills(t.tags, '') + '</div>' : '') +
'<div class="tip-stats"><span>CA <b>' + t.ac + '</b></span><span>PV <b>' + esc(t.hp) + '</b></span><span>Init. <b>' + (t.b == null ? '—' : sgn(t.b)) + '</b></span></div>' +
(t.conds && t.conds.length ? '<div class="tip-chips">' + t.conds.map(function (x) { return '<span title="' + esc(cdesc(x)) + '">' + esc(x) + (cdesc(x) ? ' : <em style="font-style:normal;opacity:.8">' + esc(cdesc(x)) + '</em>' : '') + '</span>'; }).join('') + '</div>' : '') +
(t.notes ? '<p>' + esc(t.notes) + '</p>' : '') +
(t.cnote ? '<p class="muted">Note de combat : ' + esc(t.cnote) + '</p>' : '') + '</div>';
}
function placeTip(x, y) {
var tip = $('tip');
var w = tip.offsetWidth, h = tip.offsetHeight;
var left = x + 20;
if (left + w > window.innerWidth - 8) left = x - w - 20;
if (left < 8) left = Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2));
var top = y - h / 2;
top = Math.max(8, Math.min(window.innerHeight - h - 8, top));
tip.style.left = left + 'px';
tip.style.top = top + 'px';
}
function showTip(key, x, y) {
var t = tipData(key);
if (!t) { hideTip(); return; }
var tip = $('tip');
tipKey = key;
tip.innerHTML = tipHTML(t);
tip.hidden = false;
placeTip(x, y);
}
function hideTip() { tipKey = null; $('tip').hidden = true; }
function refreshTip() {
if (!tipKey) return;
var t = tipData(tipKey);
if (!t) { hideTip(); return; }
$('tip').innerHTML = tipHTML(t);
}

function showDice(big, det) {
$('diceout').innerHTML = '<span class="big">' + esc(big) + '</span><span class="det">' + esc(det) + '</span>';
dice.unshift(big + ' · ' + det);
dice = dice.slice(0, 6);
$('dhist').innerHTML = dice.slice(1).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
}
function rollDice(sides) {
var n = Math.max(1, Math.min(20, int($('dn').value, 1)));
var m = int($('dm').value, 0);
var rs = [], sum = 0;
for (var i = 0; i < n; i++) { var r = dr(sides); rs.push(r); sum += r; }
var label = n + 'd' + sides + (m ? ' ' + sgn(m) : '');
var extra = '';
if (sides === 20 && n === 1) extra = rs[0] === 20 ? ' · Critique !' : rs[0] === 1 ? ' · Échec critique' : '';
showDice(String(sum + m), label + ' [' + rs.join(', ') + ']' + extra);
}
function rollAdv(adv) {
var m = int($('dm').value, 0);
var a = dr(20), b = dr(20), pick = adv ? Math.max(a, b) : Math.min(a, b);
var extra = pick === 20 ? ' · Critique !' : pick === 1 ? ' · Échec critique' : '';
showDice(String(pick + m), 'd20 ' + (adv ? 'avantage' : 'désavantage') + (m ? ' ' + sgn(m) : '') + ' [' + a + ', ' + b + ']' + extra);
}

var listEl = $('list');
listEl.addEventListener('click', function (e) {
var b = e.target.closest('[data-act]');
if (!b) return;
var li = b.closest('[data-id]');
var id = li && li.dataset.id;
var c = id ? byId(id) : null;
if (!c) return;
var act = b.dataset.act;
if (act === 'dmg' || act === 'heal' || act === 'temp') { hpChange(id, act); return; }
if (act === 'picker') { picking[id] = !picking[id]; render(); return; }
if (act === 'edit') { editing[id] = !editing[id]; render(); return; }
if (act === 'sum') { sumOf(id).open = !sumOf(id).open; render(); return; }
if (act === 'sumpick') {
var rr = bMap[b.dataset.r], sx = sumOf(id);
if (rr) { sx.cid = rr.i; sx.n = rr.n; sx.ac = String(rr.c); sx.hp = String(rr.h); sx.b = rr.b == null ? 0 : rr.b; }
render(); return;
}
if (act === 'petforget') { savePet(libFor(c), null); render(); return; }
if (act === 'sumgo') {
var sg = sumOf(id), nm = (sg.n || '').trim();
if (!nm) return;
var rb = sg.cid ? bMap[sg.cid] : null;
summon(c, { n: nm, ac: int(sg.ac, rb ? rb.c : 10), hp: int(sg.hp, rb ? rb.h : 1), b: rb && rb.b != null ? rb.b : 0, cid: rb && !rb.custom ? rb.i : '', libId: rb && rb.custom ? rb.lid : '', atk: sg.atk || '' }, sg.al, sg.mem);
sumSt[id] = { q: '', cid: '', n: '', ac: '', hp: '', al: false, mem: false, open: false };
render(); return;
}
if (act === 'tolib') { cardToLib(c); return; }
if (act === 'eco') {
var ek0 = b.dataset.k;
mutate(function () { var e0 = ecoOf(c); if (ek0 === 'a') { e0.a = e0.a ? 0 : 1; if (!e0.a) e0.n = 0; } else if (ek0 === 'b') { e0.b = e0.b ? 0 : 1; if (!e0.b) e0.bs = 0; } else if (ek0 === 'r') e0.r = e0.r ? 0 : 1; c.eco = e0; }, null);
return;
}
if (act === 'sheet') { openMonSheet(c.cid ? bMap[c.cid] : null); return; }
if (act === 'acts') { actsOpen[id] = !actsOpen[id]; render(); return; }
if (act === 'advmode') { advMode[id] = b.dataset.m; render(); return; }
if (act === 'atk') {
var atk = atksFor(c)[int(b.dataset.i, 0)];
if (atk) { atkFlow(id, c.name, atk.n, atk.b, advMode[id] || 'n', atk.dmg); if (S.activeId === c.id) ecoApply(c, 'a', { atk: true }); }
return;
}
if (act === 'del') {
if (!confirmed('del:' + id)) return;
mutate(function () {
if (S.activeId === id) gapMark(function (x) { return x.id === id; });
S.combatants = S.combatants.filter(function (x) { return x.id !== id; });
if (S.activeId === id) { S.activeId = null; S.gap = 1; gapEnd(); }
}, c.name + ' quitte le combat');
return;
}
if (act === 'duradd') { durAdd(c, li); return; }
if (act === 'durrm' || act === 'durp' || act === 'durx') { durAct(act, c, b.dataset.k); return; }
if (act === 'cond') {
var name = b.dataset.c;
if (name === 'Épuisement') {
mutate(function () {
var lv = int(c.ex, 0), i0 = c.conds.indexOf(name);
if (i0 < 0) { c.ex = 1; c.conds.push(name); }
else if (lv >= 6) { c.ex = 0; c.conds.splice(i0, 1); }
else c.ex = Math.max(1, lv) + 1;
}, function () { return c.name + (c.conds.indexOf(name) >= 0 ? ' : épuisement niveau ' + c.ex + (c.ex >= 6 ? ' (mort)' : '') : ' n\u2019est plus épuisé·e'); });
return;
}
mutate(function () {
var i = c.conds.indexOf(name);
if (i >= 0) c.conds.splice(i, 1); else c.conds.push(name);
}, function () { return c.name + (c.conds.indexOf(name) >= 0 ? ' : ' + name : ' n\'est plus ' + name.toLowerCase()); });
return;
}
if (act === 'crok') {
var ci = int(b.dataset.i, 0);
mutate(function () { if (c.cr) { c.cr.splice(ci, 1); if (!c.cr.length) delete c.cr; } }, null);
return;
}
if (act === 'ds') {
var t = b.dataset.t, i = int(b.dataset.i, 1);
mutate(function () { c.ds[t] = c.ds[t] === i ? i - 1 : i; }, function () {
return c.name + ' : jets contre la mort, ' + c.ds.s + ' réussite(s) et ' + c.ds.f + ' échec(s)';
});
}
});
listEl.addEventListener('input', function (e) {
var el = e.target;
if (el.dataset && el.dataset.durf) { var lid = el.closest('[data-id]'); if (lid) { var ff = durF[lid.dataset.id] = durF[lid.dataset.id] || { k: '', v: '' }; ff[el.dataset.durf] = el.value; } el.removeAttribute('aria-invalid'); return; }
if (el.dataset && el.dataset.sum) {
var li0 = el.closest('[data-id]'), sx = li0 && sumOf(li0.dataset.id);
if (!sx) return;
if (el.type === 'checkbox') sx[el.dataset.sum] = el.checked; else sx[el.dataset.sum] = el.value;
if (el.dataset.sum === 'q') render();
return;
}
if (el.classList && el.classList.contains('amt')) {
var li = el.closest('[data-id]');
if (li) amounts[li.dataset.id] = el.value;
}
});
listEl.addEventListener('keydown', function (e) {
if (e.key === 'Enter' && e.target.dataset && e.target.dataset.durf) { var lik = e.target.closest('[data-id]'), ck = lik && byId(lik.dataset.id); if (ck) durAdd(ck, lik); return; }
if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('amt')) {
var li = e.target.closest('[data-id]');
if (li) { amounts[li.dataset.id] = e.target.value; hpChange(li.dataset.id, 'dmg'); }
}
});
listEl.addEventListener('change', function (e) {
var el = e.target, f = el.dataset && el.dataset.field;
if (!f) return;
var li = el.closest('[data-id]');
var c = li && byId(li.dataset.id);
if (!c) return;
if (f === 'img') { cardImage(c, el.files && el.files[0]); return; }
mutate(function () {
if (f === 'init') c.init = int(el.value, c.init);
else if (f === 'name') c.name = el.value.trim() || c.name;
else if (f === 'kind') c.kind = el.value === 'pj' ? 'pj' : 'mj';
else if (f === 'ac') c.ac = int(el.value, c.ac);
else if (f === 'b') c.b = int(el.value, c.b);
else if (f === 'max') { c.max = Math.max(1, int(el.value, c.max)); if (c.hp > c.max) c.hp = c.max; }
else if (f === 'hp') { c.hp = Math.max(0, Math.min(c.max, int(el.value, c.hp))); if (c.hp > 0) c.ds = { s: 0, f: 0 }; }
else if (f === 'temp') c.temp = Math.max(0, int(el.value, c.temp));
else if (f === 'notes') c.notes = el.value.trim();
else if (f === 'tags') c.tags = cleanTags(el.value.split(','));
}, null);
});

$('next').addEventListener('click', function () { stepGate(1); });
$('stop').addEventListener('click', function () {
if (!confirmed('btn:stop')) return;
var r = S.round;
flows = {};
mutate(function () { S.activeId = null; S.round = 1; S.gap = 0; rcClearAll(); }, 'Combat arrêté au round ' + r);
});
$('prev').addEventListener('click', function () { step(-1); });
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);
$('addAll').addEventListener('click', addGroup);
$('addAllEmpty').addEventListener('click', addGroup);
$('clearExample').addEventListener('click', function () {
mutate(function () { rcClearAll(); S.combatants = []; S.activeId = null; S.round = 1; S.gap = 0; S.log = []; }, null);
});
$('rerollMj').addEventListener('click', function () {
mutate(function () { S.combatants.forEach(function (c) { if (c.kind === 'mj') c.init = d(20) + c.b; }); }, 'Initiative des monstres relancée');
});
$('restart').addEventListener('click', function () {
mutate(function () { S.round = 1; S.activeId = null; S.gap = 0; rcClearAll(); S.combatants.forEach(ecoReset); }, 'Retour au round 1');
});
$('restGroup').addEventListener('click', function () {
mutate(function () {
S.combatants.forEach(function (c) { if (c.kind === 'pj') { c.hp = c.max; c.temp = 0; c.ds = { s: 0, f: 0 }; } });
}, 'Repos long : le groupe retrouve tous ses PV, emplacements et ressources');
lib.forEach(function (en) { if ((hasTag(en, 'PJ') || en.ct === 'pj') && (tkOK(en) || (en.x && en.x.chg))) tkRest(en, 'long'); });
});
$('rmMj').addEventListener('click', function () {
if (!confirmed('btn:rmMj')) return;
mutate(function () {
var am0 = byId(S.activeId); if (am0 && am0.kind === 'mj') gapMark(function (x) { return x.kind === 'mj'; });
S.combatants = S.combatants.filter(function (c) { return c.kind !== 'mj'; });
if (S.activeId && !byId(S.activeId)) { S.activeId = null; S.gap = 1; gapEnd(); }
}, 'Les monstres sont retirés');
});
$('wipe').addEventListener('click', function () {
if (!confirmed('btn:wipe')) return;
mutate(function () { rcClearAll(); S.combatants = []; S.activeId = null; S.round = 1; S.gap = 0; S.log = []; }, null);
});

function onTiles(e) {
var b = e.target.closest('[data-lact]');
if (!b) return;
var t = b.closest('[data-lid]');
var entry = t && libById(t.dataset.lid);
if (!entry) return;
if (b.dataset.lact === 'edit') { editEntry(entry); return; }
addCreatures(entryToO(entry), entry.kind, 1, null);
}
$('tilesPj').addEventListener('click', onTiles);
$('newPj').addEventListener('click', function () { goCreate('pj'); });

$('ln').addEventListener('input', function () { if (!formImg) renderFormImg(); });
$('lk').addEventListener('change', function () { if (form && form.mode === 'new') $('lt').value = defType($('lk').value); syncCamp(); renderFormImg(); });
$('limgfile').addEventListener('change', function (e) {
var f = e.target.files && e.target.files[0];
if (!f) return;
fileToDataURL(f, function (url) { formImg = url; renderFormImg(); });
});
$('limgclear').addEventListener('click', function () { formImg = ''; $('limgfile').value = ''; renderFormImg(); });
$('lCancel').addEventListener('click', closeForm);
$('lform').addEventListener('submit', function (e) { e.preventDefault(); });
$('lSave').addEventListener('click', function () {
if (!form) return;
var v = readForm();
var e = { id: form.mode === 'edit' ? form.id : uid(), kind: v.kind, name: v.name, ac: v.ac, hp: v.hp, b: v.b, notes: v.notes, img: v.img, cat: v.cat, type: v.type, z: v.z, fp: v.fp };
libSave(e, form.base, closeForm);
});
$('lAdd').addEventListener('click', function () {
if (!form) return;
var v = readForm();
var libId = '';
if ($('lkeep').checked) {
libId = uid();
libSave({ id: libId, kind: v.kind, name: v.name, ac: v.ac, hp: v.hp, b: v.b, notes: v.notes, img: v.img, cat: v.cat, type: v.type, z: v.z, fp: v.fp });
}
var q = Math.max(1, Math.min(20, int($('lq').value, 1)));
var initRaw = $('li').value.trim();
addCreatures({ n: v.name, ac: v.ac, hp: v.hp, b: v.b, libId: libId }, v.kind, q, initRaw === '' ? null : int(initRaw, 0));
closeForm();
});
$('lDel').addEventListener('click', function () {
if (!form || form.mode !== 'edit') return;
if (armed !== 'ldel') { arm('ldel'); return; }
libDelete(form.id);
closeForm();
});

$('dieRow').innerHTML = DICE.map(function (s) { return '<button type="button" class="btn sm" data-s="' + s + '">d' + s + '</button>'; }).join('');
$('dieRow').addEventListener('click', function (e) {
var b = e.target.closest('[data-s]');
if (b) rollDice(int(b.dataset.s, 20));
});
$('adv').addEventListener('click', function () { rollAdv(true); });
$('dis').addEventListener('click', function () { rollAdv(false); });

var INTERACTIVE = 'button,input,select,textarea,label,.editgrid,.death,.acts';
document.addEventListener('mouseover', function (e) {
if (e.target.closest && e.target.closest('#tip')) return;
var t = e.target.closest ? e.target.closest('[data-tip]') : null;
if (!t) { hideTip(); return; }
if (t.classList.contains('card') && e.target.closest(INTERACTIVE)) { hideTip(); return; }
showTip(t.dataset.tip, e.clientX, e.clientY);
});
document.addEventListener('mousemove', function (e) { if (tipKey) placeTip(e.clientX, e.clientY); });
document.addEventListener('focusin', function (e) {
var t = e.target.closest ? e.target.closest('.tile[data-tip], .brow[data-tip]') : null;
if (!t) return;
var r = t.getBoundingClientRect();
showTip(t.dataset.tip, r.left, r.top + r.height / 2);
});
document.addEventListener('focusout', function (e) { if (e.target.closest && e.target.closest('.tile[data-tip], .brow[data-tip]')) hideTip(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideTip(); });
window.addEventListener('scroll', hideTip, true);
document.addEventListener('click', function (e) {
if (!window.matchMedia || !window.matchMedia('(hover: none)').matches) return;
var av = e.target.closest ? e.target.closest('.card .avatar') : null;
if (av) {
var t = av.closest('[data-tip]');
var r = av.getBoundingClientRect();
if (t) showTip(t.dataset.tip, r.right, r.top + r.height / 2);
return;
}
if (!(e.target.closest && e.target.closest('#tip'))) hideTip();
});


var PAGE = 40;
/* Bestiaire du MJ : bestiaire.js. Absent ou en erreur : liste vide, le combat (noms libres) et le reste du site continuent. */
try { if (window.tylBestiaire) window.tylBestiaire.bind({ $: $, esc: esc, int: int, uid: uid, fold: fold, crNum: crNum, PAGE: PAGE, PENCIL: PENCIL, ROLE_TAGS: ROLE_TAGS, lib: function () { return lib; }, campOf: campOf, defType: defType,
libById: function (id) { return libById(id); }, libSave: function (e) { libSave(e); }, editEntry: function (e) { editEntry(e); }, addCreatures: function (o, kind, qty, init) { addCreatures(o, kind, qty, init); }, hideTip: function () { hideTip(); } }); } catch (e) { /* ignoré */ }
var bMap = (window.tylBestiaire && window.tylBestiaire.map) || {}, bTypes = (window.tylBestiaire && window.tylBestiaire.types) || [];
function best() { try { return window.tylBestiaire.liste(); } catch (e) { return []; } }
function openMonSheet(r) { try { window.tylBestiaire.fiche(r); } catch (e) { /* ignoré */ } }
function bNotes(r) { try { return window.tylBestiaire.notes(r); } catch (e) { return ''; } }
function buildBestUI() { try { window.tylBestiaire.construire(); } catch (e) { /* ignoré */ } }


var flows = {}, actsOpen = {}, advMode = {};
function logLine(t) { S.log.unshift('Round ' + S.round + ' · ' + t); S.log = S.log.slice(0, 40); save(); renderLog(); renderMjScene(); }
function parseDmg(s) {
var out = [], re = /(\d+d\d+(?:\s?[+−-]\s?\d+)?)\s*([a-zàâéèêîôûç]*)/gi, m;
while ((m = re.exec(s || ''))) out.push({ d: m[1].replace(/\s/g, '').replace('−', '-'), t: m[2] || '' });
return out;
}
function parseAtk(text) {
var out = [];
String(text || '').split(/[\n·|;]/).forEach(function (seg) {
var m = /^\s*(.+?)\s+([+−-]\d+)\s*(?:\((.*)\))?\s*$/.exec(seg);
if (!m) return;
out.push({ n: m[1].replace(/^[•\-\s]+/, ''), b: parseInt(m[2].replace('−', '-'), 10), dmg: parseDmg(m[3]) });
});
return out;
}
function atksFor(c) {
var raw = atksRaw(c);
if (!c || typeof pcInfo !== 'function' || !pcInfo(c)) return raw;
return raw.map(function (x, i) { var m = arModel(c, i, {}); return m ? { n: x.n, b: m.bonus, dmg: m.parts } : x; });
}
function atksRaw(c) {
var e = libFor(c), a = c.atk ? parseAtk(c.atk) : (e ? parseAtk(e.notes) : []);
if (!a.length && c.cid && bMap[c.cid]) a = parseAtk(bMap[c.cid].a);
return a;
}
function rollExpr(expr, crit) {
var m = /^(\d+)d(\d+)(?:([+-])(\d+))?$/.exec(String(expr).replace(/\s/g, '').replace('−', '-'));
if (!m) return { total: 0, text: expr + ' (illisible)' };
var n = int(m[1], 1) * (crit ? 2 : 1), sides = int(m[2], 6), rs = [], sum = 0;
for (var i = 0; i < n; i++) { var r = dr(sides); rs.push(r); sum += r; }
var mod = m[3] ? (m[3] === '-' ? -1 : 1) * int(m[4], 0) : 0;
return { total: sum + mod, text: n + 'd' + sides + ' [' + rs.join(', ') + ']' + (mod ? ' ' + sgn(mod) : '') };
}
function rollParts(parts, crit, half) {
var tot = 0, lines = [];
parts.forEach(function (p) {
var r = rollExpr(p.d, crit), v = Math.max(0, r.total);
tot += v;
lines.push(r.text + ' = ' + v + (p.t ? ' ' + p.t : ''));
});
if (half) tot = Math.floor(tot / 2);
return { total: tot, lines: lines, half: !!half, crit: !!crit };
}
function rollD20(bonus, mode) {
var a = dr(20), b = mode === 'a' || mode === 'd' ? dr(20) : null;
var nat = mode === 'a' ? Math.max(a, b) : mode === 'd' ? Math.min(a, b) : a;
var det = b == null ? '[' + a + ']' : '[' + a + ', ' + b + '] ' + (mode === 'a' ? 'avantage' : 'désavantage') + ' → ' + nat;
return { nat: nat, total: nat + bonus, text: 'd20 ' + det + ' ' + sgn(bonus) + ' = ' + (nat + bonus) };
}
function refreshFlow(key) { if (key === 'sp') renderSpellFlow(); else { renderList(); renderBar(); } if (zoneShown || zoneFlow()) { try { renderMjScene(); } catch (e) { /* ignoré */ } } }
function atkFlow(key, owner, title, bonus, mode, parts, tgt0, oaf) {
var tq = tgt0 || (flows[key] ? flows[key].tgt : ''), tqc = tq ? byId(tq) : null;
if (tqc && rlOn('esq') && condHas(tqc, 'Esquive')) mode = mode === 'a' ? 'n' : 'd';
var r = rollD20(bonus, mode);
if (r.nat === 1) snNat1(owner, title);
flows[key] = { src: key === 'sp' ? '' : key, owner: owner, title: title, step: 'ask', roll: r, parts: parts || [], tgt: tgt0 || (flows[key] ? flows[key].tgt : ''), oa: !!oaf };
logLine(owner + ' : ' + title + ', ' + r.text + (r.nat === 20 ? ' · critique !' : r.nat === 1 ? ' · échec critique' : ''));
if (!flowAuto(key)) refreshFlow(key);
}
function flowAuto(key) {
var f = flows[key];
if (!f || !f.roll || !(f.step === 'ask' || (f.vs && (f.step === 'miss' || f.step === 'res')))) return false;
var t = f.tgt ? byId(f.tgt) : null;
if (!t || (f.src && t.id === f.src)) return false;
var hit = f.roll.nat === 20 || (f.roll.nat !== 1 && f.roll.total >= acNow(t));
f.vs = 'Contre ' + t.name + ' (CA ' + acNow(t) + ') : ' + f.roll.total + (f.roll.nat === 20 ? ' (20 naturel)' : f.roll.nat === 1 ? ' (1 naturel)' : '') + ' → ' + (hit ? 'touché' : 'raté');
if (hit && f.step === 'res' && f.res) { f.note = ''; refreshFlow(key); return true; }
if (!hit && f.step === 'miss') { refreshFlow(key); return true; }
onFlow(key, hit ? 'hit' : 'miss', true);
return true;
}
function tgtSelect(f) {
var me = f.src ? byId(f.src) : null, prof = me && mapOn() && !f.aoe ? atkProf({ n: f.title }) : null;
return '<select data-ftgt aria-label="Cible"><option value="">— Cible —</option>' + S.combatants.map(function (x) {
var sb = !!(me && x.id === me.id && !f.heal), why = prof && x.id !== me.id ? tgtCheck(me, x, prof, true) : '', dist = prof && me.p && x.p ? ' · à ' + cheb2(me, x) + ' c.' : '';
return '<option value="' + esc(x.id) + '"' + (f.tgt === x.id ? ' selected' : '') + ((why || sb) && f.tgt !== x.id ? ' disabled' : '') + '>' + esc(x.name) + ' (CA ' + x.ac + ', ' + x.hp + '/' + x.max + ' PV)' + dist + (sb ? ' ✖ soi-même' : '') + (why && x.id !== me.id ? ' ✖ ' + (/trop loin/.test(why) ? 'hors de portée' : /obstacle/.test(why) ? 'obstacle' : 'inaccessible') : '') + '</option>';
}).join('') + '</select>';
}
function flowHTML(key) {
var f = flows[key];
if (!f) return '';
var t = f.tgt ? byId(f.tgt) : null;
var h = '<div class="flow" data-fkey="' + esc(key) + '"><div class="fl-title">' + esc(f.title) + '</div>';
if (f.roll) h += '<div class="fl-line">' + esc(f.roll.text) + (f.roll.nat === 20 ? ' · <b class="ok">Critique !</b>' : f.roll.nat === 1 ? ' · <b class="bad">Échec critique</b>' : '') + '</div>';
if (f.verdict && f.step !== 'ask') { var vf = f.vfresh; f.vfresh = false; h += '<div class="fl-verdict v-' + f.verdict + (vf ? ' fresh' : '') + '">' + ({ hit: 'TOUCHÉ', crit: 'CRITIQUE !', miss: 'RATÉ', fumble: 'ÉCHEC CRITIQUE', saved: 'SAUVEGARDE RÉUSSIE' })[f.verdict] + '</div>'; }
if (f.vs) h += '<div class="fl-line"><b>' + esc(f.vs) + '</b></div>';
if (f.zone) {
h += zoneHTML(key, f);
if (f.note) h += '<div class="fl-line muted">' + esc(f.note) + '</div>';
return h + '<div class="btnrow"><button type="button" class="btn sm' + (f.zone.step === 'done' ? ' primary' : '') + '" data-fa="close">' + (f.zone.step === 'done' ? 'OK' : 'Fermer') + '</button></div></div>';
}
if (f.step === 'ask') {
h += '<div class="fl-line">' + tgtSelect(f) + '</div>';
h += '<div class="fl-line muted">' + (t && f.src && t.id === f.src && !f.heal ? 'On ne peut pas se cibler soi-même pour se blesser : choisis une autre cible.' : 'Choisis la cible : touché ou raté est décidé tout seul d\'après sa CA.') + '</div>';
h += '<div class="btnrow"><button type="button" class="btn sm" data-fa="hit">Forcer : touché</button><button type="button" class="btn sm" data-fa="miss">Forcer : raté</button></div>';
} else if (f.step === 'save') {
if (f.aoe && f.parts && f.parts.length) h += '<div class="btnrow"><button type="button" class="btn sm primary" data-fa="zone">🎯 Mode zone : plusieurs cibles</button></div>';
h += '<div class="fl-line">' + tgtSelect(f) + '</div><div class="fl-q">Sauvegarde ' + esc(f.sv) + ' DD ' + f.dc + ' : la cible…</div><div class="btnrow"><button type="button" class="btn sm" data-fa="savefail">Rate la sauvegarde</button><button type="button" class="btn sm" data-fa="savepass">Réussit</button></div>';
} else if (f.step === 'miss') {
h += '<div class="fl-line"><b>' + esc(f.missText || 'Raté.') + '</b></div>';
if (f.roll) h += '<div class="fl-line">' + tgtSelect(f) + '</div><div class="btnrow"><button type="button" class="btn sm" data-fa="hit">Finalement touché</button></div>';
} else if (f.step === 'res' && f.res) {
f.res.lines.forEach(function (l) { h += '<div class="fl-line">' + esc(l) + '</div>'; });
var fn0 = flowAmt(f);
h += '<div class="fl-total">' + fn0 + (f.heal ? ' PV rendus' : ' dégâts') + (f.res.crit ? ' · critique' : '') + (f.res.half ? ' · moitié' : '') + (fn0 !== f.res.total ? ' <span class="muted">(' + f.res.total + (f.mod === 'r' ? ' → résistance' : ' → vulnérabilité') + ')</span>' : '') + '</div>';
if (!f.heal && key !== 'sp') h += '<div class="chips" role="group" aria-label="Résistance">' + [['n', 'Normal'], ['r', 'Résistance ½'], ['v', 'Vulnérable ×2']].map(function (x) { return '<button type="button" class="chip' + ((f.mod || 'n') === x[0] ? ' on' : '') + '" data-fa="mod:' + x[0] + '" aria-pressed="' + ((f.mod || 'n') === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
h += '<div class="fl-line">' + tgtSelect(f) + '</div><div class="btnrow"><button type="button" class="btn sm primary" data-fa="apply"' + (t ? '' : ' disabled') + '>' + (f.heal ? 'Soigner' : 'Appliquer') + (t ? ' ' + esc(t.name) + ' (' + fn0 + ')' : ' : choisis une cible') + '</button><button type="button" class="btn sm" data-fa="reroll">Relancer</button>' + (f.roll && !f.heal ? '<button type="button" class="btn sm" data-fa="miss">Finalement raté</button>' : '') + '</div>';
} else if (f.step === 'done' && f.done) {
var fr = f.fresh; f.fresh = false;
h += '<div class="fl-done' + (fr ? ' pop' : '') + '">✓ <b>' + (f.done.heal ? 'Soin appliqué' : 'Dégâts appliqués') + '</b> : ' + esc(f.done.name) + (f.done.heal ? ' +' : ' −') + f.done.n + ' PV → ' + f.done.hp + '/' + f.done.max + (f.done.ko ? ' · <b class="bad">tombe à 0</b>' : '') + '<div class="fl-hpbar ' + (f.done.hp / Math.max(1, f.done.max) <= 0.25 ? 'bad' : f.done.hp / Math.max(1, f.done.max) <= 0.5 ? 'warn' : '') + '"><b style="width:' + Math.round(Math.max(0, f.done.hp) / Math.max(1, f.done.max) * 100) + '%"></b></div></div>';
if (f.seq === mutSeq && undoStack.length) h += '<div class="btnrow"><button type="button" class="btn sm" data-fa="undo">↶ Annuler cette application</button></div>';
}
if (f.note) h += '<div class="fl-line muted">' + esc(f.note) + '</div>';
return h + '<div class="btnrow"><button type="button" class="btn sm' + (f.step === 'done' || f.step === 'miss' ? ' primary' : '') + '" data-fa="close">' + (f.step === 'done' || f.step === 'miss' ? 'OK' : 'Fermer') + '</button></div></div>';
}
function flowAmt(f) { var n = f.res ? f.res.total : 0; return f.heal ? n : f.mod === 'r' ? Math.floor(n / 2) : f.mod === 'v' ? n * 2 : n; }
var mjAutoOn = false;
try { mjAutoOn = localStorage.getItem('tylchronicle-mjauto') === '1'; } catch (e) { mjAutoOn = false; }
function doDamage(f, crit, half) {
f.res = rollParts(f.parts, crit, half);
f.applied = false;
f.step = 'res';
f.note = f.parts.length ? '' : 'Aucun dégât renseigné pour cette action.';
logLine(f.owner + ' : ' + f.title + (f.heal ? ' soigne ' : ' inflige ') + f.res.total + (f.res.crit ? ' (critique)' : '') + (f.res.half ? ' (moitié)' : '') + ' [' + f.res.lines.join(' ; ') + ']');
}
var CLS_SAVES = { 'Barbare': ['for', 'con'], 'Barde': ['dex', 'cha'], 'Clerc': ['sag', 'cha'], 'Druide': ['int', 'sag'], 'Ensorceleur': ['con', 'cha'], 'Guerrier': ['for', 'con'], 'Magicien': ['int', 'sag'], 'Moine': ['for', 'dex'], 'Occultiste': ['sag', 'cha'], 'Paladin': ['sag', 'cha'], 'Rôdeur': ['for', 'dex'], 'Roublard': ['dex', 'int'] };
var AB_I = { for: 0, dex: 1, con: 2, int: 3, sag: 4, cha: 5 };
function zShape(txt) {
var t = String(txt || ''), m, num = function (s) { return parseFloat(String(s).replace(',', '.')); };
if ((m = /c[ôo]ne de (\d+(?:[.,]\d+)?)\s*m/i.exec(t))) return { k: 'cone', len: Math.max(1, rcells(num(m[1]))), w: 1 };
if ((m = /ligne de (\d+(?:[.,]\d+)?)\s*m[^.]{0,20}?(?:de long)?(?:[^.]{0,12}?(\d+(?:[.,]\d+)?)\s*m[^.]{0,12}?de large)?/i.exec(t))) return { k: 'line', len: Math.max(1, rcells(num(m[1]))), w: m[2] ? Math.max(1, rcells(num(m[2]))) : 1 };
if ((m = /cube de (\d+(?:[.,]\d+)?)\s*m/i.exec(t))) {
var far = !/(?:partant|émanant|émane|provenant) de vous/i.test(t) && /à portée|dans la portée|point (?:que vous choisissez|de votre choix)|centré sur (?:un|ce) point|à partir de ce point/i.test(t);
return far ? { k: 'cube', s: Math.max(1, rcells(num(m[1]))), far: 1 } : { k: 'cube', s: Math.max(1, rcells(num(m[1]))) };
}
if ((m = /(?:rayon de|sph[èe]re de|cercle de|cylindre de|zone de)\s*(\d+(?:[.,]\d+)?)\s*m/i.exec(t))) return { k: 'sph', r: Math.max(1, rcells(num(m[1]))) };
return { k: 'sph', r: 4 };
}
function zSideTargets(f, mode) {
var src = f.src ? byId(f.src) : null, sa = src ? isAlly(src) : false;
return S.combatants.filter(function (x) {
if (!x || x.hp <= 0 || (src && x.id === src.id)) return false;
if (mode === 'foe') return isAlly(x) !== sa;
if (mode === 'ally') return isAlly(x) === sa;
return true;
});
}
function zDirU(f, z, src) {
var dt = z && z.dir ? byId(z.dir) : (f && f.tgt ? byId(f.tgt) : null);
if (!dt || !dt.p || !src || !src.p || dt.id === src.id) return null;
var dx = dt.p[0] - src.p[0], dy = dt.p[1] - src.p[1], L = Math.sqrt(dx * dx + dy * dy);
return L ? [dx / L, dy / L] : null;
}
function zCtrMode(sh) { return !!sh && (sh.k === 'sph' || (sh.k === 'cube' && !!sh.far)); }
function zGeom(f, z, src) {
var sh = z.shape, c0 = src, u = null, cb = null;
if (sh.k === 'sph' && z.ctr && byId(z.ctr) && byId(z.ctr).p) c0 = byId(z.ctr);
if (sh.k === 'cube' && sh.far) {
var ct = z.ctr ? byId(z.ctr) : (f && f.tgt ? byId(f.tgt) : null);
if (ct && ct.p) c0 = ct;
var Nf = Math.max(1, int(sh.s, 1)), lf = Math.floor((Nf - 1) / 2);
return { sh: sh, c0: c0, u: null, cb: { far: 1, N: Nf, lx: c0.p[0] - lf, ly: c0.p[1] - lf }, o: src.p };
}
if (sh.k !== 'sph') { u = zDirU(f, z, src); if (!u) return null; }
if (sh.k === 'cube') {
var N = Math.max(1, int(sh.s, 1)), ax = Math.abs(u[0]) >= Math.abs(u[1]) ? 0 : 1, pa = 1 - ax, ps = u[pa] < 0 ? -1 : 1;
cb = { N: N, ax: ax, pa: pa, sg: u[ax] < 0 ? -1 : 1, lo: src.p[pa] - Math.floor((N - 1) / 2) - (N % 2 === 0 && ps < 0 ? 1 : 0) };
}
return { sh: sh, c0: c0, u: u, cb: cb, o: src.p };
}
function zHas(g, q) {
var sh = g.sh, o = g.o;
if (sh.k === 'sph') return cheb(g.c0.p, q) <= sh.r;
if (g.cb && g.cb.far) { var fx = q[0] - g.cb.lx, fy = q[1] - g.cb.ly; return fx >= 0 && fx < g.cb.N && fy >= 0 && fy < g.cb.N; }
if (q[0] === o[0] && q[1] === o[1]) return false;
if (sh.k === 'cube') { var a = g.cb.sg * (q[g.cb.ax] - o[g.cb.ax]), b = q[g.cb.pa] - g.cb.lo; return a >= 1 && a <= g.cb.N && b >= 0 && b < g.cb.N; }
var ddx = q[0] - o[0], ddy = q[1] - o[1], along = ddx * g.u[0] + ddy * g.u[1], perp = Math.abs(ddx * g.u[1] - ddy * g.u[0]);
if (along < 0.5 - 1e-6 || along > sh.len + 0.5) return false;
return sh.k === 'cone' ? perp <= along / 2 + 0.5 : perp <= Math.max(0.5, sh.w / 2) + 0.05;
}
function zInShape(f, z) {
var src = f.src ? byId(f.src) : null, ids = [];
if (!src || !src.p || !mapOn()) return null;
var g = zGeom(f, z, src);
if (!g) return null;
zSideTargets(f, '').forEach(function (x) {
if (!x.p || (x.fl | 0) !== (src.fl | 0)) return;
if (zHas(g, x.p)) ids.push(x.id);
});
return ids;
}
function zSave(t, f) {
var ab = String(f.sv || 'DEX').toLowerCase().slice(0, 3), ai = AB_I[ab], bonus = 0, known = false, auto = '', adv = 'n', notes = [], d = null, r = t.cid ? bMap[t.cid] : null, pc = pcInfo(t);
if (pc) {
known = true; bonus = abMod(pc.ab, ab);
var cl0 = classesFromX(pc.x)[0];
if (cl0 && CLS_SAVES[cl0.n] && CLS_SAVES[cl0.n].indexOf(ab) >= 0) bonus += pc.pb;
} else if (r && r.d && r.d.st) {
d = r.d; known = true; bonus = Math.floor((int(d.st[ai], 10) - 10) / 2);
var sm = new RegExp(ab.charAt(0).toUpperCase() + ab.slice(1) + '\\s*([+−-]\\d+)', 'i').exec(d.sv || '');
if (sm) bonus = int(String(sm[1]).replace('−', '-'), bonus);
}
var inc = condHas(t, INCAP);
if ((ab === 'for' || ab === 'dex') && condHas(t, ['Paralysé', 'Pétrifié', 'Étourdi', 'Inconscient'])) { auto = 'fail'; notes.push('état : échoue automatiquement'); }
if (ab === 'dex' && rlOn('cov')) { if (condHas(t, 'Couvert ¾')) { bonus += 5; notes.push('couvert ¾ +5'); } else if (condHas(t, 'Couvert ½')) { bonus += 2; notes.push('couvert ½ +2'); } }
if (ab === 'dex' && !inc) { if (condHas(t, 'Esquive')) { adv = 'a'; notes.push('Esquive : avantage'); } if (condHas(t, 'Entravé')) { adv = adv === 'a' ? 'n' : 'd'; notes.push('Entravé : désavantage'); } }
var evade = false;
if (pc && ab === 'dex' && !inc) classesFromX(pc.x).forEach(function (k) { if ((k.n === 'Roublard' || k.n === 'Moine') && k.lv >= 7) evade = true; });
if (evade) notes.push('Évasion');
if (!known) notes.push('bonus inconnu : +0');
return { bonus: bonus, auto: auto, adv: adv, notes: notes, evade: evade };
}
function zRowAmt(f, row) {
var z = f.zone, tot = z.dmg ? z.dmg.total : 0, base;
if (row.evade && f.halfOk) base = row.saved ? 0 : Math.floor(tot / 2);
else base = row.saved ? (f.halfOk ? Math.floor(tot / 2) : 0) : tot;
if (row.mod === 'r') base = Math.floor(base / 2); else if (row.mod === 'v') base = base * 2; else if (row.mod === 'z') base = 0;
return base;
}
function zoneHTML(key, f) {
var z = f.zone, src = f.src ? byId(f.src) : null, h = '';
var dmgTxt = f.parts.map(function (p) { return p.d + (p.t ? ' ' + p.t : ''); }).join(' + ');
h += '<div class="fl-q">🎯 Zone · sauvegarde ' + esc(f.sv) + ' DD ' + f.dc + ' · ' + esc(dmgTxt) + (f.halfOk ? ' (moitié si réussite)' : ' (rien si réussite)') + '</div>';
if (z.step === 'pick') {
var n = Object.keys(z.sel).filter(function (k) { return z.sel[k] && byId(k); }).length, cands = zSideTargets(f, '');
h += '<div class="zbar"><button type="button" class="chip" data-fa="zall:foe">Ennemis du lanceur</button><button type="button" class="chip" data-fa="zall:ally">Alliés du lanceur</button><button type="button" class="chip" data-fa="zall:all">Tous sauf lanceur</button><button type="button" class="chip" data-fa="zall:none">Aucun</button></div>';
if (mapOn() && src && src.p) {
var sh = z.shape, cm0 = zCtrMode(sh), dirOpts = '<option value="">— ' + (sh.k === 'sph' ? 'Centre : le lanceur' : cm0 ? 'Centre : la cible' : 'Direction : vers…') + ' —</option>' + cands.map(function (x) { return '<option value="' + esc(x.id) + '"' + ((cm0 ? z.ctr : z.dir) === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
h += '<div class="zbar"><span class="muted">Gabarit :</span>' + [['sph', 'Sphère'], ['cube', 'Cube (depuis le lanceur)'], ['cubep', 'Cube posé'], ['cone', 'Cône'], ['line', 'Ligne']].map(function (x) { var on0 = x[0] === 'cubep' ? sh.k === 'cube' && !!sh.far : x[0] === 'cube' ? sh.k === 'cube' && !sh.far : sh.k === x[0]; return '<button type="button" class="chip' + (on0 ? ' on' : '') + '" data-fa="zshape:' + x[0] + '" aria-pressed="' + on0 + '">' + x[1] + '</button>'; }).join('') +
'<button type="button" class="btn sm" data-fa="zlen:-1" aria-label="Plus petit">−</button><b>' + (sh.k === 'sph' ? sh.r : sh.k === 'cube' ? sh.s : sh.len) + ' c.</b><button type="button" class="btn sm" data-fa="zlen:1" aria-label="Plus grand">+</button>' +
'<select data-fz="dir" aria-label="Direction ou centre">' + dirOpts + '</select><button type="button" class="btn sm" data-fa="zmap">📍 Sélectionner d\'après la carte</button></div>';
h += '<p class="fl-line muted">La zone est dessinée en orange sur la carte' + (zCtrMode(sh) ? ' (centre : ' + (z.ctr && byId(z.ctr) ? esc(byId(z.ctr).name) : sh.k === 'sph' ? 'le lanceur' : f.tgt && byId(f.tgt) ? esc(byId(f.tgt).name) : 'le lanceur') + ').' : (z.dir || f.tgt ? '.' : ' : choisis une direction pour la voir.')) + '</p>';
} else h += '<p class="fl-line muted">Pas de carte active : coche les cibles à la main.</p>';
h += '<div class="zrows">' + (cands.length ? cands.map(function (x) {
var on = !!z.sel[x.id], dist = src && src.p && x.p ? ' · à ' + cheb2(src, x) + ' c.' : '';
return '<button type="button" class="zrow' + (on ? '' : ' zoff') + '" data-fa="zsel:' + esc(x.id) + '" aria-pressed="' + on + '"><span class="zn">' + (on ? '☑ ' : '☐ ') + esc(x.name) + '</span><span class="zt">' + (isAlly(x) ? 'PJ/allié' : 'Monstre') + ' · CA ' + acNow(x) + ' · ' + x.hp + '/' + x.max + ' PV' + dist + '</span></button>';
}).join('') : '<p class="muted">Aucune autre créature en jeu.</p>') + '</div>';
h += '<div class="btnrow"><button type="button" class="btn sm primary" data-fa="zroll"' + (n ? '' : ' disabled') + '>🎲 Lancer les sauvegardes (' + n + ' cible' + (n > 1 ? 's' : '') + ')</button><button type="button" class="btn sm" data-fa="zoff">← Une seule cible</button></div>';
} else {
h += '<div class="fl-line">Dégâts lancés une fois : <b>' + z.dmg.total + '</b> <span class="muted">[' + esc(z.dmg.lines.join(' ; ')) + ']</span></div>';
h += '<div class="zrows">' + z.rows.map(function (row) {
var t = byId(row.id), amt = zRowAmt(f, row);
if (!t) return '';
return '<div class="zrow"><span class="zn">' + esc(t.name) + '</span><span class="zt">' + esc(row.text) + (row.notes.length ? ' · ' + esc(row.notes.join(', ')) : '') + '</span>' +
(z.step === 'res' ? '<button type="button" class="chip" data-fa="ztog:' + esc(row.id) + '" title="Changer le résultat">' + (row.saved ? '✔ réussit' : '✖ rate') + '</button>' : '<span class="zv">' + (row.saved ? '✔ réussit' : '✖ rate') + '</span>') +
'<span class="zv ' + (amt ? 'bad' : 'ok') + '">' + (amt ? '−' + amt + ' PV' : 'aucun dégât') + '</span>' +
(z.step === 'res' ? '<span class="zbar">' + [['n', 'Normal'], ['r', '½'], ['v', '×2'], ['z', '0']].map(function (m) { return '<button type="button" class="chip' + ((row.mod || 'n') === m[0] ? ' on' : '') + '" data-fa="zmod:' + esc(row.id) + ':' + m[0] + '" title="Résistance, vulnérabilité, immunité">' + m[1] + '</button>'; }).join('') + '</span>' : (row.after ? '<span class="zt">' + esc(row.after) + '</span>' : '')) + '</div>';
}).join('') + '</div>';
if (z.step === 'res') h += '<div class="btnrow"><button type="button" class="btn sm primary" data-fa="zapply">Appliquer à tous (' + z.rows.length + ')</button><button type="button" class="btn sm" data-fa="zreroll">🎲 Tout relancer</button><button type="button" class="btn sm" data-fa="zback">← Choisir les cibles</button></div>';
else if (f.zone.seq === mutSeq && undoStack.length) h += '<div class="btnrow"><button type="button" class="btn sm" data-fa="zundo">↶ Annuler cette application</button></div>';
}
return h;
}
function zRoll(f) {
var z = f.zone;
z.dmg = rollParts(f.parts, false, false);
z.rows = Object.keys(z.sel).filter(function (k) { return z.sel[k] && byId(k); }).map(function (id) {
var t = byId(id), sv = zSave(t, f), r, saved, text;
if (sv.auto === 'fail') { saved = false; text = 'échoue automatiquement'; }
else { r = rollD20(sv.bonus, sv.adv); saved = r.total >= f.dc; text = r.text + ' contre DD ' + f.dc; }
return { id: id, saved: saved, text: text, notes: sv.notes.filter(function (n) { return n.indexOf('échoue') < 0; }), evade: sv.evade, mod: 'n' };
});
z.step = 'res';
}
function zoneAct(key, fa) {
var f = flows[key], z = f.zone, p = fa.split(':');
if (fa === 'zoff') { f.zone = null; return; }
if (!z) return;
if (p[0] === 'zsel') { z.sel[p[1]] = !z.sel[p[1]]; return; }
if (p[0] === 'zall') { z.sel = {}; if (p[1] !== 'none') zSideTargets(f, p[1] === 'all' ? '' : p[1]).forEach(function (x) { z.sel[x.id] = 1; }); return; }
if (p[0] === 'zshape') { var k = p[1]; z.shape = k === 'sph' ? { k: 'sph', r: z.shape.r || z.shape.len || z.shape.s || 4 } : k === 'cube' || k === 'cubep' ? (k === 'cubep' ? { k: 'cube', s: z.shape.s || z.shape.len || z.shape.r || 3, far: 1 } : { k: 'cube', s: z.shape.s || z.shape.len || z.shape.r || 3 }) : { k: k, len: z.shape.len || z.shape.r || z.shape.s || 4, w: z.shape.w || 1 }; return; }
if (p[0] === 'zlen') { var d = int(p[1], 0), key2 = z.shape.k === 'sph' ? 'r' : z.shape.k === 'cube' ? 's' : 'len'; z.shape[key2] = Math.max(1, Math.min(40, (z.shape[key2] || 4) + d)); return; }
if (p[0] === 'zmap') {
var ids = zInShape(f, z);
if (!ids) { f.note = 'Il faut le pion du lanceur sur la carte et, pour un cône, un cube ou une ligne, une direction (créature visée).'; return; }
z.sel = {}; ids.forEach(function (i) { z.sel[i] = 1; }); f.note = ids.length + ' créature' + (ids.length > 1 ? 's' : '') + ' dans la zone : ajuste à la main si besoin.'; return;
}
if (fa === 'zroll' || fa === 'zreroll') { zRoll(f); return; }
if (fa === 'zback') { z.step = 'pick'; return; }
if (p[0] === 'ztog') { z.rows.forEach(function (r) { if (r.id === p[1]) r.saved = !r.saved; }); return; }
if (p[0] === 'zmod') { z.rows.forEach(function (r) { if (r.id === p[1]) r.mod = p[2]; }); return; }
if (fa === 'zundo') {
if (z.seq === mutSeq && undoStack.length) { undo(); redoStack = []; z.step = 'res'; z.seq = 0; f.note = 'Application annulée : les PV sont revenus.'; }
return;
}
if (fa === 'zapply') {
var lines = [], total = 0;
snCur = { who: f.owner, what: f.title, n20: false };
mutate(function () {
z.rows.forEach(function (row) {
var t = byId(row.id); if (!t) return;
var amt = zRowAmt(f, row), ds = '';
if (amt > 0) ds = takeDmg(t, amt, false);
row.after = (amt > 0 ? '−' + amt + ' PV → ' + t.hp + '/' + t.max + (t.hp <= 0 ? ' · tombe à 0' : '') : 'aucun dégât');
lines.push(t.name + ' ' + (row.saved ? 'réussit' : 'rate') + ' : ' + (amt > 0 ? '−' + amt + ' (' + t.hp + '/' + t.max + ')' : '0') + ds);
total += amt;
});
fxCap = ''; setFx('cast', f.src || '', '', 0, f.title);
}, function () { return f.owner + ' : ' + f.title + ' (zone, DD ' + f.dc + ' ' + f.sv + ') · ' + lines.join(' ; '); });
snCur = null;
z.step = 'done'; z.seq = mutSeq; f.step = 'zone-done'; f.applied = false;
if (key !== 'sp') mtAfter(key);
}
}
function onFlow(key, fa, auto) {
var f = flows[key];
if (!f) return;
if (fa === 'close') { delete flows[key]; refreshFlow(key); return; }
if (fa === 'zone') { if (f.aoe && f.step === 'save') { f.zone = { sel: {}, step: 'pick', shape: zShape(f.txt), ctr: '', dir: '' }; f.note = ''; } refreshFlow(key); return; }
if (fa.charAt(0) === 'z' && fa !== 'zone') { if (f.zone) zoneAct(key, fa); refreshFlow(key); return; }
if (fa === 'undo') {
if (f.step === 'done' && f.seq === mutSeq && undoStack.length) { undo(); redoStack = []; f.step = 'res'; f.applied = false; f.done = null; f.note = 'Application annulée : les PV sont revenus.'; }
refreshFlow(key); return;
}
if (f.step === 'done' || f.applied) return;
if (fa.indexOf('mod:') === 0) { if (f.step === 'res' && !f.heal) f.mod = fa.slice(4) === 'r' ? 'r' : fa.slice(4) === 'v' ? 'v' : 'n'; refreshFlow(key); return; }
f.note = '';
if (!auto && (fa === 'hit' || fa === 'miss')) f.vs = '';
if (fa === 'miss') { f.verdict = f.roll && f.roll.nat === 1 ? 'fumble' : 'miss'; f.vfresh = true; f.step = 'miss'; f.missText = 'Raté.'; fxCap = f.oa ? 'Attaque d\'opportunité !' : ''; if (f.src && f.tgt) setFx('miss', f.src, f.tgt, 0, ''); logLine(f.owner + ' : ' + f.title + ' rate.'); if (key !== 'sp') mtAfter(key); }
else if (fa === 'hit') { f.mod = 'n'; f.verdict = f.roll && f.roll.nat === 20 ? 'crit' : 'hit'; f.vfresh = true; doDamage(f, f.roll && f.roll.nat === 20, false); }
else if (fa === 'savefail') doDamage(f, false, false);
else if (fa === 'savepass') {
if (f.halfOk) doDamage(f, false, true);
else { f.verdict = 'saved'; f.vfresh = true; f.step = 'miss'; f.missText = 'Sauvegarde réussie : aucun dégât.'; logLine(f.owner + ' : ' + f.title + ', sauvegarde réussie.'); }
}
else if (fa === 'reroll') doDamage(f, f.res ? f.res.crit : false, f.res ? f.res.half : false);
else if (fa === 'apply') {
var t = byId(f.tgt);
if (!t) { f.note = 'Choisis une cible d\'abord.'; refreshFlow(key); return; }
if (!f.heal && f.src && t.id === f.src) { f.note = 'On ne peut pas se cibler soi-même pour se blesser.'; refreshFlow(key); return; }
if (!f.res) return;
var n = flowAmt(f);
f.applied = true; f.step = 'done'; f.note = ''; f.fresh = true;
var dsn = '';
snCur = { who: f.owner, what: f.title, n20: !!(f.roll && f.roll.nat === 20) };
mutate(function () {
if (f.heal) { var was = t.hp <= 0; t.hp = Math.min(t.max, t.hp + n); if (was && t.hp > 0) t.ds = { s: 0, f: 0 }; }
else dsn = takeDmg(t, n, !!(f.roll && f.roll.nat === 20));
fxCap = f.oa ? 'Attaque d\'opportunité !' : ''; setFx(f.heal ? 'heal' : t.hp <= 0 ? 'ko' : f.roll && f.roll.nat === 20 ? 'crit' : 'hit', f.src || '', t.id, n, '');
f.done = { name: t.name, n: n, hp: t.hp, max: t.max, ko: t.hp <= 0 && !f.heal, heal: !!f.heal };
}, function () { return t.name + (f.heal ? ' +' : ' −') + n + ' PV (' + t.hp + '/' + t.max + ')' + (t.hp <= 0 && !f.heal ? ', tombe à 0' : '') + (f.mod === 'r' ? ' (résistance)' : f.mod === 'v' ? ' (vulnérabilité)' : '') + ' · ' + f.title + dsn; });
snCur = null;
f.seq = mutSeq;
if (key !== 'sp') mtAfter(key);
}
if (auto && fa === 'hit' && mjAutoOn && key !== 'sp' && f.step === 'res' && !f.applied && f.tgt && f.res && !(f.src && f.tgt === f.src)) { onFlow(key, 'apply'); return; }
refreshFlow(key);
}
function actsHTML(c) {
if (!actsOpen[c.id]) return '';
var at = atksFor(c), m = advMode[c.id] || 'n';
var h = '<div class="acts"><div class="chips" role="group" aria-label="Avantage">' + [['n', 'Normal'], ['a', 'Avantage'], ['d', 'Désavantage']].map(function (x) {
return '<button type="button" class="chip' + (m === x[0] ? ' on' : '') + '" data-act="advmode" data-m="' + x[0] + '" aria-pressed="' + (m === x[0]) + '">' + x[1] + '</button>';
}).join('') + '</div>';
if (at.length) {
h += '<div class="atklist">' + at.map(function (a, i) {
return '<button type="button" class="btn sm atk" data-act="atk" data-i="' + i + '"><b>' + esc(a.n) + '</b> ' + sgn(a.b) + (a.dmg.length ? ' · ' + a.dmg.map(function (x) { return esc(x.d + (x.t ? ' ' + x.t : '')); }).join(' + ') : '') + '</button>';
}).join('') + '</div>';
} else {
h += '<p class="hint">Aucune attaque détectée. Écris-les dans les notes de la bibliothèque, par exemple « Griffe +4 (1d6+3 tranchant) ».</p>';
}
return h + (mtOwns(c.id) ? '<p class="hint">Les attaques de ce tour se gèrent dans le panneau « Tour en cours », en haut de la liste.</p>' : multiHTML(c, at) + flowHTML(c.id)) + '</div>';
}
document.addEventListener('click', function (e) {
var b = e.target.closest ? e.target.closest('[data-fa]') : null;
if (!b) return;
var box = b.closest('[data-fkey]');
if (box) onFlow(box.dataset.fkey, b.dataset.fa);
});
document.addEventListener('change', function (e) {
var el = e.target;
if (el.hasAttribute && el.hasAttribute('data-fz')) {
var zb = el.closest('[data-fkey]'), zf = zb && flows[zb.dataset.fkey];
if (zf && zf.zone) { if (zCtrMode(zf.zone.shape)) zf.zone.ctr = el.value; else zf.zone.dir = el.value; refreshFlow(zb.dataset.fkey); }
return;
}
if (!el.hasAttribute || !el.hasAttribute('data-ftgt')) return;
var box = el.closest('[data-fkey]');
if (!box || !flows[box.dataset.fkey]) return;
flows[box.dataset.fkey].tgt = el.value;
if (!flowAuto(box.dataset.fkey)) refreshFlow(box.dataset.fkey);
});

var SP = window.TD.SP;
var rcRev = { sp: 0 };   /* lot 11B : compteur de révision (sorts perso) pour la signature d'index de la recherche ; règles : tylRegles.version() */
var SCHOOLS = ['abjuration', 'divination', 'enchantement', 'évocation', 'illusion', 'invocation', 'nécromancie', 'transmutation'];
var SF_LS = 'tylchronicle-sf-v1', CAST_LS = 'tylchronicle-cast-v1';
var sf = { q: '', lv: [], sc: [], cl: [], ct: '', rg: '', du: '', dt: '', sv: '', cm: '', atk: false, src: '', conc: false, rit: false, dmg: false, sort: 'n', dir: 1 };
var CLS = { A: 'Artificier', B: 'Barde', C: 'Clerc', D: 'Druide', L: 'Occultiste', P: 'Paladin', R: 'Rôdeur', S: 'Ensorceleur', W: 'Magicien', M: 'Druide (enfant de la mer)' };
var SEAL = ["Absorb Elements", "Acid Splash", "Antimagic Field", "Awaken", "Call Lightning", "Calm Emotions", "Clone", "Cloudkill", "Commune with Nature", "Cone of Cold", "Control Water", "Control Weather", "Control Winds", "Create or Destroy Water", "Dancing Lights", "Darkvision", "Demiplane", "Detect Poison and Disease", "Detect Thoughts", "Divine Word", "Dust Devil", "Entangle", "Etherealness", "Evard's Black Tentacles", "Expeditious Retreat", "Find the Path", "Fog Cloud", "Foresight", "Frostbite", "Grease", "Guidance", "Gust", "Gust of Wind", "Hold Person", "Ice Knife", "Ice Storm", "Investiture of Ice", "Investiture of Wind", "Light", "Lightning Arrow", "Lightning Bolt", "Maelstrom", "Mage Hand", "Melf's Acid Arrow", "Mislead", "Moonbeam", "Nondetection", "Otiluke's Freezing Sphere", "Pass without Trace", "Poison Spray", "Prestidigitation", "Prismatic Spray", "Protection from Poison", "Ray of Frost", "Resistance", "Shape Water", "Shield", "Silence", "Sleet Storm", "Speak with Animals", "Storm Sphere", "Storm of Vengeance", "Teleport", "Thorn Whip", "Tidal Wave", "True Seeing", "Tsunami", "Vitriolic Sphere", "Wall of Ice", "Wall of Water", "Warding Wind", "Water Breathing", "Water Walk", "Watery Sphere", "Wish", "Wrathful Smite"];
(function () { var o = {}; SEAL.forEach(function (n) { o[n] = 1; }); SP.forEach(function (r) { if (o[r.e] && String(r.cl || '').indexOf('M') < 0) r.cl = String(r.cl || '') + 'M'; }); })();
var CLK = ['A', 'B', 'C', 'D', 'M', 'L', 'P', 'R', 'S', 'W'];
var SO = {
ct: [['', 'Toutes'], ['a', 'Action'], ['b', 'Action bonus'], ['r', 'Réaction'], ['m', '1 minute ou plus']],
rg: [['', 'Toutes'], ['p', 'Personnelle'], ['c', 'Contact'], ['s', '9 m ou moins'], ['m', '10 à 36 m'], ['l', 'Plus de 36 m'], ['v', 'Vue / illimitée / spéciale']],
du: [['', 'Toutes'], ['i', 'Instantanée'], ['r', '1 round'], ['m', 'Jusqu\'à 1 minute'], ['h', 'Jusqu\'à 1 heure'], ['l', 'Plus d\'1 heure'], ['d', 'Jusqu\'à dissipation']],
cm: [['', 'Toutes'], ['nm', 'Sans matérielle (M)'], ['nv', 'Sans verbale (V)'], ['ns', 'Sans gestuelle (S)'], ['vo', 'Verbale seule']]
};
function sCt(r) { var t = r.t; return /réaction/.test(t) ? 'r' : /bonus/.test(t) ? 'b' : /^1 action/.test(t) ? 'a' : 'm'; }
function sRg(r) {
var x = fold(r.r || '');
if (/^perso/.test(x)) return 'p';
if (/^contact/.test(x)) return 'c';
var m = x.match(/(\d+(?:[.,]\d+)?)\s*(km|m)\b/);
if (m) { var v = parseFloat(m[1].replace(',', '.')) * (m[2] === 'km' ? 1000 : 1); return v <= 9 ? 's' : v <= 36 ? 'm' : 'l'; }
return 'v';
}
function sDu(r) {
var d = fold(r.d || '');
if (/instant/.test(d)) return 'i';
if (/dissip/.test(d)) return 'd';
if (/^1 round/.test(d)) return 'r';
var m = d.match(/(\d+)\s*(minute|heure|jour|round|an)/);
if (!m) return 'l';
var n = int(m[1], 1), u = m[2];
if (u === 'round') return n <= 1 ? 'r' : 'm';
if (u === 'minute') return n <= 1 ? 'm' : n <= 60 ? 'h' : 'l';
if (u === 'heure') return n <= 1 ? 'h' : 'l';
return 'l';
}
var cast = { atk: 7, dc: 15, mod: 4, lvl: 5 };
var sOpen = {}, sShown = PAGE, sSources = [];
SP.forEach(function (r, i) {
r.ix = i; r.sn = fold(r.n + ' ' + r.e);
r.ca = sCt(r); r.ra = sRg(r); r.da = sDu(r); r.cls = (r.cl || '').split('').filter(function (k) { return CLS[k]; });
if (sSources.indexOf(r.o) < 0) sSources.push(r.o);
});
if (sSources.indexOf('Sort perso') < 0) sSources.push('Sort perso');
sSources.sort();
function sLoad() {
try {
var x = JSON.parse(localStorage.getItem(SF_LS) || 'null');
if (x) {
if (typeof x.q === 'string') sf.q = x.q.slice(0, 60);
if (Array.isArray(x.lv)) sf.lv = x.lv.filter(function (n) { return n >= 0 && n <= 9; });
if (Array.isArray(x.sc)) sf.sc = x.sc.filter(function (s) { return SCHOOLS.indexOf(s) >= 0; });
if (sSources.indexOf(x.src) >= 0) sf.src = x.src;
if (Array.isArray(x.cl)) sf.cl = x.cl.filter(function (k) { return CLS[k]; });
['ct', 'rg', 'du', 'cm'].forEach(function (k) { if (SO[k].some(function (o) { return o[0] === x[k]; })) sf[k] = x[k]; });
if (typeof x.dt === 'string') sf.dt = x.dt.slice(0, 20);
if (typeof x.sv === 'string') sf.sv = x.sv.slice(0, 5);
sf.atk = !!x.atk;
sf.conc = !!x.conc; sf.rit = !!x.rit; sf.dmg = !!x.dmg;
if (['n', 'l', 's'].indexOf(x.sort) >= 0) sf.sort = x.sort;
sf.dir = x.dir === -1 ? -1 : 1;
}
var c = JSON.parse(localStorage.getItem(CAST_LS) || 'null');
if (c) { cast.atk = int(c.atk, 7); cast.dc = int(c.dc, 15); cast.mod = int(c.mod, 4); cast.lvl = Math.max(1, Math.min(20, int(c.lvl, 5))); }
} catch (e) { /* réglages par défaut */ }
}
function sSave() { try { localStorage.setItem(SF_LS, JSON.stringify(sf)); localStorage.setItem(CAST_LS, JSON.stringify(cast)); } catch (e) { /* ignoré */ } }
function sMatch(r, skip) {
if (sf.q && r.sn.indexOf(fold(sf.q.trim())) < 0) return false;
if (skip !== 'lv' && sf.lv.length && sf.lv.indexOf(r.l) < 0) return false;
if (skip !== 'sc' && sf.sc.length && sf.sc.indexOf(r.s) < 0) return false;
if (skip !== 'cl' && sf.cl.length && !sf.cl.some(function (k) { return r.cls.indexOf(k) >= 0; })) return false;
if (sf.ct && r.ca !== sf.ct) return false;
if (sf.rg && r.ra !== sf.rg) return false;
if (sf.du && r.da !== sf.du) return false;
if (sf.dt && r.dt !== sf.dt) return false;
if (sf.sv && r.sv !== sf.sv) return false;
if (sf.atk && !r.at) return false;
if (sf.cm) {
var cc = r.c || '';
if (sf.cm === 'nm' && cc.indexOf('M') >= 0) return false;
if (sf.cm === 'nv' && cc.indexOf('V') >= 0) return false;
if (sf.cm === 'ns' && cc.indexOf('S') >= 0) return false;
if (sf.cm === 'vo' && cc !== 'V') return false;
}
if (sf.src && r.o !== sf.src) return false;
if (sf.conc && !r.k) return false;
if (sf.rit && !r.q) return false;
if (sf.dmg && !(r.dm || r.hd)) return false;
return true;
}
function sCmp(a, b) {
var v = 0;
if (sf.sort === 'l') v = a.l - b.l;
else if (sf.sort === 's') v = a.s.localeCompare(b.s, 'fr');
else v = a.n.localeCompare(b.n, 'fr');
return v * sf.dir || a.n.localeCompare(b.n, 'fr');
}
function sLvl(l) { return l === 0 ? 'Tour de magie' : 'Niv. ' + l; }
function castable(r) { return !!(r.dm || r.hd || r.sv || r.at); }
function sDetail(r) {
var h = '<div class="sdet">' + spBanner(r) + '<p class="smeta">' + sLvl(r.l) + ' · ' + esc(r.s) + ' · Incantation : ' + esc(r.t) + ' · Portée : ' + esc(r.r) + ' · Composantes : ' + esc(r.c) + (r.m ? ' (' + esc(r.m) + ')' : '') + ' · Durée : ' + esc(r.d) + (r.q ? ' · Rituel' : '') + ' · ' + esc(r.o) + '</p>';
if (castable(r)) {
h += '<div class="scast">';
if (r.l > 0) {
h += '<label>Emplacement <select aria-label="Niveau d\'emplacement">';
for (var i = r.l; i <= 9; i++) h += '<option value="' + i + '">niveau ' + i + '</option>';
h += '</select></label>';
} else h += '<span class="hint">Niveau du lanceur ' + cast.lvl + '</span>';
h += '<button type="button" class="btn sm primary" data-sact="cast">Lancer</button></div>';
}
h += '<div class="sdesc">' + esc(r.x) + (r.h ? '\n\n' + esc(r.h) : '') + '</div>';
if (r.cu) { h += '<div class="btnrow"><button type="button" class="btn sm" data-sact="spedit">✏️ Modifier ou supprimer ce sort</button></div></div>'; return h; }
h += '<a href="https://www.aidedd.org/dnd/sorts.php?vo=' + encodeURIComponent(r.e.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) + '" target="_blank" rel="noopener">Fiche en français (aidedd.org)</a></div>';
return h;
}
function sTags(r) {
var t = r.cls.map(function (k) { return '<button type="button" class="tg' + (sf.cl.indexOf(k) >= 0 ? ' on' : '') + '" data-scl="' + k + '" title="Filtrer : ' + CLS[k] + '">' + CLS[k] + '</button>'; }).join('');
if (!t) t = '<span class="tg" title="Sort de sous-classe, de race ou de don">Hors listes de classe</span>';
if (r.dm && r.dt) t += '<span class="tg dm">' + esc(r.dt) + '</span>';
if (r.hd) t += '<span class="tg dm">soin</span>';
if (r.sv) t += '<span class="tg">JdS ' + esc(r.sv) + '</span>';
if (r.at) t += '<span class="tg">attaque de sort</span>';
return '<div class="stags">' + t + '</div>';
}
function sRow(r) {
var open = !!sOpen[r.ix];
return '<li class="srow' + (open ? ' open' : '') + '" data-sid="' + r.ix + '"><button type="button" class="sh" data-sact="toggle" aria-expanded="' + open + '"><span class="binfo"><span class="bname">' + esc(r.n) + (r.k ? ' <span class="leg" title="Concentration">C</span>' : '') + (r.q ? ' <span class="leg" title="Rituel">R</span>' : '') +
'</span><span class="bmeta">' + sLvl(r.l) + ' · ' + esc(r.s) + ' · ' + esc(r.t) + ' · ' + esc(r.r) + '</span></span><span class="chev" aria-hidden="true">' + (open ? '−' : '+') + '</span></button>' + sTags(r) + (open ? sDetail(r) : '') + '</li>';
}
function renderSpells(keepScroll) {
var res = SP.filter(function (r) { return sMatch(r); }).sort(sCmp);
var lc = {}, sc = {}, cc = {};
SP.forEach(function (r) {
if (sMatch(r, 'cl')) r.cls.forEach(function (k) { cc[k] = (cc[k] || 0) + 1; });
if (sMatch(r, 'lv')) lc[r.l] = (lc[r.l] || 0) + 1;
if (sMatch(r, 'sc')) sc[r.s] = (sc[r.s] || 0) + 1;
});
var lb = $('slv').children;
for (var i = 0; i < lb.length; i++) {
var l = int(lb[i].dataset.lv, 0), on = sf.lv.indexOf(l) >= 0;
lb[i].classList.toggle('on', on); lb[i].setAttribute('aria-pressed', on ? 'true' : 'false');
lb[i].querySelector('.n').textContent = lc[l] || 0;
}
var cb = $('ssc').children;
for (var j = 0; j < cb.length; j++) {
var s = cb[j].dataset.sc, on2 = sf.sc.indexOf(s) >= 0;
cb[j].classList.toggle('on', on2); cb[j].setAttribute('aria-pressed', on2 ? 'true' : 'false');
cb[j].querySelector('.n').textContent = sc[s] || 0;
}
var clb = $('scl').children;
for (var q2 = 0; q2 < clb.length; q2++) {
var k2 = clb[q2].dataset.cl, on3 = sf.cl.indexOf(k2) >= 0;
clb[q2].classList.toggle('on', on3); clb[q2].setAttribute('aria-pressed', on3 ? 'true' : 'false');
clb[q2].querySelector('.n').textContent = cc[k2] || 0;
}
$('sdir').textContent = sf.dir === 1 ? 'Croissant ↑' : 'Décroissant ↓';
$('scount').textContent = '· ' + SP.length;
$('sres').textContent = res.length + ' sort' + (res.length > 1 ? 's' : '') + ' sur ' + SP.length;
var list = $('slist'), top = list.scrollTop;
list.innerHTML = res.length ? res.slice(0, sShown).map(sRow).join('') : '<li class="hint">Aucun sort ne correspond. Élargis les filtres.</li>';
list.scrollTop = keepScroll ? top : 0;
$('smore').hidden = res.length <= sShown;
$('smore').textContent = 'Afficher plus (' + (res.length - sShown) + ' restants)';
}
function renderSpellFlow() { $('sflow').innerHTML = flowHTML('sp'); }
function sChanged() { sShown = PAGE; sSave(); renderSpells(false); }
/* dés en plus au-delà du niveau du sort (un par niveau d'emplacement, ou un « tous les deux niveaux » si le texte `h` le dit) ; « jusqu'à un maximum de NdF » borne */
function spellExtra(r, slot) {
var h = String(r.h || '');
var pas = /tous les deux niveaux/i.test(h) ? 2 : 1;
var n = Math.max(0, Math.floor((slot - r.l) / pas)), cap = /maximum de (\d+)d/i.exec(h);
if (cap) n = Math.min(n, Math.max(0, Math.floor((int(cap[1], 0) - parseInt(r.dm || r.hd, 10)) / (parseInt(r.up, 10) || 1))));
return n;
}
/* paliers « emplacement de niveau 5 ou 6 … à 2d4 … niveau 7 ou supérieur … 3d4 » (Arme élémentaire) : le total remplace la base */
function spellTier(r, slot) {
var m = /niveau (\d) ou (\d)[\s\S]*?à (\d+d\d+)[\s\S]*?niveau (\d) ou supérieur[\s\S]*?à (\d+d\d+)/i.exec(String(r.h || ''));
return !m ? '' : slot >= +m[4] ? m[5] : slot >= +m[1] ? m[3] : r.dm;
}
function spellParts(r, slot) {
var parts = [], tier = 1, base, palier = r.l > 0 && r.dm ? spellTier(r, slot) : '';
if (r.dm) {
base = r.dm;
if (r.l === 0 && r.e !== 'Eldritch Blast') {
tier = 1 + (cast.lvl >= 5 ? 1 : 0) + (cast.lvl >= 11 ? 1 : 0) + (cast.lvl >= 17 ? 1 : 0);
base = base.replace(/^(\d+)d/, function (_, n) { return (int(n, 1) * tier) + 'd'; });
}
parts.push({ d: palier || base, t: r.dt || '' });
if (!palier && r.up && r.l > 0) for (var i = 0, ni = spellExtra(r, slot); i < ni; i++) parts.push({ d: r.up, t: r.dt || '' });
} else if (r.hd) {
base = r.hd;
if (r.sm && /^\d+d\d+$/.test(base)) base += (cast.mod >= 0 ? '+' : '-') + Math.abs(cast.mod);
parts.push({ d: base, t: '' });
if (r.up && r.l > 0) for (var k = 0, nk = spellExtra(r, slot); k < nk; k++) parts.push({ d: r.up, t: '' });
}
return parts;
}
function castSpell(r, slot) {
var title = r.n + (r.l > 0 && slot > r.l ? ' (emplacement niv. ' + slot + ')' : '');
var parts = spellParts(r, slot);
var tgt = flows.sp ? flows.sp.tgt : '';
if (r.at) { atkFlow('sp', 'Sort', title, cast.atk, 'n', parts); return; }
var f = { owner: 'Sort', title: title, parts: parts, tgt: tgt, step: 'info' };
flows.sp = f;
if (r.hd) { f.heal = true; doDamage(f, false, false); }
else if (r.sv && parts.length) { f.step = 'save'; f.sv = r.sv; f.dc = cast.dc; f.halfOk = !!r.hf; logLine('Sort : ' + title + ' lancé, sauvegarde ' + r.sv + ' DD ' + cast.dc); }
else if (r.sv) { f.note = 'Sauvegarde ' + r.sv + ' DD ' + cast.dc + '. Pas de dégâts directs : applique l\'effet à la main.'; logLine('Sort : ' + title + ' lancé, sauvegarde ' + r.sv + ' DD ' + cast.dc); }
else if (parts.length) doDamage(f, false, false);
renderSpellFlow();
}

var SPC_LS = 'tylchronicle-spells-v1', spellsCol = null, spCustom = [], spcMsg = '';
var SPC_DT = ['', 'feu', 'froid', 'foudre', 'tonnerre', 'acide', 'poison', 'nécrotique', 'radiant', 'force', 'psychique', 'contondant', 'perforant', 'tranchant'];
var SPC_CT = ['1 action', '1 action bonus', '1 réaction', '1 minute', '10 minutes', '1 heure'];
var SPC_AB = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'];
function spcDice(v) { v = String(v || '').replace(/\s/g, '').replace(/−/g, '-').toLowerCase(); return /^\d{1,3}d\d{1,3}([+-]\d{1,3})?$/.test(v) ? v : ''; }
function spcNorm(x, id) {
if (!x || typeof x !== 'object') x = {};
var cl = String(x.cl || '').split('').filter(function (k) { return CLS[k]; }).join('');
return { id: String(id), n: String(x.n || 'Sort sans nom').slice(0, 60), l: Math.max(0, Math.min(9, int(x.l, 0))), s: SCHOOLS.indexOf(x.s) >= 0 ? x.s : 'évocation', t: String(x.t || '1 action').slice(0, 30), r: String(x.r || 'perso').slice(0, 40), c: String(x.c || 'V,S').slice(0, 20), m: String(x.m || '').slice(0, 200), d: String(x.d || 'instantanée').slice(0, 40), k: x.k ? 1 : 0, q: x.q ? 1 : 0, x: String(x.x || '').slice(0, 4000), h: String(x.h || '').slice(0, 1500), dm: spcDice(x.dm), dt: SPC_DT.indexOf(x.dt) >= 0 ? x.dt : '', sv: SPC_AB.indexOf(x.sv) >= 0 ? x.sv : '', hf: x.hf ? 1 : 0, at: x.at === 'M' || x.at === 'R' ? x.at : '', hd: spcDice(x.hd), up: spcDice(x.up), sm: x.sm ? 1 : 0, cl: cl };
}
function spcApply(list) {
rcRev.sp++;
var i, openCu = {}, flipCu = {}, pcf = typeof PCF === 'object' && PCF ? PCF : null, oldCu = {}, newIx = {};
for (i = SP.length - 1; i >= 0; i--) if (SP[i].cu) {
oldCu[SP[i].ix] = SP[i].cu;
if (sOpen[SP[i].ix]) openCu[SP[i].cu] = 1;
if (pcf && pcf[SP[i].ix]) flipCu[SP[i].cu] = 1;
delete sOpen[SP[i].ix]; if (pcf) delete pcf[SP[i].ix];
SP.splice(i, 1);
}
spCustom = list.slice().sort(function (a, b) { return a.n.localeCompare(b.n, 'fr'); });
spCustom.forEach(function (x) {
var r = { e: 'cu-' + x.id, n: x.n, f: 1, l: x.l, s: x.s, t: x.t, r: x.r, c: x.c, d: x.d, k: x.k, q: x.q, o: 'Sort perso', x: x.x || 'Sort personnalisé.', h: x.h, cl: x.cl, hf: x.hf, sm: x.sm, cu: x.id };
if (x.m) r.m = x.m;
['dm', 'dt', 'sv', 'at', 'hd', 'up'].forEach(function (k) { if (x[k]) r[k] = x[k]; });
r.ix = SP.length; r.sn = fold(r.n + ' ' + r.e); r.ca = sCt(r); r.ra = sRg(r); r.da = sDu(r);
if (openCu[x.id]) sOpen[r.ix] = true;
if (pcf && flipCu[x.id]) pcf[r.ix] = true;
newIx[x.id] = r.ix;
r.cls = (r.cl || '').split('').filter(function (k) { return CLS[k]; });
SP.push(r);
});
function mp(ix) { if (oldCu[ix] === undefined) return ix; return newIx[oldCu[ix]] === undefined ? -1 : newIx[oldCu[ix]]; }
var pzRe = -1;
try {
if (typeof pv === 'object' && pv) {
if (pv.ar && pv.ar.k === 'sp') { var na = mp(pv.ar.ix); if (na < 0) pv.ar = null; else pv.ar.ix = na; }
if (pv.sc && pv.sc.pend && pv.sc.pend.k === 'sp') { var np = mp(pv.sc.pend.ix); if (np < 0) { pv.sc.pend = null; pv.sc.m = 'main'; } else pv.sc.pend.ix = np; }
}
if (typeof pzCur === 'number' && pzCur >= 0 && oldCu[pzCur] !== undefined) { var nz = mp(pzCur); if (nz < 0) pzClose(); else pzRe = nz; }
} catch (e0) { /* ignoré */ }
spOwnMemo = { k: '', v: null };
try { renderSpells(true); } catch (e) { /* ignoré */ }
try { render(); } catch (e2) { /* ignoré */ }
if (pzRe >= 0) { try { pzOpen(pzRe, pzOwn); } catch (e3) { /* ignoré */ } }
}
function spcLocal() {
var raw = null; try { raw = JSON.parse(localStorage.getItem(SPC_LS) || '[]'); } catch (e) { raw = []; }
var list = [];
(Array.isArray(raw) ? raw : []).forEach(function (x) {
if (!x || typeof x !== 'object' || Array.isArray(x)) return;
try { list.push(spcNorm(x, x.id || uid())); } catch (e1) { /* entrée illisible ignorée */ }
});
try { spcApply(list); } catch (e2) { /* ignoré */ }
}
function spcStore(list) { try { localStorage.setItem(SPC_LS, JSON.stringify(list)); return true; } catch (e) { spcMsg = 'Stockage plein.'; return false; } }
function spcWrite(body, id) {
if (spellsCol) {
var p = spellsCol.doc(id).set(body);
if (p && p.catch) p.catch(function () { spcMsg = 'Enregistrement impossible : tu n\'as peut-être pas le droit de créer un sort.'; spcRender(); });
return true;
}
var l = spCustom.filter(function (x) { return x.id !== id; }); l.push(spcNorm(body, id)); var okS = spcStore(l); spcApply(l);
return okS;
}
function spcDelete(id) {
if (spellsCol) { var p = spellsCol.doc(id).delete(); if (p && p.catch) p.catch(function () { spcMsg = 'Suppression impossible.'; spcRender(); }); }
else { var l = spCustom.filter(function (x) { return x.id !== id; }); if (!spcStore(l)) uxToast('Stockage du navigateur plein : la suppression ne vaut que pour cette session.'); spcApply(l); }
}
var spcCur = null, spcConfirm = false;
function spcOpen(id) {
var cur = id ? spCustom.filter(function (x) { return x.id === id; })[0] : null;
spcCur = cur ? JSON.parse(JSON.stringify(cur)) : Object.assign(spcNorm({ l: 1 }, ''), { n: '' });
spcCur.id = cur ? cur.id : ''; spcConfirm = false; spcMsg = '';
spcCur.auto = spcCur.hd ? 'heal' : spcCur.at ? 'atk' : spcCur.sv ? 'save' : spcCur.dm ? 'auto' : 'none';
spcRender();
}
function spcClose() { var o = document.getElementById('spOv'); if (o) o.remove(); spcCur = null; }
function spcRender() {
if (!spcCur) return;
var f = spcCur, ov = document.getElementById('spOv');
if (!ov) { ov = document.createElement('div'); ov.id = 'spOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Créer un sort'); document.body.appendChild(ov); }
function sel(id, opts, val, lab) { return '<label>' + lab + '<select id="' + id + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>'; }
var comp = String(f.c || '').split(',');
var h = '<div class="spbox"><h2>' + (f.id ? 'Modifier le sort' : 'Créer un sort') + '</h2>' +
'<div class="spgrid"><label class="wide">Nom<input id="spf-n" type="text" maxlength="60" value="' + esc(f.n) + '" placeholder="Ex. : Éclat d\'aurore"></label>' +
sel('spf-l', [[0, 'Tour de magie']].concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return [n, 'Niveau ' + n]; })), f.l, 'Niveau') +
sel('spf-s', SCHOOLS.map(function (x) { return [x, x.charAt(0).toUpperCase() + x.slice(1)]; }), f.s, 'École') +
sel('spf-t', SPC_CT.map(function (x) { return [x, x]; }).concat(SPC_CT.indexOf(f.t) < 0 ? [[f.t, f.t]] : []), f.t, 'Incantation') +
'<label>Portée<input id="spf-r" type="text" maxlength="40" value="' + esc(f.r) + '" placeholder="perso, contact, 18 m…"></label>' +
'<label>Durée<input id="spf-d" type="text" maxlength="40" value="' + esc(f.d) + '" placeholder="instantanée, 1 minute…"></label>' +
'<div class="wide spchk"><span>Composantes</span>' + ['V', 'S', 'M'].map(function (k) { return '<label class="check"><input type="checkbox" id="spf-c' + k + '"' + (comp.indexOf(k) >= 0 ? ' checked' : '') + '> ' + k + '</label>'; }).join('') +
'<label class="check"><input type="checkbox" id="spf-k"' + (f.k ? ' checked' : '') + '> Concentration</label><label class="check"><input type="checkbox" id="spf-q"' + (f.q ? ' checked' : '') + '> Rituel</label></div>' +
'<label class="wide">Matériel (si M)<input id="spf-m" type="text" maxlength="200" value="' + esc(f.m) + '"></label>' +
'<label class="wide">Description<textarea id="spf-x" rows="5" maxlength="4000" placeholder="Ce que fait le sort, comme dans le manuel.">' + esc(f.x) + '</textarea></label>' +
'<label class="wide">Aux niveaux supérieurs (facultatif)<textarea id="spf-h" rows="2" maxlength="1500">' + esc(f.h) + '</textarea></label></div>' +
'<div class="spgrid spauto"><div class="wide"><b>Calcul automatique au lancer</b> <span class="hint">(facultatif : sinon le sort est juste lu et noté au journal)</span></div>' +
sel('spf-auto', [['none', 'Aucun (texte seulement)'], ['atk', 'Attaque de sort + dégâts'], ['save', 'Jet de sauvegarde + dégâts'], ['auto', 'Dégâts automatiques (sans jet)'], ['heal', 'Soins']], f.auto, 'Type') +
'<label data-g="atk">Attaque<select id="spf-at"><option value="R"' + (f.at !== 'M' ? ' selected' : '') + '>À distance</option><option value="M"' + (f.at === 'M' ? ' selected' : '') + '>Corps à corps</option></select></label>' +
sel('spf-sv', SPC_AB.map(function (x) { return [x, x]; }), f.sv || 'DEX', 'Sauvegarde').replace('<label>', '<label data-g="save">') +
'<label data-g="atk save auto">Dégâts<input id="spf-dm" type="text" maxlength="12" value="' + esc(f.dm) + '" placeholder="8d6"></label>' +
sel('spf-dt', SPC_DT.map(function (x) { return [x, x || '— type —']; }), f.dt, 'Type de dégâts').replace('<label>', '<label data-g="atk save auto">') +
'<label class="check" data-g="save"><input type="checkbox" id="spf-hf"' + (f.hf ? ' checked' : '') + '> Moitié des dégâts si réussite</label>' +
'<label data-g="heal">Soins<input id="spf-hd" type="text" maxlength="12" value="' + esc(f.hd) + '" placeholder="1d8"></label>' +
'<label class="check" data-g="heal"><input type="checkbox" id="spf-sm"' + (f.sm ? ' checked' : '') + '> + modificateur d\'incantation</label>' +
'<label data-g="atk save auto heal">Par niveau d\'emplacement en plus<input id="spf-up" type="text" maxlength="12" value="' + esc(f.up) + '" placeholder="1d6"></label></div>' +
'<div class="spchk"><span>Listes de classe</span>' + Object.keys(CLS).map(function (k) { return '<label class="check"><input type="checkbox" data-spcc="' + k + '"' + (String(f.cl || '').indexOf(k) >= 0 ? ' checked' : '') + '> ' + esc(CLS[k]) + '</label>'; }).join('') + '</div>' +
'<p class="hint">Un sort sans classe est « hors liste » : donne-le à un personnage depuis sa fiche (Sorts → ajouter).</p>' +
(spcMsg ? '<p class="spmsg" role="alert">' + esc(spcMsg) + '</p>' : '') +
'<div class="btnrow"><button type="button" class="btn primary" data-spc="save">' + (f.id ? 'Enregistrer' : 'Créer le sort') + '</button><button type="button" class="btn" data-spc="close">Annuler</button>' +
(f.id ? (spcConfirm ? '<button type="button" class="btn armed" data-spc="del2">Confirmer la suppression</button>' : '<button type="button" class="btn" data-spc="del">Supprimer</button>') : '') + '</div></div>';
ov.innerHTML = h; spcGroups();
}
function spcGroups() {
var ov = document.getElementById('spOv'); if (!ov) return;
var m = ov.querySelector('#spf-auto').value;
Array.prototype.forEach.call(ov.querySelectorAll('[data-g]'), function (e) { e.hidden = e.dataset.g.split(' ').indexOf(m) < 0; });
}
function spcSave() {
var ov = document.getElementById('spOv'); if (!ov || !spcCur) return;
function v(id) { var e = ov.querySelector('#' + id); return e ? e.value : ''; }
function ck(id) { var e = ov.querySelector('#' + id); return !!(e && e.checked); }
var n = v('spf-n').trim();
var auto = v('spf-auto'), cl = Array.prototype.map.call(ov.querySelectorAll('[data-spcc]:checked'), function (e) { return e.dataset.spcc; }).join('');
var comp = ['V', 'S', 'M'].filter(function (k) { return ck('spf-c' + k); }).join(',');
(function spcKeep() {
var kf = { n: v('spf-n'), l: int(v('spf-l'), 0), s: v('spf-s'), t: v('spf-t'), r: v('spf-r'), d: v('spf-d'), c: comp, m: v('spf-m'), x: v('spf-x'), h: v('spf-h'), k: ck('spf-k') ? 1 : 0, q: ck('spf-q') ? 1 : 0, cl: cl, auto: auto,
at: v('spf-at'), sv: v('spf-sv'), dm: v('spf-dm'), dt: v('spf-dt'), hf: ck('spf-hf') ? 1 : 0, hd: v('spf-hd'), sm: ck('spf-sm') ? 1 : 0, up: v('spf-up') };
for (var kk in kf) spcCur[kk] = kf[kk];
})();
if (!n) { spcMsg = 'Donne un nom au sort.'; spcRender(); return; }
var body = { n: n, l: int(v('spf-l'), 0), s: v('spf-s'), t: v('spf-t'), r: v('spf-r').trim() || 'perso', c: comp, m: ck('spf-cM') ? v('spf-m').trim() : '', d: v('spf-d').trim() || 'instantanée', k: ck('spf-k') ? 1 : 0, q: ck('spf-q') ? 1 : 0, x: v('spf-x').trim(), h: v('spf-h').trim(), cl: cl,
at: auto === 'atk' ? v('spf-at') : '', sv: auto === 'save' ? v('spf-sv') : '', dm: auto === 'atk' || auto === 'save' || auto === 'auto' ? v('spf-dm') : '', dt: auto === 'atk' || auto === 'save' || auto === 'auto' ? v('spf-dt') : '', hf: auto === 'save' && ck('spf-hf') ? 1 : 0,
hd: auto === 'heal' ? v('spf-hd') : '', sm: auto === 'heal' && ck('spf-sm') ? 1 : 0, up: auto === 'none' ? '' : v('spf-up') };
if ((auto === 'atk' || auto === 'auto') && !spcDice(body.dm)) { spcMsg = 'Dés invalides pour les dégâts : écris par exemple 2d6+3.'; spcRender(); return; }
if (auto === 'save' && String(body.dm || '').trim() && !spcDice(body.dm)) { spcMsg = 'Dés invalides pour les dégâts : écris par exemple 2d6+3 (ou laisse vide si le sort n\'inflige pas de dégâts).'; spcRender(); return; }
if (auto === 'heal' && !spcDice(body.hd)) { spcMsg = 'Dés invalides pour les soins : écris par exemple 1d8+2.'; spcRender(); return; }
if (String(body.up || '').trim() && !spcDice(body.up)) { spcMsg = 'Dés invalides pour « par niveau d\'emplacement en plus » : écris par exemple 1d6 (ou laisse vide).'; spcRender(); return; }
var id = spcCur.id || uid();
var okW = spcWrite(spcNorm(body, id), id); delete body.id;
if (okW === false) {
spcCur.id = id;
spcMsg = 'Stockage du navigateur plein : « ' + n + ' » est gardé pour cette session seulement et disparaîtra au rechargement de la page. Libère de la place (sorts inutiles, sauvegardes) puis enregistre de nouveau.';
spcRender(); uxToast('Stockage plein : « ' + n + ' » n\'est pas enregistré durablement.');
var ss0 = $('sres'); if (ss0) ss0.textContent = '⚠ Stockage plein : « ' + n + ' » n\'est gardé que pour cette session.';
return;
}
var keep = id; spcClose(); sOpenName = n;
setTimeout(function () { var r = SP.filter(function (x) { return x.cu === keep; })[0]; if (r) { sOpen[r.ix] = true; try { renderSpells(true); } catch (e) { /* ignoré */ } } }, 600);
}
var sOpenName = '';
document.addEventListener('click', function (e) {
var t = e.target;
if (t && t.id === 'spNew') { spcOpen(''); return; }
var b = t && t.closest ? t.closest('[data-spc]') : null;
if (b) {
var k = b.dataset.spc;
if (k === 'save') spcSave();
else if (k === 'close') spcClose();
else if (k === 'del') { spcConfirm = true; spcRender(); }
else if (k === 'del2') { var id = spcCur && spcCur.id; spcClose(); if (id) spcDelete(id); }
return;
}
if (t && t.id === 'spOv') spcClose();
});
document.addEventListener('change', function (e) { if (e.target && e.target.id === 'spf-auto') spcGroups(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('spOv')) spcClose(); });
var MI = window.TD.MI;
/* objets magiques, objets donnés, informations masquées et charges : objets.js. Module absent ou en panne : rien d'affiché, rien de masqué ne sort. */
var tylOb = null;
try { if (window.tylObjets) tylOb = window.tylObjets.bind({ $: $, esc: esc, int: int, uid: uid, fold: fold, libById: libById, hasTag: hasTag, logLine: logLine, uxToast: uxToast, snAuto: snAuto, asgOf: asgOf, libSave: function (e) { return libSave(e); }, items: function () { return items; }, lib: function () { return lib; }, libCol: function () { return libCol; }, actCol: function () { return actCol; }, role: function () { return role; }, myViewer: function () { return myViewer; }, pv: function () { return pv; } }); } catch (e) { /* ignoré */ }
function miProtApply(d) { try { tylOb.prot(d); } catch (e) { /* ignoré */ } }
function miLibDirty() { try { tylOb.sale(); } catch (e) { /* ignoré */ } }
function migAttach(db) { try { window.tylObjets.attach(db); } catch (e) { /* ignoré */ } }
function migLocal() { try { tylOb.local(); } catch (e) { /* ignoré */ } }
function migFromAct(a) { try { tylOb.act(a); } catch (e) { /* ignoré */ } }
function renderPvMi(force) { try { tylOb.rendre(force); } catch (e) { /* ignoré */ } }
function migChSync() { try { tylOb.chSync(); } catch (e) { /* ignoré */ } }
function tkCharges(e, long) { try { return tylOb.charges(e, long); } catch (x) { return 0; } }
function pmiMine() { try { return tylOb.mine(); } catch (e) { return []; } }
function migObj(g) { try { return tylOb.obj(g); } catch (e) { return { n: '', ty: '', lc: '', r: '', mk: '?', a: 0, x: '', i: -1 }; } }
function migNm(g) { try { return tylOb.nm(g); } catch (e) { return ''; } }
function miParas(o) { try { return tylOb.paras(o); } catch (e) { return []; } }
function migTexteVu(g) { try { return tylOb.texteVu(g); } catch (e) { return ''; } }
function pmiHarm(id, on) { try { tylOb.harmoniser(id, on); } catch (e) { /* ignoré */ } }
function miRarete(mk) { try { return tylOb.rarete(mk); } catch (e) { return ''; } }
function pmiMsg() { try { return tylOb.msg(); } catch (e) { return ''; } }
function miChercher(n) { try { tylOb.chercher(n); } catch (e) { /* ignoré */ } }
function migExiste(id) { try { return tylOb.existe(id); } catch (e) { return false; } }
function migOuvrir(id) { try { tylOb.ouvrir(id); } catch (e) { /* ignoré */ } }
/* Contenus protégés (hors dépôt public) : MI[].x et CLP_DATA arrivent après connexion, docs protected/mi et protected/clp.
   Échec, doc absent ou vide : repli vide, aucune erreur (MI sans description, CLP_DATA = []). Import MJ : protege-import.js. */
function clpProtApply(d) {
if (!d || !Array.isArray(d.items) || CLP_DATA.length) return;
d.items.forEach(function (c) { if (c && typeof c.nom === 'string' && Array.isArray(c.niveaux) && Array.isArray(c.sous_classes)) CLP_DATA.push(c); });
if (!CLP_DATA.length) return;
try { if ($('clp_m')) clpMount('m'); if ($('clpOv') && !$('clpOv').hidden) clpMount('p'); } catch (e) { /* ignoré */ }
try { render(); } catch (e2) { /* ignoré */ }
}
/* Secrets du MJ (audit E1) : TD.CPD (missions, lance, lore…), modèles de carte annotés et libellés du panneau Campagne
   arrivent après connexion depuis campaign/secrets (collection lisible par le MJ seul, RLS). Joueuse, échec ou doc absent :
   repli vide sans erreur (CPD vide, panneau Campagne indique « non chargées »). Import MJ : import.html, tylImporterProtege(). */
function secApply(d) {
if (!d || typeof d !== 'object') return;
var c = d.cpd, any = false;
if (c && typeof c === 'object') Object.keys(CPD).forEach(function (k) {
var v = c[k];
if (k !== 'ui' && v && typeof v === 'object' && Array.isArray(v) === Array.isArray(CPD[k])) { CPD[k] = v; any = true; }
});
if (d.ui && typeof d.ui === 'object') { var u = {}; Object.keys(d.ui).forEach(function (k) { if (typeof d.ui[k] === 'string') u[k] = d.ui[k].slice(0, 200); }); CPD.ui = u; }
if (Array.isArray(d.tpl)) d.tpl.forEach(function (t) {
if (t && typeof t.n === 'string' && Array.isArray(t.rows) && !TPL.some(function (x) { return x.n === t.n; })) TPL.push(t);
});
if (any) { cpdOk = true; if (cpS) cpS = cpNorm(cpS); }
try { cpRender(); } catch (e) { /* ignoré */ }
}
function protLoad(db) {
[['protected/mi', miProtApply], ['protected/clp', clpProtApply], ['campaign/secrets', secApply]].forEach(function (p) {
try {
db.doc(p[0]).get().then(function (s) { try { if (s && s.exists) p[1](s.data()); } catch (e) { /* repli vide */ } }, function () { /* repli vide */ });
} catch (e) { /* repli vide */ }
});
}
var SPCOL = { abjuration: '#3B82C4', divination: '#6F7FD0', enchantement: '#D0508A', 'évocation': '#E0622F', illusion: '#8A5BC9', invocation: '#C99422', 'nécromancie': '#4E8F5E', transmutation: '#2FA39A' };
var SPDT = { feu: '🔥', froid: '❄️', foudre: '⚡', acide: '🧪', poison: '☠️', 'nécrotique': '💀', radiant: '✨', force: '💫', tonnerre: '🌩️', psychique: '🧠', contondant: '🔨', perforant: '🗡️', tranchant: '🗡️' };
function spBlurb(r) {
var t = String(r.x || '').replace(/\s+/g, ' ').trim(), m = t.match(/^(.{50,190}?[.!?])(\s|$)/);
if (m) return m[1];
return t.length > 170 ? t.slice(0, 167).replace(/\s+\S*$/, '') + '…' : t;
}
function spChips(r) {
var c = [];
if (r.dm) c.push('<span class="fx">' + (SPDT[r.dt] || '💥') + ' ' + esc(r.dm) + (r.dt ? ' ' + esc(r.dt) : '') + '</span>');
if (r.hd) c.push('<span class="fx">💚 soin ' + esc(r.hd) + '</span>');
if (r.sv) c.push('<span class="fx">🛡 JdS ' + esc(r.sv) + (r.hf ? ' (½)' : '') + '</span>');
if (r.at) c.push('<span class="fx">🎯 attaque de sort</span>');
c.push('<span>' + esc(r.t) + '</span>', '<span>↔ ' + esc(r.r) + '</span>', '<span>⏳ ' + esc(r.d || '') + (r.k ? ' · C' : '') + '</span>');
return '<span class="spr-c">' + c.join('') + '</span>';
}
function spTile(r) { return '<span class="sptile" style="--sc:' + (SPCOL[r.s] || '#7C46B8') + '" aria-hidden="true">' + pcGlyph(r.s, '') + '<em>' + (r.l ? 'Niv. ' + r.l : 'Tour') + '</em></span>'; }
function spBanner(r) { return '<div class="spb" style="--sc:' + (SPCOL[r.s] || '#7C46B8') + '">' + spTile(r) + '<span class="spr-t">' + spChips(r) + '<span class="spr-d">' + esc(spBlurb(r)) + '</span></span></div>'; }
function spvGet(sc) { if (sc.spv == null) { try { sc.spv = localStorage.getItem('tylchronicle-spv') || 'list'; } catch (e) { sc.spv = 'list'; } } return sc.spv; }
function spvSet(sc, v) { sc.spv = v; try { localStorage.setItem('tylchronicle-spv', v); } catch (e) { /* ignoré */ } }
function spModeHTML(sc) { var v = spvGet(sc); return '<div class="sp-lv" role="group" aria-label="Affichage des sorts"><button type="button" data-sc="spv:list" aria-pressed="' + (v === 'list') + '">📜 Liste illustrée</button><button type="button" data-sc="spv:cards" aria-pressed="' + (v === 'cards') + '">🃏 Cartes</button></div>'; }
function spRowsHTML(list, all0, ec) {
var h = '<div class="sp-rows" role="list" aria-label="Mes sorts">' + list.map(function (r) {
var off = spOff(r, ec);
return '<div role="listitem" class="sp-li"><button type="button" class="sp-row' + (off ? ' off' : '') + '" data-sc="spc:' + r.ix + '" style="--sc:' + (SPCOL[r.s] || '#7C46B8') + '" aria-label="' + esc(r.n) + ', ' + esc(scSpellLine(r)) + (off ? ' (action déjà utilisée)' : '') + '">' + spTile(r) + '<span class="spr-t"><b>' + esc(r.n) + '</b>' + spChips(r) + '<span class="spr-d">' + esc(spBlurb(r)) + '</span></span></button></div>';
}).join('') + '</div>';
if (all0.length > list.length) h += '<p class="sc-lbl" style="text-align:center;margin:0">' + (all0.length - list.length) + ' autres sorts : choisis un niveau pour les voir.</p>';
return h + '<span class="sc-lbl" style="text-align:center">Touche un sort pour le lire en grand et le lancer.</span>';
}
function buildSpellUI() {
sLoad();
$('ss').value = sf.q;
$('slv').innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" class="chip" data-lv="' + n + '">' + (n === 0 ? 'Tours' : 'Niv. ' + n) + '<span class="n"></span></button>'; }).join('');
$('ssc').innerHTML = SCHOOLS.map(function (s) { return '<button type="button" class="chip" data-sc="' + s + '">' + s.charAt(0).toUpperCase() + s.slice(1) + '<span class="n"></span></button>'; }).join('');
$('scl').innerHTML = CLK.map(function (k) { return '<button type="button" class="chip" data-cl="' + k + '">' + CLS[k] + '<span class="n"></span></button>'; }).join('');
function fillSel(id, opts, val) { $(id).innerHTML = opts.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join(''); $(id).value = val; }
fillSel('sct', SO.ct, sf.ct); fillSel('srg', SO.rg, sf.rg); fillSel('sdu', SO.du, sf.du); fillSel('scm', SO.cm, sf.cm);
var dts = [], svs = [];
SP.forEach(function (r) { if (r.dt && dts.indexOf(r.dt) < 0) dts.push(r.dt); if (r.sv && svs.indexOf(r.sv) < 0) svs.push(r.sv); });
dts.sort(); svs.sort();
fillSel('sdt', [['', 'Tous']].concat(dts.map(function (x) { return [x, x.charAt(0).toUpperCase() + x.slice(1)]; })), sf.dt);
fillSel('ssv', [['', 'Tous']].concat(svs.map(function (x) { return [x, x]; })), sf.sv);
$('satk').checked = sf.atk;
$('ssrc').innerHTML = '<option value="">Toutes</option>' + sSources.map(function (s) { return '<option value="' + esc(s) + '">' + esc(s) + '</option>'; }).join('');
$('ssrc').value = sf.src; $('ssort').value = sf.sort;
$('sconc').checked = sf.conc; $('srit').checked = sf.rit; $('sdmg').checked = sf.dmg;
$('catk').value = cast.atk; $('cdc').value = cast.dc; $('cmod').value = cast.mod; $('clvl').value = cast.lvl;
renderSpells(false);
}
$('ss').addEventListener('input', function () { sf.q = $('ss').value; sChanged(); });
$('slv').addEventListener('click', function (e) {
var b = e.target.closest('[data-lv]');
if (!b) return;
var n = int(b.dataset.lv, 0), i = sf.lv.indexOf(n);
if (i >= 0) sf.lv.splice(i, 1); else sf.lv.push(n);
sChanged();
});
$('ssc').addEventListener('click', function (e) {
var b = e.target.closest('[data-sc]');
if (!b) return;
var i = sf.sc.indexOf(b.dataset.sc);
if (i >= 0) sf.sc.splice(i, 1); else sf.sc.push(b.dataset.sc);
sChanged();
});
$('scl').addEventListener('click', function (e) {
var b = e.target.closest('[data-cl]');
if (!b) return;
var i = sf.cl.indexOf(b.dataset.cl);
if (i >= 0) sf.cl.splice(i, 1); else sf.cl.push(b.dataset.cl);
sChanged();
});
[['sct', 'ct'], ['srg', 'rg'], ['sdu', 'du'], ['sdt', 'dt'], ['ssv', 'sv'], ['scm', 'cm']].forEach(function (p) {
$(p[0]).addEventListener('change', function () { sf[p[1]] = $(p[0]).value; sChanged(); });
});
$('satk').addEventListener('change', function () { sf.atk = $('satk').checked; sChanged(); });
$('ssrc').addEventListener('change', function () { sf.src = $('ssrc').value; sChanged(); });
$('ssort').addEventListener('change', function () { sf.sort = $('ssort').value; sChanged(); });
$('sconc').addEventListener('change', function () { sf.conc = $('sconc').checked; sChanged(); });
$('srit').addEventListener('change', function () { sf.rit = $('srit').checked; sChanged(); });
$('sdmg').addEventListener('change', function () { sf.dmg = $('sdmg').checked; sChanged(); });
$('sdir').addEventListener('click', function () { sf.dir = -sf.dir; sChanged(); });
$('smore').addEventListener('click', function () { sShown += PAGE; renderSpells(true); });
$('sreset').addEventListener('click', function () {
sf = { q: '', lv: [], sc: [], cl: [], ct: '', rg: '', du: '', dt: '', sv: '', cm: '', atk: false, src: '', conc: false, rit: false, dmg: false, sort: sf.sort, dir: sf.dir };
['sct', 'srg', 'sdu', 'sdt', 'ssv', 'scm'].forEach(function (id) { $(id).value = ''; }); $('satk').checked = false;
$('ss').value = ''; $('ssrc').value = ''; $('sconc').checked = false; $('srit').checked = false; $('sdmg').checked = false;
sChanged();
});
['catk', 'cdc', 'cmod', 'clvl'].forEach(function (id) {
$(id).addEventListener('change', function () {
cast.atk = int($('catk').value, 7); cast.dc = int($('cdc').value, 15); cast.mod = int($('cmod').value, 4);
cast.lvl = Math.max(1, Math.min(20, int($('clvl').value, 5)));
sSave();
});
});
$('slist').addEventListener('click', function (e) {
var tg = e.target.closest('[data-scl]');
if (tg) {
var ci = sf.cl.indexOf(tg.dataset.scl);
if (ci >= 0) sf.cl.splice(ci, 1); else sf.cl.push(tg.dataset.scl);
sChanged();
return;
}
var b = e.target.closest('[data-sact]');
var row = b && b.closest('[data-sid]');
var r = row && SP[int(row.dataset.sid, -1)];
if (!r) return;
if (b.dataset.sact === 'toggle') { sOpen[r.ix] = !sOpen[r.ix]; renderSpells(true); return; }
if (b.dataset.sact === 'spedit') { if (r.cu) spcOpen(r.cu); return; }
var sel = row.querySelector('select');
cast.atk = int($('catk').value, 7); cast.dc = int($('cdc').value, 15); cast.mod = int($('cmod').value, 4); cast.lvl = Math.max(1, Math.min(20, int($('clvl').value, 5)));
sSave();
castSpell(r, sel ? int(sel.value, r.l) : 0);
$('sflow').scrollIntoView({ block: 'nearest' });
});

var items = [], itemsCol = null;
var view = 'combat', cform = null, cImg = '', cBTouched = false, cMsg = '';
var cAuto = { hp: true, ac: true, b: true, atk: true, sorts: true, traits: true }, cRace = null;
var ITEMS_LS = 'tylchronicle-items-v1';
var CT = {
pj: { label: 'PJ', desc: 'Une joueuse de ta table : classe, niveau, caractéristiques, attaques.', kind: 'pj', cat: '' },
pnj: { label: 'PNJ', desc: 'Un personnage du monde, avec ou sans classe (race, niveau, sous-classe, sorts comme un PJ).', kind: 'mj', cat: 'PNJ' },
mj: { label: 'Monstre', desc: 'Une créature adaptée à ton monde, avec ses capacités.', kind: 'mj', cat: 'Monstres' },
an: { label: 'Animal', desc: 'Bête, familier ou monture.', kind: 'mj', cat: 'Animaux' },
item: { label: 'Objet', desc: 'Arme, armure, objet magique, potion, parchemin…' }
};
var CT_ORDER = ['pj', 'pnj', 'mj', 'an', 'item'];
var ABIL = [['for', 'FOR'], ['dex', 'DEX'], ['con', 'CON'], ['int', 'INT'], ['sag', 'SAG'], ['cha', 'CHA']];
var DMG_TYPES = ['', 'tranchant', 'perforant', 'contondant', 'feu', 'froid', 'foudre', 'tonnerre', 'poison', 'acide', 'nécrotique', 'radiant', 'force', 'psychique'];
var ICATS = ['Arme', 'Armure', 'Bouclier', 'Objet magique', 'Potion', 'Parchemin', 'Anneau', 'Baguette ou bâton', 'Outil', 'Équipement', 'Divers'];
var RARITY = ['Commun', 'Peu commun', 'Rare', 'Très rare', 'Légendaire', 'Artefact'];
var SIZES = [['TP', 'Très petite'], ['P', 'Petite'], ['M', 'Moyenne'], ['G', 'Grande'], ['TG', 'Très grande'], ['Gig', 'Gigantesque']];
function sel(o) { return o.map(function (x) { return Array.isArray(x) ? x : [x, x]; }); }
var F_COMMON = [
{ k: 'ac', l: 'CA', t: 'num', def: 12 }, { k: 'hp', l: 'PV max', t: 'num', def: 20 }, { k: 'b', l: 'Bonus d\'initiative', t: 'num', def: 0 },
{ k: 'speed', l: 'Vitesse', t: 'text', def: '9 m' }, { k: 'ab', t: 'ab' }, { k: 'atk', t: 'atk' }
];
function shsGet(sh, path) { var p = path.split('.'), o = sh, i; for (i = 0; i < p.length && o != null; i++) o = o[p[i]]; return o == null ? '' : o; }
function shsSet(sh, path, val) {
var p = path.split('.'), o = sh, i;
for (i = 0; i < p.length - 1; i++) { if (!o[p[i]] || typeof o[p[i]] !== 'object') o[p[i]] = {}; o = o[p[i]]; }
if (val === '' || val == null) delete o[p[p.length - 1]]; else o[p[p.length - 1]] = val;
for (i = p.length - 1; i > 0; i--) { var par = sh; for (var j = 0; j < i - 1; j++) par = par[p[j]]; if (par[p[i - 1]] && !Object.keys(par[p[i - 1]]).length) delete par[p[i - 1]]; }
}
function shsF(attr, path, label, sh, o) {
o = o || {};
var v = shsGet(sh, path);
if (o.ta) return '<label class="shf shw"><span>' + label + '</span><textarea ' + attr + '="' + path + '" rows="' + (o.rows || 3) + '" maxlength="2000"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>' + esc(v) + '</textarea></label>';
return '<label class="shf"><span>' + label + '</span><input type="' + (o.num ? 'number' : 'text') + '" ' + attr + '="' + path + '" maxlength="120" value="' + esc(v) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '></label>';
}
function shsCreatorHTML(sh) {
var A = 'data-cfs', F = function (p, l, o) { return shsF(A, p, l, sh, o); };
var sec = function (t, body, open) { return '<details class="wzg shsec"' + (open ? ' open' : '') + '><summary>' + t + '</summary><div class="shsb">' + body + '</div></details>'; };
return '<div class="wide cbox" id="cf-sheet"><h3>Fiche de personnage</h3><p class="hint">Les mêmes sections que dans l\'espace joueuse (identité, personnalité, équipement, apparence). Tout est facultatif.</p>' +
sec('Identité', '<div class="shg">' + F('hist', 'Historique') + F('joueur', 'Nom du joueur') + F('align', 'Alignement') + F('xp', 'Points d\'expérience', { num: 1 }) + inspCfHTML(sh) + '</div>', 1) +
sec('Maîtrises et langues', F('langs', 'Autres maîtrises et langues', { ta: 1, rows: 3, ph: 'Langues, outils, armures, armes…' })) +
sec('Personnalité', F('pers.traits', 'Traits de personnalité', { ta: 1 }) + F('pers.ideaux', 'Idéaux', { ta: 1 }) + F('pers.liens', 'Liens', { ta: 1 }) + F('pers.defauts', 'Défauts', { ta: 1 })) +
sec('Pièces et trésor', '<div class="shg">' + [['pc', 'PC cuivre'], ['pa', 'PA argent'], ['pe', 'PE électrum'], ['po', 'PO or'], ['pp', 'PP platine']].map(function (m) { return F('pieces.' + m[0], m[1], { num: 1 }); }).join('') + '</div>' + F('tresor', 'Trésor', { ta: 1 })) +
sec('Apparence et histoire', '<div class="shg">' + F('age', 'Âge') + F('taille', 'Taille') + F('poids', 'Poids') + F('yeux', 'Yeux') + F('peau', 'Peau') + F('cheveux', 'Cheveux') + '</div>' +
F('apparence', 'Apparence du personnage', { ta: 1 }) + F('histoire', 'Histoire du personnage', { ta: 1, rows: 5 }) + F('allies.nom', 'Organisation ou symbole') + F('allies.txt', 'Alliés et organisations', { ta: 1 }) + F('extra', 'Capacités et traits supplémentaires', { ta: 1 })) +
shsBakHTML() + '</div>';
}
function shsBakHTML() {
var l = cform && cform.id ? shBakList(cform.id) : [];
if (!l.length) return '';
return '<details class="wzg shsec"><summary>Versions précédentes de la fiche (sur cet appareil)</summary><div class="shsb"><p class="hint">Remplit les champs ci-dessus avec une ancienne version. Rien n\'est enregistré tant que tu n\'appuies pas sur « Enregistrer ».</p><div class="btnrow">' + l.map(function (b, i) { return '<button type="button" class="btn sm" data-cfbak="' + i + '">' + shBakDate(b.t) + ' · ' + shTxtLen(b.sh) + ' car.</button>'; }).join('') + '</div></div></details>';
}
function shsRead(root, attr, base) {
var sh = base && typeof base === 'object' && !Array.isArray(base) ? JSON.parse(JSON.stringify(base)) : {};
Array.prototype.forEach.call(root.querySelectorAll('[' + attr + ']'), function (el) {
var val = el.type === 'number' ? (el.value === '' ? '' : int(el.value, 0)) : el.value.trim();
shsSet(sh, el.getAttribute(attr), val);
});
return sh;
}
function isCh(t) { return t === 'pj' || t === 'pnj'; }
var SCHEMA = {
pj: [{ k: 'name', l: 'Nom du personnage', t: 'text', w: 1 }, { k: 'race', l: 'Race', t: 'sel', o: 'RACES' }, { k: 'classes', t: 'mc' }, { k: 'man', t: 'man' }]
.concat(F_COMMON, [
{ k: 'traits', l: 'Traits de race et de classe (rempli automatiquement)', t: 'area', w: 1 },
{ k: 'equip', l: 'Équipement de la classe (rempli automatiquement)', t: 'area', w: 1 },
{ k: 'sorts', l: 'Sorts de la classe (suggestion automatique, modifiable)', t: 'area', w: 1 },
{ k: 'sheet', t: 'sheet' },
{ k: 'abil', l: 'Notes personnelles', t: 'area', w: 1 }, { k: 'tags', t: 'tags' }, { k: 'img', t: 'img' }]),
pnj: [{ k: 'name', l: 'Nom', t: 'text', w: 1 }, { k: 'role', l: 'Rôle ou métier', t: 'text' }, { k: 'attitude', l: 'Attitude', t: 'sel', o: sel(['Allié', 'Neutre', 'Hostile']) }, { k: 'race', l: 'Race (facultatif)', t: 'sel', o: 'RACES' }, { k: 'classes', t: 'mc' }, { k: 'man', t: 'man' }]
.concat(F_COMMON, [
{ k: 'traits', l: 'Traits de race et de classe (rempli automatiquement)', t: 'area', w: 1 },
{ k: 'equip', l: 'Équipement de la classe (rempli automatiquement)', t: 'area', w: 1 },
{ k: 'sorts', l: 'Sorts de la classe (suggestion automatique, modifiable)', t: 'area', w: 1 },
{ k: 'abil', l: 'Personnalité, secrets, capacités', t: 'area', w: 1 }, { k: 'tags', t: 'tags' }, { k: 'img', t: 'img' }]),
mj: [{ k: 'name', l: 'Nom du monstre', t: 'text', w: 1 }, { k: 'type', l: 'Type', t: 'sel', o: 'TYPES' }, { k: 'z', l: 'Taille', t: 'sel', o: SIZES, def: 'M' }, { k: 'fp', l: 'FP (niveau de menace)', t: 'text', def: '1', ph: '1/2, 3, 10…' }]
.concat(F_COMMON, [{ k: 'abil', l: 'Capacités spéciales, actions légendaires, tactique', t: 'area', w: 1 }, { k: 'leg', l: 'Créature légendaire', t: 'chk', w: 1 }, { k: 'tags', t: 'tags' }, { k: 'img', t: 'img' }]),
an: [{ k: 'name', l: 'Nom de l\'animal', t: 'text', w: 1 }, { k: 'z', l: 'Taille', t: 'sel', o: SIZES, def: 'M' }, { k: 'fp', l: 'FP (niveau de menace)', t: 'text', def: '1/4', ph: '1/4' }]
.concat(F_COMMON, [{ k: 'abil', l: 'Traits (odorat aiguisé, tactique de meute…)', t: 'area', w: 1 }, { k: 'tags', t: 'tags' }, { k: 'img', t: 'img' }]),
item: [{ k: 'name', l: 'Nom de l\'objet', t: 'text', w: 1 }, { k: 'icat', l: 'Catégorie', t: 'sel', o: sel(ICATS), def: 'Objet magique' }, { k: 'rarity', l: 'Rareté', t: 'sel', o: sel(RARITY) },
{ k: 'value', l: 'Valeur (po)', t: 'text', ph: '50' }, { k: 'bonus', l: 'Bonus (ex. +1 CA, +2 attaque)', t: 'text' }, { k: 'dmg', l: 'Dégâts (ex. 1d8+1 tranchant)', t: 'text' },
{ k: 'attune', l: 'Nécessite un lien (harmonisation)', t: 'chk', w: 1 }, { k: 'desc', l: 'Description et effets', t: 'area', w: 1 }, { k: 'img', t: 'img' }]
};
function normItem(x, id) {
return { id: String(id), name: String(x.name || 'Sans nom'), icat: String(x.icat || 'Divers'), rarity: String(x.rarity || 'Commun'), rraw: String(x.rarity || ''), attune: !!x.attune, bonus: String(x.bonus || ''), dmg: String(x.dmg || ''), value: String(x.value || ''), desc: String(x.desc || ''), img: typeof x.img === 'string' && IMG_RE.test(x.img) ? x.img : '' };
}
function sortItems() { items.sort(function (a, b) { return a.name.localeCompare(b.name, 'fr'); }); miLibDirty(); }
function loadLocalItems() {
try { var r = localStorage.getItem(ITEMS_LS); items = r ? JSON.parse(r).map(function (x) { return normItem(x, x.id || uid()); }) : []; } catch (e) { items = []; }
sortItems();
}
function itemSave(e) {
var body = { name: e.name, icat: e.icat, rarity: e.rarity, attune: e.attune, bonus: e.bonus, dmg: e.dmg, value: e.value, desc: e.desc, img: e.img };
if (itemsCol) { itemsCol.doc(e.id).set(body).catch(function () { cMsg = 'Enregistrement impossible, réessaie.'; renderCreateForm(); }); }
else {
var f = false;
for (var i = 0; i < items.length; i++) if (items[i].id === e.id) { items[i] = e; f = true; }
if (!f) items.push(e);
sortItems();
try { localStorage.setItem(ITEMS_LS, JSON.stringify(items)); } catch (er) { cMsg = 'Stockage plein.'; }
render();
}
}
function itemDelete(id) {
if (itemsCol) itemsCol.doc(id).delete();
else { items = items.filter(function (x) { return x.id !== id; }); try { localStorage.setItem(ITEMS_LS, JSON.stringify(items)); } catch (e) { /* ignoré */ } miLibDirty(); render(); }
}

/* races, classes, sous-classes et traits : personnage-regles.js (alias en tête de fichier) */
function spByEn(e) { for (var i = 0; i < SP.length; i++) if (SP[i].e === e) return SP[i]; return null; }
var MC_REQ = { 'Barbare': { a: ['for'] }, 'Barde': { a: ['cha'] }, 'Clerc': { a: ['sag'] }, 'Druide': { a: ['sag'] }, 'Guerrier': { o: ['for', 'dex'] }, 'Moine': { a: ['dex', 'sag'] }, 'Paladin': { a: ['for', 'cha'] },
'Rôdeur': { a: ['dex', 'sag'] }, 'Druide (enfant de la mer)': { a: ['sag'] }, 'Chaman spirituel': { a: ['sag'], min: 16 }, 'Roublard': { a: ['dex'] }, 'Ensorceleur': { a: ['cha'] }, 'Occultiste': { a: ['cha'] }, 'Magicien': { a: ['int'] } };
function mcWarn(list, sc) {
if (list.filter(function (c) { return c.n; }).length < 2) return '';
var out = [];
list.forEach(function (c) {
var r = MC_REQ[c.n];
if (!r) return;
if (r.a) r.a.forEach(function (k) { if (sc[k] < (r.min || 13)) out.push(c.n + ' demande ' + k.toUpperCase() + ' ' + (r.min || 13) + ' (actuellement ' + sc[k] + ')'); });
if (r.o && sc[r.o[0]] < 13 && sc[r.o[1]] < 13) out.push(c.n + ' demande ' + r.o[0].toUpperCase() + ' ou ' + r.o[1].toUpperCase() + ' 13');
});
return out.length ? 'Prérequis de multiclassage : ' + out.join(' ; ') + '.' : '';
}
function mcRowHTML(r) {
var cd = subDef(r.n), c2 = sub2Def(r.n), known = false;
var opts = CLASSES.map(function (c) { if (c.n === r.n) known = true; return '<option' + (c.n === r.n ? ' selected' : '') + '>' + esc(c.n) + '</option>'; }).join('') + (r.n && !known ? '<option selected>' + esc(r.n) + '</option>' : '');
return '<div class="mcrow" data-mcrow><label>Classe<select data-cr="n"><option value="">— Choisir —</option>' + opts + '</select></label>' +
'<label>Niveau<input type="number" min="1" max="20" data-cr="lv" value="' + r.lv + '"></label>' +
'<label data-crl="sub"' + (cd ? '' : ' hidden') + '><span data-crt="sub">' + esc(cd ? cd.l + ' (niv. ' + cd.lv + ')' : '') + '</span><select data-cr="sub">' + subOptHTML(cd, r.sub) + '</select></label>' +
'<label data-crl="sub2"' + (sub2On(c2, r.sub) ? '' : ' hidden') + '><span data-crt="sub2">' + esc(c2 ? c2.l + ' (niv. ' + c2.lv + ')' : '') + '</span><select data-cr="sub2">' + subOptHTML(c2, r.sub2) + '</select></label>' +
'<button type="button" class="btn sm danger" data-mca="del" aria-label="Retirer cette classe">Retirer</button></div>';
}
function mcBlockHTML(list, id) {
return '<div class="wide cbox mcblock" id="' + id + '"><h3>Classes</h3><p class="hint">Pour un multiclassage, ajoute une classe : le niveau total est la somme des niveaux.</p><div data-mcrows style="display:flex;flex-direction:column;gap:8px">' +
list.map(mcRowHTML).join('') + '</div><div class="rowf" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button type="button" class="btn sm" data-mca="add">+ Ajouter une classe</button><b data-mctot></b></div><div class="msg err" data-mcwarn hidden></div></div>';
}
function mcRead(id) {
var out = [];
Array.prototype.forEach.call(document.querySelectorAll('#' + id + ' [data-mcrow]'), function (r) {
out.push({ n: r.querySelector('[data-cr=n]').value, lv: Math.max(1, Math.min(20, int(r.querySelector('[data-cr=lv]').value, 1))), sub: r.querySelector('[data-cr=sub]').value, sub2: (r.querySelector('[data-crl=sub2]') || {}).hidden ? '' : r.querySelector('[data-cr=sub2]').value });
});
return out.length ? out : [{ n: '', lv: 1, sub: '', sub2: '' }];
}
function mcSub2Vis(row) {
var def = sub2Def(row.querySelector('[data-cr=n]').value), lbl = row.querySelector('[data-crl=sub2]');
if (!lbl || !def || !def.if) return;
var on = sub2On(def, row.querySelector('[data-cr=sub]').value);
lbl.hidden = !on;
if (!on) row.querySelector('[data-cr=sub2]').value = '';
}
function mcRefreshRow(row) {
var cn = row.querySelector('[data-cr=n]').value;
['sub', 'sub2'].forEach(function (k) {
var def = k === 'sub' ? subDef(cn) : sub2Def(cn), lbl = row.querySelector('[data-crl=' + k + ']');
lbl.hidden = !def || (k === 'sub2' && !sub2On(def, ''));
if (def) row.querySelector('[data-crt=' + k + ']').textContent = def.l + ' (niv. ' + def.lv + ')';
row.querySelector('[data-cr=' + k + ']').innerHTML = subOptHTML(def, '');
});
}
function mcInfo(id, sc) {
var list = mcRead(id), tot = list.reduce(function (a, c) { return a + c.lv; }, 0), box = $(id), w = mcWarn(list, sc);
box.querySelector('[data-mctot]').textContent = 'Niveau total : ' + tot + (tot > 20 ? ' (maximum 20)' : '');
var el = box.querySelector('[data-mcwarn]');
el.hidden = !w; el.textContent = w;
try { manUpdate(id, sc); } catch (er) { /* ignoré */ }
return list;
}
function mcEntries(list) { return list.map(function (c) { return { cls: classByName(c.n), lv: c.lv, sub: c.sub, sub2: c.sub2 }; }).filter(function (e) { return e.cls; }); }
function pjCalc(race, entries, sc, total) {
var pb = 2 + Math.floor((Math.max(1, total) - 1) / 4), o = { b: mod10(sc.dex), pb: pb }, cm = mod10(sc.con), dx = mod10(sc.dex);
var tr = [];
if (race) tr.push('Race (' + race.n + ') : ' + asiText(race) + ' · Vitesse ' + race.sp + ' · ' + race.tr.join(' ; ') + '.');
if (entries.length) {
var first = entries[0], hp = first.cls.dv + cm, ac = 0, rows = [], names = {}, def = false, dragon = false, arch = false;
entries.forEach(function (e, i) {
hp += (e.lv - (i === 0 ? 1 : 0)) * (e.cls.dv / 2 + 1 + cm);
if (e.sub === 'Lignée draconique') { hp += e.lv; dragon = true; }
if (e.sub2 === 'Défense') def = true;
if (e.sub2 === 'Archerie') arch = true;
});
hp += race && race.hpl ? total * race.hpl : 0;
entries.forEach(function (e) {
var ca = e.cls.ca, base;
if (ca.indexOf('barb') === 0) base = 10 + dx + cm;
else if (ca.indexOf('monk') === 0) base = 10 + dx + mod10(sc.sag);
else if (ca === 'sea') base = 10 + mod10(sc.cha) + mod10(sc.sag);
else if (ca.indexOf('leather') === 0) base = 11 + dx;
else if (ca.indexOf('studded') === 0) base = 12 + dx;
else if (ca.indexOf('scale') === 0) base = 14 + Math.min(dx, 2);
else if (ca.indexOf('chain') === 0) base = 16;
else base = 10 + dx;
if (dragon && ca.indexOf('unarm') >= 0) base = Math.max(base, 13 + dx);
base += ca.indexOf('+sh') > 0 ? 2 : 0;
if (base > ac) ac = base;
e.cls.atk.forEach(function (w) { if (!names[w[0]]) { names[w[0]] = 1; rows.push(w); } });
});
if (race && race.atk && !names[race.atk[0]]) rows.push(race.atk);
o.hp = Math.max(1, Math.round(hp));
o.ac = ac + (def ? 1 : 0);
o.atk = rows.map(function (w) {
var m = w[1] === 'fin' ? Math.max(mod10(sc.for), mod10(sc.dex)) : mod10(sc[w[1]]);
return { n: w[0], b: pb + m + (arch && /\barc\b|arbalète/i.test(w[0]) ? 2 : 0), d: w[2] + (m > 0 ? '+' + m : m < 0 ? String(m) : ''), t: w[3] };
});
o.eq = first.cls.eq.join('\n');
o.sorts = spellTextMulti(entries, sc, pb);
entries.forEach(function (e, i) {
tr.push('Classe (' + e.cls.n + ' ' + e.lv + ') : d' + e.cls.dv + ' de vie' + (i === 0 ? ' · Armures : ' + e.cls.arm + ' · Armes : ' + e.cls.wp + ' · Sauvegardes : ' + e.cls.sv + ' · Compétences : ' + e.cls.sk : ' · multiclasse : maîtrises limitées (voir le Manuel)') + (i === 0 ? ' · Bonus de maîtrise +' + pb : '') + '.');
var bt = baseTraits(e.cls.n, e.lv);
if (bt) tr.push(bt);
var st = subTraits(e.cls.n, e.lv, e.sub, e.sub2);
if (st) tr.push(st);
});
}
o.traits = tr.join('\n');
return o;
}
function pjScores() {
var s = {};
ABIL.forEach(function (a) { s[a[0]] = int($('cf-ab-' + a[0]).value, 10); });
return s;
}
function applyRace(name) {
var nr = raceByName(name), old = cRace;
ABIL.forEach(function (a) {
var el = $('cf-ab-' + a[0]);
el.value = int(el.value, 10) + ((nr && nr.asi[a[0]]) || 0) - ((old && old.asi[a[0]]) || 0);
});
cRace = nr;
if (nr && $('cf-speed')) $('cf-speed').value = nr.sp;
pjAuto(true);
}
function asiText(r) { return Object.keys(r.asi).map(function (k) { return k.toUpperCase() + ' +' + r.asi[k]; }).join(', ') || 'au choix'; }
function pjAuto(full) {
if (!cform || !isCh(cform.type)) return;
var race = cRace || raceByName($('cf-race').value), sc = pjScores(), list = mcInfo('cf-mc', sc);
var total = list.reduce(function (a, c) { return a + c.lv; }, 0), entries = mcEntries(list), cl = pjCalc(race, entries, sc, total);
if (cAuto.b) $('cf-b').value = cl.b;
if (entries.length) {
if (cAuto.hp) $('cf-hp').value = cl.hp;
if (cAuto.ac) $('cf-ac').value = cl.ac;
if (cAuto.atk) $('atklist').innerHTML = cl.atk.map(atkRow).join('');
}
if (cAuto.traits && !cform.id) trAutoCf(cl.traits); else if (full) trAutoCf(null);
if (full) $('cf-equip').value = entries.length ? cl.eq : '';
if (full || cAuto.sorts) $('cf-sorts').value = spxKeep($('cf-sorts').value, entries.length ? cl.sorts : '');
pkRefresh('c');
}
var SLOTS_FULL = [[2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]];
var SLOTS_HALF = [[], [2], [3], [3], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2]];
var K_BARD = [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22];
var K_SORC = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15];
var K_WARL = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15];
var K_RANG = [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11];
var PACT_N = [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4];
var INVOC = [0, 2, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8];
var CLASS_CODE = { 'Barde': 'B', 'Clerc': 'C', 'Druide': 'D', 'Druide (enfant de la mer)': 'M', 'Paladin': 'P', 'Rôdeur': 'R', 'Ensorceleur': 'S', 'Occultiste': 'L', 'Magicien': 'W' };
function spellCounts(cls, l, m) {
var c = { cant: 0, n: 0, mode: 'prep', slots: [], pact: null, book: 0, inv: 0 }, t = cls.n, cb = (l >= 4 ? 1 : 0) + (l >= 10 ? 1 : 0);
if (t === 'Barde') { c.cant = 2 + cb; c.n = K_BARD[l - 1]; c.mode = 'known'; c.slots = SLOTS_FULL[l - 1]; }
else if (t === 'Clerc') { c.cant = 3 + cb; c.n = Math.max(1, m + l); c.slots = SLOTS_FULL[l - 1]; }
else if (t === 'Druide (enfant de la mer)') { c.cant = 4 + cb; c.n = K_WARL[l - 1]; c.mode = 'known'; c.slots = SLOTS_FULL[l - 1]; }
else if (t === 'Druide') { c.cant = 2 + cb; c.n = Math.max(1, m + l); c.slots = SLOTS_FULL[l - 1]; }
else if (t === 'Ensorceleur') { c.cant = 4 + cb; c.n = K_SORC[l - 1]; c.mode = 'known'; c.slots = SLOTS_FULL[l - 1]; }
else if (t === 'Magicien') { c.cant = 3 + cb; c.n = Math.max(1, m + l); c.book = 6 + 2 * (l - 1); c.slots = SLOTS_FULL[l - 1]; }
else if (t === 'Occultiste') { c.cant = 2 + cb; c.n = K_WARL[l - 1]; c.mode = 'known'; c.pact = { n: PACT_N[l - 1], lvl: Math.min(5, Math.ceil(l / 2)) }; c.inv = INVOC[l - 1]; c.slots = []; for (var i = 1; i < c.pact.lvl; i++) c.slots.push(0); c.slots.push(c.pact.n); }
else if (t === 'Paladin') { c.n = l < 2 ? 0 : Math.max(1, m + Math.floor(l / 2)); c.slots = SLOTS_HALF[l - 1]; }
else if (t === 'Rôdeur') { c.n = K_RANG[l - 1]; c.mode = 'known'; c.slots = SLOTS_HALF[l - 1]; }
return c;
}
  var SUBSP = {"Druide (enfant de la mer)":{"Voie de la mer morte":[[2,["Cure Wounds"]],[10,["Hallow"]],[18,["Resurrection"]]],"Voie du maelström éternel":[[2,["Eldritch Blast"]]]},"Clerc":{"Vie":[[1,["Bless","Cure Wounds"]],[3,["Lesser Restoration","Spiritual Weapon"]],[5,["Beacon of Hope","Revivify"]],[7,["Death Ward","Guardian of Faith"]],[9,["Mass Cure Wounds","Raise Dead"]]],"Lumière":[[1,["Burning Hands","Faerie Fire"]],[3,["Flaming Sphere","Scorching Ray"]],[5,["Daylight","Fireball"]],[7,["Guardian of Faith","Wall of Fire"]],[9,["Flame Strike","Scrying"]]],"Nature":[[1,["Animal Friendship","Speak with Animals"]],[3,["Barkskin","Spike Growth"]],[5,["Plant Growth","Wind Wall"]],[7,["Dominate Beast","Grasping Vine"]],[9,["Insect Plague","Tree Stride"]]],"Savoir":[[1,["Command","Identify"]],[3,["Augury","Suggestion"]],[5,["Nondetection","Speak with Dead"]],[7,["Arcane Eye","Confusion"]],[9,["Legend Lore","Scrying"]]],"Tempête":[[1,["Fog Cloud","Thunderwave"]],[3,["Gust of Wind","Shatter"]],[5,["Call Lightning","Sleet Storm"]],[7,["Control Water","Ice Storm"]],[9,["Destructive Wave","Insect Plague"]]],"Duperie":[[1,["Charm Person","Disguise Self"]],[3,["Mirror Image","Pass without Trace"]],[5,["Blink","Dispel Magic"]],[7,["Dimension Door","Polymorph"]],[9,["Dominate Person","Modify Memory"]]],"Guerre":[[1,["Divine Favor","Shield of Faith"]],[3,["Magic Weapon","Spiritual Weapon"]],[5,["Crusader's Mantle","Spirit Guardians"]],[7,["Freedom of Movement","Stoneskin"]],[9,["Flame Strike","Hold Monster"]]],"Forge":[[1,["Identify","Searing Smite"]],[3,["Heat Metal","Magic Weapon"]],[5,["Elemental Weapon","Protection from Energy"]],[7,["Fabricate","Wall of Fire"]],[9,["Animate Objects","Creation"]]]},"Paladin":{"Serment de dévotion":[[3,["Protection from Evil and Good","Sanctuary"]],[5,["Lesser Restoration","Zone of Truth"]],[9,["Beacon of Hope","Dispel Magic"]],[13,["Freedom of Movement","Guardian of Faith"]],[17,["Commune","Flame Strike"]]],"Serment des anciens":[[3,["Ensnaring Strike","Speak with Animals"]],[5,["Misty Step","Moonbeam"]],[9,["Plant Growth","Protection from Energy"]],[13,["Ice Storm","Stoneskin"]],[17,["Commune with Nature","Tree Stride"]]],"Serment de vengeance":[[3,["Bane","Hunter's Mark"]],[5,["Hold Person","Misty Step"]],[9,["Haste","Protection from Energy"]],[13,["Banishment","Dimension Door"]],[17,["Hold Monster","Scrying"]]]},"Occultiste":{"L'Archifée":[[1,["Faerie Fire","Sleep"]],[3,["Calm Emotions","Phantasmal Force"]],[5,["Blink","Plant Growth"]],[7,["Dominate Beast","Greater Invisibility"]],[9,["Dominate Person","Seeming"]]],"Le Fiélon":[[1,["Burning Hands","Command"]],[3,["Blindness/Deafness","Scorching Ray"]],[5,["Fireball","Stinking Cloud"]],[7,["Fire Shield","Wall of Fire"]],[9,["Flame Strike","Hallow"]]],"Le Grand Ancien":[[1,["Dissonant Whispers","Tasha's Hideous Laughter"]],[3,["Detect Thoughts","Phantasmal Force"]],[5,["Clairvoyance","Sending"]],[7,["Dominate Beast","Evard's Black Tentacles"]],[9,["Dominate Person","Telekinesis"]]]}};
var ARC_LV = { 6: 11, 7: 13, 8: 15, 9: 17 };
function subSpells(cn, sub, lv) {
var dd = SUBSP[cn] && SUBSP[cn][sub], out = [];
if (!dd) return out;
dd.forEach(function (g) { if (lv >= g[0]) g[1].forEach(function (e) { var r = spByEn(e); if (r) out.push(r); }); });
return out;
}
function arcanumLines(lv) {
var out = [];
[6, 7, 8, 9].forEach(function (sl) {
if (lv < ARC_LV[sl]) return;
var pool = SP.filter(function (r) { return r.l === sl && r.cl && r.cl.indexOf('L') >= 0; });
pool.sort(function (a, b) { return ((a.o === 'Manuel du joueur' ? 0 : 10) + (a.dm || a.hd ? 0 : 3)) - ((b.o === 'Manuel du joueur' ? 0 : 10) + (b.dm || b.hd ? 0 : 3)) || a.n.localeCompare(b.n, 'fr'); });
if (pool.length) out.push('niv. ' + sl + ' : ' + pool[0].n);
});
return out;
}
var SPSEL = {};
function pickSpells(cls, code, cnt, maxL, cantrips) {
var okLvl = function (r) { return cantrips ? r.l === 0 : r.l >= 1 && r.l <= maxL; };
var so = SPSEL[cls.n];
if (so) return (cantrips ? so.c : so.s).map(spByEn).filter(function (r) { return r && okLvl(r); }).sort(function (a, b) { return a.l - b.l || a.n.localeCompare(b.n, 'fr'); });
var cur = [], names = {};
(cantrips ? cls.sc || [] : cls.ss || []).forEach(function (e) { var r = spByEn(e); if (r && okLvl(r) && !names[r.e]) { names[r.e] = 1; cur.push(r); } });
var pool = SP.filter(function (r) { return okLvl(r) && r.cl && r.cl.indexOf(code) >= 0 && !r.hb && !names[r.e]; });
function score(r) { return (r.o === 'Manuel du joueur' ? 0 : 10) + (r.dm || r.hd ? 0 : 3) + (r.at || r.sv ? 0 : 1); }
pool.sort(function (a, b) { return score(a) - score(b) || a.n.localeCompare(b.n, 'fr'); });
var ordered = cur.concat(pool), chosen = [];
if (cantrips) return ordered.slice(0, cnt);
var queues = {};
ordered.forEach(function (r) { (queues[r.l] = queues[r.l] || []).push(r); });
var lv = maxL, empty = 0;
while (chosen.length < cnt && empty < maxL) {
var q = queues[lv];
if (q && q.length) { chosen.push(q.shift()); empty = 0; } else empty++;
lv = lv <= 1 ? maxL : lv - 1;
}
return chosen.sort(function (a, b) { return a.l - b.l; });
}
function spellText(cls, lvl, sc, pb, noSlots, sub) {
var abm = mod10(sc[cls.cast.ab]), code = CLASS_CODE[cls.n], c = spellCounts(cls, lvl, abm), lines = [];
var maxL = noSlots && !c.pact ? (c.slots.length) : c.slots.length;
lines.push((cls.n) + ' : sorts (caractéristique ' + cls.cast.ab.toUpperCase() + ', DD ' + (8 + pb + abm) + ', attaque de sort ' + sgn(pb + abm) + ')');
if (noSlots && !c.pact) { /* emplacements communs ailleurs */ }
else if (c.pact) lines.push('Emplacements : ' + c.pact.n + ' de niveau ' + c.pact.lvl + ' (récupérés au repos court)' + ' · Manifestations : ' + c.inv);
else if (c.slots.length) lines.push('Emplacements : ' + c.slots.map(function (n, i) { return 'niv. ' + (i + 1) + ' ×' + n; }).join(' · '));
else lines.push('Pas encore d\'emplacements de sorts.');
if (c.cant) lines.push('Sorts mineurs (' + c.cant + ') : ' + pickSpells(cls, code, c.cant, 0, true).map(function (r) { return r.n; }).join(', '));
if (c.n && maxL) {
var list = pickSpells(cls, code, c.n, maxL, false), by = {};
list.forEach(function (r) { (by[r.l] = by[r.l] || []).push(r.n); });
lines.push((c.mode === 'known' ? 'Sorts connus (' : 'Sorts préparés (') + c.n + (SPSEL[cls.n] ? ' · ' + list.length + ' choisis' : list.length < c.n ? ', ' + list.length + ' proposés' : '') + ') :');
Object.keys(by).sort().forEach(function (k) { lines.push('Niveau ' + k + ' : ' + by[k].join(', ')); });
}
if (c.book) lines.push('Grimoire : ' + c.book + ' sorts au total (6 au niveau 1, +2 par niveau).');
var ss = subSpells(cls.n, sub, lvl);
if (ss.length) lines.push((cls.n === 'Druide (enfant de la mer)' ? 'Sorts de la voie (toujours connus, hors quota)' : cls.n === 'Clerc' ? 'Sorts de domaine (toujours préparés, hors quota)' : cls.n === 'Paladin' ? 'Sorts de serment (toujours préparés, hors quota)' : 'Liste étendue du patron (à choisir parmi les sorts connus)') + ' : ' + ss.map(function (r) { return r.n; }).join(', '));
if (cls.n === 'Occultiste') { var al = arcanumLines(lvl); if (al.length) lines.push('Arcanum mystique (1/repos long chacun) : ' + al.join(' · ')); }
return lines.join('\n');
}

var HALF_CAST = { 'Paladin': 1, 'Rôdeur': 1 };
var THIRD = [[], [], [2], [3], [3], [3], [4, 2], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1]];
function isThird(c) { return !!c && (c.n === 'Guerrier' || c.n === 'Roublard') && c.lv >= 3 && /Chevalier occulte|Escroc arcanique/.test(String(c.sub || '') + ' ' + String(c.sub2 || '')); }
var CAST_KNOWN = { 'Barde': 1, 'Clerc': 1, 'Druide': 1, 'Druide (enfant de la mer)': 1, 'Ensorceleur': 1, 'Magicien': 1, 'Occultiste': 1, 'Paladin': 1, 'Rôdeur': 1 };
function codeOfClass(n) { if (CLASS_CODE[n]) return CLASS_CODE[n]; for (var k in CLS) if (CLS[k] === n) return k; return ''; }
function spCasters(e) {
var out = [];
classesFromX(e && e.x).forEach(function (c) {
if (isThird(c)) { out.push({ n: c.n + ' (' + (c.sub || c.sub2) + ')', code: 'W', maxL: THIRD[c.lv - 1].length }); return; }
var cls = classByName(c.n);
if (!cls || !cls.cast) return;
var mx = 9;
if (CAST_KNOWN[c.n]) {
var sc = spellCounts(cls, c.lv, 0);
mx = sc.slots.length;
if (c.n === 'Occultiste') mx = c.lv >= 17 ? 9 : c.lv >= 15 ? 8 : c.lv >= 13 ? 7 : c.lv >= 11 ? 6 : sc.pact.lvl;
}
out.push({ n: c.n, code: codeOfClass(c.n), maxL: mx });
});
return out;
}
/* Tous les personnages peuvent lancer des sorts : la liste de chacun est celle de sa fiche, que le MJ complète ou réduit (x.spx : add = sorts accordés, del = sorts retirés).
Utilisations : champ vide = automatique (emplacements, ou 1 par repos long pour qui n'a pas d'emplacements), 0 = illimité, N = N par repos. */
function spX(e) { var x = e && e.x && e.x.spx; return { add: Array.isArray(x && x.add) ? x.add : [], del: Array.isArray(x && x.del) ? x.del : [] }; }
function spGrant(e, r) { var a = spX(e).add, i; for (i = 0; i < a.length; i++) if (a[i] && a[i].e === r.e) return a[i]; return null; }
/* Sorts d'une fiche : on ne lit que les lignes de sorts (« Sorts… », « Niveau N : … ») et, à défaut, tout sauf l'équipement et les attaques.
Un nom ne compte que comme mot entier, et un nom plus long (« Bouclier de la foi ») n'attribue pas le plus court (« Bouclier »).
Évite qu'un Guerrier « avec une épée et un bouclier » soit pris pour un lanceur du sort Bouclier. */
var spOwnMemo = { k: '', v: null };
function spOwned(notes) {
notes = String(notes || '');
if (spOwnMemo.k === notes && spOwnMemo.v) return spOwnMemo.v;
var lines = notes.split('\n'), SL = /^\s*(sorts?\b|niveau\s*\d|tours?\b|grimoire|cantrips?)/i, sl = lines.filter(function (l) { return SL.test(l); });
var use = sl.length ? sl : lines.filter(function (l) { return !/^\s*([ée]quipement|vitesse|armure)/i.test(l) && !/[+−-]\s*\d+\s*\(/.test(l); });
var txt = ' ' + fold(use.join('\n')) + ' ', own = {}, order = SP.slice().sort(function (a, b) { return b.n.length - a.n.length; });
var W = 'a-z0-9';
order.forEach(function (r) {
var nm = fold(r.n), i = 0, hit = false;
while ((i = txt.indexOf(nm, i)) >= 0) {
var pre = txt.charAt(i - 1), post = txt.charAt(i + nm.length);
if (!/[a-z0-9]/.test(pre) && !/[a-z0-9]/.test(post)) { hit = true; txt = txt.slice(0, i) + new Array(nm.length + 1).join('#') + txt.slice(i + nm.length); }
i += nm.length;
}
if (hit) own[r.e] = 1;
});
spOwnMemo = { k: notes, v: own };
return own;
}
function spInNotes(e, r) { return !!spOwned(e && e.notes)[r.e]; }
function spHas(e, r) { if (!e || !r) return false; if (spX(e).del.indexOf(r.e) >= 0) return false; return !!spGrant(e, r) || spInNotes(e, r); }
function spAccess(e, r) { return !e || !r || spHas(e, r) ? '' : r.n + ' n\'est pas dans la liste de sorts de ce personnage.'; }

var SPKO = {}, SPKP = {}, SPK_N = 40, PKSOFT = '';
function spkId(ctx, r) { return 'spkf-' + String(ctx).replace(/[^\w-]/g, '_') + '-' + r.ix; }
function spkFull(r) {
var comp = String(r.c || '').split(',').join(', ') + (r.m ? ' (' + r.m + ')' : '');
var h = '<dl class="spk-meta"><div><dt>Incantation</dt><dd>' + esc(r.t || '') + '</dd></div><div><dt>Portée</dt><dd>' + esc(r.r || '') + '</dd></div>' +
'<div><dt>Composantes</dt><dd>' + esc(comp) + '</dd></div><div><dt>Durée</dt><dd>' + esc(r.d || '') + (r.k ? ' (concentration)' : '') + '</dd></div></dl>';
h += '<p class="spk-x">' + esc(r.x || '') + '</p>';
if (r.h) { var m = String(r.h).match(/^([^\n]*)\n+([\s\S]*)$/); h += '<p class="spk-x spk-up"><b>' + esc(m ? m[1] : 'Aux niveaux supérieurs.') + '</b> ' + esc(m ? m[2] : r.h) + '</p>'; }
return h;
}
function spkRow(r, o) {
var id = spkId(o.ctx, r), op = !!SPKO[id], ro = o.on == null, lvT = r.l ? 'Niveau ' + r.l : 'Tour de magie';
var scn = r.s ? r.s.charAt(0).toUpperCase() + r.s.slice(1) : '';
var chips = spChips(r).replace(/<\/span>$/, (r.k ? '<span class="fx2">Concentration</span>' : '') + (r.q ? '<span class="fx2">Rituel</span>' : '') + '</span>');
var body = spTile(r) + '<span class="spr-t"><b>' + esc(r.n) + '</b><span class="spk-lv">' + esc(lvT + (scn ? ' · ' + scn : '')) + '</span>' + chips + '<span class="spr-d">' + esc(spBlurb(r)) + '</span></span>';
var main = ro ? '<div class="spk-main">' + body + '</div>' :
'<button type="button" class="spk-pick' + (o.on ? ' on' : '') + '" ' + o.pick + (o.act ? '' : ' aria-pressed="' + !!o.on + '"') + ' aria-label="' + esc((o.act ? (o.off1 || 'Ajouter').replace(/^\W+/, '') + ' ' : '') + r.n + ', ' + lvT.toLowerCase()) + '">' + body + '</button>' +
'<span class="spk-ck" data-spkck="1" aria-hidden="true" data-on="' + esc(o.on1 || '✓ Choisi') + '" data-off="' + esc(o.off1 || '+ Choisir') + '"></span>';
var tools = '<span class="spk-tools"><button type="button" class="btn sm spk-rd" data-spkrd="' + id + '" aria-expanded="' + op + '" aria-controls="' + id + '" aria-label="' + esc((op ? 'Réduire ' : 'Lire ') + r.n) + '">' + (op ? 'Réduire' : 'Lire') + '</button>' +
'<button type="button" class="btn sm spk-zo" data-spkzo="' + r.ix + '" aria-label="Aperçu de la carte ' + esc(r.n) + '" title="Aperçu de la carte">👁 Aperçu</button></span>';
return '<div class="spk-li' + (o.on ? ' on' : '') + '" data-spkr="' + r.ix + '" style="--sc:' + (SPCOL[r.s] || '#7C46B8') + '">' + main + tools +
'<div class="spk-full" id="' + id + '"' + (op ? '' : ' hidden') + '>' + (op ? spkFull(r) : '') + '</div></div>';
}
function spkFill(host, pool, isOn, mk, empty, slot, key) {
var k0 = SPKP[slot], n0 = k0 && k0.key === key ? k0.n : SPK_N;
SPKP[slot] = { key: key, n: n0 };
host.__spk = { pool: pool, isOn: isOn, mk: mk, n: 0, slot: slot };
host.innerHTML = pool.length ? '' : empty;
if (pool.length) spkMore(host, n0);
}
function spkMore(host, k) {
var s = host.__spk;
if (!s) return null;
var old = host.querySelector('.spk-more');
if (old) old.parentNode.removeChild(old);
var a = s.n, end = Math.min(s.pool.length, s.n + k), h = '';
for (var i = a; i < end; i++) h += s.mk(s.pool[i], !!s.isOn(s.pool[i]));
s.n = end;
if (SPKP[s.slot]) SPKP[s.slot].n = Math.max(SPK_N, end);
if (end < s.pool.length) h += '<button type="button" class="btn sm spk-more" data-spkmore="1">Afficher plus (' + Math.min(SPK_N, s.pool.length - end) + ' de plus, ' + (s.pool.length - end) + ' restant' + (s.pool.length - end > 1 ? 's' : '') + ')</button>';
host.insertAdjacentHTML('beforeend', h);
return host.querySelectorAll('[data-spkr]')[a] || null;
}
function spkSync(host, isOn) {
if (!host) return;
if (host.__spk) host.__spk.isOn = isOn;
Array.prototype.forEach.call(host.querySelectorAll('[data-spkr]'), function (li) {
var r = spById(int(li.getAttribute('data-spkr'), -1)), b = li.querySelector('.spk-pick');
if (!r || !b) return;
var on = !!isOn(r);
li.classList.toggle('on', on); b.classList.toggle('on', on);
if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(on));
});
}
document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.hasAttribute && d.hasAttribute('data-spkwz')) SPKO.wz = d.open ? 1 : 0; }, true);
function spkProposed(txt, ctx) {
var own = spOwned(txt), list = SP.filter(function (r) { return own[r.e]; }).sort(function (a, b) { return a.l - b.l || a.n.localeCompare(b.n, 'fr'); });
return list.length ? '<div class="spk-list spk-ro">' + list.map(function (r) { return spkRow(r, { ctx: ctx, on: null }); }).join('') + '</div>' : '';
}
document.addEventListener('click', function (ev) {
var t = ev.target;
if (!t || !t.closest) return;
var rd = t.closest('[data-spkrd]'), mo = t.closest('[data-spkmore]'), zo = t.closest('[data-spkzo]'), ck = t.closest('[data-spkck]');
if (ck) { var pb = ck.parentNode && ck.parentNode.querySelector('.spk-pick'); if (pb) pb.click(); return; }
if (rd) {
ev.preventDefault();
var id = rd.getAttribute('data-spkrd'), f = document.getElementById(id), li = rd.closest('[data-spkr]'), r = li ? spById(int(li.getAttribute('data-spkr'), -1)) : null;
if (!f || !r) return;
var op = f.hidden;
if (op && !f.innerHTML) f.innerHTML = spkFull(r);
f.hidden = !op; SPKO[id] = op ? 1 : 0;
rd.setAttribute('aria-expanded', String(op)); rd.textContent = op ? 'Réduire' : 'Lire'; rd.setAttribute('aria-label', (op ? 'Réduire ' : 'Lire ') + r.n);
return;
}
if (mo) {
ev.preventDefault();
var nx = spkMore(mo.parentNode, SPK_N), nb = nx && nx.querySelector('button');
if (nb) { try { nb.focus(); } catch (er) { /* ignoré */ } }
return;
}
if (zo) {
ev.preventDefault();
var ix = int(zo.getAttribute('data-spkzo'), -1), z0;
pzOpen(ix, false);
z0 = $('pcZoom');
if (z0 && !z0.hidden) {
Array.prototype.forEach.call(z0.querySelectorAll('[data-psp], .pz-slot'), function (x) { x.parentNode.removeChild(x); });
var cz = z0.querySelector('[data-pzclose]'); if (cz) { try { cz.focus(); } catch (er) { /* ignoré */ } }
}
}
});

var SPK = { c: { cls: '', q: '', lv: -1 }, pv: { cls: '', q: '', lv: -1 } };
function pkHost(p) { return '<details class="sppk" open data-pfx="' + p + '"><summary>Choisir les sorts (toutes les listes)</summary><div class="sppb"></div></details>'; }
function pkCtx(p) {
var sc = p === 'c' ? pjScores() : pvScores(), list = mcInfo(p === 'c' ? 'cf-mc' : 'pve-mc', sc);
return { sc: sc, entries: mcEntries(list).filter(function (e) { return e.cls.cast && CLASS_CODE[e.cls.n]; }) };
}
function pkRegen(p) { PKSOFT = p; try { if (p === 'c') { cAuto.sorts = true; pjAuto(false); } else { pvAutoF.sorts = true; pvAuto(false); } } finally { PKSOFT = ''; } }
function pkRefresh(p) { var d = document.querySelector('.sppk[data-pfx=' + p + ']'); if (d && d.open) { if (PKSOFT === p && pkSoft(p)) return; pkRender(p); } }
function pkCnt(sel, c) {
var parts = [], maxL = c.slots.length;
if (c.cant) parts.push('<span class="' + (sel.c.length > c.cant ? 'bad' : '') + '">Sorts mineurs : ' + sel.c.length + ' / ' + c.cant + '</span>');
if (c.n) parts.push('<span class="' + (sel.s.length > c.n ? 'bad' : '') + '">' + (c.mode === 'known' ? 'Sorts connus' : 'Sorts préparés') + ' : ' + sel.s.length + ' / ' + c.n + '</span>');
if (c.book) parts.push('<span>Grimoire : ' + c.book + ' sorts à recopier</span>');
return '<div class="cnt2" aria-live="polite">' + parts.join('') + '<span class="muted">Niveau de sort max : ' + (maxL || 'aucun') + '</span></div>';
}
function pkSoft(p) {
var box = document.querySelector('.sppk[data-pfx=' + p + ']'), host = box && box.querySelector('.sppl'), cnt = box && box.querySelector('.cnt2'), st = SPK[p], X = pkCtx(p);
if (!host || !cnt || !host.__spk) return false;
var cur = X.entries.filter(function (e) { return e.cls.n === st.cls; })[0];
if (!cur) return false;
var code = CLASS_CODE[cur.cls.n], c = spellCounts(cur.cls, cur.lv, mod10(X.sc[cur.cls.cast.ab])), sel = pkSel(p, cur, code, c.slots.length, c);
cnt.outerHTML = pkCnt(sel, c);
spkSync(host, function (r) { return (r.l === 0 ? sel.c : sel.s).indexOf(r.e) >= 0; });
return true;
}
function pkSel(p, cur, code, maxL, c) {
if (SPSEL[cur.cls.n]) return SPSEL[cur.cls.n];
var txt = pkTextEl(p).value.replace(XL, ''), toks = txt.split(/[,\n:;]/).map(function (t) { return fold(t.trim()); }), so = { c: [], s: [] };
SP.forEach(function (r) {
if (!(r.cl && r.cl.indexOf(code) >= 0 && r.l <= maxL && hbOk(r, cur.sub2)) || toks.indexOf(fold(r.n)) < 0) return;
(r.l === 0 ? so.c : so.s).push(r.e);
});
if (!so.c.length && !so.s.length) {
so.c = pickSpells(cur.cls, code, c.cant, 0, true).map(function (r) { return r.e; });
so.s = maxL ? pickSpells(cur.cls, code, c.n, maxL, false).map(function (r) { return r.e; }) : [];
}
return so;
}
function pkRender(p) {
var host0 = document.querySelector('.sppk[data-pfx=' + p + '] .sppb');
if (host0) host0.__spx = 1;
var host = document.querySelector('.sppk[data-pfx=' + p + '] .sppb');
if (!host) return;
var X = pkCtx(p), st = SPK[p];
if (!X.entries.length) { host.innerHTML = spxHTML(p, true).replace('<details class="spxf"', '<details class="spxf" data-only="1"'); spxList(p); return; }
var cur = X.entries.filter(function (e) { return e.cls.n === st.cls; })[0] || X.entries[0];
st.cls = cur.cls.n;
var code = CLASS_CODE[cur.cls.n], abm = mod10(X.sc[cur.cls.cast.ab]), c = spellCounts(cur.cls, cur.lv, abm), maxL = c.slots.length;
var sel = pkSel(p, cur, code, maxL, c), h2 = '';
if (X.entries.length > 1) h2 += '<label class="rowf">Classe <select data-spcl>' + X.entries.map(function (e) { return '<option' + (e.cls.n === st.cls ? ' selected' : '') + '>' + esc(e.cls.n) + '</option>'; }).join('') + '</select></label>';
h2 += pkCnt(sel, c);
h2 += '<div class="chips"><button type="button" class="chip' + (st.lv < 0 ? ' on' : '') + '" data-splv="-1">Tous</button>';
for (var i = 0; i <= maxL; i++) h2 += '<button type="button" class="chip' + (st.lv === i ? ' on' : '') + '" data-splv="' + i + '">' + (i === 0 ? 'Tours' : 'Niv. ' + i) + '</button>';
h2 += '</div><input type="search" data-spq placeholder="Chercher un sort" value="' + esc(st.q) + '" aria-label="Chercher un sort"><div class="sppl spk-list"></div>';
host.innerHTML = h2 + spxHTML(p, false);
pkList(p); spxList(p);
}

var XL = /^Sorts supplémentaires ?:.*$/m, SPX = { c: { q: '', lv: -1 }, pv: { q: '', lv: -1 } };
function spxNames(txt) { var m = XL.exec(txt || ''); return m ? m[0].replace(/^[^:]*:/, '').split(',').map(function (t) { return t.trim(); }).filter(Boolean) : []; }
function spxWrite(txt, names) {
var base = String(txt || '').replace(XL, '').replace(/\n{2,}/g, '\n').replace(/^\n+|\n+$/g, '');
return names.length ? (base ? base + '\n' : '') + 'Sorts supplémentaires : ' + names.join(', ') : base;
}
function spxKeep(oldTxt, newTxt) { var n = spxNames(oldTxt); return n.length ? spxWrite(newTxt, n) : newTxt; }
function spxHTML(p, open) {
var st = SPX[p], names = spxNames(pkTextEl(p) ? pkTextEl(p).value : ''), lv = '<div class="chips"><button type="button" class="chip' + (st.lv < 0 ? ' on' : '') + '" data-spxlv="-1">Tous</button>';
for (var i = 0; i <= 9; i++) lv += '<button type="button" class="chip' + (st.lv === i ? ' on' : '') + '" data-spxlv="' + i + '">' + (i === 0 ? 'Tours' : 'Niv. ' + i) + '</button>';
return '<details class="spxf" data-pfx="' + p + '"' + (open ? ' open' : '') + '><summary>' + (open ? 'Choisir les sorts' : 'Autres sorts, d\'une autre liste') + (names.length ? ' (' + names.length + ' ajouté' + (names.length > 1 ? 's' : '') + ')' : '') + '</summary>' +
'<p class="hint">Tous les personnages peuvent lancer des sorts : prends n\'importe quel sort du grimoire. Un personnage sans emplacements les lance 1 fois par repos long (le MJ peut changer ça sur sa fiche).</p>' + lv +
'<input type="search" data-spxq placeholder="Chercher un sort" value="' + esc(st.q) + '" aria-label="Chercher un sort"><div class="spxl sppl spk-list"></div></details>';
}
function spxSoft(p) {
var host = document.querySelector('.spxf[data-pfx=' + p + '] .spxl'), el = pkTextEl(p);
if (!host || !host.__spk || !el || !host.querySelector('[data-spkr]')) return false;
var names = spxNames(el.value).map(fold);
spkSync(host, function (r) { return names.indexOf(fold(r.n)) >= 0; });
return true;
}
function spxList(p) {
var host = document.querySelector('.spxf[data-pfx=' + p + '] .spxl');
if (!host) return;
var st = SPX[p], q = fold(st.q.trim()), names = spxNames(pkTextEl(p).value).map(fold);
var pool = SP.filter(function (r) { return (st.lv < 0 || r.l === st.lv) && (!q || fold(r.n + ' ' + r.e).indexOf(q) >= 0); }).sort(function (a, b) { return a.l - b.l || a.n.localeCompare(b.n, 'fr'); });
if (st.lv < 0 && !q) { host.innerHTML = '<span class="hint">Choisis un niveau ou tape un nom pour voir les sorts.</span>'; return; }
spkFill(host, pool, function (r) { return names.indexOf(fold(r.n)) >= 0; }, function (r, on) {
return spkRow(r, { ctx: p + '-x', on: on, pick: 'data-spxk="' + r.ix + '"' });
}, '<span class="hint">Aucun sort.</span>', p + 'x', st.lv + '|' + q);
}
document.addEventListener('click', function (e) {
var d = e.target.closest && e.target.closest('.spxf');
if (!d) return;
var p = d.dataset.pfx, st = SPX[p], b = e.target.closest('[data-spxk]'), lv = e.target.closest('[data-spxlv]');
if (b) {
var r = SP[int(b.dataset.spxk, -1)], el = pkTextEl(p);
if (!r || !el) return;
var names = spxNames(el.value), i = names.map(fold).indexOf(fold(r.n));
if (i >= 0) names.splice(i, 1); else names.push(r.n);
el.value = spxWrite(el.value, names);
if (p === 'c') cAuto.sorts = false; else pvAutoF.sorts = false;
d.querySelector('summary').textContent = (d.hasAttribute('data-only') ? 'Choisir les sorts' : 'Autres sorts, d\'une autre liste') + (names.length ? ' (' + names.length + ' ajouté' + (names.length > 1 ? 's' : '') + ')' : '');
if (!spxSoft(p)) spxList(p);
} else if (lv) {
st.lv = int(lv.dataset.spxlv, -1);
Array.prototype.forEach.call(d.querySelectorAll('[data-spxlv]'), function (x) { x.classList.toggle('on', int(x.dataset.spxlv, -1) === st.lv); });
spxList(p);
}
});
document.addEventListener('input', function (e) {
if (!e.target.matches || !e.target.matches('[data-spxq]')) return;
var p = e.target.closest('.spxf').dataset.pfx;
SPX[p].q = e.target.value; spxList(p);
});
document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.classList && d.classList.contains('spxf') && d.open) spxList(d.dataset.pfx); }, true);

function pkTextEl(p) { return $(p === 'c' ? 'cf-sorts' : 'pvesp'); }
function pkList(p) {
var host = document.querySelector('.sppk[data-pfx=' + p + '] .sppl'), st = SPK[p], X = pkCtx(p);
if (!host) return;
var cur = X.entries.filter(function (e) { return e.cls.n === st.cls; })[0];
if (!cur) return;
var code = CLASS_CODE[cur.cls.n], maxL = spellCounts(cur.cls, cur.lv, mod10(X.sc[cur.cls.cast.ab])).slots.length, sel;
var cc2 = spellCounts(cur.cls, cur.lv, mod10(X.sc[cur.cls.cast.ab]));
sel = pkSel(p, cur, code, maxL, cc2);
var q = fold(st.q.trim()), top = host.scrollTop;
var pool = SP.filter(function (r) {
return r.cl && r.cl.indexOf(code) >= 0 && hbOk(r, cur.sub2) && r.l <= maxL && (st.lv < 0 || r.l === st.lv) && (!q || fold(r.n + ' ' + r.e).indexOf(q) >= 0);
}).sort(function (a, b) { return a.l - b.l || a.n.localeCompare(b.n, 'fr'); });
spkFill(host, pool, function (r) { return (r.l === 0 ? sel.c : sel.s).indexOf(r.e) >= 0; }, function (r, on) {
return spkRow(r, { ctx: p + '-k', on: on, pick: 'data-spk="' + r.ix + '"' });
}, '<span class="hint">Aucun sort.</span>', p + 'k', code + '|' + st.lv + '|' + q);
host.scrollTop = top;
}
document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.classList && d.classList.contains('sppk') && d.open) pkRender(d.dataset.pfx); }, true);
document.addEventListener('click', function (e) {
var d = e.target.closest && e.target.closest('.sppk');
if (!d) return;
var p = d.dataset.pfx, st = SPK[p], b = e.target.closest('[data-spk]');
if (b) {
var r = SP[int(b.dataset.spk, -1)], X = pkCtx(p), cur = X.entries.filter(function (e) { return e.cls.n === st.cls; })[0];
if (!r || !cur) return;
var code = CLASS_CODE[cur.cls.n], cc = spellCounts(cur.cls, cur.lv, mod10(X.sc[cur.cls.cast.ab])), sel = pkSel(p, cur, code, cc.slots.length, cc);
SPSEL[cur.cls.n] = sel;
var arr = r.l === 0 ? sel.c : sel.s, i = arr.indexOf(r.e);
if (i >= 0) arr.splice(i, 1); else arr.push(r.e);
pkRegen(p);
return;
}
var lv = e.target.closest('[data-splv]');
if (lv) { st.lv = int(lv.dataset.splv, -1); pkRender(p); }
});
document.addEventListener('input', function (e) {
if (!e.target.matches || !e.target.matches('[data-spq]')) return;
var p = e.target.closest('.sppk').dataset.pfx;
SPK[p].q = e.target.value; pkList(p);
});
document.addEventListener('change', function (e) {
if (!e.target.matches || !e.target.matches('[data-spcl]')) return;
var p = e.target.closest('.sppk').dataset.pfx;
SPK[p].cls = e.target.value; pkRender(p);
});
function spellTextMulti(entries, sc, pb) {
var cas = entries.filter(function (e) { return e.cls.cast; });
if (!cas.length) return '';
var shared = cas.filter(function (e) { return e.cls.n !== 'Occultiste'; });
if (cas.length === 1) { var u = cas[0], t = spellText(u.cls, u.lv, sc, pb, false, u.sub); return t.replace(/^[^\n]*? : sorts/, 'Sorts'); }
var cl = 0;
shared.forEach(function (e) { cl += HALF_CAST[e.cls.n] ? Math.floor(e.lv / 2) : e.lv; });
var lines = [];
if (shared.length > 1 && cl > 0) lines.push('Emplacements communs (multiclasse, niveau de lanceur ' + cl + ') : ' + SLOTS_FULL[Math.min(20, cl) - 1].map(function (n, i) { return 'niv. ' + (i + 1) + ' ×' + n; }).join(' · '));
cas.forEach(function (e) { lines.push(spellText(e.cls, e.lv, sc, pb, shared.length > 1 && e.cls.n !== 'Occultiste', e.sub)); });
return lines.join('\n');
}

function setView(v) {
view = v;
$('viewCombat').hidden = v !== 'combat';
$('viewCreate').hidden = v !== 'create';
$('viewCamp').hidden = v !== 'camp';
$('viewRules').hidden = v !== 'rules';
$('viewProg').hidden = v !== 'prog';
$('tabRules').setAttribute('aria-pressed', v === 'rules' ? 'true' : 'false');
$('tabProg').setAttribute('aria-pressed', v === 'prog' ? 'true' : 'false');
document.querySelector('.turnctl').hidden = v !== 'combat';
$('tabCombat').setAttribute('aria-pressed', v === 'combat' ? 'true' : 'false');
$('tabCreate').setAttribute('aria-pressed', v === 'create' ? 'true' : 'false');
$('tabCamp').setAttribute('aria-pressed', v === 'camp' ? 'true' : 'false');
hideTip();
if (v === 'camp') cpRender();
if (v === 'rules') rlMount('m');
if (v === 'prog' && !$('clp_m')) clpMount('m');
if (v === 'create') renderHub();
window.scrollTo(0, 0);
}
function renderHub() {
$('hub').innerHTML = CT_ORDER.map(function (k) {
return '<button type="button" class="typecard" data-ctype="' + k + '" aria-pressed="' + (cform && cform.type === k) + '"><b>' + CT[k].label + '</b><span>' + esc(CT[k].desc) + '</span></button>';
}).join('');
renderCreateList();
}
function goCreate(type, entry) {
setView('create');
startForm(type, entry || null);
}
function entryType(e) { return e.ct && CT[e.ct] ? e.ct : campOf(e); }
function editEntry(e) { goCreate(entryType(e), e); }
function legacyValues(type, e) {
var atk = parseAtk(e.notes), rest = [];
String(e.notes || '').split('\n').forEach(function (l) { if (l.trim() && !parseAtk(l).length) rest.push(l); });
return { name: e.name, ac: e.ac, hp: e.hp, b: e.b, type: e.type, z: e.z, fp: e.fp, abil: rest.join('\n'), atk: atk.map(function (a) { return { n: a.n, b: a.b, d: a.dmg[0] ? a.dmg[0].d : '', t: a.dmg[0] ? a.dmg[0].t : '' }; }) };
}
function startForm(type, entry) {
var v = {};
if (entry) {
if (type === 'item') v = JSON.parse(JSON.stringify(entry));
else v = entry.x ? JSON.parse(JSON.stringify(entry.x)) : legacyValues(type, entry);
v.name = entry.name;
if (type !== 'item') { v.ac = entry.ac; v.hp = entry.hp; v.b = entry.b; v.tags = (entry.tags || []).slice(); }
}
cform = { type: type, id: entry ? entry.id : null, v: v, base: entry && type !== 'item' ? JSON.parse(JSON.stringify(entry)) : null };
cImg = entry ? entry.img : '';
cBTouched = !!entry;
SPSEL = {};
cAuto = { hp: !entry, ac: !entry, b: !entry, atk: !entry, sorts: !entry, traits: !entry };
cMsg = '';
renderHub();
renderCreateForm();
cRace = isCh(type) ? raceByName(v.race) : null;
if (isCh(type)) mcInfo('cf-mc', pjScores());
$('cform').scrollIntoView({ block: 'nearest' });
var n = $('cf-name'); if (n) n.focus();
}
function atkRow(a) {
a = a || { n: '', b: 4, d: '', t: '' };
return '<div class="atkrow"><input class="a-n" type="text" placeholder="Nom (Griffe)" value="' + esc(a.n) + '" aria-label="Nom de l\'attaque"><input class="a-b" type="number" inputmode="numeric" value="' + a.b + '" aria-label="Bonus pour toucher">' +
'<input class="a-d" type="text" placeholder="1d6+3" value="' + esc(a.d) + '" aria-label="Dés de dégâts"><select class="a-t" aria-label="Type de dégâts">' +
DMG_TYPES.map(function (t) { return '<option value="' + t + '"' + (a.t === t ? ' selected' : '') + '>' + (t || 'type') + '</option>'; }).join('') + '</select>' +
'<button type="button" class="btn sm" data-cf="delatk" aria-label="Retirer l\'attaque">×</button></div>';
}
function fHTML(f, v) {
var id = 'cf-' + f.k, val = v[f.k] != null ? v[f.k] : (f.def != null ? f.def : ''), w = f.w ? ' class="wide"' : '';
if (f.t === 'text') return '<label' + w + ' for="' + id + '">' + esc(f.l) + '<input id="' + id + '" type="text" value="' + esc(val) + '" placeholder="' + esc(f.ph || '') + '"></label>';
if (f.t === 'num') return '<label' + w + ' for="' + id + '">' + esc(f.l) + '<input id="' + id + '" type="number" inputmode="numeric" value="' + esc(val) + '"></label>';
if (f.t === 'area') return '<label' + w + ' for="' + id + '">' + esc(f.l) + '<textarea id="' + id + '" rows="4">' + esc(val) + '</textarea></label>';
if (f.t === 'chk') return '<label class="wide check" for="' + id + '"><input id="' + id + '" type="checkbox"' + (val ? ' checked' : '') + '> ' + esc(f.l) + '</label>';
if (f.t === 'sheet') return shsCreatorHTML(v.sheet);
if (f.t === 'mc') return mcBlockHTML(classesFromX(v), 'cf-mc');
if (f.t === 'man') return manHTML(v.man, 'cf-man');
if (f.t === 'tags') {
var DR = { pj: 'PJ', pnj: 'PNJ', mj: 'Monstre', an: 'Animal' }, cur = cleanTags(v.tags), role = roleOfTags(cur) || DR[cform.type] || 'Monstre';
var avail = allTagNames();
cur.forEach(function (t) { if (ROLE_TAGS.indexOf(t) < 0 && avail.indexOf(t) < 0) avail.push(t); });
return '<div class="wide cbox" id="cf-tags"><h3>Tags</h3><p class="hint">Le rôle est obligatoire : « PJ » rend le personnage sélectionnable et modifiable par les joueuses, les autres rôles sont modifiables par toi seul.</p>' +
'<div class="roles" role="radiogroup" aria-label="Rôle">' + ROLE_TAGS.map(function (r) { return '<label><input type="radio" name="cf-role" value="' + r + '"' + (r === role ? ' checked' : '') + '> ' + r + '</label>'; }).join('') + '</div>' +
'<p class="hint" id="cf-rolehint">' + esc(ROLE_HINT[role]) + '</p>' +
'<div class="chips" id="cf-tagchips" role="group" aria-label="Autres tags">' + avail.map(function (t) { var on = cur.indexOf(t) >= 0; return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-tg="chip" data-tag="' + esc(t) + '" aria-pressed="' + on + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
'<div class="rowf" style="display:flex;gap:8px;margin-top:6px"><input type="text" id="cf-tagnew" maxlength="24" placeholder="Créer un tag (Entrée pour ajouter)" aria-label="Nouveau tag" style="flex:1;min-width:0"><button type="button" class="btn sm" data-tg="add">Ajouter</button></div></div>';
}
if (f.t === 'sel' && (f.o === 'RACES' || f.o === 'CLASSES')) {
var cur = String(val), known = false, body = '<option value="">— Choisir —</option>';
if (f.o === 'RACES') RACES.forEach(function (g) {
body += '<optgroup label="' + esc(g.g) + '">' + g.o.map(function (r) { if (r.n === cur) known = true; return '<option value="' + esc(r.n) + '"' + (r.n === cur ? ' selected' : '') + '>' + esc(r.n) + '</option>'; }).join('') + '</optgroup>';
});
else CLASSES.forEach(function (c) { if (c.n === cur) known = true; body += '<option value="' + esc(c.n) + '"' + (c.n === cur ? ' selected' : '') + '>' + esc(c.n) + '</option>'; });
if (cur && !known) body += '<option value="' + esc(cur) + '" selected>' + esc(cur) + '</option>';
return '<label' + w + ' for="' + id + '">' + esc(f.l) + '<select id="' + id + '">' + body + '</select></label>';
}
if (f.t === 'sel') {
var o = f.o === 'TYPES' ? sel(bTypes) : f.o;
return '<label' + w + ' for="' + id + '">' + esc(f.l) + '<select id="' + id + '">' + o.map(function (x) { var cur = val !== '' ? val : (f.o === 'TYPES' ? 'Monstruosité' : o[0][0]); return '<option value="' + esc(x[0]) + '"' + (x[0] === cur ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select></label>';
}
if (f.t === 'ab') {
var ab = v.ab || {};
return '<div class="wide cbox"><h3>Caractéristiques</h3><div class="abgrid">' + ABIL.map(function (a) {
return '<label for="cf-ab-' + a[0] + '">' + a[1] + '<input id="cf-ab-' + a[0] + '" type="number" inputmode="numeric" value="' + int(ab[a[0]], 10) + '"></label>';
}).join('') + '</div></div>';
}
if (f.t === 'atk') {
var atk = v.atk && v.atk.length ? v.atk : [];
return '<div class="wide cbox"><h3>Attaques</h3><p class="hint">Elles apparaîtront dans le menu « Actions » du combat, avec le jet pour toucher puis les dégâts.</p><div id="atklist">' + atk.map(atkRow).join('') + '</div><button type="button" class="btn sm" data-cf="addatk">+ Ajouter une attaque</button></div>';
}
if (f.t === 'img') return '<div class="wide imgrow"><span class="avatar lg" id="cimgprev"></span><div class="imgctl"><label for="cf-img">Image (depuis ton appareil)</label><input id="cf-img" type="file" accept="image/*"><button class="btn sm" type="button" data-cf="clearimg">Retirer l\'image</button></div></div>';
return '';
}
function renderCImg() {
var el = $('cimgprev');
if (!el) return;
var nm = $('cf-name') ? $('cf-name').value : '?';
el.className = 'avatar lg ' + (cform && cform.type === 'pj' ? 'pj' : 'mj');
el.innerHTML = cImg ? '<img alt="" src="' + cImg + '">' : '<span class="ph">' + esc(initials(nm || '?')) + '</span>';
}
function renderCreateForm() {
var f = $('cform');
if (!cform) { f.hidden = true; f.innerHTML = ''; return; }
var T = cform.type;
f.hidden = false;
f.innerHTML = '<h2>' + (cform.id ? 'Modifier : ' + esc(cform.v.name || '') : 'Nouveau ' + (T === 'an' ? 'animal' : CT[T].label.toLowerCase())) + '</h2>' +
'<div class="cgrid">' + SCHEMA[T].map(function (x) { return fHTML(x, cform.v); }).join('') + '</div>' +
(cMsg ? '<p class="hint" role="status">' + esc(cMsg) + '</p>' : '') +
'<div class="formbtns"><button type="button" class="btn primary" data-cf="save">Enregistrer</button>' +
(isCh(T) ? '<button type="button" class="btn" data-cf="reapply" title="Recalcule PV, CA, attaques, équipement et sorts">Réappliquer race et classe</button>' : '') + (T !== 'item' ? '<button type="button" class="btn" data-cf="saveadd">Enregistrer et ajouter au combat</button>' : '') +
'<button type="button" class="btn" data-cfl="cancel">' + (cform.id ? 'Annuler' : 'Fermer') + '</button></div>';
renderCImg();
if (isCh(T) && $('cf-sorts')) $('cf-sorts').closest('label').insertAdjacentHTML('afterend', pkHost('c')); pkRender('c');
}
function readCreate() {
var v = {};
SCHEMA[cform.type].forEach(function (f) {
var el = $('cf-' + f.k);
if (f.t === 'num') v[f.k] = int(el.value, f.def || 0);
else if (f.t === 'chk') v[f.k] = el.checked;
else if (f.t === 'tags') { var rd = document.querySelector('#cf-tags input[name=cf-role]:checked'); v.tags = [rd ? rd.value : 'Monstre'].concat(Array.prototype.map.call(document.querySelectorAll('#cf-tagchips .chip.on'), function (b) { return b.dataset.tag; })); }
else if (f.t === 'mc') { v.classes = mcRead('cf-mc'); v.classe = v.classes[0].n; v.sub = v.classes[0].sub; v.sub2 = v.classes[0].sub2; v.niveau = v.classes.reduce(function (a, c) { return a + c.lv; }, 0); }
else if (f.t === 'man') { v.man = manRead('cf-man'); }
else if (f.t === 'sheet') { var shs = shsRead($('cf-sheet'), 'data-cfs', cform.v && cform.v.sheet); if (Object.keys(shs).length) v.sheet = shs; }
else if (f.t === 'ab') { v.ab = {}; ABIL.forEach(function (a) { v.ab[a[0]] = int($('cf-ab-' + a[0]).value, 10); }); }
else if (f.t === 'atk') {
v.atk = [];
Array.prototype.forEach.call(document.querySelectorAll('#atklist .atkrow'), function (row) {
var n = row.querySelector('.a-n').value.trim();
if (n) v.atk.push({ n: n, b: int(row.querySelector('.a-b').value, 0), d: row.querySelector('.a-d').value.replace(/\s/g, ''), t: row.querySelector('.a-t').value });
});
} else if (f.t !== 'img' && el) v[f.k] = el.value.trim();
});
return v;
}
function composeNotes(T, v) {
var L = [];
if (T === 'pnj') { var h2 = [v.role, v.attitude].filter(Boolean).join(' · '); if (h2) L.push(h2); }
if (isCh(T)) { var cl0 = classesFromX(v), cl1 = classLine(cl0), tl = cl0.reduce(function (a, c) { return a + c.lv; }, 0); if (T === 'pj' || v.race || cl1) L.push(([v.race, cl1].filter(Boolean).join(' ') + ' · niveau ' + tl).trim()); }
if (v.speed) L.push('Vitesse : ' + v.speed);
if (isCh(T) && v.equip) L.push('Équipement : ' + v.equip.replace(/\n+/g, ', '));
if (isCh(T) && v.sorts) L.push(v.sorts);
if (v.ab) L.push(ABIL.map(function (a) { return a[1] + ' ' + v.ab[a[0]] + ' (' + sgn(Math.floor((v.ab[a[0]] - 10) / 2)) + ')'; }).join(', '));
(v.atk || []).forEach(function (a) { L.push(a.n + ' ' + (a.b >= 0 ? '+' : '-') + Math.abs(a.b) + (a.d ? ' (' + a.d + (a.t ? ' ' + a.t : '') + ')' : '')); });
if (v.leg) L.push('Légendaire');
if (v.abil) L.push(v.abil);
return L.join('\n');
}
function saveCreate(addAfter) {
var T = cform.type, v = readCreate(), name = v.name || 'Sans nom';
if (T === 'item') {
itemSave({ id: cform.id || uid(), name: name, icat: v.icat, rarity: v.rarity, attune: !!v.attune, bonus: v.bonus, dmg: v.dmg, value: v.value, desc: v.desc, img: cImg });
cMsg = 'Objet enregistré : ' + name + '.';
} else {
var def = CT[T], x = JSON.parse(JSON.stringify(v));
delete x.name; delete x.tags;
var oldE = cform.id ? libById(cform.id) : null;
if (oldE && oldE.x && oldE.x.pet) x.pet = oldE.x.pet;
if (oldE && oldE.x) Object.keys(oldE.x).forEach(function (k) { if ((k === 'use' || k === 'sheet') && x[k] === undefined) x[k] = oldE.x[k]; });
var e = {
id: cform.id || uid(), tags: cleanTags(v.tags), kind: roleOfTags(v.tags || []) === 'PJ' ? 'pj' : 'mj', name: name, ac: int(v.ac, 10), hp: Math.max(1, int(v.hp, 1)), b: int(v.b, 0), notes: composeNotes(T, v), img: cImg,
cat: ROLE_CAT[roleOfTags(v.tags || []) || 'Monstre'], type: T === 'mj' ? v.type : T === 'an' ? 'Bête' : (T === 'pnj' || roleOfTags(v.tags || []) !== 'PJ') ? 'Humanoïde' : '', z: v.z || 'M', fp: T === 'pj' ? '' : (v.fp || '0'), ct: T, x: x
};
libSave(e, cform.base, function () {
cMsg = name + ' enregistré' + (T === 'pj' ? ' dans le groupe.' : ' dans le bestiaire (' + def.cat + ').');
if (addAfter) { var ao = entryToO(e), ale = libById(e.id); if (ale) { ao.hpc = ale.hpc; ao.hpt = ale.hpt; } addCreatures(ao, e.kind, 1, null); cMsg += ' Ajouté au combat.'; }   /* lot 7 : PV de départ = PV de la fiche */
finishCreate(T);
});
return;
}
finishCreate(T);
}
function finishCreate(T) {
cform = { type: T, id: null, v: {} };
SPSEL = {};
cImg = ''; cBTouched = false; cAuto = { hp: true, ac: true, b: true, atk: true, sorts: true, traits: true }; cRace = null;
renderHub(); renderCreateForm();
}
function createRows() {
if (!cform) return [];
var T = cform.type;
if (T === 'item') return items.map(function (e) { return { id: e.id, name: e.name, img: e.img, meta: e.icat + ' · ' + e.rarity + (e.bonus ? ' · ' + e.bonus : ''), tip: '', add: false }; });
return lib.filter(function (e) { return entryType(e) === T; }).map(function (e) {
return { id: e.id, name: e.name, img: e.img, kind: e.kind, meta: roleOfEntry(e) + ' · CA ' + e.ac + ' · PV ' + e.hp + (e.fp ? ' · FP ' + e.fp : '') + ((e.tags || []).filter(function (t) { return ROLE_TAGS.indexOf(t) < 0; }).length ? ' · ' + e.tags.filter(function (t) { return ROLE_TAGS.indexOf(t) < 0; }).join(', ') : ''), tip: 'l:' + e.id, add: true };
});
}
function renderCreateList() {
if (view !== 'create' && !$('clist').innerHTML && !cform) return;
var rows = createRows();
$('cltitle').textContent = cform ? 'Mes créations : ' + CT[cform.type].label : 'Mes créations';
$('clist').innerHTML = !cform ? '<li class="hint">Choisis un type à gauche.</li>' : rows.length ? rows.map(function (r) {
return '<li class="crow" data-cid="' + esc(r.id) + '"' + (r.tip ? ' data-tip="' + esc(r.tip) + '"' : '') + '>' + avatar(r.img, r.name, r.kind || 'mj', 'sm') +
'<div class="binfo"><span class="bname">' + esc(r.name) + '</span><span class="bmeta">' + esc(r.meta) + '</span></div>' +
'<button type="button" class="btn sm" data-cact="edit">Modifier</button>' + (r.add ? '<button type="button" class="btn sm" data-cact="add">+ Combat</button>' : '') +
'<button type="button" class="btn sm danger' + (armed === 'cdel:' + r.id ? ' armed' : '') + '" data-cact="del">' + (armed === 'cdel:' + r.id ? 'Confirmer ?' : 'Supprimer') + '</button></li>';
}).join('') : '<li class="hint">Rien pour l\'instant. Crée le premier avec le formulaire.</li>';
}
$('tabCombat').addEventListener('click', function () { setView('combat'); });
$('tabCreate').addEventListener('click', function () { setView('create'); });
$('tabCamp').addEventListener('click', function () { setView('camp'); });
$('hub').addEventListener('click', function (e) {
var b = e.target.closest('[data-ctype]');
if (b) startForm(b.dataset.ctype, null);
});
$('cform').addEventListener('click', function (e) {
var b = e.target.closest('[data-cf]');
if (!b) return;
var a = b.dataset.cf;
if (a === 'addatk') { cAuto.atk = false; $('atklist').insertAdjacentHTML('beforeend', atkRow()); var r = $('atklist').lastElementChild; r.querySelector('.a-n').focus(); }
else if (a === 'delatk') { cAuto.atk = false; b.closest('.atkrow').remove(); }
else if (a === 'reapply') { SPSEL = {}; cAuto = { hp: true, ac: true, b: true, atk: true, sorts: true, traits: true }; pjAuto(true); }
else if (a === 'clearimg') { cImg = ''; renderCImg(); }
else if (a === 'save') saveCreate(false);
else if (a === 'saveadd') saveCreate(true);
else if (a === 'cancel') { cform = null; cMsg = ''; renderHub(); renderCreateForm(); }
});
function addTagFromInput() {
var inp = $('cf-tagnew');
var t = cleanTags([inp.value])[0];
inp.value = '';
if (!t || ROLE_TAGS.map(function (r) { return r.toLowerCase(); }).indexOf(t.toLowerCase()) >= 0) return;
var ex = null;
Array.prototype.forEach.call(document.querySelectorAll('#cf-tagchips .chip'), function (b) { if (b.dataset.tag.toLowerCase() === t.toLowerCase()) ex = b; });
if (ex) { ex.classList.add('on'); ex.setAttribute('aria-pressed', 'true'); return; }
$('cf-tagchips').insertAdjacentHTML('beforeend', '<button type="button" class="chip on" data-tg="chip" data-tag="' + esc(t) + '" aria-pressed="true">' + esc(t) + '</button>');
}
$('cform').addEventListener('click', function (ev) {
var b = ev.target.closest('[data-cfbak]');
if (!b || !cform || !cform.id) return;
var bk = shBakList(cform.id)[int(b.dataset.cfbak, -1)];
if (!bk) return;
Array.prototype.forEach.call($('cf-sheet').querySelectorAll('[data-cfs]'), function (el) { var v2 = shsGet(bk.sh, el.getAttribute('data-cfs')); el.value = v2 === '' ? '' : v2; });
$('cf-sheet').querySelectorAll('details').forEach(function (d) { d.open = true; });
});
$('cform').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'cf-tagnew') { e.preventDefault(); addTagFromInput(); } });
$('cform').addEventListener('click', function (e) {
var tg = e.target.closest('[data-tg]');
if (tg) {
if (tg.dataset.tg === 'add') addTagFromInput();
else { var on = !tg.classList.contains('on'); tg.classList.toggle('on', on); tg.setAttribute('aria-pressed', on ? 'true' : 'false'); }
return;
}
var b = e.target.closest('[data-mca]');
if (!b || !cform || !isCh(cform.type)) return;
var rows = document.querySelector('#cf-mc [data-mcrows]');
if (b.dataset.mca === 'add') rows.insertAdjacentHTML('beforeend', mcRowHTML({ n: '', lv: 1, sub: '', sub2: '' }));
else if (rows.children.length > 1) b.closest('[data-mcrow]').remove();
pjAuto(true);
});
$('cform').addEventListener('input', function (e) {
var id = e.target.id;
if (id === 'cf-name') renderCImg();
else if (id === 'cf-sorts') cAuto.sorts = false;
else if (id === 'cf-traits') cAuto.traits = false;
else if (id === 'cf-hp') cAuto.hp = false;
else if (id === 'cf-ac') cAuto.ac = false;
else if (id === 'cf-b') { cBTouched = true; cAuto.b = false; }
else if (e.target.closest && e.target.closest('.atkrow')) cAuto.atk = false;
else if (cform && isCh(cform.type) && (e.target.dataset.cr === 'lv' || id.indexOf('cf-ab-') === 0)) pjAuto(false);
else if (id === 'cf-ab-dex' && cAuto.b && $('cf-b')) $('cf-b').value = Math.floor((int(e.target.value, 10) - 10) / 2);
});
$('cform').addEventListener('change', function (e) {
if (e.target.name === 'cf-role') { $('cf-rolehint').textContent = ROLE_HINT[e.target.value] || ''; return; }
if (cform && isCh(cform.type)) {
if (e.target.id === 'cf-race') { applyRace(e.target.value); return; }
var cr = e.target.dataset && e.target.dataset.cr;
if (cr === 'n') { mcRefreshRow(e.target.closest('[data-mcrow]')); pjAuto(true); return; }
if (cr === 'sub' || cr === 'sub2') { if (cr === 'sub') mcSub2Vis(e.target.closest('[data-mcrow]')); pjAuto(true); return; }
if (cr === 'lv') { if (!(cAuto.traits && !cform.id)) trAutoCf(null); return; }
}
if (e.target.id === 'cf-img') {
var f = e.target.files && e.target.files[0];
if (f) fileToDataURL(f, function (url) { cImg = url; renderCImg(); });
}
});
$('clist').addEventListener('click', function (e) {
var b = e.target.closest('[data-cact]');
var row = b && b.closest('[data-cid]');
if (!row) return;
var id = row.dataset.cid, T = cform && cform.type;
if (b.dataset.cact === 'edit') { var en = T === 'item' ? items.filter(function (x) { return x.id === id; })[0] : libById(id); if (en) startForm(T, en); }
else if (b.dataset.cact === 'add') { var le = libById(id); if (le) addCreatures(entryToO(le), le.kind, 1, null); }
else if (b.dataset.cact === 'del') {
if (!confirmed('cdel:' + id)) return;
if (T === 'item') itemDelete(id); else libDelete(id);
if (cform && cform.id === id) { cform = { type: T, id: null, v: {} }; renderCreateForm(); }
}
});


var role = 'mj', isOwner = null, myViewer = '', plCol = null, actCol = null, players = [], lastActs = [], processed = {};
var roAccess = false, asgCol = null, asg = null, asgLoaded = false, asgAll = [], asgSelfW = false, asgAllW = false, userCap = null, plProf = {}, plProfAsked = {};
var ROLE_LS = 'tylchronicle-role-v1', PC_LS = 'tylchronicle-pc-v1';
var SCV_LS = 'tylchronicle-pvview-v1';
var pv = { view: 'scene', pid: '', tgt: '', adv: 'n', pending: '', logHead: '', msg: '', err: false, slv: [], dlast: '' };
try { pv.pid = localStorage.getItem(PC_LS) || ''; } catch (e) { pv.pid = ''; }

function mayProcess() { return isOwner === true || (isOwner === null && role === 'mj'); }
function applyRole() {
try { csRoleSync(); } catch (e) { /* ignoré */ }
var pl = role === 'joueur';
document.querySelectorAll('header.bar').forEach(function (h) { h.hidden = h.id === 'pbar' ? !pl : pl; });
$('viewPlayer').hidden = !pl;
if (pl) { $('viewCombat').hidden = true; $('viewCreate').hidden = true; $('viewCamp').hidden = true; $('viewRules').hidden = true; $('viewProg').hidden = true; hideTip(); }
else setView(view);
$('toMJ').hidden = !(pl && isOwner !== false);
$('toPlayer').hidden = isOwner === false;
$('pchange').hidden = !(pl && pv.pid) || gated();
render();
}
function setRole(r) {
role = r;
try { localStorage.setItem(ROLE_LS, r); } catch (e) { /* ignoré */ }
applyRole();
}
function initRole() {
var forced = /joueu/i.test(location.hash) ? 'joueur' : '';
var saved = '';
try { saved = localStorage.getItem(ROLE_LS) || ''; } catch (e) { saved = ''; }
role = forced || saved || 'mj';
applyRole();
var p = null;
try { if (window.claude && window.claude.use) p = window.claude.use('user'); } catch (e) { p = null; }
Promise.resolve(p).then(function (u) {
if (!u) return null;
userCap = u;
return Promise.all([u.isOwner(), u.id ? u.id() : null]);
}).then(function (r) {
if (r) { isOwner = !!r[0]; myViewer = r[1] || ''; }
if (isOwner === false) role = 'joueur';
if (!myViewer) { try { myViewer = localStorage.getItem('tylchronicle-vid-v1') || ''; if (!myViewer) { myViewer = uid() + uid(); localStorage.setItem('tylchronicle-vid-v1', myViewer); } } catch (e) { myViewer = uid() + uid(); } }
applyRole(); procActs(); announce(); asgWatch(); mjHeartbeat(); signOutUi(); acctUi(); boardUi(); boardPlayerUi(); livreUi(); salleUi();
}).catch(function () { applyRole(); });
}
function boardLoad(src, cb) {
var k = 'data-bl-' + src.replace(/\W/g, '');
if (document.documentElement.getAttribute(k)) return;
document.documentElement.setAttribute(k, '1');
var sc = document.createElement('script');
sc.src = src; sc.onload = cb; sc.onerror = function () { document.documentElement.removeAttribute(k); };
document.head.appendChild(sc);
}
function boardUi() {
var b = $('boardBtn');
if (!b || isOwner === false) return;
if (window.TYL_CONFIG && window.TYL_CONFIG.board === false) return;
if (!window.tylBoard) { boardLoad('tableau.js', boardUi); return; }
if (!b.getAttribute('data-w')) { b.setAttribute('data-w', '1'); b.addEventListener('click', function () { window.tylBoard.open(b); }); }
window.tylBoard.refreshButton();
}
function boardPlayerUi() {
if (isOwner !== false || !$('pvBoardBtn')) return;
if (!window.tylBoardPlayer) { boardLoad('tableau-joueuse.js', boardPlayerUi); return; }
window.tylBoardPlayer.init();
}
/* lot 9 : « Mon livre » : dès que le bouton s'affiche, le navigateur précharge (en basse priorité, sans exécuter) livre.js et ses modules : le premier clic ne les attend plus.
   tableau-modele.js est déjà chargé par la page. */
function livrePrefetch() {
if (document.documentElement.getAttribute('data-livre-pf')) return;
document.documentElement.setAttribute('data-livre-pf', '1');
setTimeout(function () {
['livre.js', 'livre-modele.js', 'tableau-vue.js', 'tableau-rendu.js', 'livre-rendu.js', 'livre-image.js', 'livre-file.js'].forEach(function (f) {
try { var l = document.createElement('link'); l.rel = 'prefetch'; l.as = 'script'; l.href = f; document.head.appendChild(l); } catch (e) { /* ignoré */ }
});
}, 1200);
}
/* lot 9 : « Mon livre » (livre.js chargé au premier clic). Masqué si TYL_CONFIG.livre === false ou si le serveur l'a refusé pendant cette session (migration 022 absente). */
function livreUi() {
var b = $('pvLivreBtn');
if (!b || isOwner !== false) return;
if (window.TYL_CONFIG && window.TYL_CONFIG.livre === false) return;
try { if (sessionStorage.getItem('tyl-livre-off') === '1') return; } catch (e) { /* ignoré */ }
b.hidden = false;
livrePrefetch();
if (b.getAttribute('data-w')) return;
b.setAttribute('data-w', '1');
b.addEventListener('click', function () { if (window.tylLivre) { window.tylLivre.open(b); return; } boardLoad('livre.js', function () { if (window.tylLivre) window.tylLivre.open(b); }); });
}
/* lot 10B : « Salle de lecture » du MJ (salle-lecture.js chargé au premier clic). Bouton masqué si TYL_CONFIG.salle === false ; jamais montré à une joueuse. */
function salleUi() {
var b = $('salleBtn');
if (!b || isOwner === false) return;
if (window.TYL_CONFIG && window.TYL_CONFIG.salle === false) return;
b.hidden = false;
if (b.getAttribute('data-w')) return;
b.setAttribute('data-w', '1');
b.addEventListener('click', function () { if (window.tylSalle) { window.tylSalle.open(b); return; } boardLoad('salle-lecture.js', function () { if (window.tylSalle) window.tylSalle.open(b); }); });
}
function acctUi() {
var ids = ['tabAcct', 'pvAcctBtn'], i;
if (typeof window.tylSignOut !== 'function' || typeof window.tylAccountOpen !== 'function') return;
for (i = 0; i < ids.length; i++) { (function (b) { if (!b) return; b.hidden = false; b.addEventListener('click', function () { try { var m = $('pvMenu'); if (m) m.open = false; window.tylAccountOpen(); } catch (x) { /* ignoré */ } }); })($(ids[i])); }
}
function signOutUi() {
var ids = ['pvOutBtn', 'progOutBtn', 'tabOut'], i, ok = typeof window.tylSignOut === 'function';
if (!ok) return;
for (i = 0; i < ids.length; i++) { (function (b) { if (!b) return; b.hidden = false; b.addEventListener('click', function () { try { if (typeof window.tylSignOut === 'function') window.tylSignOut(); } catch (x) { /* ignoré */ } }); })($(ids[i])); }
if ($('progOutWrap')) $('progOutWrap').hidden = false;
try {
if (userCap && userCap.email) Promise.resolve(userCap.email()).then(function (m) {
if (!m) return;
['pvOutWho', 'progOutWho'].forEach(function (id) { var w = $(id); if (w) { w.innerHTML = 'Connecté : ' + esc(m); w.hidden = false; } });
}, function () { /* ignoré */ });
} catch (x) { /* ignoré */ }
}
function announce() {
var e = pv.pid ? libById(pv.pid) : null;
if (plCol && role === 'joueur' && myViewer) {
try { var pr = plCol.doc(myViewer).set({ name: e ? e.name : '', pid: e ? e.id : '', at: Date.now() }); if (pr && pr.then) pr.then(function () { if (roAccess) { roAccess = false; asgChanged(); } }, function () { if (isOwner === false && !roAccess) { roAccess = true; asgChanged(); } }); } catch (x) { /* ignoré */ }
}
}
var mjHbAt = 0;
function mjHeartbeat() {
if (!plCol) return;
if (isOwner === true && role === 'mj') { if (Date.now() - mjHbAt < 30000) return; mjHbAt = Date.now(); try { var q = plCol.doc('_mj').set({ mj: true, at: Date.now() }); if (q && q.catch) q.catch(function () { /* ignoré */ }); } catch (e) { /* ignoré */ } }
else if (isOwner === false && role === 'joueur') announce();
}
var presSt = null;
function presName(id) {
var as = asgOf(id), e = as && as.pid ? libById(as.pid) : null, pr = plProf[id] || {}, pl = null, k;
for (k = 0; k < players.length; k++) if (players[k].id === id) pl = players[k];
var who = (pr.name || '') || (pl && pl.name) || 'Une joueuse';
return e && e.name && e.name !== who ? who + ' (' + e.name + ')' : (e && e.name) || who;
}
function presTick() {
if (isOwner !== true || role !== 'mj') return;
var now = Date.now(), cur = {}, ev = [];
players.forEach(function (p) { if (p.id && p.id !== '_mj' && p.id !== myViewer) cur[p.id] = now - int(p.at, 0) < 100000; });
if (presSt === null) { presSt = cur; return; }
Object.keys(cur).forEach(function (id) { if (!!presSt[id] !== cur[id]) ev.push([id, cur[id]]); presSt[id] = cur[id]; });
ev.forEach(function (x) { logLine(presName(x[0]) + (x[1] ? ' est en ligne' : ' s\'est déconnecté')); });
}
setInterval(presTick, 15000);
function renderMjDot() {
var el = $('pmj'); if (!el) return;
var m = null; for (var i = 0; i < players.length; i++) if (players[i].id === '_mj') m = players[i];
var on = !!(m && Date.now() - int(m.at, 0) < 100000);
el.textContent = on ? '● MJ en ligne' : '○ MJ hors ligne'; el.className = 'mjdot' + (on ? ' on' : '');
}
setInterval(function () { mjHeartbeat(); renderMjDot(); if (isOwner === true) renderPlayersPanel(); }, 40000);
setInterval(renderMjDot, 15000);
function gated() { return isOwner === false && !!asgCol; }
function asgChanged() { if (role === 'joueur') { renderPlayer(); try { renderPvSpells(); } catch (e) { /* ignoré */ } } }
function asgWatch() {
if (!asgCol) return;
if (isOwner === false && myViewer && !asgSelfW) {
asgSelfW = true;
try { asgCol.doc(myViewer).onSnapshot(function (ds) { asg = ds && ds.exists ? snapDoc(ds) : null; asgLoaded = true; asgChanged(); }, function () { asgCol = null; asgLoaded = true; asgChanged(); }); } catch (e) { asgCol = null; }
} else if (isOwner === true && !asgAllW) {
asgAllW = true;
try { asgCol.onSnapshot(function (sn) { asgAll = sn.docs.map(function (ds) { return snapDoc(ds); }); renderPlayersPanel(); }, function () { /* ignoré */ }); } catch (e) { /* ignoré */ }
}
}
function asgOf(id) { for (var i = 0; i < asgAll.length; i++) if (asgAll[i].id === id) return asgAll[i]; return null; }
function asgSet(id, ch) {
if (!asgCol || !id) return;
var d = Object.assign({}, asgOf(id) || {}, ch, { upd: Date.now() }); delete d.id;
asgAll = asgAll.filter(function (x) { return x.id !== id; }); asgAll.push(Object.assign({ id: id }, d)); renderPlayersPanel();
try { var p = asgCol.doc(id).set(d); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (e) { /* ignoré */ }
}
function asgBind(pid) {
if (!gated() || !myViewer) return;
var d = Object.assign({}, asg || {}, { pid: pid, create: false, upd: Date.now() }); delete d.id;
asg = Object.assign({ id: myViewer }, d);
try { var p = asgCol.doc(myViewer).set(d); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (e) { /* ignoré */ }
}

function myEntry() { return pv.pid ? libById(pv.pid) : null; }
function myC() {
var e = myEntry();
if (!e) return null;
for (var i = 0; i < S.combatants.length; i++) { var c = S.combatants[i]; if (c.kind === 'pj' && c.libId && c.libId === e.id) return c; }
return null;
}
var CAST_AB = { 'Magicien': 'int', 'Artificier': 'int', 'Clerc': 'sag', 'Clerc (variante)': 'sag', 'Druide': 'sag', 'Druide (enfant de la mer)': 'sag', 'Rôdeur': 'sag', 'Barde': 'cha', 'Ensorceleur': 'cha', 'Occultiste': 'cha', 'Paladin': 'cha' };
var AB_FR = { int: 'Intelligence', sag: 'Sagesse', cha: 'Charisme' };
function castAbOf(c) {
if (CAST_AB[c.n]) return CAST_AB[c.n];
if (/Chevalier occulte|Escroc arcanique/.test(String(c.sub || ''))) return 'int';
return '';
}
function casterList(e) { return classesFromX(e && e.x).map(function (c) { return { n: c.n, lv: c.lv, ab: castAbOf(c) }; }).filter(function (c) { return c.ab; }); }
function spellAb(r, e) {
var mine = casterList(e), i, k;
for (i = 0; i < mine.length; i++) for (k in CLS) if (mine[i].n.indexOf(CLS[k]) === 0 && r.cls.indexOf(k) >= 0) return mine[i].ab;
return mine.length ? mine[0].ab : '';
}
function castFor(e, abk) {
var x = (e && e.x) || {}, lvl = Math.max(1, int(x.niveau, 1)), ab = x.ab || {}, best = 0;
function md(k) { return Math.floor((int(ab[k], 10) - 10) / 2); }
if (abk && ab[abk] != null) best = md(abk);
else ['int', 'sag', 'cha'].forEach(function (k) { if (ab[k] != null) best = Math.max(best, md(k)); });
var pb = Math.ceil(lvl / 4) + 1;
return { lvl: lvl, mod: best, atk: pb + best, dc: 8 + pb + best, ab: abk || '' };
}
function healthWord(c) {
var r = c.hp / c.max;
return c.hp <= 0 ? 'À terre' : r <= .25 ? 'Presque mort' : r <= .5 ? 'Sanglant' : r < 1 ? 'Blessé' : 'Indemne';
}
/* déplacement « optimiste » : le pion de la joueuse bouge tout de suite chez elle, sans attendre la validation du MJ ;
si le MJ refuse, le pion revient à sa vraie place au bout de quelques secondes */
function optMove(o) {
var c = byId(o.actor);
if (!c || !c.p || !o.to || !mapOn()) { pv.opt = null; return; }
pv.opt = { id: c.id, to: [o.to[0], o.to[1]], ts: Date.now(), from: c.p.slice(), done: !!o.done, free: !!o.free };
optApply();
}
function optApply() {
var q = pv.opt;
if (!q) return;
var c = byId(q.id);
if (!c || !c.p || Date.now() - q.ts > 5000 || (c.p[0] === q.to[0] && c.p[1] === q.to[1] && q.hit)) { pv.opt = null; return; }
if (c.p[0] === q.to[0] && c.p[1] === q.to[1]) { q.hit = 1; pv.opt = null; return; }
if (S.activeId && !q.free) c.mv = int(c.mv, 0) + cheb(c.p, q.to);
c.p = [q.to[0], q.to[1]];
if (q.done) c.md = 1;
}
function sendAction(o) {
if (!actCol) { pv.msg = 'Connexion au MJ indisponible : cette page doit être ouverte depuis le lien partagé.'; pv.err = true; renderPlayer(); return; }
o.ts = Date.now(); o.from = myViewer;
pv.pending = 'Envoyé au MJ…'; pv.msg = ''; pv.logHead = S.log[0] || '';
if (o.t === 'move') optMove(o);
renderPlayer();
var aid = uid(), wp;
fastEmit('act', actMsg(aid, o));
try { wp = actCol.doc(aid).set(o); } catch (e0) { wp = actCol.add(o); }
Promise.resolve(wp).catch(function (e) {
pv.pending = ''; pv.err = true;
pv.msg = e && e.code === 'invalid_argument' ? 'Tu es en lecture seule : demande au MJ un accès Contributeur.' : 'Envoi impossible, réessaie.';
renderPlayer();
});
}
function tgtOptions(c, allowSelf) {
return '<select id="pvtgt" aria-label="Cible"><option value="">— Cible —</option>' + sorted().filter(function (x) { return allowSelf || x.id !== c.id; }).map(function (x) {
return '<option value="' + esc(x.id) + '"' + (pv.tgt === x.id ? ' selected' : '') + '>' + esc(x.name) + (x.id === c.id ? ' (moi)' : '') + (x.hp <= 0 ? ' · à terre' : '') + '</option>';
}).join('') + '</select>';
}
function snapDoc(ds) { var d = ds.data() || {}, q = {}; Object.keys(d).forEach(function (k) { q[k] = d[k]; }); q.id = ds.id; return q; }
var WZ_ARRAY = [15, 14, 13, 12, 10, 8];
var WZ_AB = { for: ['Force', 'frapper fort, soulever, escalader'], dex: ['Dextérité', 'esquiver, viser, rester discret, agir vite'], con: ['Constitution', 'encaisser : plus de points de vie'], int: ['Intelligence', 'savoir, réfléchir, magie des magiciens'], sag: ['Sagesse', 'intuition, perception, magie de nature et divine'], cha: ['Charisme', 'convaincre, charmer, magie innée'] };
var WZ_STEPS = ['Bienvenue', 'Nom', 'Race', 'Classe', 'Niveau', 'Caractéristiques', 'Détails', 'Résumé'];
var WZ_RH = {
'Elfe': 'Agile et sensible : parfait pour les personnages précis, discrets ou magiques.',
'Halfelin': 'Petit, chanceux et courageux : idéal si tu aimes esquiver et te faufiler.',
'Humain': 'Polyvalent : bon partout, il convient à toutes les classes.',
'Nain': 'Solide et résistant : il encaisse les coups et porte bien l\'armure.',
'Demi-elfe': 'Charismatique et adaptable : très à l\'aise pour parler et convaincre.',
'Demi-orc': 'Puissant et coriace : il frappe fort et refuse de tomber.',
'Drakéide': 'Fier et puissant, avec un souffle de dragon.',
'Gnome': 'Petit et malin : curieux, doué pour la magie et les astuces.',
'Tieffelin': 'Marqué par les enfers : charismatique et résistant au feu.',
'Andromorphes': 'Les peuples-animaux de Tylchronicle : chaque variante a ses particularités.'
};
var WZ_EASY = { 'Humain': 1, 'Haut-elfe': 1, 'Elfe des bois': 1, 'Nain des collines': 1, 'Nain des montagnes': 1, 'Halfelin pied-léger': 1, 'Halfelin robuste': 1, 'Demi-elfe': 1, 'Demi-orc': 1, 'Drakéide': 1, 'Tieffelin': 1 };
var WZ_LIKES = [['melee', 'Frapper de près'], ['range', 'Viser de loin ou rester discrète'], ['magic', 'Lancer des sorts'], ['heal', 'Soigner et aider'], ['nature', 'Nature et animaux']];
var WZ_CLS = {
'Barbare': { r: 'Brute enragée', d: 1, t: 'Tu fonces au corps à corps et tu entres en rage : tu fais plus de dégâts et tu encaisses beaucoup. Très peu de règles à retenir.', l: ['melee'] },
'Barde': { r: 'Artiste touche-à-tout', d: 2, t: 'Tu inspires tes alliés, tu charmes, tu lances des sorts et tu es bon en compétences. Parfait pour parler et soutenir.', l: ['magic', 'heal'] },
'Clerc': { r: 'Soigneur et protecteur', d: 2, t: 'Tu soignes, tu bénis et tu lances des sorts divins, avec une bonne armure. Le « soigneur » de l\'équipe.', l: ['heal', 'magic', 'melee'] },
'Druide': { r: 'Gardien de la nature', d: 3, t: 'Sorts de nature, et tu te transformes en animal (Forme sauvage). Puissant, mais plus de règles à apprendre.', l: ['nature', 'magic', 'heal'] },
'Druide (enfant de la mer)': { r: 'Druide de l\'océan', d: 3, t: 'Variante du monde : un druide lié à la mer, avec une arme d\'eau ou des soins. Demande un peu d\'expérience.', l: ['nature', 'magic', 'heal'] },
'Maître de familier': { r: 'Duo avec un animal', d: 2, t: 'Variante du monde : tu combats avec un familier animal qui attaque à tes côtés.', l: ['nature', 'range'] },
'Ensorceleur': { r: 'Lanceur de sorts inné', d: 2, t: 'Ta magie est dans ton sang : peu de sorts, mais choisis et puissants. Fragile au corps à corps.', l: ['magic'] },
'Guerrier': { r: 'Expert du combat', d: 1, t: 'Le plus simple et le plus sûr : tu maîtrises toutes les armes et armures, tu frappes souvent et tu encaisses bien.', l: ['melee', 'range'] },
'Magicien': { r: 'Érudit des sorts', d: 3, t: 'Le plus grand choix de sorts, mais très fragile (peu de points de vie). Demande de bien préparer ses sorts.', l: ['magic'] },
'Moine': { r: 'Combattant sans arme', d: 2, t: 'Rapide, agile, tu frappes à mains nues plusieurs fois par tour. Pas d\'armure, la CA vient de ton agilité.', l: ['melee'] },
'Occultiste': { r: 'Pacte avec un patron', d: 2, t: 'Tu as passé un pacte (comme avec une Archifée) : peu d\'emplacements de sorts mais puissants, et des pouvoirs uniques.', l: ['magic'] },
'Paladin': { r: 'Guerrier saint', d: 1, t: 'Armure lourde, grosses frappes divines, un peu de soin et des auras pour tes alliés. Un tank qui frappe fort.', l: ['melee', 'heal'] },
'Rôdeur': { r: 'Pisteur et archer', d: 2, t: 'Tu tires à l\'arc, tu pistes, tu te débrouilles en pleine nature, avec quelques sorts.', l: ['range', 'nature'] },
'Roublard': { r: 'Furtif et astucieux', d: 1, t: 'Discret, agile, tu fais de gros dégâts par surprise (Attaque sournoise) et tu es excellent en compétences.', l: ['range'] },
'Chaman spirituel': { r: 'Guide des esprits', d: 3, t: 'Variante du monde sans sorts classiques : tu t\'appuies sur des esprits. Demande un peu d\'expérience.', l: ['nature', 'heal'] },
'Clerc (variante)': { r: 'Soigneur et protecteur', d: 2, t: 'Une variante du clerc : même rôle de soigneur et de protecteur divin.', l: ['heal', 'magic'] }
};
var WZ_PRI = {
'Barbare': ['for', 'con', 'dex', 'sag', 'cha', 'int'], 'Barde': ['cha', 'dex', 'con', 'sag', 'int', 'for'], 'Clerc': ['sag', 'con', 'for', 'cha', 'dex', 'int'], 'Clerc (variante)': ['sag', 'con', 'for', 'cha', 'dex', 'int'],
'Druide': ['sag', 'con', 'dex', 'int', 'cha', 'for'], 'Druide (enfant de la mer)': ['sag', 'cha', 'con', 'dex', 'int', 'for'], 'Maître de familier': ['dex', 'con', 'sag', 'int', 'cha', 'for'],
'Ensorceleur': ['cha', 'con', 'dex', 'sag', 'int', 'for'], 'Guerrier': ['for', 'con', 'dex', 'sag', 'cha', 'int'], 'Magicien': ['int', 'con', 'dex', 'sag', 'cha', 'for'], 'Moine': ['dex', 'sag', 'con', 'for', 'int', 'cha'],
'Occultiste': ['cha', 'con', 'dex', 'sag', 'int', 'for'], 'Paladin': ['for', 'cha', 'con', 'sag', 'dex', 'int'], 'Rôdeur': ['dex', 'sag', 'con', 'for', 'int', 'cha'], 'Roublard': ['dex', 'con', 'int', 'cha', 'sag', 'for'],
'Chaman spirituel': ['sag', 'con', 'dex', 'cha', 'int', 'for']
};
var WZ_ABTXT = "Ton personnage a 6 caractéristiques qui décrivent ce qu'il est par nature :\n• Force : frapper, soulever, pousser.\n• Dextérité : agilité, réflexes, viser.\n• Constitution : endurance et santé.\n• Intelligence : savoir, logique, mémoire.\n• Sagesse : intuition, perception, volonté.\n• Charisme : charme, présence, persuasion.\n\nChacune a un score, en général entre 8 et 20 : plus il est haut, plus ton personnage est doué dans ce domaine.\n\nMais on ne lance jamais le score lui-même. À chaque jet de dé, on utilise le modificateur : un petit nombre (de −1 à +5) calculé à partir du score. Tu l'ajoutes au résultat de ton d20 (ou tu le retires s'il est négatif). C'est lui qui compte vraiment en jeu.\n\nComment le trouver : score 8-9 = −1 · 10-11 = +0 · 12-13 = +1 · 14-15 = +2 · 16-17 = +3 · 18-19 = +4 · 20 = +5. Le jeu l'affiche toujours à côté du score, entre parenthèses.\n\nExemple : tu veux crocheter une serrure (Dextérité). Ta Dextérité est 14, donc ton modificateur est +2. Tu lances un d20 : tu fais 11. 11 + 2 = 13. Si le MJ demandait 12 ou plus, c'est réussi.\n\nÀ retenir : ce sont les modificateurs qui font la différence, pas les scores. Chaque classe a 1 ou 2 caractéristiques plus importantes que les autres : l'étape te les signale.";
var WZ_GLOSS = [
['Qu\'est-ce qu\'un personnage ?', 'C\'est le héros que tu joues : tu décides de ce qu\'il dit et fait, et le MJ raconte le monde autour. Cette fiche résume ce qu\'il sait faire.'],
['Race et classe', 'La race est ton peuple (elfe, nain, gnome…) : elle donne des bonus et des capacités de naissance. La classe est ton métier (guerrier, magicien…) : elle décide de ce que tu sais faire en aventure.'],
['Niveau', 'Plus il est haut, plus ton personnage est puissant. On commence bas et on monte en gagnant de l\'expérience. Ton MJ te dira à quel niveau commencer.'],
['Les 6 caractéristiques et le modificateur', WZ_ABTXT],
['Comment un jet marche', 'Pour tenter une action, tu lances un dé à 20 faces (d20), tu ajoutes un modificateur, et tu compares avec une difficulté (DD) donnée par le MJ. Plus le total est haut, mieux c\'est. Un 20 naturel est un coup de chance, un 1 une maladresse.'],
['PV, CA et initiative', 'Les PV sont ta santé : à 0, tu tombes. La CA (classe d\'armure) est la difficulté pour te toucher : plus elle est haute, mieux tu es protégé. L\'initiative décide de l\'ordre de jeu en combat.'],
['Sorts', 'Certaines classes lancent des sorts. Un « sort mineur » se lance à volonté. Les autres consomment un emplacement de sort, qui se récupère en dormant (repos long).']
];
  var WZ_RACE = {"Elfe-fée": "Né de l'union d'un elfe et d'une fée du Féerie : une silhouette élancée, des sens affûtés et un je-ne-sais-quoi d'insaisissable (un rire qui tinte comme une clochette, une démarche de danseur). Il vole sur de courtes distances et connaît un peu de magie féerique.", "Haut-elfe": "Grands et fins, aux oreilles pointues et au regard clair. Ils vivent plusieurs siècles, aiment l'étude, l'art et la magie, et se montrent un peu réservés envers les peuples pressés.", "Elfe des bois": "Plus vifs et plus instinctifs que leurs cousins, ils vivent en harmonie avec la forêt. Discrets et rapides, ils disparaissent dans le feuillage sans un bruit.", "Drow": "Elfes à la peau sombre et aux cheveux blancs, venus des profondeurs. Leur vue perce les ténèbres, mais la lumière vive les gêne. Leur réputation est sombre ; ton personnage, lui, peut être ce que tu veux.", "Halfelin pied-léger": "Petits (environ 90 cm), sociables et débrouillards. Ils se glissent partout, ont une chance insolente et aiment le confort d'un bon repas.", "Halfelin robuste": "Un peu plus costauds que les autres halfelins, avec un solide estomac : ils résistent mieux au poison. Même courage, même bonne humeur.", "Humain": "Le peuple le plus répandu et le plus varié. Leur vie est brève, alors ils sont ambitieux et s'adaptent à tout. C'est un excellent choix quand on débute : il va avec toutes les classes.", "Nain des collines": "Trapus, barbus et têtus, ils ont une vraie sagesse de terrain et une santé à toute épreuve : tu gagnes des points de vie en plus.", "Nain des montagnes": "Plus grands et plus musclés, ils portent l'armure comme une seconde peau. Des guerriers nés, fiers de leur clan et de leurs forges.", "Demi-elfe": "Entre deux mondes : le charme et l'ambition des humains, la grâce des elfes. À l'aise pour parler, convaincre et séduire, mais jamais tout à fait chez eux nulle part.", "Drakéide": "Grands humanoïdes couverts d'écailles, avec un museau de dragon. Fiers, loyaux à leur clan et à leur honneur, ils crachent un souffle d'énergie.", "Gnome des forêts": "Petits, vifs et espiègles, les gnomes des forêts adorent les illusions et parlent aux petits animaux. Ils se cachent bien et rient souvent.", "Gnome des roches": "Inventeurs et bricoleurs, curieux de tout, ils fabriquent de petits mécanismes. Toujours un outil dans la poche et une idée en tête.", "Tieffelin": "Descendants d'une ancienne alliance avec un démon : cornes, queue pointue, yeux sans pupille. On les regarde souvent de travers, alors ils ont du caractère. Charismatiques et résistants au feu.", "Aarakocra": "Hommes-oiseaux couverts de plumes, qui vivent haut dans les montagnes. Libres, curieux et bavards ; ils peuvent voler, ce qui change beaucoup d'une aventure.", "Anuran des forêts": "Petits humanoïdes-grenouilles à la peau verte, qui se fondent dans le feuillage et bondissent d'arbre en arbre.", "Anuran des marais": "Humanoïdes-grenouilles des marais, à l'aise dans l'eau boueuse et résistants aux poisons et aux maladies des marécages.", "Anuran de la jungle": "Humanoïdes-grenouilles aux couleurs vives, qui planent d'une branche à l'autre et sécrètent un poison naturel.", "Axolotl": "Petits humanoïdes amphibies à la bouille attendrissante et aux branchies en panache. Ils respirent sous l'eau et se régénèrent.", "Rhinofolk": "Grands et massifs, dotés d'une corne et d'une peau épaisse. Ils chargent comme des béliers et encaissent énormément.", "Otterfolk bâtisseur": "Loutres humanoïdes ingénieuses : elles construisent barrages, ponts et maisons au bord de l'eau, et nagent comme des poissons.", "Otterfolk nageur": "Loutres humanoïdes joueuses et agiles, des nageuses nées qui se débrouillent toujours dans l'eau.", "Crabfolk": "Humanoïdes à carapace et à pinces, venus des profondeurs. Leur armure naturelle les protège, leurs pinces déchirent.", "Foxfolk": "Renards humanoïdes vifs, rusés et rapides à la course. Ils ont l'oreille fine et la repartie facile.", "Walrusfolk (longues défenses)": "Morses humanoïdes des régions glacées. De longues défenses leur servent d'armes ; ils retiennent leur souffle très longtemps.", "Walrusfolk (courtes défenses)": "Morses humanoïdes des régions glacées, aux défenses courtes mais chargées d'une petite magie de givre."};
  var WZ_TRH = [["^Vol 9 m", "Vitesse de vol de 9 m, pendant 10 × ton bonus de maîtrise de rounds entre deux repos longs. Si le temps s'épuise en l'air, tu planes jusqu'au sol sans dégâts. Impossible en armure intermédiaire ou lourde."], ["^Particularité féerique", "Choisis ou tire un d8, purement esthétique : 1 ailes irisées, 2 cheveux scintillants comme la rosée, 3 yeux dorés dans la pénombre, 4 poussière lumineuse sous les pas, 5 motifs de feuilles sur la peau, 6 voix tintant comme une clochette, 7 parfum d'herbe coupée et de fleurs, 8 petites fleurs dans les cheveux."], ["^Magie féerique", "Tour de magie druidisme. Niveau 3 : feu féerique ; niveau 5 : pas brumeux. Une fois lancé avec ce trait, pas de relance avant un repos long (ou lance-le avec tes emplacements). Caractéristique d'incantation au choix : INT, SAG ou CHA."], ["^Langues : commun", "Tu parles, lis et écris le commun, l'elfique et le sylvestre (une langue chantante, employée dans les incantations féeriques)."], ["^Vision dans (le noir|l'obscurité) 36", "Tu vois dans la pénombre à 36 m comme en pleine lumière, et dans l'obscurité totale comme dans la pénombre (en nuances de gris)."], ["^Vision dans (le noir|l'obscurité)", "Tu vois dans la pénombre comme en pleine lumière, et dans l'obscurité totale comme dans la pénombre (en nuances de gris, sans couleurs), sur la distance indiquée."], ["^Sens aiguisés", "Tu maîtrises la compétence Perception : tu remarques plus facilement ce qui se passe autour de toi."], ["^Ascendance féerique", "Avantage aux jets de sauvegarde contre le charme, et la magie ne peut pas t'endormir."], ["^Transe", "Tu n'as pas besoin de dormir : tu médites 4 heures, ce qui vaut un repos long de 8 heures."], ["^Armes elfiques", "Tu sais utiliser l'épée longue, l'épée courte, l'arc court et l'arc long."], ["^Armes drows", "Tu sais utiliser la rapière, l'épée courte et l'arbalète de poing."], ["^Un sort mineur de magicien", "Tu connais un sort mineur de la liste du magicien, de ton choix (ta caractéristique de lancement est l'Intelligence)."], ["^Cachette naturelle", "Tu peux te cacher même quand tu n'es que légèrement dissimulé (feuillage, pluie, brume…)."], ["^Sensibilité au soleil", "En plein soleil, désavantage aux attaques et aux jets de Perception basés sur la vue."], ["^Magie drow", "Tu connais le sort mineur lumières dansantes ; d'autres sorts innés arrivent en montant de niveau."], ["^Chanceux", "Quand tu fais 1 naturel sur un d20 (attaque, test ou sauvegarde), tu relances le dé et tu gardes le nouveau résultat."], ["^Brave", "Avantage aux jets de sauvegarde contre la peur."], ["^Agilité halfeline", "Tu peux traverser l'espace d'une créature plus grande que toi."], ["^Discrétion naturelle", "Tu peux te cacher derrière une créature d'une taille supérieure à la tienne."], ["^Résistance des robustes", "Avantage aux sauvegardes contre le poison et résistance aux dégâts de poison."], ["^\\+1 à deux", "Tu ajoutes +1 à deux caractéristiques de ton choix (tu les règles toi-même à l'étape des caractéristiques)."], ["^Une compétence au choix", "Tu maîtrises une compétence supplémentaire de ton choix."], ["^Un don au choix", "Tu peux choisir un don (un petit pouvoir spécial) dès le départ, si ton MJ l'autorise."], ["^Résistance naine", "Avantage aux sauvegardes contre le poison et résistance aux dégâts de poison."], ["^Ténacité naine", "Tu gagnes 1 point de vie maximum de plus à chaque niveau."], ["^Armures légères et intermédiaires", "Tu sais porter les armures légères et intermédiaires."], ["^Ruse gnome", "Avantage aux jets de sauvegarde d'Intelligence, de Sagesse et de Charisme contre la magie."], ["^Illusionniste-né", "Tu connais le sort mineur illusion mineure."], ["^Communication avec les petits animaux", "Tu peux faire comprendre des idées simples aux petits animaux, et les comprendre en retour."], ["^Connaissance en ingénierie", "Pour les tests d'Histoire sur des objets magiques, alchimiques ou mécaniques, tu ajoutes le double de ton bonus de maîtrise."], ["^Bricoleur", "Tu peux fabriquer de petits mécanismes (jouets, briquets, boîtes à musique)."], ["^Ascendance draconique", "Tu choisis une couleur de dragon : elle décide du type de ton souffle et de ta résistance."], ["^Souffle", "Tu expires une zone d'énergie qui blesse ce qui s'y trouve (les victimes font un jet de sauvegarde pour réduire les dégâts). Utilisable une fois par repos."], ["^Résistance aux dégâts", "Tu subis moitié moins de dégâts du type lié à ton ascendance de dragon."], ["^Résistance infernale", "Tu subis moitié moins de dégâts de feu."], ["^Ascendance infernale", "Tu connais le sort mineur thaumaturgie ; d'autres sorts infernaux arrivent en montant de niveau."]];
var WZ_EMB = {"Elfe": "<path d=\"M18 46c-6-12-2-28 14-34 14 6 18 22 12 34-4 6-10 8-14 8s-8-2-12-8z\"/><path d=\"M32 12v40M32 26l-8 8M32 34l8 8\"/>", "Halfelin": "<path d=\"M6 50q26-44 52 0z\"/><circle cx=\"32\" cy=\"42\" r=\"6\"/><path d=\"M6 54h52\"/>", "Humain": "<circle cx=\"32\" cy=\"22\" r=\"9\"/><path d=\"M14 52c2-12 10-18 18-18s16 6 18 18z\"/>", "Nain": "<path d=\"M10 22h36l8 6H36c0 4-2 8-6 10v6h12v6H18v-6h8v-6c-6-2-8-6-8-10h-8z\"/>", "Demi-elfe": "<circle cx=\"24\" cy=\"32\" r=\"14\"/><path d=\"M40 12c14 6 16 26 4 38-10-8-12-26-4-38z\"/>", "Drakéide": "<path d=\"M10 24q11-12 22 0q11-12 22 0M10 38q11-12 22 0q11-12 22 0M10 52q11-12 22 0q11-12 22 0\"/>", "Gnome": "<path d=\"M32 8l14 36H18z\"/><path d=\"M10 48h44\"/><circle cx=\"32\" cy=\"22\" r=\"2\"/>", "Tieffelin": "<path d=\"M16 14c-4 14 0 26 12 30M48 14c4 14 0 26-12 30\"/><circle cx=\"32\" cy=\"44\" r=\"10\"/>", "Andromorphes": "<ellipse cx=\"32\" cy=\"42\" rx=\"12\" ry=\"9\"/><circle cx=\"16\" cy=\"28\" r=\"4\"/><circle cx=\"26\" cy=\"19\" r=\"4\"/><circle cx=\"38\" cy=\"19\" r=\"4\"/><circle cx=\"48\" cy=\"28\" r=\"4\"/>", "_": "<circle cx=\"32\" cy=\"32\" r=\"20\"/>"};
WZ_EMB['Elfe-fée'] = WZ_EMB['Elfe'];
  var WZ_CAT = {"Voie de l'océan": "Un druide de la mer choisit une voie : la façon dont l'océan l'a marqué. Elle ajoute des pouvoirs spéciaux à tes sorts de druide.", "Voie primitive": "C'est ta façon de rager. Elle ajoute un pouvoir lié à ta rage, à partir du niveau 3.", "Collège bardique": "Les bardes se forment dans un collège, une sorte de grande école. Il décide si ton barde sera plutôt érudit ou plutôt combattant.", "Domaine divin": "Le domaine est l'aspect de ton dieu que tu sers (la vie, la guerre, la lumière…). Il te donne des sorts toujours préparés et un pouvoir spécial, dès le niveau 1.", "Cercle druidique": "Un cercle est une confrérie de druides. Il décide de ce en quoi ton druide excelle : se transformer en bêtes ou maîtriser la magie de la terre.", "Origine magique": "D'où vient ta magie ? Ce choix donne la source de ton pouvoir d'ensorceleur et des capacités uniques, dès le niveau 1.", "Archétype martial": "C'est ta spécialité de combattant, à partir du niveau 3 : ce qui te distingue des autres guerriers.", "Tradition arcanique": "Un magicien étudie une école de magie : un type de sorts dans lequel il excelle. Chaque école donne un pouvoir spécial, et tes sorts de cette école sont plus faciles à apprendre. Tu pourras quand même lancer des sorts de toutes les écoles.", "Tradition monastique": "C'est l'enseignement que ton moine a reçu au monastère. Il décide de tes techniques spéciales, qui utilisent des points de ki.", "Patron d'Outremonde": "Un occultiste a conclu un pacte avec un être puissant : son patron. Il lui donne sa magie et des pouvoirs spéciaux, en échange de services.", "Serment sacré": "Le serment est la promesse solennelle qui guide ton paladin. Il donne des sorts toujours préparés et des pouvoirs spéciaux.", "Archétype de rôdeur": "C'est ta façon de chasser et de te battre, à partir du niveau 3.", "Archétype de roublard": "C'est ta spécialité de roublard (vol, assassinat, magie, ruse…), à partir du niveau 3.", "Voie du familier": "La nature de l'animal ou de l'esprit qui combat à tes côtés détermine tes pouvoirs.", "Style de combat": "Une petite spécialité d'armes qui te donne un bonus permanent. Choisis celle qui colle à l'arme que tu utiliseras le plus.", "Faveur de pacte": "En plus de ton patron, ton occultiste choisit la forme que prend son pacte. C'est ce qui décide s'il aura un familier, une arme magique ou un grimoire."};
var WZ_OPT = window.TD.WZ_OPT;
var WZ_SYL = [['Ael', 'Bri', 'Cal', 'Dar', 'El', 'Fen', 'Gal', 'Hal', 'Ily', 'Kor', 'Lun', 'Mir', 'Nev', 'Ori', 'Syl', 'Tha', 'Vel', 'Yar'], ['an', 'dra', 'en', 'iel', 'is', 'ora', 'wyn', 'ric', 'lith', 'mara', 'dor', 'ys']];
var wiz = { open: false, step: 0, name: '', concept: '', img: '', race: '', cls: '', lv: 1, sub: '', sub2: '', ab: {}, abTouched: false, free: [], like: '', msg: '', mode: 'std', pool: null, rolls: [], asi: {}, asiTouched: false, sh: {} };
function wzGroupLv() {
var m = 1;
lib.forEach(function (x) { if (hasTag(x, 'PJ')) { var t = classesFromX(x.x).reduce(function (a, c) { return a + c.lv; }, 0); if (t > m) m = t; } });
return Math.min(20, m);
}
function wzRecFrom(vals) {
var pr = WZ_PRI[wiz.cls] || ['con', 'dex', 'sag', 'int', 'cha', 'for'], o = {};
var pl = vals.slice().sort(function (a, b) { return b - a; });
pr.forEach(function (k, i) { o[k] = pl[i]; });
return o;
}
function wzPool() { return wiz.mode === 'roll' ? (wiz.pool || []) : WZ_ARRAY; }
function wzHas(k) { return wiz.ab[k] !== undefined && wiz.ab[k] !== '' && wiz.ab[k] !== null; }
function wzMissing() { return ABIL.filter(function (a) { return !wzHas(a[0]); }).length; }
function wzRoll4() { var d = [0, 0, 0, 0].map(function () { return 1 + Math.floor(Math.random() * 6); }); d.sort(function (a, b) { return a - b; }); return { d: d, v: d[1] + d[2] + d[3] }; }
function wzAsiPts() {
var L = [4, 8, 12, 16, 19];
if (wiz.cls === 'Guerrier') L = [4, 6, 8, 12, 14, 16, 19];
else if (wiz.cls === 'Roublard') L = [4, 8, 10, 12, 16, 19];
return L.filter(function (l) { return l <= wiz.lv; }).length * 2;
}
function wzAsiUsed() { var n = 0; ABIL.forEach(function (a) { n += int(wiz.asi[a[0]], 0); }); return n; }
function wzBase(k) { if (!wzHas(k)) return 0; var r = raceByName(wiz.race); return int(wiz.ab[k], 10) + ((r && r.asi[k]) || 0) + (wiz.free.indexOf(k) >= 0 ? 1 : 0); }
function wzAsiDef() {
var pr = WZ_PRI[wiz.cls] || ['con', 'dex', 'sag', 'int', 'cha', 'for'], left = wzAsiPts(), o = {};
pr.forEach(function (k) { var room = Math.max(0, 20 - wzBase(k)), n = Math.min(room, left); if (n > 0) { o[k] = n; left -= n; } });
return o;
}
function wzFreeN() { var r = raceByName(wiz.race); return r && /\+1 à deux/.test((r.tr || []).join(' ')) ? 2 : 0; }
function wzFreeDef() {
var r = raceByName(wiz.race), n = wzFreeN(), pr = WZ_PRI[wiz.cls] || ['con', 'dex', 'sag', 'int', 'cha', 'for'], out = [];
pr.forEach(function (k) { if (out.length < n && !(r && r.asi[k]) && !(r && r.n === 'Demi-elfe' && k === 'cha')) out.push(k); });
return out;
}
function wzSync() {
var n = wzFreeN();
if (wiz.free.length > n) wiz.free = wiz.free.slice(0, n);
var ex = wzAsiUsed() - wzAsiPts();
ABIL.forEach(function (a) { while (ex > 0 && int(wiz.asi[a[0]], 0) > 0) { wiz.asi[a[0]]--; ex--; } });
}
function wzApplyRec() {
var vals = wiz.mode === 'manual' ? ABIL.map(function (a) { return int(wiz.ab[a[0]], 0); }).filter(function (v) { return v > 0; }) : wzPool().slice();
if (vals.length < 6) return;
wiz.ab = {}; var o = wzRecFrom(vals); wiz.ab = o; wiz.free = wzFreeDef(); wiz.asi = {}; wiz.asi = wzAsiDef();
}
function wzFinal(k) {
var v = wzBase(k) + int(wiz.asi[k], 0);
return Math.min(20, v);
}
function wzScores() { var o = {}; ABIL.forEach(function (a) { o[a[0]] = wzFinal(a[0]); }); return o; }
function wzCalc() {
var sc = wzScores(), entries = mcEntries([{ n: wiz.cls, lv: wiz.lv, sub: wiz.sub, sub2: wiz.sub2 }]);
return pjCalc(raceByName(wiz.race), entries, sc, wiz.lv);
}
function wzSubOk() {
var cd = subDef(wiz.cls), c2 = sub2Def(wiz.cls);
if (cd && wiz.lv >= cd.lv && !wiz.sub) return false;
if (sub2On(c2, wiz.sub) && wiz.lv >= c2.lv && !wiz.sub2) return false;
return true;
}
function wzOk() {
if (wiz.step === 1) return !!wiz.name.trim();
if (wiz.step === 2) return !!wiz.race;
if (wiz.step === 3) return !!wiz.cls;
if (wiz.step === 4) return wzSubOk();
if (wiz.step === 5) return wzMissing() === 0 && wiz.free.length === wzFreeN();
return true;
}
function wzOpen() {
wiz = { open: true, step: 0, name: '', concept: '', img: '', race: '', cls: '', lv: wzGroupLv(), sub: '', sub2: '', ab: {}, abTouched: false, free: [], like: '', msg: '', mode: 'std', pool: null, rolls: [], asi: {}, asiTouched: false, sh: {} };
renderPlayer();
try { window.scrollTo(0, 0); } catch (e) { /* ignoré */ }
}
function wzDots(n) { return n === 1 ? 'Facile' : n === 2 ? 'Moyen' : 'Avancé'; }
function wzHead() {
return '<ol class="wzsteps" aria-label="Étapes">' + WZ_STEPS.map(function (s, i) { return '<li class="' + (i === wiz.step ? 'on' : i < wiz.step ? 'done' : '') + '"' + (i === wiz.step ? ' aria-current="step"' : '') + '><b>' + (i + 1) + '</b><span>' + esc(s) + '</span></li>'; }).join('') + '</ol>';
}
function wzEmb(g) { return '<span class="wzemb" aria-hidden="true"><svg viewBox="0 0 64 64">' + (WZ_EMB[g] || WZ_EMB._) + '</svg></span>'; }
var RD = window.TD.RD, RDV = window.TD.RDV, CD = window.TD.CD;
WZ_RACE['Otterfolk combattant'] = 'Loutres humanoïdes costaudes, des athlètes qui se battent griffes dehors.';
WZ_RACE['Otterfolk pêcheur'] = WZ_RACE['Otterfolk nageur'];
var WZ_SZ = { TP: 'Minuscule', P: 'Petite', M: 'Moyenne', G: 'Grande' };
function wzTrHelp(t) { for (var i = 0; i < WZ_TRH.length; i++) { if (new RegExp(WZ_TRH[i][0], 'i').test(t)) return WZ_TRH[i][1]; } return ''; }
function wzNames(d) {
return d && d.noms ? '<details class="wzg"><summary>Noms</summary>' + d.noms.map(function (n) { return '<p><b>' + esc(n[0]) + ' :</b> ' + esc(n[1]) + '</p>'; }).join('') + '</details>' : '';
}
function wzRaceDet(r, g) {
if (!r) return '<aside class="wzdet empty" id="wzDet"><p class="hint">Touche une race dans la liste : sa fiche s\'affiche ici (allure, caractère, bonus et capacités).</p></aside>';
var gn = g ? g.g : '', ds = WZ_RACE[r.n] || WZ_RH[gn] || '';
var d = RD[r.n] || RD[r.n.split(' ')[0]] || RD[gn], v = RDV[r.n] || {};
var sz = (r.z && WZ_SZ[r.z]) || 'Moyenne';
var h = '<aside class="wzdet" id="wzDet" aria-live="polite">' + wzEmb(gn) + '<h3>' + esc(r.n) + '</h3><div class="chips">' + (WZ_EASY[r.n] ? '<span class="wzb d1">Facile</span>' : '') + (gn === 'Andromorphes' ? '<span class="wzb mj">Peuple du monde</span>' : '') + '</div>' +
'<p>' + esc(ds) + '</p>' + (gn && WZ_RH[gn] && WZ_RACE[r.n] ? '<p class="hint">' + esc(WZ_RH[gn]) + '</p>' : '') + (v.lore ? '<p>' + esc(v.lore) + '</p>' : '');
var rows = '<dt>Bonus</dt><dd>' + esc(asiText(r)) + '</dd><dt>Vitesse</dt><dd>' + esc(r.sp) + '</dd><dt>Taille</dt><dd>' + sz + (d && d.size ? ' · ' + esc(d.size.replace(/ \((Minuscule|Petite|Moyenne|Grande)\)/, '')) : '') + '</dd>';
if (d && d.age) rows += '<dt>Âge</dt><dd>' + esc(d.age) + '</dd>';
var lg = v.langs || (d && d.langs); if (lg) rows += '<dt>Langues</dt><dd>' + esc(lg) + '</dd>';
h += '<dl class="wzfacts">' + rows + '</dl><h4>Capacités</h4><ul class="wztr">';
if (d) {
var skip = v.skip || [];
d.tr.filter(function (t) { return skip.indexOf(t[0]) < 0; }).concat(v.tr || []).forEach(function (t) { h += '<li><b>' + esc(t[0]) + '</b> — ' + esc(t[1]) + '</li>'; });
} else {
h += r.tr.map(function (t) { var hp = wzTrHelp(t); return '<li><b>' + esc(t) + '</b>' + (hp ? ' — ' + esc(hp) : '') + '</li>'; }).join('');
}
h += '</ul>';
if (d && d.lore) h += '<details class="wzg"><summary>Le peuple et sa culture</summary><p>' + esc(d.lore) + '</p></details>';
return h + wzNames(d) + '<p class="hint">Les bonus de race s\'ajoutent à tes caractéristiques à l\'étape suivante.</p></aside>';
}
function wzClsDet(n) {
var c = n && classByName(n), k = n && CD[n], w = n && WZ_CLS[n];
if (!c || !k || !w) return '<aside class="wzdet empty" id="wzDet"><p class="hint">Touche une classe dans la liste : sa fiche s\'affiche ici (rôle, points de vie, maîtrises, équipement de départ).</p></aside>';
var avg = Math.floor(c.dv / 2) + 1;
var sk = k.skn + ' compétence' + (k.skn > 1 ? 's' : '') + (k.skl ? ' parmi : ' + k.skl : ' au choix');
return '<aside class="wzdet" id="wzDet" aria-live="polite"><h3>' + esc(n) + '</h3><div class="chips"><span class="wzb d' + w.d + '">' + wzDots(w.d) + '</span>' + (c.cast ? '<span class="wzb imp">Lance des sorts</span>' : '') + '</div>' +
'<p><i>' + esc(w.r) + '</i></p><p>' + esc(w.t) + '</p>' +
'<dl class="wzfacts"><dt>Dé de vie</dt><dd>d' + c.dv + ' par niveau</dd><dt>PV niveau 1</dt><dd>' + c.dv + ' + mod. de Constitution</dd><dt>PV ensuite</dt><dd>1d' + c.dv + ' (ou ' + avg + ') + mod. de Constitution</dd>' +
'<dt>Armures</dt><dd>' + esc(k.arm) + '</dd><dt>Armes</dt><dd>' + esc(k.wp) + '</dd><dt>Outils</dt><dd>' + esc(k.tools) + '</dd><dt>Sauvegardes</dt><dd>' + esc(k.sv) + '</dd><dt>Compétences</dt><dd>' + esc(sk) + '</dd></dl>' +
'<h4>Équipement de départ</h4><ul class="wztr">' + k.eq.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' +
(k.extra ? '<p>' + esc(k.extra) + '</p>' : '') +
'<p class="hint">Ces choix d\'équipement et de compétences se règlent ensuite sur ta fiche. Une « maîtrise » veut dire que tu ajoutes ton bonus de maîtrise quand tu t\'en sers.</p></aside>';
}
function wzSubFoc() {
var f = wiz.foc;
if (!f || wiz[f[0]] !== f[1]) f = wiz.sub ? ['sub', wiz.sub] : wiz.sub2 ? ['sub2', wiz.sub2] : null;
return f;
}
function wzSubDet() {
var f = wzSubFoc();
if (!f) return '<aside class="wzdet empty" id="wzDet"><p class="hint">Touche un choix dans la liste : son explication et ce qu\'il t\'apporte s\'affichent ici.</p></aside>';
var def = f[0] === 'sub' ? subDef(wiz.cls) : sub2Def(wiz.cls), d = def && def.o[f[1]];
if (!def) return '';
var h2 = '<aside class="wzdet" id="wzDet" aria-live="polite"><h3>' + esc(f[1]) + '</h3><div class="chips"><span class="wzb imp">' + esc(def.l) + '</span></div><p>' + esc(WZ_OPT[f[1]] || '') + '</p>';
if (Array.isArray(d)) {
h2 += '<h4>Ce que tu gagnes en montant de niveau</h4><ul class="wztr">' + d.filter(function (x) { return x[1] && !/^Sorts? (de )?(domaine|serment|cercle)$/i.test(x[1]) && x[1] !== 'Liste de sorts étendue'; }).map(function (x) {
return '<li class="' + (x[0] > wiz.lv ? 'lock' : '') + '"><b>Niveau ' + x[0] + ' · ' + esc(x[1]) + '</b>' + (x[2] ? ' — ' + esc(String(x[2])) : '') + (x[0] > wiz.lv ? ' <span class="sm">(plus tard)</span>' : '') + '</li>';
}).join('') + '</ul>';
} else if (d && !WZ_OPT[f[1]]) h2 += '<h4>En jeu</h4><p>' + esc(String(d)) + '</p>';
return h2 + '<p class="hint">Tu pourras changer ce choix plus tard avec ton MJ.</p></aside>';
}
function wzTip(t) { return '<p class="wztip"><b>Pour débuter</b> ' + t + '</p>'; }
function wzBody() {
var s = wiz.step, h = '', r = raceByName(wiz.race);
if (s === 0) {
h = '<h2>Crée ton personnage</h2><p>On va le faire ensemble, en 6 petites étapes. Aucun mauvais choix : tu pourras tout modifier ensuite dans « Ma fiche ». Si tu hésites, garde la proposition « recommandée ».</p>' +
'<ol class="wzlist"><li>Donne-lui un nom et une idée de personnalité.</li><li>Choisis sa race (son peuple).</li><li>Choisis sa classe (son métier).</li><li>Fixe son niveau et sa spécialité.</li><li>Répartis ses 6 caractéristiques (on te propose la meilleure répartition).</li><li>Ajoute si tu veux sa personnalité et son apparence.</li><li>Vérifie le résumé et crée-le.</li></ol>' +
'<h3>Les mots à connaître</h3>' + WZ_GLOSS.map(function (g) { return '<details class="wzg"><summary>' + esc(g[0]) + '</summary><p style="white-space:pre-line">' + esc(g[1]) + '</p></details>'; }).join('') +
wzTip('Pas besoin de tout comprendre maintenant. Tu apprendras en jouant, et le MJ est là pour t\'aider.');
} else if (s === 1) {
h = '<h2>Qui est ton personnage ?</h2><label class="wzf">Nom<input type="text" id="wzName" maxlength="40" value="' + esc(wiz.name) + '" placeholder="Ex. Ilyana"></label>' +
'<div class="btnrow"><button type="button" class="btn sm" data-wiz="rname">Propose-moi un nom</button></div>' +
'<label class="wzf">Son histoire en quelques mots (facultatif)<textarea id="wzConcept" rows="4" placeholder="D\'où vient-il ? Que veut-il ? Quel est son petit défaut ?">' + esc(wiz.concept) + '</textarea></label>' +
'<div class="rowf">' + avatar(wiz.img, wiz.name || '?', 'pj', 'lg') + '<label class="btn sm" style="display:inline-flex;align-items:center">Ajouter une image (facultatif)<input type="file" accept="image/*" id="wzFile" hidden></label></div>' +
wzTip('Trois idées simples : un but (retrouver quelqu\'un, devenir riche…), une qualité (courageux, drôle…), un défaut (têtu, peureux…). C\'est ce qui rend un personnage vivant.');
} else if (s === 2) {
var rg = null; if (r) RACES.forEach(function (g) { if (g.o.indexOf(r) >= 0) rg = g; });
h = '<h2>Choisis sa race</h2><p class="hint">C\'est le peuple de ton personnage. Touche une race : sa fiche s\'affiche à côté (allure, caractère, bonus, capacités). Le badge <span class="wzb d1">Facile</span> signale les plus simples à jouer.</p><div class="wzmd"><div class="wzlist2">' + RACES.map(function (g) {
return '<div><h3>' + esc(g.g) + '</h3><p class="hint">' + esc(WZ_RH[g.g] || '') + '</p></div><div class="wzgrid">' + g.o.map(function (o) {
return '<button type="button" class="wzcard' + (o.n === wiz.race ? ' on' : '') + '" data-wiz="race" data-v="' + esc(o.n) + '" aria-pressed="' + (o.n === wiz.race) + '"><b>' + esc(o.n) + '</b>' + (WZ_EASY[o.n] ? '<span class="wzb d1">Facile</span>' : (g.g === 'Andromorphes' ? '<span class="wzb mj">Peuple du monde</span>' : '')) +
'<span class="sm">' + esc(asiText(o)) + ' · ' + esc(o.sp) + '</span></button>';
}).join('') + '</div>';
}).join('') + '</div>' + wzRaceDet(r, rg) + '</div>' + wzTip('Pas sûre ? « Humain » ou « Nain des collines » sont des valeurs sûres. Les bonus de race s\'ajoutent à tes caractéristiques plus tard.');
} else if (s === 3) {
var names = CLASSES.map(function (c) { return c.n; }), L = wiz.like;
h = '<h2>Choisis sa classe</h2><p class="hint">C\'est le métier de ton personnage. Qu\'est-ce que tu aimerais faire ?</p><div class="chips" role="group" aria-label="Ce que j\'aime">' +
WZ_LIKES.map(function (l) { return '<button type="button" class="chip' + (L === l[0] ? ' on' : '') + '" data-wiz="like" data-v="' + l[0] + '" aria-pressed="' + (L === l[0]) + '">' + esc(l[1]) + '</button>'; }).join('') + '</div><div class="wzmd"><div class="wzlist2"><div class="wzgrid">' +
names.filter(function (n) { return WZ_CLS[n]; }).sort(function (a, b) { var ma = L && WZ_CLS[a].l.indexOf(L) >= 0 ? 0 : 1, mb = L && WZ_CLS[b].l.indexOf(L) >= 0 ? 0 : 1; return ma - mb; }).map(function (n) {
var c = classByName(n), d = WZ_CLS[n], dim = L && d.l.indexOf(L) < 0;
return '<button type="button" class="wzcard' + (n === wiz.cls ? ' on' : '') + (dim ? ' dim' : '') + '" data-wiz="cls" data-v="' + esc(n) + '" aria-pressed="' + (n === wiz.cls) + '"><b>' + esc(n) + '</b><span class="wzb d' + d.d + '">' + wzDots(d.d) + '</span>' +
'<span class="sm"><i>' + esc(d.r) + '</i> · d' + c.dv + ' de vie' + (c.cast ? ' · lance des sorts' : '') + '</span><span class="sm muted">' + esc(d.t) + '</span></button>';
}).join('') + '</div></div>' + wzClsDet(wiz.cls) + '</div>' + wzTip('Pour une première partie, Guerrier, Paladin, Barbare et Roublard sont les plus faciles. Les lanceurs de sorts demandent un peu plus de lecture, mais on t\'aidera.');
} else if (s === 4) {
var cd = subDef(wiz.cls), c2 = sub2Def(wiz.cls), gl = wzGroupLv();
h = '<h2>Son niveau</h2><div class="wzlv"><button type="button" class="btn" data-wiz="lv" data-v="-1" aria-label="Moins un niveau">−</button><b id="wzLv">Niveau ' + wiz.lv + '</b><button type="button" class="btn" data-wiz="lv" data-v="1" aria-label="Plus un niveau">+</button></div>' +
'<p class="hint">Le groupe est actuellement niveau ' + gl + '. Demande à ton MJ à quel niveau tu commences.</p>';
var parts = '';
[[cd, 'sub'], [c2, 'sub2']].forEach(function (p) {
var def = p[0], key = p[1];
if (!def || (key === 'sub2' && !sub2On(def, wiz.sub))) return;
if (wiz.lv < def.lv) { parts += '<p class="wzinfo"><b>' + esc(def.l) + '</b> : tu le choisiras au niveau ' + def.lv + '.' + (WZ_CAT[def.l] ? ' ' + esc(WZ_CAT[def.l]) : '') + '</p>'; return; }
parts += '<div><h3>' + esc(def.l) + ' <span class="sm muted">(obligatoire)</span></h3><p class="wzinfo"><b>C\'est quoi ?</b> ' + esc(WZ_CAT[def.l] || 'Une spécialité de ta classe.') + '</p></div><div class="wzgrid1">' + Object.keys(def.o).map(function (o) {
return '<button type="button" class="wzcard' + (o === wiz[key] ? ' on' : '') + '" data-wiz="sel" data-v="' + key + '|' + esc(o) + '" aria-pressed="' + (o === wiz[key]) + '"><b>' + esc(o) + '</b><span class="sm">' + esc(WZ_OPT[o] || (Array.isArray(def.o[o]) ? '' : String(def.o[o]))) + '</span></button>';
}).join('') + '</div>' + (wiz[key] ? '' : '<p class="hint">Choisis-en une pour continuer. Tu pourras la changer plus tard avec ton MJ.</p>');
});
if (!cd && !c2) h += '<p class="wzinfo">Ta classe n\'a pas de spécialité à choisir pour l\'instant.</p>';
else h += '<div class="wzmd"><div class="wzlist2">' + parts + '</div>' + wzSubDet() + '</div>';
h += wzTip('Les niveaux 1 à 3 sont idéals pour apprendre : moins de pouvoirs, donc moins de règles à retenir.');
} else if (s === 5) {
wzSync();
var fn = wzFreeN(), pr = WZ_PRI[wiz.cls] || [], md = wiz.mode, miss = wzMissing();
var modes = [['std', 'Tableau standard'], ['roll', '🎲 Tirer au sort ici (4d6)'], ['manual', '✍️ J\'ai mes propres dés']];
h = '<h2>Ses caractéristiques</h2><p class="hint">Choisis comment obtenir tes 6 valeurs. Rien n\'est rempli à ta place : tu décides.</p><details class="wzg"><summary>À quoi servent les scores et le modificateur ? (à lire)</summary><p style="white-space:pre-line">' + esc(WZ_ABTXT) + '</p></details>' +
'<div class="btnrow">' + modes.map(function (m) { return '<button type="button" class="chip' + (md === m[0] ? ' on' : '') + '" data-wiz="mode" data-v="' + m[0] + '" aria-pressed="' + (md === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div>';
if (md === 'std') h += '<p class="wzinfo">Tableau standard : place chacune de ces valeurs une seule fois : <b>15, 14, 13, 12, 10, 8</b>. Si tu prends une valeur déjà utilisée, les deux caractéristiques s\'échangent.</p>';
else if (md === 'manual') h += '<p class="wzinfo">Tu as lancé tes dés en vrai ? Écris tes 6 résultats (de 3 à 18) à côté de chaque caractéristique, <b>avant</b> les bonus de race. Rien n\'est imposé.</p>';
else if (!wiz.pool) h += '<p class="wzinfo">On lance 4 dés à 6 faces six fois ; pour chaque jet on garde les 3 meilleurs dés. Un seul tirage par personnage, ensuite tu places les valeurs où tu veux.</p><div class="btnrow"><button type="button" class="btn primary" data-wiz="roll">🎲 Lancer les dés</button></div>';
else h += '<p class="wzinfo"><b>Ton tirage :</b> ' + wiz.rolls.map(function (r) { return '<b>' + r.v + '</b> <span class="sm muted">(' + r.d.join(' ') + ')</span>'; }).join(' · ') + '<br><span class="sm muted">Un seul tirage par personnage. Place les valeurs où tu veux (chacune une seule fois).</span></p>';
var pool = md === 'manual' ? null : wzPool().filter(function (v, i, arr) { return arr.indexOf(v) === i; }).sort(function (x, y) { return y - x; });
var dis = md === 'roll' && !wiz.pool;
h += '<div class="wzab">' + ABIL.map(function (a) {
var k = a[0], bonus = (r && r.asi[k]) || 0, fr = wiz.free.indexOf(k) >= 0 ? 1 : 0, has = wzHas(k), fin = wzFinal(k), star = pr.indexOf(k) < 2;
var ctl = md === 'manual' ? '<input type="number" inputmode="numeric" min="3" max="20" data-wzab="' + k + '" value="' + (has ? int(wiz.ab[k], 0) : '') + '" placeholder="—" aria-label="Valeur de base ' + a[1] + '" style="width:4.5em">' :
'<select data-wzab="' + k + '"' + (dis ? ' disabled' : '') + ' aria-label="Valeur de base ' + a[1] + '"><option value="">—</option>' + pool.map(function (v) { return '<option' + (has && int(wiz.ab[k], 0) === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>';
return '<div class="wzabrow"><div><b>' + WZ_AB[k][0] + ' (' + a[1] + ')</b>' + (star ? ' <span class="wzb imp">Important pour ta classe</span>' : '') + '<span class="sm muted">' + esc(WZ_AB[k][1]) + '</span></div>' +
'<label>Base' + ctl + '</label>' +
'<span class="wzbon">' + (bonus + fr ? '+' + (bonus + fr) + ' race' : '—') + '</span><span class="wzfin">' + (has ? '<b>' + fin + '</b> <span class="sm">(' + sgn(mod10(fin)) + ')</span>' : '<span class="muted">—</span>') + '</span></div>';
}).join('') + '</div>';
h += '<div class="btnrow"><button type="button" class="btn sm" data-wiz="abrec"' + (md === 'manual' && miss ? ' disabled' : (dis ? ' disabled' : '')) + '>💡 Appliquer la répartition conseillée pour ' + esc(wiz.cls) + '</button><button type="button" class="btn sm" data-wiz="abclear">Tout effacer</button></div>' +
'<p class="hint">Facultatif : « conseillée » range tes valeurs dans l\'ordre qui aide ta classe. Tu peux ensuite tout modifier' + (md === 'manual' ? ' (il faut avoir rempli les 6 cases)' : '') + '.</p>';
if (fn) {
var blocked = r && r.n === 'Demi-elfe' ? ['cha'] : [];
h += '<h3>Bonus de ta race : +1 à ' + fn + ' caractéristiques au choix</h3><div class="chips" role="group" aria-label="Bonus au choix">' + ABIL.filter(function (a) { return blocked.indexOf(a[0]) < 0 && !(r && r.asi[a[0]]); }).map(function (a) {
var on = wiz.free.indexOf(a[0]) >= 0;
return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-wiz="free" data-v="' + a[0] + '" aria-pressed="' + on + '">' + a[1] + ' +1</button>';
}).join('') + '</div><p class="hint">' + wiz.free.length + ' / ' + fn + ' choisies (obligatoire).</p>';
}
var ap = wzAsiPts();
if (ap) {
h += '<h3>Bonus de niveau : +' + ap + ' points à répartir</h3><p class="hint">Aux niveaux 4, 8, 12, 16 et 19 (en plus pour certaines classes), on gagne +2 points de caractéristique. Pour ton niveau ' + wiz.lv + ' : <b>' + ap + ' points</b> (maximum 20 par caractéristique). Placés : <b>' + wzAsiUsed() + ' / ' + ap + '</b>. Tu peux aussi les laisser pour plus tard avec ton MJ.</p><div class="wzab">' + ABIL.map(function (a) {
var k = a[0], n = int(wiz.asi[k], 0);
return '<div class="wzabrow"><div><b>' + a[1] + '</b></div><span></span><span class="wzbon"><button type="button" class="btn sm" data-wiz="asi" data-v="' + k + '|-1"' + (n <= 0 ? ' disabled' : '') + ' aria-label="Retirer un point à ' + a[1] + '">−</button> +' + n + ' <button type="button" class="btn sm" data-wiz="asi" data-v="' + k + '|1"' + (wzAsiUsed() >= ap || !wzHas(k) || wzFinal(k) >= 20 ? ' disabled' : '') + ' aria-label="Ajouter un point à ' + a[1] + '">+</button></span><span class="wzfin">' + (wzHas(k) ? '<b>' + wzFinal(k) + '</b> <span class="sm">(' + sgn(mod10(wzFinal(k))) + ')</span>' : '—') + '</span></div>';
}).join('') + '</div><div class="btnrow"><button type="button" class="btn sm" data-wiz="asirec"' + (miss ? ' disabled' : '') + '>Répartition conseillée des points</button></div>';
}
if (miss || wiz.free.length !== fn) h += '<p class="hint err">Pour continuer : ' + (miss ? 'remplis les ' + miss + ' caractéristique(s) restante(s)' : '') + (miss && wiz.free.length !== fn ? ' et ' : '') + (wiz.free.length !== fn ? 'choisis ton bonus de race' : '') + '.</p>';
h += wzTip('Le nombre entre parenthèses (par exemple +2) est le modificateur : c\'est lui que tu ajoutes à chaque jet de d20 lié à cette caractéristique. Le gros nombre ne sert qu\'à le calculer. Un +2 ou +3 dans la caractéristique principale de ta classe, c\'est excellent.');
} else if (s === 6) {
wiz.sh = wiz.sh || {};
var Fw = function (p, l, o) { return shsF('data-wzs', p, l, wiz.sh, o); };
h = '<h2>Les détails de ton personnage</h2><p class="hint">Tout est facultatif : tu pourras le remplir ou le changer plus tard dans « Ma fiche ». Passe cette étape si tu veux jouer tout de suite.</p>' +
'<div class="shg">' + Fw('hist', 'Historique (son passé, son métier d\'avant)', { ph: 'Ex. Ermite, Soldat, Artiste…' }) + Fw('align', 'Alignement', { ph: 'Ex. Neutre bon' }) + '</div>' +
Fw('pers.traits', 'Traits de personnalité', { ta: 1, ph: 'Comment est-il avec les autres ?' }) + Fw('pers.ideaux', 'Idéaux', { ta: 1, ph: 'Ce en quoi il croit' }) +
Fw('pers.liens', 'Liens', { ta: 1, ph: 'Les gens ou les lieux qui comptent pour lui' }) + Fw('pers.defauts', 'Défauts', { ta: 1, ph: 'Sa faiblesse, sa peur, son vice' }) +
'<div class="shg">' + Fw('age', 'Âge') + Fw('taille', 'Taille') + Fw('yeux', 'Yeux') + Fw('cheveux', 'Cheveux') + '</div>' +
Fw('apparence', 'Son apparence', { ta: 1, ph: 'Cicatrice, vêtements, démarche…' }) +
wzTip('Trois idées suffisent : un trait, un idéal, un défaut. Le MJ pourra s\'en servir pendant l\'histoire.');
} else {
wzSync();
var cl = wzCalc(), sc = wzScores(), pb = cl.pb;
h = '<h2>' + esc(wiz.name || 'Ton personnage') + '</h2><p><b>' + esc(wiz.race) + ' · ' + esc(wiz.cls) + ' niveau ' + wiz.lv + (wiz.sub || wiz.sub2 ? ' (' + esc([wiz.sub, wiz.sub2].filter(Boolean).join(', ')) + ')' : '') + '</b></p>' +
'<div class="wzstat"><div><span class="sm muted">Points de vie</span><b>' + cl.hp + '</b></div><div><span class="sm muted">Classe d\'armure</span><b>' + cl.ac + '</b></div><div><span class="sm muted">Initiative</span><b>' + sgn(cl.b) + '</b></div><div><span class="sm muted">Vitesse</span><b>' + esc((r && r.sp) || '9 m') + '</b></div><div><span class="sm muted">Bonus de maîtrise</span><b>+' + pb + '</b></div></div>' +
'<div class="wzscores">' + ABIL.map(function (a) { return '<div><span class="sm muted">' + a[1] + '</span><b>' + sc[a[0]] + '</b><span class="sm">' + sgn(mod10(sc[a[0]])) + '</span></div>'; }).join('') + '</div>' +
'<h3>Attaques</h3><p>' + (cl.atk.length ? cl.atk.map(function (a) { return esc(a.n) + ' ' + (a.b >= 0 ? '+' : '') + a.b + ' (' + esc(a.d + ' ' + a.t) + ')'; }).join(' · ') : 'Aucune attaque d\'arme.') + '</p>' +
'<details class="wzg"><summary>Équipement de départ</summary><p>' + esc((cl.eq || '').replace(/\n+/g, ', ')) + '</p></details>' +
'<details class="wzg"><summary>Race et capacités</summary><p style="white-space:pre-wrap">' + esc(cl.traits || '') + '</p></details>' +
(cl.sorts ? '<details class="wzg" data-spkwz="1"' + (SPKO.wz ? ' open' : '') + '><summary>Sorts proposés</summary>' + spkProposed(cl.sorts, 'wz') + '<p style="white-space:pre-wrap">' + esc(cl.sorts) + '</p></details>' : '') +
(Object.keys(wiz.sh || {}).length ? '<details class="wzg"><summary>Détails de la fiche</summary><p>' + esc(['hist', 'align'].map(function (k) { return shsGet(wiz.sh, k); }).filter(Boolean).join(' · ') || 'Personnalité et apparence renseignées.') + '</p></details>' : '') +
(wiz.concept.trim() ? '<details class="wzg"><summary>Son histoire</summary><p style="white-space:pre-wrap">' + esc(wiz.concept) + '</p></details>' : '') +
wzTip('Tout est modifiable ensuite dans « Ma fiche » (sorts, image, équipement, notes). Pour les sorts, le MJ t\'aidera à choisir au premier tour de jeu.') +
(wiz.msg ? '<div class="msg err" role="alert">' + esc(wiz.msg) + '</div>' : '');
}
return h;
}
function renderWiz() {
var el = $('pvWiz');
if (!el) return;
var s = wiz.step, last = s === WZ_STEPS.length - 1;
el.innerHTML = '<div class="wzwrap' + (s === 2 || s === 4 ? '' : ' nrw') + '">' + wzHead() + '<div class="wzbody">' + wzBody() + '</div><div class="wznav">' +
(s > 0 ? '<button type="button" class="btn" data-wiz="back">Retour</button>' : '<button type="button" class="btn" data-wiz="close">Annuler</button>') +
(last ? '<button type="button" class="btn primary" data-wiz="create">Créer mon personnage</button>' : '<button type="button" class="btn primary" data-wiz="next"' + (wzOk() ? '' : ' disabled') + '>' + (s === 0 ? 'Commencer' : 'Suivant') + '</button>') + '</div></div>';
}
function wzCreate() {
var race = raceByName(wiz.race), cl = wzCalc(), sc = wzScores(), id = uid(), classes = [{ n: wiz.cls, lv: wiz.lv, sub: wiz.sub, sub2: wiz.sub2 }];
if (!wiz.name.trim() || !race || !wiz.cls || !wzSubOk()) { wiz.msg = 'Il manque encore des choix : reviens aux étapes précédentes.'; renderWiz(); return; }
var atk = cl.atk.map(function (a) { return { n: a.n, b: a.b, d: a.d, t: a.t }; });
var v = { name: wiz.name.trim(), race: wiz.race, classes: classes, ac: cl.ac, hp: cl.hp, b: cl.b, speed: race.sp, ab: sc, traits: trMerge(cl.traits || '', trRefOf(wiz.race, classes)).text, equip: cl.eq || '', sorts: cl.sorts || '', abil: wiz.concept.trim(), atk: atk };
var x = { race: v.race, classes: classes, classe: wiz.cls, sub: wiz.sub, sub2: wiz.sub2, niveau: wiz.lv, ab: sc, speed: v.speed, traits: v.traits, equip: v.equip, sorts: v.sorts, abil: v.abil, atk: atk, ac: v.ac, hp: v.hp, b: v.b };
if (wiz.sh && Object.keys(wiz.sh).length) x.sheet = JSON.parse(JSON.stringify(wiz.sh));
var e = { id: id, tags: ['PJ'], kind: 'pj', name: v.name, ac: v.ac, hp: v.hp, b: v.b, notes: composeNotes('pj', v), img: wiz.img, cat: ROLE_CAT['PJ'], type: '', z: race.z || 'M', fp: '', ct: 'pj', x: x };
libSave(e);
if (!libById(id)) { lib.push(normLib(Object.assign({}, e), id)); sortLib(); }
pv.pid = id;
try { localStorage.setItem(PC_LS, id); } catch (er) { /* ignoré */ }
wiz.open = false;
pvEMsg = 'Personnage créé ! Pour l\'ajuster (image, sorts, notes), touche le crayon en haut de cette case.'; pvFEd = false;
asgBind(id); announce(); render(); renderPlayer();
pvtGoSec('pvEditBox');
var b = $('pvEditBox'); if (b) { b.open = true; renderPvEdit(); try { b.scrollIntoView({ block: 'start' }); } catch (er) { /* ignoré */ } }
}
function wzAct(a, v) {
if (a === 'open') { wzOpen(); return; }
if (a === 'close') { wiz.open = false; renderPlayer(); return; }
if (a === 'next') { if (wzOk() && wiz.step < WZ_STEPS.length - 1) { wiz.step++; if (wiz.step === 5) wzSync(); } }
else if (a === 'back') { if (wiz.step > 0) wiz.step--; }
else if (a === 'race') { wiz.race = v; wiz.free = []; wzSync(); }
else if (a === 'cls') { if (wiz.cls !== v) { wiz.cls = v; wiz.sub = ''; wiz.sub2 = ''; wiz.foc = null; wzSync(); } }
else if (a === 'sel') { var sp = String(v).split('|'); wiz[sp[0]] = sp.slice(1).join('|'); wiz.foc = [sp[0], wiz[sp[0]]]; if (sp[0] === 'sub' && !sub2On(sub2Def(wiz.cls), wiz.sub)) wiz.sub2 = ''; }
else if (a === 'like') { wiz.like = wiz.like === v ? '' : v; }
else if (a === 'lv') { wiz.lv = Math.max(1, Math.min(20, wiz.lv + int(v, 0))); wzSync(); var cd = subDef(wiz.cls), c2 = sub2Def(wiz.cls); if (cd && wiz.lv < cd.lv) wiz.sub = ''; if (c2 && wiz.lv < c2.lv) wiz.sub2 = ''; }
else if (a === 'abrec') { wzApplyRec(); }
else if (a === 'abclear') { wiz.ab = {}; wiz.free = []; wiz.asi = {}; }
else if (a === 'mode') { wiz.mode = v; wiz.ab = {}; wiz.free = []; wiz.asi = {}; }
else if (a === 'roll') { if (!wiz.pool) { wiz.rolls = [wzRoll4(), wzRoll4(), wzRoll4(), wzRoll4(), wzRoll4(), wzRoll4()]; wiz.pool = wiz.rolls.map(function (r) { return r.v; }); wiz.ab = {}; wiz.free = []; wiz.asi = {}; } }
else if (a === 'asi') { var pp = String(v).split('|'), dl = int(pp[1], 0); wiz.asiTouched = true; var cur = int(wiz.asi[pp[0]], 0) + dl; if (cur >= 0 && (dl < 0 || (wzAsiUsed() < wzAsiPts() && wzFinal(pp[0]) < 20))) wiz.asi[pp[0]] = cur; }
else if (a === 'asirec') { wiz.asi = {}; wiz.asi = wzAsiDef(); }
else if (a === 'free') { var i = wiz.free.indexOf(v), n = wzFreeN(); if (i >= 0) wiz.free.splice(i, 1); else { if (wiz.free.length >= n) wiz.free.shift(); wiz.free.push(v); } }
else if (a === 'rname') { wiz.name = WZ_SYL[0][Math.floor(Math.random() * WZ_SYL[0].length)] + WZ_SYL[1][Math.floor(Math.random() * WZ_SYL[1].length)]; }
else if (a === 'create') { wzCreate(); return; }
renderWiz();
try { var w = $('pvWiz'); if (w && (a === 'next' || a === 'back')) w.scrollIntoView({ block: 'start' }); if ((a === 'race' || a === 'sel' || a === 'cls') && window.innerWidth < 900) { var dt = $('wzDet'); if (dt) dt.scrollIntoView({ block: 'start', behavior: 'smooth' }); } } catch (er) { /* ignoré */ }
}
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-wiz]') : null;
if (b && b.getAttribute('data-wiz') === 'open' && gated() && !(asg && asg.create)) return;
if (b) wzAct(b.getAttribute('data-wiz'), b.getAttribute('data-v'));
});
document.addEventListener('input', function (ev) {
var t = ev.target;
if (t && t.getAttribute && t.getAttribute('data-wzs') && t.closest('#pvWiz')) { wiz.sh = wiz.sh || {}; shsSet(wiz.sh, t.getAttribute('data-wzs'), t.type === 'number' ? (t.value === '' ? '' : int(t.value, 0)) : t.value.trim()); return; }
if (!t || !t.id) return;
if (t.id === 'wzName') { wiz.name = t.value; var nb = document.querySelector('#pvWiz [data-wiz=next]'); if (nb) nb.disabled = !wzOk(); }
else if (t.id === 'wzConcept') wiz.concept = t.value;
});
document.addEventListener('change', function (ev) {
var t = ev.target;
if (!t) return;
if (t.id === 'wzFile' && t.files && t.files[0]) { fileToDataURL(t.files[0], function (url) { wiz.img = url; renderWiz(); }); return; }
var sk = t.getAttribute && t.getAttribute('data-wzsel');
if (sk) { wiz[sk] = t.value; renderWiz(); return; }
var ak = t.getAttribute && t.getAttribute('data-wzab');
if (ak) {
if (t.value === '') { delete wiz.ab[ak]; renderWiz(); return; }
var nv = int(t.value, 0);
if (wiz.mode === 'manual') { wiz.ab[ak] = Math.max(3, Math.min(20, nv)); renderWiz(); return; }
var old = wzHas(ak) ? int(wiz.ab[ak], 0) : null, used = [], cnt = wzPool().filter(function (v) { return v === nv; }).length;
ABIL.forEach(function (a) { if (a[0] !== ak && wzHas(a[0]) && int(wiz.ab[a[0]], 0) === nv) used.push(a[0]); });
if (used.length >= cnt && used.length) { if (old === null) delete wiz.ab[used[0]]; else wiz.ab[used[0]] = old; }
wiz.ab[ak] = nv; renderWiz();
}
});
var SC_ENV = [['prairie', 'Prairie'], ['foret', 'Forêt'], ['montagne', 'Montagne'], ['grotte', 'Grotte'], ['donjon', 'Donjon'], ['desert', 'Désert'], ['neige', 'Neige'], ['marais', 'Marais'], ['plage', 'Plage'], ['ville', 'Ville (nuit)'], ['taverne', 'Taverne'], ['ruines', 'Ruines (nuit)']];
function scGrad(id, a, b) { return '<linearGradient id="scg-' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>'; }
function scRect(id) { return '<rect width="100" height="100" fill="url(#scg-' + id + ')"/>'; }
function scTrees(list, col, trunk) {
return list.map(function (t) { return '<rect x="' + (t[0] - .6) + '" y="' + t[1] + '" width="1.2" height="' + t[2] * .5 + '" fill="' + trunk + '"/><path d="M' + t[0] + ' ' + (t[1] - t[2]) + 'L' + (t[0] + t[2] * .45) + ' ' + t[1] + 'L' + (t[0] - t[2] * .45) + ' ' + t[1] + 'Z" fill="' + col + '"/><path d="M' + t[0] + ' ' + (t[1] - t[2] * .7) + 'L' + (t[0] + t[2] * .55) + ' ' + (t[1] + t[2] * .3) + 'L' + (t[0] - t[2] * .55) + ' ' + (t[1] + t[2] * .3) + 'Z" fill="' + col + '" opacity=".9"/>'; }).join('');
}
function scDots(list, col, r, op) { return list.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] || r) + '" fill="' + col + '" opacity="' + (op || 1) + '"/>'; }).join(''); }
function scBg(env) {
var s = '', i, x;
switch (env) {
case 'foret':
s = scGrad('f', '#2f6b4a', '#a7d49a') + scRect('f') + scTrees([[8, 46, 30], [22, 44, 26], [40, 46, 32], [62, 45, 28], [78, 47, 34], [93, 45, 26]], '#1d4d34', '#3c2a1c') +
'<rect y="48" width="100" height="52" fill="#3c7a40"/><path d="M0 60 Q25 54 50 60 T100 58 V100 H0Z" fill="#2f6a37"/>' + scTrees([[12, 78, 36], [88, 80, 38]], '#163d29', '#2e2014') + scDots([[30, 70, 1], [55, 85, 1.2], [70, 66, .9]], '#e8e47a', 1, .8);
break;
case 'montagne':
s = scGrad('m', '#6aa6e0', '#e8f2fb') + scRect('m') + '<path d="M-5 58 L18 18 L34 44 L50 10 L72 50 L88 24 L105 58Z" fill="#7d8798"/><path d="M18 18 L24 28 L19 26 L15 31Z M50 10 L57 24 L51 21 L46 26Z M88 24 L92 31 L88 29 L84 33Z" fill="#fff"/>' +
'<path d="M-5 70 L14 44 L30 62 L52 38 L75 64 L95 46 L105 70Z" fill="#59647a"/><rect y="62" width="100" height="38" fill="#7b7466"/><path d="M0 68 Q30 62 60 70 T100 66 V100 H0Z" fill="#6a6358"/>' + scDots([[15, 85, 3], [85, 90, 4], [50, 95, 3]], '#8a8272', 1, .8);
break;
case 'grotte':
s = scGrad('g', '#16121c', '#3b2f33') + scRect('g') + '<path d="M0 0H100V12 L94 0 L88 16 L80 2 L72 20 L62 3 L52 14 L42 0 L34 22 L24 4 L14 18 L6 2 L0 12Z" fill="#0d0a12"/>' +
'<rect y="52" width="100" height="48" fill="#4a3d3a"/><path d="M0 60 Q30 54 55 60 T100 58 V100 H0Z" fill="#3b312e"/><path d="M6 100 L12 80 L18 100Z M80 100 L87 76 L94 100Z M44 100 L48 86 L52 100Z" fill="#2a2220"/>' +
'<path d="M20 52 L23 40 L26 52Z M70 52 L73 36 L77 52Z" fill="#59b6ff" opacity=".9"/><circle cx="23" cy="48" r="9" fill="#59b6ff" opacity=".12"/><circle cx="73" cy="46" r="11" fill="#59b6ff" opacity=".12"/>';
break;
case 'donjon':
s = scGrad('d', '#2c2a35', '#4a4655') + scRect('d');
for (i = 0; i < 9; i++) s += '<line x1="0" y1="' + i * 6 + '" x2="100" y2="' + i * 6 + '" stroke="#1d1b24" stroke-width=".4"/>';
for (i = 0; i < 12; i++) s += '<line x1="' + (i * 9 + (i % 2) * 4) + '" y1="0" x2="' + (i * 9 + (i % 2) * 4) + '" y2="50" stroke="#1d1b24" stroke-width=".3"/>';
s += '<rect y="50" width="100" height="50" fill="#37333f"/>';
for (i = 0; i < 8; i++) s += '<line x1="0" y1="' + (50 + i * i * .9 + 3) + '" x2="100" y2="' + (50 + i * i * .9 + 3) + '" stroke="#26232e" stroke-width=".4"/>';
for (x = -20; x <= 120; x += 14) s += '<line x1="' + x + '" y1="100" x2="' + (50 + (x - 50) * .45) + '" y2="50" stroke="#26232e" stroke-width=".3"/>';
s += [15, 85].map(function (px) { return '<rect x="' + (px - .6) + '" y="22" width="1.2" height="10" fill="#5a3b24"/><path d="M' + px + ' 14 Q' + (px + 3) + ' 20 ' + px + ' 23 Q' + (px - 3) + ' 20 ' + px + ' 14Z" fill="#ff9a2e"/><circle cx="' + px + '" cy="20" r="12" fill="#ff9a2e" opacity=".14"/>'; }).join('');
break;
case 'desert':
s = scGrad('s', '#f0a55a', '#fbe3a8') + scRect('s') + '<circle cx="76" cy="20" r="9" fill="#fff3c4"/><circle cx="76" cy="20" r="14" fill="#fff3c4" opacity=".3"/><path d="M0 50 Q25 38 50 48 T100 44 V100 H0Z" fill="#e8b66a"/><path d="M0 62 Q30 52 62 62 T100 58 V100 H0Z" fill="#dba557"/><rect y="68" width="100" height="32" fill="#cf9647"/>' +
'<path d="M14 62 V50 M14 56 H10 V50 M14 54 H18 V48" stroke="#4d7a3a" stroke-width="1.6" fill="none" stroke-linecap="round"/>' + scDots([[40, 80, 1], [70, 88, 1.2], [20, 90, 1]], '#a9772f', 1, .6);
break;
case 'neige':
s = scGrad('n', '#9fc2e6', '#f2f7fc') + scRect('n') + '<path d="M0 46 Q25 38 50 46 T100 42 V100 H0Z" fill="#e3edf6"/>' + scTrees([[10, 46, 24], [26, 45, 20], [84, 44, 26], [94, 46, 20]], '#3f6b5a', '#4a3a2a') + '<rect y="56" width="100" height="44" fill="#f4f8fc"/><path d="M0 64 Q30 58 60 64 T100 62 V100 H0Z" fill="#e6eef6"/>';
for (i = 0; i < 34; i++) s += '<circle cx="' + ((i * 37) % 100) + '" cy="' + ((i * 53) % 100) + '" r=".55" fill="#fff" opacity=".9"/>';
break;
case 'marais':
s = scGrad('ma', '#7e8c58', '#c2c98a') + scRect('ma') + '<ellipse cx="30" cy="40" rx="45" ry="6" fill="#e8ecc0" opacity=".35"/><ellipse cx="75" cy="36" rx="40" ry="5" fill="#e8ecc0" opacity=".3"/>' +
'<path d="M10 52 V28 M10 38 L4 30 M10 34 L16 26 M82 52 V24 M82 36 L76 28 M82 31 L90 22" stroke="#3c3426" stroke-width="1.4" fill="none" stroke-linecap="round"/><rect y="50" width="100" height="50" fill="#4a5a35"/><path d="M0 62 Q30 56 60 62 T100 60 V100 H0Z" fill="#3b4e2f"/>' +
'<ellipse cx="30" cy="80" rx="22" ry="7" fill="#556d52" opacity=".9"/><ellipse cx="74" cy="72" rx="18" ry="5" fill="#556d52" opacity=".9"/>' + scDots([[22, 80, 2], [38, 82, 1.6], [70, 72, 1.6]], '#8fb36a', 1, .9);
break;
case 'plage':
s = scGrad('p', '#63c0f0', '#cdeefa') + scRect('p') + '<circle cx="20" cy="16" r="7" fill="#fff6c2"/><rect y="36" width="100" height="18" fill="#2e9ccc"/><path d="M0 46 Q12 42 25 46 T50 46 T75 46 T100 46" stroke="#bfeaf7" stroke-width=".7" fill="none"/><path d="M0 54 Q25 50 50 54 T100 52 V100 H0Z" fill="#f2deaa"/><rect y="64" width="100" height="36" fill="#e8cd90"/>' +
'<path d="M88 66 V30 Q86 24 78 26 M88 32 Q92 24 100 28 M88 32 Q84 22 90 20" stroke="#6b4a2a" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M88 30 Q80 22 74 30 M88 30 Q96 22 102 30" stroke="#3a8a4a" stroke-width="2.2" fill="none" stroke-linecap="round"/>' + scDots([[30, 80, 1.4], [60, 90, 1.2], [14, 92, 1]], '#d6b878', 1, .9);
break;
case 'ville':
s = scGrad('v', '#141a3a', '#5a4a7a') + scRect('v') + scDots([[10, 8], [30, 14], [55, 6], [78, 12], [90, 5], [44, 18]], '#fff', .5, .9) + '<circle cx="84" cy="14" r="5" fill="#fdf3c8"/>';
[[0, 30, 14], [12, 22, 12], [26, 34, 10], [38, 26, 14], [54, 32, 11], [67, 20, 13], [82, 30, 10], [92, 24, 12]].forEach(function (b) {
s += '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + (52 - b[1]) + '" fill="#1e2040"/>';
for (var wy = b[1] + 4; wy < 48; wy += 6) for (var wx = b[0] + 2; wx < b[0] + b[2] - 2; wx += 4) s += '<rect x="' + wx + '" y="' + wy + '" width="1.6" height="2.4" fill="' + (((wx * 7 + wy * 3) % 5) < 2 ? '#ffd873' : '#33375e') + '"/>';
});
s += '<rect y="52" width="100" height="48" fill="#3d3a4e"/>';
for (i = 0; i < 7; i++) s += '<path d="M0 ' + (56 + i * 7) + ' H100" stroke="#2c2a3a" stroke-width=".4"/>';
break;
case 'taverne':
s = scGrad('t', '#5a3a22', '#7b5230') + scRect('t');
for (i = 0; i < 18; i++) s += '<line x1="' + i * 6 + '" y1="0" x2="' + i * 6 + '" y2="52" stroke="#3f2916" stroke-width=".4"/>';
s += '<rect y="52" width="100" height="48" fill="#8a5d34"/>';
for (i = 0; i < 6; i++) s += '<line x1="0" y1="' + (56 + i * i * 1.4) + '" x2="100" y2="' + (56 + i * i * 1.4) + '" stroke="#5e3d20" stroke-width=".5"/>';
s += '<rect x="38" y="16" width="24" height="30" fill="#2a1a10"/><path d="M42 46 Q50 22 58 46Z" fill="#ff8c2a"/><path d="M45 46 Q50 32 55 46Z" fill="#ffd45e"/><circle cx="50" cy="38" r="22" fill="#ff9a2e" opacity=".14"/>' +
'<ellipse cx="12" cy="52" rx="5" ry="7" fill="#6e4524"/><ellipse cx="88" cy="52" rx="5" ry="7" fill="#6e4524"/><path d="M7 48 H17 M7 55 H17 M83 48 H93 M83 55 H93" stroke="#3a2412" stroke-width=".6"/>';
break;
case 'ruines':
s = scGrad('r', '#0f1430', '#3a4a78') + scRect('r') + scDots([[8, 8], [24, 16], [48, 6], [66, 14], [90, 8], [36, 24], [78, 24], [58, 4]], '#fff', .5, .9) + '<circle cx="80" cy="16" r="6" fill="#f4efd8"/><circle cx="82" cy="14.5" r="5.2" fill="#0f1430" opacity=".18"/>' +
'<rect y="52" width="100" height="48" fill="#2c4a3a"/><path d="M0 60 Q30 54 60 60 T100 58 V100 H0Z" fill="#244036"/>' +
'<rect x="10" y="26" width="6" height="28" fill="#8e8a9a"/><rect x="8" y="24" width="10" height="3" fill="#a29eb0"/><rect x="40" y="36" width="6" height="18" fill="#7c7888"/><path d="M38 36 L48 36 L46 33 L41 34Z" fill="#a29eb0"/><rect x="70" y="22" width="6" height="32" fill="#8e8a9a"/><rect x="68" y="20" width="10" height="3" fill="#a29eb0"/><rect x="82" y="44" width="10" height="10" fill="#6c6878"/>';
break;
default:
s = scGrad('pr', '#79c7f0', '#e4f5fc') + scRect('pr') + '<circle cx="82" cy="14" r="7" fill="#fff6c2"/><circle cx="82" cy="14" r="12" fill="#fff6c2" opacity=".25"/><ellipse cx="22" cy="16" rx="10" ry="3" fill="#fff" opacity=".85"/><ellipse cx="30" cy="14" rx="7" ry="3" fill="#fff" opacity=".85"/><ellipse cx="58" cy="24" rx="9" ry="2.6" fill="#fff" opacity=".8"/>' +
'<path d="M0 44 Q20 34 40 42 T80 40 T100 44 V100 H0Z" fill="#8bcf6e"/><path d="M0 54 Q30 46 60 54 T100 52 V100 H0Z" fill="#6cb85a"/><rect y="62" width="100" height="38" fill="#58a64a"/>' +
scDots([[12, 74], [34, 88], [58, 70], [80, 84], [90, 66], [24, 94]], '#ffe14d', 1) + scDots([[20, 70], [48, 92], [70, 76], [86, 92]], '#ff7a9c', 1);
}
return '<svg class="sc-svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + s + '</svg>';
}

var fxSeen = null, fxStart = 0;
var fxCap = '';
function setFx(k, src, dst, v, txt) { S.fx = { n: Date.now(), k: k, src: src || '', dst: dst || '', v: int(v, 0), txt: String(txt || '').slice(0, 160), cap: fxCap }; }
function isAlly(c) {
if (c.kind === 'pj') return true;
var o = c.owner ? byId(c.owner) : null;
if (o && o.kind === 'pj') return true;
var e = libFor(c), tg = (c.tags || []).concat(e && e.tags ? e.tags : []);
return tg.indexOf('Allié') >= 0 || tg.indexOf('Compagnon') >= 0 || tg.indexOf('Familier') >= 0;
}
function scState() {
if (!pv.sc) pv.sc = { m: 'main', pend: null, crit: null, txt: '', item: '', bonus: '', tk: '' };
return pv.sc;
}
function scOn() { var c = myC(); return !!c && pvtSceneOn(c); }
function scUnit(c, mode, me, tg, valid) {
var ally = isAlly(c), pj = c.kind === 'pj', down = c.hp <= 0, e = libFor(c), img = e && e.img ? e.img : '';
var pct = Math.max(0, Math.min(100, Math.round(c.hp / c.max * 100)));
var txt = (pj || mode === 'mj') ? c.hp + '/' + c.max + (c.temp ? ' (+' + c.temp + ')' : '') : healthWord(c);
var cls = 'sc-unit ' + (ally ? 'ally' : 'foe') + (S.activeId === c.id ? ' act' : '') + (down ? ' down' : '') + (tg && valid ? ' tgtable' : '') + (tg && !valid ? ' out' : '') + (me && c.id === me.id ? ' me' : '') + (mode === 'pv' && pv.tgt === c.id ? ' sel' : '');
return '<div class="' + cls + '" data-scu="' + esc(c.id) + '"' + (mode === 'pv' ? ' data-sc="unit:' + esc(c.id) + '" role="button" tabindex="0" aria-label="' + esc(c.name) + (S.activeId === c.id ? ' (son tour)' : '') + '"' : mode === 'mj' ? ' data-mtu="' + esc(c.id) + '" role="button" tabindex="0" aria-label="Cibler ' + esc(c.name) + '"' : '') + '>' +
'<div class="sc-por">' + (img ? '<img alt="" src="' + img + '">' : '<span class="ph">' + esc(initials(c.name)) + '</span>') + '</div>' +
'<div class="sc-name">' + esc(c.name) + '</div><div class="sc-hp ' + (pct <= 25 ? 'bad' : pct <= 50 ? 'warn' : '') + '"><i style="width:' + pct + '%"></i></div><div class="sc-hpt">' + esc(txt) + '</div>' +
(c.conds.length ? '<div class="sc-cond">' + c.conds.map(esc).join(', ') + '</div>' : '') + '</div>';
}
function scDlg(mode) {
var act = byId(S.activeId), c = mode === 'pv' ? myC() : null, sc = mode === 'pv' ? scState() : null, h = '';
var mine = !!(c && act && (act.id === c.id || act.owner === c.id));
if (!act && !S.won) h += '<div>' + (S.combatants.length ? (c ? 'Tu es dans le combat. <b>Le MJ n\'a pas encore lancé le premier tour.</b>' : '') : 'Aucun combattant pour l\'instant.') + '</div>';
if (mode === 'pv' && sc.m === 'target' && sc.pend && sc.pend.prof) { var pf = sc.pend.prof; h += '<div><b>Choisis ta cible</b> : ' + (pf.kind === 'foe' ? 'un ennemi' : 'un allié') + (mapOn() ? ' à portée (' + pf.cells + ' case' + (pf.cells > 1 ? 's' : '') + ', ' + fmtM(pf.cells) + ') et en vue' : '') + '. Les autres sont grisés.</div>'; }
if (mode === 'pv' && c && c.p && mapOn() && pv.tgt && byId(pv.tgt) && byId(pv.tgt).p) { var tt = byId(pv.tgt), dd0 = cheb(pvActor().p || c.p, tt.p); h += '<div class="sm">Cible : <b>' + esc(tt.name) + '</b> · à ' + dd0 + ' case' + (dd0 > 1 ? 's' : '') + ' (' + fmtM(dd0) + ')</div>'; }
if (mode === 'pv') { if (pv.msg && pv._mm !== pv.msg) { pv._mm = pv.msg; clearTimeout(pv._mt); pv._mt = setTimeout(function () { if (pv.msg === pv._mm) { pv.msg = ''; pv.err = false; pv._mm = ''; renderPlayer(); } }, 8000); }
if (pv.msg) h += '<div class="' + (pv.err ? 'err' : '') + '">' + esc(pv.msg) + '</div>'; else if (pv.pending) h += '<div class="sm">' + esc(pv.pending) + '</div>'; }
if (mode === 'mj' && mjPoke()) {
var ma = byId(S.activeId);
if (ma && mtMine(ma)) {
var hm = { atk: 'Choisis l\'attaque, puis touche la cible.', cap: 'Choisis une capacité.', leg: 'Actions légendaires : à la fin du tour d\'un autre.', rea: 'Quelle réaction ?', lair: 'Action de repaire.', mv: 'Glisse le pion sur la carte.', act: 'Quelle action ?', bon: 'Quelle action bonus ?' }[mt.m];
h += '<div>' + (hm ? esc(hm) : 'Que va faire <b>' + esc(ma.name) + '</b> ?') + '</div>';
}
}
return h;
}
function pvMySpells() {
var e = myEntry();
if (!e) return [];
return SP.filter(function (r) { return spHas(e, r); }).sort(function (a, b) { return (a.l - b.l) || a.n.localeCompare(b.n, 'fr'); });
}
function scSpellLine(r) {
var t = [r.l ? 'Niv. ' + r.l : 'Tour de magie', r.t];
if (r.dm) t.push('dégâts ' + r.dm + (r.dt ? ' ' + r.dt : ''));
if (r.hd) t.push('soin ' + r.hd);
if (r.sv) t.push('sauvegarde ' + r.sv);
if (r.at) t.push('jet d\'attaque');
if (r.k) t.push('concentration');
return t.filter(Boolean).join(' · ');
}
function spOff(r, ec) { var sk = spellKind(r); return (sk === 'a' && ec.a) || (sk === 'b' && ec.b) || (sk === 'r' && ec.r) || !!spAccess(myEntry(), r); }
function spHandHTML(sps, sc, ec) {
if (!sps.length) return '<p style="margin:0">Aucun sort repéré sur ta fiche. Ouvre « Sorts » (onglet Sorts &amp; objets) et choisis « Tous les sorts de ma classe ».</p>';
var lvls = [], f = sc.spf == null ? '' : String(sc.spf), e = myEntry();
sps.forEach(function (r) { if (lvls.indexOf(r.l) < 0) lvls.push(r.l); });
lvls.sort(function (a, b) { return a - b; });
if (f !== '' && lvls.indexOf(int(f, -1)) < 0) f = '';
var all0 = f === '' ? sps : sps.filter(function (r) { return r.l === int(f, -1); }), list = all0.slice(0, 40), n = list.length, h = '';
if (lvls.length > 1) h += '<div class="sp-lv" role="group" aria-label="Niveau de sort"><button type="button" data-sc="spf:" aria-pressed="' + (f === '') + '">Tous (' + sps.length + ')</button>' + lvls.map(function (l) { return '<button type="button" data-sc="spf:' + l + '" aria-pressed="' + (f === String(l)) + '">' + (l ? 'Niv. ' + l : 'Tours') + '</button>'; }).join('') + '</div>';
h += spModeHTML(sc);
if (spvGet(sc) === 'list') return h + spRowsHTML(list, all0, ec);
h += '<span class="sc-lbl" style="text-align:center">Survole une carte pour la lever, clique pour la lire en grand et la lancer.</span><div class="sp-hand"><div class="sp-fan" role="list" aria-label="Mes cartes de sorts">';
var spread = Math.min(4.5, 30 / Math.max(n, 1)), ov = n > 9 ? 104 : n > 6 ? 90 : 76;
h += list.map(function (r, i) {
var off = spOff(r, ec), mid = (n - 1) / 2, rot = n > 1 ? (i - mid) * spread : 0, dy = n > 10 ? 0 : Math.pow(i - mid, 2) * 1.4;
return '<div role="listitem" class="sp-cli"><div class="sp-card' + (off ? ' off' : '') + '" role="button" tabindex="0" data-sc="spc:' + r.ix + '" style="--rot:' + rot.toFixed(1) + 'deg;--dy:' + dy.toFixed(1) + 'px;--ov:' + ov + 'px" aria-label="' + esc(r.n) + ', ' + esc(scSpellLine(r)) + (off ? ' (action déjà utilisée)' : '') + '">' + pcCard(r, e, true, 'hand') + '</div></div>';
}).join('') + '</div></div>';
if (all0.length > n) h += '<p class="sc-lbl" style="text-align:center;margin:0">' + (all0.length - n) + ' autres sorts : choisis un niveau pour les voir.</p>';
return h;
}
function scSpellGo(r) {
var sc = scState(), e9 = myEntry();
if (e9) {
var pre9 = tkCast(e9, r, Math.max(r.l, int(($('pvslot') || {}).value, 0) || r.l), true).err;
if (pre9) { pv.msg = pre9; pv.err = true; renderPlayer(); return; }
}
if ((r.at || r.dm || r.hd || r.sv) && spProf(r).kind !== 'self') { sc.pend = { k: 'sp', ix: r.ix, prof: spProf(r) }; sc.m = 'target'; pv.msg = ''; renderPlayer(); }
else { sc.m = 'main'; pvCast(r); }
}
document.addEventListener('keydown', function (ev) {
if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.classList && ev.target.classList.contains('sp-card')) { ev.preventDefault(); ev.target.click(); }
});
function kid0() { var c = myC(), act = byId(S.activeId); return c && act && act.owner === c.id ? act : null; }
function scMenu() {
var sc = scState(), c = myC(), act = byId(S.activeId);
if (!c) return '';
var tk = S.activeId + ':' + S.round;
if (sc.tk !== tk) { sc.tk = tk; sc.m = 'main'; sc.pend = null; sc.mvp = null; }
var kid = act && act.owner === c.id ? act : null, me = kid || c, myTurn = !!(act && (act.id === c.id || kid));
var h = '<div class="sc-menu">';
if (sc.crit) {
return h + '<b>⭐ Coup critique !</b><span class="sc-lbl">Décris comment tu achèves ta cible (facultatif) : le MJ et la table le liront dans le journal.</span><input type="text" data-scin="txt" maxlength="140" aria-label="Comment tu l\'achèves" placeholder="Ex. : sa lame traverse la garde et…" value="' + esc(sc.txt) + '"><div class="sc-grid"><button type="button" class="sc-btn atk" data-sc="critok">⚔ Valider l\'attaque</button><button type="button" class="sc-btn back" data-sc="critskip">Sans texte</button></div></div>';
}
if (!S.activeId) {
var canEx = mapOn() && c.p && c.hp > 0 && !condHas(c, ZERO_SPD);
if (canEx && sc.m === 'move') return h + '<b>👣 Exploration</b><p style="margin:0">Touche une case de la carte pour t\'y rendre. Touche un objet pour l\'examiner, puis approche-toi pour l\'utiliser.</p><div class="sc-grid"><button type="button" class="sc-btn back" data-sc="m:main">✓ Terminer l\'exploration</button></div></div>';
return h + '<p style="margin:0">' + (S.won ? 'Le combat est terminé. Bravo, c\'est une victoire !' : 'Le MJ n\'a pas encore lancé le combat. Prépare tes sorts et tes ressources en dessous, ton menu d\'actions apparaîtra ici.') + '</p>' + (canEx ? '<div class="sc-grid"><button type="button" class="sc-btn act" data-sc="m:move">👣 Explorer / me déplacer</button></div>' : '') + '</div>';
}
var ec = ecoOf(me), ex = extraAtk(me);
var canA = !ec.a || (ec.n > 0 && ec.n < ex), canAny = !ec.a, canB = !ec.b, canR = !ec.r;
h += '<div class="ecobar" role="group" aria-label="Actions du tour"><span class="ecop' + (ec.a ? ' used' : '') + '">Action' + (ec.g ? ' ×' + (ec.g + 1) : '') + (ec.n ? ' · ' + ec.n + (ex > 1 ? '/' + ex : '') + ' attaque' + (ec.n > 1 ? 's' : '') : '') + '</span><span class="ecop' + (ec.b ? ' used' : '') + '">Action bonus</span><span class="ecop' + (ec.r ? ' used' : '') + '">Réaction</span></div>';
var back = '<button type="button" class="sc-btn back" data-sc="m:main">↩ Retour</button>';
if (me.pa) return h + padHTML(true) + '</div>';
h += lrHTML(me, true);
if (!pv.ar) h += oaPlayerHTML();
if (pv.ar && pv.ar.oa) return h + arHTML(true) + '</div>';
if (!myTurn) {
if (sc.m === 'target' && sc.pend) return h + '<div class="sc-grid"><button type="button" class="sc-btn back" data-sc="m:main">Annuler</button></div></div>';
var rsp = pvMySpells().filter(function (r) { return spellKind(r) === 'r'; });
return h + '<p style="margin:0">Ce n\'est pas ton tour. Tu peux toujours utiliser ta réaction si besoin.</p>' + (rsp.length ? '<span class="sc-lbl">Sorts de réaction :</span><div class="sc-list">' + rsp.map(function (r) {
return '<button type="button" class="sc-row-btn" data-sc="sp:' + r.ix + '"' + (canR && !spAccess(myEntry(), r) ? '' : ' disabled') + '><b>' + esc(r.n) + '</b><span class="t">' + esc(scSpellLine(r)) + '</span><span class="d">' + esc(String(r.x || '').slice(0, 170)) + (String(r.x || '').length > 170 ? '…' : '') + '</span></button>';
}).join('') + '</div>' : '') + (myEntry() && capList(myEntry()).some(function (q) { return q.eco === 'r' || q.k === 'inflex'; }) ? '<span class="sc-lbl">Capacités :</span><div class="sc-list">' + capBtns(myEntry(), me, false, 'sc', function (q) { return q.eco === 'r' || q.k === 'inflex'; }) + '</div>' : '') + '<div class="sc-grid"><button type="button" class="sc-btn act" data-pa="eco" data-k="r"' + (canR ? '' : ' disabled') + '>⚡ Utiliser ma réaction</button></div></div>';
}
if (me.hp <= 0 && !kid) return h + (dsOff(me) ? '<p style="margin:0">Tu es ' + (dsOff(me) === 'mort' ? 'mort' : 'stabilisé : pas de jet contre la mort') + '.</p></div>' : '<div class="sc-grid"><button type="button" class="sc-btn atk" data-pa="death">💀 Jet contre la mort</button></div></div>');
if (kid && kid.hp <= 0) return h + '<p style="margin:0">' + esc(kid.name) + ' est à terre.</p><div class="sc-grid"><button type="button" class="sc-btn end" data-pa="end">Terminer son tour</button></div></div>';
if (pv.ar) return h + arHTML(true) + '</div>';
if (sc.m === 'atk') {
var at = atksFor(me);
h += '<b>Attaquer</b><span class="sc-lbl">Choisis ton arme, puis ta cible. Tu règles ensuite ton jet (caractéristique, avantage…) et tu lances le d20, ou tu entres le résultat de ton dé.</span>';
h += '<div class="sc-list">' + (at.length ? at.map(function (x, i) {
var L = atkLbl(me, x, i);
return '<button type="button" class="sc-row-btn" data-sc="atk:' + i + '"' + (canA ? '' : ' disabled') + '><b>' + esc(x.n) + ' ' + sgn(L.b) + '</b><span class="d">' + (L.parts.length ? 'Dégâts : ' + partsTxt(L.parts) : 'Dégâts non renseignés sur la fiche') + ' · d20 ' + sgn(L.b) + (L.ab ? ' (' + L.ab + ')' : '') + ' contre la CA de la cible</span></button>';
}).join('') : '<p style="margin:0">Aucune attaque sur ta fiche. Utilise « Actions » pour décrire ce que tu fais.</p>') + '</div>' + back + '</div>';
return h;
}
if (kid && (sc.m === 'spell' || sc.m === 'kcap')) {
var ksp = mtSpecials(kid);
return h + '<b>✨ Capacités de ' + esc(kid.name) + '</b><span class="sc-lbl">Les capacités de ton compagnon, pas tes sorts : chacune utilise l\'action, l\'action bonus ou la réaction de ' + esc(kid.name) + '.</span><div class="sc-list">' + (ksp.length ? ksp.map(function (x, i) {
var cp = x.cap, used = cp ? int(kid.pw && kid.pw[cp.k], 0) : 0, off = cp && ((cp.t === 'rc' && used) || (cp.t === 'jr' && used >= cp.max));
var kd = x.kind === 'b' ? 'b' : x.kind === 'r' ? 'r' : 'a', kec = ecoOf(kid), spent = kd === 'a' ? !!kec.a : kd === 'b' ? !!kec.b : !!kec.r;
var tg = [kd === 'b' ? 'Action bonus' : kd === 'r' ? 'Réaction' : 'Action'];
if (cp && cp.t === 'rc') tg.push('Recharge ' + rcTurns(cp.thr) + ' tour' + (rcTurns(cp.thr) > 1 ? 's' : '') + ' : ' + (used ? 'revient dans ' + used : 'prêt'));
if (cp && cp.t === 'jr') tg.push((cp.max - Math.min(cp.max, used)) + '/' + cp.max + ' par ' + (cp.r === 'jour' ? 'jour' : cp.r));
return '<button type="button" class="sc-row-btn" data-sc="kcap:' + i + '"' + (off || spent ? ' disabled' : '') + '><b>' + esc(x.n) + '</b><span class="t">' + esc(tg.join(' · ')) + '</span><span class="d">' + esc(x.t) + '</span></button>';
}).join('') : '<p style="margin:0">Aucune capacité spéciale sur la fiche de ' + esc(kid.name) + '. Utilise « Actions » pour décrire ce qu\'il fait.</p>') + '</div><div class="sc-grid">' + back + '</div></div>';
}
if (sc.m === 'spell') {
var sps = pvMySpells();
return h + '<b>Sorts</b>' + spHandHTML(sps, sc, ec) + back + '</div>';
}
if (sc.m === 'item') {
return h + '<b>Utiliser un objet</b><span class="sc-lbl">Quel objet utilises-tu ? (potion, parchemin, outil…)</span><input type="text" data-scin="item" maxlength="100" aria-label="Objet utilisé" placeholder="Ex. : potion de soin" value="' + esc(sc.item) + '"><div class="sc-grid"><button type="button" class="sc-btn obj" data-sc="item"' + (canAny ? '' : ' disabled') + '>🧪 Utiliser (action)</button>' + back + '</div></div>';
}
if (sc.m === 'act') {
h += '<b>Actions</b><div class="sc-grid">' + ['Esquive', 'Foncer', 'Se désengager', 'Se cacher'].map(function (x) { return '<button type="button" class="sc-btn act" data-sc="std:' + esc(x) + '"' + (canAny ? '' : ' disabled') + '>' + esc(x) + '</button>'; }).join('') + '<button type="button" class="sc-btn act" data-sc="aid"' + (canAny ? '' : ' disabled') + '>🤝 Aider un allié</button></div>';
var ecX = ecoOf(me);
h += '<span class="sc-lbl">Deux actions ce tour (Fougue d\'action, Hâte…) ?</span><div class="sc-grid"><button type="button" class="sc-btn act" data-sc="xact"' + (myTurn && ecX.a && ecX.g < 2 ? '' : ' disabled') + '>➕ Action supplémentaire' + (ecX.g ? ' (' + ecX.g + ' prise' + (ecX.g > 1 ? 's' : '') + ')' : '') + '</button></div>';
h += '<span class="sc-lbl">Action bonus ou réaction (décris ce que tu fais) :</span><input type="text" data-scin="bonus" maxlength="120" aria-label="Description" placeholder="Facultatif" value="' + esc(sc.bonus) + '"><div class="sc-grid"><button type="button" class="sc-btn act" data-sc="bonus:b"' + (canB ? '' : ' disabled') + '>Action bonus</button><button type="button" class="sc-btn act" data-sc="bonus:r"' + (canR ? '' : ' disabled') + '>Réaction</button></div>' + back + '</div>';
return h;
}
if (sc.m === 'move' && mapOn()) {
var tot = mvTotal(me), left = mvLeft(me), prone = condHas(me, 'À terre') && me.hp > 0, mp = sc.mvp, half = Math.floor(tot / 2);
h += '<b>Se déplacer</b>';
if (!me.p) return h + '<p style="margin:0">Ton pion n\'est pas encore placé sur la carte (demande au MJ).</p><div class="sc-grid">' + back + '</div></div>';
if (me.md) return h + '<p style="margin:0">Ton déplacement est terminé pour ce tour.</p><div class="sc-grid">' + back + '</div></div>';
if (tot === 0) return h + '<p style="margin:0">Ta vitesse est à 0 (état ou PV à 0) : tu ne peux pas te déplacer.</p><div class="sc-grid">' + back + '</div></div>';
if (prone) h += '<p style="margin:0">Tu es <b>à terre</b> : ramper coûte double. Te relever coûte la moitié de ta vitesse (' + half + ' cases).</p><div class="sc-grid"><button type="button" class="sc-btn act" data-sc="mvstand"' + (left < half ? ' disabled' : '') + '>🧍 Me relever (−' + half + ')</button></div>';
if (mp) {
var after = left - mp.cost;
if (mp.far) h += '<p style="margin:0">📍 Destination trop loin (' + mp.total + ' cases de trajet) : tu avances <b>au maximum</b> sur le chemin le plus court, la suite est en pointillés.</p>';
h += '<p style="margin:0">Trajet jusqu\'à la case choisie : <b>' + mp.cost + '</b> case' + (mp.cost > 1 ? 's' : '') + ' (' + fmtM(mp.cost) + '), il t\'en restera <b>' + after + '</b>.</p>' + (mp.warn.length ? '<p style="margin:0;color:#FFB4A8">⚠ Quitter la portée de ' + mp.warn.map(esc).join(', ') + ' provoque une attaque d\'opportunité (sauf si tu te désengages).</p>' : '') +
'<div class="sc-grid"><button type="button" class="sc-btn obj" data-sc="mvok:1">✅ Valider : j\'ai fini de me déplacer</button>' + (after > 0 ? '<button type="button" class="sc-btn act" data-sc="mvok:0">➕ Valider, je continue à bouger</button>' : '') + '<button type="button" class="sc-btn back" data-sc="mvcancel">Changer de case</button></div>';
} else {
h += '<p style="margin:0">Il te reste <b>' + left + '</b> case' + (left > 1 ? 's' : '') + ' sur ' + tot + ' (' + fmtM(left) + '). Touche une case pour voir le trajet (le chemin évite murs et obstacles tout seul ; trop loin = tu avances au maximum), puis valide. Terrain difficile : 2 cases. Tu traverses tes alliés, pas les ennemis.</p><div class="sc-grid"><button type="button" class="sc-btn obj" data-sc="mvstay">✅ Je ne bouge pas : déplacement terminé</button>' + back + '</div>';
}
return h + '</div>';
}
if (sc.m === 'cap') {
var ceN = myEntry();
return h + '<b>💪 Capacités</b><span class="sc-lbl">Capacités de ta classe : chacune consomme une utilisation de tes ressources.</span><div class="sc-list">' + (ceN ? capBtns(ceN, me, myTurn, 'sc') : '') + '</div><div class="sc-grid">' + back + '</div></div>';
}
if (sc.m === 'run') {
return h + '<b>Fuir</b><p style="margin:0">Tu tentes de quitter le combat en courant. Le MJ est prévenu et décide si tu t\'échappes (cela te coûte ton action).</p><div class="sc-grid"><button type="button" class="sc-btn run" data-sc="run"' + (canAny ? '' : ' disabled') + '>🏃 Tenter de fuir</button>' + back + '</div></div>';
}
if (sc.m === 'target') {
return h + '<div class="sc-grid"><button type="button" class="sc-btn back" data-sc="m:main">Annuler</button></div></div>';
}
h += '<div class="sc-grid"><button type="button" class="sc-btn atk" data-sc="m:atk"' + (canA ? '' : ' disabled') + '>⚔ Attaquer</button>' + (kid ? (mtSpecials(kid).length ? '<button type="button" class="sc-btn mag" data-sc="m:kcap">✨ Capacités de ' + esc(kid.name) + '</button>' : '') : '<button type="button" class="sc-btn mag" data-sc="m:spell">✨ Sorts</button>') + '' + (!kid && capList(myEntry() || {}).length ? '<button type="button" class="sc-btn act" data-sc="m:cap">💪 Capacités</button>' : '') + '<button type="button" class="sc-btn obj" data-sc="m:item"' + (canAny ? '' : ' disabled') + '>🧪 Objet</button><button type="button" class="sc-btn act" data-sc="m:act">🛡 Actions / Aider</button>' + (mapOn() ? '<button type="button" class="sc-btn obj" data-sc="m:move"' + (me.md ? ' disabled' : '') + '>' + (me.md ? '✅ Déplacement terminé' : '👣 Se déplacer (' + mvLeft(me) + '/' + mvTotal(me) + ')') + '</button>' : '') + '<button type="button" class="sc-btn run" data-sc="m:run">🏃 Fuir</button><button type="button" class="sc-btn end" data-pa="end">⏭ Terminer mon tour</button></div></div>';
return h;
}
function scRoundHTML(mode) {
var act = byId(S.activeId), c = mode === 'pv' ? myC() : null, mine = !!(c && act && (act.id === c.id || act.owner === c.id));
var tx = act ? (mine ? 'À toi de jouer !' : 'Tour de ' + esc(act.name)) : (S.won ? 'Combat terminé' : 'Le combat n\'a pas commencé');
return '<div class="sc-round' + (mine ? ' mine' : '') + '"><span class="sc-rl">Round</span><b>' + S.round + '</b><span class="sc-rt">' + tx + '</span></div>';
}
function scFeedHTML() {
var lg = (S.log || []).slice(0, 12);
return '<section class="sc-jr" aria-label="Journal du combat"><b class="sc-jrt">📜 Journal</b>' + (lg.length ? '<ol class="sc-feed">' + lg.map(function (l, i) { var k = evKind(l); return '<li class="ev-' + k + (i === 0 ? ' new' : '') + '"><i aria-hidden="true">' + (EV_K[k] ? EV_K[k][0] : '•') + '</i><span>' + esc(evText(l)) + '</span></li>'; }).join('') + '</ol>' : '<p class="sm" style="margin:6px 10px">Rien pour l\'instant.</p>') + '</section>';
}
function scHTML(mode) {
var foes = [], allies = [], c = mode === 'pv' ? myC() : null, sc = mode === 'pv' ? scState() : null, actor = c ? pvActor() : null;
sorted().forEach(function (x) { (isAlly(x) ? allies : foes).push(x); });
var tg = mode === 'pv' && sc.m === 'target' && !sc.crit && !!sc.pend;
function row(a, cl) { return '<div class="sc-row ' + cl + '">' + a.map(function (x) { return scUnit(x, mode, c, tg, tg && actor ? tgtCheck(actor, x, sc.pend.prof) === '' : false); }).join('') + '</div>'; }
var field = mapOn() ? '<div class="sc-field mapmode">' + mapHTML(mode, c, sc) + '</div>' : '<div class="sc-field">' + row(foes, 'foes') + row(allies, 'allies') + '</div>';
return '<div class="scene" data-fx="' + (S.fx && S.fx.n ? S.fx.n : 0) + '"><div class="sc-bg">' + scBg(S.env) + '</div>' + field + '<div class="sc-left">' + scRoundHTML(mode) + '<div class="sc-dlg" aria-live="polite">' + scDlg(mode) + '</div>' + (mode === 'pv' ? scFeedHTML() + scMenu() + propPanelHTML() : mode === 'mj' && mjPoke() && byId(S.activeId) ? (mjLay === 'pv' ? scFeedHTML() : '') + mjMenuHTML(byId(S.activeId)) : '') + '</div>' + winHTML() + '</div>';
}
function scPlay(host, fx, el) {
function unit(id) { return id ? host.querySelector('[data-scu="' + id + '"]') : null; }
function por(u) { return u ? u.querySelector('.sc-por') : null; }
function add(p, cls, delay) { if (!p) return; p.classList.add(cls); p.style.animationDelay = ((delay - el) / 1000) + 's'; }
function pop(u, txt, kind, delay) { if (!u) return; var s = document.createElement('span'); s.className = 'sc-pop ' + kind; s.textContent = txt; s.style.animationDelay = ((delay - el) / 1000) + 's'; u.appendChild(s); }
function burst(u, cls, ch, n, delay) {
if (!u) return;
for (var i = 0; i < n; i++) { var s = document.createElement('span'); s.className = cls; s.textContent = ch; s.style.left = (8 + Math.round(Math.random() * 76)) + '%'; s.style.top = (20 + Math.round(Math.random() * 50)) + '%'; s.style.animationDelay = ((delay + i * 110 - el) / 1000) + 's'; u.appendChild(s); }
}
function jumpIn(p0, u0, u1, delay) {
if (host.querySelector('.mp-grid')) {
var r1 = u0.getBoundingClientRect(), r2 = u1.getBoundingClientRect(), dx = r2.left - r1.left, dy = r2.top - r1.top, L = Math.sqrt(dx * dx + dy * dy) || 1, mx = Math.min(L * 0.6, 42);
p0.style.setProperty('--jx', (dx / L * mx) + 'px'); p0.style.setProperty('--jy', (dy / L * mx) + 'px'); add(p0, 'fx-lunge', delay);
} else add(p0, u0.classList.contains('ally') ? 'fx-jump-up' : 'fx-jump-dn', delay);
}
var us = unit(fx.src), ut = unit(fx.dst), ps = por(us), pt = por(ut), k = fx.k, jump = us && us.classList.contains('ally') ? 'fx-jump-up' : 'fx-jump-dn';
if (fx.cap && (k === 'hit' || k === 'crit' || k === 'ko' || k === 'miss')) { pop(us || ut, '⚡ ' + fx.cap, 'crit', 0); burst(ut, 'sc-slash', '✶', 4, us && ut ? 280 : 0); }
if (k === 'move') { add(ps, 'fx-step', 0); burst(us, 'sc-dust', '●', 6, 0); pop(us, '👣', 'neutral', 150); }
else if (k === 'dash') { add(ps, 'fx-dash', 0); burst(us, 'sc-speed', '»', 6, 0); pop(us, 'Foncer !', 'good', 100); }
else if (k === 'dodge') { add(ps, 'fx-sway', 0); burst(us, 'sc-spark', '◌', 5, 0); pop(us, 'Esquive', 'neutral', 100); }
else if (k === 'diseng') { add(ps, 'fx-back', 0); burst(us, 'sc-spark', '↩', 5, 0); pop(us, 'Désengagement', 'neutral', 100); }
else if (k === 'hide') { add(ps, 'fx-hide', 0); burst(us, 'sc-dust', '…', 5, 0); pop(us, 'Se cache', 'neutral', 100); }
else if (k === 'help') { if (us && ut && us !== ut) jumpIn(ps, us, ut, 0); add(pt || ps, 'fx-help', 0); burst(ut || us, 'sc-gold', '✋', 6, 100); pop(ut || us, 'Aide !', 'good', 150); }
else if (k === 'ready') { add(ps, 'fx-cast', 0); pop(us, 'Se tient prêt', 'neutral', 100); }
else if (k === 'item') { add(ps, 'fx-cast', 0); burst(us, 'sc-gold', '🧪', 4, 0); pop(us, 'Objet', 'neutral', 100); }
else if (k === 'shield') { add(ps, 'fx-shield', 0); burst(us, 'sc-spark', '🛡', 4, 0); pop(us, fx.txt || '+5 CA', 'good', 150); }
else if (k === 'legend') { add(ps, 'fx-legend', 0); burst(us, 'sc-gold', '★', 10, 0); pop(us, 'Action légendaire !', 'crit', 100); if (fx.txt) pop(us, fx.txt, 'neutral', 700); }
else if (k === 'stand') { add(ps, 'fx-rise', 0); burst(us, 'sc-dust', '●', 4, 0); pop(us, 'Se relève', 'neutral', 100); }
else if (k === 'run') { add(ps, 'fx-run', 0); burst(us, 'sc-speed', '»', 6, 0); pop(us, 'Fuite !', 'neutral', 100); }
else if (k === 'turn') { add(ps, 'fx-turn', 0); pop(us, '▶ À lui', 'neutral', 150); }
else if (k === 'hit' || k === 'crit' || k === 'ko') {
var d0 = us && ut ? 280 : 0;
if (us && ut && us !== ut) jumpIn(ps, us, ut, 0);
add(pt, k === 'ko' ? 'fx-ko' : k === 'crit' ? 'fx-crit' : 'fx-hit', d0);
pop(ut, (k === 'crit' ? 'CRITIQUE ! ' : '') + (fx.v ? '−' + fx.v : ''), k === 'crit' ? 'crit' : '', d0 + 80);
} else if (k === 'heal') {
add(pt, 'fx-heal', 0); burst(ut, 'sc-plus', '+', 9, 0); pop(ut, fx.v ? '+' + fx.v : '+', 'good', 250);
} else if (k === 'miss') {
if (us && ut && us !== ut) jumpIn(ps, us, ut, 0);
add(pt, 'fx-dodge', us && ut ? 280 : 0); pop(ut, 'Raté !', 'neutral', 320);
} else if (k === 'cast') {
add(ps, 'fx-cast', 0); burst(ut || us, 'sc-spark', '✦', 7, 120);
} else if (k === 'prop') {
var pe = fx.dst ? host.querySelector('[data-prid="' + fx.dst + '"]') : null, bad = /^(⚠|✖)/.test(fx.txt || '');
if (pe) { add(pe, 'fx-pr', 0); burst(pe, bad ? 'sc-slash' : 'sc-gold', bad ? '✶' : '✦', 5, 60); }
pop(pe || us, fx.txt || '', bad ? 'crit' : 'good', 120);
}
}
function scFx(host) {
var fx = S.fx;
if (!fx || !fx.n) return;
var now = Date.now();
if (fx.n !== fxSeen) {
var first = fxSeen === null;
fxSeen = fx.n; fxStart = now;
if (first && Math.abs(now - fx.n) > 4000) { fxStart = 0; return; }
}
if (!fxStart) return;
var el = now - fxStart;
if (el > 2200) return;
scPlay(host, fx, el);
}
var tokPos = {}, tokBusy = {};
function tokReduced() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
function chaikin(pts, n) {
var i, j, out;
for (j = 0; j < n; j++) {
out = [pts[0]];
for (i = 0; i < pts.length - 1; i++) {
var a = pts[i], b = pts[i + 1];
out.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]);
}
out.push(pts[pts.length - 1]);
pts = out;
}
return pts;
}
function tokPath(c, oc) {
if (!c || !c.p || !oc || !mapOn()) return null;
var cd = cheb(oc, c.p);
if (cd < 1) return null;
var tmp = {}, k;
for (k in c) if (Object.prototype.hasOwnProperty.call(c, k)) tmp[k] = c[k];
tmp.p = [oc[0], oc[1]];
var ap;
try { ap = astar(tmp, c.p, moveCtx(tmp)); } catch (e) { ap = null; }
if (!ap || !ap.path.length || ap.path.length > 3 * cd + 4 || ap.path.length > 60) return null;
return [oc.slice()].concat(ap.path);
}
function tokSlide(el, id, c, oc, host, vis) {
var g = host.querySelector('.mp-grid');
if (tokReduced() || !g || !el.animate) return false;
var cell = g.getBoundingClientRect().width / Math.max(1, int(g.getAttribute('data-mpw'), 1));
var end = c.p, path;
if (vis && cell > 4) {
var o2 = [Math.round(end[0] + vis.dx / cell), Math.round(end[1] + vis.dy / cell)];
path = tokPath(c, o2);
if (path) path[0] = [end[0] + vis.dx / cell, end[1] + vis.dy / cell];
} else path = tokPath(c, oc);
if (!path || !(cell > 4)) return false;
var pts = chaikin(path, path.length > 2 ? 1 : 0), i, tot = 0, cum = [0], frames = [];
for (i = 1; i < pts.length; i++) { tot += Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2)); cum.push(tot); }
if (tot < 0.4) return false;
var dur = Math.max(160, Math.min(550, tot / 20 * 1000));
for (i = 0; i < pts.length; i++) frames.push({ offset: cum[i] / tot, transform: 'translate(' + ((pts[i][0] - end[0]) * cell).toFixed(2) + 'px,' + ((pts[i][1] - end[1]) * cell).toFixed(2) + 'px)' });
frames[frames.length - 1].transform = 'translate(0px,0px)';
var dx0 = vis ? vis.dx : (oc[0] - end[0]) * cell, dy0 = vis ? vis.dy : (oc[1] - end[1]) * cell;
pxMoved(el, id, dx0, dy0);
pxMv[id] = Date.now() + dur + 80;
el.classList.add('mv');
setTimeout(function () { if (!pxMv[id] || pxMv[id] <= Date.now()) el.classList.remove('mv'); }, dur + 100);
try { el.animate(frames, { duration: dur, easing: 'cubic-bezier(.25,.1,.6,1)' }); } catch (e) { return false; }
tokBusy[host.id + ':' + id] = Date.now() + dur;
return true;
}
function scRender(host, mode) {
if (!host || simple()) return;
var html = scHTML(mode), key = html.replace(/value="[^"]*"/g, '');
if (host.__key === key) return;
var ae = document.activeElement, keep = null;
if (ae && ae.getAttribute && host.contains(ae)) { var ka = ae.getAttribute('data-scin') ? 'data-scin' : ae.getAttribute('data-arin') ? 'data-arin' : ''; if (ka) keep = { a: ka, k: ae.getAttribute(ka), s: ae.selectionStart }; }
var sy = {}, old = {};
Array.prototype.forEach.call(host.querySelectorAll('.mp-scroll, .sc-list'), function (el, i) { sy[i] = [el.scrollLeft, el.scrollTop]; });
Array.prototype.forEach.call(host.querySelectorAll('.mp-tok'), function (el) { old[el.getAttribute('data-scu')] = el.getBoundingClientRect(); });
host.__key = key; host.innerHTML = html; arRestore();
Array.prototype.forEach.call(host.querySelectorAll('.mp-scroll, .sc-list'), function (el, i) { if (sy[i]) { el.scrollLeft = sy[i][0]; el.scrollTop = sy[i][1]; } });
Array.prototype.forEach.call(host.querySelectorAll('.mp-tok'), function (el) {
var uid0 = el.getAttribute('data-scu'), o = old[uid0], pk = host.id + ':' + uid0, cb = byId(uid0), pp = tokPos[pk];
if (!o) return;
var n = el.getBoundingClientRect(), dx = o.left - n.left, dy = o.top - n.top;
if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
var cellMoved = pp && cb && cb.p && pp[2] === (cb.fl | 0) && (pp[0] !== cb.p[0] || pp[1] !== cb.p[1]);
if (cellMoved && tokSlide(el, uid0, cb, [pp[0], pp[1]], host, tokBusy[pk] > Date.now() ? { dx: dx, dy: dy } : null)) return;
pxMoved(el, uid0, dx, dy);
tokBusy[pk] = Date.now() + 450;
el.style.transition = 'none'; el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
void el.offsetWidth;
el.style.transition = 'transform .45s cubic-bezier(.4,0,.2,1)'; el.style.transform = '';
});
S.combatants.forEach(function (c2) { if (c2 && c2.p && c2.id != null) tokPos[host.id + ':' + c2.id] = [c2.p[0], c2.p[1], c2.fl | 0]; });
if (keep) { var ne = host.querySelector('[' + keep.a + '="' + keep.k + '"]'); if (ne) { ne.focus(); try { if (keep.s != null) ne.setSelectionRange(keep.s, keep.s); } catch (x) { /* ignoré */ } } }
scFx(host);
}
function renderPvScene() {
var host = $('pvScene'), bar = $('pvView');
if (!host || !bar) return;
var c = myC(), on = !!c && !pvEdit && pvtSceneOn(c);
bar.hidden = true; host.hidden = !on;
$('pvMain').classList.toggle('sceneon', on);
$('viewPlayer').classList.toggle('scwide', on);
Array.prototype.forEach.call(bar.querySelectorAll('[data-pview]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-pview') === (pv.view === 'classic' ? 'classic' : 'scene'))); });
if (on) scRender(host, 'pv');
}
function renderMjScene() {
var box = $('mjSceneBox');
if (!box || !box.open || role === 'joueur' || simple()) return;
mjSyncCtl();
if (!mjm.paint && !mjm.drag) renderEd();
var sel = $('scEnv');
if (sel && sel.value !== (S.env || 'prairie') && document.activeElement !== sel) sel.value = S.env || 'prairie';
scRender($('mjScene'), 'mj');
mjToast();
}
function scRunPend(tid) {
var sc = scState(), p = sc.pend;
sc.pend = null; sc.m = 'main'; pv.tgt = tid;
if (!p) { renderPlayer(); return; }
if (p.k === 'atk') pvAttack(p.i);
else if (p.k === 'sp') { var r = spById(p.ix); if (r) pvCast(r); else renderPlayer(); }
else if (p.k === 'aid') { var tg = byId(tid); sendAction({ t: 'say', actor: pvActor().id, text: 'utilise l\'action Aider' + (tg ? ' (' + tg.name + ')' : ''), eco: 'a' }); }
}
function scSend(o) {
if (o.nat === 20 && (o.t === 'atk' || (o.t === 'spell' && o.at)) && scOn()) {
var sc = scState(); sc.crit = o; sc.txt = ''; sc.m = 'main'; pv.msg = ''; pv.pending = ''; renderPlayer(); return;
}
scState().m = 'main';
sendAction(o);
}
function scOnClick(e) {
var t = e.target && e.target.closest ? e.target.closest('[data-sc],[data-pview]') : null;
if (!t) {
var g = e.target && e.target.closest ? e.target.closest('#pvScene .mp-grid') : null;
if (g && myC() && scState().m === 'move') { var cell = mapCellAt(g, e); if (cell) scMoveTo(cell); return true; }
return false;
}
var vw = t.getAttribute('data-pview');
if (vw) { pv.view = vw === 'classic' ? 'classic' : 'scene'; try { localStorage.setItem(SCV_LS, pv.view); } catch (x) { /* ignoré */ } renderPlayer(); return true; }
var a = String(t.getAttribute('data-sc') || '').split(':'), k = a[0], sc = scState(), c = myC();
if (k === 'winclose') { winSeen = winKey(); renderPlayer(); return true; }
if (!c) return true;
var who = pvActor();
if (k === 'spc') { pzOpen(int(a[1], -1), true); return true; }
if (k === 'spf') { sc.spf = a[1] || ''; renderPlayer(); return true; }
if (k === 'spv') { spvSet(sc, a[1] === 'cards' ? 'cards' : 'list'); renderPlayer(); return true; }
if (k === 'm') { sc.m = a[1] || 'main'; sc.pend = null; sc.mvp = null; pv.msg = ''; pv.err = false; renderPlayer(); }
else if (k === 'unit') {
var id = a.slice(1).join(':');
if (sc.m === 'target' && sc.pend && !sc.crit) {
var why = tgtCheck(who, byId(id), sc.pend.prof);
if (why) { pv.msg = why; pv.err = true; renderPlayer(); }
else { pv.msg = ''; scRunPend(id); }
}
else { pv.tgt = pv.tgt === id ? '' : id; renderPlayer(); }
}
else if (k === 'atk') { var atk0 = atksFor(who)[int(a[1], 0)]; sc.pend = { k: 'atk', i: int(a[1], 0), prof: atkProf(atk0) }; sc.m = 'target'; pv.msg = ''; renderPlayer(); }
else if (k === 'sp') {
var r = spById(int(a[1], -1));
if (!r) return true;
scSpellGo(r);
}
else if (k === 'prop' || k === 'pclose' || k === 'pgo' || k === 'puse') propClick(a, sc, who);
else if (k === 'mvok') { var mp0 = sc.mvp; if (mp0) { sc.mvp = null; sc.m = 'main'; sendAction({ t: 'move', actor: who.id, to: mp0.to, done: a[1] === '1' ? 1 : 0 }); } }
else if (k === 'mvstay') { sc.mvp = null; sc.m = 'main'; sendAction({ t: 'move', actor: who.id, to: null, done: 1 }); }
else if (k === 'mvcancel') { sc.mvp = null; renderPlayer(); }
else if (k === 'oa') { var oen = oaEntry(a[1]); if (oen) arOpen(int(a[2], 0), oen.m, oen.id); }
else if (k === 'oai') { sendAction({ t: 'oaskip', actor: who.id, id: a[1] }); }
else if (k === 'mvstand') { sc.mvp = null; sendAction({ t: 'stand', actor: who.id }); }
else if (k === 'aid') { sc.pend = { k: 'aid', prof: { k: 'aid', cells: 1, kind: 'aid' } }; sc.m = 'target'; renderPlayer(); }
else if (k === 'xact') { sc.m = 'main'; sendAction({ t: 'say', actor: who.id, text: 'gagne une action supplémentaire (Fougue d\'action, Hâte…)', eco: 'x' }); }
else if (k === 'std') { sc.m = 'main'; sendAction({ t: 'say', actor: who.id, text: 'utilise l\'action ' + a.slice(1).join(':'), eco: 'a' }); }
else if (k === 'item') { var it = String(sc.item || '').trim().slice(0, 100); sc.item = ''; sc.m = 'main'; sendAction({ t: 'say', actor: who.id, text: 'utilise un objet' + (it ? ' : ' + it : ''), eco: 'a' }); }
else if (k === 'kcap' && kid0()) { var kd0 = kid0(), ksp0 = mtSpecials(kd0)[int(a[1], 0)]; if (ksp0) { sc.m = 'main'; sendAction({ t: 'say', actor: kd0.id, text: 'utilise ' + ksp0.n + ' : ' + String(ksp0.t || '').slice(0, 150), eco: ksp0.kind === 'b' ? 'b' : ksp0.kind === 'r' ? 'r' : 'a', capk: ksp0.cap ? ksp0.cap.k : '' }); } }
else if (k === 'bonus') { var bt = String(sc.bonus || '').trim().slice(0, 120), bk = a[1] === 'r' ? 'r' : 'b'; sc.bonus = ''; sc.m = 'main'; sendAction({ t: 'say', actor: who.id, text: 'utilise ' + (bk === 'b' ? 'son action bonus' : 'sa réaction') + (bt ? ' : ' + bt : ''), eco: bk }); }
else if (k === 'run') { sc.m = 'main'; sendAction({ t: 'say', actor: who.id, text: 'tente de fuir le combat !', eco: 'a' }); }
else if (k === 'critok' || k === 'critskip') {
var o = sc.crit; sc.crit = null;
if (o) { var fin = k === 'critok' ? String(sc.txt || '').trim().slice(0, 140) : ''; if (fin) o.fin = fin; sc.txt = ''; sendAction(o); }
}
return true;
}


var MZ_LS = 'tylchronicle-mapzoom', mapZ = 1;
try { var z0 = parseFloat(localStorage.getItem(MZ_LS)); if (z0 >= 0.4 && z0 <= 3) mapZ = z0; } catch (e) { /* ignoré */ }
function mzApply() { document.documentElement.style.setProperty('--mz', String(mapZ)); }
mzApply();
function zoomHTML() {
return '<span class="mp-zoom" role="group" aria-label="Zoom de la carte"><button type="button" data-mz="-" aria-label="Dézoomer" title="Dézoomer">−</button><b>' + Math.round(mapZ * 100) + ' %</b><button type="button" data-mz="+" aria-label="Zoomer" title="Zoomer">+</button><button type="button" data-mz="0" aria-label="Zoom normal" title="Zoom normal">⟲</button></span>';
}
function mzSet(z) {
z = Math.max(0.4, Math.min(3, Math.round(z * 100) / 100));
if (z === mapZ) return;
mapZ = z; mzApply();
try { localStorage.setItem(MZ_LS, String(mapZ)); } catch (e) { /* ignoré */ }
Array.prototype.forEach.call(document.querySelectorAll('.mp-zoom b'), function (b) { b.textContent = Math.round(mapZ * 100) + ' %'; });
try { if (role === 'joueur') renderPvScene(); else renderMjScene(); } catch (e2) { /* ignoré */ }
}
document.addEventListener('click', function (e) {
var b = e.target && e.target.closest ? e.target.closest('[data-mz]') : null;
if (!b) return;
e.preventDefault();
var k = b.getAttribute('data-mz');
mzSet(k === '0' ? 1 : mapZ * (k === '+' ? 1.2 : 1 / 1.2));
});
document.addEventListener('wheel', function (e) {
if (!(e.ctrlKey || e.metaKey) || !e.target || !e.target.closest || !e.target.closest('.mp-scroll')) return;
e.preventDefault();
mzSet(mapZ * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
}, { passive: false });

var LAY_LS = 'tylchronicle-mjlay', mjLay = 'side', mjToastKey = null, mjToastT = 0;
try { var lv0 = localStorage.getItem(LAY_LS); if (lv0 === 'side' || lv0 === 'wide' || lv0 === 'stack' || lv0 === 'pv') mjLay = lv0; } catch (e) { /* ignoré */ }
function applyLay() {
var vc = $('viewCombat');
if (!vc) return;
vc.classList.remove('lay-side', 'lay-wide', 'lay-stack', 'lay-pv'); vc.classList.add('lay-' + mjLay);
Array.prototype.forEach.call(document.querySelectorAll('[data-mjlay]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mjlay') === mjLay)); });
}
document.addEventListener('click', function (e) {
var b = e.target && e.target.closest ? e.target.closest('[data-mjlay]') : null;
if (!b) return;
mjLay = b.getAttribute('data-mjlay');
try { localStorage.setItem(LAY_LS, mjLay); } catch (x) { /* ignoré */ }
applyLay(); renderMjScene();
});
function mjToast() {
var el = $('mjToast'), head = S.log && S.log[0] ? String(S.log[0]) : '';
if (!el || !head || head === mjToastKey) return;
var first = mjToastKey === null;
mjToastKey = head;
if (first) return;
var cls = /tombe à 0/.test(head) ? 'ko' : /inflige| −\d/.test(head) ? 'hit' : /soigne| \+\d+ PV/.test(head) ? 'heal' : /rate\.|raté|rate /i.test(head) ? 'miss' : 'info';
el.className = 'mj-toast ' + cls; void el.offsetWidth; el.className = 'mj-toast show ' + cls;
el.textContent = head.replace(/^Round \d+ · /, '');
clearTimeout(mjToastT); mjToastT = setTimeout(function () { el.className = 'mj-toast ' + cls; }, 6000);
}
var lastHp = null, hpFl = {};
function hpFlash() {
var cur = {}, now = Date.now();
S.combatants.forEach(function (c) { cur[c.id] = c.hp; });
if (lastHp) S.combatants.forEach(function (c) {
var o = lastHp[c.id];
if (o != null && o !== c.hp) hpFl[c.id] = { cls: c.hp < o ? 'hpdn' : 'hpup', at: now };
});
lastHp = cur;
Object.keys(hpFl).forEach(function (id) {
var f = hpFl[id], el = now - f.at;
if (el > 900) { delete hpFl[id]; return; }
var li = document.querySelector('#list li.card[data-id="' + id + '"]');
if (li) { li.classList.add(f.cls); li.style.animationDelay = '-' + (el / 1000) + 's'; }
});
}
var _renderList69 = renderList;
renderList = function () { _renderList69(); hpFlash(); };
function mjTgtId() {
var a = byId(S.activeId);
if (!a || !mtMine(a)) return '';
var f = flows[a.id];
if (f && f.tgt) return f.tgt;
return mt.m === 'atk' || mt.m === 'cap' ? mt.tgt : '';
}
function mtPick(o) {
var a = byId(S.activeId);
if (!a || !mtMine(a) || o.id === a.id) return false;
var st0 = mtSt();
if (st0.m !== 'atk' && st0.m !== 'cap') return false;
if (o.hp <= 0) { mjm.note = o.name + ' est déjà à terre.'; renderMjScene(); return true; }
st0.tgt = o.id; st0.note = ''; mjm.note = '';
renderBar(); renderMjScene();
return true;
}
function scInit() {
applyLay();
mjMapInit();
edInit();
var sel = $('scEnv');
if (sel) {
sel.innerHTML = SC_ENV.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('');
sel.addEventListener('change', function () { S.env = sel.value; save(); render(); });
}
var box = $('mjSceneBox');
if (box) { box.open = true; box.addEventListener('toggle', function () { renderBar(); renderMjScene(); }); }
var mh = $('mjScene');
if (mh) {
mh.addEventListener('click', function (e) { var u = e.target && e.target.closest ? e.target.closest('[data-mtu]') : null; if (!u) return; var o = byId(u.getAttribute('data-mtu')); if (o && (mt.m === 'atk' || mt.m === 'cap')) mtPick(o); });
mh.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.hasAttribute && e.target.hasAttribute('data-mtu')) { e.preventDefault(); e.target.click(); } });
}
var pkc = $('mjPoke');
if (pkc) { pkc.checked = mjPk; pkc.addEventListener('change', function () { mjPk = pkc.checked; try { localStorage.setItem('tylchronicle-mjpoke', mjPk ? '1' : '0'); } catch (er) { /* ignoré */ } renderBar(); renderMjScene(); }); }
var host = $('pvScene');
if (host) {
host.addEventListener('input', function (e) {
var k = e.target && e.target.getAttribute ? e.target.getAttribute('data-scin') : '';
if (k) scState()[k] = e.target.value;
});
host.addEventListener('keydown', function (e) {
if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.getAttribute && e.target.getAttribute('role') === 'button') { e.preventDefault(); e.target.click(); }
else if (e.key === 'Enter' && e.target && e.target.getAttribute && e.target.getAttribute('data-scin') === 'txt') { var ok = host.querySelector('[data-sc="critok"]'); if (ok) ok.click(); }
});
}
}

var CELL_M = 1.5, winSeen = '', mjm = { tool: 'move', sel: '', paint: null, free: false, note: '' };
function mjFree() { return !S.activeId || mjm.free; }
var RW = [[/arc long|longbow/, 30], [/arc court|^arc\b|\barc\b|shortbow/, 16], [/arbal[eè]te lourde/, 20], [/arbal[eè]te de poing/, 6], [/arbal[eè]te/, 16], [/fronde|sarbacane/, 6], [/javelot|javeline/, 6], [/rocher|jet de|projectile|[eé]pine|crachat|distance/, 12]];
var REACH_RE = /pique|hallebarde|fouet|vouge|coutille|allonge|tentacule/;
var FL = 0, FLD = 0, FKEYS = ['bg', 'wl', 'iw', 'io', 'df', 'tr', 'fg', 'ex', 'ok', 'tp', 'am', 'pr'], MKEYS = ['on', 'w', 'h', 'ci', 'fa', 'fr', 'nm', 'f0', 'fl'];
function floorsN() { var M = S && S.map; return M && M.fl ? 1 + M.fl.length : 1; }
function floorLayers(M, i) { return i > 0 && M.fl && M.fl[i - 1] ? M.fl[i - 1] : M; }
function floorName(i) {
var M = S.map, n = M ? (i === 0 ? M.f0 : (M.fl[i - 1] || {}).nm) : '';
return n || (i === 0 ? (floorsN() > 1 ? 'Rez-de-chaussée' : 'Niveau unique') : 'Étage ' + i);
}
function floorView(M, i) {
var F = M.fl[i - 1], V = {};
FKEYS.forEach(function (k) { Object.defineProperty(V, k, { get: function () { return F[k]; }, set: function (v) { F[k] = v; }, enumerable: true }); });
MKEYS.forEach(function (k) { Object.defineProperty(V, k, { get: function () { return M[k]; }, set: function (v) { M[k] = v; }, enumerable: true }); });
return V;
}
function CM() { var M = S && S.map; return M && FL > 0 && M.fl && M.fl[FL - 1] ? floorView(M, FL) : M; }
function withFloor(i, fn) { var o = FL; FL = i; FLD++; try { return fn(); } finally { FLD--; FL = o; } }
function viewFloorNow() {
var n = floorsN(), f = 0;
if (n < 2) return 0;
if (role === 'joueur') { var a = pvActor(); f = a ? (a.fl | 0) : 0; }
else {
var act = byId(S.activeId), key = act ? act.id + ':' + (act.fl | 0) : '';
if (key !== mjm.fk) { mjm.fk = key; if (act && act.p) mjm.fl = act.fl | 0; }
f = mjm.fl | 0;
}
return f >= 0 && f < n ? f : 0;
}
function fkNow() { var a = byId(S.activeId); return a ? a.id + ':' + (a.fl | 0) : ''; }
function syncFl() { if (!FLD) FL = viewFloorNow(); }
function uiWrap(fn) {
return function () {
var o = FL, inS = FLD > 0, d0 = FLD;
FL = viewFloorNow(); FLD = 0;
try { return fn.apply(this, arguments); } finally { FLD = d0; if (inS) FL = o; }
};
}
function getFloors(M) { var f0 = {}; FKEYS.forEach(function (k) { f0[k] = M[k]; }); f0.nm = M.f0 || ''; return [f0].concat(M.fl || []); }
function setFloors(M, arr) { FKEYS.forEach(function (k) { M[k] = arr[0][k]; }); M.f0 = arr[0].nm || ''; M.fl = arr.slice(1); }
function propFloor(id) {
var M = S.map, i, j, L;
if (!M || !id) return -1;
for (j = 0; j < floorsN(); j++) { L = floorLayers(M, j).pr || []; for (i = 0; i < L.length; i++) if (L[i].id === id) return j; }
return -1;
}
function cheb2(a, b) { return (a.fl | 0) !== (b.fl | 0) ? 99 : cheb(a.p, b.p); }
function kfp(K) { return [K && K.fw ? K.fw : 1, K && K.fh ? K.fh : 1]; }
function propHit(M, f) {
if (!f || !M || !M.pr) return null;
var i;
for (i = M.pr.length - 1; i >= 0; i--) {
var p = M.pr[i], K = kindOf(p.k);
if (!K || K.mk && !K.img) continue;
var fp = kfp(K), sc = p.sc || 1, cx = p.x + (p.dx || 0) + fp[0] / 2, cy = p.y + (p.dy || 0) + fp[1] / 2, hw = fp[0] * sc / 2, hh = fp[1] * sc / 2;
if (f[0] >= cx - hw && f[0] <= cx + hw && f[1] >= cy - hh && f[1] <= cy + hh) return p;
}
return null;
}
function propCovers(p, x, y) { var fp = kfp(kindOf(p.k)); return x >= p.x && x < p.x + fp[0] && y >= p.y && y < p.y + fp[1]; }
function propCells(p) { var fp = kfp(kindOf(p.k)), out = [], a, b; for (a = 0; a < fp[0]; a++) for (b = 0; b < fp[1]; b++) out.push([p.x + a, p.y + b]); return out; }
function propDist(pos, p) { var best = 99; propCells(p).forEach(function (c) { var d = cheb(pos, c); if (d < best) best = d; }); return best; }
var PMAP = null;
function exc(e, id) { return e === id || (!!e && typeof e === 'object' && e.indexOf(id) >= 0); }
function propsAt(M, x, y, except) { var out = [], i; for (i = 0; i < M.pr.length; i++) if (!exc(except, M.pr[i].id) && propCovers(M.pr[i], x, y)) out.push(M.pr[i]); return out; }
function isTop(p) { var K = kindOf(p.k); return !!(K && K.ti); }
function isSurf(p) { var K = kindOf(p.k); return !!(K && K.sf); }
function propAt(M, x, y, except) { var L = propsAt(M, x, y, except), i; for (i = 0; i < L.length; i++) if (isTop(L[i])) return L[i]; return L[0] || null; }
function surfUnder(M, p) { var L = propsAt(M, p.x, p.y, p.id), i; for (i = 0; i < L.length; i++) if (isSurf(L[i])) return L[i]; return null; }
function propCycle(M, x, y, cur) {
var L = propsAt(M, x, y, ''), i;
if (L.length < 2) return L[0] || null;
L.sort(function (a, b) { return (isTop(b) ? 1 : 0) - (isTop(a) ? 1 : 0); });
for (i = 0; i < L.length; i++) if (L[i].id === cur) return L[(i + 1) % L.length];
return L[0];
}
function propFits(M, k, x, y, except) {
var K = kindOf(k) || PR.crate, fp = kfp(K), a, b;
if (x < 0 || y < 0 || x + fp[0] > M.w || y + fp[1] > M.h) return false;
for (a = 0; a < fp[0]; a++) for (b = 0; b < fp[1]; b++) {
var L = propsAt(M, x + a, y + b, except);
if (!L.length) continue;
if (K.ti && L.length === 1 && isSurf(L[0]) && !isTop(L[0])) continue;
return false;
}
return true;
}
function npcCount() { var n = 0; getFloors(S.map).forEach(function (L) { (L.pr || []).forEach(function (p) { if (PR[p.k] && PR[p.k].an) n++; }); }); return n; }
function bgImgHTML(M) {
var b = M.bg;
if (!b) return '';
var st = 'left:calc(' + b.x + ' * var(--cs));top:calc(' + b.y + ' * var(--cs));width:calc(' + b.w + ' * var(--cs));height:calc(' + b.h + ' * var(--cs))';
if (b.u === 'g') return '<div class="mp-bgimg bgi-g" style="' + st + '"></div>';
return '<div class="mp-bgimg" style="' + st + ';background-image:url(&quot;' + (window.TYL_BLOB || '/_blob/') + String(b.u).slice(2).replace(/[^\w-]/g, '') + '&quot;)"></div>';
}
function fineSt(p) { return (p.dx || p.dy || p.sc || p.rt) ? ';--dx:' + (p.dx || 0) + ';--dy:' + (p.dy || 0) + ';--sc:' + (p.sc || 1) + ';--rt:' + (p.rt || 0) + 'deg' : ''; }
function removeProp(M, p) {
var carry = isSurf(p) ? M.pr.filter(function (q) { return q.id !== p.id && isTop(q) && propCovers(p, q.x, q.y); }) : [];
M.pr = M.pr.filter(function (q) { return q.id !== p.id && carry.indexOf(q) < 0; });
}
function npcHTML(p, K) {
var M = PMAP, wd = (p.wd == null ? K.wd : p.wd) ? 1 : 0, rg = K.rg || 1, h = 0, i;
if (wd && M) rg = Math.min(rg, p.x, M.w - 1 - p.x);
if (rg < 0.3) wd = 0;
for (i = 0; i < p.id.length; i++) h = (h * 31 + p.id.charCodeAt(i)) % 1000;
var wt = K.wt || 13;
return '<i class="npc an-' + K.an + (wd ? ' wd' : '') + (K.bs ? '' : ' nosh') + (K.st ? ' still' : '') + '" style="--nw:' + K.nw + ';--rg:' + rg.toFixed(2) + ';--wt:' + wt + 's;--wdl:-' + (h / 1000 * wt).toFixed(2) + 's' + (K.fi ? ';--fi:' + K.fi : '') + (K.fw ? ';--fw:' + K.fw : '') + '"><b class="nl idl" style="--ri:' + (K.ri | 0) + '"></b>' + (wd ? '<b class="nl wr"></b><b class="nl wl"></b>' : '') + '</i>';
}
function freeSpotFor(M, k, x0, y0) {
var ms = mapSets(), r, dx, dy;
for (r = 0; r <= 6; r++) for (dx = -r; dx <= r; dx++) for (dy = -r; dy <= r; dy++) {
if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
var nx = x0 + dx, ny = y0 + dy;
if (propFits(M, k, nx, ny, '') && !ms.w[nx + ',' + ny]) return [nx, ny];
}
return null;
}
var FOGQ = {}, FOGB = {}, FOGO = [], CAN = {};
function fogK(w, h) { return clp(Math.floor(560 / Math.max(w, h)), 6, 14); }
function fogH(i, j) { var h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function fogNoise(u, v) {
var i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
fu = fu * fu * (3 - 2 * fu); fv = fv * fv * (3 - 2 * fv);
var a = fogH(i, j), b = fogH(i + 1, j), c = fogH(i, j + 1), d = fogH(i + 1, j + 1);
return (a + (b - a) * fu) * (1 - fv) + (c + (d - c) * fu) * fv;
}
function fogBlur(src, dst, W, H, r, horiz) {
var len = horiz ? W : H, cnt = horiz ? H : W, n = 2 * r + 1, st = horiz ? 1 : W, line, s, k, base;
for (line = 0; line < cnt; line++) {
base = horiz ? line * W : line; s = 0;
for (k = -r; k <= r; k++) s += src[base + clp(k, 0, len - 1) * st];
for (k = 0; k < len; k++) {
dst[base + k * st] = s / n;
s += src[base + clp(k + r + 1, 0, len - 1) * st] - src[base + clp(k - r, 0, len - 1) * st];
}
}
}
function fogBuild(q) {
var K = fogK(q.w, q.h), W = q.w * K, H = q.h * K, g = q.g, A = new Float32Array(W * H), B = new Float32Array(W * H), x, y, i, p;
for (y = 0; y < q.h; y++) for (x = 0; x < q.w; x++) {
var v = g[y][x], a0 = v === 0 ? 1 : v === 1 ? 0.7 : (g.dim[y][x] > 0.04 ? g.dim[y][x] * 0.66 : 0), yy, xx;
if (!a0) continue;
for (yy = y * K; yy < (y + 1) * K; yy++) { var o = yy * W + x * K; for (xx = 0; xx < K; xx++) A[o + xx] = a0; }
}
var r = Math.max(2, Math.round(K * 0.8));
for (p = 0; p < 3; p++) { fogBlur(A, B, W, H, r, true); fogBlur(B, A, W, H, r, false); }
var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
var cx = cv.getContext('2d'), im = cx.createImageData(W, H), d = im.data;
for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
i = y * W + x;
var a = A[i];
if (a < 0.012) continue;
var n = fogNoise(x / (K * 2.6), y / (K * 2.6)) * 0.62 + fogNoise(x / (K * 0.95) + 7.3, y / (K * 0.95) + 3.1) * 0.38;
a = clp(a + (n - 0.5) * 0.78 * 4 * a * (1 - a), 0, 1);
var sh = 4 + n * 24;
d[i * 4] = sh * 0.78; d[i * 4 + 1] = sh * 0.86; d[i * 4 + 2] = sh * 1.45 + 5; d[i * 4 + 3] = Math.round(a * 255);
}
cx.putImageData(im, 0, 0);
return cv;
}
function fogPaint() {
var cs = document.querySelectorAll('canvas.mp-fogc'), i;
for (i = 0; i < cs.length; i++) {
var cv = cs[i];
if (cv.__ok) continue;
var key = cv.getAttribute('data-fk'), q = FOGQ[key];
if (!q) continue;
var bmp = FOGB[key];
if (!bmp) { bmp = FOGB[key] = fogBuild(q); FOGO.push(key); if (FOGO.length > 8) { var old = FOGO.shift(); delete FOGB[old]; delete FOGQ[old]; } }
try { cv.getContext('2d').drawImage(bmp, 0, 0); cv.__ok = 1; } catch (e) { /* ignoré */ }
}
}
try { new MutationObserver(function () { fogPaint(); }).observe(document.body, { childList: true, subtree: true }); } catch (e) { /* ignoré */ }
function rowSet(rows, x, y, ch) { var r = rows[y]; if (r == null || x < 0 || x >= r.length) return; rows[y] = r.substr(0, x) + ch + r.substr(x + 1); }
function gAt(rows, x, y) { var r = rows && rows[y]; return r ? r.charAt(x) : '0'; }
function propById(id) { var M = S.map, i, j, L; if (!M || !id) return null; for (j = 0; j < floorsN(); j++) { L = floorLayers(M, j).pr || []; for (i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; } return null; }
function propKind(p) { return kindOf(p.k) || PR.crate; }
function ensureCI(k) { var M = S.map; if (PR[k] || !CIL[k] || !M) return; if (!M.ci) M.ci = {}; if (!M.ci[k] && Object.keys(M.ci).length < 24) M.ci[k] = JSON.parse(JSON.stringify(CIL[k])); }
function canSwim(c) { return /nage/i.test(spdStr(c)); }
function propName(p) { return p.n || propKind(p).n; }
function propBlocks(p) { var K = propKind(p); if (K.mk) return 0; if (K.op === 'door') return p.st ? 0 : 1; if (K.op === 'trap' || K.op === 'plate') return 0; return K.bl ? 1 : 0; }
function propLos(p) { var K = propKind(p); if (K.mk) return 0; if (K.op === 'door') return !p.st && K.ls ? 1 : 0; return K.ls ? 1 : 0; }
function propUsable(p) { var K = propKind(p); return !!K.op && K.op !== 'trap' && K.op !== 'plate' && !(K.op === 'chest' && p.st) && !(K.op === 'use' && p.us === 0); }
function tAt(M, x, y) { var r = M.tr && M.tr[y]; return r ? r.charAt(x) : '.'; }
var lightMemo = { k: '', v: null };
function lightsHTML(lts, M, mode) {
if (!lts.length) return { lt: '', st: '' };
var ms = mapSets(), W = M.w, H = M.h, ck = lts.map(function (l) { return l.x + ':' + l.y + ':' + l.r + ':' + l.c; }).join('|') + '#' + Object.keys(ms.w).sort().join(';') + '#' + W + 'x' + H + mode;
if (lightMemo.k === ck) return lightMemo.v;
var f1 = Math.round, defs = '<filter id="bl" filterUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><feGaussianBlur stdDeviation=".13"/></filter>', cut = '', glow = '';
lts.slice(0, 64).forEach(function (l, i) {
var R = l.r + .6, cx0 = Math.floor(l.x), cy0 = Math.floor(l.y), rr = Math.ceil(R) + 1, x, y, d = '', x0 = Math.max(0, cx0 - rr), x1 = Math.min(W - 1, cx0 + rr);
for (y = Math.max(0, cy0 - rr); y <= Math.min(H - 1, cy0 + rr); y++) {
var run = -1;
for (x = x0; x <= x1 + 1; x++) {
var ok = false;
if (x <= x1) {
var dd = Math.sqrt(Math.pow(x + .5 - l.x, 2) + Math.pow(y + .5 - l.y, 2));
ok = dd <= R + .75 && ((x === cx0 && y === cy0) || losOK([cx0, cy0], [x, y], ms));
}
if (ok && run < 0) run = x;
else if (!ok && run >= 0) { d += 'M' + run + ' ' + y + 'h' + (x - run) + 'v1h-' + (x - run) + 'z'; run = -1; }
}
}
var cx = l.x.toFixed(2), cy = l.y.toFixed(2), P = 'cx="' + cx + '" cy="' + cy + '" r="' + R.toFixed(2) + '"';
defs += '<radialGradient id="k' + i + '" gradientUnits="userSpaceOnUse" ' + P + '><stop offset="0" stop-color="#000"/><stop offset=".3" stop-color="#000" stop-opacity=".75"/><stop offset=".65" stop-color="#000" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>'
+ '<radialGradient id="g' + i + '" gradientUnits="userSpaceOnUse" ' + P + '><stop offset="0" stop-color="rgb(' + l.c + ')" stop-opacity=".8"/><stop offset=".35" stop-color="rgb(' + l.c + ')" stop-opacity=".38"/><stop offset=".8" stop-color="rgb(' + l.c + ')" stop-opacity="0"/></radialGradient>'
+ '<clipPath id="c' + i + '"><path d="' + d + '"/></clipPath>';
cut += '<circle ' + P + ' fill="url(#k' + i + ')" clip-path="url(#c' + i + ')"/>';
glow += '<circle ' + P + ' fill="url(#g' + i + ')" clip-path="url(#c' + i + ')"/>';
});
var vb = 'viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"', ns = 'xmlns="http://www.w3.org/2000/svg"';
var maskSvg = '<svg ' + ns + ' ' + vb + '><defs>' + defs + '<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><rect width="' + W + '" height="' + H + '" fill="#fff"/><g filter="url(#bl)">' + cut + '</g></mask></defs><rect width="' + W + '" height="' + H + '" fill="#000" mask="url(#m)"/></svg>';
var u = "url('data:image/svg+xml," + encodeURIComponent(maskSvg) + "')";
var px = 'l' + String(mode).replace(/[^a-z]/g, '') + '-', fx = function (t) { return t.replace(/id="([a-z]+\d*)"/g, 'id="' + px + '$1"').replace(/url\(#([a-z]+\d*)\)/g, 'url(#' + px + '$1)'); };
var res = { lt: fx('<svg class="mp-lg" ' + vb + ' aria-hidden="true"><defs>' + defs + '</defs><g filter="url(#bl)">' + glow + '</g></svg>'), st: '-webkit-mask-image:' + u + ';mask-image:' + u + ';-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat' };
lightMemo.k = ck; lightMemo.v = res;
return res;
}
function propNew(k, x, y) {
var K = kindOf(k) || PR.crate, np;
np = { id: uid(), k: k, x: x, y: y, n: '', t: K.dt || '', v: K.hid ? 0 : 1, st: 0, lc: 0, sk: '', dc: 0, hp: 0, us: K.op === 'use' ? 1 : -1, lt: '', lk: '', dm: '' };
if (K.li) { np.lr = K.lr; np.lcl = K.lcl; }
return np;
}
function mapSets() {
var w = {}, df = {}, o = {}, wa = {}, M = CM(), okc = {}, tp = M && M.tp ? M.tp : '';
if (M) {
(M.ok || []).forEach(function (k) { okc[k] = 1; });
(M.pr || []).forEach(function (p) { if (propKind(p).br) propCells(p).forEach(function (c) { okc[c[0] + ',' + c[1]] = 1; }); });
(M.wl || []).forEach(function (k) { w[k] = 1; });
(M.iw || []).forEach(function (k) { w[k] = 1; });
(M.io || []).forEach(function (k) { if (!o[k]) o[k] = 1; });
(M.df || []).forEach(function (k) { df[k] = 1; });
(M.tr || []).forEach(function (r, y) {
if (!/[^.]/.test(r)) return;
for (var x = 0; x < r.length; x++) { var ch = r.charAt(x), T = TERR[ch], kk = x + ',' + y; if (!T) continue; if (T.df) df[kk] = 1; if (ch === 'e') wa[kk] = 1; if (T.bk && !okc[kk] && tp.indexOf(ch) < 0) o[kk] = 2; }
});
(M.pr || []).forEach(function (p) {
var ls = propLos(p), bl = !ls && propBlocks(p);
if (!ls && !bl) return;
propCells(p).forEach(function (c) { var k = c[0] + ',' + c[1]; if (ls) w[k] = 1; else if (!o[k]) o[k] = 1; });
});
}
return { w: w, d: df, o: o, wa: wa };
}
function mapOn() {
if (simple()) return false;
if (S.map && !S.map.pr) S.map = normalizeMap(S.map);
return !!(S.map && S.map.on);
}
function fogCalc() {
if (simple()) return null;
var M = CM(), fa = M && M.fa ? M.fa : 0;
if (!M || !fa) return null;
var lit = {}, g = [], dm = [], sg = [], x, y;
if (fa === 2) {
var ms = mapSets(), R = M.fr;
S.combatants.forEach(function (c) {
if (!c.p || c.hp <= 0 || !isAlly(c) || (c.fl | 0) !== FL) return;
var cx, cy;
for (cx = Math.max(0, c.p[0] - R); cx <= Math.min(M.w - 1, c.p[0] + R); cx++) for (cy = Math.max(0, c.p[1] - R); cy <= Math.min(M.h - 1, c.p[1] + R); cy++) {
var pt = [cx, cy], dd = cheb(c.p, pt), eu = Math.sqrt((cx - c.p[0]) * (cx - c.p[0]) + (cy - c.p[1]) * (cy - c.p[1]));
if (eu > R + 0.45) continue;
if (!(dd === 0 || (dd === 1 ? cornerOK(c.p, pt, ms) : losOK(c.p, pt, ms)))) continue;
var lv = eu <= R * 0.62 ? 1 : Math.max(0.12, 1 - (eu - R * 0.62) / (R * 0.38 + 0.45)), k = cx + ',' + cy;
if (!(lit[k] > lv)) lit[k] = lv;
}
});
}
for (y = 0; y < M.h; y++) {
var row = [], dr = [], sr = '';
for (x = 0; x < M.w; x++) {
var hid = gAt(M.fg, x, y) === '1', k2 = x + ',' + y, v, d = 0;
if (fa === 1) v = hid ? 0 : 2;
else if (hid) v = 0;
else if (lit[k2]) { v = 2; d = 1 - lit[k2]; if (d < 0.05) d = 0; }
else v = gAt(M.ex, x, y) === '1' ? 1 : 0;
row.push(v); dr.push(d);
sr += v === 2 ? String.fromCharCode(97 + Math.round(d * 6)) : String(v);
}
g.push(row); dm.push(dr); sg.push(sr);
}
g.dim = dm; g.sig = sg.join('|');
return g;
}
function fogUpdate() {
var M0 = S.map, n = floorsN(), i;
if (!M0 || !M0.on || M0.fa !== 2 || !mayProcess()) return;
for (i = 0; i < n; i++) withFloor(i, fogUpdate1);
}
function fogUpdate1() {
var M = CM(), g = fogCalc(), x, y;
if (!g) return;
for (y = 0; y < M.h; y++) for (x = 0; x < M.w; x++) if (g[y][x] === 2 && gAt(M.ex, x, y) !== '1') rowSet(M.ex, x, y, '1');
}
function hpFx(c, n) {
if (!n) return '';
if (n > 0) { var was = c.hp <= 0; c.hp = Math.min(c.max, c.hp + n); if (was && c.hp > 0) c.ds = { s: 0, f: 0 }; return ' (+' + n + ' PV)'; }
var dsn = takeDmg(c, -n, false);
return ' (−' + (-n) + ' PV' + (c.hp <= 0 ? ', tombe à 0' : '') + ')' + dsn;
}
function cellTaken(x, y, exceptId) { return S.combatants.some(function (o) { return o.id !== exceptId && o.p && (o.fl | 0) === FL && o.p[0] === x && o.p[1] === y && o.hp > 0; }); }
function freeCellNear(x, y, c) {
var ms = mapSets(), r, dx, dy;
for (r = 0; r <= 2; r++) for (dx = -r; dx <= r; dx++) for (dy = -r; dy <= r; dy++) {
if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
var nx = x + dx, ny = y + dy, k = nx + ',' + ny;
if (nx < 0 || ny < 0 || nx >= S.map.w || ny >= S.map.h || ms.w[k] || ms.o[k] || cellTaken(nx, ny, c ? c.id : '')) continue;
return [nx, ny];
}
return null;
}
function propNeedsRoll(p) { var K = propKind(p); return p.dc > 0 && ((K.op === 'door' || K.op === 'chest') ? !!p.lc : K.op === 'use'); }
function propStep(c) {
if (!mapOn() || !c.p) return;
withFloor(c.fl | 0, function () { propStep1(c); });
}
function propStep1(c) {
CM().pr.forEach(function (p) {
if (p.x !== c.p[0] || p.y !== c.p[1]) return;
var K = propKind(p), line = '';
if (K.op === 'trap' && !p.st) {
p.st = 1; p.v = 1;
var ht = hpFx(c, p.hp);
line = '⚠ ' + c.name + ' déclenche ' + propName(p) + (p.dm ? ' : ' + p.dm : '') + ht;
fxCap = ''; setFx('prop', c.id, p.id, 0, '⚠ ' + propName(p));
} else if (K.op === 'plate') {
var q = propById(p.lk);
p.st = p.st ? 0 : 1;
if (q && q.id !== p.id) q.st = p.st;
line = c.name + ' marche sur ' + propName(p) + (q ? ' : ' + propName(q) + (q.st ? ' activé' : ' désactivé') : '');
fxCap = ''; setFx('prop', c.id, p.id, 0, K.e + ' Clic !');
}
if (line) { S.log.unshift('Round ' + S.round + ' · ' + line); S.log = S.log.slice(0, 40); }
});
}
function propAction(c, a) {
var p = propById(String(a.pid || '')), K = p ? propKind(p) : null, act = byId(S.activeId);
if (!mapOn() || !c || !p || !K.op || K.mk || !p.v) return;
if (c.hp <= 0 || condHas(c, INCAP)) { logLine(c.name + ' ne peut pas agir.'); return; }
if (S.activeId && S.activeId !== c.id && !(act && act.owner === c.id)) { logLine(c.name + ' : ce n\'est pas son tour.'); return; }
if (!c.p || propFloor(p.id) !== (c.fl | 0) || propDist(c.p, p) > 1) { logLine(c.name + ' est trop loin de « ' + propName(p) + ' ».'); return; }
var nm = propName(p), op = K.op, ico = K.e, rt = '';
if (op === 'trap' || op === 'plate' || op === 'read') return;
if (op === 'chest' && p.st) { logLine(nm + ' est déjà ouvert' + (p.lt ? ' : ' + p.lt : '') + '.'); return; }
if (op === 'use' && p.us === 0) { logLine(nm + ' : plus rien à en tirer.'); return; }
if ((op === 'door' || op === 'chest') && p.lc && !p.dc) { logLine(c.name + ' tente d\'ouvrir ' + nm + ' : c\'est verrouillé.'); return; }
if (propNeedsRoll(p)) {
if (a.nat == null) { logLine(c.name + ' : un jet est nécessaire pour ' + nm + '.'); return; }
var nat = clp(int(a.nat, 0), 1, 20), bon = clp(int(a.bonus, 0), -20, 30), tot = nat + bon;
rt = ' [' + (p.sk || 'Jet') + ' : d20 ' + nat + (bon ? ' ' + sgn(bon) : '') + ' = ' + tot + ' contre DD ' + p.dc + ']';
if (tot < p.dc) { mutate(function () { fxCap = ''; setFx('prop', c.id, p.id, 0, '✖ ' + (p.sk || 'Jet') + ' raté'); }, c.name + ' échoue sur ' + nm + rt); return; }
}
if (op === 'door') {
var nst = p.lc ? 1 : (p.st ? 0 : 1);
if (!nst && cellTaken(p.x, p.y, '')) { logLine('Quelqu\'un se tient dans l\'ouverture : impossible de fermer ' + nm + '.'); return; }
mutate(function () { p.lc = 0; p.st = nst; fxCap = ''; setFx('prop', c.id, p.id, 0, ico + ' ' + (nst ? 'Ouvert' : 'Fermé')); }, c.name + (nst ? ' ouvre ' : ' ferme ') + nm + rt);
} else if (op === 'chest') {
var ht = '';
mutate(function () { p.lc = 0; p.st = 1; ht = hpFx(c, p.hp); fxCap = ''; setFx('prop', c.id, p.id, 0, ico + ' Ouvert'); }, function () { return c.name + ' ouvre ' + nm + (p.lt ? ' : ' + p.lt : ' : rien de notable') + ht + rt; });
} else if (op === 'lever') {
var q = propById(p.lk), ns = p.st ? 0 : 1;
mutate(function () {
p.st = ns;
if (q && q.id !== p.id && !(propKind(q).op === 'door' && !ns && cellTaken(q.x, q.y, ''))) q.st = ns;
fxCap = ''; setFx('prop', c.id, p.id, 0, ico + (ns ? ' Activé' : ' Désactivé'));
}, c.name + ' actionne ' + nm + (q ? ' : ' + propName(q) + (ns ? ' s\'active' : ' se désactive') : ''));
} else if (op === 'use') {
var h2 = '';
mutate(function () { if (p.us > 0) p.us--; h2 = hpFx(c, p.hp); fxCap = ''; setFx('prop', c.id, p.id, 0, ico + (p.hp > 0 ? ' +' + p.hp : p.hp < 0 ? ' ' + p.hp : '')); }, function () { return c.name + ' utilise ' + nm + (p.lt ? ' : ' + p.lt : '') + h2 + rt; });
} else if (op === 'portal') {
var q2 = propById(p.lk), qf = q2 ? propFloor(q2.id) : -1, ofl = c.fl | 0, dest = q2 && qf >= 0 ? withFloor(qf, function () { return freeCellNear(q2.x, q2.y, c); }) : null;
if (!q2 || !dest) { logLine(nm + ' ne mène nulle part pour l\'instant.'); return; }
mutate(function () { c.p = dest; c.fl = qf; fxCap = ''; setFx('prop', c.id, q2.id, 0, ico + ' ' + (qf !== ofl ? floorName(qf) : nm).slice(0, 18)); propStep(c); fogUpdate(); }, c.name + ' emprunte ' + nm + (qf !== ofl ? ' → ' + floorName(qf) : ''));
}
}
var FLAT = { blood: 1, web: 1, bones: 1, skull: 1, flower: 1, rune: 1, plate: 1, spikes: 1, pit: 1, trap: 1, shroom: 1, spawna: 1, spawne: 1, note: 1, flag: 1, scroll: 1, key: 1, gem: 1, gold: 1, potion: 1, book: 1, candle: 1, vase: 1 };
var PXK = {"door":["door_c","door_o"],"gate":["door_c","door_o"],"stairs":["stairs"],"pillar":["column"],"chest":["chest_c","chest_o"],"gold":["coin"],"crate":["crate"],"lever":["lever_l","lever_r"],"plate":["plate_u","plate_d"],"trap":["spk_d","spk_u"],"spikes":["spk_d","spk_u"],"pit":["hole"],"skull":["skull"],"potion":["flask"],"flag":["banner"],"sign":["sign"],"rock":["rock"],"table":["bench"],"bed":["bed"],"tree":["tree"],"bush":["bush"],"pine":["pine"],"log":["stump"]};
var PXENV = {prairie:"g",foret:"g",marais:"g",desert:"a",plage:"a",neige:"n",montagne:"r",grotte:"d",donjon:"s",ruines:"s",taverne:"s",ville:"s"};
var PXQ = window.TD.PXQ;
var PX = true, pxMv = {}; /* style pixel-art toujours actif (plus de bouton de bascule) */
try { document.documentElement.lang = 'fr'; } catch (e) { /* ignoré */ }
try { document.documentElement.classList.toggle('px', PX); } catch (e) { /* ignoré */ }
var PXN = {"chat_roux":{"e":"🐈","n":"Chat roux","g":14,"op":"read","an":"chat_o","dt":"Un chat roux au collier bleu se frotte à tes jambes en ronronnant.","nw":1.0,"wd":1,"ri":0,"rg":1.2,"wt":13.3,"fi":"1.3s","bs":1},"chat_roux_dort":{"e":"🐈","n":"Chat roux endormi","g":14,"op":"read","an":"chat_o","dt":"Un chat roux dort en rond, bien au chaud. Il ouvre un œil si on s'approche.","nw":1.0,"wd":0,"ri":3,"fi":"2.2s","bs":1},"chat_gris":{"e":"🐈‍⬛","n":"Chat gris","g":14,"op":"read","an":"chat_g","dt":"Un gros chat gris aux yeux verts vous observe d'un air hautain.","nw":1.0,"wd":1,"ri":0,"rg":1.2,"wt":13.3,"fi":"1.3s","bs":1},"chat_gris_dort":{"e":"🐈‍⬛","n":"Chat gris endormi","g":14,"op":"read","an":"chat_g","dt":"Un chat gris dort, roulé en boule.","nw":1.0,"wd":0,"ri":3,"fi":"2.2s","bs":1},"chat_blanc":{"e":"🐈","n":"Chat blanc","g":14,"op":"read","an":"chat_w","dt":"Un chat blanc rôde, prêt à filer au moindre bruit.","nw":0.65,"wd":1,"ri":0,"rg":1.2,"wt":12.1},"lapin":{"e":"🐇","n":"Lapin","g":14,"op":"read","an":"lapin","dt":"Un lapin blanc grignote, une oreille toujours tournée vers vous.","nw":0.8,"wd":1,"ri":0,"rg":1.0,"wt":7.9,"fi":"1.0s"},"poule":{"e":"🐔","n":"Poule","g":14,"op":"read","an":"poule","dt":"Une poule glousse en picorant le sol.","nw":0.55,"wd":1,"ri":0,"rg":0.9,"wt":12.5,"fi":"1.0s"},"vache":{"e":"🐄","n":"Vache","g":14,"op":"read","an":"vache","dt":"Une vache brune mâche paisiblement, indifférente à tout.","nw":1.8,"wd":1,"ri":0,"rg":0.5,"wt":11.1,"fi":"2.0s","fw":"1.0s","bl":1,"bs":1},"chien_brun":{"e":"🐕","n":"Chien brun","g":14,"op":"read","an":"chien_b","dt":"Un chien brun à la queue frétillante, curieux et amical.","nw":0.9,"wd":1,"ri":0,"rg":1.4,"wt":11.1,"fi":"0.9s"},"chien_blanc":{"e":"🐩","n":"Chien de berger","g":14,"op":"read","an":"chien_w","dt":"Un chien à long poil blanc, l'air sage, veille sur le troupeau.","nw":1.0,"wd":1,"ri":0,"rg":1.4,"wt":13.0,"fi":"1.0s"},"rat":{"e":"🐀","n":"Rat","g":14,"op":"read","an":"rongeur","dt":"Un rat détale entre les tonneaux, la queue en fouet.","nw":0.45,"wd":1,"ri":0,"rg":1.0,"wt":9.3,"fi":"0.8s"},"chevre":{"e":"🐐","n":"Chèvre","g":14,"op":"read","an":"chevre","dt":"Une chèvre mâchouille tout ce qui dépasse.","nw":0.95,"wd":1,"ri":0,"rg":0.8,"wt":14.8,"fi":"1.2s"},"mouton":{"e":"🐑","n":"Mouton","g":14,"op":"read","an":"mouton","dt":"Un mouton à la laine épaisse, tranquille.","nw":1.0,"wd":1,"ri":0,"rg":0.8,"wt":14.8,"fi":"1.2s"},"belier":{"e":"🐏","n":"Bélier","g":14,"op":"read","an":"belier","dt":"Un bélier aux cornes enroulées vous toise.","nw":1.0,"wd":1,"ri":0,"rg":0.8,"wt":14.8,"fi":"1.2s"},"mouton_noir":{"e":"🐑","n":"Mouton noir","g":14,"op":"read","an":"mouton_n","dt":"Un mouton à tête noire, toujours un peu à l'écart.","nw":1.0,"wd":1,"ri":0,"rg":0.8,"wt":14.8,"fi":"1.2s"},"benja":{"e":"🧍","n":"Benja (voyageur)","g":14,"op":"read","an":"voy","dt":"Un jeune voyageur à l'écharpe bleue, sac en bandoulière, observe les alentours.","nw":0.729,"wd":1,"ri":0,"rg":1.6,"wt":14.8,"fw":"0.7s","bl":1,"st":1},"lorian":{"e":"🧍","n":"Lorian Tavoriel (barde)","g":14,"op":"read","an":"barde","dt":"Un barde en cape élimée, luth dans le dos et lame courbe à la ceinture, jette un regard prudent.","nw":0.917,"wd":1,"ri":0,"rg":1.6,"wt":14.8,"fw":"0.7s","bl":1,"st":1}};
Object.keys(PXQ).forEach(function (k) { if (!PR[k]) PR[k] = PXQ[k]; });
Object.keys(PXN).forEach(function (k) { if (!PR[k]) PR[k] = PXN[k]; });
['candle', 'lantern', 'vase', 'pot', 'book', 'scroll', 'key', 'gem', 'gold', 'potion', 'skull', 'bones', 'planche', 'charcuterie', 'ardoise', 'seau', 'chope_v', 'chope_p', 'pichets', 'bout_brune', 'bout_verte', 'bout_bleue', 'bout_rouge', 'chandelier', 'bougie_t', 'bougie_p', 'bougie_o', 'cartes', 'jetons', 'verre', 'bol', 'bassine', 'sac', 'pot_a', 'pot_b', 'jardiniere_j', 'jardiniere_r', 'jardiniere_p'].forEach(function (k) { if (PR[k]) PR[k].ti = 1; });
['table', 'barrel', 'crate', 'shelf', 'anvil', 'bed', 'log', 'table_ronde', 'comptoir', 'comptoir_l', 'longue_table', 'banc_bas', 'banc_long', 'caisse_ouv', 'etagere_a', 'etagere_b', 'commode', 'armoire', 'tonneau_g', 'tonneau_h', 'baril_a', 'baril_b', 'fut', 'billot', 'etabli', 'enclume_b', 'caisses_v', 'caisse_v', 'tonneau_v', 'tonneau_v2', 'sacs', 'souche', 'banc_v', 'banc_dos', 'banc_v2', 'buches', 'tronc', 'table_6', 'table_4r', 'table_4c', 'table_longue6', 'table_rect2', 'table_rect3', 'table_larg', 'table_bois', 'table_noire', 'table_pt', 'table_1', 'tonneau_cou', 'palette', 'caisse_td', 'caisse_pt', 'banc_td', 'comptoir_td', 'comptoir_td_s', 'lit_rouge', 'lit_double', 'lit_bleu', 'lit_gris', 'lit_brun', 'lit_vert', 'canape'].forEach(function (k) { if (PR[k]) PR[k].sf = 1; });
PR.tree.cn = [0, -1, 0, 0]; PR.pine.cn = [0, -1, 0, 0]; PR.armoire.ls = 1; PR.biblio.ls = 1;
Object.keys(PR).forEach(function (k) { PR[k].id = k; });
function pxEnv(e) { return PXENV[e || 'prairie'] || 'g'; }
function pxLeg() { return ''; }
function pxMoved(el, id, dx, dy) {
pxMv[id] = Date.now() + 520;
el.classList.add('mv');
var p = el.querySelector('.sc-por');
if (p) p.style.setProperty('--tilt', (dx > 3 ? '-7deg' : dx < -3 ? '7deg' : '0deg'));
setTimeout(function () {
Array.prototype.forEach.call(document.querySelectorAll('.mp-tok.mv'), function (t) { var k = t.getAttribute('data-scu'); if (!pxMv[k] || pxMv[k] <= Date.now()) t.classList.remove('mv'); });
}, 560);
}
function pxSetPref(on) {
PX = !!on;
try { localStorage.setItem('tylchronicle-px', PX ? '1' : '0'); } catch (e) { /* ignoré */ }
try { document.documentElement.classList.toggle('px', PX); } catch (e) { /* ignoré */ }
render();
}
document.addEventListener('click', function (e) {
var b = e.target.closest ? e.target.closest('[data-pxt]') : null;
if (b) { e.preventDefault(); pxSetPref(!PX); }
}, true);
function kIco(K, st) {
if (PX && K.an) return '<i class="npci an-' + K.an + '" style="--ri:' + (K.ri | 0) + '"><b class="nl"></b></i>';
if (PX && K.sp) return '<i class="pxq q-' + K.sp + '" style="--sw:' + K.sw + '"></i>';
if (PX && K.id && PXK[K.id]) { var a = PXK[K.id]; return '<i class="pxp p-' + (st && a[1] ? a[1] : a[0]) + '"></i>'; }
return K.img ? '<img class="mp-pi" alt="" src="' + K.img + '">' : K.e;
}
function propHTML(p, mode, actor) {
var K = propKind(p), mj = mode === 'mj';
if (!mj && (!p.v || K.mk)) return '';
var interact = !mj && propUsable(p) ? ' inter' : '', talk = !mj && (K.op || p.t);
var fpq = kfp(K), usq = PX && K.sp, usn = PX && K.an, sfu = K.ti && PMAP ? surfUnder(PMAP, p) : null, sfk = sfu ? kindOf(sfu.k) : null, cls = 'mp-c mp-pr' + (fpq[0] > 1 || fpq[1] > 1 ? ' fp' : '') + (usn ? ' npck' : '') + (sfk ? ' onsf onsf-' + (sfk.md === 'f' ? 'f' : 's') : '') + (usq ? ' pxqk' + (K.md === 'f' ? ' fl-f' : K.md === 'c' ? ' cnp' : ' s-std') : '') + (p.st ? ' st1' : '') + (K.op ? ' op-' + K.op : '') + ' k-' + p.k + (!p.v ? ' hid' : '') + (K.mk ? ' mk' : '') + (mj && mjm.psel === p.id ? ' sel' : '') + (mode === 'pv' && pv.prop === p.id ? ' sel' : '') + interact + (talk ? ' talk' : '') + (K.img ? ' img' : '') + (PX && K.id && PXK[K.id] ? ' pxk' : '') + (p.dx || p.dy || p.sc || p.rt ? ' fine' : '');
var badge = p.lc && !p.st ? '🔒' : (!p.v && mj ? '👁' : '');
return '<div class="' + cls + '" style="--x:' + p.x + ';--y:' + p.y + (fpq[0] > 1 || fpq[1] > 1 ? ';--fw:' + fpq[0] + ';--fh:' + fpq[1] : '') + fineSt(p) + '" data-prid="' + esc(p.id) + '"' + (mode === 'pv' && talk ? ' data-sc="prop:' + esc(p.id) + '" role="button" tabindex="0"' : ' role="img"') + ' title="' + esc(propName(p)) + '" aria-label="' + esc(propName(p)) + '">' + (K.mk || FLAT[p.k] || usn || (usq && (K.md === 'f' || K.md === 'c')) ? '' : '<i class="mp-sh"></i>') + '<span class="mp-pe">' + (usn ? npcHTML(p, K) : kIco(K, p.st)) + '</span>' + (badge ? '<b class="mp-pb">' + badge + '</b>' : '') + (K.mk && mj ? '<span class="mp-pl">' + esc(p.n || K.n) + '</span>' : '') + '</div>';
}
function edgeStyle(ch, m) {
var col = ch === 'e' ? 'rgba(235,248,255,.65)' : ch === 'l' ? 'rgba(60,15,5,.75)' : ch === 'v' ? 'rgba(0,0,0,.9)' : ch === 'i' ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.3)', wd = ch === 'v' || ch === 'l' ? '.16' : '.09', sh = [];
if (m & 1) sh.push('inset 0 calc(var(--cs) * ' + wd + ') 0 -1px ' + col);
if (m & 2) sh.push('inset calc(var(--cs) * -' + wd + ') 0 0 -1px ' + col);
if (m & 4) sh.push('inset 0 calc(var(--cs) * -' + wd + ') 0 -1px ' + col);
if (m & 8) sh.push('inset calc(var(--cs) * ' + wd + ') 0 0 -1px ' + col);
return sh.length ? ';box-shadow:' + sh.join(',') : '';
}
function mapLayers(mode, M, fog) {
PMAP = M;
var lts = [], trl = '', prl = '', ltl = '', fgl = '', ambl = '', okl = '', yy, xx, actor = mode === 'pv' ? pvActor() : null;
function tc(x, y) { var r = M.tr[y]; return r ? (r.charAt(x) || '.') : '.'; }
function mk(x, y) { var c = tc(x, y), m = 0; if (y > 0 && tc(x, y - 1) !== c) m |= 1; if (x < M.w - 1 && tc(x + 1, y) !== c) m |= 2; if (y < M.h - 1 && tc(x, y + 1) !== c) m |= 4; if (x > 0 && tc(x - 1, y) !== c) m |= 8; return m; }
for (yy = 0; yy < M.h; yy++) {
xx = 0;
while (xx < M.w) {
var ch0 = tc(xx, yy), n0 = 1, m0 = 0;
if (ch0 !== '.' && TERR[ch0]) {
m0 = mk(xx, yy);
while (xx + n0 < M.w && tc(xx + n0, yy) === ch0 && mk(xx + n0, yy) === m0) n0++;
trl += '<i class="mp-tr ' + TERR[ch0].c + '" style="--x:' + xx + ';--y:' + yy + ';--n:' + n0 + edgeStyle(ch0, m0) + '"></i>';
}
xx += n0;
}
}
if (fog && /[^a|]/.test(fog.sig)) {
var fk = M.w + 'x' + M.h + ':' + fog.sig;
FOGQ[fk] = { w: M.w, h: M.h, g: fog };
var fkk = fogK(M.w, M.h);
fgl = '<canvas class="mp-fogc' + (mode === 'mj' ? ' mj' : '') + '" data-fk="' + fk + '" width="' + (M.w * fkk) + '" height="' + (M.h * fkk) + '" aria-hidden="true"></canvas>';
}
(M.ok || []).forEach(function (k) { var q = k.split(','); okl += '<i class="mp-c mp-okc" style="--x:' + q[0] + ';--y:' + q[1] + '"></i>'; });
CAN = {};
M.pr.slice().sort(function (a, b) { return (a.y + kfp(kindOf(a.k))[1]) - (b.y + kfp(kindOf(b.k))[1]); }).forEach(function (p) {
if (mode === 'pv' && fog && propCells(p).every(function (c) { return (fog[c[1]] || [])[c[0]] === 0; })) return;
prl += propHTML(p, mode, actor);
var K = propKind(p), fp = kfp(K);
if (K.cn && (mode === 'mj' || (p.v && !K.mk))) { var dx, dy; for (dx = K.cn[0]; dx <= K.cn[2]; dx++) for (dy = K.cn[1]; dy <= K.cn[3]; dy++) CAN[(p.x + dx) + ',' + (p.y + dy)] = 1; }
if (M.am && K.li && p.v) lts.push({ x: p.x + .5 + (p.dx || 0), y: p.y + .5 + (p.dy || 0), r: clp(int(p.lr, K.lr), 1, 14), c: LCOL[LCOL[p.lcl] ? p.lcl : K.lcl][1] });
else if (M.am && K.lt && (mode === 'mj' || (p.v && !K.mk)) && !(p.st && K.op === 'use' && p.us === 0)) lts.push({ x: p.x + (fp[0] - 1) / 2 + .5, y: p.y + (fp[1] - 1) / 2 + .5, r: 2.4, c: '255,205,120' });
});
var lg = lightsHTML(lts, M, mode); ltl = lg.lt;
if (M.am) ambl = '<div class="mp-amb a-' + M.am + '"' + (lg.st ? ' style="' + lg.st + '"' : '') + '></div>';
return { tr: trl + okl, pr: prl, lt: ltl, fg: fgl, am: ambl };
}
var PB_LS = 'tylchronicle-pbonus';
function propState(p) {
var K = propKind(p), op = K.op;
if (op === 'door') return p.st ? 'Ouverte' : p.lc ? '🔒 Verrouillée' : 'Fermée';
if (op === 'chest') return p.st ? 'Déjà ouvert' : p.lc ? '🔒 Verrouillé' : 'Fermé';
if (op === 'lever') return p.st ? 'Activé' : 'Désactivé';
if (op === 'use') return p.us === 0 ? 'Épuisé' : '';
if (op === 'trap') return p.st ? 'Déclenché' : 'Piège repéré';
if (op === 'plate') return p.st ? 'Enfoncée' : '';
return '';
}
function propPanelHTML() {
var c = myC();
if (!c || !mapOn() || !pv.prop) return '';
var p = propById(pv.prop);
if (!p || !p.v || propFloor(p.id) !== FL) return '';
var K = propKind(p);
if (K.mk) return '';
var sc = scState(), actor = pvActor() || c, act = byId(S.activeId), op = K.op, nm = propName(p), st = propState(p);
var dist = actor && actor.p ? propDist(actor.p, p) : 99, myTurn = !!(act && (act.id === c.id || act.owner === c.id));
var h = '<div class="sc-menu sc-prop"><div class="sc-prop-h"><b>' + K.e + ' ' + esc(nm) + '</b>' + (st ? '<span class="sc-prop-st">' + esc(st) + '</span>' : '') + '<button type="button" class="sc-x" data-sc="pclose" aria-label="Fermer">✕</button></div>';
h += p.t ? '<p class="sc-prop-t">' + esc(p.t) + '</p>' : '<p class="sc-prop-t muted">Rien de particulier à signaler.</p>';
if (op === 'chest' && p.st && p.lt) h += '<p class="sc-prop-loot">Contenu : <b>' + esc(p.lt) + '</b></p>';
if (op === 'trap' && p.dm) h += '<p class="sc-prop-loot">' + esc(p.dm) + '</p>';
if (propUsable(p) && op !== 'read') {
var why = '', needs = propNeedsRoll(p);
if (!actor || !actor.p) why = 'Ton pion n\'est pas encore placé sur la carte.';
else if (actor.hp <= 0 || condHas(actor, INCAP)) why = 'Tu ne peux pas agir dans cet état.';
else if (S.activeId && !myTurn) why = 'Ce n\'est pas ton tour.';
else if (dist > 1) why = 'Trop loin : place-toi à côté (tu es à ' + dist + ' cases).';
else if ((op === 'door' || op === 'chest') && p.lc && !p.dc && !p.st) why = 'C\'est verrouillé et il faut une clé : demande au MJ.';
var lbl = op === 'door' ? (p.st ? 'Fermer' : p.lc ? 'Crocheter / forcer' : 'Ouvrir') : op === 'chest' ? (p.lc ? 'Crocheter / forcer' : 'Ouvrir') : op === 'lever' ? 'Actionner' : op === 'portal' ? 'Emprunter' : 'Utiliser';
if (needs && !why) {
if (sc.pbonus === undefined) { try { sc.pbonus = localStorage.getItem(PB_LS) || '0'; } catch (e) { sc.pbonus = '0'; } }
h += '<span class="sc-lbl">Jet demandé : <b>' + esc(p.sk || 'compétence') + '</b>. Ton bonus, et le résultat de ton dé si tu as lancé un vrai d20 (sinon je lance pour toi) :</span><div class="sc-prop-roll"><label>Bonus <input type="number" inputmode="numeric" min="-20" max="30" data-scin="pbonus" value="' + esc(sc.pbonus) + '"></label><label>d20 <input type="number" inputmode="numeric" min="1" max="20" data-scin="pnat" placeholder="auto" value="' + esc(sc.pnat || '') + '"></label></div>';
}
h += '<div class="sc-grid"><button type="button" class="sc-btn obj" data-sc="puse:' + esc(p.id) + '"' + (why ? ' disabled' : '') + '>' + (needs ? '🎲 ' : '') + lbl + '</button>' + (sc.m === 'move' && !propBlocks(p) ? '<button type="button" class="sc-btn act" data-sc="pgo">👣 Aller sur cette case</button>' : '') + '</div>';
if (why) h += '<p class="sc-prop-why">' + esc(why) + '</p>';
} else if (sc.m === 'move' && !propBlocks(p)) h += '<div class="sc-grid"><button type="button" class="sc-btn act" data-sc="pgo">👣 Aller sur cette case</button></div>';
return h + '</div>';
}
function propClick(a, sc, who) {
var k = a[0], id = a.slice(1).join(':');
if (k === 'prop') { pv.prop = pv.prop === id ? '' : id; sc.pnat = ''; renderPlayer(); }
else if (k === 'pclose') { pv.prop = ''; renderPlayer(); }
else if (k === 'pgo') { var pp = propById(pv.prop); if (pp) scMoveTo([pp.x, pp.y]); }
else if (k === 'puse') {
var q = propById(id);
if (!q) return;
var o = { t: 'prop', actor: who.id, pid: id };
if (propNeedsRoll(q)) {
var nat = int(sc.pnat, 0), bon = clp(int(sc.pbonus, 0), -20, 30);
if (!(nat >= 1 && nat <= 20)) nat = dr(20);
o.nat = nat; o.bonus = bon; sc.pnat = '';
try { localStorage.setItem(PB_LS, String(bon)); } catch (e) { /* ignoré */ }
}
sendAction(o);
}
}
function cheb(a, b) { return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); }
function fmtM(n) { return String(n * CELL_M).replace('.', ',') + ' m'; }
function cornerOK(a, b, ms) {
if (a[0] !== b[0] && a[1] !== b[1]) { if (ms.w[b[0] + ',' + a[1]] || ms.w[a[0] + ',' + b[1]]) return false; }
return true;
}
function losOK(a, b, ms) { return losDir(a, b, ms) || losDir(b, a, ms); }
function losDir(a, b, ms) {
var x0 = a[0], y0 = a[1], x1 = b[0], y1 = b[1], dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy, guard = 0;
while (guard++ < 200) {
if (!(x0 === a[0] && y0 === a[1]) && !(x0 === x1 && y0 === y1) && ms.w[x0 + ',' + y0]) return false;
if (x0 === x1 && y0 === y1) break;
var e2 = 2 * err;
if (e2 > -dy) { err -= dy; x0 += sx; }
if (e2 < dx) { err += dx; y0 += sy; }
}
return true;
}
var ZERO_SPD = ['Agrippé', 'Entravé', 'Paralysé', 'Étourdi', 'Inconscient', 'Pétrifié'], INCAP = ['Paralysé', 'Étourdi', 'Inconscient', 'Neutralisé', 'Pétrifié'], SZ = ['TP', 'P', 'M', 'G', 'TG', 'Gig'];
function condHas(c, list) { var cs = (c && c.conds) || []; return (Array.isArray(list) ? list : [list]).some(function (x) { return cs.indexOf(x) >= 0; }); }
function spdStr(c) {
var r = c.cid && bMap[c.cid] ? bMap[c.cid].v : '', e = libFor(c);
if (!r && e && e.x && e.x.speed) r = e.x.speed;
return String(r || '');
}
function spdParse(str) {
var s = String(str || ''), res = { walk: 0, fly: 0, has: false };
function mv(m) { var v = parseFloat(m[1].replace(',', '.')); return /^f|^p/i.test(m[2]) ? v * 0.3 : v; }
var fm = /vol(?:\s+stationnaire)?\s*(\d+(?:[.,]\d+)?)\s*(m|ft|pieds?)/i.exec(s);
if (fm) res.fly = mv(fm);
var parts = s.split(',');
for (var i = 0; i < parts.length; i++) {
var p = parts[i].trim();
if (/^(vol|nage|escalade|fouissement|creusement)/i.test(p)) continue;
var m = /(\d+(?:[.,]\d+)?)\s*(m|ft|pieds?)/i.exec(p);
if (m) { res.walk = mv(m); res.has = true; break; }
}
if (!res.has && !res.fly) res.walk = 9;
return res;
}
function isFlyer(c) { var p = spdParse(spdStr(c)); return p.fly > 0 && p.fly >= p.walk; }
function speedCells(c) {
if (!c || c.hp <= 0 || condHas(c, ZERO_SPD)) return 0;
var p = spdParse(spdStr(c));
return Math.max(0, Math.floor(Math.max(p.walk, p.fly) / CELL_M + 1e-6));
}
function mvTotal(c) { return speedCells(c) * (c.dash ? 2 : 1); }
function mvLeft(c) { return Math.max(0, mvTotal(c) - int(c.mv, 0)); }
function szIdx(c) {
var e = libFor(c), z = c.cid && bMap[c.cid] ? bMap[c.cid].z : (e && e.z) || 'M', i = SZ.indexOf(z);
return i < 0 ? 2 : i;
}
function moveCtx(c) {
var ms = mapSets(), side = isAlly(c), occ = {}, block = {}, zi = szIdx(c);
S.combatants.forEach(function (o) {
if (o.id === c.id || !o.p || o.hp <= 0 || (o.fl | 0) !== FL) return;
var k = o.p[0] + ',' + o.p[1]; occ[k] = 1;
if (isAlly(o) !== side && Math.abs(szIdx(o) - zi) < 2) block[k] = 1;
});
return { ms: ms, W: S.map.w, H: S.map.h, sk: c.p[0] + ',' + c.p[1], occ: occ, block: block, prone: condHas(c, 'À terre') && c.hp > 0, fly: isFlyer(c), swim: canSwim(c) };
}
function stepCost(X, cur, dx, dy) {
var nx = cur[0] + dx, ny = cur[1] + dy, nk = nx + ',' + ny, ms = X.ms;
if (nx < 0 || ny < 0 || nx >= X.W || ny >= X.H || ms.w[nk] || X.block[nk] || (ms.o[nk] && !(X.fly && ms.o[nk] === 2) && !(X.swim && ms.wa[nk] && ms.o[nk] === 2))) return 0;
if (dx && dy && !cornerOK(cur, [nx, ny], ms)) return 0;
return 1 + (ms.d[nk] && !X.fly ? 1 : 0) + (X.prone ? 1 : 0);
}
function reachFrom(c, budget) {
var X = moveCtx(c), cost = {}, prev = {}, q = [c.p], qi = 0;
cost[X.sk] = 0;
while (qi < q.length && qi < 6000) {
var cur = q[qi++], ck = cur[0] + ',' + cur[1], cc = cost[ck];
for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
if (!dx && !dy) continue;
var sc = stepCost(X, cur, dx, dy);
if (!sc) continue;
var nx = cur[0] + dx, ny = cur[1] + dy, nk = nx + ',' + ny, nc = cc + sc;
if (nc > budget) continue;
if (cost[nk] === undefined || nc < cost[nk]) { cost[nk] = nc; prev[nk] = ck; q.push([nx, ny]); }
}
}
return { cost: cost, prev: prev, occ: X.occ, sk: X.sk };
}
function astar(c, to, X) {
X = X || moveCtx(c);
var gk = to[0] + ',' + to[1];
if (!c.p || gk === X.sk || to[0] < 0 || to[1] < 0 || to[0] >= X.W || to[1] >= X.H) return null;
var heap = [], g = {}, prev = {}, done = {}, n = 0, sx = c.p[0], sy = c.p[1];
function hf(x, y) { return Math.max(Math.abs(x - to[0]), Math.abs(y - to[1])); }
function push(it) { heap.push(it); var i = heap.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (heap[p][0] <= it[0]) break; heap[i] = heap[p]; i = p; } heap[i] = it; }
function pop() {
var top = heap[0], last = heap.pop();
if (heap.length) { var i = 0, L = heap.length; for (;;) { var l = 2 * i + 1, r = l + 1, m = i, mv = last[0]; if (l < L && heap[l][0] < mv) { m = l; mv = heap[l][0]; } if (r < L && heap[r][0] < mv) { m = r; } if (m === i) break; heap[i] = heap[m]; i = m; } heap[i] = last; }
return top;
}
g[X.sk] = 0; push([hf(sx, sy) * 1.001, sx, sy]);
while (heap.length && n++ < 9000) {
var it = pop(), x = it[1], y = it[2], k = x + ',' + y;
if (done[k]) continue;
done[k] = 1;
if (k === gk) {
var path = [], q = k, guard = 0;
while (q && q !== X.sk && guard++ < 400) { var pp = q.split(','); path.unshift([+pp[0], +pp[1]]); q = prev[q]; }
return { cost: g[gk], path: path };
}
for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
if (!dx && !dy) continue;
var sc = stepCost(X, [x, y], dx, dy);
if (!sc) continue;
var nx = x + dx, ny = y + dy, nk = nx + ',' + ny, ng = g[k] + sc;
if (done[nk] || (g[nk] !== undefined && ng >= g[nk])) continue;
g[nk] = ng; prev[nk] = k; push([ng + hf(nx, ny) * 1.001, nx, ny]);
}
}
return null;
}
function partialMove(X, c, path, budget) {
var cur = c.p, cum = 0, best = -1, bc = 0, i;
for (i = 0; i < path.length; i++) {
var p = path[i], st = stepCost(X, cur, p[0] - cur[0], p[1] - cur[1]);
if (!st) break;
cum += st;
if (cum > budget) break;
if (!X.occ[p[0] + ',' + p[1]]) { best = i; bc = cum; }
cur = p;
}
if (best < 0) return null;
return { to: path[best], cost: bc, path: path.slice(0, best + 1), rest: path.slice(best + 1), far: true };
}
function moveToward(c, cell, budget) {
var X = moveCtx(c), gk = cell[0] + ',' + cell[1];
if (gk === X.sk || X.occ[gk]) return null;
var ap = astar(c, cell, X);
if (!ap) return null;
if (ap.cost <= budget) return { to: cell, cost: ap.cost, path: ap.path, rest: [], far: false, X: X };
var pm = partialMove(X, c, ap.path, budget);
if (pm) { pm.X = X; pm.total = ap.cost; }
return pm;
}
function pathTo(R, tk) {
var out = [], k = tk, g = 0;
while (k && k !== R.sk && g++ < 200) { var p = k.split(','); out.unshift([int(p[0], 0), int(p[1], 0)]); k = R.prev[k]; }
return out;
}
function reachOf(o) { var at = atksFor(o), r = 1; at.forEach(function (a) { if (REACH_RE.test(String(a.n).toLowerCase())) r = 2; }); return r; }
function oppHolders(c, path) {
if (!path.length || c.dg) return [];
var side = isAlly(c), hs = S.combatants.filter(function (o) { return o.id !== c.id && o.p && (o.fl | 0) === (c.fl | 0) && o.hp > 0 && isAlly(o) !== side && !isNeutral(o) && !condHas(o, INCAP) && !ecoOf(o).r; });
var out = [], prevc = c.p;
path.forEach(function (cell) {
hs.forEach(function (h) { var r = reachOf(h); if (cheb(h.p, prevc) <= r && cheb(h.p, cell) > r && out.indexOf(h) < 0) out.push(h); });
prevc = cell;
});
return out;
}
function oppProvokers(c, path) {
if (!path.length || c.dg) return [];
var side = isAlly(c), hs = S.combatants.filter(function (o) { return o.id !== c.id && o.p && (o.fl | 0) === (c.fl | 0) && o.hp > 0 && isAlly(o) !== side && !isNeutral(o) && !condHas(o, INCAP) && !ecoOf(o).r; });
var names = [], prevc = c.p;
path.forEach(function (cell) {
hs.forEach(function (h) { var r = reachOf(h); if (cheb(h.p, prevc) <= r && cheb(h.p, cell) > r && names.indexOf(h.name) < 0) names.push(h.name); });
prevc = cell;
});
return names;
}
function atkProf(a) {
var n = String((a && a.n) || '').toLowerCase(), w = wpnOf(n), cells = 1, norm = 1, ranged = false, reach = 1, i;
if (w) {
reach = wHas(w, 'alg') ? 2 : 1;
if (w.m) { norm = rcells(w.m[0]); cells = rcells(w.m[1]); ranged = true; }
else if (w.t) { norm = rcells(w.t[0]); cells = rcells(w.t[1]); ranged = !!w.d; }
else { cells = norm = reach; }
} else {
for (i = 0; i < RW.length; i++) if (RW[i][0].test(n)) { cells = RW[i][1]; ranged = true; break; }
if (!ranged && REACH_RE.test(n)) cells = 2;
norm = cells; reach = ranged ? 1 : cells;
}
return { k: 'atk', cells: cells, norm: norm, ranged: ranged, reach: reach, kind: 'foe' };
}
function spRange(r) {
var s = String((r && r.r) || '').toLowerCase(), m = /(\d+(?:[.,]\d+)?)\s*m\b/.exec(s), v = m ? parseFloat(m[1].replace(',', '.')) : 0;
if (/contact|toucher/.test(s)) return 1;
if (/km|illimit|vue|sp[eé]cial/.test(s)) return 99;
if (/^perso/.test(s)) return v ? Math.max(1, Math.round(v / CELL_M)) : 3;
return v ? Math.max(1, Math.round(v / CELL_M)) : 99;
}
function spSelf(r) { return /^perso/.test(String((r && r.r) || '').toLowerCase()) && !r.at && !r.sv; }
function spProf(r) { var cells = spRange(r); return { k: 'sp', cells: cells, ranged: cells > 1, kind: spSelf(r) ? 'self' : (r.hd && !r.dm && !r.at && !r.sv) ? 'ally' : 'foe', ix: r.ix }; }
function tgtCheck(me, t, p, lite) {
if (!t) return 'Choisis une cible d\'abord.';
if (lite) { /* MJ : pas de règle de camp */ }
else if (p.kind === 'foe') {
if (t.id === me.id) return 'Tu ne peux pas te cibler toi-même.';
if (isAlly(t) === isAlly(me)) return t.name + ' est un allié : tu ne peux pas l\'attaquer.';
if (t.hp <= 0) return t.name + ' est déjà à terre.';
} else if (p.kind === 'aid') {
if (t.id === me.id) return 'Tu ne peux pas t\'aider toi-même.';
if (!isAlly(t)) return 'Choisis un allié à aider.';
} else if (p.kind === 'ally') {
if (!isAlly(t) && (t.tags || []).indexOf('Neutre') < 0) return 'Ce sort vise un allié.';
}
if (mapOn()) {
var pa = me.p, pt = t.p;
if (!pa) return 'Ton pion n\'est pas encore placé sur la carte (demande au MJ).';
if (!pt) return t.name + ' n\'est pas sur la carte.';
if ((me.fl | 0) !== (t.fl | 0)) return t.name + ' est à un autre étage.';
var dd = cheb(pa, pt), ms = mapSets();
if (dd > p.cells) return t.name + ' est trop loin : ' + dd + ' case' + (dd > 1 ? 's' : '') + ' (' + fmtM(dd) + '), portée ' + p.cells + ' case' + (p.cells > 1 ? 's' : '') + ' (' + fmtM(p.cells) + ').';
if (dd === 1 && !cornerOK(pa, pt, ms)) return 'Un obstacle bloque le passage vers ' + t.name + '.';
if (dd > 1 && !losOK(pa, pt, ms)) return 'Un obstacle bloque la vue : ' + t.name + ' est derrière un mur.';
}
return '';
}
function floorBarHTML(mode) {
var n = floorsN(), i, h = '';
if (n < 2) return '';
if (mode !== 'mj') return '<div class="mp-floors" aria-label="Étage"><span class="mp-fl on">🏰 ' + esc(floorName(FL)) + '</span></div>';
for (i = 0; i < n; i++) {
var cnt = S.combatants.filter(function (c) { return c.p && (c.fl | 0) === i; }).length;
h += '<button type="button" class="mp-fl' + (i === FL ? ' on' : '') + '" data-flv="' + i + '" aria-pressed="' + (i === FL) + '">' + esc(floorName(i)) + (cnt ? '<span class="mp-fln">' + cnt + '</span>' : '') + '</button>';
}
return '<div class="mp-floors" role="group" aria-label="Étages">' + h + '</div>';
}
function edBgHTML() {
var M = CM(), b = M.bg, h = '<details class="ed-sec" data-sec="bg"' + (mjm.sec.bg ? ' open' : '') + '><summary>🖼 Image de fond' + (b ? ' (active)' : '') + '</summary>';
h += '<p class="hint">Pose un plan dessiné sous la grille ; murs, objets et pions restent par-dessus. Cale-la avec sa position et sa taille en cases, puis pose des <b>murs et obstacles invisibles</b> (outil 👻) sur ce que tu vois.</p>';
h += '<div class="btnrow"><button type="button" class="btn sm' + (b && b.u === 'g' ? ' primary' : '') + '" data-ed="bg:g">🏰 Guilde (25×28)</button></div>';
h += snd.assets ? '<label class="ed-f">Importer une image<input type="file" accept="image/*" data-bgfile="1"></label>' : '<p class="hint">Import d\'image indisponible ici (stockage non accessible).</p>';
if (mjm.bgmsg) h += '<p class="ed-msg">' + esc(mjm.bgmsg) + '</p>';
if (b) {
h += '<div class="ed-2"><label class="ed-f">X (cases)<input type="number" step="0.25" data-edf="bgx" value="' + b.x + '"></label><label class="ed-f">Y (cases)<input type="number" step="0.25" data-edf="bgy" value="' + b.y + '"></label></div>';
h += '<div class="ed-2"><label class="ed-f">Largeur (cases)<input type="number" step="0.25" min="1" data-edf="bgw" value="' + b.w + '"></label><label class="ed-f">Hauteur (cases)<input type="number" step="0.25" min="1" data-edf="bgh" value="' + b.h + '"></label></div>';
h += '<div class="btnrow"><button type="button" class="btn sm" data-ed="bg:fit">Étirer sur la carte</button><button type="button" class="btn sm" data-ed="bg:off">🗑 Retirer l\'image</button></div>';
}
return h + '</details>';
}
function bgUpload(file) {
mjm.sec.bg = true;
if (!snd.assets || !snd.assets.upload) { mjm.bgmsg = 'Import indisponible ici.'; renderEd(true); return; }
mjm.bgmsg = 'Import en cours…'; renderEd(true);
var fr = new FileReader();
fr.onerror = function () { mjm.bgmsg = 'Fichier illisible.'; renderEd(true); };
fr.onload = function () {
var im = new Image();
im.onerror = function () { mjm.bgmsg = 'Image illisible : essaie un PNG ou JPG.'; renderEd(true); };
im.onload = function () {
var r = Math.min(1, 2000 / Math.max(im.width, im.height, 1)), cv = document.createElement('canvas');
cv.width = Math.max(1, Math.round(im.width * r)); cv.height = Math.max(1, Math.round(im.height * r));
cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
var ratio = cv.width / cv.height;
cv.toBlob(function (bl) {
if (!bl) { mjm.bgmsg = 'Image trop lourde ou illisible.'; renderEd(true); return; }
var pr;
try { pr = snd.assets.upload(bl); } catch (e1) { pr = Promise.reject(e1); }
Promise.resolve(pr).then(function (res) {
var id = res && res.id ? String(res.id) : '';
if (!/^[\w-]{4,64}$/.test(id)) throw new Error('id');
var M = CM(), wc = M.w;
mutate(function () { M.bg = { u: 'a:' + id, x: 0, y: 0, w: wc, h: Math.round(wc / ratio * 100) / 100 }; }, null);
mjm.bgmsg = 'Image posée : cale-la avec les champs ci-dessous.'; renderMjScene(); renderEd(true);
}, function () { mjm.bgmsg = 'Import refusé (stockage plein ou accès limité).'; renderEd(true); });
}, 'image/jpeg', 0.86);
};
im.src = String(fr.result);
};
fr.readAsDataURL(file);
}
function edFloorsHTML() {
var M0 = S.map, n = floorsN(), i, h = '<details class="ed-sec" data-sec="fl"' + (mjm.sec.fl ? ' open' : '') + '><summary>🏰 Étages (' + n + ')</summary><p class="hint">Chaque étage a son propre décor, ses murs, ses objets et son brouillard. Les pions ne voient et n\'attaquent que sur leur étage. Pose un « Escalier / échelle » et relie-le à son pendant (bouton « Créer le pendant » dans ses réglages).</p>';
for (i = 0; i < n; i++) {
var nm = i === 0 ? (M0.f0 || '') : (M0.fl[i - 1].nm || ''), cn = mjm.cfm === 'fldel:' + i;
h += '<div class="ed-fl' + (i === FL ? ' on' : '') + '"><button type="button" class="chip' + (i === FL ? ' on' : '') + '" data-ed="fl:go:' + i + '" aria-pressed="' + (i === FL) + '">' + (i === FL ? '● affiché' : 'Afficher') + '</button><input type="text" maxlength="30" data-edf="fnm:' + i + '" value="' + esc(nm) + '" placeholder="' + (i === 0 ? 'Rez-de-chaussée' : 'Étage ' + i) + '" aria-label="Nom du niveau ' + (i + 1) + '">' +
'<button type="button" class="btn sm" data-ed="fl:up:' + i + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="Monter ce niveau">↑</button><button type="button" class="btn sm" data-ed="fl:down:' + i + '"' + (i === n - 1 ? ' disabled' : '') + ' aria-label="Descendre ce niveau">↓</button>' +
(n > 1 ? '<button type="button" class="btn sm" data-ed="fl:del:' + i + '">' + (cn ? 'Confirmer ?' : '🗑') + '</button>' : '') + '</div>';
}
h += '<div class="btnrow"><button type="button" class="btn sm primary" data-ed="fl:add"' + (n >= 6 ? ' disabled' : '') + '>➕ Nouvel étage vide</button><button type="button" class="btn sm" data-ed="fl:dup"' + (n >= 6 ? ' disabled' : '') + '>⧉ Dupliquer l\'étage affiché</button></div>';
if (mjm.mlmsg && mjm.sec.fl) h += '<p class="ed-msg">' + esc(mjm.mlmsg) + '</p>';
return h + '</details>';
}
function flAction(v) {
var a = v.split(':'), k = a[0], i = int(a[1], FL), M0 = S.map, n = floorsN();
if (!M0) return;
if (k === 'go') { mjm.fl = clp(i, 0, n - 1); mjm.psel = ''; mjm.fk = fkNow(); syncFl(); return; }
if (k === 'add' || k === 'dup') {
if (n >= 6) { mjm.mlmsg = 'Maximum : 6 niveaux.'; return; }
var src = floorLayers(M0, FL), L;
if (k === 'add') L = normLayers({ am: src.am }, M0.w, M0.h, {}, {}, {});
else {
L = JSON.parse(JSON.stringify({ bg: src.bg, wl: src.wl, iw: src.iw, io: src.io, df: src.df, tr: src.tr, fg: src.fg, ex: src.ex, ok: src.ok, tp: src.tp, am: src.am, pr: src.pr }));
var idm = {};
L.pr.forEach(function (p) { var o = p.id; p.id = uid(); idm[o] = p.id; });
L.pr.forEach(function (p) { p.lk = idm[p.lk] || ''; });
}
L.nm = k === 'dup' ? (floorName(FL) + ' (copie)').slice(0, 30) : '';
mutate(function () { if (!M0.fl) M0.fl = []; M0.fl.push(L); mjm.fl = M0.fl.length; mjm.psel = ''; mjm.fk = fkNow(); }, null);
syncFl();
return;
}
if (k === 'del') {
if (n < 2 || i < 0 || i >= n) return;
if (mjm.cfm !== 'fldel:' + i) { mjm.cfm = 'fldel:' + i; return; }
mjm.cfm = '';
mutate(function () {
var arr = getFloors(M0);
arr.splice(i, 1);
setFloors(M0, arr);
S.combatants.forEach(function (c) { if ((c.fl | 0) === i) { c.p = null; c.fl = 0; } else if ((c.fl | 0) > i) c.fl = (c.fl | 0) - 1; });
var ids = {};
arr.forEach(function (L2) { (L2.pr || []).forEach(function (p) { ids[p.id] = 1; }); });
arr.forEach(function (L2) { (L2.pr || []).forEach(function (p) { if (p.lk && !ids[p.lk]) p.lk = ''; }); });
mjm.fl = clp(mjm.fl | 0, 0, n - 2); mjm.psel = ''; mjm.fk = '';
}, null);
syncFl();
return;
}
if (k === 'up' || k === 'down') {
var j = k === 'up' ? i - 1 : i + 1;
if (i < 0 || j < 0 || i >= n || j >= n) return;
mutate(function () {
var arr = getFloors(M0), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
setFloors(M0, arr);
S.combatants.forEach(function (c) { if ((c.fl | 0) === i) c.fl = j; else if ((c.fl | 0) === j) c.fl = i; });
if ((mjm.fl | 0) === i) mjm.fl = j; else if ((mjm.fl | 0) === j) mjm.fl = i;
mjm.fk = '';
}, null);
syncFl();
}
}
function placeOnFloor(list) {
var M = CM(), ms = mapSets(), occ = {}, cells = [], sp = { a: [], e: [] }, x, y;
S.combatants.forEach(function (c) { if (c.p && (c.fl | 0) === FL) occ[c.p[0] + ',' + c.p[1]] = 1; });
M.pr.forEach(function (p) { if (p.k === 'spawna') sp.a.push([p.x, p.y]); else if (p.k === 'spawne') sp.e.push([p.x, p.y]); });
for (x = 0; x < M.w; x++) for (y = 0; y < M.h; y++) if (!ms.w[x + ',' + y] && !ms.o[x + ',' + y]) cells.push([x, y]);
list.forEach(function (c) {
var ally = isAlly(c), sl = ally ? sp.a : sp.e, y0 = ally ? M.h - 2 : 1, x0 = Math.floor(M.w / 2), best = null, bs = 1e9, i;
for (i = 0; i < sl.length && !best; i++) { var sk = sl[i][0] + ',' + sl[i][1]; if (!occ[sk] && !ms.w[sk] && !ms.o[sk]) best = sl[i]; }
if (!best) {
if (sl.length) { x0 = sl[0][0]; y0 = sl[0][1]; }
cells.forEach(function (p) { var k = p[0] + ',' + p[1]; if (occ[k]) return; var sc = Math.abs(p[0] - x0) + Math.abs(p[1] - y0) * (sl.length ? 1 : 1.6) + (ms.d[k] ? 3 : 0); if (sc < bs) { bs = sc; best = p; } });
}
if (best) { c.p = [best[0], best[1]]; c.fl = FL; occ[best[0] + ',' + best[1]] = 1; }
});
}
function mapPlaceNew() {
if (!mapOn()) return;
var M0 = S.map, nF = floorsN(), spA = -1, spE = -1, fi, byF = {};
S.combatants.forEach(function (c) { if (c.p && (c.p[0] >= M0.w || c.p[1] >= M0.h)) c.p = null; });
for (fi = nF - 1; fi >= 0; fi--) floorLayers(M0, fi).pr.forEach(function (p) { if (p.k === 'spawna') spA = fi; if (p.k === 'spawne') spE = fi; });
if (spA < 0) spA = spE >= 0 ? spE : 0;
if (spE < 0) spE = spA;
S.combatants.forEach(function (c) { if (c.p) return; var f = isAlly(c) ? spA : spE; (byF[f] = byF[f] || []).push(c); });
Object.keys(byF).forEach(function (f) { withFloor(int(f, 0), function () { placeOnFloor(byF[f]); }); });
fogUpdate();
}
function isNeutral(c) { var e = libFor(c); return (c.tags || []).indexOf('Neutre') >= 0 || !!(e && e.tags && e.tags.indexOf('Neutre') >= 0); }
function checkVictory() {
if (!S.activeId || S.won) return;
var foes = S.combatants.filter(function (c) { return !isAlly(c) && !isNeutral(c); });
if (foes.length && foes.every(function (c) { return c.hp <= 0; })) {
var r = S.round;
S.won = { n: Date.now(), r: r }; S.activeId = null; S.round = 1; S.gap = 0;
rcClearAll(); S.combatants.forEach(ecoReset);
S.log.unshift('Round ' + r + ' · Victoire ! Tous les ennemis sont vaincus : fin du combat');
S.log = S.log.slice(0, 40);
}
}
function winKey() {
if (S.won && winSeen !== 'w' + S.won.n) return 'w' + S.won.n;
var pjs = S.combatants.filter(function (c) { return c.kind === 'pj' && !c.owner; });
if (S.activeId && pjs.length && pjs.every(function (c) { return c.hp <= 0; }) && winSeen !== 'l' + S.round) return 'l' + S.round;
return '';
}
function winHTML() {
var k = winKey();
if (!k) return '';
var win = k.charAt(0) === 'w', cf = '', i, cols = ['#FFD25A', '#6CF59A', '#7FD0FF', '#FF8FA3', '#C9A8FF'];
if (win) for (i = 0; i < 30; i++) cf += '<i style="left:' + ((i * 37 + 11) % 100) + '%;background:' + cols[i % 5] + ';animation-delay:' + ((i % 9) * 0.18) + 's;animation-duration:' + (2.2 + (i % 5) * 0.35) + 's"></i>';
return '<div class="sc-win' + (win ? '' : ' lose') + '" data-sc="winclose" role="button" tabindex="0" aria-label="Fermer"><div class="sc-win-in"><div class="sc-win-t">' + (win ? 'VICTOIRE !' : 'DÉFAITE…') + '</div><div class="sc-win-s">' + (win ? 'Tous les ennemis sont vaincus. Le combat est terminé.' : 'Tout le groupe est à terre.') + '</div><div class="sc-win-h">Touche pour continuer</div></div>' + cf + '</div>';
}
function mapTok(c, mode, actor, valid, tgmode) {
var ally = isAlly(c), down = c.hp <= 0, e = libFor(c), img = e && e.img ? e.img : '', pct = Math.max(0, Math.min(100, Math.round(c.hp / c.max * 100)));
var cls = 'sc-unit mp-tok mp-c ' + (ally ? 'ally' : 'foe') + (S.activeId === c.id ? ' act' : '') + (down ? ' down' : '') + (tgmode && valid ? ' tgtable' : '') + (tgmode && !valid ? ' out' : '') + (actor && c.id === actor.id ? ' me' : '') + (mode === 'pv' && pv.tgt === c.id ? ' sel' : '') + (mode === 'mj' && mjm.sel === c.id ? ' sel' : '') + (mode === 'mj' && mjTgtId() === c.id ? ' tgt' : '') + (pxMv[c.id] > Date.now() ? ' mv' : '') + (CAN[c.p[0] + ',' + c.p[1]] ? ' uc' : '');
return '<div class="' + cls + '" style="--x:' + c.p[0] + ';--y:' + c.p[1] + '" data-scu="' + esc(c.id) + '"' + (mode === 'pv' ? ' data-sc="unit:' + esc(c.id) + '" role="button" tabindex="0"' : '') + ' aria-label="' + esc(c.name) + '" title="' + esc(c.name) + '">' +
'<div class="sc-por">' + (img ? '<img alt="" src="' + img + '">' : '<span class="ph">' + esc(initials(c.name)) + '</span>') + '</div>' + (mode === 'mj' ? mapBadges(c) : '') + '<i class="mp-hp ' + (pct <= 25 ? 'bad' : pct <= 50 ? 'warn' : '') + '"><b style="width:' + pct + '%"></b></i><span class="mp-lb">' + esc(c.name) + (mode === 'mj' ? ' · ' + c.hp : '') + '</span></div>';
}
function mapBadges(c) {
var b = '';
if (c.hp <= 0) b += '<i title="À terre / 0 PV">💀</i>';
if (c.sh) b += '<i title="Bouclier">🛡</i>';
if (c.dg) b += '<i title="Désengagé">↩</i>';
if (c.dash) b += '<i title="A foncé">»</i>';
if (c.conds && c.conds.length) b += '<i title="' + esc(c.conds.join(', ')) + '">⚠' + c.conds.length + '</i>';
return b ? '<span class="mp-bd">' + b + '</span>' : '';
}
var zoneShown = false;
function zoneFlow() { if (simple()) return null; var best = null; Object.keys(flows).forEach(function (k) { var f = flows[k]; if (f && f.zone && f.zone.step !== 'done' && (!best || f.src === S.activeId)) best = f; }); return best; }
function zoneOverlay(M) {
var f = zoneFlow(); zoneShown = !!f;
if (!f) return '';
var z = f.zone, src = f.src ? byId(f.src) : null;
if (!src || !src.p || (src.fl | 0) !== FL) return '';
var sh = z.shape, g = zGeom(f, z, src), c0 = g ? g.c0 : src, ms = mapSets(), o = '', x, y;
var n = 0;
if (g) {
for (x = 0; x < M.w; x++) for (y = 0; y < M.h; y++) {
if (ms.w[x + ',' + y]) continue;
if (zHas(g, [x, y])) { o += '<i class="mp-c mp-z" style="--x:' + x + ';--y:' + y + '"></i>'; n++; }
}
}
o += '<i class="mp-c mp-zo" style="--x:' + c0.p[0] + ';--y:' + c0.p[1] + '" title="' + (zCtrMode(sh) ? 'Centre de la zone' : 'Origine') + '"></i>';
return o;
}
function mapHTML(mode, me, sc) {
var M = CM(), ms = mapSets(), ov = '', body = '', x, y, actor = mode === 'pv' && me ? pvActor() : null;
var tgmode = mode === 'pv' && sc && sc.m === 'target' && sc.pend && !sc.crit;
if (mode === 'pv' && sc && sc.m === 'move' && actor && actor.p && S.activeId === actor.id) {
var R = reachFrom(actor, mvLeft(actor));
Object.keys(R.cost).forEach(function (k) { if (!R.occ[k] && k !== R.sk) { var p = k.split(','); ov += '<i class="mp-c mp-r" style="--x:' + p[0] + ';--y:' + p[1] + '"></i>'; } });
}
if (tgmode && actor && actor.p) {
var pr = sc.pend.prof;
for (x = Math.max(0, actor.p[0] - pr.cells); x <= Math.min(M.w - 1, actor.p[0] + pr.cells); x++) for (y = Math.max(0, actor.p[1] - pr.cells); y <= Math.min(M.h - 1, actor.p[1] + pr.cells); y++) {
var pp = [x, y], d0 = cheb(actor.p, pp);
if (!d0 || ms.w[x + ',' + y]) continue;
if (d0 === 1 ? cornerOK(actor.p, pp, ms) : losOK(actor.p, pp, ms)) ov += '<i class="mp-c mp-t" style="--x:' + x + ';--y:' + y + '"></i>';
}
}
if (mode === 'pv' && sc && sc.m === 'move' && sc.mvp && actor) {
sc.mvp.path.forEach(function (p) { ov += '<i class="mp-c mp-p" style="--x:' + p[0] + ';--y:' + p[1] + '"></i>'; });
(sc.mvp.rest || []).forEach(function (p) { ov += '<i class="mp-c mp-p mp-p2" style="--x:' + p[0] + ';--y:' + p[1] + '"></i>'; });
var ae = libFor(actor), ai = ae && ae.img ? ae.img : '', gp = sc.mvp.to;
ov += '<div class="mp-c mp-ghost" style="--x:' + gp[0] + ';--y:' + gp[1] + '"><div class="sc-por">' + (ai ? '<img alt="" src="' + ai + '">' : '<span class="ph">' + esc(initials(actor.name)) + '</span>') + '</div></div>';
}
if (mode === 'mj' && mjm.sel && !mjFree()) {
var sc0 = byId(mjm.sel);
if (sc0 && sc0.p && S.activeId === sc0.id) { var R0 = reachFrom(sc0, mvLeft(sc0)); Object.keys(R0.cost).forEach(function (k) { if (!R0.occ[k] && k !== R0.sk) { var p0 = k.split(','); ov += '<i class="mp-c mp-r" style="--x:' + p0[0] + ';--y:' + p0[1] + '"></i>'; } }); }
}
if (mode === 'mj') { try { ov += zoneOverlay(M); } catch (e) { /* ignoré */ } } else zoneShown = false;
M.df.forEach(function (k) { var p = k.split(','); body += '<i class="mp-c mp-d" style="--x:' + p[0] + ';--y:' + p[1] + '"></i>'; });
if (mode === 'mj') { (M.iw || []).forEach(function (k) { var p = k.split(','); body += '<i class="mp-c mp-iw" style="--x:' + p[0] + ';--y:' + p[1] + '" title="Mur invisible (bloque passage et vue)"></i>'; }); (M.io || []).forEach(function (k) { var p = k.split(','); body += '<i class="mp-c mp-io" style="--x:' + p[0] + ';--y:' + p[1] + '" title="Obstacle invisible (bloque le passage)"></i>'; }); }
var wS = {}; M.wl.forEach(function (k) { wS[k] = 1; });
M.wl.forEach(function (k) { var p = k.split(','), wc = PX ? (wS[p[0] + ',' + (+p[1] + 1)] ? '' : ' wf') + (wS[p[0] + ',' + (+p[1] - 1)] ? '' : ' wu') : ''; body += '<i class="mp-c mp-w' + wc + '" style="--x:' + p[0] + ';--y:' + p[1] + '"></i>'; });
var fog = fogCalc(), L = mapLayers(mode, M, fog);
var toks = S.combatants.filter(function (c) { return c.p && (c.fl | 0) === FL && (mode !== 'pv' || !fog || isAlly(c) || (fog[c.p[1]] || [])[c.p[0]] === 2); }).sort(function (a, b) { return (a.hp <= 0 ? 0 : 1) - (b.hp <= 0 ? 0 : 1); }).map(function (c) {
var valid = tgmode && actor ? tgtCheck(actor, c, sc.pend.prof) === '' : false;
return mapTok(c, mode, actor, valid, tgmode);
}).join('');
var tline = '';
if (mode === 'mj') {
var ta = byId(S.activeId), tid0 = mjTgtId(), tt = tid0 ? byId(tid0) : null;
if (ta && ta.p && tt && tt.p && tt.id !== ta.id && (ta.fl | 0) === FL && (tt.fl | 0) === FL) {
var dd0 = cheb(ta.p, tt.p), mx = (ta.p[0] + tt.p[0] + 1) / 2, my = (ta.p[1] + tt.p[1] + 1) / 2;
tline = '<svg class="mp-line" viewBox="0 0 ' + M.w + ' ' + M.h + '" preserveAspectRatio="none" aria-hidden="true"><line x1="' + (ta.p[0] + 0.5) + '" y1="' + (ta.p[1] + 0.5) + '" x2="' + (tt.p[0] + 0.5) + '" y2="' + (tt.p[1] + 0.5) + '"/></svg><span class="mp-dist" style="left:' + (mx / M.w * 100) + '%;top:' + (my / M.h * 100) + '%">' + dd0 + ' c. · ' + fmtM(dd0) + '</span>';
}
}
var rect = '';
if (mode === 'mj' && mjm.paint && mjm.paint.shape === 'rect') {
var pa9 = mjm.paint, rx0 = Math.min(pa9.a[0], pa9.b[0]), ry0 = Math.min(pa9.a[1], pa9.b[1]), rw = Math.abs(pa9.a[0] - pa9.b[0]) + 1, rh = Math.abs(pa9.a[1] - pa9.b[1]) + 1;
rect = '<i class="mp-c mp-rect" style="--x:' + rx0 + ';--y:' + ry0 + ';--w:' + rw + ';--h:' + rh + '"></i>';
}
var tray = '';
if (mode === 'mj') {
var un = S.combatants.filter(function (c) { return !c.p; }), offf = S.combatants.filter(function (c) { return c.p && (c.fl | 0) !== FL; });
var sl = mjm.sel ? byId(mjm.sel) : null, info = '';
if (sl && sl.p && S.activeId === sl.id && !mjFree()) info = ' · reste <b>' + mvLeft(sl) + '/' + mvTotal(sl) + '</b> cases' + (sl.dash ? ' (Foncer)' : '');
tray = '<div class="mp-tray"><span class="sm">Pion sélectionné : <b>' + (sl ? esc(sl.name) : 'aucun') + '</b>' + info + (mjm.tool === 'move' ? ' · touche un pion puis une case' : '') + '</span>' +
(sl && S.activeId === sl.id ? '<button type="button" class="chip" data-mpact="dash">Foncer</button><button type="button" class="chip" data-mpact="dis">Se désengager</button>' + (condHas(sl, 'À terre') ? '<button type="button" class="chip" data-mpact="stand">Se relever</button>' : '') : '') + (mjm.note ? '<span class="sm" style="color:#FFB4A8;flex-basis:100%">' + esc(mjm.note) + '</span>' : '') + un.map(function (c) { return '<button type="button" class="chip' + (mjm.sel === c.id ? ' on' : '') + '" data-mpsel="' + esc(c.id) + '">' + esc(c.name) + ' (hors carte)</button>'; }).join('') + offf.map(function (c) { return '<button type="button" class="chip' + (mjm.sel === c.id ? ' on' : '') + '" data-mpsel="' + esc(c.id) + '">' + esc(c.name) + ' (' + esc(floorName(c.fl | 0)) + ')</button>'; }).join('') + '</div>';
}
return floorBarHTML(mode) + '<div class="mp-scroll"><div class="mp-grid' + (PX ? ' pxe-' + pxEnv(S.env) : '') + (mode === 'mj' && gzHidden() ? ' nogz' : '') + '" style="--cols:' + M.w + ';--rows:' + M.h + '" data-mpw="' + M.w + '" data-mph="' + M.h + '"><div class="mp-bgsvg">' + scBg(S.env) + '</div>' + bgImgHTML(M) + L.tr + '<div class="mp-lines"></div>' + body + L.pr + ov + rect + tline + L.am + L.lt + L.fg + toks + (M.nm ? '<div class="mp-cap">' + esc(M.nm) + '</div>' : '') + '</div></div><div class="mp-leg">1 case = 1,5 m · ■ obstacle · ▨ terrain difficile (2 cases)' + pxLeg() + zoomHTML() + '</div>' + tray;
}
function mapCellAt(g, e) {
var W = int(g.getAttribute('data-mpw'), 1), H = int(g.getAttribute('data-mph'), 1), r = g.getBoundingClientRect(), cs = r.width / W;
var x = Math.floor((e.clientX - r.left) / cs), y = Math.floor((e.clientY - r.top) / cs);
return x < 0 || y < 0 || x >= W || y >= H ? null : [x, y];
}
function scMoveTo(cell) {
var sc = scState(), a = pvActor();
if (!a || !a.p || !mapOn()) return;
if (!S.activeId) {
var Xf = moveCtx(a), kf = cell[0] + ',' + cell[1], Af = kf === Xf.sk || Xf.occ[kf] ? null : astar(a, cell, Xf);
if (!Af) { pv.msg = 'Tu ne peux pas aller là : obstacle, eau, lave, abîme ou case occupée.'; pv.err = true; renderPlayer(); return; }
pv.msg = ''; pv.err = false;
sendAction({ t: 'move', actor: a.id, to: cell, free: 1 });
return;
}
if (S.activeId !== a.id) { pv.msg = 'Ce n\'est pas ton tour.'; pv.err = true; renderPlayer(); return; }
if (a.md) { pv.msg = 'Ton déplacement est déjà terminé.'; pv.err = true; renderPlayer(); return; }
var mt = moveToward(a, cell, mvLeft(a));
if (!mt) { pv.msg = 'Tu ne peux pas aller là : aucun chemin (obstacle, eau, lave, abîme) ou case occupée.'; pv.err = true; sc.mvp = null; renderPlayer(); return; }
sc.mvp = { to: mt.to, cost: mt.cost, path: mt.path, rest: mt.rest, far: mt.far ? cell : null, total: mt.total || mt.cost, warn: oppProvokers(a, mt.path) };
pv.msg = ''; pv.err = false; renderPlayer();
}
function standUp(c) {
var half = Math.floor(mvTotal(c) / 2);
if (!condHas(c, 'À terre') || c.hp <= 0) return c.name + ' n\'est pas à terre.';
if (mvLeft(c) < half) return c.name + ' n\'a pas assez de déplacement pour se relever (' + half + ' cases).';
mutate(function () { c.conds = c.conds.filter(function (x) { return x !== 'À terre'; }); c.mv = int(c.mv, 0) + half; }, c.name + ' se relève (' + half + ' case' + (half > 1 ? 's' : '') + ' de déplacement)');
return '';
}
function mjAct(k) {
var c = byId(mjm.sel);
if (!c || !S.activeId || S.activeId !== c.id) { mjm.note = 'Sélectionne la créature dont c\'est le tour.'; renderMjScene(); return; }
if (k === 'dash') { if (ecoOf(c).a) { mjm.note = c.name + ' a déjà utilisé son action.'; renderMjScene(); return; } ecoApply(c, 'a'); mutate(function () { c.dash = 1; }, c.name + ' fonce : déplacement doublé (' + mvTotal(c) + ' cases)'); }
else if (k === 'dis') { if (ecoOf(c).a) { mjm.note = c.name + ' a déjà utilisé son action.'; renderMjScene(); return; } ecoApply(c, 'a'); mutate(function () { c.dg = 1; }, c.name + ' se désengage : pas d\'attaque d\'opportunité ce tour'); }
else if (k === 'stand') { mjm.note = standUp(c); renderMjScene(); }
}
function mjCell(e) { var g = $('mjScene') ? $('mjScene').querySelector('.mp-grid') : null; return g ? mapCellAt(g, e) : null; }
function mjOcc(cell, except) {
var r = null;
S.combatants.forEach(function (c) { if (c.p && (c.fl | 0) === FL && c.p[0] === cell[0] && c.p[1] === cell[1] && c.id !== except && (!r || r.hp <= 0)) r = c; });
return r;
}
function mjPaint(cell) {
var p = mjm.paint, key = cell[0] + ',' + cell[1];
if (!p || !mapOn() || p.shape !== 'free') return;
if (p.last === key) return;
p.last = key;
if ((p.tool === 'wall' || p.tool === 'ghost') && p.op === 'add' && p.tool === 'wall' && mjOcc(cell, '')) return;
edApply(p.tool, cell[0], cell[1], p.op);
S.example = false; save(); renderMjScene();
}
function edDragTo(cell) {
var d = mjm.drag, p = d ? propById(d.id) : null;
if (!p) return;
var M = CM(), K0 = propKind(p), fp = kfp(K0), nx = clp(cell[0], 0, M.w - fp[0]), ny = clp(cell[1], 0, M.h - fp[1]);
if (p.x === nx && p.y === ny) return;
var carry = isSurf(p) ? M.pr.filter(function (q) { return q.id !== p.id && isTop(q) && propCovers(p, q.x, q.y); }) : [], ex = [p.id].concat(carry.map(function (q) { return q.id; }));
if (!propFits(M, p.k, nx, ny, ex)) return;
if (!d.moved) { undoStack.push(JSON.stringify(S)); if (undoStack.length > 30) undoStack.shift(); mutSeq++; redoStack = []; d.moved = true; }
var dx = nx - p.x, dy = ny - p.y;
p.x = nx; p.y = ny;
carry.forEach(function (q) { q.x += dx; q.y += dy; });
S.example = false; save(); renderMjScene();
}
var EDT = { terrain: 1, wall: 1, diff: 1, prop: 1, fog: 1, erase: 1, ok: 1 };
function edHover(e) {
var g = $('mjScene') ? $('mjScene').querySelector('.mp-grid') : null, el = g ? g.querySelector('.mp-hov') : null, cell = g && EDT[mjm.tool] ? mapCellAt(g, e) : null;
if (!g) return;
if (!cell) { if (el) el.style.display = 'none'; return; }
var key = mjm.tool + ':' + mjm.tc + ':' + mjm.pk + ':' + (mjm.fop || '');
if (!el) { el = document.createElement('i'); el.className = 'mp-c mp-hov'; g.appendChild(el); }
var KH = mjm.tool === 'prop' ? (kindOf(mjm.pk) || PR.chest) : null, fph = kfp(KH), M9 = CM();
el.style.display = ''; el.style.setProperty('--x', KH ? clp(cell[0], 0, M9.w - fph[0]) : cell[0]); el.style.setProperty('--y', KH ? clp(cell[1], 0, M9.h - fph[1]) : cell[1]);
el.style.setProperty('--fw', fph[0]); el.style.setProperty('--fh', fph[1]);
if (el.__k !== key) {
el.__k = key;
var KQ = kindOf(mjm.pk) || PR.chest;
el.className = (fph[0] > 1 || fph[1] > 1 ? 'fp ' : '') + 'mp-c mp-hov' + (mjm.tool === 'terrain' && TERR[mjm.tc] ? ' ' + TERR[mjm.tc].c : '') + ' t-' + mjm.tool;
el.innerHTML = mjm.tool === 'prop' ? '<span class="mp-pe">' + kIco(KQ) + '</span>' : mjm.tool === 'wall' ? '■' : mjm.tool === 'ghost' ? '👻' : mjm.tool === 'erase' ? '⌫' : mjm.tool === 'ok' ? '🌉' : mjm.tool === 'fog' ? (mjm.fop === 'show' ? '👁' : '🌫') : '';
}
}
function mjDown(e) {
if (!mapOn() || (e.target.closest && e.target.closest('.sc-win'))) return;
var ma = e.target.closest ? e.target.closest('[data-mpact]') : null;
if (ma) { mjAct(ma.getAttribute('data-mpact')); return; }
var fb = e.target.closest ? e.target.closest('[data-flv]') : null;
if (fb) { mjm.fl = int(fb.getAttribute('data-flv'), 0); mjm.psel = ''; mjm.fk = fkNow(); syncFl(); renderMjScene(); renderEd(true); return; }
var tk = e.target.closest ? e.target.closest('[data-mpsel]') : null;
if (tk) { mjm.sel = tk.getAttribute('data-mpsel'); renderMjScene(); return; }
var cell = mjCell(e);
if (!cell) return;
mjm.pfx = ptrF(e);
var M = CM(), tool = mjm.tool, ck0 = cell[0] + ',' + cell[1], pr0 = propCycle(M, cell[0], cell[1], mjm.psel) || propHit(M, ptrF(e));
if (tool === 'prop' && pr0) { var kq = kindOf(mjm.pk); if (kq && kq.ti && propFits(M, mjm.pk, cell[0], cell[1], '')) pr0 = null; }
if (tool === 'move') {
var oc = mjOcc(cell, '');
if (oc && mtPick(oc)) return;
if (oc && oc.id !== mjm.sel) { mjm.sel = oc.id; renderMjScene(); renderEd(true); return; }
var c = byId(mjm.sel), ms = mapSets(), ck = ck0;
if (!c && pr0 && !oc) { mjm.psel = pr0.id; renderMjScene(); renderEd(true); return; }
if (c && !oc && !ms.w[ck] && !(ms.o[ck] && !mjFree())) {
if (!c.p || mjFree()) { mjm.note = ''; mutate(function () { c.p = [cell[0], cell[1]]; c.fl = FL; fogUpdate(); }, null); }
else if ((c.fl | 0) !== FL) { mjm.note = c.name + ' est à un autre étage : utilise un escalier, ou coche « Déplacement libre » pour le placer ici.'; renderMjScene(); }
else if (S.activeId !== c.id) { mjm.note = c.name + ' : ce n\'est pas son tour (coche « Déplacement libre » pour le placer sans limite).'; renderMjScene(); }
else {
var Rm = moveToward(c, cell, mvLeft(c));
if (!Rm) { mjm.note = c.name + ' ne peut pas aller là : aucun chemin (obstacle, eau, lave, abîme), case occupée, ou plus de déplacement (il lui reste ' + mvLeft(c) + ' case' + (mvLeft(c) > 1 ? 's' : '') + ').'; renderMjScene(); }
else {
var pm = Rm.path, wm = oppProvokers(c, pm), cm = Rm.cost, from1 = c.p.slice(), to1 = Rm.to; mjm.note = Rm.far ? c.name + ' avance de ' + cm + ' case' + (cm > 1 ? 's' : '') + ' vers la destination (trop loin pour y arriver ce tour).' : '';
mutate(function () { c.p = [to1[0], to1[1]]; c.mv = int(c.mv, 0) + cm; oaRegisterPre(c, pm, from1); fxCap = ''; setFx('move', c.id, '', cm, ''); propStep(c); }, function () { return c.name + ' se déplace de ' + cm + ' case' + (cm > 1 ? 's' : '') + ' (reste ' + mvLeft(c) + ')' + (wm.length ? ' · ⚠ provoque une attaque d\'opportunité de ' + wm.join(', ') : ''); });
}
}
} else if (c && !oc && (ms.w[ck] || ms.o[ck])) { mjm.note = 'Case infranchissable (mur, objet, eau, lave ou abîme). Les volants et nageurs passent ; « Déplacement libre » place sans limite.'; renderMjScene(); }
return;
}
if (tool === 'select') {
var oc2 = mjOcc(cell, '');
if (oc2) { mjm.sel = oc2.id; mjm.psel = ''; renderMjScene(); renderEd(true); return; }
if (pr0) {
mjm.psel = pr0.id; dragStart(pr0, e);
try { $('mjScene').setPointerCapture(e.pointerId); } catch (x1) { /* ignoré */ }
} else mjm.psel = '';
renderMjScene(); renderEd(true);
return;
}
if (tool === 'prop' && pr0) {
mjm.psel = pr0.id; dragStart(pr0, e);
try { $('mjScene').setPointerCapture(e.pointerId); } catch (x2) { /* ignoré */ }
renderMjScene(); renderEd(true);
return;
}
if (tool === 'prop' && M.pr.length >= 200) { mjm.note = 'Maximum de 200 objets sur une carte.'; renderMjScene(); return; }
var shape = edShapeEff();
undoStack.push(JSON.stringify(S)); if (undoStack.length > 30) undoStack.shift(); mutSeq++; redoStack = [];
if (shape === 'fill' && (tool === 'terrain' || tool === 'fog')) {
edFlood(cell[0], cell[1]);
S.example = false; if (mayProcess()) fogUpdate(); save(); render();
return;
}
var op = 'add';
if (tool === 'erase') op = 'del';
else if (tool === 'wall') op = M.wl.indexOf(ck0) >= 0 ? 'del' : 'add';
else if (tool === 'ghost') op = (mjm.gk === 'o' ? M.io : M.iw).indexOf(ck0) >= 0 ? 'del' : 'add';
else if (tool === 'diff') op = M.df.indexOf(ck0) >= 0 ? 'del' : 'add';
else if (tool === 'ok') op = M.ok.indexOf(ck0) >= 0 ? 'del' : 'add';
mjm.paint = { tool: tool, op: op, last: '', shape: shape === 'rect' ? 'rect' : 'free', a: cell, b: cell };
try { $('mjScene').setPointerCapture(e.pointerId); } catch (x) { /* ignoré */ }
if (mjm.paint.shape === 'rect') renderMjScene(); else mjPaint(cell);
}
function mjMoveEv(e) {
if (mjm.paint) {
var cell = mjCell(e);
if (!cell) return;
if (mjm.paint.shape === 'rect') { if (mjm.paint.b[0] !== cell[0] || mjm.paint.b[1] !== cell[1]) { mjm.paint.b = cell; renderMjScene(); } }
else mjPaint(cell);
} else if (mjm.drag) { if (snapStep() < 1 && mjm.drag.g) edDragFine(ptrF(e)); else { var c2 = mjCell(e); if (c2) edDragTo(c2); } }
else { edHover(e); mjPathPrev(e); }
}
function ptrF(e) { var g = $('mjScene') ? $('mjScene').querySelector('.mp-grid') : null; if (!g) return null; var r = g.getBoundingClientRect(), cs = r.width / Math.max(1, int(g.getAttribute('data-mpw'), 1)); return [(e.clientX - r.left) / cs, (e.clientY - r.top) / cs]; }
function dragStart(p, e) {
var f = ptrF(e);
mjm.drag = { id: p.id, moved: false, g: f ? [f[0] - (p.x + (p.dx || 0)), f[1] - (p.y + (p.dy || 0))] : null };
}
function edDragFine(f) {
var d = mjm.drag, p = d ? propById(d.id) : null;
if (!p || !d.g || !f) return;
var st = snapStep(), M = CM(), fp = kfp(propKind(p));
var px = clp(Math.round((f[0] - d.g[0]) / st) * st, 0, M.w - fp[0]), py = clp(Math.round((f[1] - d.g[1]) / st) * st, 0, M.h - fp[1]);
var nx = clp(Math.round(px), 0, M.w - fp[0]), ny = clp(Math.round(py), 0, M.h - fp[1]);
var ndx = Math.round((px - nx) * 100) / 100, ndy = Math.round((py - ny) * 100) / 100;
if (nx === p.x && ny === p.y && ndx === (p.dx || 0) && ndy === (p.dy || 0)) return;
var cx = nx !== p.x || ny !== p.y, carry = [], ex = [];
if (cx) {
carry = isSurf(p) ? M.pr.filter(function (q) { return q.id !== p.id && isTop(q) && propCovers(p, q.x, q.y); }) : [];
ex = [p.id].concat(carry.map(function (q) { return q.id; }));
if (!propFits(M, p.k, nx, ny, ex)) return;
}
if (!d.moved) { undoStack.push(JSON.stringify(S)); if (undoStack.length > 30) undoStack.shift(); mutSeq++; redoStack = []; d.moved = true; }
var mx = nx - p.x, my = ny - p.y;
p.x = nx; p.y = ny;
if (ndx) p.dx = ndx; else delete p.dx;
if (ndy) p.dy = ndy; else delete p.dy;
carry.forEach(function (q) { q.x += mx; q.y += my; });
S.example = false; save(); renderMjScene();
}
function mjPathPrev(e) {
var g = $('mjScene') ? $('mjScene').querySelector('.mp-grid') : null;
if (!g) return;
function clr() { Array.prototype.forEach.call(g.querySelectorAll('.mp-pv'), function (n) { n.remove(); }); g.__pk = ''; }
var c = mjm.tool === 'move' && mjm.sel ? byId(mjm.sel) : null, cell = c ? mapCellAt(g, e) : null;
if (!c || !cell || !c.p || mjFree() || S.activeId !== c.id || (c.fl | 0) !== FL || mjOcc(cell, '') || !mapOn()) { if (g.__pk) clr(); return; }
var key = c.id + ':' + c.p + ':' + cell + ':' + c.mv;
if (g.__pk === key) return;
clr(); g.__pk = key;
var mt = moveToward(c, cell, mvLeft(c));
if (!mt) return;
var h = '';
mt.path.forEach(function (p) { h += '<i class="mp-c mp-p mp-pv" style="--x:' + p[0] + ';--y:' + p[1] + '"></i>'; });
mt.rest.forEach(function (p) { h += '<i class="mp-c mp-p mp-p2 mp-pv" style="--x:' + p[0] + ';--y:' + p[1] + '"></i>'; });
g.insertAdjacentHTML('beforeend', h);
}
function mjUp() {
var p = mjm.paint, d = mjm.drag;
if (p) {
mjm.paint = null;
if (p.shape === 'rect') { edCells(p.a, p.b).forEach(function (q) { if (!(p.tool === 'wall' && p.op === 'add' && mjOcc(q, ''))) edApply(p.tool, q[0], q[1], p.op); }); }
S.example = false; if (mayProcess()) fogUpdate(); save(); render();
}
if (d) { mjm.drag = null; if (d.moved && mayProcess()) fogUpdate(); render(); renderEd(true); }
}
function mjSyncCtl() {
var on = mapOn();
if ($('mpOn')) $('mpOn').checked = on;
if ($('mpTools')) $('mpTools').hidden = !on;
if ($('mjEdBox')) $('mjEdBox').hidden = !on;
if ($('mpFree')) $('mpFree').checked = !!mjm.free;
if (S.map) { if ($('mpW') && document.activeElement !== $('mpW')) $('mpW').value = S.map.w; if ($('mpH') && document.activeElement !== $('mpH')) $('mpH').value = S.map.h; }
Array.prototype.forEach.call(document.querySelectorAll('[data-mptool]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mptool') === mjm.tool)); });
}
mjm.tc = 's'; mjm.pk = 'chest'; mjm.pg = 5; mjm.shape = 'free'; mjm.psel = ''; mjm.fop = 'hide'; mjm.phid = false; mjm.cfm = ''; mjm.mln = ''; mjm.json = ''; mjm.mlmsg = ''; mjm.sec = {}; mjm.drag = null; mjm.cf = null; mjm.hov = '';
var TPLK = { D: 'door', G: 'gate', C: 'chest', T: 'table', K: 'chair', B: 'barrel', X: 'crate', F: 'brazier', S: 'statue', P: 'pillar', L: 'lever', Q: 'trap', A: 'spawna', E: 'spawne', R: 'rock', Y: 'pine', O: 'tree', U: 'bush', Z: 'bed', W: 'shelf', I: 'camp', N: 'tent', M: 'crystal', V: 'vase', H: 'hut', J: 'rune' };
var TPL = [
{ n: 'Place du village', env: 'ville', base: 'p', rows: [
'hhhhhhhhhhhhhhhhhhhhhhhhhh',
'hhhhhhhhhhhhhhhhhhhhhhhhhh',
'hhhhhhhhhhhhhhhhhhhhhhhhhh',
'hhhhhhhhhhhhhhhhhhhhhhhhhh',
'hhhhhhhhhhhhhhhhhhhhhhhhhh',
'..........................',
'..........................',
'...........qqq............',
'...........qqq............',
'...........qqq............',
'..........................',
'..........................',
'..........................',
'..........................',
'hhhhhhhhhhhhhhhhhhhhhhhhhh'],
info: { '12,8': { n: 'Puits', t: 'Un puits de pierre, la corde usée par les ans. Une pièce de cuivre brille au fond.' } },
pp: [['mouton', 3, 2], ['mouton', 5, 3], ['belier', 7, 1], ['mouton_noir', 9, 3], ['vache', 14, 2], ['chevre', 18, 1], ['chevre', 20, 3], ['poule', 22, 2], ['poule', 24, 3], ['poule', 23, 1], ['lapin', 16, 4], ['foin', 12, 1], ['chien_blanc', 6, 4],
['tree', 1, 1], ['tree', 24, 0], ['pine', 0, 4], ['bush', 11, 3], ['bush', 21, 4],
['puits', 12, 8], ['lampadaire', 9, 10], ['lampadaire', 15, 10],
['comptoir', 3, 7], ['pichets', 3, 7], ['charcuterie', 4, 7], ['bout_verte', 5, 7], ['chope_p', 6, 7],
['table_larg', 17, 7], ['bol', 17, 7], ['cartes', 18, 7], ['jetons', 19, 7], ['chope_p', 20, 8], ['bougie_o', 18, 8],
['etabli', 22, 11], ['enclume_b', 20, 11], ['four', 23, 11], ['seau', 22, 11],
['tonneau_v', 1, 9], ['tonneau_v2', 2, 9], ['caisses_v', 1, 11], ['sacs', 2, 11], ['caisse_v', 3, 11], ['chope_v', 1, 9],
['banc_v', 9, 12], ['benja', 8, 8], ['lorian', 15, 8], ['chien_brun', 10, 9], ['chat_roux', 5, 9], ['chat_gris_dort', 6, 11], ['chat_blanc', 19, 10], ['rat', 3, 12],
['spawna', 11, 13], ['spawna', 12, 13], ['spawna', 13, 13], ['spawna', 14, 13], ['spawne', 22, 5], ['spawne', 23, 5], ['spawne', 24, 5]] },
{ n: 'Auberge à étage', env: 'taverne', fa: 2, floors: [
{ nm: 'Salle commune', base: 'f', rows: [
'######################', '#....................#', '#....................#', '#....................#', '#....................#', '#....................#', '#....................#',
'#....................#', '#....................#', '#....................#', '#....................#', '#....................#', '#########D############'],
info: { '9,12': { n: 'Entrée de l\'auberge', t: 'La porte donne sur la rue. Une odeur de ragoût et de bière tiède flotte dans l\'air.' } },
pp: [['etagere_a', 2, 1], ['etagere_b', 3, 1], ['fut', 5, 1], ['tonneau_g', 6, 1], ['tonneau_h', 7, 1], ['comptoir', 3, 3], ['tabouret', 3, 4], ['tabouret', 4, 4], ['tabouret', 5, 4], ['tabouret', 6, 4],
['chandelier', 12, 3], ['table_4r', 9, 5], ['table_4r', 14, 5], ['tabouret', 8, 5], ['tabouret', 11, 5], ['tabouret', 13, 6], ['tabouret', 16, 5], ['longue_table', 9, 9], ['banc_long', 9, 10], ['banc_long', 11, 10],
['foyer', 18, 1], ['canape', 18, 3], ['fauteuil', 20, 3], ['tonneau_v', 1, 9], ['caisse_ouv', 1, 10], ['stairs', 20, 8, { id: 'sa0', lk: 'sa1', n: 'Escalier vers les chambres', t: 'Un escalier de bois craque sous chaque pas.' }],
['chope_p', 3, 3], ['chope_p', 4, 3], ['bout_brune', 5, 3], ['bol', 6, 3], ['bougie_t', 10, 5], ['chope_v', 9, 6], ['bougie_o', 14, 5], ['jetons', 15, 5], ['cartes', 14, 6],
['chope_p', 9, 9], ['pichets', 10, 9], ['charcuterie', 11, 9], ['chope_v', 12, 9],
['chat_roux_dort', 17, 3], ['chien_brun', 14, 8], ['lorian', 13, 2],
['spawna', 7, 11], ['spawna', 8, 11], ['spawna', 10, 11], ['spawna', 11, 11], ['spawne', 15, 10], ['spawne', 16, 10], ['spawne', 17, 10], ['spawne', 18, 10]] },
{ nm: 'Chambres', base: 'w', rows: [
'######################', '#......#.......#.....#', '#......#.......#.....#', '#......#.......#.....#', '#......#.......#.....#', '###D#######D#####D####', '#....................#',
'#....................#', '#....................#', '#....................#', '#....................#', '#....................#', '######################'],
info: { '17,5': { lc: 1, dc: 12, sk: 'Outils de voleur', n: 'Chambre verrouillée', t: 'La clé est restée dans la poche du tavernier.' } },
pp: [['lit_rouge', 1, 1], ['commode', 6, 1], ['bougie_p', 6, 1], ['chat_gris', 12, 7], ['armoire', 6, 4], ['lit_double', 8, 1], ['lit_double', 12, 1], ['biblio', 14, 4], ['tabouret', 10, 4],
['lit_bleu', 16, 1], ['lit_vert', 18, 1], ['chest', 20, 4, { lc: 1, dc: 13, sk: 'Outils de voleur', lt: '40 po et une clé de cave', n: 'Coffre du client' }],
['stairs', 20, 8, { id: 'sa1', lk: 'sa0', n: 'Escalier vers la salle commune' }]] }
] },
{ n: 'Guilde — rez-de-chaussée', env: 'taverne', bg: { u: 'g', x: 0, y: 0, w: 25, h: 28 },
rows: (function () { var r = [], i; for (i = 0; i < 28; i++) r.push(new Array(26).join('.')); return r; })(),
iw: ['10,11', '10,24', '11,11', '11,24', '12,10', '12,11', '12,24', '12,6', '12,7', '12,8', '12,9', '13,11', '13,24', '14,11', '14,24', '15,11', '15,24', '15,6', '16,11', '16,12', '16,13', '16,24', '16,6', '17,13', '17,24', '17,6', '18,13', '18,24', '18,6', '19,13', '19,24', '19,6', '2,10', '2,11', '2,12', '2,13', '2,14', '2,15', '2,16', '2,17', '2,18', '2,19', '2,20', '2,21', '2,22', '2,23', '2,24', '2,6', '2,7', '2,8', '2,9', '20,24', '20,6', '21,13', '21,24', '21,6', '22,13', '22,24', '22,6', '23,10', '23,11', '23,12', '23,13', '23,14', '23,15', '23,16', '23,17', '23,18', '23,19', '23,20', '23,21', '23,22', '23,23', '23,24', '23,6', '23,7', '23,8', '23,9', '3,13', '3,24', '3,6', '4,24', '4,6', '5,13', '5,24', '5,6', '6,13', '6,24', '6,6', '7,13', '7,24', '7,6', '8,11', '8,12', '8,13', '8,6', '9,11', '9,13', '9,6'],
io: ['10,10', '10,14', '10,18', '10,20', '11,10', '11,14', '12,14', '13,14', '13,23', '14,12', '14,14', '14,21', '14,23', '15,2', '15,21', '15,22', '15,3', '15,4', '16,0', '16,1', '16,17', '16,2', '16,20', '16,21', '16,22', '16,3', '16,4', '17,0', '17,17', '17,18', '18,16', '18,17', '18,18', '18,19', '18,3', '18,4', '19,3', '19,4', '21,0', '21,1', '21,18', '21,19', '21,2', '21,20', '21,21', '21,3', '22,0', '22,1', '22,18', '22,19', '22,2', '22,20', '22,21', '22,3', '22,4', '22,5', '23,0', '23,1', '3,17', '3,18', '3,19', '3,20', '3,7', '4,18', '4,19', '4,20', '4,22', '4,23', '4,5', '4,7', '4,9', '5,22', '5,23', '5,5', '5,7', '5,9', '6,21', '6,22', '6,23', '6,5', '6,7', '6,9', '7,7', '7,9', '8,18', '8,20', '9,19', '9,20'],
info: { },
pp: [['spawna', 8, 26], ['spawna', 9, 26], ['spawna', 8, 27], ['spawna', 9, 27], ['spawne', 9, 2], ['spawne', 10, 2], ['spawne', 11, 2], ['spawne', 12, 2],
['chat_roux_dort', 12, 15], ['chat_gris', 19, 23], ['lorian', 12, 18], ['benja', 6, 10], ['chien_brun', 20, 15]] },
{ n: 'Auberge du Sanglier', env: 'taverne', base: 'w', rows: [
'######################', '#WWWWW..BBB......XX.F#', '#....................#', '#.TT..TT..TT....KK...#', '#.KK..KK..KK.....T...#', '#....................#',
'#.TT..TT.....cccccc..#', '#.KK..KK.....cccccc..#', '#............cccccc..#', '#.A.A.....A..........#', '#....................#', '#..............E.E.E.#', '#########D############'],
info: { '9,12': { n: 'Entrée de l\'auberge', t: 'La porte donne sur la rue. Une odeur de ragoût et de bière tiède flotte dans l\'air.' }, '20,1': { n: 'Âtre', t: 'Un grand feu ronfle dans la cheminée.' } } },
{ n: 'Salle du trésor', env: 'donjon', base: 's', am: 'dusk', rows: [
'####################', '#P...P....#..C...M.#', '#.........D........#', '#...F.....#...Q....#', '#.........#........#', '#P...P....##########', '#.L................#', '#..A.A.........E.E.#', '#..................#', '####################'],
links: [[2, 6, 10, 2]], info: { '10,2': { lc: 1, dc: 15, sk: 'Outils de voleur', t: 'Une lourde porte bardée de fer. Une serrure ancienne en garde le passage.' }, '13,1': { lc: 1, dc: 13, sk: 'Outils de voleur', lt: '120 po, une potion de soin et une clé rouillée', t: 'Un coffre cerclé de fer.' }, '14,3': { hp: -7, dm: 'Fosse à pointes (DD 13 Dex pour l\'esquiver)', n: 'Plaque piégée' }, '17,1': { hp: 10, us: 1, lt: 'Une lueur chaude t\'enveloppe', n: 'Cristal de soin', t: 'Un cristal pulse doucement.' }, '2,6': { n: 'Levier rouillé', t: 'Un levier couvert de poussière, encore actionnable.' } } },
{ n: 'Clairière', env: 'foret', base: 'g', rows: [
'YYYYYYYYYYYYYYYYYYYYYY', 'YY...U...O.....~~..YYY', 'Y.....R....U..~~~...YY', 'Y.O.........~~~.....YY', 'Y.......I...~~.....U.Y', 'Y..A.......~~~.......Y',
'Y....A.....~~..R....YY', 'Y..A.......~~~.......YY', 'Y........U..~~~..E...YY', 'YY.....O.....~~.E.E..YY', 'YY..............E..U.YY', 'YYY....R.......O...YYY', 'YYYYYY..........YYYYYY'],
ok: ['11,5', '12,5', '13,5'], info: { '8,4': { n: 'Feu de camp', t: 'Les braises rougeoient encore : quelqu\'un était là récemment.' } } },
{ n: 'Pont sur la rivière', env: 'prairie', base: 'g', rows: [
'.....Y.....~~~~....Y..', '.O.........~~~~..U....', '...A.......~~~~.....R.', '...........~~~~.......', '....A.....wwwwww..E...', '....A.....wwwwww..E.E.',
'...........~~~~.......', '.U.........~~~~....Y..', '...Y.......~~~~..O....', '..........~~~~~.....Y.'],
info: {} },
{ n: 'Caverne de lave', env: 'grotte', base: 's', am: 'dark', fa: 2, rows: [
'######################', '#RRR.....mmm....R.MR##', '#R.....mmmmmm........#', '#.....ll.mmm...M.....#', '#....llll..........R.#', '#.A...ll.....J.......#',
'#.A..........C.......#', '#.A.......R......E...##', '#.........mm....E.E..#', '#####..............###', '#RRR#.........R.RRRR##', '######################'],
info: { '13,6': { lc: 0, lt: '2 gemmes (50 po chacune)', t: 'Un coffre coincé entre deux rochers.' }, '14,5': { n: 'Runes anciennes', hp: 5, us: 1, lt: 'Les runes s\'illuminent : +5 PV', t: 'Des symboles gravés brillent faiblement.' } } },
{ n: 'Camp de bandits', env: 'prairie', base: 'd', rows: [
'......YY......Y.......', '..N.N........N.N.....Y', '.........I...........', '..B...........XX.....', '......K..K...........', '...A.A.........E.E...',
'..........N.......E..', '.A..........B..XX....', '....R..........U.....', 'Y.................Y..'],
info: { '9,2': { n: 'Feu de camp', t: 'Un chaudron mijote au-dessus des braises.' } } },
];
function propFromInfo(p, o) { if (!o) return; if (o.lr != null) p.lr = clp(int(o.lr, 3), 1, 14); if (o.lcl && LCOL[o.lcl]) p.lcl = o.lcl; ['n', 't', 'lt', 'sk', 'dm'].forEach(function (f) { if (o[f] != null) p[f] = String(o[f]); }); ['dc', 'hp', 'us', 'lc', 'st', 'v'].forEach(function (f) { if (o[f] != null) p[f] = int(o[f], p[f]); }); }
function tplLayer(def, glob, w, h) {
var rows = def.rows || [], y, x, tr = [], info = def.info || glob.info || {};
var L = { bg: def.bg || glob.bg || null, iw: (def.iw || []).slice(), io: (def.io || []).slice(), wl: [], df: [], tr: [], pr: [], fg: [], ex: [], ok: def.ok || [], tp: def.tp || glob.tp || '', am: def.am != null ? def.am : (glob.am || '') };
var base = def.base || glob.base || '.';
for (y = 0; y < h; y++) {
var r = rows[y] || '', s = '', lc = r.charAt(r.length - 1), pad = lc === '#' || lc === 'Y' ? lc : '.';
for (x = 0; x < w; x++) {
var ch = r.charAt(x) || pad, t0 = '.';
if (ch === '#') L.wl.push(x + ',' + y);
else if (ch === '.') t0 = base;
else if (ch === '~') t0 = 'e';
else if (TERR[ch]) t0 = ch;
else if (TPLK[ch]) { t0 = base; var p = propNew(TPLK[ch], x, y); propFromInfo(p, info[x + ',' + y]); L.pr.push(p); }
s += t0;
}
tr.push(s);
}
L.tr = tr;
(def.pp || []).forEach(function (q) {
if (!PR[q[0]]) return;
var p = propNew(q[0], q[1], q[2]);
if (q[3]) { if (q[3].id) p.id = q[3].id; if (q[3].lk) p.lk = q[3].lk; propFromInfo(p, q[3]); }
L.pr.push(p);
});
return L;
}
function tplBuild(t) {
var fls = t.floors && t.floors.length ? t.floors : [t], w = 0, h = 0;
fls.forEach(function (f) { var rr = f.rows || t.rows || []; h = Math.max(h, rr.length); rr.forEach(function (r) { w = Math.max(w, r.length); }); });
var Ls = fls.map(function (f) { return tplLayer(f, t, w, h); });
var m = { on: true, w: w, h: h, ci: {}, fa: t.fa || 0, fr: 8, nm: t.n, f0: fls[0].nm || '', fl: [] };
['bg', 'wl', 'iw', 'io', 'df', 'tr', 'fg', 'ex', 'ok', 'tp', 'am', 'pr'].forEach(function (k) { m[k] = Ls[0][k]; });
Ls.slice(1).forEach(function (L, i) { L.nm = fls[i + 1].nm || ''; m.fl.push(L); });
(t.links || []).forEach(function (l) { var a = propAt(m, l[0], l[1]), b = propAt(m, l[2], l[3]); if (a && b) a.lk = b.id; });
return normalizeMap(m);
}
function fixLinks(M) {
var ids = {}, arr = getFloors(M);
arr.forEach(function (L) { (L.pr || []).forEach(function (p) { ids[p.id] = 1; }); });
arr.forEach(function (L) { (L.pr || []).forEach(function (p) { if (p.lk && !ids[p.lk]) p.lk = ''; }); });
}
function twinStairs(p, to) {
var M0 = S.map, n = floorsN();
if (!M0 || to < 0 || to >= n || to === FL) return;
var T = floorLayers(M0, to), spot = withFloor(to, function () { return freeSpotFor(CM(), p.k, p.x, p.y); });
if (!spot || T.pr.length >= 200) { mjm.mlmsg = 'Pas de place libre à cet étage.'; mjm.sec.fl = true; return; }
mutate(function () { var q = JSON.parse(JSON.stringify(p)); q.id = uid(); q.x = spot[0]; q.y = spot[1]; q.lk = p.id; T.pr.push(q); p.lk = q.id; }, null);
}
var TC = { s: '#8b8a97', w: '#a97b4e', g: '#5b9a4d', d: '#9a7a52', a: '#dcc47e', n: '#e9f1f7', c: '#8f2f35', e: '#3f86d6', m: '#5d4630', l: '#e0561f', i: '#a9dcef', r: '#6f6b66', v: '#08080f', p: '#8a7a62', q: '#9a9aa4', h: '#6f9a45', t: '#b09a68', f: '#9a6a3c' };
var thumbCache = {};
function mapThumb(d, key) {
if (key && thumbCache[key]) return thumbCache[key];
var W = d.w, H = d.h, c = 6, y, x, s = '<svg viewBox="0 0 ' + W * c + ' ' + H * c + '" class="ed-th" aria-hidden="true"><rect width="' + W * c + '" height="' + H * c + '" fill="#2d3a2e"/>';
for (y = 0; y < H; y++) {
var r = d.tr[y] || '';
x = 0;
while (x < W) {
var ch = r.charAt(x), n = 1;
while (x + n < W && r.charAt(x + n) === ch) n++;
if (TC[ch]) s += '<rect x="' + x * c + '" y="' + y * c + '" width="' + n * c + '" height="' + c + '" fill="' + TC[ch] + '"/>';
x += n;
}
}
(d.ok || []).forEach(function (k) { var p = k.split(','); s += '<rect x="' + p[0] * c + '" y="' + p[1] * c + '" width="' + c + '" height="' + c + '" fill="#c9b98a"/>'; });
d.wl.forEach(function (k) { var p = k.split(','); s += '<rect x="' + p[0] * c + '" y="' + p[1] * c + '" width="' + c + '" height="' + c + '" fill="#3b3646"/>'; });
(d.iw || []).concat(d.io || []).forEach(function (k) { var p = k.split(','); s += '<rect x="' + p[0] * c + '" y="' + p[1] * c + '" width="' + c + '" height="' + c + '" fill="#b88cff" opacity=".35"/>'; });
d.pr.forEach(function (p) { var KK = PR[p.k] || (d.ci && d.ci[p.k]); if (KK && KK.mk) { s += '<circle cx="' + (p.x * c + c / 2) + '" cy="' + (p.y * c + c / 2) + '" r="' + c / 2.4 + '" fill="' + (p.k === 'spawna' ? '#6cf59a' : p.k === 'spawne' ? '#ff6b5a' : '#b88cff') + '"/>'; } else s += '<circle cx="' + (p.x * c + c / 2) + '" cy="' + (p.y * c + c / 2) + '" r="' + c / 3 + '" fill="#ffd25a"/>'; });
s += '</svg>';
if (key) thumbCache[key] = s;
return s;
}
function mapExport() {
var M = S.map;
return { w: M.w, h: M.h, bg: M.bg ? JSON.parse(JSON.stringify(M.bg)) : null, wl: M.wl.slice(), iw: (M.iw || []).slice(), io: (M.io || []).slice(), df: M.df.slice(), tr: M.tr.slice(), ok: (M.ok || []).slice(), tp: M.tp || '', ci: JSON.parse(JSON.stringify(M.ci || {})), pr: JSON.parse(JSON.stringify(M.pr)), fg: M.fg.slice(), fa: M.fa, fr: M.fr, am: M.am, nm: M.nm, f0: M.f0 || '', fl: JSON.parse(JSON.stringify(M.fl || [])).map(function (L) { delete L.ex; return L; }) };
}
function mapLoad(d, env, nm) {
var m = normalizeMap(d);
if (!m) return false;
m.on = true; if (nm) m.nm = String(nm).slice(0, 40);
mutate(function () {
S.map = m;
if (env && /^[a-z]{3,12}$/.test(env)) S.env = env;
S.combatants.forEach(function (c) { c.p = null; c.fl = 0; });
S.oa = []; mjm.psel = ''; mjm.sel = ''; mjm.fl = 0; mjm.fk = '';
}, 'Carte chargée : ' + (m.nm || 'sans nom'));
return true;
}
var ML_LS = 'tylchronicle-maps-v1', mlList = [], mlRef = null;
function mlNorm(x) {
if (!x || !x.id) return null;
var d = normalizeMap(x.d);
if (!d) return null;
d.on = false;
return { id: String(x.id).replace(/[^\w-]/g, '').slice(0, 12), n: String(x.n || 'Carte').slice(0, 40), ts: int(x.ts, 0), env: /^[a-z]{3,12}$/.test(String(x.env || '')) ? String(x.env) : '', d: d };
}
function mlLoadLocal() { try { var r = JSON.parse(localStorage.getItem(ML_LS) || '[]'); mlList = Array.isArray(r) ? r.map(mlNorm).filter(Boolean) : []; } catch (e) { mlList = []; } }
function mlPersist() {
var s = '';
try { s = JSON.stringify(mlList); localStorage.setItem(ML_LS, s); } catch (e) { /* stockage indisponible */ }
if (mlRef && s) {
if (s.length > 700000) { mjm.mlmsg = 'Trop de cartes pour la base partagée : supprime-en quelques-unes.'; return; }
try { var p = mlRef.set({ list: JSON.parse(s), updatedAt: Date.now() }); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (e2) { /* ignoré */ }
}
}
function mlInit(db) {
if (role === 'joueur') return;
mlLoadLocal();
try {
mlRef = db.doc('campaign/maps');
mlRef.onSnapshot(function (snap) {
if (snap.metadata && snap.metadata.hasPendingWrites) return;
var v = snap.exists ? snap.data() : null;
if (v && Array.isArray(v.list)) { var rem = v.list.map(mlNorm).filter(Boolean); if (rem.length || !mlList.length) { mlList = rem; try { localStorage.setItem(ML_LS, JSON.stringify(mlList)); } catch (e) { /* ignoré */ } renderEd(true); } }
else if (mlList.length) mlPersist();
}, function () { mlRef = null; });
} catch (e) { mlRef = null; }
}
function mlFind(id) { var i; for (i = 0; i < mlList.length; i++) if (mlList[i].id === id) return mlList[i]; return null; }
function mlAction(v) {
var a = v.split(':'), k = a[0], id = a[1], M = S.map, e;
mjm.mlmsg = '';
if (k === 'save') {
var nm = String(mjm.mln || M.nm || '').trim().slice(0, 40) || 'Carte ' + (mlList.length + 1), ix = -1, ent = { id: uid(), n: nm, ts: Date.now(), env: S.env || '', d: mapExport() };
mlList.forEach(function (x, i) { if (x.n === nm) ix = i; });
if (ix >= 0) { ent.id = mlList[ix].id; mlList[ix] = ent; } else mlList.unshift(ent);
mlList = mlList.slice(0, 40); delete thumbCache[ent.id + ':' + ent.ts];
mjm.mlmsg = 'Carte « ' + nm + ' » enregistrée.'; mjm.mln = '';
mlPersist();
mutate(function () { M.nm = nm; }, null);
} else if (k === 'load') { e = mlFind(id); if (e && mapLoad(e.d, e.env, e.n)) mjm.mlmsg = 'Carte chargée (« Annuler » en haut pour revenir).'; }
else if (k === 'over') { e = mlFind(id); if (e) { e.d = mapExport(); e.ts = Date.now(); e.env = S.env || ''; mlPersist(); mjm.mlmsg = 'Carte « ' + e.n + ' » remplacée par la carte actuelle.'; } }
else if (k === 'del') { if (mjm.cfm === 'del:' + id) { mlList = mlList.filter(function (x) { return x.id !== id; }); mjm.cfm = ''; mlPersist(); } else mjm.cfm = 'del:' + id; }
else if (k === 'tpl') { var t = TPL[int(id, -1)]; if (t && mapLoad(tplBuild(t), t.env, t.n)) mjm.mlmsg = 'Modèle chargé (« Annuler » en haut pour revenir).'; }
else if (k === 'export') mjm.json = JSON.stringify({ tylchronicle: 'carte', v: 1, n: M.nm || '', env: S.env || '', map: mapExport() });
else if (k === 'import') {
try { var o = JSON.parse(mjm.json || '{}'), d0 = o && o.map ? o.map : o; if (!d0 || !d0.w) throw new Error('x'); if (mapLoad(d0, o.env, o.n || d0.nm)) mjm.mlmsg = 'Carte importée.'; } catch (er) { mjm.mlmsg = 'Texte illisible : colle le JSON exporté.'; }
}
}
var CIL_LS = 'tylchronicle-props-v1', cilRef = null, EMO = ['🔥', '🗡️', '🛡️', '🏹', '👑', '🧙', '🐉', '🕷️', '🐺', '⛓️', '🧱', '🪜', '🛶', '⚓', '🍺', '🍖', '🕯️', '📦', '🧿', '🪄', '🔑', '🧪', '🎭', '🪓', '🌋', '🌊', '🧊', '🪦', '🗺️', '💣'];
function cilList() { return Object.keys(CIL).map(function (k) { var d = JSON.parse(JSON.stringify(CIL[k])); d.id = k; return d; }); }
function cilApply(list) { CIL = {}; (Array.isArray(list) ? list : []).slice(0, 60).forEach(function (x) { if (x && CI_RE.test(String(x.id || '')) && !PR[x.id]) { var k = normKind(x); if (k) CIL[x.id] = k; } }); }
function cilLoadLocal() { try { cilApply(JSON.parse(localStorage.getItem(CIL_LS) || '[]')); } catch (e) { CIL = {}; } }
function cilPersist() {
var s = '';
try { s = JSON.stringify(cilList()); localStorage.setItem(CIL_LS, s); } catch (e) { /* stockage indisponible */ }
if (cilRef && s && s.length < 700000) { try { var p = cilRef.set({ list: JSON.parse(s), updatedAt: Date.now() }); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (e2) { /* ignoré */ } }
}
function cilInit(db) {
if (role === 'joueur' || isOwner === false) return;
cilLoadLocal();
try {
cilRef = db.doc('campaign/props');
cilRef.onSnapshot(function (snap) {
if (snap.metadata && snap.metadata.hasPendingWrites) return;
var v = snap.exists ? snap.data() : null;
if (v && Array.isArray(v.list)) { if (v.list.length || !Object.keys(CIL).length) { cilApply(v.list); try { localStorage.setItem(CIL_LS, JSON.stringify(cilList())); } catch (e) { /* ignoré */ } renderEd(true); } }
else if (Object.keys(CIL).length) cilPersist();
}, function () { cilRef = null; });
} catch (e) { cilRef = null; }
}
function edImgFile(file, cb) {
var fr = new FileReader();
fr.onerror = function () { cb(''); };
fr.onload = function () {
var im = new Image();
im.onerror = function () { cb(''); };
im.onload = function () {
var sizes = [96, 72, 56, 40], i = 0;
(function go() {
var sz = sizes[i], r = Math.min(1, sz / Math.max(im.width, im.height, 1)), cv = document.createElement('canvas');
cv.width = Math.max(1, Math.round(im.width * r)); cv.height = Math.max(1, Math.round(im.height * r));
var cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, cv.width, cv.height);
var out = cv.toDataURL('image/webp', 0.82);
if (!/^data:image\/webp/.test(out)) out = cv.toDataURL('image/png');
if (CI_IMG.test(out)) { cb(out); return; }
if (++i < sizes.length) go(); else cb('');
})();
};
im.src = fr.result;
};
fr.readAsDataURL(file);
}
function cfAction(v) {
var a = v.split(':'), k = a[0], id = a[1], f = mjm.cf;
mjm.mlmsg = '';
if (k === 'new') mjm.cf = { id: '', n: '', e: '📦', img: '', bl: 0, ls: 0, lt: 0, hid: 0, cn: 0, ti: 0, sf: 0, op: '' };
else if (k === 'edit') { var d = CIL[id]; if (d) mjm.cf = { id: id, n: d.n, e: d.e, img: d.img || '', bl: d.bl ? 1 : 0, ls: d.ls ? 1 : 0, lt: d.lt ? 1 : 0, hid: d.hid ? 1 : 0, cn: d.cn ? 1 : 0, ti: d.ti ? 1 : 0, sf: d.sf ? 1 : 0, op: d.op || '' }; }
else if (k === 'cancel') { mjm.cf = null; mjm.cfm = ''; }
else if (k === 'emo' && f) { f.e = String(v.slice(4)).slice(0, 8); f.img = ''; }
else if (k === 'noimg' && f) f.img = '';
else if (k === 'save' && f) {
if (!String(f.n).trim()) { mjm.mlmsg = 'Donne un nom à ton objet.'; return; }
var id2 = f.id || ('c_' + uid().replace(/[^a-z0-9]/g, '').slice(0, 8)), def = normKind(f);
if (!def || !CI_RE.test(id2)) return;
CIL[id2] = def; cilPersist();
if (S.map && S.map.ci && S.map.ci[id2]) mutate(function () { S.map.ci[id2] = JSON.parse(JSON.stringify(def)); }, null);
mjm.pk = id2; mjm.pg = 7; mjm.cf = null; mjm.mlmsg = 'Objet « ' + def.n + ' » enregistré dans ta bibliothèque.';
}
else if (k === 'del' && f && f.id) {
if (mjm.cfm === 'cfdel') { delete CIL[f.id]; cilPersist(); if (mjm.pk === f.id) mjm.pk = 'chest'; mjm.cf = null; mjm.cfm = ''; mjm.mlmsg = 'Objet supprimé de la bibliothèque (les exemplaires déjà posés restent sur la carte).'; }
else mjm.cfm = 'cfdel';
}
}
function cfHTML() {
var f = mjm.cf, h = '<div class="ed-ins ed-cf"><div class="ed-ins-h"><b>' + (f.id ? '✏ Modifier l\'objet' : '➕ Nouvel objet') + '</b></div>';
h += '<div class="ed-cf-prev"><span class="ed-cf-ico">' + (f.img ? '<img class="mp-pi" alt="" src="' + f.img + '">' : esc(f.e)) + '</span><span class="muted">Aperçu</span></div>';
h += '<label class="ed-f">Nom<input type="text" maxlength="30" data-cf="n" value="' + esc(f.n) + '" placeholder="Ex. : Statue ancienne"></label>';
h += '<label class="ed-f">Symbole (emoji)<input type="text" maxlength="8" data-cf="e" value="' + esc(f.e) + '" aria-label="Emoji"></label><div class="ed-emo">' + EMO.map(function (x) { return '<button type="button" class="ed-emob" data-ed="cf:emo:' + x + '">' + x + '</button>'; }).join('') + '</div>';
h += '<label class="ed-f">Ou ton image (PNG, JPG, WebP — réduite automatiquement)<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-cfimg="1"></label>' + (f.img ? '<div class="btnrow"><button type="button" class="btn sm" data-ed="cf:noimg">Retirer l\'image</button></div>' : '');
h += '<label class="ed-f">Interaction des joueuses<select data-cf="op">' + edOpts(OP_NAMES, f.op) + '</select></label>';
h += '<div class="ed-2"><label class="ed-chk"><input type="checkbox" data-cf="bl"' + (f.bl ? ' checked' : '') + '> Bloque le passage</label><label class="ed-chk"><input type="checkbox" data-cf="ls"' + (f.ls ? ' checked' : '') + '> Bloque la vue</label><label class="ed-chk"><input type="checkbox" data-cf="lt"' + (f.lt ? ' checked' : '') + '> Source de lumière</label><label class="ed-chk"><input type="checkbox" data-cf="hid"' + (f.hid ? ' checked' : '') + '> Caché par défaut</label><label class="ed-chk"><input type="checkbox" data-cf="cn"' + (f.cn ? ' checked' : '') + '> Cime : les pions dessous deviennent translucides</label><label class="ed-chk"><input type="checkbox" data-cf="ti"' + (f.ti ? ' checked' : '') + '> Petit objet : se pose sur une table</label><label class="ed-chk"><input type="checkbox" data-cf="sf"' + (f.sf ? ' checked' : '') + '> Surface : on peut poser des objets dessus</label></div>';
h += '<div class="btnrow"><button type="button" class="btn sm primary" data-ed="cf:save">💾 Enregistrer</button><button type="button" class="btn sm" data-ed="cf:cancel">Annuler</button>' + (f.id ? '<button type="button" class="btn sm" data-ed="cf:del">' + (mjm.cfm === 'cfdel' ? 'Confirmer ?' : '🗑 Supprimer') + '</button>' : '') + '</div></div>';
return h;
}
function edSw(ch) { var T = TERR[ch]; return '<button type="button" class="ed-sw ' + (T ? T.c : 'tr-x') + (mjm.tc === ch ? ' on' : '') + '" data-ed="tc:' + ch + '" aria-pressed="' + (mjm.tc === ch) + '" title="' + (T ? T.n : 'Effacer le terrain') + '"><span>' + (T ? T.n : '✕ Aucun') + '</span></button>'; }
function edChips(act, list, cur, label) { return '<div class="chips" role="group" aria-label="' + label + '">' + list.map(function (x) { return '<button type="button" class="chip' + (cur === x[0] ? ' on' : '') + '" data-ed="' + act + ':' + x[0] + '" aria-pressed="' + (cur === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
function gzHidden() { return !!mjm.gzoff && mjm.tool !== 'ghost'; }
function gzSet(off) { mjm.gzoff = !!off; try { localStorage.setItem('tc_gizmos_off', off ? '1' : '0'); } catch (e) { /* ignoré */ } }
try { mjm.gzoff = localStorage.getItem('tc_gizmos_off') === '1'; } catch (e0) { /* ignoré */ }
function snapStep() { var n = parseFloat(mjm.snap); return n > 0 && n <= 1 ? n : 1; }
function edSnap() { return edChips('snap', [['1', '▦ Case'], ['.5', '½ case'], ['.25', '¼ case'], ['.1', '🎯 Libre']], String(mjm.snap || '1'), 'Aimantation') + (snapStep() < 1 ? '<p class="hint">Placement précis : l\'objet se pose et se glisse entre les cases (la case logique reste celle de son centre). Réglages fins dans « Objet sélectionné ».</p>' : ''); }
function edShape(fill) { return edChips('shape', [['free', '✏ Libre'], ['rect', '▭ Rectangle']].concat(fill ? [['fill', '🪣 Remplir']] : []), edShapeEff(), 'Forme'); }
function edShapeEff() { var sh = mjm.shape; return sh === 'fill' && mjm.tool !== 'terrain' && mjm.tool !== 'fog' ? 'free' : sh; }
function edOpts(list, cur, ph) { return (ph != null ? '<option value="">' + ph + '</option>' : '') + list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
function edToolHTML() {
var t = mjm.tool, M = S.map;
if (t === 'move') return '<p class="hint">Touche un pion puis une case pour le déplacer. Avec « Attaquer » ouvert, touche un pion adverse pour le cibler.</p>';
if (t === 'select') return '<p class="hint">Touche un objet pour régler ses options plus bas, ou glisse-le pour le déplacer.</p>' + edSnap();
if (t === 'terrain') return '<div class="ed-sws">' + (TERR_ORDER + '.').split('').map(edSw).join('') + '</div>' + edShape(true) + '<p class="hint">Eau, lave et abîme sont <b>infranchissables</b> (sauf volants ; les nageurs passent l\'eau). Boue, glace et gravats : terrain difficile. Pour un gué ou un passage, utilise l\'outil « 🌉 Passage » ou coche l\'option dans « Ambiance et carte ».</p>';
if (t === 'ghost') return edChips('gk', [['w', '👻 Mur invisible (passage + vue)'], ['o', '🧱 Obstacle invisible (passage seul)']], mjm.gk === 'o' ? 'o' : 'w', 'Type') + '<p class="hint">Pose des cases <b>invisibles pour les joueuses</b> (violet / bleu en pointillés pour toi seulement) : utile quand le décor ou le mobilier est déjà dessiné dans la carte. Le <b>mur</b> bloque le passage et la vue ; l\'<b>obstacle</b> bloque seulement le passage (meuble, tonneau…). Touche ou glisse pour poser, re-touche pour retirer. Ça marche aussi avec le mode Rectangle.</p>' + edShape(false);
if (t === 'wall') return '<p class="hint">Touche ou glisse : pose ou retire un mur (bloque le passage et la vue).</p>' + edShape(false);
if (t === 'ok') return '<p class="hint">Touche ou glisse pour marquer des cases <b>praticables</b> malgré l\'eau, la lave ou l\'abîme (gué, pierres plates, passerelle). Re-touche pour retirer.</p>' + edShape(false);
if (t === 'diff') return '<p class="hint">Terrain difficile : coûte 2 cases de déplacement.</p>' + edShape(false);
if (t === 'erase') return '<p class="hint">Efface tout sur la case : objet, terrain, mur, terrain difficile.</p>' + edShape(false);
if (t === 'prop') {
var g = mjm.pg, q0 = String(mjm.pq || '').toLowerCase().trim(), KK = kindOf(mjm.pk) || PR.chest,
list = q0 ? Object.keys(PR).concat(Object.keys(CIL)).filter(function (k) { var Q = kindOf(k); return Q && String(Q.n).toLowerCase().indexOf(q0) >= 0; }) : g === 7 ? Object.keys(CIL) : g === 15 ? Object.keys(PR).filter(function (k) { return PR[k].ti; }) : Object.keys(PR).filter(function (k) { return PR[k].g === g; });
var nn = npcCount(), npcBtn = nn ? '<div class="btnrow ed-npcclr"><button type="button" class="btn sm danger' + (mjm.cfm === 'npcclr' ? ' armed' : '') + '" data-ed="npcclr">' + (mjm.cfm === 'npcclr' ? 'Confirmer : retirer ' + nn + ' PNJ ?' : '🐾 Retirer tous les PNJ (' + nn + ')') + '</button></div>' : '';
return npcBtn + '<div class="chips ed-tabs">' + PRO.map(function (i) { var n = PRG[i]; return '<button type="button" class="chip' + (g === i ? ' on' : '') + '" data-ed="pg:' + i + '" aria-pressed="' + (g === i) + '">' + n + '</button>'; }).join('') + '</div>' +
'<input type="search" class="ed-q" maxlength="30" data-edf="pq" value="' + esc(mjm.pq || '') + '" placeholder="🔍 Chercher un objet…" aria-label="Chercher un objet">' + (mjm.cf ? cfHTML() : '<div class="ed-props">' + list.map(function (k) { var Q = kindOf(k); return '<button type="button" class="ed-pb' + (mjm.pk === k ? ' on' : '') + '" data-ed="pk:' + k + '" aria-pressed="' + (mjm.pk === k) + '"><span class="e">' + kIco(Q) + '</span><span class="n">' + esc(Q.n) + '</span></button>'; }).join('') + (g === 7 ? '<button type="button" class="ed-pb ed-pnew" data-ed="cf:new"><span class="e">➕</span><span class="n">Créer un objet</span></button>' : '') + '</div>' +
(q0 && !list.length ? '<p class="hint">Aucun objet ne porte ce nom.</p>' : '') + (g === 7 && !q0 && !list.length ? '<p class="hint">Aucun objet perso pour l\'instant. Crée le tien : nom, symbole ou image, règles (bloque le passage, lumière, interaction…).</p>' : '') +
(CIL[mjm.pk] ? '<div class="btnrow"><button type="button" class="btn sm" data-ed="cf:edit:' + mjm.pk + '">✏ Modifier « ' + esc(CIL[mjm.pk].n) + ' »</button></div>' : '') +
'<label class="ed-chk"><input type="checkbox" data-ed="phid"' + (mjm.phid ? ' checked' : '') + '> Poser caché (tu le révéleras plus tard)</label>' + edSnap() + edShape(false) +
'<p class="hint">Touche une case vide pour poser « ' + esc(KK.n) + ' ». ' + (KK.ti ? 'Il se pose aussi <b>sur une table, un comptoir ou un tonneau</b> : touche-en un. ' : '') + (KK.an ? 'Il se promène tout seul (réglable dans ses options). ' : '') + 'Touche un objet existant pour le sélectionner (touche-le encore pour passer à l\'objet dessous), glisse-le pour le déplacer.</p>') +
(mjm.mlmsg && mjm.pg === 7 ? '<p class="ed-msg">' + esc(mjm.mlmsg) + '</p>' : '');
}
if (t === 'fog') {
return '<label class="ed-f">Brouillard <select data-edf="fa">' + edOpts([[0, 'Désactivé : tout est visible'], [1, 'Manuel : tu caches et révèles'], [2, 'Automatique : vision des joueuses + mémoire']], M.fa) + '</select></label>' +
(M.fa === 2 ? '<label class="ed-f">Rayon de vision (cases) <input type="number" min="2" max="20" data-edf="fr" value="' + M.fr + '"></label>' : '') +
edChips('fop', [['hide', '🌫 Cacher'], ['show', '👁 Révéler']], mjm.fop, 'Action') + edShape(true) +
'<div class="btnrow"><button type="button" class="btn sm" data-ed="fog:all">Tout cacher</button><button type="button" class="btn sm" data-ed="fog:none">Tout révéler</button>' + (M.fa === 2 ? '<button type="button" class="btn sm" data-ed="fog:forget">Oublier l\'exploration</button>' : '') + '</div>' +
'<p class="hint">' + (M.fa === 2 ? 'Les joueuses voient autour de leur pion (en tenant compte des murs et portes fermées) et gardent en mémoire ce qu\'elles ont exploré. Les cases « cachées » restent secrètes jusqu\'à ce que tu les révèles.' : M.fa === 1 ? 'Les cases cachées sont noires pour les joueuses. Tu vois tout, avec des hachures sur le brouillard.' : 'Choisis un mode pour activer le brouillard de guerre.') + '</p>';
}
return '';
}
function edInspector() {
var p = propById(mjm.psel), M = CM();
if (!p) return '';
var K = propKind(p), op = K.op, h = '<div class="ed-ins"><div class="ed-ins-h"><b>' + kIco(K) + ' ' + esc(K.n) + '</b><span class="muted">case ' + p.x + ', ' + p.y + '</span><button type="button" class="chip" data-ed="pdesel" aria-label="Fermer">✕</button></div>';
h += '<label class="ed-f">Nom<input type="text" maxlength="40" data-pf="n" value="' + esc(p.n) + '" placeholder="' + esc(K.n) + '"></label>';
if (K.li) h += '<div class="ed-2"><label class="ed-f">Rayon (cases)<input type="number" min="1" max="14" step="1" data-pf="lr" value="' + (p.lr || K.lr) + '"></label><label class="ed-f">Couleur<select data-pf="lcl">' + edOpts(Object.keys(LCOL).map(function (q) { return [q, LCOL[q][0]]; }), p.lcl || K.lcl) + '</select></label></div><label class="ed-chk"><input type="checkbox" data-pf="v"' + (p.v ? ' checked' : '') + '> Allumée (visible des joueuses)</label><p class="hint">La lumière perce l\'obscurité quand l\'ambiance est Crépuscule, Nuit ou Obscurité (réglage « Ambiance et carte »). Le symbole n\'est visible que par le MJ.</p><div class="btnrow"><button type="button" class="btn sm" data-ed="pdup">Dupliquer</button><button type="button" class="btn sm" data-ed="pdel">🗑 Supprimer</button></div></div>';
else if (K.mk) h += '<p class="hint">Repère visible uniquement par le MJ.' + (p.k === 'spawna' || p.k === 'spawne' ? ' Les nouveaux combattants apparaissent ici.' : '') + '</p><div class="btnrow"><button type="button" class="btn sm" data-ed="pdup">Dupliquer</button><button type="button" class="btn sm" data-ed="pdel">🗑 Supprimer</button></div></div>';
if (K.mk) return h;
h += '<div class="ed-2"><label class="ed-f">Décalage X (cases)<input type="number" step="0.05" min="-1" max="1" data-pf="dx" value="' + (p.dx || 0) + '"></label><label class="ed-f">Décalage Y (cases)<input type="number" step="0.05" min="-1" max="1" data-pf="dy" value="' + (p.dy || 0) + '"></label></div><div class="ed-2"><label class="ed-f">Taille ×<input type="number" step="0.05" min="0.25" max="4" data-pf="sc" value="' + (p.sc || 1) + '"></label><label class="ed-f">Rotation (°)<input type="number" step="5" min="-180" max="180" data-pf="rt" value="' + (p.rt || 0) + '"></label></div>' + ((p.dx || p.dy || p.sc || p.rt) ? '<div class="btnrow"><button type="button" class="btn sm" data-ed="pfine0">↺ Recentrer sur la case</button></div>' : '');
h += '<label class="ed-f">Description (lue par les joueuses)<textarea rows="2" maxlength="400" data-pf="t">' + esc(p.t) + '</textarea></label>';
h += '<label class="ed-chk"><input type="checkbox" data-pf="v"' + (p.v ? ' checked' : '') + '> Visible des joueuses</label>';
if (K.an) h += '<label class="ed-chk"><input type="checkbox" data-pf="wd"' + ((p.wd == null ? K.wd : p.wd) ? ' checked' : '') + '> Se promène (animation)</label>';
if (op === 'door' || op === 'chest') h += '<div class="ed-2"><label class="ed-chk"><input type="checkbox" data-pf="lc"' + (p.lc ? ' checked' : '') + '> Verrouillé</label><label class="ed-chk"><input type="checkbox" data-pf="st"' + (p.st ? ' checked' : '') + '> ' + (op === 'door' ? 'Ouverte' : 'Déjà ouvert') + '</label></div>';
if (op === 'door' || op === 'chest' || op === 'use') h += '<div class="ed-2"><label class="ed-f">Compétence<select data-pf="sk">' + edOpts(SKILLS.map(function (x) { return [x, x]; }), p.sk, '—') + '</select></label><label class="ed-f">DD<input type="number" min="0" max="40" data-pf="dc" value="' + p.dc + '"></label></div><p class="hint">' + (op === 'use' ? 'DD supérieur à 0 : un jet est demandé pour s\'en servir.' : 'Verrouillé + DD supérieur à 0 : les joueuses peuvent tenter un jet pour l\'ouvrir.') + '</p>';
if (op === 'chest') h += '<label class="ed-f">Contenu<input type="text" maxlength="240" data-pf="lt" value="' + esc(p.lt) + '" placeholder="120 po, une potion de soin…"></label><label class="ed-f">Effet à l\'ouverture (PV, négatif = piège)<input type="number" min="-200" max="200" data-pf="hp" value="' + p.hp + '"></label>';
if (op === 'use') h += '<div class="ed-2"><label class="ed-f">Effet PV (+ soin, − dégâts)<input type="number" min="-200" max="200" data-pf="hp" value="' + p.hp + '"></label><label class="ed-f">Utilisations (−1 = illimité)<input type="number" min="-1" max="99" data-pf="us" value="' + p.us + '"></label></div><label class="ed-f">Résultat affiché<input type="text" maxlength="240" data-pf="lt" value="' + esc(p.lt) + '" placeholder="Une lueur t\'enveloppe…"></label>';
if (op === 'trap') h += '<div class="ed-2"><label class="ed-f">Dégâts automatiques (PV, négatif)<input type="number" min="-200" max="200" data-pf="hp" value="' + p.hp + '"></label><label class="ed-chk"><input type="checkbox" data-pf="st"' + (p.st ? ' checked' : '') + '> Déjà déclenché / désarmé</label></div><label class="ed-f">Description du piège<input type="text" maxlength="60" data-pf="dm" value="' + esc(p.dm) + '" placeholder="DD 13 Dex, 2d6 perforants"></label><p class="hint">Se déclenche quand quelqu\'un marche dessus : il est alors révélé.</p>';
if (op === 'lever' || op === 'plate' || op === 'portal') {
var others = [], nF = floorsN(), fi;
for (fi = 0; fi < nF; fi++) floorLayers(S.map, fi).pr.forEach(function (q) { if (q.id !== p.id) others.push([q.id, (nF > 1 ? '[' + floorName(fi) + '] ' : '') + (propKind(q).img ? '🖼' : propKind(q).e) + ' ' + propName(q) + ' (' + q.x + ',' + q.y + ')']); });
h += '<label class="ed-f">' + (op === 'portal' ? 'Destination' : 'Actionne') + '<select data-pf="lk">' + edOpts(others, p.lk, '— aucun —') + '</select></label>';
if (op === 'lever') h += '<label class="ed-chk"><input type="checkbox" data-pf="st"' + (p.st ? ' checked' : '') + '> Activé</label>';
if (op === 'portal' && nF > 1) {
h += '<div class="btnrow">';
for (fi = 0; fi < nF; fi++) if (fi !== FL) h += '<button type="button" class="btn sm" data-ed="ptwin:' + fi + '">⇄ Créer le pendant : ' + esc(floorName(fi)) + '</button>';
h += '</div><p class="hint">Crée le même escalier à l\'autre étage et relie les deux (utilisable dans les deux sens).</p>';
}
}
h += '<div class="btnrow"><button type="button" class="btn sm" data-ed="pvis">' + (p.v ? '🙈 Cacher aux joueuses' : '👁 Révéler aux joueuses') + '</button><button type="button" class="btn sm" data-ed="pdup">Dupliquer</button><button type="button" class="btn sm" data-ed="pdel">🗑 Supprimer</button></div></div>';
return h;
}
function edLibHTML() {
var M = S.map, h = '<details class="ed-sec" data-sec="lib"' + (mjm.sec.lib ? ' open' : '') + '><summary>🗺 Mes cartes (' + mlList.length + ')</summary>';
h += '<div class="ed-save"><input type="text" maxlength="40" data-edf="mln" placeholder="Nom de la carte" value="' + esc(mjm.mln || M.nm || '') + '" aria-label="Nom de la carte"><button type="button" class="btn sm primary" data-ed="ml:save">💾 Enregistrer</button></div>';
if (mjm.mlmsg) h += '<p class="ed-msg">' + esc(mjm.mlmsg) + '</p>';
h += '<div class="ed-maps">' + (mlList.length ? mlList.map(function (e) {
return '<div class="ed-map">' + mapThumb(e.d, e.id + ':' + e.ts) + '<div class="ed-map-b"><b>' + esc(e.n) + '</b><span class="muted">' + e.d.w + '×' + e.d.h + ' · ' + e.d.pr.length + ' objet' + (e.d.pr.length > 1 ? 's' : '') + '</span><div class="btnrow"><button type="button" class="btn sm primary" data-ed="ml:load:' + e.id + '">Charger</button><button type="button" class="btn sm" data-ed="ml:over:' + e.id + '" title="Remplacer par la carte actuelle">Écraser</button><button type="button" class="btn sm" data-ed="ml:del:' + e.id + '">' + (mjm.cfm === 'del:' + e.id ? 'Confirmer ?' : '🗑') + '</button></div></div></div>';
}).join('') : '<p class="hint">Aucune carte enregistrée. Dessine ta carte puis enregistre-la ici : elle sera disponible à chaque session.</p>') + '</div></details>';
h += '<details class="ed-sec" data-sec="tpl"' + (mjm.sec.tpl ? ' open' : '') + '><summary>✨ Modèles prêts à jouer</summary><div class="ed-maps">' + TPL.map(function (t, i) {
var d = tplCache(i);
return '<div class="ed-map">' + mapThumb(d, 'tpl' + i) + '<div class="ed-map-b"><b>' + esc(t.n) + '</b><span class="muted">' + d.w + '×' + d.h + ' · ' + d.pr.length + ' objets</span><div class="btnrow"><button type="button" class="btn sm primary" data-ed="ml:tpl:' + i + '">Utiliser</button></div></div></div>';
}).join('') + '</div></details>';
h += '<details class="ed-sec" data-sec="json"' + (mjm.sec.json ? ' open' : '') + '><summary>📋 Exporter / importer</summary><p class="hint">Copie le texte pour sauvegarder ta carte ailleurs ou la partager. Colle-en un pour l\'importer.</p><textarea rows="4" data-edf="json" aria-label="Carte au format texte" placeholder="Clique sur Exporter, ou colle ici une carte">' + esc(mjm.json) + '</textarea><div class="btnrow"><button type="button" class="btn sm" data-ed="ml:export">Exporter la carte actuelle</button><button type="button" class="btn sm" data-ed="ml:import">Importer ce texte</button></div></details>';
return h;
}
var tplMem = {};
function tplCache(i) { return tplMem[i] || (tplMem[i] = tplBuild(TPL[i])); }
function hierCat(p) { var K = propKind(p); return K.li ? 'li' : K.an ? 'pn' : K.mk ? 'mk' : 'ob'; }
function edHierRows() {
var q = String(mjm.hq || '').toLowerCase().trim(), n = floorsN(), fi, h = '', tot = 0, hc = mjm.hc || (mjm.hc = {});
function hit(t) { return !q || String(t).toLowerCase().indexOf(q) >= 0; }
for (fi = 0; fi < n; fi++) {
var L = floorLayers(S.map, fi).pr || [], G = { pi: [], ob: [], li: [], pn: [], mk: [] }, key = 'f' + fi, gi, cnt = 0, body = '';
S.combatants.forEach(function (c) { if (c && c.p && c.id != null && (c.fl | 0) === fi && hit(c.name)) G.pi.push('<div class="hi-r' + (mjm.sel === c.id ? ' on' : '') + '"><button type="button" class="hi-m" data-ed="hcs:' + esc(c.id) + ':' + fi + '"><span>♟ ' + esc(c.name) + '</span><small>' + c.p[0] + ',' + c.p[1] + '</small></button></div>'); });
L.forEach(function (p) {
var K = propKind(p), nm = propName(p);
if (!hit(nm + ' ' + K.n)) return;
var g = hierCat(p);
G[g].push('<div class="hi-r' + (mjm.psel === p.id ? ' on' : '') + (p.v ? '' : ' off') + '"><button type="button" class="hi-m" data-ed="hsel:' + esc(p.id) + ':' + fi + '">' + (K.img ? kIco(K) : '<b class="hi-e">' + esc(K.e) + '</b>') + '<span>' + esc(nm) + '</span><small>' + p.x + ',' + p.y + '</small></button><button type="button" class="hi-b" data-ed="hup:' + esc(p.id) + ':' + fi + '" title="Monter (dessiné plus bas dans la liste)" aria-label="Monter">▲</button><button type="button" class="hi-b" data-ed="hdn:' + esc(p.id) + ':' + fi + '" title="Descendre" aria-label="Descendre">▼</button><button type="button" class="hi-b" data-ed="hvis:' + esc(p.id) + ':' + fi + '" title="' + (p.v ? 'Visible : cliquer pour cacher' : 'Caché : cliquer pour révéler') + '" aria-label="Visibilité">' + (p.v ? '👁' : '🙈') + '</button><button type="button" class="hi-b" data-ed="hdel:' + esc(p.id) + ':' + fi + '" title="Supprimer" aria-label="Supprimer">🗑</button></div>');
});
[['pi', '♟ Pions'], ['ob', '🧩 Objets'], ['li', '💡 Lumières'], ['pn', '🐾 PNJ et animaux'], ['mk', '📍 Repères']].forEach(function (gg) {
var arr = G[gg[0]]; if (!arr.length) return;
cnt += arr.length;
var gk = key + gg[0], cl = hc[gk];
body += '<button type="button" class="hi-gr" data-ed="hgr:' + gk + '"><span>' + (cl ? '▸' : '▾') + '</span>' + gg[1] + '<span class="hi-n">' + arr.length + '</span></button>' + (cl ? '' : arr.join(''));
});
var LL = floorLayers(S.map, fi), TG = [['wall', 'w', '■ Murs', (LL.wl || []).length], ['ghost', 'w', '👻 Murs invisibles', (LL.iw || []).length], ['ghost', 'o', '🧱 Obstacles invisibles', (LL.io || []).length], ['diff', '', '▨ Zones difficiles', (LL.df || []).length]].filter(function (r) { return r[3] && hit(r[2]); });
if (TG.length) {
var tk = key + 'te', tcl = hc[tk];
cnt += TG.length;
body += '<button type="button" class="hi-gr" data-ed="hgr:' + tk + '"><span>' + (tcl ? '▸' : '▾') + '</span>🧱 Terrain<span class="hi-n">' + TG.length + '</span></button>' + (tcl ? '' : TG.map(function (r) {
var cat = r[0] + (r[1] || ''), ask = mjm.cfm === 'hclr:' + cat + ':' + fi;
return '<div class="hi-r"><button type="button" class="hi-m" data-ed="htool:' + r[0] + ':' + r[1] + ':' + fi + '" title="Passer à cet outil"><b class="hi-e">' + r[2].split(' ')[0] + '</b><span>' + esc(r[2].slice(r[2].indexOf(' ') + 1)) + '</span><small>' + r[3] + ' cases</small></button><button type="button" class="hi-b" data-ed="hclr:' + cat + ':' + fi + '" title="Tout effacer" aria-label="Tout effacer">' + (ask ? 'Confirmer ?' : '🗑') + '</button></div>';
}).join(''));
}
tot += cnt;
if (n < 2 && !cnt) continue;
h += (n > 1 ? '<button type="button" class="hi-fl" data-ed="hgr:' + key + '"><span>' + (hc[key] ? '▸' : '▾') + '</span>🏰 ' + esc(floorName(fi)) + (fi === FL ? ' (affiché)' : '') + '<span class="hi-n">' + cnt + '</span></button>' : '') + (hc[key] ? '' : body);
}
return { h: h || '<p class="hint" style="padding:6px">' + (q ? 'Aucun résultat.' : 'La carte est vide pour l\'instant.') + '</p>', n: tot };
}
function edHierHTML() {
var r = edHierRows();
return '<details class="ed-sec" data-sec="hier"' + (mjm.sec.hier ? ' open' : '') + '><summary>🌲 Hiérarchie (' + r.n + ')</summary><label class="ed-f">Chercher<input type="search" maxlength="30" data-edf="hq" value="' + esc(mjm.hq || '') + '" placeholder="Nom ou type d\'objet…"></label><div class="hi-list" role="tree">' + r.h + '</div><p class="hint">Clic : sélectionner et centrer sur la carte. 👁 montre ou cache aux joueuses. 🗑 supprime (Annuler pour revenir).</p></details>';
}
function edHTML() {
var M = CM(), T = [['move', '👆 Pions'], ['select', '✋ Sélection'], ['terrain', '🖌 Terrain'], ['wall', '■ Murs'], ['ghost', '👻 Invisible'], ['diff', '▨ Difficile'], ['ok', '🌉 Passage'], ['prop', '🧩 Objets'], ['fog', '🌫 Brouillard'], ['erase', '⌫ Gomme']];
var h = '<div class="ed"><div class="ed-undo"><button type="button" class="btn sm" data-ed="undo"' + (undoStack.length ? '' : ' disabled') + ' title="Annuler (Ctrl+Z)">↶ Annuler</button><button type="button" class="btn sm" data-ed="redo"' + (redoStack.length ? '' : ' disabled') + ' title="Rétablir (Ctrl+Y)">↷ Rétablir</button><button type="button" class="chip' + (gzHidden() ? '' : ' on') + '" data-ed="gz" aria-pressed="' + (!gzHidden()) + '" title="Afficher ou masquer les murs et obstacles invisibles et les repères (visible par toi seulement)">' + (gzHidden() ? '🙈' : '👁') + ' Gizmos</button><span class="muted">Ctrl+Z / Ctrl+Y</span></div>' + (mjm.gzoff && mjm.tool === 'ghost' ? '<p class="hint">Gizmos masqués, mais affichés tant que l\'outil 👻 est actif.</p>' : '') + '<div class="chips ed-tools" role="group" aria-label="Outil">' + T.map(function (t) { return '<button type="button" class="chip' + (mjm.tool === t[0] ? ' on' : '') + '" data-mptool="' + t[0] + '" aria-pressed="' + (mjm.tool === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>';
h += '<div class="ed-tool">' + edToolHTML() + '</div>' + edInspector() + edHierHTML();
h += edFloorsHTML() + edBgHTML();
h += '<details class="ed-sec" data-sec="map"' + (mjm.sec.map ? ' open' : '') + '><summary>⚙ Ambiance et carte</summary><label class="ed-f">Nom de la carte<input type="text" maxlength="40" data-edf="nm" value="' + esc(M.nm) + '" placeholder="Ex. : Crypte de Valdris"></label><label class="ed-f">Ambiance<select data-edf="am">' + edOpts(AMBS, M.am) + '</select></label><p class="hint">Les brasiers, bougies, lanternes et cristaux éclairent la nuit et l\'obscurité.</p><span class="ed-sub">Terrains praticables à pied</span><label class="ed-chk"><input type="checkbox" data-edtp="e"' + (M.tp.indexOf('e') >= 0 ? ' checked' : '') + '> 💧 Eau (peu profonde, terrain difficile)</label><label class="ed-chk"><input type="checkbox" data-edtp="l"' + (M.tp.indexOf('l') >= 0 ? ' checked' : '') + '> 🌋 Lave</label><label class="ed-chk"><input type="checkbox" data-edtp="v"' + (M.tp.indexOf('v') >= 0 ? ' checked' : '') + '> 🕳 Abîme</label><div class="btnrow"><button type="button" class="btn sm" data-ed="clear">' + (mjm.cfm === 'clear' ? 'Confirmer : tout effacer ?' : floorsN() > 1 ? '🧹 Vider cet étage' : '🧹 Tout effacer (terrain, objets, murs)') + '</button></div></details>';
return h + edLibHTML() + '</div>';
}
function renderEd(force) {
var host = $('mjEd'), bx = $('mjEdBox');
if (!host) return;
if (bx && !bx.open) return;
if (role === 'joueur' || !mapOn()) { if (host.__k) { host.__k = ''; host.innerHTML = ''; } return; }
var ae = document.activeElement;
if (!force && ae && host.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
var html = edHTML();
if (host.__k === html) return;
var sy = host.parentNode ? host.parentNode.scrollTop : 0;
host.__k = html; host.innerHTML = html;
}
function propSet(p, f, v) {
if (f === 'n') p.n = String(v).slice(0, 40);
else if (f === 't') p.t = String(v).slice(0, 400);
else if (f === 'v' || f === 'lc' || f === 'st') p[f] = int(v, 0) ? 1 : 0;
else if (f === 'sk') p.sk = String(v).slice(0, 24);
else if (f === 'dc') p.dc = clp(int(v, 0), 0, 40);
else if (f === 'hp') p.hp = clp(int(v, 0), -200, 200);
else if (f === 'us') p.us = clp(int(v, -1), -1, 99);
else if (f === 'lt') p.lt = String(v).slice(0, 240);
else if (f === 'dm') p.dm = String(v).slice(0, 60);
else if (f === 'lk') p.lk = /^[\w-]{0,12}$/.test(v) ? v : '';
else if (f === 'wd') p.wd = int(v, 0) ? 1 : 0;
else if (f === 'lr') p.lr = clp(int(v, 3), 1, 14);
else if (f === 'lcl') { if (LCOL[v]) p.lcl = v; }
else if (f === 'dx' || f === 'dy') { var fv = fnum(v, -1, 1, 0); if (fv) p[f] = fv; else delete p[f]; }
else if (f === 'sc') { var sv = fnum(v, 0.25, 4, 1); if (sv !== 1) p.sc = sv; else delete p.sc; }
else if (f === 'rt') { var rv = Math.round(fnum(v, -180, 180, 0)); if (rv) p.rt = rv; else delete p.rt; }
}
function edClick(e) {
var b = e.target.closest ? e.target.closest('[data-ed],[data-mptool]') : null;
if (!b) return;
var tl = b.getAttribute('data-mptool');
if (tl) { mjm.tool = tl; mjm.cfm = ''; mjSyncCtl(); renderMjScene(); renderEd(true); return; }
var a = b.getAttribute('data-ed').split(':'), k = a[0], v = a.slice(1).join(':'), M = CM(), p = propById(mjm.psel);
if (k === 'phid') { mjm.phid = !!b.checked; return; }
if (k === 'tc') mjm.tc = v;
else if (k === 'pk') { var KQ = kindOf(v); if (KQ) { mjm.pk = v; mjm.pg = KQ.g; } }
else if (k === 'cf') cfAction(v)
else if (k === 'undo') { undo(); mjm.psel = ''; }
else if (k === 'redo') { redo(); mjm.psel = ''; }
else if (k === 'pg') { mjm.pg = clp(int(v, 0), 0, PRG.length - 1); mjm.cf = null; mjm.pq = ''; }
else if (k === 'fl') flAction(v)
else if (k === 'ptwin' && p) twinStairs(p, int(v, -1))
else if (k === 'shape') mjm.shape = v;
else if (k === 'gk') mjm.gk = v === 'o' ? 'o' : 'w';
else if (k === 'gz') gzSet(!mjm.gzoff);
else if (k === 'snap') mjm.snap = ['1', '.5', '.25', '.1'].indexOf(v) >= 0 ? v : '1';
else if (k === 'pfine0' && p) mutate(function () { delete p.dx; delete p.dy; delete p.sc; delete p.rt; }, null);
else if (k === 'bg') {
mjm.sec.bg = true;
if (v === 'g') mutate(function () { M.bg = { u: 'g', x: 0, y: 0, w: 25, h: 28 }; }, null);
else if (v === 'fit' && M.bg) mutate(function () { M.bg.x = 0; M.bg.y = 0; M.bg.w = M.w; M.bg.h = M.h; }, null);
else if (v === 'off') mutate(function () { M.bg = null; }, null);
}
else if (k === 'htool') {
var tp0 = v.split(':'), tfi = int(tp0[2], 0);
if (tfi !== (viewFloorNow() | 0) && tfi >= 0 && tfi < floorsN()) { mjm.fl = tfi; mjm.fk = fkNow(); syncFl(); M = CM(); }
if (/^(wall|ghost|diff)$/.test(tp0[0])) { mjm.tool = tp0[0]; if (tp0[0] === 'ghost') mjm.gk = tp0[1] === 'o' ? 'o' : 'w'; mjm.cfm = ''; mjSyncCtl(); }
}
else if (k === 'hclr') {
var cp = v.split(':'), cfi = int(cp[1], 0);
if (mjm.cfm === 'hclr:' + v) {
mjm.cfm = '';
if (cfi !== (viewFloorNow() | 0) && cfi >= 0 && cfi < floorsN()) { mjm.fl = cfi; mjm.fk = fkNow(); syncFl(); M = CM(); }
mutate(function () { var LL = floorLayers(S.map, cfi); if (cp[0] === 'wallw') LL.wl = []; else if (cp[0] === 'ghostw') LL.iw = []; else if (cp[0] === 'ghosto') LL.io = []; else if (cp[0] === 'diff') LL.df = []; }, 'Terrain effacé');
} else mjm.cfm = 'hclr:' + v;
}
else if (k === 'hup' || k === 'hdn') {
var rp = v.split(':'), rid = rp[0], rfi = int(rp[1], 0);
if (rfi >= 0 && rfi < floorsN()) {
var RL = floorLayers(S.map, rfi), ri = -1, rj, rq;
RL.pr.forEach(function (q, qi) { if (q.id === rid) ri = qi; });
if (ri >= 0) {
rq = hierCat(RL.pr[ri]); rj = ri;
do { rj += k === 'hup' ? -1 : 1; } while (rj >= 0 && rj < RL.pr.length && hierCat(RL.pr[rj]) !== rq);
if (rj >= 0 && rj < RL.pr.length) mutate(function () { var t0 = RL.pr[ri]; RL.pr[ri] = RL.pr[rj]; RL.pr[rj] = t0; }, null);
}
}
}
else if (k === 'hgr') { mjm.hc = mjm.hc || {}; mjm.hc[v] = mjm.hc[v] ? 0 : 1; }
else if (k === 'hsel' || k === 'hvis' || k === 'hdel' || k === 'hcs') {
var hp = v.split(':'), hid = hp[0], hf = int(hp[1], 0);
if (hf !== (viewFloorNow() | 0) && hf >= 0 && hf < floorsN()) { mjm.fl = hf; mjm.fk = fkNow(); syncFl(); M = CM(); }
var hq2 = k === 'hcs' ? null : propById(hid);
if (k === 'hcs') { if (byId(hid)) { mjm.sel = hid; mjm.psel = ''; } }
else if (hq2 && k === 'hsel') mjm.psel = hid;
else if (hq2 && k === 'hvis') mutate(function () { hq2.v = hq2.v ? 0 : 1; }, null);
else if (hq2 && k === 'hdel') { mutate(function () { removeProp(M, hq2); fixLinks(S.map); }, null); if (mjm.psel === hid) mjm.psel = ''; }
if (k === 'hsel' || k === 'hcs') setTimeout(function () { try { var te = document.querySelector('#mjScene ' + (k === 'hcs' ? '[data-scu="' + hid + '"]' : '[data-prid="' + hid + '"]')); if (te && te.scrollIntoView) te.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); } catch (x) { /* ignoré */ } }, 60);
}
else if (k === 'fop') mjm.fop = v === 'show' ? 'show' : 'hide';
else if (k === 'pdesel') mjm.psel = '';
else if (k === 'fog') mutate(function () {
var rows = [], yy;
for (yy = 0; yy < M.h; yy++) rows.push(new Array(M.w + 1).join(v === 'all' ? '1' : '0'));
if (v === 'forget') { M.ex = mapRows([], M.w, M.h, function () { return true; }, '0'); } else M.fg = rows;
}, null);
else if (k === 'pvis' && p) mutate(function () { p.v = p.v ? 0 : 1; }, null);
else if (k === 'pdup' && p) {
var spot = freeSpotFor(M, p.k, p.x, p.y);
if (spot && M.pr.length < 200) mutate(function () { var q = JSON.parse(JSON.stringify(p)); q.id = uid(); q.x = spot[0]; q.y = spot[1]; q.lk = ''; M.pr.push(q); mjm.psel = q.id; }, null);
}
else if (k === 'pdel' && p) { mutate(function () { removeProp(M, p); fixLinks(S.map); }, null); mjm.psel = ''; }
else if (k === 'clear') {
if (mjm.cfm === 'clear') { mjm.cfm = ''; mutate(function () {
if (floorsN() < 2) S.map = normalizeMap({ on: true, w: M.w, h: M.h, am: M.am, nm: M.nm, fa: M.fa, fr: M.fr, bg: M.bg });
else { var L0 = normLayers({ am: M.am, bg: M.bg }, M.w, M.h, {}, {}, {}); FKEYS.forEach(function (kk) { M[kk] = L0[kk]; }); fixLinks(S.map); }
mjm.psel = '';
}, 'Carte vidée'); }
else mjm.cfm = 'clear';
}
else if (k === 'npcclr') {
if (mjm.cfm === 'npcclr') {
mjm.cfm = '';
mutate(function () {
var fi, FM = S.map; for (fi = 0; fi < floorsN(); fi++) { var LL = floorLayers(FM, fi); LL.pr = (LL.pr || []).filter(function (q) { return !(PR[q.k] && PR[q.k].an); }); }
fixLinks(S.map);
if (mjm.psel && !propById(mjm.psel)) mjm.psel = '';
}, 'PNJ retirés');
} else mjm.cfm = 'npcclr';
}
else if (k === 'ml') mlAction(v);
if (k !== 'clear' && k !== 'npcclr' && k !== 'hclr' && k !== 'ml' && !(k === 'cf' && v === 'del') && !(k === 'fl' && a[1] === 'del')) mjm.cfm = '';
renderMjScene(); renderEd(true);
}
function edChange(e) {
var el = e.target, f = el.getAttribute ? el.getAttribute('data-pf') : '', g = el.getAttribute ? el.getAttribute('data-edf') : '', M = CM(), cf = el.getAttribute ? el.getAttribute('data-cf') : '', tpc = el.getAttribute ? el.getAttribute('data-edtp') : '';
if (el.getAttribute && el.getAttribute('data-cfimg') && mjm.cf) {
var fl = el.files && el.files[0];
if (fl) edImgFile(fl, function (img) { if (img && mjm.cf) { mjm.cf.img = img; mjm.mlmsg = ''; } else mjm.mlmsg = 'Image illisible ou trop lourde : essaie un fichier plus simple.'; renderEd(true); });
return;
}
if (cf && mjm.cf) {
if (el.type === 'checkbox') mjm.cf[cf] = el.checked ? 1 : 0; else if (cf === 'e') { mjm.cf.e = String(el.value).slice(0, 8); if (el.value) mjm.cf.img = ''; } else mjm.cf[cf] = String(el.value).slice(0, cf === 'n' ? 30 : 12);
renderEd(true); return;
}
if (el.getAttribute && el.getAttribute('data-bgfile')) { var fb = el.files && el.files[0]; if (fb) bgUpload(fb); try { el.value = ''; } catch (x0) { /* ignoré */ } return; }
if (tpc) { mutate(function () { var t0 = M.tp.replace(tpc, ''); M.tp = el.checked ? t0 + tpc : t0; }, null); renderMjScene(); renderEd(true); return; }
if (f) {
var p = propById(mjm.psel);
if (!p) return;
var val = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value;
mutate(function () { propSet(p, f, val); }, null); renderEd(true); return;
}
if (!g) return;
if (g.indexOf('fnm:') === 0) {
var fi0 = int(g.slice(4), 0), nm0 = String(el.value).slice(0, 30);
mutate(function () { if (fi0 === 0) S.map.f0 = nm0; else if (S.map.fl[fi0 - 1]) S.map.fl[fi0 - 1].nm = nm0; }, null);
renderMjScene(); renderEd(true); return;
}
if (g === 'pq') { mjm.pq = String(el.value).slice(0, 30); renderEd(true); return; }
if (g === 'fa') mutate(function () { M.fa = clp(int(el.value, 0), 0, 2); }, null);
else if (g === 'fr') mutate(function () { M.fr = clp(int(el.value, 8), 2, 20); }, null);
else if (g === 'am') mutate(function () { M.am = /^(dusk|night|dark)$/.test(el.value) ? el.value : ''; }, null);
else if (g === 'nm') mutate(function () { M.nm = String(el.value).slice(0, 40); }, null);
else if (/^bg[xywh]$/.test(g) && M.bg) mutate(function () { var kk = g.charAt(2), big = kk === 'w' || kk === 'h'; M.bg[kk] = fnum(el.value, big ? 1 : -60, big ? 200 : 120, M.bg[kk]); }, null);
else if (g === 'mln') mjm.mln = String(el.value).slice(0, 40);
else if (g === 'json') mjm.json = el.value;
renderEd(true);
}
function edInit() {
var host = $('mjEd');
if (!host) return;
if ($('mjEdBox')) $('mjEdBox').addEventListener('toggle', function () { renderEd(true); });
if (role !== 'joueur') { mlLoadLocal(); cilLoadLocal(); }
var msc = $('mjScene');
if (msc) msc.addEventListener('pointerleave', function () { var hv = msc.querySelector('.mp-hov'); if (hv) hv.style.display = 'none'; });
host.addEventListener('click', edClick);
host.addEventListener('change', edChange);
host.addEventListener('input', function (e) {
var el = e.target;
if (el && el.getAttribute && el.getAttribute('data-edf') === 'pq') {
mjm.pq = String(el.value).slice(0, 30); renderEd(true);
var q2 = host.querySelector('[data-edf="pq"]');
if (q2) { q2.focus(); try { q2.setSelectionRange(q2.value.length, q2.value.length); } catch (x) { /* ignoré */ } }
}
});
host.addEventListener('input', function (e) {
var el = e.target;
if (el && el.getAttribute && el.getAttribute('data-edf') === 'hq') {
mjm.hq = String(el.value).slice(0, 30);
var lst = host.querySelector('.hi-list'), r = edHierRows(); if (lst) lst.innerHTML = r.h;
}
});
host.addEventListener('toggle', function (e) { var el = e.target; if (el && el.getAttribute && el.getAttribute('data-sec')) mjm.sec[el.getAttribute('data-sec')] = !!el.open; }, true);
}
function edCells(a, b) {
var out = [], x, y, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) out.push([x, y]);
return out;
}
function edApply(tool, x, y, op) {
var M = CM(), key = x + ',' + y;
if (x < 0 || y < 0 || x >= M.w || y >= M.h) return;
if (tool === 'wall') { M.wl = M.wl.filter(function (k) { return k !== key; }); if (op === 'add') M.wl.push(key); }
else if (tool === 'ghost') { M.iw = (M.iw || []).filter(function (k) { return k !== key; }); M.io = (M.io || []).filter(function (k) { return k !== key; }); if (op === 'add') (mjm.gk === 'o' ? M.io : M.iw).push(key); }
else if (tool === 'diff') { M.df = M.df.filter(function (k) { return k !== key; }); if (op === 'add') M.df.push(key); }
else if (tool === 'ok') { M.ok = M.ok.filter(function (k) { return k !== key; }); if (op === 'add') M.ok.push(key); }
else if (tool === 'terrain') rowSet(M.tr, x, y, mjm.tc);
else if (tool === 'fog') rowSet(M.fg, x, y, mjm.fop === 'hide' ? '1' : '0');
else if (tool === 'erase') { M.wl = M.wl.filter(function (k) { return k !== key; }); M.iw = (M.iw || []).filter(function (k) { return k !== key; }); M.io = (M.io || []).filter(function (k) { return k !== key; }); M.df = M.df.filter(function (k) { return k !== key; }); rowSet(M.tr, x, y, '.'); M.ok = M.ok.filter(function (k) { return k !== key; }); propsAt(M, x, y, '').forEach(function (q) { removeProp(M, q); }); }
else if (tool === 'prop') {
var K0 = kindOf(mjm.pk) || PR.chest, fp0 = kfp(K0), ax = Math.max(0, Math.min(x, M.w - fp0[0])), ay = Math.max(0, Math.min(y, M.h - fp0[1]));
if (propFits(M, mjm.pk, ax, ay, '') && M.pr.length < 200) {
ensureCI(mjm.pk); var p = propNew(mjm.pk, ax, ay); if (mjm.phid) p.v = 0;
if (snapStep() < 1 && mjm.pfx && mjm.paint && mjm.paint.shape === 'free') {
var st0 = snapStep(), qx = clp(Math.round((mjm.pfx[0] - fp0[0] / 2) / st0) * st0, 0, M.w - fp0[0]), qy = clp(Math.round((mjm.pfx[1] - fp0[1] / 2) / st0) * st0, 0, M.h - fp0[1]);
var rx = clp(Math.round(qx), 0, M.w - fp0[0]), ry = clp(Math.round(qy), 0, M.h - fp0[1]);
if (propFits(M, mjm.pk, rx, ry, '')) { p.x = rx; p.y = ry; var ddx = Math.round((qx - rx) * 100) / 100, ddy = Math.round((qy - ry) * 100) / 100; if (ddx) p.dx = ddx; if (ddy) p.dy = ddy; }
}
M.pr.push(p); mjm.psel = p.id;
}
}
}
function edFlood(x0, y0) {
var M = CM(), tool = mjm.tool, ms = mapSets(), seen = {}, q = [[x0, y0]], cnt = 0;
var get = function (x, y) { return tool === 'terrain' ? tAt(M, x, y) : gAt(M.fg, x, y); };
var start = get(x0, y0), target = tool === 'terrain' ? mjm.tc : (mjm.fop === 'hide' ? '1' : '0');
if (start === target) return;
while (q.length && cnt < 1500) {
var c = q.pop(), x = c[0], y = c[1], k = x + ',' + y;
if (x < 0 || y < 0 || x >= M.w || y >= M.h || seen[k]) continue;
seen[k] = 1;
if (get(x, y) !== start) continue;
if (ms.w[k] && !(x === x0 && y === y0)) continue;
edApply(tool, x, y, 'add'); cnt++;
q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
}
}
function mjMapInit() {
var host = $('mjScene');
if (!host) return;
host.addEventListener('pointerdown', mjDown);
host.addEventListener('pointermove', mjMoveEv);
host.addEventListener('pointerup', mjUp);
host.addEventListener('pointercancel', mjUp);
host.addEventListener('click', function (e) { var w = e.target.closest ? e.target.closest('[data-sc="winclose"]') : null; if (w) { winSeen = winKey(); renderMjScene(); } });
$('mpFree').addEventListener('change', function () { mjm.free = $('mpFree').checked; mjm.note = ''; renderMjScene(); });
$('mpOn').addEventListener('change', function () {
var on = $('mpOn').checked;
mutate(function () { if (!S.map) S.map = normalizeMap({ on: on, w: 14, h: 9 }); S.map.on = on; }, null);
if (on && $('mjEdBox')) $('mjEdBox').open = true;
});
function resize() {
if (!S.map) return;
var w = clp(int($('mpW').value, S.map.w), 6, 40), h = clp(int($('mpH').value, S.map.h), 4, 28);
mutate(function () {
S.map.w = w; S.map.h = h; S.map = normalizeMap(S.map);
S.combatants.forEach(function (c) { if (c.p && (c.p[0] >= w || c.p[1] >= h)) c.p = null; });
}, null);
}
$('mpW').addEventListener('change', resize); $('mpH').addEventListener('change', resize);
Array.prototype.forEach.call(document.querySelectorAll('[data-mptool]'), function (b) { b.addEventListener('click', function () { mjm.tool = b.getAttribute('data-mptool'); mjSyncCtl(); renderMjScene(); }); });
$('mpAuto').addEventListener('click', function () { mutate(function () { S.combatants.forEach(function (c) { c.p = null; }); }, null); });
$('mpClear').addEventListener('click', function () { mutate(function () { var M = CM(); M.wl = []; M.df = []; }, null); });
$('mpRand').addEventListener('click', function () {
mutate(function () {
var M = CM(), occ = {}, wl = [], df = [], x, y;
S.combatants.forEach(function (c) { if (c.p && (c.fl | 0) === FL) occ[c.p[0] + ',' + c.p[1]] = 1; });
for (x = 0; x < M.w; x++) for (y = 2; y < M.h - 2; y++) {
var k = x + ',' + y, r = Math.random();
if (occ[k]) continue;
if (r < 0.09) wl.push(k); else if (r < 0.16) df.push(k);
}
M.wl = wl; M.df = df;
}, null);
});
}

function renderPlayer() {
if (role !== 'joueur') return;
renderPvStory();
try { renderPvMi(); } catch (e) { /* ignoré */ }
var wzEl = $('pvWiz');
if (wzEl) wzEl.hidden = !wiz.open;
if (wiz.open) { renderWiz(); $('pvPick').hidden = true; $('pvMain').hidden = true; $('pchange').hidden = true; return; }
$('psync').textContent = $('sync').textContent;
var gt = gated(), pick = $('pvPick'), main = $('pvMain');
if (gt && !asgLoaded) { pick.hidden = false; main.hidden = true; $('pchange').hidden = true; pick.innerHTML = '<p class="muted">Chargement…</p>'; return; }
if (gt) { var ap = asg && asg.pid ? asg.pid : ''; if (pv.pid !== ap) { pv.pid = ap; try { if (ap) localStorage.setItem(PC_LS, ap); else localStorage.removeItem(PC_LS); } catch (x) { /* ignoré */ } announce(); } }
var e = myEntry();
var pjs = lib.filter(function (x) { return hasTag(x, 'PJ'); });
if (pv.pid && !e && libLoaded && !gt) { pv.pid = ''; }
pick.hidden = !!e; main.hidden = !e;
$('pchange').hidden = !e || gt;
if (e && !pvFEd && $('pvEditBox') && $('pvEditBox').open) {
var pvs = e.id + '|' + e.name + '|' + e.ac + '|' + e.hp + '|' + e.b + '|' + (e.img || '').length + '|' + (e.notes || '').length + '|' + sj(e.x || {});
if (pvs !== pvSigLast) { pvSigLast = pvs; renderPvEdit(); }
}
if (roAccess && gt) {
pick.hidden = false; main.hidden = true; $('pchange').hidden = true;
pick.innerHTML = '<h2>Accès en lecture seule</h2><p class="muted">Ton compte peut regarder la page mais pas y écrire : le MJ ne te voit pas et ne peut pas t\'attribuer de personnage. Demande-lui de te donner le rôle <b>Éditeur</b> dans le menu Partager, puis recharge cette page.</p>';
return;
}
if (!e && gt) {
pick.innerHTML = (asg && asg.pid && !libLoaded) ? '<p class="muted">Chargement…</p>' : (asg && asg.create) ?
'<h2>Crée ton personnage</h2><p class="muted">Le MJ t\'autorise à créer ton personnage. Une fois créé, il sera ton personnage attitré.</p><p><button type="button" class="btn primary" data-wiz="open">✨ Créer mon personnage (guidé pas à pas)</button></p>' :
'<h2>En attente du MJ</h2><p class="muted">Le MJ doit t\'attribuer un personnage ou t\'autoriser à en créer un. Cette page se met à jour toute seule.</p>';
return;
}
if (!e) {
pick.innerHTML = '<h2>Qui joues-tu ?</h2><p><button type="button" class="btn primary" data-wiz="open">✨ Créer un nouveau personnage (guidé pas à pas)</button></p>' + (pjs.length ? '<div class="pickgrid">' + pjs.map(function (x) {
return '<button type="button" class="pickbtn" data-pick="' + esc(x.id) + '">' + avatar(x.img, x.name, 'pj', 'lg') + '<b>' + esc(x.name) + '</b><span class="sm muted">CA ' + x.ac + ' · ' + x.hp + ' PV</span></button>';
}).join('') + '</div>' : '<p class="muted">' + (libLoaded ? 'Aucun personnage dans la bibliothèque. Le MJ doit en créer.' : 'Chargement…') + '</p>');
return;
}
var c = myC(), act = byId(S.activeId), kid = c && act && act.owner === c.id ? act : null, me = kid || c, myTurn = !!(c && act && (act.id === c.id || kid));
if (pv.pending && (S.log[0] || '') !== pv.logHead) pv.pending = '';
var h = '', hb = '', hj = '', ho = '';
hb += '<div class="turnbanner' + (myTurn ? ' me' : '') + '">' + (myTurn ? (kid ? 'Ton compagnon joue : ' + esc(kid.name) + ' !' : 'C\'est ton tour, ' + esc(c.name) + ' !') : act ? 'Au tour de ' + esc(act.name) : (c ? 'En attente du premier tour du MJ' : 'Le combat n\'a pas commencé')) + '</div>';
var hp = c ? c.hp : (window.tylPV ? window.tylPV.hpOf(e) : e.hp), mx = c ? c.max : e.hp, pct = Math.max(0, Math.min(100, Math.round(hp / mx * 100)));
h += '<section class="box"><div class="mecard">' + avatar(e.img, e.name, 'pj', 'lg') + '<div style="min-width:0"><h2>' + esc(e.name) + '</h2>' +
'<div class="hpline"><div class="hpbar ' + (pct <= 25 ? 'bad' : pct <= 50 ? 'warn' : '') + '" role="img" aria-label="PV ' + hp + ' sur ' + mx + '"><i style="width:' + pct + '%"></i></div><b>' + hp + ' / ' + mx + (c && c.temp ? ' (+' + c.temp + ')' : '') + '</b></div>' +
'<div class="muted">CA ' + (c ? c.ac : e.ac) + ' · Init. ' + (c ? c.init : '—') + '</div></div></div>';
if (c && (c.conds.length || (c.dur && c.dur.length))) h += '<div class="cdesc">' + c.conds.map(function (x) { var de = durOf(c, x); return '<div><b>' + esc(x) + '</b> : ' + esc(cdesc(x)) + (de ? durPv(de) : '') + '</div>'; }).join('') + durPvFree(c) + '</div>';
if (c && c.hp <= 0) h += '<div class="cdesc"><b>Jets contre la mort</b> : ' + c.ds.s + ' réussite(s), ' + c.ds.f + ' échec(s)</div>';
if (c) pv.joining = false;
if (!c) {
var cj = canJoin(), started = !!(S.activeId && byId(S.activeId));
hj += '<section class="box pvjoin"><h2>Combat</h2>' + (cj ?
'<p class="muted">' + (started ? 'Un combat est en cours.' : 'Le MJ a préparé un combat, il n\'a pas encore commencé.') + ' Clique sur le bouton : ton initiative est lancée (d20 + ton bonus) et tu es ajouté à l\'ordre de jeu. Le MJ te voit arriver à l\'écran.</p>' +
'<div class="rowf"><button type="button" class="btn primary" data-pa="join">' + (pv.joining ? 'Renvoyer ma demande' : 'Rejoindre le combat (lancer l\'initiative)') + '</button></div>' +
(pv.joining ? '<p class="hint">Demande envoyée. Le MJ doit avoir sa page ouverte pour te voir arriver ; si rien ne change au bout de quelques secondes, clique à nouveau.</p>' : '') :
'<p class="muted">Aucun combat n\'est préparé pour l\'instant. Cette page se mettra à jour toute seule dès que le MJ aura créé le combat : tu pourras alors le rejoindre ici.</p><div class="rowf"><button type="button" class="btn primary" data-pa="join" disabled>Rejoindre le combat (lancer l\'initiative)</button></div>') + '</section>';
}
if (c && !act) hj += '<section class="box pvwait"><h2>Tu es dans le combat</h2><p class="muted">Ton initiative est <b>' + c.init + '</b>. Le MJ n\'a pas encore lancé le premier tour : rien ne se passe tant qu\'il n\'a pas commencé, c\'est normal. Tu verras ici « Au tour de… » dès le départ, et tes boutons d\'action s\'activeront quand ce sera ton tour. En attendant, prépare tes sorts et consulte tes ressources à gauche.</p></section>';
if (c) {
var kids = S.combatants.filter(function (k) { return k.owner === c.id; });
if (kids.length) h += '<div class="cdesc">' + kids.map(function (k) { return '<div><b>' + esc(k.name) + '</b> (compagnon) : ' + k.hp + ' / ' + k.max + ' PV · CA ' + k.ac + (k.dur || []).map(function (e) { return ' · ' + esc(e.k) + durPv(e).replace(/^ · /, ' ') ; }).join('') + '</div>'; }).join('') + '</div>';
}
h += '</section>';
if (S.combatants.length) {
ho += '<details class="box pvord" id="pvOrd"' + (pvt && pvt.o ? ' open' : '') + '><summary><h2 style="display:inline">Ordre de jeu (' + S.combatants.length + ')</h2></summary><ol class="ini">' + sorted().map(function (x) {
var st = x.kind === 'pj' ? x.hp + '/' + x.max + ' PV' : healthWord(x);
return '<li class="' + (S.activeId === x.id ? 'act ' : '') + (c && x.id === c.id ? 'me ' : '') + (x.hp <= 0 ? 'down' : '') + '"><span class="nm">' + esc(x.name) + (x.conds.length ? ' <span class="sm muted">· ' + x.conds.map(esc).join(', ') + '</span>' : '') + '</span><span class="st">' + st + '</span></li>';
}).join('') + '</ol></details>';
}
var showR = true;
$('pvStatus').innerHTML = h;
try { if (window.tylPV) window.tylPV.paint(); } catch (er) { /* ignoré */ }
$('pvStatusR').innerHTML = (showR ? hb : '') + hj + (showR ? ho : '');
$('pvRight').hidden = !showR; $('pvMain').classList.toggle('two', showR);
if (pv.ar && pv.ar.tk !== S.activeId + ':' + S.round) pv.ar = null;
var a = '<h2>Actions</h2>';
if (!c) a += '<p class="muted">Rejoins le combat pour pouvoir agir.</p>';
else {
if (pv.pending) a += '<div class="msg">' + esc(pv.pending) + '</div>';
if (pv.msg) a += '<div class="msg' + (pv.err ? ' err' : '') + '">' + esc(pv.msg) + '</div>';
var ec = ecoOf(me), ex = extraAtk(me), combat = !!S.activeId;
var canA = !combat || !myTurn || !ec.a || (ec.n > 0 && ec.n < ex), canAny = !combat || !myTurn || !ec.a, canB = !combat || !myTurn || !ec.b, canR = !combat || !ec.r;
if (combat) {
a += '<div class="ecobar" role="group" aria-label="Actions du tour"><span class="ecop' + (ec.a ? ' used' : '') + '">Action' + (ec.g ? ' ×' + (ec.g + 1) : '') + (ec.n ? ' · ' + ec.n + (ex > 1 ? '/' + ex : '') + ' attaque' + (ec.n > 1 ? 's' : '') : '') + '</span><span class="ecop' + (ec.b ? ' used' : '') + '">Action bonus</span><span class="ecop' + (ec.r ? ' used' : '') + '">Réaction</span></div>';
if (!kid && myEntry() && capList(myEntry()).length) a += '<details class="capd" open><summary>Capacités de classe</summary><div class="abtns">' + capBtns(myEntry(), me, myTurn, 'cl') + '</div></details>';
if (myTurn && ec.a && ec.b) a += '<div class="msg">Action et action bonus utilisées : tu peux encore te déplacer, puis termine ton tour.</div>';
}
var ecoForm = combat && myTurn ? '<div class="rowf ecoform"><input type="text" id="pvEcoTxt" data-pecot value="' + esc(pv.ecoTxt || '') + '" placeholder="Ce que tu fais (facultatif)" aria-label="Description"><button type="button" class="btn sm" data-pa="eco" data-k="b"' + (canB ? '' : ' disabled') + '>Utiliser mon action bonus</button><button type="button" class="btn sm" data-pa="xact"' + (ec.a && ec.g < 2 ? '' : ' disabled') + ' title="Fougue d\'action, Hâte… : une nouvelle action complète ce tour">➕ Action supplémentaire</button></div>' : '';
var reactForm = combat ? '<div class="rowf ecoform"><button type="button" class="btn sm" data-pa="eco" data-k="r"' + (canR ? '' : ' disabled') + '>Utiliser ma réaction</button><span class="sm muted">1 par round, elle revient au début de ton tour.</span></div>' : '';
if (!myTurn) a += '<p class="muted">' + (act ? 'Attends ton tour pour agir.' : 'Le combat n\'a pas encore commencé : tu pourras agir quand le MJ lancera le premier tour.') + '</p>' + reactForm;
else if (kid && kid.hp <= 0) a += kid.dsv && !dsOff(kid) ? '<div class="abtns"><button type="button" class="btn primary" data-pa="death" data-k="1">Jet contre la mort de ' + esc(kid.name) + '</button></div>' : '<p class="muted">' + esc(kid.name) + ' est à terre' + (dsOff(kid) ? ' (' + dsOff(kid) + ')' : '') + '.</p>';
else if (c.hp <= 0 && !kid) a += dsOff(c) ? '<p class="muted">Tu es ' + (dsOff(c) === 'mort' ? 'mort' : 'stabilisé : pas de jet contre la mort') + '.</p>' : '<div class="abtns"><button type="button" class="btn primary" data-pa="death">Jet de sauvegarde contre la mort</button></div>';
else {
if (me.pa) { a += padHTML(false); }
else if (pv.ar) { a += arHTML(false); }
else {
a += lrHTML(me, false);
a += '<div class="rowf">' + tgtOptions(me, true) + '</div>';
var at = atksFor(me);
a += at.length ? '<div class="abtns">' + at.map(function (x, i) {
var L = atkLbl(me, x, i);
return '<button type="button" class="btn" data-pa="atk" data-i="' + i + '"' + (canA ? '' : ' disabled') + '><b>' + esc(x.n) + '</b> ' + sgn(L.b) + (L.parts.length ? ' · ' + partsTxt(L.parts) : '') + '</button>';
}).join('') + '</div>' : '<p class="muted">Aucune attaque sur ta fiche. Ouvre « Sorts » ou décris ton action au MJ.</p>';
a += '<div class="abtns">' + ['Esquive', 'Foncer', 'Se désengager', 'Aider', 'Se cacher', 'Utiliser un objet'].map(function (x) {
return '<button type="button" class="btn sm" data-pa="std" data-t="' + esc(x) + '"' + (canAny ? '' : ' disabled') + '>' + esc(x) + '</button>';
}).join('') + '</div>' + ecoForm + reactForm;
}
}
if (myTurn) a += '<div class="abtns"><button type="button" class="btn primary" data-pa="end">Terminer mon tour</button></div>';
}
if (c) a += pvSumHTML();
$('pvActions').innerHTML = pvtActWrap(a, c);
renderPvTrack();
shRender();
renderPvScene();
arRestore();
renderLog();
try { if (window.tylPJ && window.tylPJ.sync) window.tylPJ.sync(); } catch (e) { /* ignoré */ }
}

var pvEImg = '', pvEMsg = '', pvFEd = false, pvSigLast = '';
var ATK_LINE = /^\s*(.+?)\s+([+−-]\d+)\s*(?:\((.*)\))?\s*$/;
function splitNotes(notes) {
var atk = [], other = [];
String(notes || '').split('\n').forEach(function (ln) {
var m = ATK_LINE.exec(ln);
if (m && ln.indexOf(':') < 0) atk.push({ n: m[1].replace(/^[•\-\s]+/, ''), b: parseInt(m[2].replace('−', '-'), 10), d: m[3] || '' });
else other.push(ln);
});
return { atk: atk, other: other.join('\n').replace(/\n+$/, '') };
}
function pvVals(e) {
var x = e.x || {}, sp = splitNotes(e.notes), ab = {};
ABIL.forEach(function (k) { ab[k[0]] = x.ab && x.ab[k[0]] != null ? int(x.ab[k[0]], 10) : 10; });
return {
name: e.name, race: x.race || '', classes: classesFromX(x), ac: e.ac, hp: e.hp, b: e.b, speed: x.speed || '9 m', ab: ab,
traits: x.traits || '', equip: x.equip || '', sorts: x.sorts || '', abil: e.x ? (x.abil || '') : sp.other, man: Array.isArray(x.man) ? x.man.slice() : [],
atk: Array.isArray(x.atk) && e.x ? x.atk.map(function (a) { return { n: a.n, b: int(a.b, 0), d: ((a.d || '') + (a.t ? ' ' + a.t : '')).trim() }; }) : sp.atk
};
}
function atkRowHTML(a) {
return '<div class="erow" data-erow><label>Attaque<input type="text" data-ef="n" value="' + esc(a.n) + '"></label><label>Bonus<input type="number" data-ef="b" value="' + esc(a.b) + '"></label>' +
'<label class="ed">Dégâts<input type="text" data-ef="d" placeholder="1d8+3 tranchant" value="' + esc(a.d) + '"></label><button type="button" class="btn sm danger" data-ea="del" aria-label="Retirer cette attaque">Retirer</button></div>';
}
var pvAutoF = { hp: false, ac: false, b: false, atk: false, sorts: false, traits: false }, pvOldRace = null;
function pvScores() { var sc = {}; Array.prototype.forEach.call(document.querySelectorAll('[data-eab]'), function (i) { sc[i.dataset.eab] = int(i.value, 10); }); return sc; }
function pvAuto(full) {
var race = raceByName($('pver').value), sc = pvScores(), list = mcInfo('pve-mc', sc);
var total = list.reduce(function (a, c) { return a + c.lv; }, 0), entries = mcEntries(list), cl = pjCalc(race, entries, sc, total);
if (pvAutoF.b) $('pveb').value = cl.b;
if (entries.length) {
if (pvAutoF.hp) $('pveh').value = cl.hp;
if (pvAutoF.ac) $('pvea').value = cl.ac;
if (pvAutoF.atk) $('pverows').innerHTML = cl.atk.map(function (a) { return atkRowHTML({ n: a.n, b: a.b, d: (a.d + ' ' + a.t).trim() }); }).join('');
}
if (full) trAutoPv();
if (full) listSet('pveeq', entries.length ? cl.eq : '');
if (full || pvAutoF.sorts) $('pvesp').value = spxKeep($('pvesp').value, entries.length ? cl.sorts : '');
pkRefresh('pv');
}
function selHTML(id, label, names, cur) {
var list = names.slice();
if (cur && list.indexOf(cur) < 0) list.unshift(cur);
return '<label>' + label + '<select id="' + id + '"><option value="">—</option>' + list.map(function (n) { return '<option' + (n === cur ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select></label>';
}
var PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
function penBtn(attr, label) { return '<button type="button" class="btn penb" ' + attr + ' title="' + esc(label) + '" aria-label="' + esc(label) + '">' + PEN + '</button>'; }
function lsplit(line, kind) { if (kind === 'traits') { var i = line.indexOf(' : '); if (i > 0 && i <= 60) return { n: line.slice(0, i), d: line.slice(i + 3) }; } return { n: '', d: line }; }
function listItems(text, kind) { return String(text || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) { return lsplit(l, kind); }); }
function lrowHTML(kind, it) {
var del = '<button type="button" class="btn sm danger" data-la="del" aria-label="Retirer cette ligne">Retirer</button>';
if (kind === 'traits') return '<div class="lrow" data-lrow><label>Nom<input type="text" data-lf="n" maxlength="80" value="' + esc(it.n) + '"></label><label class="ld">Description<textarea data-lf="d" maxlength="1500">' + esc(it.d) + '</textarea></label>' + del + '</div>';
return '<div class="lrow one" data-lrow><label class="ld">Objet<input type="text" data-lf="d" maxlength="200" value="' + esc(it.d) + '"></label>' + del + '</div>';
}
function listHTML(id, kind, label, text, addLbl) {
return '<h3>' + label + '</h3><div class="lrows" id="' + id + '" data-lk="' + kind + '" style="display:flex;flex-direction:column;gap:8px">' + listItems(text, kind).map(function (it) { return lrowHTML(kind, it); }).join('') +
'</div><div class="rowf"><button type="button" class="btn sm" data-la="add" data-lt="' + id + '">' + addLbl + '</button></div>';
}
function listRead(id) {
var el = $(id), out = [];
if (!el) return '';
Array.prototype.forEach.call(el.querySelectorAll('[data-lrow]'), function (r) {
var n = r.querySelector('[data-lf=n]'), d = r.querySelector('[data-lf=d]'), nv = n ? n.value.trim() : '', dv = d ? d.value.replace(/\s*\n\s*/g, ' ').trim() : '';
if (!nv && !dv) return;
out.push(nv && dv ? nv + ' : ' + dv : nv || dv);
});
return out.join('\n');
}
function listSet(id, text) {
var el = $(id);
if (el) el.innerHTML = listItems(text, el.getAttribute('data-lk')).map(function (it) { return lrowHTML(el.getAttribute('data-lk'), it); }).join('');
}
function listView(text, kind, empty) {
var it = listItems(text, kind);
if (!it.length) return '<p class="muted">' + esc(empty || 'Rien pour l\'instant.') + '</p>';
return '<ul class="pvul">' + it.map(function (x) { return '<li>' + (x.n ? '<b>' + esc(x.n) + '</b> : ' : '') + esc(x.d) + '</li>'; }).join('') + '</ul>';
}
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-la]') : null;
if (!b) return;
var host = b.dataset.lt ? $(b.dataset.lt) : b.closest('.lrows');
if (!host) return;
if (b.dataset.la === 'add') {
host.insertAdjacentHTML('beforeend', lrowHTML(host.getAttribute('data-lk'), { n: '', d: '' }));
var f = host.lastElementChild.querySelector('input,textarea'); if (f) f.focus();
} else b.closest('[data-lrow]').remove();
if (host.id === 'pvetr') pvAutoF.traits = false;
});
function areaHTML(id, label, val, h) { return '<label style="display:flex;flex-direction:column;gap:3px;font-size:.85rem;color:var(--muted)">' + label + '<textarea id="' + id + '" style="min-height:' + h + 'px;width:100%">' + esc(val) + '</textarea></label>'; }
function pvViewHTML(e) {
var v = pvVals(e), h;
h = '<div class="shtop">' + penBtn('data-ea="edit"', 'Modifier ma fiche') + '</div>' +
'<div class="rowf">' + avatar(e.img || '', v.name, 'pj', 'lg') + '<div><b>' + esc(v.name) + '</b><br><span class="muted">' + esc(classLine(v.classes) || 'Classe non renseignée') + ' · ' + esc(v.race || 'Race non renseignée') + '</span></div></div>' +
'<div class="shg shstat pvv-stat"><div><b>' + esc(v.ac) + '</b><span>CA</span></div><div><b>' + esc(v.hp) + '</b><span>PV max</span></div><div><b>' + sgn(int(v.b, 0)) + '</b><span>Initiative</span></div><div><b>' + esc(v.speed) + '</b><span>Vitesse</span></div></div>' +
'<div class="pvv-ab"><h3>Caractéristiques</h3><div class="shg shab">' + ABIL.map(function (k) { return '<div class="shabc"><span>' + SH_AB[k[0]] + '</span><b>' + sgn(mod10(v.ab[k[0]])) + '</b><i>' + v.ab[k[0]] + '</i></div>'; }).join('') + '</div></div>' +
'<h3>Attaques</h3>' + (v.atk.length ? '<ul class="pvul">' + v.atk.map(function (a) { return '<li><b>' + esc(a.n) + '</b> ' + sgn(a.b) + (a.d ? ' · ' + esc(a.d) : '') + '</li>'; }).join('') + '</ul>' : '<p class="muted">Aucune attaque.</p>');
if (v.man && v.man.length) h += '<h3>Manœuvres</h3><p style="margin:0">' + v.man.map(esc).join(', ') + '</p>';
h += '<h3>Traits de race et de classe</h3>' + listView(v.traits, 'traits') + trMeHTML(e) + '<div class="pvv-eq"><h3>Équipement</h3>' + listView(v.equip, 'equip') + '</div>';
if (v.sorts) h += '<h3>Sorts</h3><pre class="shpre">' + esc(v.sorts) + '</pre>';
if (v.abil) h += '<h3>Notes personnelles</h3><pre class="shpre">' + esc(v.abil) + '</pre>';
return h + (pvEMsg ? '<div class="msg">' + esc(pvEMsg) + '</div>' : '');
}
function renderPvEdit(draft) {
var e = myEntry(), box = $('pvEdit');
if (e && !draft) pvSigLast = e.id + '|' + e.name + '|' + e.ac + '|' + e.hp + '|' + e.b + '|' + (e.img || '').length + '|' + (e.notes || '').length + '|' + sj(e.x || {});
if (!e) { box.innerHTML = ''; return; }
if (draft) pvFEd = true;
if (!pvFEd) { box.innerHTML = pvViewHTML(e); return; }
if (!draft) SPSEL = {};
var v = draft || pvVals(e);
if (!draft) { pvEBase = JSON.parse(JSON.stringify(e)); pvEImg = e.img || ''; pvAutoF = { hp: false, ac: false, b: false, atk: false, sorts: false, traits: false }; }
pvOldRace = raceByName(v.race);
var races = [];
RACES.forEach(function (g) { g.o.forEach(function (r) { races.push(r.n); }); });
box.innerHTML =
'<div class="rowf">' + avatar(pvEImg, v.name, 'pj', 'lg') + '<label class="btn sm" style="display:inline-flex;align-items:center">Changer l\'image<input type="file" accept="image/*" id="pvefile" hidden></label>' + (pvEImg ? '<button type="button" class="btn sm" data-ea="crop">Recadrer</button>' : '') + '</div>' +
'<div class="egrid"><label>Nom<input type="text" id="pven" value="' + esc(v.name) + '"></label>' + selHTML('pver', 'Race', races, v.race) + '</div>' + mcBlockHTML(v.classes, 'pve-mc') + manHTML(v.man, 'pve-man') +
'<div class="egrid"><label>CA<input type="number" id="pvea" value="' + esc(v.ac) + '"></label><label>PV max<input type="number" id="pveh" min="1" value="' + esc(v.hp) + '"></label>' +
'<label>Init. (bonus)<input type="number" id="pveb" value="' + esc(v.b) + '"></label><label>Vitesse<input type="text" id="pves" value="' + esc(v.speed) + '"></label></div>' +
'<h3>Caractéristiques</h3><div class="egrid" style="grid-template-columns:repeat(auto-fit,minmax(70px,1fr))">' + ABIL.map(function (k) {
return '<label>' + k[1] + '<input type="number" data-eab="' + k[0] + '" value="' + esc(v.ab[k[0]]) + '"></label>';
}).join('') + '</div>' +
'<h3>Attaques</h3><div id="pverows" style="display:flex;flex-direction:column;gap:8px">' + v.atk.map(atkRowHTML).join('') + '</div>' +
'<div class="rowf"><button type="button" class="btn sm" data-ea="add">+ Attaque</button></div>' +
listHTML('pvetr', 'traits', 'Traits de race et de classe', v.traits, '+ Trait') + listHTML('pveeq', 'equip', 'Équipement', v.equip, '+ Objet') + areaHTML('pvesp', 'Sorts', v.sorts, 90) + pkHost('pv') + areaHTML('pvenotes', 'Notes personnelles', v.abil, 60) +
'<div class="rowf"><button type="button" class="btn primary" data-ea="save">Valider les modifications</button><button type="button" class="btn" data-ea="cancel">Annuler</button></div>' +
(pvEMsg ? '<div class="msg">' + esc(pvEMsg) + '</div>' : '');
mcInfo('pve-mc', pvScores());
pkRender('pv');
}
function readPvEdit() {
var atk = [], ab = {};
Array.prototype.forEach.call(document.querySelectorAll('#pverows [data-erow]'), function (r) {
atk.push({ n: r.querySelector('[data-ef=n]').value.trim(), b: int(r.querySelector('[data-ef=b]').value, 0), d: r.querySelector('[data-ef=d]').value.trim() });
});
Array.prototype.forEach.call(document.querySelectorAll('[data-eab]'), function (i) { ab[i.dataset.eab] = int(i.value, 10); });
return { name: $('pven').value.trim() || 'Sans nom', race: $('pver').value, classes: mcRead('pve-mc'),
ac: int($('pvea').value, 10), hp: Math.max(1, int($('pveh').value, 1)), b: int($('pveb').value, 0), speed: $('pves').value.trim(), ab: ab, atk: atk,
traits: listRead('pvetr'), equip: listRead('pveeq'), sorts: $('pvesp').value, abil: $('pvenotes').value, man: manRead('pve-man') };
}
function savePvEdit() {
var e = myEntry();
if (!e) return;
if (!hasTag(e, 'PJ')) { pvEMsg = 'Ce personnage n\'a plus le tag PJ : seul le MJ peut le modifier.'; renderPvEdit(readPvEdit()); return; }
var v = readPvEdit();
v.atk = v.atk.filter(function (a) { return a.n; });
var n = JSON.parse(JSON.stringify(e)), x = n.x || {};
['race', 'classes', 'speed', 'ab', 'traits', 'equip', 'sorts', 'abil'].forEach(function (k) { x[k] = v[k]; });
x.man = v.man;
x.classe = v.classes[0].n; x.sub = v.classes[0].sub; x.sub2 = v.classes[0].sub2; x.niveau = v.classes.reduce(function (a, c) { return a + c.lv; }, 0);
x.ac = v.ac; x.hp = v.hp; x.b = v.b;
x.atk = v.atk.map(function (a) { return { n: a.n, b: a.b, d: a.d, t: '' }; });
n.x = x; n.name = v.name; n.ac = v.ac; n.hp = v.hp; n.b = v.b; n.img = pvEImg;
n.notes = composeNotes('pj', Object.assign({}, v, { atk: x.atk }));
saveNote = 'Fiche enregistrée ✔';
libSave(n, pvEBase, function () {
var c = myC();
if (c) sendAction({ t: 'edit', actor: c.id, name: v.name, ac: v.ac, max: v.hp, b: v.b });
pvEMsg = 'Fiche enregistrée.';
pvEBase = normLib(JSON.parse(JSON.stringify(n)), n.id);
pvFEd = false;
renderPvEdit();
});
}
function buildPvEdit() {
$('pvEditBox').addEventListener('toggle', function () { if ($('pvEditBox').open) { pvEMsg = ''; pvFEd = false; renderPvEdit(); } });
$('pvEdit').addEventListener('click', function (e) {
var mb = e.target.closest('[data-mca]');
if (mb) {
var rows = document.querySelector('#pve-mc [data-mcrows]');
if (mb.dataset.mca === 'add') rows.insertAdjacentHTML('beforeend', mcRowHTML({ n: '', lv: 1, sub: '', sub2: '' }));
else if (rows.children.length > 1) mb.closest('[data-mcrow]').remove();
pvAutoF = { hp: true, ac: true, b: true, atk: true, sorts: true, traits: true }; pvAuto(true);
return;
}
var b = e.target.closest('[data-ea]');
if (!b) return;
var k = b.dataset.ea;
if (k === 'edit') { pvFEd = true; pvEMsg = ''; renderPvEdit(); return; }
if (k === 'cancel') { pvFEd = false; pvEMsg = ''; renderPvEdit(); return; }
if (k === 'crop') {
var dv = readPvEdit(), im0 = new Image();
im0.onload = function () { cropDialog(im0, function (url) { pvEImg = url; pvEMsg = 'Image prête : enregistre pour la garder.'; renderPvEdit(dv); }); };
im0.src = pvEImg; return;
}
var v = readPvEdit();
if (k === 'add') { v.atk.push({ n: '', b: 0, d: '' }); pvEMsg = ''; renderPvEdit(v); }
else if (k === 'del') { var all = Array.prototype.slice.call(document.querySelectorAll('#pverows [data-erow]')); v.atk.splice(all.indexOf(b.closest('[data-erow]')), 1); renderPvEdit(v); }
else if (k === 'save') savePvEdit();
});
$('pvEdit').addEventListener('input', function (e) {
var id = e.target.id;
if (id === 'pveh') pvAutoF.hp = false;
else if (id === 'pvea') pvAutoF.ac = false;
else if (id === 'pveb') pvAutoF.b = false;
else if (id === 'pvesp') pvAutoF.sorts = false;
else if (e.target.closest('#pvetr')) pvAutoF.traits = false;
else if (e.target.closest('#pverows')) pvAutoF.atk = false;
else if (e.target.dataset.cr === 'lv' || e.target.dataset.eab) pvAuto(false);
});
$('pvEdit').addEventListener('change', function (e) {
var id = e.target.id, all = { hp: true, ac: true, b: true, atk: true, sorts: true, traits: true };
var cr = e.target.dataset && e.target.dataset.cr;
if (cr === 'n') { mcRefreshRow(e.target.closest('[data-mcrow]')); pvAutoF = all; pvAuto(true); return; }
if (cr === 'sub' || cr === 'sub2') { if (cr === 'sub') mcSub2Vis(e.target.closest('[data-mcrow]')); pvAutoF.traits = true; pvAuto(true); return; }
if (cr === 'lv') { trAutoPv(); return; }
if (id === 'pver') {
var nr = raceByName(e.target.value);
ABIL.forEach(function (a) { var el = document.querySelector('[data-eab=' + a[0] + ']'); el.value = int(el.value, 10) + ((nr && nr.asi[a[0]]) || 0) - ((pvOldRace && pvOldRace.asi[a[0]]) || 0); });
pvOldRace = nr; if (nr) $('pves').value = nr.sp;
pvAutoF = all; pvAuto(true); return;
}
if (e.target.id === 'pvefile' && e.target.files && e.target.files[0]) {
var v = readPvEdit();
fileToDataURL(e.target.files[0], function (url) { pvEImg = url; pvEMsg = 'Image prête : enregistre pour la garder.'; renderPvEdit(v); });
}
});
}

var pvSpellKey = '';
var PCOL = { Artificier: '#B5651D', Barde: '#8B3A7A', Clerc: '#7A6F2E', Druide: '#3C7A3F', Occultiste: '#8E2F3F', 'Druide (enfant de la mer)': '#1F6F8B', Paladin: '#B08A1C', 'Rôdeur': '#2F6B5E', Ensorceleur: '#B23A2C', Magicien: '#2F4C8F', _: '#5A5F73' };
var PCF = {}; var PCI = ['0', '1er', '2e', '3e', '4e', '5e', '6e', '7e', '8e', '9e'];
function pcClass(r, e) {
var mine = classesFromX(e && e.x).map(function (c) { return c.n; });
for (var i = 0; i < mine.length; i++) for (var k in CLS) if (mine[i].indexOf(CLS[k]) === 0 && r.cls.indexOf(k) >= 0) return CLS[k];
return r.cls.length ? CLS[r.cls[0]] : 'Sort spécial';
}
var PCG = {
abjuration: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M12 8v8M9 12h6"/>',
divination: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
enchantement: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 9c0 6-8 11-8 11z"/>',
'évocation': '<path d="M12 3c1 4 5 6 5 11a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/>',
illusion: '<path d="M12 3a9 9 0 100 18 6 6 0 010-18z"/><circle cx="16" cy="12" r="1"/>',
invocation: '<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
'nécromancie': '<path d="M12 3a7 7 0 00-4 12.7V19h8v-3.3A7 7 0 0012 3z"/><circle cx="9.5" cy="11" r="1.4"/><circle cx="14.5" cy="11" r="1.4"/><path d="M10.5 19v2M13.5 19v2"/>',
transmutation: '<path d="M20 12a8 8 0 01-14 5.3M4 12a8 8 0 0114-5.3M18 3v4h-4M6 21v-4h4"/>'
};
function pcGlyph(s, cls) { return '<svg class="' + (cls || 'pc-gl') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (PCG[s] || PCG.invocation) + '</svg>'; }
function pcCard(r, e, own, zoom) {
var cl = pcClass(r, e), col = PCOL[cl] || PCOL._, flip = !!PCF[r.ix];
var scn = r.s.charAt(0).toUpperCase() + r.s.slice(1);
var sub = r.l === 0 ? 'Tour de magie · ' + r.s : scn + ' du ' + PCI[r.l] + ' niveau';
var comp = (r.c || '').split(',').join(', ') + (r.m ? ' (' + r.m + ')' : '');
var cmp = comp.length > 60 ? comp.replace(/\s*\(.*\)/, ' (matériel)') : comp;
var desc = esc(r.x || ''), up = '';
if (r.h) { var m = r.h.match(/^([^\n]*)\n+([\s\S]*)$/); up = m ? '\n\n<b><i>' + esc(m[1]) + '</i></b> ' + esc(m[2]) : '\n\n' + esc(r.h); }
var tl = (r.x || '').length + (r.h || '').length;
var dc = tl < 330 ? 's' : tl < 560 ? '' : tl < 800 ? 'm' : tl < 1150 ? 'l' : 'xl';
var hc = r.n.length > 30 ? 'l' : r.n.length > 19 ? 'm' : '';
var face = '<div class="pc-face"><i class="co a">✦</i><i class="co b">✦</i><i class="co c">✦</i><i class="co d">✦</i>' +
'<div class="pc-head">' + pcGlyph(r.s) + '<h4 class="' + hc + '">' + esc(r.n) + '</h4>' + pcGlyph(r.s) + '</div><p class="pc-sub">' + esc(sub) + '</p>' +
'<div class="pc-band"><div><span><b>Incantation</b>' + esc(r.t) + '</span><span><b>Composantes</b>' + esc(cmp) + '</span></div><div class="pc-lv">' + r.l + '</div><div><span><b>Portée</b>' + esc(r.r) + '</span><span><b>Durée</b>' + esc(r.d || '') + '</span></div></div>' +
'<div class="pc-desc ' + dc + '" tabindex="0">' + desc + up + '</div><div class="pc-foot"><span>' + pcGlyph(r.s, '') + esc(scn) + (r.k ? ' · C' : '') + (r.q ? ' · R' : '') + '</span><span>' + r.l + ' ★</span></div></div>';
if (zoom === 'hand') return '<div class="pcard hand' + (own ? ' own' : '') + '" style="--cc:' + col + '"><div class="pc-wrap"><div class="pc-in">' + face + '</div></div></div>';
var cf = e ? castFor(e, spellAb(r, e)) : null, abl = cf && cf.ab ? '<p class="pc-ab"><b>Incantation : ' + AB_FR[cf.ab] + '</b>' + (r.at ? ' · attaque de sort ' + sgn(cf.atk) : '') + (r.sv ? ' · DD ' + cf.dc + ' (sauvegarde ' + esc(r.sv) + ')' : '') + '</p>' : '';
var back = '<div class="pc-back"><div class="pc-cls">' + esc(cl) + '</div><div><div class="pc-lbl">Niveau de sort</div><div class="pc-ring">' + r.l + '</div></div><div class="pc-sc">' + pcGlyph(r.s, '') + esc(scn) + '</div></div>';
return '<div class="pcard' + (flip ? ' flip' : '') + (own ? ' own' : '') + '" data-ix="' + r.ix + '" style="--cc:' + col + '"><div class="pc-wrap"><div class="pc-in">' + face + back + '</div></div><div class="pc-act">' + (castable(r) || r.l === 0 ? '<button type="button" class="btn sm primary" data-psp="' + r.ix + '">Lancer</button>' : '') + '<button type="button" class="btn sm" data-pflip="' + r.ix + '">Retourner</button>' + (zoom ? '<button type="button" class="btn sm z" data-pzclose="1">Fermer</button>' : '') + '</div>' + abl + '</div>';
}

function spById(ix) { for (var j = 0; j < SP.length; j++) if (SP[j].ix === ix) return SP[j]; return null; }
function pzFlip(k) {
PCF[k] = !PCF[k];
Array.prototype.forEach.call(document.querySelectorAll('.pcard[data-ix="' + k + '"]'), function (c) { c.classList.toggle('flip', !!PCF[k]); });
}
var pzFocus = null, pzCur = -1, pzOwn = false;
function pzClose() { pzCur = -1; var z = $('pcZoom'); if (z) { z.hidden = true; z.innerHTML = ''; } if (pzFocus && pzFocus.focus && document.contains(pzFocus)) { try { pzFocus.focus(); } catch (e) { /* ignoré */ } } pzFocus = null; }
function pzOpen(ix, own) {
var r = spById(ix);
if (!r) return;
pzCur = ix; pzOwn = !!own;
var z = $('pcZoom');
if (!z) {
z = document.createElement('div');
z.id = 'pcZoom'; z.className = 'pczoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true'); z.setAttribute('aria-label', 'Sort agrandi');
z.addEventListener('click', function (ev) {
var t = ev.target;
if (t === z || t.closest('[data-pzclose]')) { pzClose(); return; }
var f = t.closest('[data-pflip]');
if (f) { pzFlip(int(f.dataset.pflip, -1)); return; }
var sp = t.closest('[data-psp]');
if (sp) { var rr = spById(int(sp.dataset.psp, -1)), sl = $('pzSlot'), ps = $('pvslot'); if (ps) ps.value = sl ? sl.value : '0'; pzClose(); if (rr) { if (scOn()) scSpellGo(rr); else pvCast(rr); } }
});
document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') pzClose(); });
document.body.appendChild(z);
}
if (z.hidden || !pzFocus) pzFocus = document.activeElement;
z.innerHTML = pcCard(r, myEntry(), !!own, true);
var act = z.querySelector('.pc-act'), c0 = myC();
if (act && scOn() && c0) {
var ac0 = byId(S.activeId), ec0 = ecoOf(ac0 && ac0.owner === c0.id ? ac0 : c0), go = act.querySelector('[data-psp]');
if (go && spOff(r, ec0)) { go.disabled = true; go.title = 'Tu as déjà utilisé ce type d\'action ce tour-ci.'; }
if (go && !go.disabled && !(ac0 && ac0.id === c0.id) && spellKind(r) !== 'r') { go.disabled = true; go.title = ac0 && ac0.owner === c0.id ? 'C\'est le tour de ton compagnon : ses actions ne sont pas tes sorts.' : 'Ce n\'est pas ton tour.'; }
}
if (act && r.l > 0 && act.querySelector('[data-psp]')) { var op = ''; for (var l9 = r.l; l9 <= 9; l9++) op += '<option value="' + l9 + '">Niveau ' + l9 + '</option>'; act.insertAdjacentHTML('beforebegin', '<label class="pz-slot">Lancer avec un emplacement <select id="pzSlot" aria-label="Niveau de l\'emplacement de sort">' + op + '</select></label>'); var pz0 = $('pzSlot'), ps0 = $('pvslot'); if (pz0 && ps0 && int(ps0.value, 0) >= r.l) pz0.value = String(Math.min(9, int(ps0.value, r.l))); }
z.hidden = false;
var go0 = z.querySelector('[data-psp]:not(:disabled)'); if (go0) { try { go0.focus(); } catch (e) { /* ignoré */ } }
}
function renderPvSpells() {
var e = myEntry();
try { spedPv(e); } catch (er) { /* ignoré */ }
try { if (window.tylDK && window.tylDK.onEntry) window.tylDK.onEntry(e); } catch (er) { /* ignoré */ }
if (!e) return;
var cl0 = casterList(e), sc0 = $('pvscast');
if (sc0) {
sc0.hidden = !cl0.length;
sc0.innerHTML = cl0.map(function (c) { var cf = castFor(e, c.ab); return '<b>' + esc(c.n) + '</b> : tes sorts utilisent <b>' + AB_FR[c.ab] + '</b> (modificateur ' + sgn(cf.mod) + ') · attaque de sort ' + sgn(cf.atk) + ' · DD des sauvegardes ' + cf.dc; }).join('<br>');
}
var q = $('pvsq').value.trim().toLowerCase(), scope = $('pvsmine').value, mine = scope === 'mine', notes = (e.notes || '').toLowerCase();
var ents = classesFromX(e.x).map(function (c) { return { cls: classByName(c.n), lv: c.lv, sub2: c.sub2 }; }).filter(function (x) { return x.cls && x.cls.cast && CLASS_CODE[x.cls.n]; });
ents.forEach(function (x) { x.code = CLASS_CODE[x.cls.n]; x.maxL = spellCounts(x.cls, x.lv, 0).slots.length; });
classesFromX(e.x).forEach(function (c) { if (isThird(c)) ents.push({ cls: classByName('Magicien'), lv: c.lv, code: 'W', maxL: THIRD[c.lv - 1].length }); });
function inCls(r) { return ents.some(function (x) { return r.cl && r.cl.indexOf(x.code) >= 0 && hbOk(r, x.sub2) && r.l <= x.maxL; }); }
var res = SP.filter(function (r) {
if (pv.slv.length && pv.slv.indexOf(r.l) < 0) return false;
if (pv.scl && r.cls.indexOf(pv.scl) < 0) return false;
if (q && r.n.toLowerCase().indexOf(q) < 0 && r.e.toLowerCase().indexOf(q) < 0) return false;
if (mine && !spHas(e, r)) return false;
if (mine && window.tylDK && window.tylDK.only && !window.tylDK.only(r)) return false;   /* deck actif (classes à sorts connus) : raccourci */
if (scope === 'class' && !inCls(r)) return false;
return true;
}).sort(function (a, b) { return (a.l - b.l) || (mine && window.tylDK && window.tylDK.rank ? window.tylDK.rank(a) - window.tylDK.rank(b) : 0) || a.n.localeCompare(b.n, 'fr'); });   /* deck actif : favoris, puis sorts du deck, puis les autres */
$('pvsl').innerHTML = res.slice(0, 120).map(function (r) { return pcCard(r, e, spHas(e, r)); }).join('') || '<p class="muted">' + (mine ? 'Aucun sort de ta fiche ne correspond. Choisis « Tous les sorts de ma classe » pour voir ce que ta classe peut apprendre.' : scope === 'class' && !ents.length ? 'Ta fiche n\'a pas de classe qui lance des sorts.' : 'Aucun sort.') + '</p>';
if (res.length > 120) $('pvsl').insertAdjacentHTML('beforeend', '<p class="sm muted">' + (res.length - 120) + ' autres : précise ta recherche.</p>');
}
function pvCast(r, rolled) {
var c = myC(), e = myEntry();
if (!c || !e) return;
var act = byId(S.activeId), sk = spellKind(r), se = ecoOf(c);
if (sk === 'r') { if (S.activeId && se.r) { pv.msg = 'Tu as déjà utilisé ta réaction (elle revient au début de ton tour).'; pv.err = true; renderPlayer(); return; } }
else {
if (!act || act.id !== c.id) { pv.msg = 'Ce n\'est pas ton tour.'; pv.err = true; renderPlayer(); return; }
if (sk === 'b' && se.b) { pv.msg = 'Tu as déjà utilisé ton action bonus ce tour.'; pv.err = true; renderPlayer(); return; }
if (sk === 'a' && se.a) { pv.msg = 'Tu as déjà utilisé ton action ce tour.'; pv.err = true; renderPlayer(); return; }
if (sk === 'b' && se.bs === 2) { pv.msg = 'Tu as déjà lancé un sort avec ton action : pas de sort en action bonus ce tour.'; pv.err = true; renderPlayer(); return; }
if (sk === 'a' && r.l > 0 && se.bs === 1) { pv.msg = 'Tu as lancé un sort en action bonus : seul un sort mineur est permis avec ton action.'; pv.err = true; renderPlayer(); return; }
}
var prof = spProf(r), selfK = prof.kind === 'self', tgc = selfK ? null : (byId(pv.tgt) || (prof.kind === 'ally' ? c : null));
if (!selfK && (r.at || r.dm || r.sv || r.hd)) { var why = tgtCheck(c, tgc, prof); if (why) { pv.msg = why; pv.err = true; renderPlayer(); return; } }
var slot = rolled ? rolled.slot : Math.max(r.l, int($('pvslot').value, 0) || r.l);
if (r.at && !rolled) { var pre = tkCast(e, r, slot, true).err; if (pre) { pv.msg = pre; pv.err = true; renderPlayer(); return; } arOpenSp(r, tgc, slot); return; }
var tc = tkCast(e, r, slot);
if (tc.err) { pv.msg = tc.err; pv.err = true; renderPlayer(); return; }
if (tc.replaced) sendAction({ t: 'say', actor: c.id, text: 'perd sa concentration sur ' + tc.replaced });
var saveCast = cast;
cast = castFor(e, spellAb(r, e));
var parts = spellParts(r, slot), cs = cast;
cast = saveCast;
var title = r.n + (r.l > 0 && slot > r.l ? ' (niv. ' + slot + ')' : '');
var o = { t: 'spell', actor: c.id, tgt: tgc ? tgc.id : '', rng: prof.cells, rk: prof.kind, title: title, parts: selfK && !r.hd ? [] : parts, heal: !!r.hd, at: !!r.at, sv: r.sv || '', dc: cs.dc, halfOk: !!r.hf, lvl: r.l, k: sk };
if (r.at && rolled) { o.nat = rolled.nat; o.total = rolled.total; o.rollText = rolled.rollText; o.mel = rolled.mel; o.why = rolled.why; }
scSend(o);
}
function pvActor() { var c = myC(), act = byId(S.activeId); return c && act && act.owner === c.id ? act : c; }
var pvSum = { cid: '', n: '', ac: '', hp: '', al: false, mem: false, open: false };
function pvSumHTML() {
var e = myEntry(), pet = e && e.x && e.x.pet, s = pvSum;
return '<details class="sumbox" id="pvsum"' + (s.open ? ' open' : '') + '><summary><b>Familier / compagnon</b>' + (pet ? ' · sur ta fiche : ' + esc(pet.n) : '') + '</summary>' +
'<p class="hint">Il joue juste après toi. Tu le contrôles pendant son tour.</p>' +
'<label>Créature<select data-psm="cid"><option value="">— Autre (saisir à la main) —</option>' + famList().map(function (r) { return '<option value="' + esc(r.i) + '"' + (s.cid === r.i ? ' selected' : '') + '>' + esc(r.n) + '</option>'; }).join('') + '</select></label>' +
'<div class="egrid"><label>Nom<input type="text" data-psm="n" value="' + esc(s.n) + '"></label><label>CA<input type="number" data-psm="ac" value="' + esc(s.ac) + '"></label><label>PV<input type="number" data-psm="hp" value="' + esc(s.hp) + '"></label></div>' +
'<label>Attaque (facultatif)<input type="text" data-psm="atk" placeholder="Morsure +4 (1d6+2 perforant)" value="' + esc(s.atk || '') + '"></label>' +
'<label class="rowf"><input type="checkbox" data-psm="al"' + (s.al ? ' checked' : '') + '> Déjà invoqué avant le combat</label>' +
'<label class="rowf"><input type="checkbox" data-psm="mem"' + (s.mem ? ' checked' : '') + '> Garder sur ma fiche (il rejoint mes prochains combats)</label>' +
'<div class="abtns"><button type="button" class="btn primary sm" data-pa="summon">Invoquer / ajouter au combat</button>' + (pet ? '<button type="button" class="btn sm" data-pa="petforget">Oublier ' + esc(pet.n) + '</button>' : '') + '</div></details>';
}
function pvSummon(c) {
var s = pvSum, rb = s.cid ? bMap[s.cid] : null, nm = (s.n || (rb && rb.n) || '').trim();
if (!nm) { pv.msg = 'Donne un nom à ton compagnon.'; pv.err = true; renderPlayer(); return; }
var o = { n: nm, ac: int(s.ac, rb ? rb.c : 10), hp: int(s.hp, rb ? rb.h : 1), b: rb && rb.b != null ? rb.b : 0, cid: rb && !rb.custom ? rb.i : '', libId: rb && rb.custom ? rb.lid : '', atk: String(s.atk || '').slice(0, 200) };
if (s.mem) savePet(myEntry(), o);
sendAction({ t: 'summon', actor: c.id, name: o.n, ac: o.ac, hp: o.hp, cid: o.cid, libId: o.libId, atk: o.atk, already: !!s.al });
pvSum = { cid: '', n: '', ac: '', hp: '', al: false, mem: false, open: false };
}
/* f : fin = finesse, lan = lancer, pol = polyvalente, alg = allonge, mun = munitions, chg = chargement, lgr = légère, lrd = lourde, 2m = deux mains, spe = spéciale
t / m : portée normale / longue en mètres (lancer / munitions) ; d : arme de catégorie « distance » ; d1 / d2 : dés à une main / à deux mains (polyvalente) */
function W(re, f, o) { var w = { re: re, f: f ? f.split(' ') : [] }, k; for (k in (o || {})) w[k] = o[k]; return w; }
var WPN = [
W(/mains nues|^poing/, 'fin'),
W(/baton/, 'pol', { d1: '1d6', d2: '1d8' }),
W(/dague|poignard/, 'fin lgr lan', { t: [6, 18] }),
W(/gourdin/, 'lgr'),
W(/hachette|hache de jet/, 'lgr lan', { t: [6, 18] }),
W(/javeline|javelot/, 'lan', { t: [9, 36] }),
W(/lance d'?arcon/, 'alg spe'),
W(/\blance\b/, 'lan pol', { t: [6, 18], d1: '1d6', d2: '1d8' }),
W(/marteau leger/, 'lgr lan', { t: [6, 18] }),
W(/masse d'?armes/, ''),
W(/massue/, '2m'),
W(/serpe|faucille/, 'lgr'),
W(/arbalete de poing/, 'mun lgr chg', { m: [9, 36], d: 1 }),
W(/arbalete lourde/, 'mun lrd chg 2m', { m: [30, 120], d: 1 }),
W(/arbalete/, 'mun chg 2m', { m: [24, 96], d: 1 }),
W(/arc long/, 'mun lrd 2m', { m: [45, 180], d: 1 }),
W(/\barc\b/, 'mun 2m', { m: [24, 96], d: 1 }),
W(/flechette/, 'fin lan', { t: [6, 18], d: 1 }),
W(/fronde/, 'mun', { m: [9, 36], d: 1 }),
W(/sarbacane/, 'mun chg', { m: [7.5, 30], d: 1 }),
W(/cimeterre/, 'fin lgr'),
W(/coutille/, 'lrd alg 2m'),
W(/epee a deux mains|espadon/, 'lrd 2m'),
W(/epee courte/, 'fin lgr'),
W(/epee longue/, 'pol', { d1: '1d8', d2: '1d10' }),
W(/flau d'?armes/, ''),
W(/fouet/, 'fin alg'),
W(/hache a deux mains|grande hache/, 'lrd 2m'),
W(/hache d'?armes/, 'pol', { d1: '1d8', d2: '1d10' }),
W(/hallebarde/, 'lrd alg 2m'),
W(/maillet/, 'lrd 2m'),
W(/marteau de guerre/, 'pol', { d1: '1d8', d2: '1d10' }),
W(/morgenstern/, ''),
W(/pic de guerre/, ''),
W(/\bpique\b/, 'lrd alg 2m'),
W(/rapiere/, 'fin'),
W(/trident/, 'lan pol', { t: [6, 18], d1: '1d6', d2: '1d8' })
];
function wnorm(s) {
return String(s || '').toLowerCase().replace(/[’`]/g, '\'').replace(/[àâä]/g, 'a').replace(/[éèêë]/g, 'e').replace(/[îï]/g, 'i').replace(/[ôö]/g, 'o').replace(/[ùûü]/g, 'u').replace(/ç/g, 'c');
}
function wpnOf(name) {
var n = wnorm(name), i;
for (i = 0; i < WPN.length; i++) if (WPN[i].re.test(n)) return WPN[i];
return null;
}
function wHas(w, k) { return !!w && w.f.indexOf(k) >= 0; }
function rcells(m) { return Math.max(1, Math.round(m / CELL_M)); }
function abMod(ab, k) { return Math.floor((int(ab[k], 10) - 10) / 2); }
function pcInfo(who) {
var e = who ? libFor(who) : null, x = e && e.x;
if (!x || !x.ab) return null;
var cl0 = Array.isArray(x.classes) && x.classes[0] && x.classes[0].n ? x.classes[0].n : x.classe;
if (!(e.kind === 'pj' || e.ct === 'pj' || cl0)) return null;
var lvl = Math.max(1, int(x.niveau, 1));
return { e: e, x: x, ab: x.ab, pb: Math.ceil(lvl / 4) + 1 };
}
var SPELLISH = /sort|rayon|boule|projectile|eclair|toucher|flamme|givre|foudre|tonnerre|ardent|magique|lueur|decharge|choc|\bfeu\b|explosion/;
function arModel(who, idx, st) {
var atk = atksRaw(who)[idx];
if (!atk) return null;
st = st || {};
var pc = pcInfo(who), w = wpnOf(atk.n), pr = atkProf(atk);
if (pc && !w && !SPELLISH.test(wnorm(atk.n))) { w = { f: [], pseudo: 1 }; if (pr.ranged) w.m = [pr.norm * CELL_M, pr.cells * CELL_M]; }
var m = { atk: atk, name: atk.n, w: w, pc: pc, fixed: !(pc && w), lines: [], reach: pr.reach || 1 };
if (m.fixed) {
m.mel = !pr.ranged; m.mode = m.mel ? 'm' : 'r'; m.modes = [m.mode]; m.bonus = atk.b; m.parts = atk.dmg; m.cells = pr.cells; m.norm = pr.norm || pr.cells;
m.long = pr.ranged; m.lines = [['bonus de ta fiche', atk.b]]; m.abs = []; m.heavy = false;
return m;
}
var mods = { 'for': abMod(pc.ab, 'for'), dex: abMod(pc.ab, 'dex') }, d0 = atk.dmg[0] ? /^(\d+d\d+)([+-]\d+)?$/.exec(atk.dmg[0].d) : null, fl0 = d0 && d0[2] ? int(d0[2], 0) : 0, best = { ea: 0, ed: 0 };
m.modes = w.m ? ['r'] : w.t ? (w.d ? ['t'] : ['m', 't']) : ['m'];
m.mode = m.modes.indexOf(st.mode) >= 0 ? st.mode : m.modes[0];
m.mel = m.mode === 'm';
m.abs = wHas(w, 'fin') ? ['for', 'dex'] : m.mode === 'r' ? ['dex'] : ['for'];
m.ab = m.abs.indexOf(st.ab) >= 0 ? st.ab : m.abs.length > 1 ? (mods.dex > mods['for'] ? 'dex' : 'for') : m.abs[0];
m.mods = mods; m.pb = pc.pb; m.prof = st.prof !== false;
/* règle : dés de l'arme + modificateur de la caractéristique utilisée (DEX à distance, FOR au corps à corps, FOR ou DEX pour la finesse).
Ce que la fiche contient en plus de « caractéristique + maîtrise » (arme magique, style de combat…) est conservé ; ce qu'elle a oublié est ajouté. */
best.ea = Math.max(0, atk.b - pc.pb - mods[m.ab]); best.ed = d0 && d0[2] ? Math.max(0, fl0 - mods[m.ab]) : 0;
m.bonus = mods[m.ab] + (m.prof ? pc.pb : 0) + best.ea;
m.lines = [[m.ab.toUpperCase(), mods[m.ab]]];
if (m.prof) m.lines.push(['maîtrise', pc.pb]);
if (best.ea) m.lines.push(['divers (arme magique, style de combat…)', best.ea]);
var dice = d0 ? d0[1] : '';
m.twoH = !!(w.d1 && d0 && d0[1] === w.d1 && w.d2 && m.mode === 'm');
m.hands = m.twoH && st.hands === 2 ? 2 : 1;
if (m.hands === 2) dice = w.d2;
var flat = mods[m.ab] + best.ed;
m.parts = d0 ? [{ d: dice + (flat > 0 ? '+' + flat : flat < 0 ? String(flat) : ''), t: atk.dmg[0].t }].concat(atk.dmg.slice(1)) : atk.dmg;
var rg = m.mode === 't' ? w.t : m.mode === 'r' ? w.m : null;
if (rg) { m.norm = rcells(rg[0]); m.cells = rcells(rg[1]); m.rgTxt = String(rg[0]).replace('.', ',') + '/' + String(rg[1]).replace('.', ',') + ' m'; m.long = true; }
else { m.cells = m.norm = pr.reach || 1; m.long = false; }
m.heavy = wHas(w, 'lrd');
return m;
}
function arSpModel(r, e) {
var cs = castFor(e, spellAb(r, e)), mel = /contact|toucher/i.test(String(r.r || '')), c = spRange(r);
return { sp: true, name: r.n, fixed: false, mel: mel, mode: mel ? 'm' : 'r', modes: [], abs: [], bonus: cs.atk, cells: c, norm: c, long: false, heavy: false,
lines: [[(cs.ab || 'sort').toUpperCase(), cs.mod], ['maîtrise', cs.atk - cs.mod]] };
}
function smallRace(who) { var p = pcInfo(who); return !!(p && /halfelin|gnome/i.test(wnorm(p.x.race || ''))); }
var ADV_T = ['Aveuglé', 'Entravé', 'Étourdi', 'Paralysé', 'Inconscient', 'Pétrifié'];
function arAuto(who, t, m) {
var A = [], D = [], pos = mapOn() && who.p && t && t.p, dist = pos ? cheb2(who, t) : 0, near = pos ? dist <= 1 : !!m.mel;
var own = window.tylPJ && window.tylPJ.advSelf ? window.tylPJ.advSelf(who, rlOn('exh')) : { a: [], d: [] };   /* états propres : même fonction que la page Simplifié (combat-joueuse.js) */
A = own.a; D = own.d;
if (t) {
var ct = ADV_T.filter(function (x) { return condHas(t, x); });
if (ct.length) A.push(t.name + ' est ' + ct.join(' / ').toLowerCase());
if (condHas(t, 'Invisible')) D.push(t.name + ' est invisible');
if (rlOn('esq') && condHas(t, 'Esquive')) D.push(t.name + ' esquive');
if (condHas(t, 'À terre') && t.hp > 0) { if (near) A.push(t.name + ' est à terre et tu es au contact'); else D.push(t.name + ' est à terre et tu tires de loin'); }
}
if (!m.mel && who.p && mapOn() && S.combatants.some(function (o) { return o.id !== who.id && o.p && o.hp > 0 && isAlly(o) !== isAlly(who) && !isNeutral(o) && !condHas(o, INCAP) && cheb2(o, who) <= 1; })) D.push('un ennemi est au contact de toi');
if (m.long && pos && dist > m.norm) D.push('cible au-delà de la portée normale');
if (m.heavy && smallRace(who)) D.push('arme lourde et petite taille');
if (pv.adv === 'a') A.push('avantage choisi'); else if (pv.adv === 'd') D.push('désavantage choisi');
return { a: A, d: D, net: A.length && D.length ? 'n' : A.length ? 'a' : D.length ? 'd' : 'n' };
}
function rollPhys(bonus, mode, a, b) {
var nat = mode === 'a' ? Math.max(a, b) : mode === 'd' ? Math.min(a, b) : a;
var det = b == null ? '[' + a + ']' : '[' + a + ', ' + b + '] ' + (mode === 'a' ? 'avantage' : 'désavantage') + ' → ' + nat;
return { nat: nat, total: nat + bonus, text: 'd20 ' + det + ' ' + sgn(bonus) + ' = ' + (nat + bonus) + ' (dé physique)' };
}
function dmgInfo(parts, crit) {
var n = 0, mx = 0, flat = 0, txt = [];
(parts || []).forEach(function (p) {
var m = /^(\d+)d(\d+)(?:([+-])(\d+))?$/.exec(String(p.d || '').replace(/\s/g, ''));
if (!m) return;
var c = int(m[1], 1) * (crit ? 2 : 1), s = int(m[2], 6);
n += c; mx += c * s; flat += m[3] ? (m[3] === '-' ? -1 : 1) * int(m[4], 0) : 0; txt.push(c + 'd' + s + (p.t ? ' ' + p.t : ''));
});
return { n: n, mx: mx, flat: flat, txt: txt.join(' + ') };
}
function atkLbl(who, x, i) {
var m = arModel(who, i, {});
return m ? { b: m.bonus, parts: m.parts, ab: m.fixed ? '' : m.ab.toUpperCase() } : { b: x.b, parts: x.dmg, ab: '' };
}
function partsTxt(parts) { return (parts || []).map(function (z) { return esc(z.d + (z.t ? ' ' + z.t : '')); }).join(' + '); }
function arOpen(i, tid, oa) {
var who = pvActor();
if (!who) return;
if (who.pa) { pv.msg = 'Résous d\'abord les dégâts de ton attaque précédente.'; pv.err = true; renderPlayer(); return; }
var atk = atksFor(who)[i], t = byId(tid);
if (!atk) return;
var why = oa ? (t && t.hp > 0 ? '' : 'Cible introuvable.') : tgtCheck(who, t, atkProf(atk));
if (why) { pv.msg = why; pv.err = true; renderPlayer(); return; }
var ar = { k: 'atk', i: i, tgt: t.id, tk: S.activeId + ':' + S.round, err: '', d1: '', d2: '', oa: oa || '' }, m0 = arModel(who, i, {});
if (oa) ar.mode = 'm';
if (m0 && m0.modes.length > 1 && mapOn() && who.p && t.p && !oa) ar.mode = cheb2(who, t) <= m0.reach ? 'm' : 't';
pv.ar = ar; pv.msg = ''; pv.err = false; renderPlayer();
}
function arOpenSp(r, tgc, slot) {
pv.ar = { k: 'sp', ix: r.ix, slot: slot, tgt: tgc ? tgc.id : '', tk: S.activeId + ':' + S.round, err: '', d1: '', d2: '' };
pv.msg = ''; pv.err = false; renderPlayer();
}
function arModelNow() {
var ar = pv.ar, who = pvActor();
if (!ar || !who) return null;
if (ar.k === 'sp') { var r = spById(ar.ix), e = myEntry(); return r && e ? arSpModel(r, e) : null; }
return arModel(who, ar.i, ar);
}
var lrSeen = {};
function lrHTML(who, scn) {
var lr = who && who.lr;
if (!lr) { if (who) delete lrSeen[who.id]; return ''; }
var sn = lrSeen[who.id];
if (!sn || sn.txt !== lr.txt) sn = lrSeen[who.id] = { txt: lr.txt, t: Date.now(), tm: 0 };
var left = 6000 - (Date.now() - sn.t);
if (left <= 0) return '';
if (!sn.tm) sn.tm = setTimeout(function () { try { renderPlayer(); } catch (e) { /* ignoré */ } }, left + 50);
return lr ? '<div class="ar-res ' + (lr.ok ? 'ok' : 'bad') + '" role="status">' + esc(lr.txt) + '</div>' : '';
}
function arBtn(scn, cls, attr, txt, on, dis) {
return scn ? '<button type="button" class="sc-btn ' + cls + (on ? ' on' : '') + '" ' + attr + (dis ? ' disabled' : '') + '>' + txt + '</button>'
: '<button type="button" class="btn sm' + (on ? ' primary' : '') + '" ' + attr + (dis ? ' disabled' : '') + '>' + txt + '</button>';
}
function arHTML(scn) {
var ar = pv.ar, who = pvActor(), m = arModelNow(), t = ar ? byId(ar.tgt) : null;
if (!ar || !who || !m || !t) { pv.ar = null; return ''; }
var chk = ar.oa ? '' : tgtCheck(who, t, { cells: m.cells, kind: 'foe' }), au = arAuto(who, t, m), net = au.net, B = function (c, a, x, on, dis) { return arBtn(scn, c, a, x, on, dis); };
var h = '<div class="ar"><b>' + (m.sp ? '✨ ' : '⚔ ') + esc(m.name) + ' → ' + esc(t.name) + '</b>';
if (m.modes.length > 1) h += '<div class="ar-row"><span class="ar-l">Comment ?</span>' + B('act', 'data-ar="mode:m"', 'Corps à corps', m.mode === 'm') + B('act', 'data-ar="mode:t"', 'Lancer (' + (m.w && m.w.t ? m.w.t[0] + '/' + m.w.t[1] + ' m' : '') + ')', m.mode === 't') + '</div>';
if (m.abs.length > 1) h += '<div class="ar-row"><span class="ar-l">Arme de finesse : FOR ou DEX</span>' + m.abs.map(function (k) { return B('act', 'data-ar="ab:' + k + '"', k.toUpperCase() + ' ' + sgn(m.mods[k]), m.ab === k); }).join('') + '</div>';
else if (m.abs.length === 1 && !m.fixed) h += '<p class="ar-n">Caractéristique : ' + m.abs[0].toUpperCase() + ' (' + (m.mode === 'r' ? 'arme à distance' : m.mode === 't' ? 'arme de lancer' : 'corps à corps') + ')</p>';
if (m.twoH) h += '<div class="ar-row"><span class="ar-l">Arme polyvalente</span>' + B('act', 'data-ar="hands:1"', 'Une main', m.hands === 1) + B('act', 'data-ar="hands:2"', 'Deux mains (' + esc(m.w.d2) + ')', m.hands === 2) + '</div>';
if (!m.fixed && !m.sp) h += '<div class="ar-row">' + B('act', 'data-ar="prof"', (m.prof ? '☑' : '☐') + ' Je maîtrise cette arme', m.prof) + '</div>';
h += '<p class="ar-eq">Jet pour toucher : <b>d20 ' + m.lines.filter(function (l) { return l[1] !== 0; }).map(function (l) { return (l[1] < 0 ? '− ' : '+ ') + Math.abs(l[1]) + ' (' + esc(l[0]) + ')'; }).join(' ') + ' = d20 ' + sgn(m.bonus) + '</b></p>';
if (!m.sp && m.parts && m.parts.length) h += '<p class="ar-eq">Dégâts : <b>' + esc(partsTxt(m.parts)) + '</b>' + (m.fixed ? '' : ' (dés de l\'arme + ' + esc((m.ab || 'for').toUpperCase()) + ' ' + sgn(m.mods[m.ab || 'for']) + ')') + '</p>';
if (au.a.length) h += '<p class="ar-n">Avantage : ' + au.a.map(esc).join(' ; ') + '</p>';
if (au.d.length) h += '<p class="ar-n">Désavantage : ' + au.d.map(esc).join(' ; ') + '</p>';
h += '<p class="ar-n"><b>' + (net === 'a' ? 'Tu lances 2 dés et gardes le meilleur (avantage).' : net === 'd' ? 'Tu lances 2 dés et gardes le pire (désavantage).' : au.a.length && au.d.length ? 'Avantage et désavantage s\'annulent : 1 seul dé.' : '1 seul d20.') + '</b></p>';
h += '<div class="chips ar-chips" role="group" aria-label="Avantage supplémentaire">' + [['n', 'Rien de plus'], ['a', 'Avantage en plus'], ['d', 'Désavantage en plus']].map(function (x) {
return '<button type="button" class="chip' + (pv.adv === x[0] ? ' on' : '') + '" data-pa="adv" data-m="' + x[0] + '" aria-pressed="' + (pv.adv === x[0]) + '">' + x[1] + '</button>';
}).join('') + '</div>';
if (chk) h += '<div class="ar-res bad" role="alert">' + esc(chk) + '</div>';
if (ar.err) h += '<div class="ar-res bad" role="alert">' + esc(ar.err) + '</div>';
h += '<div class="ar-row">' + B('atk', 'data-ar="roll"', '🎲 Lancer le d20 pour moi', false, !!chk || !!pv.pending) + '</div>';
h += '<div class="ar-row"><span class="ar-l">Ou j\'ai lancé mon propre dé :</span><input type="number" inputmode="numeric" min="1" max="20" data-arin="d1" aria-label="Résultat de mon d20' + (net === 'n' ? '' : ', premier dé') + '" placeholder="d20">' +
(net === 'n' ? '' : '<input type="number" inputmode="numeric" min="1" max="20" data-arin="d2" aria-label="Résultat de mon deuxième d20" placeholder="2e d20">') + B('obj', 'data-ar="phys"', '✅ Valider mon jet', false, !!chk || !!pv.pending) + '</div>';
h += '<div class="ar-row">' + B('back', 'data-ar="cancel"', 'Annuler') + '</div>';
return h + '</div>';
}
function padHTML(scn) {
var who = pvActor(), pa = who && who.pa;
if (!pa) return lrHTML(who, scn);
var tg = byId(pa.tgt), di = dmgInfo(pa.parts, pa.crit), busy = !!pv.pending;
var h = '<div class="ar"><b>' + (pa.crit ? '⭐ Coup critique !' : '✅ Touché !') + ' ' + esc(pa.title) + (tg ? ' sur ' + esc(tg.name) : '') + '</b>' +
'<p class="ar-n">Ton jet de ' + pa.total + ' touche. Lance maintenant tes dégâts' + (pa.crit ? ' (coup critique : les dés sont doublés)' : '') + ' : <b>' + esc(di.txt) + (di.flat ? ' ' + sgn(di.flat) : '') + '</b>.</p>';
if (pv.dErr) h += '<div class="ar-res bad" role="alert">' + esc(pv.dErr) + '</div>';
h += '<div class="ar-row">' + arBtn(scn, 'atk', 'data-ar="dmg"', '🎲 Lancer mes dégâts', false, busy) + '</div>' +
'<div class="ar-row"><span class="ar-l">Ou la somme de mes ' + di.n + ' dé' + (di.n > 1 ? 's' : '') + ' (' + esc(di.txt) + ')</span><input type="number" inputmode="numeric" min="' + di.n + '" max="' + di.mx + '" data-arin="dsum" aria-label="Somme de mes dés de dégâts" placeholder="dés">' +
(di.flat ? '<span class="ar-n">' + sgn(di.flat) + ' = <b data-arlive>?</b></span>' : '<span class="ar-n"><b data-arlive></b></span>') + arBtn(scn, 'obj', 'data-ar="dmgphys"', '✅ Valider mes dégâts', false, busy) + '</div></div>';
return h;
}
function arRestore() {
Array.prototype.forEach.call(document.querySelectorAll('[data-arin]'), function (el) {
var k = el.getAttribute('data-arin'), v = k === 'dsum' ? pv.dsum : pv.ar ? pv.ar[k] : '';
v = v == null ? '' : String(v);
if (el.value !== v && document.activeElement !== el) el.value = v;
});
arLive();
}
function arLive() {
var who = pvActor(), pa = who && who.pa;
if (!pa) return;
var di = dmgInfo(pa.parts, pa.crit), s = parseInt(pv.dsum, 10);
Array.prototype.forEach.call(document.querySelectorAll('[data-arlive]'), function (el) { el.textContent = isNaN(s) ? (di.flat ? '?' : '') : String(Math.max(0, s + di.flat)); });
}
function arDoRoll(phys) {
var ar = pv.ar, who = pvActor(), m = arModelNow(), t = ar ? byId(ar.tgt) : null;
if (!ar || !who || !m || !t) return;
var chk = ar.oa ? '' : tgtCheck(who, t, { cells: m.cells, kind: 'foe' });
if (chk) { ar.err = chk; renderPlayer(); return; }
var au = arAuto(who, t, m), net = au.net, r;
if (phys) {
var v1 = parseInt(ar.d1, 10), v2 = parseInt(ar.d2, 10), two = net !== 'n';
if (isNaN(v1) || v1 < 1 || v1 > 20 || (two && (isNaN(v2) || v2 < 1 || v2 > 20))) { ar.err = two ? 'Entre le résultat de tes deux d20 (chacun de 1 à 20).' : 'Entre le résultat de ton d20 (un nombre de 1 à 20).'; renderPlayer(); return; }
r = rollPhys(m.bonus, net, v1, two ? v2 : null);
} else r = rollD20(m.bonus, net);
var why = (au.a.length ? 'avantage : ' + au.a.join(', ') : '') + (au.a.length && au.d.length ? ' ; ' : '') + (au.d.length ? 'désavantage : ' + au.d.join(', ') : '');
pv.adv = 'n';
if (ar.k === 'sp') {
var rs = spById(ar.ix), sl = ar.slot;
pv.ar = null;
if (rs) pvCast(rs, { nat: r.nat, total: r.total, rollText: r.text, slot: sl, mel: m.mel ? 1 : 0, why: why });
return;
}
var o = { oa: ar.oa || undefined, t: 'atk', actor: who.id, tgt: t.id, title: m.name + (m.mode === 't' ? ' (lancer)' : m.hands === 2 ? ' (deux mains)' : ''), nat: r.nat, total: r.total, rollText: r.text, parts: m.parts, rng: m.cells, rk: 'foe', mel: m.mel ? 1 : 0, why: why };
pv.ar = null;
scSend(o);
}
function arDmg(phys) {
var who = pvActor(), pa = who && who.pa;
if (!pa || pv.pending) return;
var di = dmgInfo(pa.parts, pa.crit), total, text;
if (phys) {
var s = parseInt(pv.dsum, 10);
if (isNaN(s) || s < di.n || s > di.mx) { pv.dErr = 'La somme de tes dés doit être comprise entre ' + di.n + ' et ' + di.mx + '.'; renderPlayer(); return; }
total = Math.max(0, s + di.flat); text = 'dés physiques : ' + s + (di.flat ? ' ' + sgn(di.flat) : '') + ' = ' + total;
} else {
var rr = rollParts(pa.parts, pa.crit, false);
total = rr.total; text = rr.lines.join(' ; ');
}
pv.dsum = ''; pv.dErr = '';
sendAction({ t: 'dmg', actor: who.id, total: total, rollText: text });
}
document.addEventListener('click', function (e) {
var b = e.target && e.target.closest ? e.target.closest('[data-ar]') : null;
if (!b || role !== 'joueur') return;
var a = String(b.getAttribute('data-ar')).split(':'), k = a[0], ar = pv.ar;
if (k === 'cancel') { pv.ar = null; pv.msg = ''; renderPlayer(); return; }
if (k === 'dmg') { arDmg(false); return; }
if (k === 'dmgphys') { arDmg(true); return; }
if (!ar) return;
if (k === 'roll') { arDoRoll(false); return; }
if (k === 'phys') { arDoRoll(true); return; }
if (k === 'mode') ar.mode = a[1];
else if (k === 'ab') ar.ab = a[1];
else if (k === 'hands') ar.hands = int(a[1], 1);
else if (k === 'prof') ar.prof = ar.prof === false;
ar.err = ''; renderPlayer();
});
document.addEventListener('input', function (e) {
var el = e.target, k = el && el.getAttribute ? el.getAttribute('data-arin') : '';
if (!k) return;
if (k === 'dsum') pv.dsum = el.value; else if (pv.ar) pv.ar[k] = el.value;
arLive();
});
function autoPA(o) {
var pa = o.pa, tt = pa ? byId(pa.tgt) : null;
if (!pa) return;
var rr = rollParts(pa.parts, pa.crit, false);
mutate(function () { o.pa = null; o.lr = { ok: 1, txt: 'Dégâts lancés automatiquement : ' + rr.total }; }, null);
if (tt) {
fxCtx = { src: o.id, fin: pa.fin || '', crit: !!pa.crit };
applyDelta(tt, rr.total, false, o.name + ' : ' + pa.title + ' (dégâts lancés automatiquement) [' + rr.lines.join(' ; ') + ']');
fxCtx = { src: '', fin: '', crit: false };
}
}
function cleanPA(x) {
if (!x || typeof x !== 'object') return null;
var parts = (Array.isArray(x.parts) ? x.parts : []).filter(function (p) { return p && /^\d+d\d+/.test(String(p.d || '')); }).slice(0, 6).map(function (p) { return { d: String(p.d).slice(0, 30), t: String(p.t || '').slice(0, 24) }; });
if (!parts.length) return null;
return { k: x.k === 'sp' ? 'sp' : 'atk', tgt: String(x.tgt || ''), title: String(x.title || 'Attaque').slice(0, 80), nat: int(x.nat, 0), total: int(x.total, 0), crit: !!x.crit, fin: String(x.fin || '').slice(0, 140), oa: x.oa ? 1 : 0, parts: parts };
}
function cleanLR(x) {
return x && typeof x === 'object' && x.txt ? { ok: x.ok ? 1 : 0, txt: String(x.txt).slice(0, 200) } : null;
}
function pvAttack(i) {
var c = pvActor();
if (!c || !atksFor(c)[i]) return;
arOpen(i, pv.tgt);
}
function pvOnClick(e) {
var pk = e.target.closest('[data-pick]');
if (pk) { if (gated()) return; pv.pid = pk.dataset.pick; pvEMsg = ''; pvFEd = false; if ($('pvEditBox').open) renderPvEdit(); try { localStorage.setItem(PC_LS, pv.pid); } catch (x) { /* ignoré */ } announce(); renderPlayer(); renderPvSpells(); return; }
var b = e.target.closest('[data-pa]');
if (!b) return;
var c = myC(), e2 = myEntry(), k = b.dataset.pa;
if (k === 'adv') { pv.adv = b.dataset.m; renderPlayer(); return; }
if (k === 'join') { if (!e2 || !canJoin()) return; pv.joining = true; var ini = d(20) + e2.b; sendAction({ t: 'join', pid: e2.id, init: ini, nat: ini - e2.b }); return; }
if (!c) return;
if (k === 'atk') pvAttack(int(b.dataset.i, 0));
else if (k === 'xact') sendAction({ t: 'say', actor: pvActor().id, text: 'gagne une action supplémentaire (Fougue d\'action, Hâte…)', eco: 'x' });
else if (k === 'std') sendAction({ t: 'say', actor: pvActor().id, text: 'utilise l\'action ' + b.dataset.t, eco: 'a' });
else if (k === 'eco') { var ekk = b.dataset.k, tx = String(pv.ecoTxt || '').trim().slice(0, 120); pv.ecoTxt = ''; sendAction({ t: 'say', actor: pvActor().id, text: 'utilise son ' + (ekk === 'b' ? 'action bonus' : 'réaction') + (tx ? ' : ' + tx : ''), eco: ekk }); }
else if (k === 'end') sendAction({ t: 'end', actor: pvActor().id });
else if (k === 'summon') pvSummon(c);
else if (k === 'petforget') { savePet(myEntry(), null); renderPlayer(); }
else if (k === 'death') { var n = dr(20), dk = b.dataset.k ? pvActor() : c; pv.dlast = 'Jet contre la mort : ' + n; sendAction({ t: 'death', actor: dk.id, nat: n }); }
}
var SH_SK = [['Acrobaties', 'dex'], ['Arcanes', 'int'], ['Athlétisme', 'for'], ['Discrétion', 'dex'], ['Dressage', 'sag'], ['Escamotage', 'dex'], ['Histoire', 'int'], ['Intimidation', 'cha'], ['Investigation', 'int'], ['Médecine', 'sag'], ['Nature', 'int'], ['Perception', 'sag'], ['Perspicacité', 'sag'], ['Persuasion', 'cha'], ['Religion', 'int'], ['Représentation', 'cha'], ['Survie', 'sag'], ['Tromperie', 'cha']];
var SH_AB = { 'for': 'Force', dex: 'Dextérité', con: 'Constitution', int: 'Intelligence', sag: 'Sagesse', cha: 'Charisme' };
var SH_IDS = ['pvShId', 'pvShAb', 'pvShLg', 'pvShPe', 'pvShEq', 'pvShBio', 'pvShMg'], shSig = {}, shRes = '';
var SHBAK_LS = 'tylchronicle-shbak-v1', shBakDis = {};
function shBakLoad() { try { var o = JSON.parse(localStorage.getItem(SHBAK_LS) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (er) { return {}; } }
function shTxtLen(sh) { var n = 0; (function w(o, k) { if (o && typeof o === 'object') Object.keys(o).forEach(function (q) { if (q !== 'sv' && q !== 'sk') w(o[q], q); }); else if (typeof o === 'string') n += o.length; })(sh); return n; }
function shBakList(id) { var a = shBakLoad()[id]; return Array.isArray(a) ? a : []; }
function shBakPut(e) {
var sh = e && e.x && e.x.sheet;
if (!sh || typeof sh !== 'object' || Array.isArray(sh) || !shTxtLen(sh)) return;
var all = shBakLoad(), a = Array.isArray(all[e.id]) ? all[e.id] : [], js = JSON.stringify(sh);
if (a.length && JSON.stringify(a[0].sh) === js) return;
a.unshift({ t: Date.now(), sh: JSON.parse(js) });
var rich = a.reduce(function (m, b) { return shTxtLen(b.sh) > shTxtLen(m.sh) ? b : m; }, a[0]);
a = a.slice(0, 7); if (a.indexOf(rich) < 0) a.push(rich);
all[e.id] = a;
try { localStorage.setItem(SHBAK_LS, JSON.stringify(all)); } catch (er) { /* stockage plein ou indisponible */ }
}
function shBakDate(t) { try { return new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (er) { return ''; } }
function shBakHTML(e, sh) {
var l = shBakList(e.id);
if (!l.length) return '';
var rich = l.reduce(function (m, b) { return shTxtLen(b.sh) > shTxtLen(m.sh) ? b : m; }, l[0]), cur = shTxtLen(sh), h = '';
if (shTxtLen(rich.sh) > cur + 15 && shBakDis[e.id] !== rich.t) {
h += '<div class="shwarn" role="alert"><b>Des textes de ta fiche semblent manquer.</b> Une sauvegarde plus complète (' + shBakDate(rich.t) + ', ' + shTxtLen(rich.sh) + ' caractères contre ' + cur + ') existe sur cet appareil.<div class="btnrow"><button type="button" class="btn sm primary" data-shbak="' + l.indexOf(rich) + '">Restaurer cette version</button><button type="button" class="btn sm" data-shbakx="' + rich.t + '">Ignorer</button></div></div>';
}
h += '<details class="shbakd"><summary>Versions précédentes de la fiche (sur cet appareil)</summary><div class="btnrow">' + l.map(function (b, i) { return '<button type="button" class="btn sm" data-shbak="' + i + '">' + shBakDate(b.t) + ' · ' + shTxtLen(b.sh) + ' car.</button>'; }).join('') + '</div></details>';
return h;
}
function shOf(e) { var s = e && e.x && e.x.sheet; return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; }
function shGet(sh, path) { var p = path.split('.'), o = sh, i; for (i = 0; i < p.length && o != null; i++) o = o[p[i]]; return o == null ? '' : o; }
function shLevel(e) { var t = 0; classesFromX(e.x).forEach(function (c) { t += c.lv; }); return Math.max(1, t); }
function shPb(e) { return 2 + Math.floor((shLevel(e) - 1) / 4); }
/* lot 11C : lanceuses de la fiche (classe, niveau, caractéristique d'incantation, DD de sauvegarde, bonus d'attaque de sort) : UN SEUL calcul, utilisé par le bloc « Magie » de la fiche ET par « Aujourd'hui ».
   third = vrai : ajoute aussi les sous-classes à un tiers de lanceur (Chevalier occulte, Escroc arcanique), que le bloc « Magie » de la fiche ne liste pas. */
function shCasters(e, third) {
var ab = shAbs(e), pb = shPb(e), out = [];
classesFromX(e && e.x).forEach(function (c) {
var cls = classByName(c.n), k = cls && cls.cast ? cls.cast.ab : (third && cls && isThird(c) ? castAbOf(c) : '');
if (!cls || !k) return;
var am = mod10(ab[k]);
out.push({ n: cls.n, lv: c.lv, k: k, dc: 8 + pb + am, atk: pb + am });
});
return out;
}
function shAbs(e) { var ab = {}; ABIL.forEach(function (k) { ab[k[0]] = e.x && e.x.ab && e.x.ab[k[0]] != null ? int(e.x.ab[k[0]], 10) : 10; }); return ab; }
function shSvDef(e) {
var out = {}, cl = classByName(classesFromX(e.x)[0].n);
if (cl && cl.sv) String(cl.sv).split(/[,\s]+/).forEach(function (a) { var k = a.toLowerCase(); if (SH_AB[k]) out[k] = 1; });
return out;
}
function shSvOf(e, sh) { return sh.sv && typeof sh.sv === 'object' ? sh.sv : shSvDef(e); }
var shRO = false, shEd = {};
function shF(path, label, sh, o) {
o = o || {};
var v = shGet(sh, path);
if (shRO) return '<div class="shv' + (o.ta ? ' shw' : '') + '"><span>' + label + '</span><b>' + (String(v) !== '' ? esc(v) : '<i class="nil">—</i>') + '</b></div>';
if (o.ta) return '<label class="shf shw"><span>' + label + '</span><textarea data-sh="' + path + '" style="min-height:' + (o.h || 70) + 'px" maxlength="2000"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>' + esc(v) + '</textarea></label>';
return '<label class="shf"><span>' + label + '</span><input type="' + (o.num ? 'number' : 'text') + '" data-sh="' + path + '" maxlength="120" value="' + esc(v) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '></label>';
}
function shPast(cls, attr, label) { return shRO ? '<span class="' + cls + '" role="img" aria-label="' + label + '"></span>' : '<button type="button" class="' + cls + '" ' + attr + ' aria-label="' + label + '"></button>'; }
function shRoll(lbl, b) { return '<button type="button" class="btn sm shr" data-shroll="' + esc(lbl) + '|' + b + '" aria-label="Lancer un d20 pour ' + esc(lbl) + '">🎲</button>'; }
function shHTML(id, e, sh) {
var x = e.x || {}, ab = shAbs(e), pb = shPb(e), h = '', c = myC();
if (id === 'pvShId') {
var cls = classLine(classesFromX(x)), hd = tkHD(e), hds = Object.keys(hd).map(function (k) { return hd[k] + 'd' + k; }).join(' + ');
h += '<div class="shsum"><b>' + esc(e.name) + '</b> · ' + esc(cls || 'Classe non renseignée') + ' · ' + esc(x.race || 'Race non renseignée') + '<br><span class="muted">Nom, race et classe se modifient avec le crayon de « Ma fiche ».</span></div>';
h += '<div class="shg">' + shF('hist', 'Historique', sh) + shF('joueur', 'Nom du joueur', sh) + shF('align', 'Alignement', sh) + shF('xp', 'Points d\'expérience', sh, { num: 1 }) +
inspHTML(e) + '</div>' + inspActHTML(e);
h += '<h3>Combat</h3><div class="shg shstat"><div><b>' + e.ac + '</b><span>CA</span></div><div><b>' + sgn(e.b) + '</b><span>Initiative</span></div><div><b>' + esc(x.speed || '9 m') + '</b><span>Vitesse</span></div>' +
'<div><b>' + (c ? c.hp + '/' + c.max + (c.temp ? ' (+' + c.temp + ')' : '') : e.hp) + '</b><span>PV' + (c ? '' : ' max') + '</span></div><div><b>' + sgn(pb) + '</b><span>Maîtrise</span></div><div><b>' + esc(hds || '—') + '</b><span>Dés de vie</span></div>' +
(c ? '<div><b>✔' + c.ds.s + ' ✖' + c.ds.f + '</b><span>Contre la mort</span></div>' : '') + '</div>';
} else if (id === 'pvShAb') {
var sv = shSvOf(e, sh), skl = sh.sk && typeof sh.sk === 'object' ? sh.sk : {};
h += '<div class="shres" id="shRes" role="status">' + esc(shRes || 'Touche 🎲 pour lancer un d20 avec le bonus.') + '</div>' +
(shRO && shLast && inspN(shOf(e)) > 0 ? '<div class="btnrow inspr"><button type="button" class="btn sm" data-insp="reroll">Relancer (−1 inspiration)</button><span class="hint">si ce jet est raté · ' + inspN(shOf(e)) + ' point' + (inspN(shOf(e)) > 1 ? 's' : '') + '</span></div>' : '');
h += '<div class="shg shab">' + ABIL.map(function (k) { return '<div class="shabc"><span>' + SH_AB[k[0]] + '</span><b>' + sgn(mod10(ab[k[0]])) + '</b><i>' + ab[k[0]] + '</i></div>'; }).join('') + '</div>';
h += '<div class="shpb">Bonus de maîtrise <b>' + sgn(pb) + '</b> · Initiative <b>' + sgn(e.b) + '</b> ' + shRoll('Initiative', e.b) + '</div>';
h += '<h3>Jets de sauvegarde</h3><div class="shlist">' + ABIL.map(function (k) {
var on = !!sv[k[0]], b = mod10(ab[k[0]]) + (on ? pb : 0);
return '<div class="shrow">' + shPast('shp' + (on ? ' on' : ''), 'data-shsv="' + k[0] + '" aria-pressed="' + on + '"', 'Maîtrise du jet de sauvegarde ' + SH_AB[k[0]] + (on ? ' : oui' : ' : non')) + '<b>' + sgn(b) + '</b><span>' + SH_AB[k[0]] + '</span>' + shRoll('Sauvegarde ' + SH_AB[k[0]], b) + '</div>';
}).join('') + '</div>';
h += '<h3>Compétences</h3><p class="hint" style="margin:0">' + (shRO ? 'Pastille vide = non maîtrisée, pleine = maîtrise, double = expertise (modifiable avec le crayon).' : 'Touche la pastille : vide = non maîtrisée, pleine = maîtrise, double = expertise.') + '</p><div class="shlist">' + SH_SK.map(function (s) {
var lv = int(skl[s[0]], 0), b = mod10(ab[s[1]]) + pb * lv;
return '<div class="shrow">' + shPast('shp l' + lv, 'data-shsk="' + esc(s[0]) + '"', 'Maîtrise de ' + esc(s[0]) + ' : ' + ['aucune', 'maîtrise', 'expertise'][lv]) + '<b>' + sgn(b) + '</b><span>' + esc(s[0]) + ' <small>(' + s[1].toUpperCase() + ')</small></span>' + shRoll(s[0], b) + '</div>';
}).join('') + '</div>';
var perc = 10 + mod10(ab.sag) + pb * int(skl.Perception, 0);
h += '<div class="shpb">Sagesse (Perception) passive <b>' + perc + '</b></div>';
} else if (id === 'pvShLg') {
var cl0 = classByName(classesFromX(x)[0].n);
h += shF('langs', 'Autres maîtrises et langues', sh, { ta: 1, h: 110, ph: 'Langues, outils, armures, armes…' });
if (cl0) h += '<p class="hint" style="margin:0">Selon ta classe (' + esc(cl0.n) + ') : armures ' + esc(cl0.arm || '—') + ' · armes ' + esc(cl0.wp || '—') + '.</p>';
} else if (id === 'pvShPe') {
h += shF('pers.traits', 'Traits de personnalité', sh, { ta: 1 }) + shF('pers.ideaux', 'Idéaux', sh, { ta: 1 }) + shF('pers.liens', 'Liens', sh, { ta: 1 }) + shF('pers.defauts', 'Défauts', sh, { ta: 1 });
} else if (id === 'pvShEq') {
var pc = sh.pieces || {}, tot = int(pc.pc, 0) / 100 + int(pc.pa, 0) / 10 + int(pc.pe, 0) / 2 + int(pc.po, 0) + int(pc.pp, 0) * 10;
h += '<h3>Pièces</h3><div class="shg shcoin">' + [['pc', 'PC cuivre'], ['pa', 'PA argent'], ['pe', 'PE électrum'], ['po', 'PO or'], ['pp', 'PP platine']].map(function (m) { return shF('pieces.' + m[0], m[1], sh, { num: 1 }); }).join('') + '</div>';
h += '<p class="hint" style="margin:0">Total : <b>' + (Math.round(tot * 100) / 100) + ' PO</b></p>';
h += shRO ? '<h3>Équipement</h3>' + listView(x.equip, 'equip', 'Rien pour l\'instant. Ajoute-le avec le crayon de cette case.') : listHTML('pvsheq', 'equip', 'Équipement', x.equip, '+ Objet');
h += shF('tresor', 'Trésor', sh, { ta: 1, h: 90 });
} else if (id === 'pvShBio') {
h += '<div class="shg">' + shF('age', 'Âge', sh) + shF('taille', 'Taille', sh) + shF('poids', 'Poids', sh) + shF('yeux', 'Yeux', sh) + shF('peau', 'Peau', sh) + shF('cheveux', 'Cheveux', sh) + '</div>';
h += shF('apparence', 'Apparence du personnage', sh, { ta: 1 }) + shF('histoire', 'Histoire du personnage', sh, { ta: 1, h: 130 }) +
'<h3>Alliés et organisations</h3>' + shF('allies.nom', 'Nom de l\'organisation ou du symbole', sh) + shF('allies.txt', 'Alliés et organisations', sh, { ta: 1 }) + shF('extra', 'Capacités et traits supplémentaires', sh, { ta: 1 });
} else if (id === 'pvShMg') {
var ents = shCasters(e), sl = tkSlots(e), u = tkUse(e);
if (!ents.length) return '<p class="hint" style="margin:0">Ce personnage ne lance pas de sorts (aucune classe de lanceur sur la fiche).</p>';
h += ents.map(function (z) {
return '<div class="shsum"><b>' + esc(z.n) + '</b> niv. ' + z.lv + '<div class="shg shstat"><div><b>' + z.k.toUpperCase() + '</b><span>Caractéristique</span></div><div><b>' + z.dc + '</b><span>DD de sauvegarde</span></div><div><b>' + sgn(z.atk) + '</b><span>Bonus d\'attaque</span></div></div></div>';
}).join('');
h += '<div class="shmg-sl"><h3>Emplacements de sorts</h3><div class="tk">';
var any = false;
sl.slots.forEach(function (mx, i) {
if (!mx) return;
any = true;
h += '<div class="tkl"><span class="tkn">Niv. ' + (i + 1) + '</span>' + tkPips(e, 'Emplacement niv. ' + (i + 1), mx, Math.min(mx, int(u.sl[i + 1], 0)), 'data-tk="sl" data-e="' + esc(e.id) + '" data-l="' + (i + 1) + '"') + '<span class="tkv">' + (mx - Math.min(mx, int(u.sl[i + 1], 0))) + '/' + mx + '</span></div>';
});
if (sl.pact) { any = true; h += '<div class="tkl"><span class="tkn">Pacte niv. ' + sl.pact.lvl + '</span>' + tkPips(e, 'Emplacement de pacte', sl.pact.n, Math.min(sl.pact.n, u.pa), 'data-tk="pa" data-e="' + esc(e.id) + '"') + '<span class="tkv">' + (sl.pact.n - Math.min(sl.pact.n, u.pa)) + '/' + sl.pact.n + ' · repos court</span></div>'; }
if (!any) h += '<p class="hint" style="margin:0">Pas encore d\'emplacements de sorts à ce niveau.</p>';
h += '</div></div><p class="hint shmg-go" style="margin:0">Tes emplacements de sorts se cochent dans <button type="button" class="btn sm" data-pvgo="trk">🎒 Mes ressources (onglet Jouer)</button></p><p class="hint" style="margin:0">Tes sorts connus et préparés sont dans la section « Sorts ».</p>';
}
return h;
}
var SH_KEYS = { pvShId: ['hist', 'joueur', 'align', 'xp'], pvShAb: ['sv', 'sk'], pvShLg: ['langs'], pvShPe: ['pers'], pvShEq: ['pieces', 'tresor'], pvShBio: ['age', 'taille', 'poids', 'yeux', 'peau', 'cheveux', 'apparence', 'histoire', 'allies', 'extra'], pvShMg: [] };
function shSigOf(e, c, id) { var sh = shOf(e), own = (SH_KEYS[id] || []).map(function (k) { return sh[k]; }).concat([inspN(sh), shLast ? shLast.l + '|' + shLast.n : '']); return JSON.stringify([e.id, e.name, e.ac, e.b, e.x && e.x.ab, e.x && e.x.classes, e.x && e.x.classe, e.x && e.x.niveau, e.x && e.x.race, e.x && e.x.speed, e.x && e.x.equip, own, e.x && e.x.use, c ? [c.hp, c.max, c.temp, c.ds] : 0, id === 'pvShAb' ? shRes : 0, id === 'pvShId' ? shTxtLen(shOf(e)) + ':' + shBakList(e.id).length + ':' + (shBakDis[e.id] || 0) : 0]); }
function shRender() {
var e = myEntry(), on = !!e && hasTag(e, 'PJ');
SH_IDS.forEach(function (id) {
var box = $(id);
if (!box) return;
box.hidden = !on;
if (!on) return;
var host = box.querySelector('[data-shs]'), sh = shOf(e), c = myC();
var sig = shSigOf(e, c, id);
if (shSig[id] === sig) return;
if (shEd[id]) return;
shSig[id] = sig;
var sy = host.scrollTop;
shRO = true;
try { host.innerHTML = (id === 'pvShId' ? shBakHTML(e, sh) : '') + (id === 'pvShMg' ? '' : '<div class="shtop">' + penBtn('data-shedit="' + id + '"', 'Modifier cette case') + '</div>') + shHTML(id, e, sh); } finally { shRO = false; }
host.scrollTop = sy;
});
}
function shWrite(fn, quietId) {
var e0 = myEntry();
if (!e0 || !hasTag(e0, 'PJ')) return;
var e = JSON.parse(JSON.stringify(e0));
e.x = e.x || {};
if (!e.x.sheet || typeof e.x.sheet !== 'object' || Array.isArray(e.x.sheet)) e.x.sheet = {};
fn(e.x.sheet, e);
shBakPut(e);
if (quietId) shSig[quietId] = shSigOf(e, myC(), quietId);
libSave(e);
if (!quietId) { if (libCol) render(); else renderPlayer(); }
}
function shSetPath(sh, path, val, chk) {
var p = path.split('.'), o = sh, i;
for (i = 0; i < p.length - 1; i++) { if (!o[p[i]] || typeof o[p[i]] !== 'object') o[p[i]] = {}; o = o[p[i]]; }
if (val === '' || val === 0 && chk) delete o[p[p.length - 1]]; else o[p[p.length - 1]] = val;
if (p.length > 1 && sh[p[0]] && typeof sh[p[0]] === 'object' && !Object.keys(sh[p[0]]).length) delete sh[p[0]];
}
function shElVal(t) { return t.type === 'checkbox' ? (t.checked ? 1 : 0) : t.type === 'number' ? (t.value === '' ? '' : int(t.value, 0)) : t.value; }
function shFlush() { return false; }
function shEditRender(id) {
var e = myEntry(), d = shEd[id], host = document.querySelector('#' + id + ' [data-shs]');
if (!e || !d || !host) return;
var sy = host.scrollTop;
shRO = false;
host.innerHTML = shHTML(id, e, d.sh) + '<div class="btnrow"><button type="button" class="btn primary" data-shok="' + id + '">Valider les modifications</button><button type="button" class="btn" data-shno="' + id + '">Annuler</button></div>';
host.scrollTop = sy;
}
function shDraftRead(id) {
var d = shEd[id], host = document.querySelector('#' + id + ' [data-shs]');
if (!d || !host) return;
Array.prototype.forEach.call(host.querySelectorAll('[data-sh]'), function (t) { shSetPath(d.sh, t.getAttribute('data-sh'), shElVal(t), t.type === 'checkbox'); });
}
document.addEventListener('click', function (ev) {
var t = ev.target && ev.target.closest ? ev.target.closest('[data-shedit],[data-shok],[data-shno]') : null;
var e = myEntry();
if (!t || !e || !hasTag(e, 'PJ')) return;
var id = t.getAttribute('data-shedit') || t.getAttribute('data-shok') || t.getAttribute('data-shno');
if (t.hasAttribute('data-shedit')) { shEd[id] = { sh: JSON.parse(JSON.stringify(shOf(e))) }; shEditRender(id); return; }
if (t.hasAttribute('data-shno')) { delete shEd[id]; shSig[id] = ''; shRender(); return; }
if (!shEd[id]) { toast('Cette case n\'est plus en modification : rouvre-la avec le crayon.', true); shSig[id] = ''; shRender(); return; }
try {
shDraftRead(id);
var d = shEd[id].sh, eq = id === 'pvShEq' ? listRead('pvsheq') : null;
delete shEd[id]; shSig[id] = '';
saveNote = 'Modifications enregistrées ✔';
shWrite(function (sh, en) {
(SH_KEYS[id] || []).forEach(function (k) { if (d[k] == null) delete sh[k]; else sh[k] = JSON.parse(JSON.stringify(d[k])); });
if (eq !== null) en.x.equip = eq;
});
} catch (err) {
saveNote = ''; delete shEd[id]; shSig[id] = '';
toast('Enregistrement impossible : ' + (err && err.message ? err.message : 'erreur inconnue'), true);
}
try { shRender(); } catch (er2) { /* l'écran se redessinera au prochain changement */ }
});
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-shbak],[data-shbakx]') : null;
var e = myEntry();
if (!b || !e || !hasTag(e, 'PJ')) return;
if (b.hasAttribute('data-shbakx')) { shBakDis[e.id] = int(b.getAttribute('data-shbakx'), 0); shSig.pvShId = ''; shRender(); return; }
var bk = shBakList(e.id)[int(b.getAttribute('data-shbak'), -1)];
if (!bk) return;
shBakPut(e);
shWrite(function (sh) { Object.keys(sh).forEach(function (k) { delete sh[k]; }); Object.assign(sh, JSON.parse(JSON.stringify(bk.sh))); });
SH_IDS.forEach(function (id) { shSig[id] = ''; });
shRender();
});
document.addEventListener('click', function (ev) {
var t = ev.target && ev.target.closest ? ev.target.closest('[data-shsv],[data-shsk],[data-shroll]') : null;
if (!t || !t.closest('[data-shs]')) return;
var e = myEntry();
if (!e) return;
if (t.hasAttribute('data-shsv') || t.hasAttribute('data-shsk')) {
var hid = t.closest('[data-shs]').getAttribute('data-shs'), dd = shEd[hid];
if (!dd) return;
shDraftRead(hid);
if (t.hasAttribute('data-shsv')) { var k = t.getAttribute('data-shsv'), cv = Object.assign({}, shSvOf(e, dd.sh)); if (cv[k]) delete cv[k]; else cv[k] = 1; dd.sh.sv = cv; }
else { var s = t.getAttribute('data-shsk'), ck = Object.assign({}, dd.sh.sk || {}), v = (int(ck[s], 0) + 1) % 3; if (v) ck[s] = v; else delete ck[s]; dd.sh.sk = ck; }
shEditRender(hid);
} else {
var p = t.getAttribute('data-shroll').split('|'), b = int(p[1], 0), n = dr(20), c = myC();
shRes = p[0] + ' : ' + n + ' ' + sgn(b) + ' = ' + (n + b) + (n === 20 ? ' (20 naturel !)' : n === 1 ? ' (1 naturel)' : '');
var el = $('shRes'); if (el) el.textContent = shRes;
shSig.pvShAb = ''; shLast = { l: p[0], b: b, n: n };
if ($('pvdshare') && $('pvdshare').checked) sendAction({ t: 'say', actor: c ? c.id : '', who: e.name, text: 'jet de ' + p[0] + ' : ' + n + ' ' + sgn(b) + ' = ' + (n + b) });
try { shRender(); } catch (er) { /* l'écran se redessinera au prochain changement */ }
}
});
function pvDice(sides) {
var n = dr(sides), c = myC(), e = myEntry();
$('pvdres').innerHTML = n + ' <small>d' + sides + '</small>';
if ($('pvdshare').checked && e) sendAction({ t: 'say', actor: c ? c.id : '', who: e.name, text: 'lance un d' + sides + ' : ' + n });
}

var PVL_LS = 'tylchronicle-pvlay-v1';
var PVL_SECS = [['pvTrack', 'Mes ressources', 'l', 0], ['pvEditBox', 'Ma fiche', 'l', 1], ['pvShId', 'Identité et combat', 'l', 1], ['pvShAb', 'Caractéristiques, jets et compétences', 'l', 1], ['pvShLg', 'Maîtrises et langues', 'l', 1], ['pvShPe', 'Personnalité', 'l', 1], ['pvShEq', 'Équipement et trésor', 'l', 1], ['pvShBio', 'Apparence et histoire', 'l', 1], ['pvShMg', 'Magie : DD et emplacements', 'l', 1], ['pvSpellBox', 'Sorts', 'l', 1], ['pvDiceBox', 'Dés et message', 'l', 1], ['pvMiBox', 'Mes objets magiques', 'l', 1], ['pvStoryBox', 'Histoire jusqu\'ici', 'l', 1], ['pvMapBox', 'Carte du monde', 'l', 1], ['pvNotesBox', 'Notes', 'l', 1], ['pvActions', 'Actions de combat', 'r', 0]];
var PVL_ACC = [['def', 'Forêt', null, null], ['mer', 'Océan', '#1F5F8B', '#7CC0EA'], ['braise', 'Braise', '#9A3B12', '#F0A070'], ['nuit', 'Nuit', '#5B3FA0', '#B9A4F0'], ['rose', 'Rose', '#A33A6A', '#F0A0C4']];
var PVL_FS = [['0.92', 'Petit'], ['1', 'Normal'], ['1.12', 'Grand'], ['1.25', 'Très grand']];
var PVL = { order: [], col: {}, hide: {}, open: {}, acc: 'def', fs: '1', cols: 'auto', tab: {}, flat: 0 }, pvlCfm = false;
function pvlDefault() { PVL = { order: PVL_SECS.map(function (x) { return x[0]; }), col: {}, hide: {}, open: {}, acc: 'def', fs: '1', cols: 'auto', tab: {}, flat: 0 }; PVL_SECS.forEach(function (x) { PVL.col[x[0]] = x[2]; }); }
function pvlLoad() {
pvlDefault();
var o = null;
try { o = JSON.parse(localStorage.getItem(PVL_LS) || 'null'); } catch (e) { o = null; }
if (!o || typeof o !== 'object') return;
var ids = PVL_SECS.map(function (x) { return x[0]; });
if (Array.isArray(o.order)) { var ord = o.order.filter(function (k, i) { return ids.indexOf(k) >= 0 && o.order.indexOf(k) === i; }); ids.forEach(function (k) { if (ord.indexOf(k) < 0) ord.push(k); }); PVL.order = ord; }
ids.forEach(function (k) {
if (o.col && (o.col[k] === 'l' || o.col[k] === 'r')) PVL.col[k] = o.col[k];
if (o.hide && o.hide[k]) PVL.hide[k] = 1;
if (o.open && o.open[k]) PVL.open[k] = 1;
});
if (PVL_ACC.some(function (a) { return a[0] === o.acc; })) PVL.acc = o.acc;
if (PVL_FS.some(function (a) { return a[0] === String(o.fs); })) PVL.fs = String(o.fs);
if (o.cols === '1') PVL.cols = '1';
if (o.flat === 1) PVL.flat = 1;
if (o.tab && typeof o.tab === 'object') ids.forEach(function (k) { if (['jouer', 'fiche', 'sorts', 'histoire'].indexOf(o.tab[k]) >= 0) PVL.tab[k] = o.tab[k]; });
}
function pvlSave() { try { localStorage.setItem(PVL_LS, JSON.stringify(PVL)); } catch (e) { /* stockage indisponible */ } }
function pvlApply(first) {
PVL.order.forEach(function (id) {
var el = $(id); if (!el) return;
var col = $(PVL.col[id] === 'r' ? 'pvRight' : 'pvLeft'); if (col) col.appendChild(el);
el.classList.toggle('pvoff', !!PVL.hide[id]);
if (first && el.tagName === 'DETAILS') el.open = !!PVL.open[id];
});
var a = PVL_ACC.filter(function (x) { return x[0] === PVL.acc; })[0], st = $('plStyle');
if (!st) { st = document.createElement('style'); st.id = 'plStyle'; document.head.appendChild(st); }
st.textContent = (a && a[2] ? '#viewPlayer{--primary:' + a[2] + ';--on-primary:#fff}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) #viewPlayer{--primary:' + a[3] + ';--on-primary:#0B0B0B}}:root[data-theme="dark"] #viewPlayer{--primary:' + a[3] + ';--on-primary:#0B0B0B}' : '') +
(PVL.fs !== '1' ? '#pvMain{zoom:' + PVL.fs + '}' : '');
var m = $('pvMain'); if (m) m.classList.toggle('pvone', PVL.cols === '1');
pvtSync();
}
function pvlRender() {
var el = $('pvLay'); if (!el) return;
var h = '<p class="hint">Glisse les blocs par la poignée ⠿ pour les placer dans l\'une ou l\'autre colonne. Tes réglages sont gardés sur cet appareil.</p>';
h += '<div class="plgrp" role="group" aria-label="Présentation"><b>Présentation</b><button type="button" class="btn sm" data-pl="flat:0" aria-pressed="' + !PVL.flat + '">Onglets</button><button type="button" class="btn sm" data-pl="flat:1" aria-pressed="' + !!PVL.flat + '">Tout sur une seule page</button></div><p class="hint">Avec les onglets, choisis l\'onglet de chaque bloc (liste « Onglet » sur le bloc) ; l\'ordre des blocs vaut aussi dans chaque onglet. Les blocs masqués restent ici, grisés : « 👁 Afficher » les remet.</p>';
h += '<div class="plgrp" role="group" aria-label="Couleur"><b>Couleur</b>' + PVL_ACC.map(function (a) { return '<button type="button" class="btn sm" data-pl="acc:' + a[0] + '" aria-pressed="' + (PVL.acc === a[0]) + '"><span class="plsw" style="background:' + (a[2] || '#2E5B4E') + '"></span>' + esc(a[1]) + '</button>'; }).join('') + '</div>';
h += '<div class="plgrp" role="group" aria-label="Taille du texte"><b>Taille</b>' + PVL_FS.map(function (a) { return '<button type="button" class="btn sm" data-pl="fs:' + a[0] + '" aria-pressed="' + (PVL.fs === a[0]) + '">' + esc(a[1]) + '</button>'; }).join('') + '</div>';
h += '<div class="plgrp" role="group" aria-label="Colonnes"><b>Colonnes</b><button type="button" class="btn sm" data-pl="cols:auto" aria-pressed="' + (PVL.cols === 'auto') + '">Auto (2 sur grand écran)</button><button type="button" class="btn sm" data-pl="cols:1" aria-pressed="' + (PVL.cols === '1') + '">Une seule</button></div>';
h += '<div class="rowf" style="margin-top:10px"><button type="button" class="btn sm' + (pvlCfm ? ' danger' : '') + '" data-pl="reset">' + (pvlCfm ? 'Confirmer : tout remettre par défaut ?' : 'Remettre par défaut') + '</button></div><div class="rowf" style="margin-top:10px"><button type="button" class="btn primary" data-pl="done">✔ Terminer</button></div>';
el.innerHTML = h;
}
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-pl]') : null; if (!b) return;
var p = b.getAttribute('data-pl').split(':'), a = p[0], id = p[1];
if (a !== 'reset') pvlCfm = false;
if (a === 'done') { pvEditSet(false); return; }
if (a === 'up' || a === 'dn') {
var i = PVL.order.indexOf(id), step = a === 'up' ? -1 : 1, j = i + step;
while (j >= 0 && j < PVL.order.length && PVL.col[PVL.order[j]] !== PVL.col[id]) j += step;
if (j >= 0 && j < PVL.order.length) { var t = PVL.order[i]; PVL.order[i] = PVL.order[j]; PVL.order[j] = t; }
} else if (a === 'col') PVL.col[id] = PVL.col[id] === 'r' ? 'l' : 'r';
else if (a === 'vis') { if (PVL.hide[id]) delete PVL.hide[id]; else PVL.hide[id] = 1; }
else if (a === 'open') { if (PVL.open[id]) delete PVL.open[id]; else PVL.open[id] = 1; var el = $(id); if (el && el.tagName === 'DETAILS' && !pvEdit) el.open = !!PVL.open[id]; }
else if (a === 'acc') PVL.acc = id;
else if (a === 'fs') PVL.fs = id;
else if (a === 'cols') PVL.cols = id;
else if (a === 'flat') PVL.flat = id === '1' ? 1 : 0;
else if (a === 'reset') { if (!pvlCfm) { pvlCfm = true; pvlRender(); return; } pvlCfm = false; pvlDefault(); }
pvlSave(); pvlApply(false); pvlRender();
if (pvEdit) pvlEditDecorate();
});
pvlLoad();
var pvEdit = false, pvxDrag = null, pvxPrev = {};
function pvlEditDecorate() {
PVL_SECS.forEach(function (d) {
var el = $(d[0]); if (!el || el.hidden) return;
el.classList.add('pvsec');
if (el.tagName === 'DETAILS' && !el.open) { if (pvxPrev[d[0]] === undefined) pvxPrev[d[0]] = false; el.open = true; }
var off = !!PVL.hide[d[0]], bar = el.querySelector(':scope > .pvx-bar');
var html = '<span class="pvx-grip" role="button" tabindex="0" aria-label="Déplacer ' + esc(d[1]) + '" title="Glisser pour déplacer">⠿</span><b>' + esc(d[1]) + '</b>' + (off ? '<em>masquée</em>' : '') +
'<span class="pvx-act">' + pvtSelHTML(d[0], d[1]) + '<button type="button" class="btn sm" data-pl="vis:' + d[0] + '" aria-pressed="' + off + '">' + (off ? '👁 Afficher' : 'Masquer') + '</button>' +
(d[3] ? '<button type="button" class="btn sm" data-pl="open:' + d[0] + '" aria-pressed="' + !!PVL.open[d[0]] + '" title="Ouverte au démarrage">' + (PVL.open[d[0]] ? '▾ ouverte' : '▸ fermée') + '</button>' : '') + '</span>';
if (!bar) { bar = document.createElement('div'); bar.className = 'pvx-bar'; bar.setAttribute('data-pvx', d[0]); el.appendChild(bar); }
if (bar.__h !== html) { bar.innerHTML = html; bar.__h = html; }
if (el.lastElementChild !== bar) el.appendChild(bar);
});
}
function pvlEditClear() {
PVL_SECS.forEach(function (d) {
var el = $(d[0]); if (!el) return;
el.classList.remove('pvsec', 'dragging');
var bar = el.querySelector(':scope > .pvx-bar'); if (bar) bar.parentNode.removeChild(bar);
});
pvxPrev = {};
}
function pvEditSet(on) {
pvEdit = !!on;
var vp = $('viewPlayer'); if (!vp) return;
vp.classList.toggle('pvedit', pvEdit);
document.body.classList.toggle('pvediting', pvEdit);
$('pvPanel').hidden = !pvEdit;
var b = $('pvEditBtn'); b.setAttribute('aria-pressed', String(pvEdit)); b.textContent = pvEdit ? '✔ Terminer' : '🎛 Aménager';
if (pvEdit) { pvlRender(); renderPlayer(); pvlEditDecorate(); try { window.scrollTo(0, 0); } catch (e) { /* ignoré */ } }
else { pvlEditClear(); pvlApply(true); renderPlayer(); }
}
function pvxDropIdx(col, y, skip) {
var sibs = Array.prototype.filter.call(col.children, function (c) { return c.classList.contains('pvsec') && c !== skip && !c.hidden && c.offsetParent !== null; });
for (var i = 0; i < sibs.length; i++) { var r = sibs[i].getBoundingClientRect(); if (y < r.top + r.height / 2) return sibs[i]; }
return null;
}
document.addEventListener('pointerdown', function (ev) {
var g = ev.target && ev.target.closest ? ev.target.closest('.pvx-grip') : null;
if (!g || !pvEdit) return;
var sec = g.closest('.pvsec'); if (!sec) return;
ev.preventDefault();
var r = sec.getBoundingClientRect(), ph = document.createElement('div');
ph.className = 'pvx-ph'; ph.style.height = r.height + 'px';
sec.parentNode.insertBefore(ph, sec);
pvxDrag = { el: sec, id: sec.id, ph: ph, ox: ev.clientX - r.left, oy: ev.clientY - r.top, pid: ev.pointerId, g: g };
sec.style.width = r.width + 'px'; sec.style.left = r.left + 'px'; sec.style.top = r.top + 'px';
sec.classList.add('dragging');
try { g.setPointerCapture(ev.pointerId); } catch (e) { /* ignoré */ }
});
document.addEventListener('pointermove', function (ev) {
var d = pvxDrag; if (!d || ev.pointerId !== d.pid) return;
ev.preventDefault();
d.el.style.left = (ev.clientX - d.ox) + 'px'; d.el.style.top = (ev.clientY - d.oy) + 'px';
if (ev.clientY < 70) window.scrollBy(0, -14); else if (ev.clientY > window.innerHeight - 70) window.scrollBy(0, 14);
var cols = [$('pvLeft'), $('pvRight')].filter(function (c) { return c && !c.hidden; }), best = null, bd = 1e9;
cols.forEach(function (c) { var r = c.getBoundingClientRect(), dx = ev.clientX < r.left ? r.left - ev.clientX : ev.clientX > r.right ? ev.clientX - r.right : 0, dy = ev.clientY < r.top ? r.top - ev.clientY : ev.clientY > r.bottom ? ev.clientY - r.bottom : 0, dd = dx * 3 + dy; if (dd < bd) { bd = dd; best = c; } });
if (!best) return;
var nx = pvxDropIdx(best, ev.clientY, d.el);
if (nx) { if (d.ph.nextSibling !== nx || d.ph.parentNode !== best) best.insertBefore(d.ph, nx); }
else if (d.ph.parentNode !== best || d.ph.nextElementSibling) best.appendChild(d.ph);
}, { passive: false });
function pvxEnd(ev, cancel) {
var d = pvxDrag; if (!d || (ev && ev.pointerId !== d.pid)) return;
pvxDrag = null;
var col = d.ph.parentNode, id = d.id;
var nxEl = d.ph.nextElementSibling; while (nxEl && !nxEl.classList.contains('pvsec')) nxEl = nxEl.nextElementSibling;
var nextId = nxEl && nxEl !== d.el ? nxEl.id : '';
d.el.classList.remove('dragging'); d.el.style.width = d.el.style.left = d.el.style.top = '';
if (d.ph.parentNode) d.ph.parentNode.removeChild(d.ph);
try { d.g.releasePointerCapture(d.pid); } catch (e) { /* ignoré */ }
if (cancel || !col) { pvlApply(false); return; }
var side = col.id === 'pvRight' ? 'r' : 'l', ord = PVL.order.filter(function (k) { return k !== id; });
PVL.col[id] = side;
var at = nextId ? ord.indexOf(nextId) : -1;
if (at < 0) { var last = -1; ord.forEach(function (k, i) { if (PVL.col[k] === side) last = i; }); at = last + 1; if (at <= 0 && last < 0) at = ord.length; }
ord.splice(at, 0, id); PVL.order = ord;
pvlSave(); pvlApply(false); pvlEditDecorate();
}
document.addEventListener('pointerup', function (ev) { pvxEnd(ev, false); });
document.addEventListener('pointercancel', function (ev) { pvxEnd(ev, true); });
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('#pvEditBtn,#pvSndBtn,#pvSndTop') : null;
if (!b) return;
if (b.id === 'pvEditBtn') { pvEditSet(!pvEdit); return; }
pvSndOpen(!$('pvSndPop').classList.contains('open'));
});
document.addEventListener('click', function (ev) {
var pop = $('pvSndPop'); if (!pop || !pop.classList.contains('open')) return;
if (ev.target.closest && ev.target.closest('#pvSndPop,#pvSndBtn,#pvSndTop,#sndMini')) return;
pvSndOpen(false);
});
function pvNavSync() { var b = $('pvEditBtn'); if (b) b.hidden = !!$('pvMain').hidden; }
(function () { var rp0 = renderPlayer; renderPlayer = function () { rp0(); pvNavSync(); if (pvEdit) pvlEditDecorate(); evCheck(); }; })();

var PVT_LS = 'tylchronicle-pvtab165', PVT_IDS = ['jouer', 'fiche', 'sorts', 'histoire'];
var PVT_LBL = { jouer: 'Jouer', fiche: 'Ma fiche', sorts: 'Sorts & objets', histoire: 'Histoire' };
var PVT_DEF = { pvTrack: 'jouer', pvActions: 'jouer', pvEditBox: 'fiche', pvShId: 'fiche', pvShAb: 'fiche', pvShLg: 'fiche', pvShPe: 'fiche', pvShEq: 'fiche', pvShBio: 'fiche', pvShMg: 'fiche', pvSpellBox: 'sorts', pvMiBox: 'sorts', pvDiceBox: 'histoire', pvStoryBox: 'histoire', pvMapBox: 'histoire', pvNotesBox: 'histoire' };
var PVT_SUB = [['id', 'Identité et combat', ['pvEditBox', 'pvShId', 'pvShAb']], ['lg', 'Maîtrises et langues', ['pvShLg']], ['pe', 'Personnalité', ['pvShPe']], ['eq', 'Équipement', ['pvShEq']], ['bio', 'Apparence et histoire', ['pvShBio']], ['mg', 'Magie', ['pvShMg']]];
var pvt = { t: 'jouer', f: 'id', o: 0 }, pvtMoreOpen = false, pvtTrkOpen = false, pvtSubSig = '', pvtSubLast = '';
(function () {
var o = null;
try { o = JSON.parse(localStorage.getItem(PVT_LS) || 'null'); } catch (e) { o = null; }
if (!o || typeof o !== 'object') return;
if (PVT_IDS.indexOf(o.t) >= 0) pvt.t = o.t;
if (PVT_SUB.some(function (x) { return x[0] === o.f; })) pvt.f = o.f;
pvt.o = o.o === 1 ? 1 : 0;
})();
function pvtSave() { try { localStorage.setItem(PVT_LS, JSON.stringify(pvt)); } catch (e) { /* stockage indisponible */ } }
function pvtTabOf(id) { var t = PVL.tab && PVL.tab[id]; return PVT_IDS && PVT_IDS.indexOf(t) >= 0 ? t : (PVT_DEF && PVT_DEF[id]) || 'histoire'; }
function pvtSubOf(id) { if (!PVT_SUB) return ''; for (var i = 0; i < PVT_SUB.length; i++) if (PVT_SUB[i][2].indexOf(id) >= 0) return PVT_SUB[i][0]; return ''; }
function pvTabsOn() { var m = $('pvMain'); return !!PVT_DEF && !PVL.flat && !pvEdit && !!m && !m.hidden; }
function pvtShown(id) { var el = $(id); return !!el && !el.hidden && !PVL.hide[id]; }
function pvtNoMem(id) { if (!pvTabsOn()) return false; var t = pvtTabOf(id); return t === 'fiche' || t === 'sorts'; }
function pvtSceneOn(c) {
if (!c || simple()) return false;
if (!PVT_DEF || PVL.flat || (S.activeId && byId(S.activeId))) return true;
if (winKey()) return true;
return mapOn() && !!c.p;
}
function pvtActWrap(a, c) {
if (!c || pvEdit || !pvtSceneOn(c)) return a;
return '<details class="pvmore" id="pvMore"' + (pvtMoreOpen ? ' open' : '') + '><summary><span class="pvmore-h"><span class="pvmore-t">Autre action…</span><span class="pvmore-s">Liste détaillée des attaques et actions, action bonus, réaction, action supplémentaire, texte libre, familier</span></span></summary><div class="pvmore-b">' + a + '</div></details>';
}
function pvtSelHTML(id, lbl) {
return '<label class="pvx-tab"><span>Onglet</span><select data-pltab="' + esc(id) + '" aria-label="Onglet du bloc ' + esc(lbl) + '">' + PVT_IDS.map(function (t) { return '<option value="' + t + '"' + (pvtTabOf(id) === t ? ' selected' : '') + '>' + esc(PVT_LBL[t]) + '</option>'; }).join('') + '</select></label>';
}
function pvtH() {
var vp = $('viewPlayer'), pb = $('pbar'), tb = $('pvTabs'), h1 = 0, h2 = 0;
if (!vp) return;
try {
if (pb && !pb.hidden && getComputedStyle(pb).position === 'sticky') h1 = pb.offsetHeight;
if (tb && !tb.hidden && getComputedStyle(tb).position === 'sticky') h2 = tb.offsetHeight + 8;
} catch (e) { /* ignoré */ }
if (vp.__h1 !== h1) { vp.__h1 = h1; vp.style.setProperty('--pbarH', h1 + 'px'); }
if (vp.__h2 !== h2) { vp.__h2 = h2; vp.style.setProperty('--pvtH', h2 + 'px'); }
}
function pvtIdle(show, c) {
var el = $('pvIdle');
if (!el) return;
el.hidden = !show;
if (!show) return;
var cj = !c && canJoin();
var t = c ? 'Le combat n\'a pas encore commencé' : S.won ? 'Combat terminé' : cj ? 'Hors combat' : 'Pas de combat en cours';
var p = c ? 'Tu es dans le combat (initiative ' + c.init + '). Rien ne se passe tant que le MJ n\'a pas lancé le premier tour : tes boutons d\'action apparaîtront ici.' :
(S.won ? 'Bravo ! Profite du calme pour souffler, te soigner et préparer la suite.' : 'Profite du calme : repos, fiche, sorts.') + (cj ? ' Quand le MJ ouvre un combat, rejoins-le avec le bouton « Rejoindre le combat » plus bas.' : ' Cette page passe toute seule en mode combat quand le MJ lance le combat.');
var rest = pvtShown('pvTrack') && !!document.querySelector('#pvTrack [data-tk="rest"]');
var h = '<h2>' + esc(t) + '</h2><p class="muted">' + esc(p) + '</p><div class="btnrow">' + (rest ? '<button type="button" class="btn" data-pvgo="rest">😴 Repos court ou long</button>' : '') +
'<button type="button" class="btn" data-pvgo="fiche">📜 Ma fiche</button><button type="button" class="btn" data-pvgo="sorts">✨ Sorts &amp; objets</button></div>';
if (el.__h !== h) { el.__h = h; el.innerHTML = h; }
}
function pvtSubSync(on) {
var bar = $('pvFTabs');
if (!bar) return;
var vis = PVT_SUB.filter(function (x) { return x[2].some(function (id) { return pvtShown(id) && pvtTabOf(id) === 'fiche'; }); });
if (vis.length && !vis.some(function (x) { return x[0] === pvt.f; })) pvt.f = vis[0][0];
var many = vis.length > 1;
bar.hidden = !on || !many;
var sig = vis.map(function (x) { return x[0]; }).join(',');
if (sig !== pvtSubSig) { pvtSubSig = sig; bar.innerHTML = vis.map(function (x) { return '<button type="button" role="tab" id="pvSub-' + x[0] + '" data-pvsub="' + x[0] + '" aria-controls="pvMain">' + esc(x[1]) + '</button>'; }).join(''); }
Array.prototype.forEach.call(bar.children, function (b) { var sel = b.getAttribute('data-pvsub') === pvt.f; b.setAttribute('aria-selected', sel ? 'true' : 'false'); b.tabIndex = sel ? 0 : -1; if (sel && pvtSubLast !== pvt.f && !bar.hidden && bar.scrollWidth > bar.clientWidth + 2) { try { var want = Math.max(0, Math.round(b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2)); if (Math.abs(bar.scrollLeft - want) > 4) bar.scrollLeft = want; } catch (er) { /* ignoré */ } } });
pvtSubLast = bar.clientWidth > 0 ? pvt.f : '';
PVL_SECS.forEach(function (d) {
var el = $(d[0]), sb = pvtSubOf(d[0]);
if (el) el.classList.toggle('pvsub-off', on && many && !!sb && pvtTabOf(d[0]) === 'fiche' && sb !== pvt.f);
});
}
function pvtTrk(fold) {
var h = $('pvTrack');
if (!h || !PVT_DEF) return;
var s = h.querySelector(':scope > .pvtsum');
fold = !!fold && !h.hidden && pvtTabOf('pvTrack') === 'jouer';
h.classList.toggle('pvt-fold', fold); h.classList.toggle('pvt-open', fold && pvtTrkOpen);
if (!fold) { if (s) h.removeChild(s); return; }
var parts = Array.prototype.map.call(h.querySelectorAll('.tkl'), function (r) {
var hd = r.querySelector('[data-tk="hd"]');
if (hd) return hd.textContent.replace(/\s*·\s*/, ' ').trim();
var nm = ((r.querySelector('.tkn') || {}).textContent || '').trim(), mm = /(\d+)\s*\/\s*(\d+)/.exec(r.textContent.replace(nm, ''));
nm = nm.replace(/\s+niv\..*$/i, '');
return mm ? nm + ' ' + mm[1] + '/' + mm[2] : nm;
}).filter(Boolean);
var txt = parts.slice(0, 4).join(' · ') + (parts.length > 4 ? ' …' : '');
if (!s) {
s = document.createElement('button'); s.type = 'button'; s.className = 'pvtsum'; s.setAttribute('data-pvtrk', '1');
s.innerHTML = '<span class="pvtsum-l">🎒 Ressources</span><span class="pvtsum-v"></span>';
h.insertBefore(s, h.firstChild);
}
s.setAttribute('aria-expanded', pvtTrkOpen ? 'true' : 'false');
var v = s.querySelector('.pvtsum-v');
if (v.textContent !== txt) v.textContent = txt;
}
function pvtSync() {
if (!PVT_DEF || role !== 'joueur') return;
var vp = $('viewPlayer'), m = $('pvMain'), bar = $('pvTabs');
if (!vp || !m || !bar) return;
var on = pvTabsOn(), c = myC(), act = byId(S.activeId), fight = !!act, myTurn = !!(c && act && (act.id === c.id || act.owner === c.id));
vp.classList.toggle('pvtabs', on);
if (vp.getAttribute('data-pvtab-on') !== pvt.t) vp.setAttribute('data-pvtab-on', pvt.t);
vp.classList.toggle('pv-fight', fight); vp.classList.toggle('pv-noc', !c);
bar.hidden = !on;
Array.prototype.forEach.call(bar.querySelectorAll('[data-pvtab]'), function (b) { var sel = b.getAttribute('data-pvtab') === pvt.t; b.setAttribute('aria-selected', sel ? 'true' : 'false'); b.tabIndex = sel ? 0 : -1; });
if (on) { m.setAttribute('role', 'tabpanel'); m.setAttribute('aria-labelledby', 'pvTab-' + pvt.t); } else { m.removeAttribute('role'); m.removeAttribute('aria-labelledby'); }
Array.prototype.forEach.call(bar.querySelectorAll('.pvtb,.pvtbs'), function (x) { x.hidden = !myTurn; });
PVL_SECS.forEach(function (d) { var el = $(d[0]), t = pvtTabOf(d[0]); if (el && el.getAttribute('data-pvt') !== t) el.setAttribute('data-pvt', t); });
var tt = $('pvTurnTop'), src = m.querySelector('#pvStatusR > .turnbanner'), showT = !pvEdit && !m.hidden && !!src && (fight || !!PVL.flat);
if (tt) {
tt.hidden = !showT;
if (showT) {
var cls = 'turnbanner' + (myTurn ? ' me' : ''), go = on && pvt.t !== 'jouer', key = src.textContent + '|' + go;
if (tt.className !== cls) tt.className = cls;
if (tt.__k !== key) {
tt.__k = key; tt.textContent = src.textContent;
if (go) { var g = document.createElement('button'); g.type = 'button'; g.className = 'pvtt-go'; g.setAttribute('data-pvgo', 'jouer'); g.textContent = 'Jouer ›'; tt.appendChild(g); }
}
}
}
pvtIdle(on && !fight, c);
pvtSubSync(on);
pvtTrk(on && fight);
var same = function (a, b) { return pvtShown(a) && pvtShown(b) && pvtTabOf(a) === pvtTabOf(b) && pvtSubOf(a) === pvtSubOf(b); };
vp.classList.toggle('pvdd-id', on && same('pvEditBox', 'pvShId'));
vp.classList.toggle('pvdd-ab', on && same('pvEditBox', 'pvShAb'));
vp.classList.toggle('pvdd-eq', on && pvtShown('pvEditBox') && pvtShown('pvShEq'));
vp.classList.toggle('pvdd-sl', on && pvtShown('pvTrack') && pvtShown('pvShMg'));
if (on && (pvt.t === 'fiche' || pvt.t === 'sorts')) PVL_SECS.forEach(function (d) {
var el = $(d[0]);
if (!el || el.tagName !== 'DETAILS' || el.open || el.hidden || el.classList.contains('pvsub-off') || pvtTabOf(d[0]) !== pvt.t) return;
el.open = true;
});
pvtH();
}
function pvtGo(t, keep) {
if (PVT_IDS.indexOf(t) < 0) return;
var ch = pvt.t !== t;
pvt.t = t; pvtSave(); pvtSync();
if (ch && !keep) { try { window.scrollTo(0, 0); } catch (e) { /* ignoré */ } }
}
function pvtGoSec(id) {
if (!pvTabsOn()) return;
var sb = pvtSubOf(id);
if (sb && pvtTabOf(id) === 'fiche') pvt.f = sb;
pvtGo(pvtTabOf(id), true);
}
(function () { var rp1 = renderPlayer; renderPlayer = function () { rp1(); pvtSync(); }; })();
(function () { var rt0 = renderPvTrack; renderPvTrack = function () { rt0(); if (role === 'joueur') pvtTrk(pvTabsOn() && !!byId(S.activeId)); }; })();
document.addEventListener('click', function (ev) {
var t = ev.target && ev.target.closest ? ev.target.closest('[data-pvtab],[data-pvsub],[data-pvgo],[data-pvtrk]') : null;
if (!t || role !== 'joueur') return;
if (t.hasAttribute('data-pvtab')) { pvtGo(t.getAttribute('data-pvtab')); return; }
if (t.hasAttribute('data-pvsub')) { pvt.f = t.getAttribute('data-pvsub'); pvtSave(); pvtSync(); return; }
if (t.hasAttribute('data-pvtrk')) { pvtTrkOpen = !pvtTrkOpen; pvtSync(); return; }
var g = t.getAttribute('data-pvgo');
if (g === 'rest' || g === 'trk') {
pvtTrkOpen = true;
if (pvTabsOn()) pvtGo(pvtTabOf('pvTrack'), true); else pvtSync();
var tg = g === 'rest' ? document.querySelector('#pvTrack [data-tk="rest"]') : $('pvTrack'), box = $('pvTrack');
if (box) { box.classList.remove('pvflash'); void box.offsetWidth; box.classList.add('pvflash'); }
try { if (tg) { tg.scrollIntoView({ block: 'center' }); if (tg.focus && g === 'rest') tg.focus({ preventScroll: true }); } } catch (e) { /* ignoré */ }
return;
}
pvtGo(g);
});
$('viewPlayer').addEventListener('click', function (ev) {
var sm = ev.target && ev.target.closest ? ev.target.closest('summary') : null, d = sm && sm.parentNode;
if (d && d.tagName === 'DETAILS' && d.id && pvtNoMem(d.id) && PVL_SECS.some(function (x) { return x[0] === d.id; })) ev.preventDefault();
}, true);
$('viewPlayer').addEventListener('toggle', function (e) {
var d = e.target;
if (!d || !d.id) return;
if (d.id === 'pvOrd') { var o = d.open ? 1 : 0; if (pvt.o !== o) { pvt.o = o; pvtSave(); } }
else if (d.id === 'pvMore') pvtMoreOpen = d.open;
}, true);
document.addEventListener('keydown', function (ev) {
var t = ev.target;
if (!t || !t.hasAttribute || !(t.hasAttribute('data-pvtab') || t.hasAttribute('data-pvsub'))) return;
var list = Array.prototype.slice.call(t.parentNode.querySelectorAll('[role="tab"]')), i = list.indexOf(t), n = list.length, j = -1;
if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') j = (i + 1) % n;
else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') j = (i - 1 + n) % n;
else if (ev.key === 'Home') j = 0;
else if (ev.key === 'End') j = n - 1;
if (j < 0 || i < 0) return;
ev.preventDefault();
var k = list[j].getAttribute('data-pvtab') || list[j].getAttribute('data-pvsub');
if (list[j].hasAttribute('data-pvtab')) pvtGo(k, true); else { pvt.f = k; pvtSave(); pvtSync(); }
var nb = t.parentNode.querySelector('[data-pvtab="' + k + '"],[data-pvsub="' + k + '"]');
if (nb) nb.focus();
});
document.addEventListener('change', function (ev) {
var sl = ev.target;
if (!sl || !sl.hasAttribute || !sl.hasAttribute('data-pltab')) return;
var id = sl.getAttribute('data-pltab'), v = sl.value;
if (!PVL_SECS.some(function (d) { return d[0] === id; }) || PVT_IDS.indexOf(v) < 0) return;
if (!PVL.tab || typeof PVL.tab !== 'object') PVL.tab = {};
if (v === PVT_DEF[id]) delete PVL.tab[id]; else PVL.tab[id] = v;
pvlSave(); pvlApply(false); if (pvEdit) pvlEditDecorate();
});
(function () {
var mn = $('pvMenu');
if (!mn) return;
document.addEventListener('click', function (ev) {
if (!mn.open) return;
if (!mn.contains(ev.target)) { mn.open = false; return; }
if (ev.target.closest && ev.target.closest('.pvmenu-b button')) mn.open = false;
});
document.addEventListener('keydown', function (ev) {
if (ev.key === 'Escape' && mn.open) { mn.open = false; try { mn.querySelector('summary').focus(); } catch (e) { /* ignoré */ } }
});
})();
window.addEventListener('resize', function () { if (role === 'joueur') pvtH(); });
(function () {
var ps = $('psync');
if (!ps || typeof MutationObserver === 'undefined') return;
function chk() { var t = ps.textContent || '', w = t !== 'Partagé et sauvegardé' && t !== 'Chargement…' && t !== ''; ps.classList.toggle('warn', w); ps.title = t; }
try { new MutationObserver(chk).observe(ps, { childList: true, characterData: true, subtree: true }); } catch (e) { /* ignoré */ }
chk();
})();
function buildPlayerUI() {
$('pvdice').innerHTML = [4, 6, 8, 10, 12, 20, 100].map(function (s) { return '<button type="button" class="btn sm" data-pd="' + s + '">d' + s + '</button>'; }).join('');
$('pvscl').innerHTML = '<option value="">Toutes</option>' + CLK.map(function (k) { return '<option value="' + k + '">' + CLS[k] + '</option>'; }).join('');
$('pvscl').addEventListener('change', function () { pv.scl = $('pvscl').value; renderPvSpells(); });
$('pvslv').innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" class="chip" data-plv="' + n + '" aria-pressed="false">' + (n === 0 ? 'Tours' : 'Niv. ' + n) + '</button>'; }).join('');
$('pvslot').innerHTML = '<option value="0">Niveau du sort</option>' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<option value="' + n + '">Niveau ' + n + '</option>'; }).join('');
$('viewPlayer').addEventListener('click', function (e) {
if (scOnClick(e)) return;
pvOnClick(e);
var dd = e.target.closest('[data-pd]');
if (dd) { pvDice(int(dd.dataset.pd, 20)); return; }
var lv = e.target.closest('[data-plv]');
if (lv) {
var n = int(lv.dataset.plv, 0), i = pv.slv.indexOf(n);
if (i >= 0) pv.slv.splice(i, 1); else pv.slv.push(n);
Array.prototype.forEach.call($('pvslv').children, function (ch) { var on = pv.slv.indexOf(int(ch.dataset.plv, 0)) >= 0; ch.classList.toggle('on', on); ch.setAttribute('aria-pressed', on ? 'true' : 'false'); });
renderPvSpells(); return;
}
var zb = e.target.closest('[data-pzoom]'), zf = !zb && e.target.closest('.pc-face');
if (zb || zf) { var zc = (zb || zf).closest('.pcard'); if (zc) { pzOpen(int(zc.dataset.ix, -1), zc.classList.contains('own')); return; } }
var fl = e.target.closest('[data-pflip]');
if (fl) { pzFlip(int(fl.dataset.pflip, -1)); return; }
var sp = e.target.closest('[data-psp]');
if (sp) { var r = null; for (var j = 0; j < SP.length; j++) if (SP[j].ix === int(sp.dataset.psp, -1)) r = SP[j]; if (r) pvCast(r); return; }
if (e.target.id === 'pvsaybtn') {
var t = $('pvsay').value.trim(), c = myC(), en = myEntry();
if (t && en) { sendAction({ t: 'say', actor: c ? c.id : '', who: en.name, text: ': ' + t }); $('pvsay').value = ''; }
}
});
$('viewPlayer').addEventListener('change', function (e) { if (e.target.id === 'pvtgt') pv.tgt = e.target.value; });
function psm(e) {
var k = e.target.dataset && e.target.dataset.psm;
if (!k) return;
if (e.target.type === 'checkbox') pvSum[k] = e.target.checked;
else if (k === 'cid') { var rb = bMap[e.target.value]; pvSum.cid = e.target.value; if (rb) { pvSum.n = rb.n; pvSum.ac = String(rb.c); pvSum.hp = String(rb.h); } if (e.type === 'change') renderPlayer(); }
else pvSum[k] = e.target.value;
}
$('viewPlayer').addEventListener('input', function (ev) { if (ev.target && ev.target.hasAttribute && ev.target.hasAttribute('data-pecot')) pv.ecoTxt = ev.target.value; });
$('viewPlayer').addEventListener('input', psm);
$('viewPlayer').addEventListener('change', psm);
$('viewPlayer').addEventListener('toggle', function (e) { if (e.target.id === 'pvsum') pvSum.open = e.target.open; }, true);
$('viewPlayer').addEventListener('toggle', function (e) { var el = e.target, id = el && el.id; if (pvEdit || !id || el.tagName !== 'DETAILS' || pvtNoMem(id) || !PVL_SECS.some(function (x) { return x[0] === id && x[3]; })) return; if (!!PVL.open[id] === el.open) return; if (el.open) PVL.open[id] = 1; else delete PVL.open[id]; pvlSave(); }, true);
buildPvEdit();
$('pvsq').addEventListener('input', renderPvSpells);
$('pvsmine').addEventListener('change', renderPvSpells);
$('pchange').addEventListener('click', function () { pv.pid = ''; try { localStorage.removeItem(PC_LS); } catch (e) { /* ignoré */ } renderPlayer(); });
$('plist').addEventListener('change', plAsgEvent); $('plist').addEventListener('click', plAsgEvent);
$('toPlayer').addEventListener('click', function () { setRole('joueur'); });
$('toMJ').addEventListener('click', function () { setRole('mj'); });
}

var fxCtx = { src: '', fin: '', crit: false };
function applyDelta(t, n, heal, text) {
var dsn = '';
mutate(function () {
if (heal) { var was = t.hp <= 0; t.hp = Math.min(t.max, t.hp + n); if (was && t.hp > 0) t.ds = { s: 0, f: 0 }; }
else dsn = takeDmg(t, n, !!fxCtx.crit);
setFx(heal ? 'heal' : t.hp <= 0 ? 'ko' : fxCtx.crit ? 'crit' : 'hit', fxCtx.src, t.id, n, fxCtx.fin);
}, function () { return text + ' → ' + t.name + (heal ? ' +' : ' −') + n + ' PV (' + t.hp + '/' + t.max + ')' + (t.hp <= 0 && !heal ? ', tombe à 0' : '') + (heal ? '' : dsn); });
}
function procAction(a) {
var c0 = byId(a.actor);
return withFloor(c0 ? (c0.fl | 0) : FL, function () { return procAction0(a); });
}
/* Audit E2 : une action n'est appliquée que si son acteur appartient à l'expéditrice (a.from, imposé par le serveur
   et le shim : uid authentifié). Joueuse : son personnage attribué (assign.pid), ou un compagnon / une invocation qui
   en dépend (owner), reconnu par libId uniquement (M1 : jamais par le nom). MJ (a.from = son propre uid) : tout. Actions sans acteur : seulement « say » d'une joueuse attribuée. */
function actOwnPid(a) { var as = a && a.from ? asgOf(String(a.from)) : null; return as && as.pid ? String(as.pid) : ''; }
function actIsMine(c, pid) {
var n = 0;
while (c && n++ < 8) {
if (c.kind === 'pj' && c.libId && c.libId === pid) return true;
c = c.owner && c.owner !== c.id ? byId(c.owner) : null;
}
return false;
}
function actAllowed(a) {
if (!a || typeof a !== 'object') return false;
if (simple() && window.tylCS.forbidden(a.t) && !(isOwner === true && myViewer && String(a.from || '') === myViewer)) return false;
if (isOwner === true && myViewer && String(a.from || '') === myViewer) return true;
var pid = actOwnPid(a);
if (!pid) return false;
if (a.t === 'join' || a.t === 'mih') return String(a.pid || '') === pid;
if (a.t === 'atq' || a.t === 'dgt' || a.t === 'sorz') return !!window.tylCoups && actIsMine(byId(a.actor), pid) && !window.tylCoups.check(a, byId(a.actor), S);
if (!a.actor) return a.t === 'say';
if (!actIsMine(byId(a.actor), pid)) return false;
if (a.t === 'hp' || a.t === 'roll' || a.t === 'eco') return !!window.tylPJ && !window.tylPJ.check(a, byId(a.actor), S);
return true;
}
/* page de combat joueuse (combat-joueuse.js) : actions hp / roll / eco, revalidées ici avant tout effet */
function csPjAct(a, c) {
var P = window.tylPJ, why = P ? P.check(a, c, S) : 'module absent';
if (why) { logLine('Action refusée (' + a.t + ' : ' + why + ')'); return; }
if (a.t === 'roll' && !P.take(a.from)) { logLine('Jet ignoré : trop de jets de la même joueuse (5 par 10 s)'); return; }
var why2 = P.apply(a, c, { mutate: mutate, logLine: logLine, ecoOf: ecoOf, quiet: csQuiet, conc: concHit, critMin: critMin });
if (why2) logLine('Action refusée (' + a.t + ' : ' + why2 + ')');
}
/* attaques des joueuses en Simplifié (combat-coups.js) : ce fichier ne fait que lui prêter les règles d'ici */
var coupsDebit = null;
function coupsSort(e, r, fn) { var sv = cast; cast = castFor(e, spellAb(r, e)); try { return fn(); } finally { cast = sv; } }
/* l'arme d'un PJ telle que la nouvelle vue la propose (même lecture que nv-donnees) : le message ne donne que son numéro */
function coupsArme(c, i) {
var raw = atksRaw(c), e = libFor(c), m = null, x;
if (!raw.length) {
x = e && e.x && Array.isArray(e.x.atk) ? e.x.atk[i] : null;
return x ? { nom: String(x.n || 'Arme'), bonus: int(x.b, 0), parts: parseDmg(String(x.d || '') + ' ' + String(x.t || '')), mel: true } : null;
}
x = raw[i];
if (!x) return null;
try { m = arModel(c, i, {}); } catch (err) { m = null; }
return { nom: x.n, bonus: m ? m.bonus : x.b, parts: (m ? m.parts : x.dmg) || [], mel: m ? m.mel !== false : true };
}
function coupsUsage(e) {
var u = tkOK(e) ? tkUse(e) : null, o = {}, k, m;
if (!u) return o;
for (k in u.sl) if (int(u.sl[k], 0)) o['s' + k] = int(u.sl[k], 0);
if (u.pa) o.p = int(u.pa, 0);
for (k in u.rs) {
if ((m = /^sp:(.*)$/.exec(k))) o['i' + m[1]] = int(u.rs[k], 0);
else if ((m = /^Arcanum(\d)$/.exec(k))) o['a' + m[1]] = int(u.rs[k], 0);
}
return o;
}
/* « Refuser » : le MJ remet sur la fiche l'emplacement payé par ce lancement */
function coupsRendre(c, k, conc) {
var e = libFor(c);
if (!e || !tkOK(e)) return false;
tkW(e, function (u) {
var m = /^(s|a|i|p)(.*)$/.exec(k), cle;
function moins(o, x) { if (int(o[x], 0) > 0) o[x] = int(o[x], 0) - 1; }
if (!m) return;
if (m[1] === 'p') u.pa = Math.max(0, u.pa - 1);
else if (m[1] === 's') moins(u.sl, m[2]);
else { cle = m[1] === 'a' ? 'Arcanum' + m[2] : 'sp:' + m[2]; moins(u.rs, cle); }
if (conc && u.conc === conc) u.conc = '';
});
return true;
}
/* une demande « À valider » (arrivée ou tranchée) : l'annulation générale ne remonte pas au-delà, sinon elle rendrait PV et carnet à moitié */
function coupsFige() { undoStack = []; redoStack = []; mutSeq++; render(); }
function coupsH() {
return { S: function () { return S; }, byId: byId, mutate: mutate, mutateFin: function (fn) { fn(); render(); save(); }, logLine: logLine, takeDmg: takeDmg, acNow: acNow, condHas: condHas, zSave: zSave, bMap: bMap,
extraAtk: extraAtk, critMin: critMin, ecoOf: ecoOf, spell: spByEn, spellKind: spellKind, libFor: libFor, connait: function (c, r) { var e = libFor(c); return !!(e && spHas(e, r)); },
incapable: function (c) { return condHas(c, INCAP); }, arme: coupsArme,
cast: function (e, r) { return castFor(e, spellAb(r, e)); }, parts: function (e, r, niv) { return coupsSort(e, r, function () { return spellParts(r, niv); }); },
niveau: function (e) { return castFor(e, '').lvl; }, usage: coupsUsage, conc: function (e) { return tkOK(e) ? tkUse(e).conc : ''; },
pacte: function (e) { var s = tkOK(e) ? tkSlots(e) : null; return s && s.pact ? s.pact.lvl : 0; },
gratuit: function (e, r) { var g; if (!tkOK(e)) return true; g = spGrant(e, r); return !!(g && g.max != null && g.max === 0); },
rendre: coupsRendre, fige: coupsFige, d20: function () { return dr(20); }, nat1: snNat1, setFx: function (k, src, dst, n) { setFx(k, src, dst, n, ''); } };
}
function coupsVoir() {
if (role !== 'joueur' && window.tylCoups && simple()) try { window.tylCoups.observe(coupsH()); } catch (err) { /* fiches pas encore chargées */ }
}
function coupsAct(a, c, essai) {
if (!c || !window.tylCoups) return;
if (!essai) {
if (!coupsDebit) coupsDebit = window.tylPJ.makeLimiter(20, 10000);
if (!coupsDebit.take(a.from, Date.now())) { logLine('Attaque ignorée : trop d\'envois de la même joueuse'); return; }
}
/* la dépense de l'emplacement peut arriver après le message : on patiente un peu */
var n = essai || 0;
if (window.tylCoups.apply(a, c, coupsH(), n >= 8) === 'attend') setTimeout(function () { var c2 = byId(a.actor); if (c2) coupsAct(a, c2, n + 1); }, 800);
}
function coupsDecide(id, oui) {
if (role === 'joueur' || !window.tylCoups || !window.tylCoups.decide(String(id), oui, coupsH())) return;
uxToast(oui ? 'Attaque appliquée' : 'Attaque refusée');
}
function coupsAnnule(id) {
var won0 = !!S.won;
if (!window.tylCoups || !window.tylCoups.annule(String(id), coupsH())) return;
if (won0 && !S.won && window.tylPV) window.tylPV.restart(S, true);
uxToast('↶ Attaque annulée');
}
function procAction0(a) {
if (!actAllowed(a)) { logLine(simple() && window.tylCS.forbidden(a.t) ? 'Action refusée en mode Simplifié (' + a.t + ')' : (a.t === 'hp' || a.t === 'roll' || a.t === 'eco') ? 'Action refusée (' + a.t + ' hors des règles du mode Simplifié)' : 'Action refusée (personnage non attribué à l\'expéditrice)'); return; }
var c = byId(a.actor), t = a.tgt ? byId(a.tgt) : null;
fxCap = '';
if (a.t === 'mih') { migFromAct(a); return; }
if (a.t === 'oaskip') { if (c) mutate(function () { S.oa = oaList().filter(function (o) { return !(o.id === a.id && o.h === c.id); }); }, null); return; }
if (a.t === 'join') {
var e = libById(a.pid);
if (!e) return;
for (var i = 0; i < S.combatants.length; i++) { var x = S.combatants[i]; if (x.kind === 'pj' && (x.libId === e.id || x.base === e.name)) return; }
var cc = makeC(entryToO(e), 'pj', int(a.init, 0), e.name, e.name);
var pcj = petC(e, cc);
mutate(function () { S.combatants.push(cc); if (pcj) S.combatants.push(pcj); }, e.name + ' rejoint le combat (initiative ' + cc.init + ')' + (pcj ? ', avec ' + pcj.name : ''));
return;
}
if (a.t === 'hp' || a.t === 'roll' || a.t === 'eco') { csPjAct(a, c); return; }
if (a.t === 'atq' || a.t === 'dgt' || a.t === 'sorz') { coupsAct(a, c); return; }
if (!c && a.t !== 'say') return;
if (a.t === 'prop') { propAction(c, a); return; }
if (a.t === 'move' && !S.activeId && int(a.free, 0)) {
if (!mapOn() || !c || !c.p || !Array.isArray(a.to)) return;
if (c.hp <= 0 || condHas(c, ZERO_SPD)) { logLine(c.name + ' ne peut pas se déplacer dans cet état.'); return; }
var xt = [int(a.to[0], -1), int(a.to[1], -1)], Xx = moveCtx(c), kx = xt[0] + ',' + xt[1], Ax = xt[0] < 0 || xt[1] < 0 || xt[0] >= S.map.w || xt[1] >= S.map.h || Xx.occ[kx] ? null : astar(c, xt, Xx);
if (!Ax) { logLine(c.name + ' : déplacement impossible (obstacle, case occupée ou inaccessible)'); return; }
mutate(function () { c.p = xt; fxCap = ''; setFx('move', c.id, '', 0, ''); propStep(c); }, null);
return;
}
if (a.t === 'move') {
if (!mapOn() || !c) return;
if (S.activeId !== c.id) { logLine(c.name + ' ne peut pas se déplacer : ce n\'est pas son tour'); return; }
if (c.md) { logLine(c.name + ' a déjà terminé son déplacement ce tour'); return; }
var dn = int(a.done, 0) ? 1 : 0;
if (!Array.isArray(a.to)) { mutate(function () { c.md = 1; }, c.name + ' ne se déplace pas (déplacement terminé)'); return; }
if (!c.p) return;
var to = [int(a.to[0], -1), int(a.to[1], -1)], Xr = moveCtx(c), tk = to[0] + ',' + to[1], Ar = to[0] < 0 || to[1] < 0 || to[0] >= S.map.w || to[1] >= S.map.h || Xr.occ[tk] ? null : astar(c, to, Xr);
if (!Ar || Ar.cost > mvLeft(c)) { logLine(c.name + ' : déplacement impossible (trop loin, obstacle ou case occupée)'); return; }
var cst = Ar.cost, wn = oppProvokers(c, Ar.path), from0 = c.p.slice();
mutate(function () { var pth0 = Ar.path; c.p = to; c.mv = int(c.mv, 0) + cst; if (dn || mvLeft(c) <= 0) c.md = 1; oaRegisterPre(c, pth0, from0); fxCap = ''; setFx('move', c.id, '', cst, ''); propStep(c); }, function () { return c.name + ' se déplace de ' + cst + ' case' + (cst > 1 ? 's' : '') + ' (reste ' + mvLeft(c) + ')' + (c.md ? ' · déplacement terminé' : '') + (wn.length ? ' · ⚠ provoque une attaque d\'opportunité de ' + wn.join(', ') : ''); });
return;
}
if (a.t === 'stand') {
if (!c || S.activeId !== c.id) return;
var er = standUp(c); if (er) logLine(er); else { setFx('stand', c.id, '', 0, ''); render(); save(); }
return;
}
if (a.t === 'dmg') {
var pa0 = c && c.pa;
if (!pa0) { if (c) logLine(c.name + ' : aucun jet de dégâts n\'est attendu'); return; }
var tt0 = byId(pa0.tgt), di0 = dmgInfo(pa0.parts, pa0.crit), tot0 = int(a.total, -1);
if (tot0 < Math.max(0, di0.n + di0.flat) || tot0 > di0.mx + di0.flat) { logLine(c.name + ' : dégâts refusés (' + tot0 + ' est impossible avec ' + di0.txt + ')'); return; }
mutate(function () { c.pa = null; c.lr = { ok: 1, txt: 'Dégâts : ' + tot0 + (tt0 ? ' sur ' + tt0.name : '') }; }, null);
if (!tt0) { logLine(c.name + ' : ' + pa0.title + ', cible introuvable'); return; }
fxCtx = { src: c.id, fin: pa0.fin || '', crit: !!pa0.crit };
snCur = { who: c.name, what: pa0.title, n20: int(pa0.nat, 0) === 20 };
fxCap = pa0.oa ? 'Attaque d\'opportunité !' : '';
applyDelta(tt0, tot0, false, c.name + ' : ' + pa0.title + (pa0.crit ? ' critique !' : ' touche') + ' [' + String(a.rollText || '').slice(0, 160) + ']' + (pa0.fin ? ' — « ' + pa0.fin + ' »' : ''));
fxCtx = { src: '', fin: '', crit: false }; snCur = null;
return;
}
if ((a.t === 'atk' || a.t === 'spell') && a.rk && c && !a.oa && (t || a.t === 'atk')) {
var whyN = tgtCheck(c, t, { cells: int(a.rng, 99), kind: a.rk });
if (whyN) { logLine(c.name + ' : ' + String(a.title || 'action') + ' refusé (' + whyN + ')'); return; }
}
if ((a.t === 'atk' || a.t === 'spell') && c && t && t.id === c.id && !a.heal && (a.t === 'atk' || a.at || a.sv || (a.parts && a.parts.length))) { logLine(c.name + ' : ' + String(a.title || 'action') + ' refusé (on ne peut pas se cibler soi-même pour se blesser)'); return; }
if ((a.t === 'atk' || (a.t === 'spell' && a.at)) && c && c.pa) { logLine(c.name + ' : résous d\'abord les dégâts de ton attaque précédente'); return; }
if (a.t === 'atk' && a.oa && c) {
var oe = oaEntry(String(a.oa));
if (!oe || oe.h !== c.id || !t || t.id !== oe.m) { logLine(c.name + ' : attaque d\'opportunité refusée (plus d\'occasion)'); return; }
if (ecoOf(c).r) { logLine(c.name + ' a déjà utilisé sa réaction : attaque d\'opportunité refusée'); return; }
mutate(function () { S.oa = oaList().filter(function (o) { return o.id !== oe.id; }); }, c.name + ' : attaque d\'opportunité sur ' + t.name + ' (réaction)');
fxCap = 'Attaque d\'opportunité !';
}
if (a.t === 'say' && a.eco === 'x' && c) {
var wx = ecoExtra(c, String(a.text || '').slice(0, 80));
if (wx) logLine(c.name + ' ' + wx + ' : action supplémentaire refusée');
return;
}
var ek = null, eo = {};
if (a.t === 'atk') { ek = a.oa ? 'r' : 'a'; eo.atk = !a.oa; }
else if (a.t === 'spell') { ek = a.k === 'b' ? 'b' : a.k === 'r' ? 'r' : 'a'; eo.spell = true; eo.lvl = int(a.lvl, 0); }
else if (a.t === 'say' && (a.eco === 'a' || a.eco === 'b' || a.eco === 'r')) ek = a.eco;
if (ek && c && S.activeId) {
var why = ecoCan(c, ek, eo);
if (why) { logLine(c.name + ' ' + why + ' : ' + String(a.title || a.text || 'action') + ' refusé'); return; }
ecoApply(c, ek, eo);
if (a.t === 'say' && /utilise l'action Foncer/.test(String(a.text || ''))) mutate(function () { c.dash = 1; }, null);
if (a.t === 'say' && /utilise l'action Se désengager/.test(String(a.text || ''))) mutate(function () { c.dg = 1; }, null);
if (a.t === 'say' && rlOn('esq') && /utilise l'action Esquive/.test(String(a.text || '')) && c.conds.indexOf('Esquive') < 0) mutate(function () { c.conds.push('Esquive'); }, null);
}
if (a.t === 'edit') {
mutate(function () {
var oldBase = c.base;
if (a.name) { c.name = String(a.name).slice(0, 60); c.base = c.name; }
c.ac = int(a.ac, c.ac); c.max = Math.max(1, int(a.max, c.max)); c.hp = Math.min(c.hp, c.max);
}, function () { return c.name + ' met à jour sa fiche (CA ' + c.ac + ', PV max ' + c.max + ')'; });
return;
}
if (a.t === 'summon') {
var rb = a.cid && bMap[a.cid] && !bMap[a.cid].custom ? bMap[a.cid] : null, lb = a.libId ? libById(String(a.libId)) : null;
summon(c, { n: String(a.name || (rb && rb.n) || (lb && lb.name) || 'Familier').slice(0, 40), ac: Math.max(0, Math.min(40, int(a.ac, rb ? rb.c : lb ? lb.ac : 10))), hp: Math.max(1, Math.min(999, int(a.hp, rb ? rb.h : lb ? lb.hp : 1))), b: rb && rb.b != null ? rb.b : lb ? lb.b : 0, cid: rb ? rb.i : '', libId: lb ? lb.id : '', atk: String(a.atk || '').slice(0, 200) }, !!a.already, false);
return;
}
if (a.t === 'rest') {
var hv = Math.max(0, Math.min(999, int(a.heal, 0)));
mutate(function () {
if (a.kind === 'long') { c.hp = c.max; c.temp = 0; c.ds = { s: 0, f: 0 }; }
else if (hv) { var was = c.hp <= 0; c.hp = Math.min(c.max, c.hp + hv); if (was && c.hp > 0) c.ds = { s: 0, f: 0 }; }
}, function () { return c.name + (a.kind === 'long' ? ' prend un repos long (PV restaurés)' : a.hd ? ' dépense un dé de vie d' + int(a.hd, 0) + ' (+' + hv + ' PV, ' + c.hp + '/' + c.max + ')' : ' prend un repos court'); });
return;
}
if (a.t === 'say') {
if (c && a.capk) { var cps0 = capsOf(c).filter(function (p) { return p.k === a.capk; })[0];
if (cps0) {
var u0c = int(c.pw && c.pw[cps0.k], 0), rd0c = int(c.pw && c.pw['@' + cps0.k], 0);
if (cps0.t === 'rc' ? (u0c > 0 || rd0c > S.round) : u0c >= cps0.max) { logLine(c.name + ' : ' + cps0.k + ' déjà utilisée (' + (cps0.t === 'rc' ? 'recharge en cours' : cps0.max + '/' + (cps0.r || 'jour')) + ') : action ignorée'); return; }
}
if (cps0) mutate(function () { c.pw = c.pw || {}; var u0 = int(c.pw[cps0.k], 0); c.pw[cps0.k] = cps0.t === 'rc' ? rcTurns(cps0.thr) : u0 + 1; if (cps0.t === 'rc') c.pw['@' + cps0.k] = S.round + rcTurns(cps0.thr); }, null); }
var shl = Math.max(0, Math.min(999, int(a.heal, 0)));
if (c && shl && a.eco === 'b') mutate(function () { var was = c.hp <= 0; c.hp = Math.min(c.max, c.hp + shl); if (was && c.hp > 0) c.ds = { s: 0, f: 0 }; }, null);
if (c) fxSay(c, String(a.text || ''));
logLine((c ? c.name : (a.who || 'Joueuse')) + ' ' + String(a.text || '').slice(0, 200) + (c && shl && a.eco === 'b' ? ' · ' + c.hp + '/' + c.max + ' PV' : ''));
return;
}
if (a.t === 'end') { if (S.activeId === c.id) stepGate(1); return; }
if (a.t === 'death') {
if (c.hp > 0) return;
if (c.ds.f >= 3) { logLine(c.name + ' est mort : pas de jet contre la mort'); return; }
if (c.ds.s >= 3) { logLine(c.name + ' est stabilisé : pas de jet contre la mort'); return; }
var n = int(a.nat, 10), msg;
mutate(function () {
if (n === 20) { c.hp = 1; c.ds = { s: 0, f: 0 }; msg = 'réussite critique, revient à 1 PV'; }
else if (n >= 10) { c.ds.s++; msg = 'réussit (' + c.ds.s + '/3)'; if (c.ds.s >= 3) msg += ' : stabilisé'; }
else { c.ds.f += n === 1 ? 2 : 1; msg = (n === 1 ? 'échec critique' : 'échoue') + ' (' + c.ds.f + '/3 échecs)' + (c.ds.f >= 3 ? ' : meurt' : ''); }
}, function () { return c.name + ', jet contre la mort ' + n + ' : ' + msg; });
return;
}
var title = String(a.title || 'Action'), parts = Array.isArray(a.parts) ? a.parts.filter(function (p) { return p && /^\d+d\d+/.test(String(p.d || '')); }) : [];
if (a.t === 'atk' || (a.t === 'spell' && a.at)) {
if (!t) { logLine(c.name + ' : ' + title + ' (' + a.rollText + ') sans cible'); return; }
var nat = int(a.nat, 1), cmin = a.t === 'atk' ? critMin(c) : 20, hit = nat >= cmin || (nat !== 1 && int(a.total, 0) >= acNow(t)), wtxt = a.why ? ' · ' + String(a.why).slice(0, 160) : '';
if (nat === 1) snNat1(c.name, title);
if (!hit) {
setFx('miss', c.id, t.id, 0, '');
mutate(function () { c.lr = { ok: 0, txt: 'Raté ! ' + title + ' : ton jet de ' + int(a.total, 0) + ' ne touche pas ' + t.name + '.' }; }, function () { return c.name + ' : ' + title + ' sur ' + t.name + ' rate (' + a.rollText + ' contre CA ' + acNow(t) + ')' + wtxt; });
return;
}
var acrit = nat !== 1 && !!a.mel && condHas(t, ['Paralysé', 'Inconscient']) && (!mapOn() || !c.p || !t.p || cheb2(c, t) <= 1), crit = nat >= cmin || acrit;
if (!parts.length) {
setFx('hit', c.id, t.id, 0, '');
mutate(function () { c.lr = { ok: 1, txt: 'Touché ! ' + title + ' touche ' + t.name + ' (aucun dégât renseigné sur la fiche).' }; }, function () { return c.name + ' : ' + title + ' touche ' + t.name + ' (' + a.rollText + ') · aucun dégât renseigné'; });
return;
}
var fin = crit ? String(a.fin || '').replace(/[\r\n]+/g, ' ').slice(0, 140) : '';
mutate(function () { c.lr = null; c.pa = cleanPA({ k: a.t === 'spell' ? 'sp' : 'atk', tgt: t.id, title: title, nat: nat, total: int(a.total, 0), crit: crit, fin: fin, oa: a.oa ? 1 : 0, parts: parts }); },
function () { return c.name + ' : ' + title + ' touche ' + t.name + ' (' + a.rollText + ' contre CA ' + acNow(t) + ')' + (crit ? ' · critique' + (acrit && nat < cmin ? ' (cible paralysée ou inconsciente au contact)' : nat >= cmin && nat < 20 ? ' (Champion : critique sur ' + cmin + '+)' : '') + ' !' : '') + wtxt + ' — en attente des dégâts'; });
return;
}
if (a.t === 'spell' && c && !a.heal && !a.at && !a.sv && !(a.parts && a.parts.length) && /^bouclier(\s*\(.*)?$/i.test(String(a.title || '').trim())) {
var ac0 = int(c.ac, 10), had = int(c.sh, 0);
mutate(function () { if (!had) { c.ac = ac0 + 5; c.sh = 5; } setFx('shield', c.id, '', 5, '+5 CA'); }, function () { return c.name + ' lance ' + String(a.title) + ' : CA ' + ac0 + (had ? ' (déjà protégé·e)' : ' → ' + c.ac) + ' jusqu\'au début de son prochain tour'; });
return;
}
if (a.t === 'spell') {
var tg = t || (a.heal ? c : null);
if (a.heal) {
var rh = rollParts(parts, false, false);
if (!tg) { setFx('cast', c.id, '', 0, ''); logLine(c.name + ' lance ' + title); return; }
fxCtx = { src: c.id, fin: '', crit: false };
applyDelta(tg, rh.total, true, c.name + ' lance ' + title + ' [' + rh.lines.join(' ; ') + ']');
fxCtx = { src: '', fin: '', crit: false };
return;
}
if (a.sv && parts.length) {
flows.sp = { owner: c.name, title: title, parts: parts, tgt: a.tgt || '', step: 'save', sv: a.sv, dc: int(a.dc, 10), halfOk: !!a.halfOk };
setFx('cast', c.id, t ? t.id : '', 0, '');
renderSpellFlow();
logLine(c.name + ' lance ' + title + (t ? ' sur ' + t.name : '') + ' : sauvegarde ' + a.sv + ' DD ' + a.dc + ' à résoudre dans le Grimoire');
return;
}
if (parts.length && tg) {
var rd = rollParts(parts, false, false);
fxCtx = { src: c.id, fin: '', crit: false };
applyDelta(tg, rd.total, false, c.name + ' lance ' + title + ' [' + rd.lines.join(' ; ') + ']');
fxCtx = { src: '', fin: '', crit: false };
return;
}
setFx('cast', c.id, t ? t.id : '', 0, '');
logLine(c.name + ' lance ' + title + (t ? ' sur ' + t.name : '') + (a.sv ? ' (sauvegarde ' + a.sv + ' DD ' + a.dc + ')' : ''));
}
}
function actDone(id) {
if (!S.done) S.done = [];
if (S.done.indexOf(String(id)) >= 0) return false;
S.done.unshift(String(id)); S.done.length = Math.min(S.done.length, 40);
return true;
}
function procActs() {
if (!mayProcess() || !actCol) return;
lastActs.filter(function (x) { return processed[x.id] !== 1; }).sort(function (a, b) { return int(a.d.ts, 0) - int(b.d.ts, 0); }).forEach(function (x) {
var was = processed[x.id];
processed[x.id] = 1;
if (was !== 2 && actDone(x.id)) { try { procAction(x.d); } catch (err) { /* action illisible */ } }
actCol.doc(x.id).delete().catch(function () { /* déjà supprimée */ });
});
if (dbDirty && !dbBusy) { clearTimeout(dbTimer); flushDb(); }
}
function plProfLoad(ids) {
var need = ids.filter(function (i) { return !plProfAsked[i]; });
if (!need.length || !userCap || !userCap.profiles) return;
need.forEach(function (i) { plProfAsked[i] = 1; });
try { Promise.resolve(userCap.profiles(need)).then(function (m) { if (!m) return; need.forEach(function (i) { if (m[i]) plProf[i] = m[i]; }); renderPlayersPanel(); }).catch(function () { /* ignoré */ }); } catch (e) { /* ignoré */ }
}
function renderPlayersPanel() {
var el = $('plist');
if (!el) return;
var ids = [], seen = {};
players.concat(asgAll).forEach(function (p) { if (p.id && p.id !== '_mj' && !seen[p.id] && p.id !== myViewer) { seen[p.id] = 1; ids.push(p.id); } });
plProfLoad(ids);
/* Comptes réels seulement (ceux dont l'e-mail est connu) : les anciennes lignes players/u_* sans e-mail sont masquées.
   Le filtre ne s'active que si au moins un e-mail est connu ; une ligne dont l'e-mail n'est pas encore résolu apparaît dès qu'il arrive. */
var hasMail = function (i) { var m = plProf[i] && plProf[i].email; return !!(m && String(m).replace(/\s+/g, '')); };
if (ids.some(hasMail)) ids = ids.filter(hasMail);
var pjs = lib.filter(function (x) { return hasTag(x, 'PJ'); }), taken = {};
asgAll.forEach(function (a) { if (a.pid) taken[a.pid] = a.id; });
var html = ids.length ? ids.map(function (id) {
var pl = null, k; for (k = 0; k < players.length; k++) if (players[k].id === id) pl = players[k];
var as = asgOf(id), pr = plProf[id] || {};
var label = (pr.name || '') + (pr.email ? (pr.name ? ' · ' : '') + pr.email : '') || (pl && pl.name ? 'Joueuse (' + pl.name + ')' : 'Joueuse ····' + id.slice(-4));
var min = pl ? Math.max(0, Math.round((Date.now() - int(pl.at, 0)) / 60000)) : -1;
var seenTxt = min < 0 ? '' : min < 2 ? ' · ● en ligne' : ' · vue il y a ' + (min < 120 ? min + ' min' : Math.round(min / 60) + ' h');
var cur = as && as.pid ? libById(as.pid) : null;
var st = cur ? 'Personnage : <b>' + esc(cur.name) + '</b>' + ' ' + inspBadge(cur) + (window.tylPV && window.tylPV.line(cur) ? ' <span class="pvmj">' + esc(window.tylPV.line(cur)) + '</span>' : '') : as && as.create ? 'Autorisée à créer son personnage (1 fois)' : 'En attente de ton choix';
var opts = '<option value="">— Attribuer un personnage —</option>' + pjs.map(function (x) { return '<option value="' + esc(x.id) + '"' + (as && as.pid === x.id ? ' selected' : '') + '>' + esc(x.name) + (taken[x.id] && taken[x.id] !== id ? ' (déjà pris)' : '') + '</option>'; }).join('');
return '<li class="plrow"><div><b>' + esc(label) + '</b><span class="muted">' + seenTxt + '</span></div><div class="muted">' + st + '</div><div class="plctl"><select data-asg="pid" data-u="' + esc(id) + '" aria-label="Attribuer un personnage">' + opts + '</select>' +
'<button type="button" class="btn sm" data-asg="create" data-u="' + esc(id) + '">Autoriser à créer</button>' +
(!(as && (as.pid || as.create)) && pl && pl.pid && libById(pl.pid) ? '<button type="button" class="btn sm" data-asg="keep" data-u="' + esc(id) + '" data-v="' + esc(pl.pid) + '">Garder ' + esc(libById(pl.pid).name) + '</button>' : '') +
(as && (as.pid || as.create) ? '<button type="button" class="btn sm danger" data-asg="clear" data-u="' + esc(id) + '">Retirer</button>' : '') + '</div></li>';
}).join('') : '<li class="muted">Personne ne s\'est connecté pour l\'instant.</li>';
if (el.__h === html) return;
el.__h = html; el.innerHTML = html;
}
function plAsgEvent(ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-asg]') : null;
if (!b || isOwner === false) return;
var a = b.getAttribute('data-asg'), u = b.getAttribute('data-u');
if (ev.type === 'change' && a === 'pid') { var v = b.value; if (v) asgSet(u, { pid: v, create: false }); else asgSet(u, { pid: '', create: false }); }
else if (ev.type === 'click') {
if (a === 'create') asgSet(u, { pid: '', create: true });
else if (a === 'clear') asgSet(u, { pid: '', create: false });
else if (a === 'keep') asgSet(u, { pid: b.getAttribute('data-v'), create: false });
}
}

var CPD = window.TD.CPD, cpdOk = !!(CPD.missions && CPD.missions.length);
function cpUi(k, def) { var u = CPD.ui; return u && typeof u[k] === 'string' ? u[k] : def; }
var CP_LS = 'tylchronicle-camp-v1', CPJ_LS = 'tylchronicle-journal-v1';
var cpS = null, cpTab = 'missions', cpMis = 'nidrashol', cpTb = 'noms', cpAu = 'oct', cpAuCat = '', cpWho = '', cpCash = false, cpNameCat = '';
var cpStCol = null, cpSt = {}, cpStLoaded = false, cpJLoaded = false, cpDocRef = null, cpJCol = null, cpJ = [], cpTimer = null, cpPend = false, cpRolls = [], cpRes = {}, cpJForm = { id: '', title: '', date: '', text: '', pub: false };
var CP_TABS = [['carte', 'Carte'], ['missions', 'Missions'], ['caisse', 'Caisse'], ['rep', 'Réputation'], ['lance', 'Lance'], ['auberge', 'Auberge'], ['tables', 'Tables'], ['journal', 'Journal'], ['notes', 'Notes joueuses'], ['lore', 'Lore'], ['sauv', 'Sauvegarde']];
var CP_TB = [['noms', 'Noms'], ['mkt', 'Marché d100'], ['arm', 'Armes d100'], ['esc', 'Escorte'], ['dlg', 'Dialogues'], ['rum', 'Rumeurs'], ['part', 'Part du jour']];

function cpNum(v, fb) { var n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? fb : n; }
function cpClamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function cpDefault() {
var o = { day: 1, t: { gold: 60000, goal: 100000, kitchen: false, kcost: 40000, income: 2000 }, led: [], rep: {}, spear: {}, ms: {}, taken: {}, disc: 0 };
CPD.rep.forEach(function (r) { o.rep[r[0]] = { v: r[2], n: '' }; });
CPD.lance.forEach(function (l) { o.spear[l.k] = { st: l.st, n: '' }; });
CPD.taken.forEach(function (n) { o.taken[n] = true; });
return o;
}
function cpNorm(r) {
var o = cpDefault();
if (!r || typeof r !== 'object') return o;
o.day = Math.max(1, int(r.day, 1));
if (r.t && typeof r.t === 'object') {
o.t.gold = cpNum(r.t.gold, o.t.gold); o.t.goal = Math.max(0, cpNum(r.t.goal, o.t.goal));
o.t.kitchen = !!r.t.kitchen; o.t.kcost = Math.max(0, cpNum(r.t.kcost, o.t.kcost)); o.t.income = Math.max(0, cpNum(r.t.income, o.t.income));
}
if (Array.isArray(r.led)) o.led = r.led.slice(0, 60).map(function (x) { return { d: int(x.d, 1), n: cpNum(x.n, 0), w: String(x.w || '') }; });
if (r.rep && typeof r.rep === 'object') Object.keys(r.rep).forEach(function (k) { var x = r.rep[k] || {}; o.rep[k] = { v: cpClamp(int(x.v, 0), -5, 5), n: String(x.n || '') }; });
if (r.spear && typeof r.spear === 'object') (CPD.lance.length ? Object.keys(o.spear) : Object.keys(r.spear)).forEach(function (k) { var x = r.spear[k] || {}, d0 = o.spear[k] || { st: '', n: '' }; o.spear[k] = { st: CPD.lst.indexOf(x.st) >= 0 || !CPD.lst.length ? String(x.st || d0.st) : d0.st, n: String(x.n || '') }; });
if (r.ms && typeof r.ms === 'object') Object.keys(r.ms).forEach(function (k) {
var x = r.ms[k] || {};
o.ms[k] = { done: x.done && typeof x.done === 'object' ? x.done : {}, start: x.start == null ? null : int(x.start, 1), note: String(x.note || ''), dec: x.dec && typeof x.dec === 'object' ? x.dec : {}, paid: !!x.paid, conv: !!x.conv };
});
if (r.taken && typeof r.taken === 'object') o.taken = r.taken;
o.disc = cpClamp(int(r.disc, 0), 0, 50);
return o;
}
function cpLoadLocal() {
try { var raw = localStorage.getItem(CP_LS); cpS = cpNorm(raw ? JSON.parse(raw) : null); } catch (e) { cpS = cpNorm(null); }
}
function cpJLocal() {
try { var raw = localStorage.getItem(CPJ_LS); cpJ = raw ? JSON.parse(raw) : []; } catch (e) { cpJ = []; }
if (!Array.isArray(cpJ)) cpJ = [];
}
function cpSave() {
try { localStorage.setItem(CP_LS, JSON.stringify(cpS)); } catch (e) { /* ignoré */ }
if (cpDocRef) {
clearTimeout(cpTimer);
cpTimer = setTimeout(function () {
cpTimer = null;
try { var p = cpDocRef.set({ st: cpS, updatedAt: Date.now() }); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (e) { /* ignoré */ }
}, 500);
}
}
function cpEdit(fn) { fn(); cpSave(); cpRender(); }
function cpInit(db) {
try {
cpDocRef = db.doc('campaign/state');
cpDocRef.onSnapshot(function (snap) {
if (snap.metadata && snap.metadata.hasPendingWrites) return;
if (cpTimer) return;
var v = snap.exists ? snap.data() : null;
if (v && v.st) cpS = cpNorm(v.st);
cpRender();
}, function () { cpDocRef = null; });
cpJCol = db.collection('journal');
cpJCol.onSnapshot(function (snap) {
cpJ = snap.docs.map(function (ds) { return snapDoc(ds); });
cpJLoaded = true;
if (role === 'joueur') renderPvStory();
cpRender(); cpStorySync();
}, function () { cpJCol = null; cpJLocal(); cpRender(); });
cpStCol = db.collection('story');
cpStCol.onSnapshot(function (snap) {
var m = {}; snap.docs.forEach(function (ds) { m[ds.id] = snapDoc(ds); });
cpSt = m; cpStLoaded = true; cpStorySync();
}, function () { cpStCol = null; });
} catch (e) { cpDocRef = null; cpJCol = null; cpStCol = null; }
}
function cpStorySync() {
if (isOwner !== true || !cpJCol || !cpStCol || !cpStLoaded || !cpJLoaded) return;
var seen = {};
cpJ.forEach(function (j) {
seen[j.id] = true;
var cur = cpSt[j.id];
if (j.pub) {
if (!cur || cur.title !== j.title || cur.date !== j.date || cur.text !== j.text || int(cur.ord, 0) !== int(j.ord, 0)) {
try { var p = cpStCol.doc(j.id).set({ title: j.title || '', date: j.date || '', text: j.text || '', ord: int(j.ord, 0), pub: true }); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (e) { /* ignoré */ }
}
} else if (cur) { try { var q = cpStCol.doc(j.id).delete(); if (q && q.catch) q.catch(function () { /* ignoré */ }); } catch (e2) { /* ignoré */ } }
});
Object.keys(cpSt).forEach(function (id) { if (!seen[id]) { try { var r = cpStCol.doc(id).delete(); if (r && r.catch) r.catch(function () { /* ignoré */ }); } catch (e3) { /* ignoré */ } } });
}
function cpM(k) {
if (!cpS.ms[k]) cpS.ms[k] = { done: {}, start: null, note: '', dec: {}, paid: false, conv: false };
return cpS.ms[k];
}
function cpFmt(n) {
var v = Math.round(n * 10) / 10, neg = v < 0, s = String(Math.abs(v)).split('.');
s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
return (neg ? '−' : '') + s.join(',');
}
function cpPaV(pa) { return Math.max(1, Math.round(pa * (1 - cpS.disc / 100))); }
function cpPa(pa) {
var v = cpPaV(pa), po = Math.floor(v / 10), r = v % 10;
return (po ? po + ' po' : '') + (po && r ? ' ' : '') + (r ? r + ' pa' : '');
}
function cpGoal() { return cpS.t.goal + (cpS.t.kitchen ? cpS.t.kcost : 0); }
function cpBtn(label, act, p, cls) { return '<button type="button" class="btn sm' + (cls ? ' ' + cls : '') + '" data-cp="' + act + '"' + (p != null ? ' data-p="' + esc(p) + '"' : '') + '>' + label + '</button>'; }
function cpChip(label, act, p, on) { return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-cp="' + act + '" data-p="' + esc(p) + '">' + esc(label) + '</button>'; }
function cpPush(label, text) { cpRolls.unshift({ l: label, t: text }); cpRolls = cpRolls.slice(0, 12); }
function cpPara(s) { return String(s).split('\n\n').map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
function cpLed(n, why) {
cpS.t.gold = Math.round((cpS.t.gold + n) * 10) / 10;
cpS.led.unshift({ d: cpS.day, n: n, w: why });
cpS.led = cpS.led.slice(0, 60);
}
function cpAdvance(n) {
cpS.day += n;
if (cpS.t.income > 0) cpLed(cpS.t.income * n, 'Recettes de la guilde (' + n + ' j)');
}

function cpTypingIn() {
var a = document.activeElement, root = $('viewCamp');
if (!a || !root || !root.contains(a)) return false;
if (a.tagName === 'TEXTAREA') return true;
return a.tagName === 'INPUT' && /^(text|number|search|)$/.test(a.type || '');
}

var WM_IMG = window.TD.WM_IMG;
var WM_PLACES = 'Vindholme · Zyrdhal · Kargdrum · Skarthal · Nocthrar · Yggdrastad · Esyndor · Auralys · Lunemyr · Fendralis · Grivhalden · Cindralith · Flamirys · Gorgrondar · Nidrashol · mers : Auralin, Thalorim';
var wmS = { z: 1, pos: {} };
function wmHTML(key) {
return '<div class="wmbox" data-wmk="' + key + '"><div class="wmbar" role="group" aria-label="Zoom de la carte">' +
'<button type="button" class="btn sm" data-wm="out" aria-label="Dézoomer">−</button><span class="wmz" aria-live="polite">100 %</span>' +
'<button type="button" class="btn sm" data-wm="in" aria-label="Zoomer">+</button><button type="button" class="btn sm" data-wm="fit">Ajuster</button></div>' +
'<div class="wmv" data-wmv="' + key + '" tabindex="0" aria-label="Carte de Midgard, défile pour te déplacer"><img src="' + WM_IMG + '" alt="Carte du monde de Midgard : Vindholme, Zyrdhal, Kargdrum, Skarthal, Nocthrar, Yggdrastad, Esyndor, Auralys, Flamirys, Gorgrondar, Nidrashol" draggable="false"></div>' +
'<p class="wmcap">' + esc(WM_PLACES) + '. Double-clic pour zoomer, glisse pour te déplacer.</p></div>';
}
function wmApply() {
Array.prototype.forEach.call(document.querySelectorAll('.wmbox'), function (box) {
var v = box.querySelector('.wmv'), im = v && v.querySelector('img'), z = box.querySelector('.wmz');
if (!v || !im) return;
im.style.width = (wmS.z * 100) + '%'; if (z) z.textContent = Math.round(wmS.z * 100) + ' %';
var p = wmS.pos[box.getAttribute('data-wmk')]; if (p) { v.scrollLeft = p[0]; v.scrollTop = p[1]; }
});
}
function wmZoom(nz, v) {
nz = Math.max(1, Math.min(4, Math.round(nz * 4) / 4));
if (nz === wmS.z) return;
var cx = 0.5, cy = 0.5;
if (v && v.scrollWidth) { cx = (v.scrollLeft + v.clientWidth / 2) / v.scrollWidth; cy = (v.scrollTop + v.clientHeight / 2) / v.scrollHeight; }
wmS.z = nz; wmS.pos = {}; wmApply();
Array.prototype.forEach.call(document.querySelectorAll('.wmv'), function (w) {
w.scrollLeft = cx * w.scrollWidth - w.clientWidth / 2; w.scrollTop = cy * w.scrollHeight - w.clientHeight / 2;
wmS.pos[w.getAttribute('data-wmv')] = [w.scrollLeft, w.scrollTop];
});
}
(function wmWire() {
var drag = null;
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-wm]') : null; if (!b) return;
var v = b.closest('.wmbox').querySelector('.wmv'), a = b.getAttribute('data-wm');
if (a === 'in') wmZoom(wmS.z + 0.5, v); else if (a === 'out') wmZoom(wmS.z - 0.5, v); else wmZoom(1, v);
});
document.addEventListener('dblclick', function (ev) {
var v = ev.target && ev.target.closest ? ev.target.closest('.wmv') : null; if (v) wmZoom(wmS.z >= 2 ? 1 : 2, v);
});
document.addEventListener('scroll', function (ev) {
var v = ev.target; if (v && v.classList && v.classList.contains('wmv')) wmS.pos[v.getAttribute('data-wmv')] = [v.scrollLeft, v.scrollTop];
}, true);
document.addEventListener('pointerdown', function (ev) {
var v = ev.pointerType === 'mouse' && ev.button === 0 && ev.target && ev.target.closest ? ev.target.closest('.wmv') : null;
if (!v) return; drag = { v: v, x: ev.clientX, y: ev.clientY, l: v.scrollLeft, t: v.scrollTop }; v.classList.add('drag');
});
document.addEventListener('pointermove', function (ev) { if (drag) { drag.v.scrollLeft = drag.l - (ev.clientX - drag.x); drag.v.scrollTop = drag.t - (ev.clientY - drag.y); } });
['pointerup', 'pointercancel'].forEach(function (e) { document.addEventListener(e, function () { if (drag) { drag.v.classList.remove('drag'); drag = null; } }); });
document.addEventListener('keydown', function (ev) {
var v = ev.target && ev.target.classList && ev.target.classList.contains('wmv') ? ev.target : null; if (!v) return;
if (ev.key === '+' || ev.key === '=') wmZoom(wmS.z + 0.5, v); else if (ev.key === '-') wmZoom(wmS.z - 0.5, v);
});
})();
/* ville du groupe : document sync/lieu_groupe (écrit par le MJ seul, lu par toutes ; aucune migration). Mêmes noms que la carte de Saga. */
var GRP_VILLES = ['Vindholme', 'Zyrdhal', 'Kargdrum', 'Skarthal', 'Nocthrae', 'Yggdrastad', 'Eryndor', 'Auralys', 'Lunemyr', 'Fendralis', 'Grivhalden', 'Cindralith', 'Flamirys', 'Gorgrondar', 'Nidrashol'], grpVille = '', grpCol = null;
function grpAttach(col) {
grpCol = col;
col.doc('lieu_groupe').onSnapshot(function (sn) {
var d = sn && sn.exists ? sn.data() || {} : {};
grpVille = String(d.ville || '').slice(0, 40);
var s = document.querySelector('#cpMain [data-grp]'); if (s) s.value = grpVille;
}, function () { /* ignoré */ });
}
function grpSet(v) {
if (role === 'joueur' || !grpCol) { uxToast('Connexion à la base indisponible.'); return; }
grpVille = GRP_VILLES.indexOf(v) >= 0 ? v : '';
try { var p = grpCol.doc('lieu_groupe').set({ ville: grpVille, at: Date.now() }); if (p && p.catch) p.catch(function () { uxToast('Enregistrement impossible (droits de la base ?).'); }); } catch (e) { /* ignoré */ }
}
function grpHTML() {
return '<p class="rowf"><label for="cpGrp">Le groupe est à</label> <select id="cpGrp" data-grp="1"><option value="">(non indiqué)</option>' + GRP_VILLES.map(function (v) { return '<option value="' + esc(v) + '"' + (v === grpVille ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select></p>';
}
function cpRender() {
if (view !== 'camp' || role === 'joueur') return;
if (cpTypingIn()) { cpPend = true; return; }
cpPend = false;
if ($('bkTa')) bkTxt = $('bkTa').value;
if ($('cpJt')) cpJForm = { id: cpJForm.id, title: $('cpJt').value, date: ($('cpJd') || {}).value || '', text: ($('cpJx') || {}).value || '', pub: !!($('cpJp') || {}).checked };
var main = $('cpMain'), side = $('cpSide');
if (!main || !side) return;
var nav = '<div class="chips cpnav">' + CP_TABS.map(function (t) { return cpChip(t[1] + (t[0] === 'notes' && nCount() ? ' (' + (nNewCount() ? nNewCount() + ' nouv.' : nCount()) + ')' : ''), 'tab', t[0], cpTab === t[0]); }).join('') + '</div>';
var body = '';
if (!cpdOk && /^(missions|rep|lance|auberge|tables|lore)$/.test(cpTab)) body = '<div class="box"><p class="hint">Données de campagne du MJ non chargées (connexion MJ requise ; import : secrets-mj.json depuis import.html).</p></div>';
else if (cpTab === 'carte') body = '<div class="box"><h2>Carte du monde : Midgard</h2>' + grpHTML() + wmHTML('cp') + '</div>';
else if (cpTab === 'missions') body = cpMissionsHTML();
else if (cpTab === 'caisse') body = cpCaisseHTML();
else if (cpTab === 'rep') body = cpRepHTML();
else if (cpTab === 'lance') body = cpLanceHTML();
else if (cpTab === 'auberge') body = cpAubergeHTML();
else if (cpTab === 'tables') body = cpTablesHTML();
else if (cpTab === 'journal') body = cpJournalHTML();
else if (cpTab === 'notes') body = cpNotesHTML();
else if (cpTab === 'sauv') body = bkHTML();
else body = cpLoreHTML();
main.innerHTML = nav + body;
wmApply();
side.innerHTML = cpSideHTML();
}
function cpBar(v, max, cls) {
var pc = max > 0 ? cpClamp(Math.round(v / max * 100), 0, 100) : 0;
return '<div class="cpbar' + (cls ? ' ' + cls : '') + '" role="img" aria-label="' + pc + ' %"><i style="width:' + pc + '%"></i></div>';
}
function cpClocks() {
var out = [];
CPD.missions.forEach(function (m) {
var ms = cpS.ms[m.k];
if (!m.clock || !ms || ms.start == null) return;
var el = cpS.day - ms.start, n = m.clock.n;
out.push({ k: m.k, t: m.t, l: m.clock.l, el: el, n: n, cls: el >= n ? 'bad' : (el >= n - 2 ? 'warn' : '') });
});
return out;
}
function cpCult() {
var n = 0;
Object.keys(cpS.spear).forEach(function (k) { if (cpS.spear[k].st === 'Au culte') n++; });
return n;
}
function cpSideHTML() {
var g = cpS.t.gold, goal = cpGoal(), clocks = cpClocks();
var h = '<div class="panel"><div class="pbody"><h3>Calendrier et caisse</h3>' +
'<div class="cpday"><label>Jour<input type="number" inputmode="numeric" min="1" data-cpc="day" value="' + cpS.day + '"></label>' +
cpBtn('+1 jour', 'adv', '1', 'primary') + cpBtn('+7 jours', 'adv', '7') + '</div>' +
'<div class="cpmoney"><b>' + cpFmt(g) + ' po</b><span class="hint">objectif ' + cpFmt(goal) + ' po</span></div>' + cpBar(g, goal, g >= goal ? 'ok' : '') +
'<p class="hint">+' + cpFmt(cpS.t.income) + ' po par jour</p></div></div>';
h += '<div class="panel"><div class="pbody"><h3>Horloges</h3>' + (clocks.length ? clocks.map(function (c) {
return '<div class="cpclk ' + c.cls + '"><span>' + esc(c.t) + ' · ' + esc(c.l) + '</span><b>J+' + c.el + ' / ' + c.n + '</b>' + cpBar(c.el, c.n, c.cls) + '</div>';
}).join('') : '<p class="hint">Aucune horloge démarrée (onglet Missions).</p>') + '</div></div>';
var cult = cpCult();
h += '<div class="panel"><div class="pbody"><h3>' + esc(cpUi('lance', 'Lance')) + '</h3><p class="' + (cult >= 4 ? 'hint err' : 'hint') + '">' + (cult >= 4 ? '⚠ Le culte détient les 4 morceaux : ' + esc(cpUi('rit', 'le rituel')) + ' peut être lancée.' : 'Le culte détient ' + cult + '/4 : ' + esc(cpUi('rit', 'le rituel')) + ' est bloquée.') + '</p></div></div>';
h += '<div class="panel"><div class="pbody"><h3>Derniers tirages</h3>' + (cpRolls.length ? cpRolls.map(function (r, i) {
return '<div class="cproll"><b>' + esc(r.l) + '</b><span>' + esc(r.t) + '</span>' + cpBtn('→ journal de combat', 'toLog', String(i)) + '</div>';
}).join('') : '<p class="hint">Les tirages des onglets Tables et Missions apparaissent ici.</p>') + '</div></div>';
return h;
}

function cpMissionsHTML() {
var m = null;
CPD.missions.forEach(function (x) { if (x.k === cpMis) m = x; });
if (!m) m = CPD.missions[0];
var ms = cpM(m.k), done = 0;
m.steps.forEach(function (s) { if (ms.done[s[0]]) done++; });
var h = '<div class="chips">' + CPD.missions.map(function (x) { return cpChip(x.t, 'mis', x.k, x.k === m.k); }).join('') + '</div>';
h += '<section class="panel"><div class="pbody"><h2 class="cph">' + esc(m.t) + '</h2><p class="hint">Niveaux ' + esc(m.lvl) + ' · ' + done + '/' + m.steps.length + ' étapes</p><p>' + esc(m.sub) + '</p>' + cpBar(done, m.steps.length, 'ok');
if (m.clock) {
var el = ms.start == null ? null : cpS.day - ms.start;
h += '<div class="cpclk ' + (el != null && el >= m.clock.n ? 'bad' : '') + '"><b>Horloge : ' + esc(m.clock.l) + '</b> (' + m.clock.n + ' jours après ' + esc(m.clock.from) + ')<span class="hint">' + esc(m.clock.txt) + '</span>' +
(el == null ? cpBtn('Démarrer l\'horloge (jour ' + cpS.day + ')', 'clkStart', m.k, 'primary') : '<span>J+' + el + ' / ' + m.clock.n + (el >= m.clock.n ? ' — échéance atteinte' : ' — il reste ' + (m.clock.n - el) + ' j') + '</span>' + cpBar(el, m.clock.n, el >= m.clock.n ? 'bad' : '') + cpBtn('Arrêter l\'horloge', 'clkStop', m.k)) + '</div>';
}
h += '<h3>Étapes</h3>' + m.steps.map(function (s) {
var ok = !!ms.done[s[0]], extra = '';
if (s[3] === 'coque') {
var cost = ms.conv ? 8000 : 15000;
extra = '<div class="cppay"><label class="chk"><input type="checkbox" data-cpc="conv" data-p="' + m.k + '"' + (ms.conv ? ' checked' : '') + '> PNJ convaincu (8 000 po)</label>' +
(ms.paid ? '<span class="hint">Payé.</span>' : cpBtn('Payer ' + cpFmt(cost) + ' po sur la caisse', 'payCoque', m.k, cpS.t.gold < cost ? '' : 'primary')) +
(!ms.paid && cpS.t.gold < cost ? '<span class="hint err">Caisse insuffisante (' + cpFmt(cpS.t.gold) + ' po).</span>' : '') + '</div>';
}
return '<label class="cpstep' + (ok ? ' done' : '') + '"><input type="checkbox" data-cpc="step" data-p="' + m.k + '|' + s[0] + '"' + (ok ? ' checked' : '') + '><span><b>' + esc(s[1]) + '</b><small>' + esc(s[2]) + '</small>' + extra + '</span></label>';
}).join('');
if (m.levers.length) h += '<h3>Leviers de persuasion</h3><div class="cptab"><table><thead><tr><th>Levier</th><th>DD</th><th>Effet</th></tr></thead><tbody>' + m.levers.map(function (l) { return '<tr><td>' + esc(l[0]) + '</td><td>' + l[1] + '</td><td>' + esc(l[2]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
h += '<h3>PNJ</h3><div class="cptab"><table><thead><tr><th>PNJ</th><th>Rôle</th><th>Veut</th></tr></thead><tbody>' + m.pnj.map(function (p) { return '<tr><td><b>' + esc(p[0]) + '</b></td><td>' + esc(p[1]) + '</td><td>' + esc(p[2]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
h += '<h3>À décider</h3>' + m.decide.map(function (q, i) {
return '<label class="cpdec"><span>' + esc(q) + '</span><input type="text" data-cpc="dec" data-p="' + m.k + '|' + i + '" value="' + esc(ms.dec[i] || '') + '" placeholder="Choix retenu"></label>';
}).join('');
if (m.issues.length) h += '<h3>Issues possibles</h3><div class="cptab"><table><tbody>' + m.issues.map(function (x) { return '<tr><td><b>' + esc(x[0]) + '</b></td><td>' + esc(x[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
var rk = m.rum, rl = CPD.tb[rk];
h += '<h3>Rumeurs en route</h3><div class="btnrow">' + cpBtn('Rumeur (d' + rl.length + ')', 'rollList', rk + '|Rumeur · ' + m.t.split(' — ')[0]) + '</div>' +
'<details><summary>Toutes les rumeurs</summary><ol class="cpol">' + rl.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol></details>';
h += '<label class="cpdec"><span>Notes de mission</span><textarea rows="3" data-cpc="note" data-p="' + m.k + '">' + esc(ms.note) + '</textarea></label>';
return h + '</div></section>';
}

function cpCaisseHTML() {
var t = cpS.t, goal = cpGoal(), rest = Math.max(0, goal - t.gold), days = t.income > 0 ? Math.ceil(rest / t.income) : null;
var h = '<section class="panel"><div class="pbody"><h2 class="cph">Caisse de la guilde</h2>' +
'<div class="cpmoney big"><b>' + cpFmt(t.gold) + ' po</b><span class="hint">sur ' + cpFmt(goal) + ' po (rénovations' + (t.kitchen ? ' + cuisine' : '') + ')</span></div>' + cpBar(t.gold, goal, t.gold >= goal ? 'ok' : '') +
'<p>' + (rest === 0 ? 'Objectif atteint : les rénovations sont financées.' : 'Il manque <b>' + cpFmt(rest) + ' po</b>' + (days != null ? ', soit environ <b>' + days + ' jour' + (days > 1 ? 's' : '') + '</b> à ' + cpFmt(t.income) + ' po par jour.' : '.')) + '</p>' +
'<h3>Nouvelle opération</h3><div class="cpform"><input type="number" id="cpAmt" inputmode="decimal" placeholder="Montant (po)"><input type="text" id="cpWhy" placeholder="Motif (mission, achat, alcool…)">' +
cpBtn('+ Recette', 'gAdd', '1', 'heal') + cpBtn('− Dépense', 'gAdd', '-1', 'danger') + '</div>' +
'<h3>Paramètres</h3><div class="cpgrid">' +
'<label>Recettes par jour (po)<input type="number" inputmode="numeric" data-cpc="income" value="' + t.income + '"></label>' +
'<label>Objectif rénovations (po)<input type="number" inputmode="numeric" data-cpc="goal" value="' + t.goal + '"></label>' +
'<label>Coût cuisine (po)<input type="number" inputmode="numeric" data-cpc="kcost" value="' + t.kcost + '"></label>' +
'<label class="chk"><input type="checkbox" data-cpc="kitchen"' + (t.kitchen ? ' checked' : '') + '> Inclure la cuisine dans l\'objectif</label></div>' +
'<h3>Historique</h3>' + (cpS.led.length ? '<div class="cptab"><table><tbody>' + cpS.led.slice(0, 25).map(function (e) {
return '<tr><td>J' + e.d + '</td><td class="' + (e.n >= 0 ? 'cpplus' : 'cpminus') + '">' + (e.n >= 0 ? '+' : '') + cpFmt(e.n) + '</td><td>' + esc(e.w) + '</td></tr>';
}).join('') + '</tbody></table></div>' + '<div class="btnrow">' + cpBtn('Annuler la dernière opération', 'gUndo', null) + '</div>' : '<p class="hint">Aucune opération enregistrée.</p>') +
'</div></section>';
return h;
}

function cpRepWord(v) { return v <= -4 ? 'Ennemi' : v <= -2 ? 'Hostile' : v === -1 ? 'Méfiant' : v === 0 ? 'Neutre' : v === 1 ? 'Bien vu' : v <= 3 ? 'Favorable' : 'Allié'; }
function cpRepHTML() {
var h = '<section class="panel"><div class="pbody"><h2 class="cph">Réputation</h2><p class="hint">De −5 à +5. Les valeurs de départ sont des propositions à ajuster.</p>';
CPD.rep.forEach(function (r) {
var x = cpS.rep[r[0]] || { v: 0, n: '' };
h += '<div class="cprep"><div class="cprh"><b>' + esc(r[1]) + '</b><span class="hint">' + esc(r[3]) + '</span></div>' +
'<div class="cprv">' + cpBtn('−', 'repStep', r[0] + '|-1') + '<span class="cpval ' + (x.v < 0 ? 'neg' : x.v > 0 ? 'pos' : '') + '">' + (x.v > 0 ? '+' : '') + x.v + '</span>' + cpBtn('+', 'repStep', r[0] + '|1') + '<em>' + cpRepWord(x.v) + '</em></div>' +
'<input type="text" data-cpc="repNote" data-p="' + r[0] + '" value="' + esc(x.n) + '" placeholder="Note"></div>';
});
h += '<p class="hint">Popularité en baisse : pense à une remise à l\'auberge (onglet Auberge) pour la regagner.</p></div></section>';
return h;
}

function cpLanceHTML() {
var cult = cpCult();
var h = '<section class="panel"><div class="pbody"><h2 class="cph">' + esc(cpUi('lanceH', 'La lance')) + '</h2><p>Quatre morceaux cachés. <b>' + esc(cpUi('rit', 'Le rituel')) + '</b>' + esc(cpUi('ritD', '')) + ' exige de les réunir tous : il suffit d\'en garder <b>un seul</b> hors des mains du culte pour la bloquer.</p>' +
'<p class="' + (cult >= 4 ? 'hint err' : 'hint') + '"><b>Le culte détient ' + cult + '/4.</b> ' + (cult >= 4 ? esc(cpUi('rit', 'Le rituel')) + ' peut être lancée !' : esc(cpUi('rit', 'Le rituel')) + ' est bloquée.') + '</p>' + cpBar(cult, 4, cult >= 4 ? 'bad' : '');
CPD.lance.forEach(function (l) {
var x = cpS.spear[l.k];
h += '<div class="cppiece ' + (x.st === 'Au culte' ? 'cult' : x.st === 'Détruit' ? 'dead' : '') + '"><h3>' + esc(l.t) + '</h3><p class="hint">' + esc(l.lieu) + '</p><p>' + esc(l.pouv) + '</p><p class="cpsong">« ' + esc(l.ch) + ' »</p>' +
'<div class="cpgrid"><label>Statut<select data-cpc="spSt" data-p="' + l.k + '">' + CPD.lst.map(function (s) { return '<option' + (s === x.st ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
'<label>Note<input type="text" data-cpc="spNote" data-p="' + l.k + '" value="' + esc(x.n) + '"></label></div></div>';
});
return h + '</div></section>';
}

function cpMenuItem(id) { for (var i = 0; i < CPD.menu.length; i++) if (CPD.menu[i].i === id) return CPD.menu[i]; return null; }
function cpFxText(f) { return f ? (f.t === 'temp' ? '✦ ' + f.x : f.t === 'heal' ? '✦ ' + f.x : '✦ ' + f.x) : ''; }
function cpAubergeHTML() {
var cats = ['Boissons', 'Entrées', 'Plats', 'Accompagnements', 'Desserts'];
var list = CPD.menu.filter(function (x) { return (x.s === 'both' || x.s === cpAu) && (!cpAuCat || cpAuCat === x.c); });
var whoOpts = '<option value="">Table (sans cible)</option>' + S.combatants.map(function (c) { return '<option value="' + esc(c.id) + '"' + (cpWho === c.id ? ' selected' : '') + '>' + esc(c.name) + (c.kind === 'pj' ? ' (PJ)' : '') + '</option>'; }).join('');
var h = '<section class="panel"><div class="pbody"><h2 class="cph">Auberge d\'Orlyris</h2>' +
'<div class="chips">' + cpChip('Menu de septembre', 'au', 'sept', cpAu === 'sept') + cpChip("Carte d'automne (octobre)", 'au', 'oct', cpAu === 'oct') + '</div>' +
'<div class="cpgrid"><label>Servir à<select data-cpc="who">' + whoOpts + '</select></label>' +
'<label class="chk"><input type="checkbox" data-cpc="cash"' + (cpCash ? ' checked' : '') + '> Encaisser le prix dans la caisse</label>' +
'<div class="cprv"><span>Remise</span>' + cpBtn('−5 %', 'disc', '-5') + '<span class="cpval">' + cpS.disc + ' %</span>' + cpBtn('+5 %', 'disc', '5') + '</div></div>' +
'<p class="hint">1 po = 10 pa. Les effets marqués ✦ sont des propositions à ajuster.</p>' +
'<div class="chips">' + cpChip('Tout', 'auc', '', cpAuCat === '') + cats.map(function (c) { return cpChip(c, 'auc', c, cpAuCat === c); }).join('') + '</div>';
h += '<div class="cptab"><table><tbody>' + list.map(function (x) {
return '<tr><td><b>' + esc(x.n) + '</b>' + (x.nw && cpAu === 'oct' ? ' <span class="cpbadge">nouveau</span>' : '') + '<br><small>' + esc(x.k) + ' · ' + esc(x.d) + '</small>' + (x.fx ? '<br><small class="cpfx">' + esc(cpFxText(x.fx)) + '</small>' : '') + '</td><td class="nw">' + cpPa(x.pa) + '</td><td>' + cpBtn('Servir', 'serve', x.i) + '</td></tr>';
}).join('') + '</tbody></table></div>';
var sets = CPD.sets.filter(function (x) { return x.s === 'both' || x.s === cpAu; });
h += '<h3>Menus</h3><div class="cptab"><table><tbody>' + sets.map(function (x) {
var parts = x.p.map(function (id) { var it = cpMenuItem(id); return it ? it.n : id; });
return '<tr><td><b>' + esc(x.n) + '</b>' + (x.nw && cpAu === 'oct' ? ' <span class="cpbadge">nouveau</span>' : '') + '<br><small>' + esc(parts.join(' · ')) + '</small></td><td class="nw">' + cpPa(x.pa) + '</td><td>' + cpBtn('Servir', 'serveSet', x.i) + '</td></tr>';
}).join('') + '</tbody></table></div></div></section>';
return h;
}
function cpServe(items, label, pa) {
var c = cpWho ? byId(cpWho) : null, notes = [];
mutate(function () {
items.forEach(function (it) {
var f = it.fx;
if (!f) return;
if (f.t === 'temp' && c) { var r = rollExpr(f.d); c.temp = Math.max(c.temp, r.total); notes.push(it.n + ' : ' + r.total + ' PV temporaires'); }
else if (f.t === 'heal' && c) {
if (c.hp > 0) { var r2 = rollExpr(f.d); c.hp = Math.min(c.max, c.hp + r2.total); notes.push(it.n + ' : +' + r2.total + ' PV'); }
} else if (f.x) notes.push(it.n + ' : ' + f.x);
});
}, function () { return '🍽 ' + (c ? c.name : 'La table') + ' : ' + label + (notes.length ? ' (' + notes.join(' ; ') + ')' : ''); });
if (cpCash) cpEdit(function () { cpLed(cpPaV(pa) / 10, 'Auberge : ' + label); });
}

function cpTablesHTML() {
var h = '<div class="chips">' + CP_TB.map(function (t) { return cpChip(t[1], 'tbSel', t[0], cpTb === t[0]); }).join('') + '</div><section class="panel"><div class="pbody">';
var res = function (k) { return cpRes[k] ? '<div class="cpres">' + esc(cpRes[k]) + '</div>' : ''; };
if (cpTb === 'noms') {
var cats = CPD.names;
h += '<h2 class="cph">Noms à piocher</h2><div class="cpform"><select data-cpc="nameCat"><option value="">Toutes les catégories</option>' + cats.map(function (c, i) { return '<option value="' + i + '"' + (cpNameCat === String(i) ? ' selected' : '') + '>' + esc(c[0]) + '</option>'; }).join('') + '</select>' + cpBtn('Piocher un nom', 'rollNom', null, 'primary') + '</div>' + res('noms');
h += '<p class="hint">Touche un nom pour le marquer comme pris (barré = déjà utilisé dans la campagne).</p>';
cats.forEach(function (c, i) {
if (cpNameCat !== '' && cpNameCat !== String(i)) return;
h += '<h3>' + esc(c[0]) + '</h3><div class="chips">' + c[1].map(function (n) { return '<button type="button" class="chip' + (cpS.taken[n] ? ' taken' : '') + '" data-cp="takeName" data-p="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>';
});
} else if (cpTb === 'mkt') {
h += '<h2 class="cph">Le marché de Flamirys (d100)</h2><div class="btnrow">' + cpBtn('Tirer d100', 'rollMkt', null, 'primary') + '</div>' + res('mkt');
CPD.mktG.forEach(function (g) {
h += '<details><summary>' + g[0] + '–' + g[1] + ' · ' + esc(g[2]) + '</summary><ol class="cpol" start="' + g[0] + '">' + CPD.mkt.slice(g[0] - 1, g[1]).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol></details>';
});
} else if (cpTb === 'arm') {
h += '<h2 class="cph">Armes du marchand (d100)</h2><div class="btnrow">' + cpBtn('Tirer d100', 'rollArm', null, 'primary') + '</div>' + res('arm') +
'<p class="hint">Les 100 armes sont dans la base d\'objets (Création → Objets), id arme-001 à arme-100.</p>';
} else if (cpTb === 'esc') {
h += '<h2 class="cph">Embuscade d\'escorte (d6 monstre × d4 nombre)</h2><div class="btnrow">' + cpBtn('Tirer la rencontre', 'rollEsc', null, 'primary') + '</div>' + res('esc') +
'<div class="cptab"><table><thead><tr><th>d6</th><th>Monstre</th><th>FP</th><th>PX</th><th>Détails</th></tr></thead><tbody>' + CPD.escort.map(function (e, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(e[0]) + '</td><td>' + e[1] + '</td><td>' + e[2] + '</td><td>' + esc(e[3]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
} else if (cpTb === 'dlg') {
h += '<h2 class="cph">Dialogues de Fendralis</h2><div class="btnrow">' + cpBtn('Garde (d6)', 'rollList', 'garde|Garde') + cpBtn('Villageois (d12)', 'rollList', 'vill|Villageois') + cpBtn('Rumeur (d12)', 'rollList', 'rum|Rumeur de Fendralis') + cpBtn('Sur Eldren (d12)', 'rollList', 'eld|À propos d\'Eldren') + '</div>' + res('list') +
[['garde', 'Garde'], ['vill', 'Villageois'], ['rum', 'Rumeurs'], ['eld', 'Eldren']].map(function (k) {
return '<details><summary>' + k[1] + '</summary><ol class="cpol">' + CPD.tb[k[0]].map(function (t) { return t === null ? '<li class="strike">(retiré)</li>' : '<li>' + esc(t) + '</li>'; }).join('') + '</ol></details>';
}).join('');
} else if (cpTb === 'rum') {
h += '<h2 class="cph">Rumeurs des missions</h2><div class="btnrow">' + cpBtn('Port de Flamirys (d8)', 'rollList', 'port|Rumeur du port') + cpBtn('Route de Gorgondar (d6)', 'rollList', 'gorg|Rumeur de Gorgondar') + cpBtn('Lisière de la forêt (d6)', 'rollList', 'phor|Rumeur de la lisière') + '</div>' + res('list');
} else {
h += '<h2 class="cph">Part du jour de Paela (d6)</h2><div class="btnrow">' + cpBtn('Tirer l\'humeur de Paela', 'rollPart', null, 'primary') + '</div>' + res('part') +
'<div class="cptab"><table><tbody>' + CPD.part.map(function (p, i) { return '<tr><td>' + (i + 1) + '</td><td><b>' + esc(p[0]) + '</b></td><td>' + esc(p[1]) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="hint">Table proposée, à ajuster.</p>';
}
return h + '</div></section>';
}
function cpRollList(key, label) {
var arr = CPD.tb[key], n, tries = 0;
do { n = d(arr.length); tries++; } while (arr[n - 1] === null && tries < 30);
var t = arr[n - 1] || '';
cpRes.list = label + ' (d' + arr.length + ' → ' + n + ') : ' + t;
cpPush(label + ' · d' + arr.length + ' → ' + n, t);
}

function cpJSorted() { return cpJ.slice().sort(function (a, b) { return int(a.ord, 0) - int(b.ord, 0) || String(a.id).localeCompare(String(b.id)); }); }
function cpJournalHTML() {
var f = cpJForm;
var h = '<section class="panel"><div class="pbody"><h2 class="cph">Journal de campagne</h2>' +
'<div class="cpgrid"><label>Titre<input type="text" id="cpJt" value="' + esc(f.title) + '" placeholder="Part 3 — S3 : …"></label><label>Date / Partie<input type="text" id="cpJd" value="' + esc(f.date) + '" placeholder="Octobre"></label></div>' +
'<label class="cpdec"><span>Résumé de la séance</span><textarea id="cpJx" rows="5">' + esc(f.text) + '</textarea></label>' +
'<label class="rowf"><input type="checkbox" id="cpJp"' + (f.pub ? ' checked' : '') + '> Visible par les joueuses (page « Histoire jusqu\'ici »)</label>' +
'<div class="btnrow">' + cpBtn(f.id ? 'Enregistrer les modifications' : 'Ajouter au journal', 'jSave', null, 'primary') + (f.id ? cpBtn('Annuler', 'jNew', null) : '') + '</div>' +
'<h3>Séances (' + cpJ.length + ')</h3>';
var list = cpJSorted(), nPub = list.filter(function (e) { return e.pub; }).length, opened = {};
Array.prototype.forEach.call(document.querySelectorAll('.cpjd[open]'), function (d) { opened[d.getAttribute('data-id')] = true; });
h += '<p class="hint' + (list.length ? '' : ' cp-double') + '">' + nPub + ' visible(s) par les joueuses, ' + (list.length - nPub) + ' caché(s). Ordre chronologique : la dernière séance est en bas.</p>' +
'<div class="btnrow">' + cpBtn('Tout montrer', 'jAll', 'on') + cpBtn('Tout cacher', 'jAll', 'off') + '</div>';
h += list.length ? list.map(function (e, i) {
var key = 'jdel:' + e.id;
return '<details class="cpjr cpjd" data-id="' + esc(e.id) + '"' + (opened[e.id] ? ' open' : '') + '><summary><b>' + esc(e.title || 'Sans titre') + '</b> <span class="hint">' + esc(e.date || '') + '</span> <span class="chip' + (e.pub ? ' on' : '') + ' cpjbadge">' + (e.pub ? 'Visible' : 'Caché') + '</span></summary>' +
'<div class="cpjb">' + cpPara(e.text || '') + '</div>' +
'<div class="btnrow">' + cpBtn('Modifier', 'jEdit', e.id) + cpBtn(e.pub ? 'Cacher aux joueuses' : 'Montrer aux joueuses', 'jPub', e.id) +
(i > 0 ? cpBtn('↑ Monter', 'jMv', e.id + '|-1') : '') + (i < list.length - 1 ? cpBtn('↓ Descendre', 'jMv', e.id + '|1') : '') +
cpBtn(armed === key ? 'Confirmer ?' : 'Supprimer', 'jDel', e.id, armed === key ? 'armed' : '') + '</div></details>';
}).join('') : '<p class="hint">Le journal est vide.</p>';
return h + '</div></section>';
}
function cpJSave(e) {
if (cpJCol) { try { var p = cpJCol.doc(e.id).set({ title: e.title, date: e.date, text: e.text, ord: e.ord, pub: !!e.pub }); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (x) { /* ignoré */ } }
else {
var found = false;
cpJ = cpJ.map(function (q) { if (q.id === e.id) { found = true; return e; } return q; });
if (!found) cpJ.push(e);
try { localStorage.setItem(CPJ_LS, JSON.stringify(cpJ)); } catch (x) { /* ignoré */ }
}
}
function cpJDelete(id) {
if (cpJCol) { try { var p = cpJCol.doc(id).delete(); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (x) { /* ignoré */ } }
else {
cpJ = cpJ.filter(function (q) { return q.id !== id; });
try { localStorage.setItem(CPJ_LS, JSON.stringify(cpJ)); } catch (x) { /* ignoré */ }
}
}

function cpLoreHTML() {
return '<section class="panel"><div class="pbody"><h2 class="cph">Lore</h2>' + CPD.lore.map(function (l) {
return '<details><summary>' + esc(l[0]) + '</summary><div class="cplore">' + cpPara(l[1]) + '</div></details>';
}).join('') + '</div></section>';
}

function cpAct(a, p) {
if (a.indexOf('bk') === 0) { bkAct(a, p); return; }
if (a === 'tab') { cpTab = p[0]; cpRender(); }
else if (a === 'mis') { cpMis = p[0]; cpRender(); }
else if (a === 'adv') cpEdit(function () { cpAdvance(int(p[0], 1)); });
else if (a === 'clkStart') cpEdit(function () { cpM(p[0]).start = cpS.day; });
else if (a === 'clkStop') cpEdit(function () { cpM(p[0]).start = null; });
else if (a === 'payCoque') cpEdit(function () { var ms = cpM(p[0]), cost = ms.conv ? 8000 : 15000; if (ms.paid || cpS.t.gold < cost) return; ms.paid = true; ms.done.n6 = true; cpLed(-cost, 'Coque renforcée'); });
else if (a === 'gAdd') {
var amt = cpNum(($('cpAmt') || {}).value, 0), why = String((($('cpWhy') || {}).value) || '').trim();
if (!amt) return;
var sg = int(p[0], 1) < 0 ? -1 : 1;
cpEdit(function () { cpLed(sg * Math.abs(amt), why || (sg > 0 ? 'Recette' : 'Dépense')); });
}
else if (a === 'gUndo') cpEdit(function () { var e = cpS.led.shift(); if (e) cpS.t.gold = Math.round((cpS.t.gold - e.n) * 10) / 10; });
else if (a === 'repStep') cpEdit(function () { var x = cpS.rep[p[0]] || (cpS.rep[p[0]] = { v: 0, n: '' }); x.v = cpClamp(x.v + int(p[1], 0), -5, 5); });
else if (a === 'disc') cpEdit(function () { cpS.disc = cpClamp(cpS.disc + int(p[0], 0), 0, 50); });
else if (a === 'au') { cpAu = p[0]; cpRender(); }
else if (a === 'auc') { cpAuCat = p[0] || ''; cpRender(); }
else if (a === 'serve') { var it = cpMenuItem(p[0]); if (it) cpServe([it], it.n, it.pa); }
else if (a === 'serveSet') {
var st = null;
CPD.sets.forEach(function (x) { if (x.i === p[0]) st = x; });
if (st) cpServe(st.p.map(cpMenuItem).filter(function (x) { return x; }), st.n, st.pa);
}
else if (a === 'tbSel') { cpTb = p[0]; cpRender(); }
else if (a === 'rollList') { cpRollList(p[0], p[1] || ''); cpRender(); }
else if (a === 'rollNom') {
var pool = [];
CPD.names.forEach(function (c, i) { if (cpNameCat === '' || cpNameCat === String(i)) c[1].forEach(function (n) { if (!cpS.taken[n]) pool.push(n); }); });
var nm = pool.length ? pool[d(pool.length) - 1] : 'Tous les noms de cette catégorie sont pris.';
cpRes.noms = nm; cpPush('Nom', nm); cpRender();
}
else if (a === 'takeName') cpEdit(function () { if (cpS.taken[p[0]]) delete cpS.taken[p[0]]; else cpS.taken[p[0]] = true; });
else if (a === 'rollMkt') {
var n = d(100), g = '';
CPD.mktG.forEach(function (x) { if (n >= x[0] && n <= x[1]) g = x[2]; });
cpRes.mkt = n + ' · ' + g + ' : ' + CPD.mkt[n - 1]; cpPush('Marché d100 → ' + n, CPD.mkt[n - 1]); cpRender();
}
else if (a === 'rollArm') {
var k = d(100), idn = 'arme-' + ('00' + k).slice(-3), found = null;
items.forEach(function (x) { if (x.id === idn) found = x; });
var txt = found ? found.name + ' (' + (found.rarity || '') + ') — ' + (found.desc || '') : 'Arme n°' + k + ' introuvable dans la base d\'objets.';
cpRes.arm = k + ' · ' + txt; cpPush('Arme d100 → ' + k, txt); cpRender();
}
else if (a === 'rollEsc') {
var mi = d(6), cnt = d(4), e = CPD.escort[mi - 1];
var t2 = cnt + ' × ' + e[0] + ' (FP ' + e[1] + ', ' + e[2] + ' PX chacun, ' + (cnt * e[2]) + ' PX au total)';
cpRes.esc = t2; cpPush('Escorte d6/d4', t2); cpRender();
}
else if (a === 'rollPart') {
var pi = d(6), pr = CPD.part[pi - 1];
cpRes.part = pi + ' · ' + pr[0] + ' : ' + pr[1]; cpPush('Part du jour → ' + pi, pr[0] + ' : ' + pr[1]); cpRender();
}
else if (a === 'toLog') { var r = cpRolls[int(p[0], -1)]; if (r) logLine('🎲 ' + r.l + ' : ' + r.t); }
else if (a === 'jNew') { cpJForm = { id: '', title: '', date: '', text: '', pub: false }; cpRender(); }
else if (a === 'jEdit') { cpJ.forEach(function (e) { if (e.id === p[0]) cpJForm = { id: e.id, title: e.title || '', date: e.date || '', text: e.text || '', pub: !!e.pub }; }); cpRender(); }
else if (a === 'jPub') { cpJ.forEach(function (e) { if (e.id === p[0]) cpJSave({ id: e.id, title: e.title || '', date: e.date || '', text: e.text || '', ord: int(e.ord, 0), pub: !e.pub }); }); cpRender(); }
else if (a === 'jAll') { var on = p[0] === 'on'; cpJ.forEach(function (e) { if (!!e.pub !== on) cpJSave({ id: e.id, title: e.title || '', date: e.date || '', text: e.text || '', ord: int(e.ord, 0), pub: on }); }); cpRender(); }
else if (a === 'jMv') {
var pp = p, dir = int(pp[1], 0), L = cpJSorted(), ix = -1;
L.forEach(function (e, i) { if (e.id === pp[0]) ix = i; });
var jx = ix + dir;
if (ix < 0 || jx < 0 || jx >= L.length) return;
var tmp = L[ix]; L[ix] = L[jx]; L[jx] = tmp;
L.forEach(function (e, i) { if (int(e.ord, 0) !== i + 1) cpJSave({ id: e.id, title: e.title || '', date: e.date || '', text: e.text || '', ord: i + 1, pub: !!e.pub }); });
cpRender();
}
else if (a === 'jDel') { if (confirmed('jdel:' + p[0])) { cpJDelete(p[0]); if (cpJForm.id === p[0]) cpJForm = { id: '', title: '', date: '', text: '', pub: false }; cpRender(); } }
else if (a === 'jSave') {
var title = String(($('cpJt') || {}).value || '').trim(), date = String(($('cpJd') || {}).value || '').trim(), text = String(($('cpJx') || {}).value || '').trim(), pub = !!($('cpJp') || {}).checked;
if (!title && !text) return;
var id = cpJForm.id, mx = 0, keep = 0;
cpJ.forEach(function (e) { mx = Math.max(mx, int(e.ord, 0)); if (e.id === id) keep = int(e.ord, 0); });
if (!id) { id = 'j' + Date.now().toString(36) + uid().slice(0, 3); keep = mx + 1; }
cpJSave({ id: id, title: title, date: date, text: text, ord: keep, pub: pub });
cpJForm = { id: '', title: '', date: '', text: '', pub: false };
cpRender();
}
}
function cpChange(a, p, t) {
var v = t.type === 'checkbox' ? t.checked : t.value;
if (a === 'bkImg') { bkImg = !!v; bkOut = ''; return; }
if (a === 'bkSel') { bkSel[p[0]] = !!v; return; }
if (a === 'bkFile') {
var f = t.files && t.files[0];
if (!f) return;
var fr = new FileReader();
fr.onload = function () { bkTxt = String(fr.result || ''); bkMsg = ''; bkInfo = bkParse(bkTxt); cpRender(); };
fr.onerror = function () { bkInfo = { err: 'Lecture du fichier impossible.' }; cpRender(); };
fr.readAsText(f);
return;
}
if (a === 'who') { cpWho = String(v); return; }
if (a === 'cash') { cpCash = !!v; return; }
if (a === 'nameCat') { cpNameCat = String(v); cpRender(); return; }
cpEdit(function () {
if (a === 'day') cpS.day = Math.max(1, int(v, cpS.day));
else if (a === 'step') { var ms = cpM(p[0]); if (v) ms.done[p[1]] = true; else delete ms.done[p[1]]; }
else if (a === 'conv') cpM(p[0]).conv = !!v;
else if (a === 'dec') cpM(p[0]).dec[p[1]] = String(v);
else if (a === 'note') cpM(p[0]).note = String(v);
else if (a === 'income') cpS.t.income = Math.max(0, cpNum(v, cpS.t.income));
else if (a === 'goal') cpS.t.goal = Math.max(0, cpNum(v, cpS.t.goal));
else if (a === 'kcost') cpS.t.kcost = Math.max(0, cpNum(v, cpS.t.kcost));
else if (a === 'kitchen') cpS.t.kitchen = !!v;
else if (a === 'spSt') cpS.spear[p[0]].st = String(v);
else if (a === 'spNote') cpS.spear[p[0]].n = String(v);
else if (a === 'repNote') { (cpS.rep[p[0]] || (cpS.rep[p[0]] = { v: 0, n: '' })).n = String(v); }
});
}
function cpWire() {
var vc = $('viewCamp');
if (!vc) return;
vc.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-cp]') : null;
if (!b || !vc.contains(b)) return;
cpAct(b.getAttribute('data-cp'), String(b.getAttribute('data-p') || '').split('|'));
});
vc.addEventListener('change', function (ev) {
if (ev.target && ev.target.hasAttribute && ev.target.hasAttribute('data-grp')) { grpSet(ev.target.value); return; }
var t = ev.target, a = t && t.getAttribute ? t.getAttribute('data-cpc') : null;
if (!a) return;
cpChange(a, String(t.getAttribute('data-p') || '').split('|'), t);
});
vc.addEventListener('focusout', function () {
setTimeout(function () { if (cpPend && !cpTypingIn()) cpRender(); }, 60);
});
}

var bkOut = '', bkTxt = '', bkImg = true, bkInfo = null, bkMsg = '', bkSel = { lib: true, items: true, journal: true, camp: true, combat: false, notes: true, playlists: true, tracks: true };
function bkBuild() {
var strip = function (o) { var c = JSON.parse(JSON.stringify(o)); if (!bkImg) delete c.img; return c; };
return { app: 'tylchronicle', v: 1, at: new Date().toISOString(), noimg: !bkImg, lib: lib.map(strip), items: items.map(strip), journal: JSON.parse(JSON.stringify(cpJ)), camp: cpS, combat: S, notes: nAll(), playlists: JSON.parse(JSON.stringify(snd.pls)), tracks: JSON.parse(JSON.stringify(snd.tracks)) };
}
function bkParse(txt) {
var d;
try { d = JSON.parse(String(txt || '').trim()); } catch (e) { return { err: 'Texte illisible : ce n\'est pas une sauvegarde valide.' }; }
if (!d || typeof d !== 'object' || d.app !== 'tylchronicle' || d.v !== 1) return { err: 'Ce texte n\'est pas une sauvegarde Tylchronicle.' };
var n = { lib: Array.isArray(d.lib) ? d.lib.length : 0, items: Array.isArray(d.items) ? d.items.length : 0, journal: Array.isArray(d.journal) ? d.journal.length : 0, camp: d.camp && typeof d.camp === 'object' ? 1 : 0, combat: d.combat && Array.isArray(d.combat.combatants) ? d.combat.combatants.length : -1, notes: Array.isArray(d.notes) ? d.notes.length : 0, playlists: Array.isArray(d.playlists) ? d.playlists.length : 0, tracks: Array.isArray(d.tracks) ? d.tracks.length : 0 };
return { d: d, n: n };
}
function bkKo(s) { return Math.max(1, Math.round(String(s).length / 1024)) + ' Ko'; }
function bkHTML() {
var h = '<section class="panel"><div class="pbody"><h2 class="cph">Sauvegarde</h2>' +
'<p class="hint">Un seul texte contient la bibliothèque, les objets, le journal, la caisse et la réputation, et l\'état du combat. Garde-le dans un fichier de ton ordinateur : il permet de tout remettre en place.</p>' +
'<h3>Exporter</h3><label class="rowf"><input type="checkbox" data-cpc="bkImg"' + (bkImg ? ' checked' : '') + '> Inclure les images des fiches (texte plus lourd)</label>' +
'<div class="btnrow">' + cpBtn('Générer la sauvegarde', 'bkGen') + (bkOut ? cpBtn('Copier', 'bkCopy') : '') + '</div>';
if (bkOut) h += '<textarea id="bkOut" class="bkta" readonly rows="6" aria-label="Texte de la sauvegarde">' + esc(bkOut) + '</textarea><p class="hint">' + bkKo(bkOut) + '</p>';
h += '<h3>Restaurer</h3><p class="hint">Colle le texte d\'une sauvegarde ou choisis son fichier. Les fiches du texte remplacent celles qui ont le même identifiant ; rien d\'autre n\'est supprimé.</p>' +
'<input type="file" data-cpc="bkFile" accept=".json,.txt,text/plain,application/json" aria-label="Fichier de sauvegarde">' +
'<textarea id="bkTa" class="bkta" rows="5" placeholder="Colle ici le texte de la sauvegarde" aria-label="Texte à restaurer">' + esc(bkTxt) + '</textarea>' +
'<div class="btnrow">' + cpBtn('Analyser', 'bkScan') + '</div>';
if (bkInfo && bkInfo.err) h += '<p class="bkerr" role="alert">' + esc(bkInfo.err) + '</p>';
else if (bkInfo) {
var n = bkInfo.n, rows = [['lib', 'Bibliothèque : ' + n.lib + ' fiche(s)', n.lib], ['items', 'Objets : ' + n.items, n.items], ['journal', 'Journal : ' + n.journal + ' séance(s)', n.journal], ['tracks', 'Musiques : ' + n.tracks, n.tracks], ['playlists', 'Playlists : ' + n.playlists, n.playlists], ['notes', 'Notes des joueuses : ' + n.notes, n.notes], ['camp', 'Caisse, missions, réputation, lance' + (n.camp ? '' : ' (absent)'), n.camp], ['combat', 'Combat en cours : ' + (n.combat < 0 ? 'absent' : n.combat + ' combattant(s)') + ' (remplace le combat actuel)', n.combat >= 0 ? 1 : 0]];
h += '<div class="bkprev"><p class="hint">Sauvegarde du ' + esc(String(bkInfo.d.at || '').slice(0, 16).replace('T', ' à ')) + (bkInfo.d.noimg ? ' · sans images (les images actuelles sont gardées)' : '') + '</p>';
rows.forEach(function (r) { h += '<label class="rowf"><input type="checkbox" data-cpc="bkSel" data-p="' + r[0] + '"' + (bkSel[r[0]] && r[2] ? ' checked' : '') + (r[2] ? '' : ' disabled') + '> ' + esc(r[1]) + '</label>'; });
h += '<div class="btnrow">' + cpBtn(armed === 'bkApply' ? 'Confirmer la restauration ?' : 'Restaurer', 'bkApply', null, armed === 'bkApply' ? 'danger armed' : 'primary') + '</div></div>';
}
if (bkMsg) h += '<p class="hint' + (/Attention, sauvegarde incomplète/.test(bkMsg) ? ' err' : '') + '" role="status">' + esc(bkMsg) + '</p>';
return h + '</div></section>';
}
function bkApply() {
var d = bkInfo.d, c = { lib: 0, items: 0, journal: 0 };
function obj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
if (bkSel.lib && Array.isArray(d.lib)) d.lib.forEach(function (x) {
if (!obj(x)) return;
var id = String(x.id || uid());
if (d.noimg) { var o = libById(id); x = Object.assign({}, x, { img: o ? o.img : '' }); }
libSave(normLib(x, id)); c.lib++;
});
if (bkSel.items && Array.isArray(d.items)) d.items.forEach(function (x) {
if (!obj(x)) return;
var id = String(x.id || uid());
if (d.noimg) { var o = null; items.forEach(function (q) { if (q.id === id) o = q; }); x = Object.assign({}, x, { img: o ? o.img : '' }); }
itemSave(normItem(x, id)); c.items++;
});
if (bkSel.journal && Array.isArray(d.journal)) d.journal.forEach(function (x) {
if (!obj(x)) return;
cpJSave({ id: String(x.id || 'j' + Date.now().toString(36) + uid().slice(0, 3)), title: String(x.title || ''), date: String(x.date || ''), text: String(x.text || ''), ord: int(x.ord, 0), pub: !!x.pub }); c.journal++;
});
var c2 = { notes: 0, playlists: 0, tracks: 0 };
if (bkSel.tracks && Array.isArray(d.tracks) && snd.tkCol) d.tracks.forEach(function (t) { if (!obj(t) || !t.id || !t.aid) return; try { snd.tkCol.doc(String(t.id)).set({ name: String(t.name || ''), aid: String(t.aid), size: int(t.size, 0), cat: String(t.cat || 'Musique'), at: int(t.at, Date.now()), ct: String(t.ct || ''), enc: String(t.enc || ''), mt: String(t.mt || ''), dur: int(t.dur, 0) }); c2.tracks++; } catch (e) { /* ignoré */ } });
if (bkSel.playlists && Array.isArray(d.playlists) && snd.plCol) d.playlists.forEach(function (x) { if (!obj(x) || !x.id) return; try { snd.plCol.doc(String(x.id)).set({ name: String(x.name || ''), tids: Array.isArray(x.tids) ? x.tids.map(String) : [], loop: !!x.loop, shuf: !!x.shuf, upd: Date.now() }); c2.playlists++; } catch (e) { /* ignoré */ } });
if (bkSel.notes && Array.isArray(d.notes)) c2.notes += nRestore(d.notes);
if (bkSel.camp && obj(d.camp)) { cpS = cpNorm(d.camp); cpSave(); }
if (bkSel.combat && obj(d.combat) && Array.isArray(d.combat.combatants)) { S = normalize(d.combat); undoStack = []; redoStack = []; save(); render(); }
bkMsg = 'Restauré : ' + c.lib + ' fiche(s), ' + c.items + ' objet(s), ' + c.journal + ' séance(s)' + (bkSel.camp && obj(d.camp) ? ', campagne' : '') + (bkSel.combat ? ', combat' : '') + (c2.tracks ? ', ' + c2.tracks + ' musique(s)' : '') + (c2.playlists ? ', ' + c2.playlists + ' playlist(s)' : '') + (c2.notes ? ', ' + c2.notes + ' note(s)' : '') + '.';
bkInfo = null; bkTxt = ''; if ($('bkTa')) $('bkTa').value = '';
}
/* module absent ou en panne : jamais une sauvegarde incomplète sans le dire */
function bkManque() {
var l = [];
try { if (!Array.isArray(window.tylNotes.toutes())) l.push('les notes des joueuses'); } catch (e) { l.push('les notes des joueuses'); }
if (!window.tylSon || typeof window.tylSon.attach !== 'function') l.push('les playlists et la musique');
if (!tylOb) l.push('les objets magiques');
return l.length ? 'Attention, sauvegarde incomplète : il manque ' + l.join(' et ') + '. Recharge la page (Ctrl+F5), puis recommence.' : '';
}
function bkAct(a, p) {
if (a === 'bkGen') { bkOut = JSON.stringify(bkBuild()); bkMsg = bkManque(); cpRender(); }
else if (a === 'bkCopy') {
var ta = $('bkOut');
var done = function () { bkMsg = ('Texte copié. ' + bkManque()).trim(); cpRender(); };
var fail = function () { if (ta) { ta.focus(); ta.select(); } bkMsg = 'Copie bloquée : texte sélectionné, copie-le à la main.'; };
try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(bkOut).then(done, fail); else fail(); } catch (e) { fail(); }
}
else if (a === 'bkScan') { if ($('bkTa')) bkTxt = $('bkTa').value; bkMsg = ''; bkInfo = bkParse(bkTxt); cpRender(); }
else if (a === 'bkApply') {
if (!bkInfo || bkInfo.err || isOwner === false) return;
if (confirmed('bkApply')) { bkApply(); }
cpRender();
}
}
function renderCamp() { if (view === 'camp' && role !== 'joueur') cpRender(); }
cpLoadLocal(); cpJLocal();

/* Notes des joueuses : notes.js. Absent ou en erreur : ces entrées ne rendent rien, le reste du site continue. */
try { if (window.tylNotes) window.tylNotes.bind({ $: $, esc: esc, int: int, myEntry: function () { return myEntry(); }, snapDoc: snapDoc, para: cpPara, confirmed: confirmed, armed: function () { return armed; }, campagne: function () { cpRender(); }, role: function () { return role; }, viewer: function () { return myViewer; }, pid: function () { return pv.pid; }, syncState: function () { return syncState; } }); } catch (e) { /* ignoré */ }
function renderPvNotes() { try { window.tylNotes.rendre(); } catch (e) { /* ignoré */ } }
function nAttach(db) { try { window.tylNotes.attach(db); } catch (e) { /* ignoré */ } }
function nLocal() { try { window.tylNotes.local(); } catch (e) { /* ignoré */ } }
function nCount() { try { return window.tylNotes.count(); } catch (e) { return 0; } }
function nNewCount() { try { return window.tylNotes.nouvelles(); } catch (e) { return 0; } }
function cpNotesHTML() { try { return window.tylNotes.mjHTML(); } catch (e) { return ''; } }
function nAll() { try { return window.tylNotes.toutes(); } catch (e) { return []; } }
function nRestore(list) { try { return window.tylNotes.restaurer(list); } catch (e) { return 0; } }
function nMes() { try { return window.tylNotes.mes(); } catch (e) { return []; } }
function nCats() { try { return window.tylNotes.categories(); } catch (e) { return []; } }
function nDelete(id) { try { window.tylNotes.effacer(id); } catch (e) { /* ignoré */ } }
function nNoter(titre, texte, cat, e, id) { try { return window.tylNotes.noter(titre, texte, cat, e, id); } catch (x) { return { id: id || '', fin: Promise.resolve('Notes indisponibles.') }; } }

/* Son et musique : son.js. Absent ou en erreur : pas de son, le reste du site continue. L'objet snd reste ici : l'éditeur de plan (assets) et la sauvegarde (pls, tracks) le lisent. */
var snd = { ctx: null, on: false, muted: false, mv: 0.8, fv: 0.9, au: null, cur: '', st: null, lastFx: null, tracks: [], pls: [], plCol: null, pe: null, docRef: null, tkCol: null, assets: null, msg: '', sig: '', busy: false, res: {}, loading: {}, fail: {}, skew: 0, lead: 1000, tm: 0, syncCol: null, ans: {}, samples: [], pend: 0, syncOn: false, pq: false, fav: [], tab: 'scenes', fade: true, lib: false, q: '', mf: 'all', xc: 'all', ft: 0, chgTm: 0, chgAt: 0 };
try { if (window.tylSon) window.tylSon.bind({ $: $, esc: esc, int: int, uid: uid, mayProcess: mayProcess, confirmed: confirmed, snapDoc: snapDoc, snd: snd, role: function () { return role; }, armed: function () { return armed; }, myViewer: function () { return myViewer; } }); } catch (e) { /* ignoré */ }
function renderSnd() { try { window.tylSon.render(); } catch (e) { /* ignoré */ } }
function pvSndOpen(on) { try { window.tylSon.pvOpen(on); } catch (e) { /* ignoré */ } }

var mt = { tk: '', m: 'main', rid: '', hold: '', timer: 0, sig: '', note: '', tgt: '', warn: '' };
function mtClear() { if (mt.timer) { clearTimeout(mt.timer); mt.timer = 0; } mt.sig = ''; }
function mtSt() {
var tk = S.activeId + ':' + S.round;
if (mt.tk !== tk) { mt.tk = tk; mt.m = 'main'; mt.rid = ''; mt.note = ''; mt.hold = ''; mt.tgt = ''; mt.warn = ''; mtClear(); if (typeof mjm === 'object' && mjm && byId(S.activeId)) mjm.sel = S.activeId; }
return mt;
}
function mtMine(a) { return !!a && a.kind === 'mj' && !a.owner; }
function mtOwns(id) { var a = byId(S.activeId); return !!(a && ((id === a.id && mtMine(a)) || ((mt.m === 'rea' || mt.m === 'leg') && id === mt.rid))); }
function mtSegs(c) { return ctext(c).split(/[\n·|;]/).map(function (x) { return x.replace(/^[•\-\s*]+/, '').trim(); }).filter(Boolean); }
function mtName(l) { return l.split(/\s*[.:(]/)[0].trim().slice(0, 60); }
function dStrip(n) { return String(n || '').replace(/\s*\((?:co[uû]te\s*)?\d\s*actions?\)\s*/i, ' ').replace(/\.$/, '').trim(); }
function mtBonus(c) {
var d0 = dOf(c);
if (d0) return (d0.bo || []).filter(function (x) { return x[0]; }).map(function (x) { return { n: dStrip(x[0]) + (/d[ée]sengag/i.test(x[1]) ? ' (se désengager)' : ''), dis: /d[ée]sengag/i.test(x[0] + ' ' + x[1]), t: dFlat(x[1]).slice(0, 200) }; });
var out = [], seen = {};
mtSegs(c).forEach(function (l) {
var n = '';
if (/fuite agile/i.test(l)) n = 'Fuite agile (se désengager ou se cacher)';
else if (/action bonus/i.test(l) && !/^actions? bonus\s*$/i.test(l)) n = mtName(l) || 'Action bonus';
if (n && !seen[n]) { seen[n] = 1; out.push({ n: n, dis: /fuite agile|d[ée]sengag/i.test(l) }); }
});
return out;
}
function mtReact(c) {
var d0 = dOf(c);
if (d0) return (d0.rx || []).filter(function (x) { return x[0]; }).map(function (x) { return { n: dStrip(x[0]), t: dFlat(x[1]).slice(0, 200) }; });
var out = [], seen = {};
mtSegs(c).forEach(function (l) {
if (/action bonus/i.test(l) || !/r[ée]action|^parade\b|^riposte\b/i.test(l)) return;
var n = mtName(l) || 'Réaction';
if (!seen[n]) { seen[n] = 1; out.push({ n: n }); }
});
return out;
}
function mtLegActs(c) {
var d0 = dOf(c);
if (d0 && d0.lg && d0.lg.length) {
return d0.lg.filter(function (x) { return x[0]; }).map(function (x) {
var cm = /co[uû]te\s*(\d)|\((\d)\s*actions?\)/i.exec(x[0] + ' ' + x[1]);
return { n: dStrip(x[0]), cost: cm ? Math.min(3, int(cm[1] || cm[2], 1)) : 1, t: dFlat(x[1]).slice(0, 300) || x[0] };
}).slice(0, 10);
}
var L = ctext(c).split('\n'), out = [], on = false, i;
for (i = 0; i < L.length; i++) {
var l = L[i].trim();
if (!l) { if (on && out.length) break; continue; }
if (!on) { if (/^[•\-\s#*]*actions? légendaires?\b/i.test(l)) on = true; continue; }
if (/^[•\-\s#*]*(réactions?|actions? de repaire|effets? régionaux|actions?)\s*[:.]?\s*$/i.test(l)) break;
var t = l.replace(/^[•\-\s*]+/, ''), cost = /co[uû]te\s*(\d)|\((\d)\s*actions?\)/i.exec(t), nm = mtName(t);
if (nm) out.push({ n: nm, cost: cost ? Math.min(3, int(cost[1] || cost[2], 1)) : 1, t: t.slice(0, 170) });
if (out.length >= 8) break;
}
return out;
}
function flowPending(id) { var f = flows[id]; return !!f && (f.step === 'ask' || f.step === 'save' || (f.step === 'res' && !f.applied)); }
function mtIncap(c) { return !!c && (c.hp <= 0 || condHas(c, INCAP)); }
function mtActSpent(c) { var e = ecoOf(c); return !!e.a && !(e.n > 0 && e.n < extraAtk(c)); }
function mtDone(a) {
if (!mtMine(a)) return false;
if (flowPending(a.id)) return false;
if (mtIncap(a)) return true;
var e = ecoOf(a);
return mtActSpent(a) && (!!e.b || !mtBonus(a).length) && (!!e.r || !mtReact(a).length);
}
function mtAuto(a) {
var s = mt;
if (true) { mtClear(); return; } /* fin de tour automatique des monstres désactivée : le MJ garde le contrôle */
if (!a || !mayProcess() || s.hold === s.tk || S.won || !mtDone(a)) { mtClear(); return; }
var sig = s.tk + '|' + JSON.stringify(a.eco) + '|' + a.hp + '|' + (a.conds || []).join(',');
if (s.timer && s.sig === sig) return;
mtClear(); s.sig = sig;
s.timer = setTimeout(function () {
s.timer = 0;
var cur = byId(S.activeId);
if (!cur || cur.id !== a.id || s.hold === s.tk || !mtDone(cur)) return;
logLine(cur.name + ' : plus rien à dépenser, fin du tour automatique');
step(1);
}, 4000);
}
function mtTgtDef(a) {
var cur = mt.tgt && byId(mt.tgt);
if (cur && cur.id !== a.id && cur.hp > 0) return cur.id;
var opp = S.combatants.filter(function (x) { return x.id !== a.id && x.hp > 0 && (x.kind === 'pj') !== (a.kind === 'pj'); });
mt.tgt = opp.length === 1 ? opp[0].id : '';
return mt.tgt;
}
function mtTgtHTML(a) {
var cur = mtTgtDef(a), opts = S.combatants.filter(function (x) { return x.id !== a.id; });
return '<div class="mt-tgt"><label for="mtTgt">Cible</label><select id="mtTgt" data-mtt aria-label="Cible de l\'attaque"><option value="">— Choisis la cible —</option>' + opts.map(function (x) {
var dist = mapOn() && a.p && x.p ? ' · à ' + cheb2(a, x) + ' c.' : '';
return '<option value="' + esc(x.id) + '"' + (cur === x.id ? ' selected' : '') + (x.hp <= 0 && cur !== x.id ? ' disabled' : '') + '>' + esc(x.name) + ' (CA ' + x.ac + ', ' + x.hp + '/' + x.max + ' PV)' + dist + (x.hp <= 0 ? ' · à terre' : '') + '</option>';
}).join('') + '</select></div>';
}
function mtAfter(key) {
var a = byId(S.activeId);
if (!a || a.id !== key || !mtMine(a)) return;
var s = mtSt();
s.m = !ecoCan(a, 'a', { atk: true }) && !mtIncap(a) ? 'atk' : 'main';
}
function mtBtn(k, lbl, dis, cl) { return '<button type="button" class="btn sm' + (cl ? ' ' + cl : '') + '" data-mtp="' + esc(k) + '"' + (dis ? ' disabled' : '') + '>' + lbl + '</button>'; }
function mtAtkLine(x) { return '<b>' + esc(x.n) + '</b> ' + sgn(x.b) + (x.dmg.length ? ' · ' + x.dmg.map(function (d0) { return esc(d0.d + (d0.t ? ' ' + d0.t : '')); }).join(' + ') : ''); }
function mtHTML(a) {
if (mjPoke()) return '<div class="mtp"><div class="mt-head">Round ' + S.round + ' · tour de <b>' + esc(a.name) + '</b> <span class="muted">CA ' + a.ac + ' · PV ' + a.hp + '/' + a.max + '</span></div><div class="mt-sum">Le menu du tour est dans la scène, juste au-dessus. <button type="button" class="btn sm" data-mtp="poke:0">Vue classique</button></div></div>';
var s = mtSt(), ec = ecoOf(a), mine = mtMine(a), inc = mtIncap(a), ex = extraAtk(a), lg = lgOf(a), bl = mtBonus(a), rl = mtReact(a);
var h = '<div class="mtp"><div class="mt-head">Round ' + S.round + ' · tour de <b>' + esc(a.name) + '</b> <span class="muted">CA ' + a.ac + ' · PV ' + a.hp + '/' + a.max + '</span></div>';
var spent = mtActSpent(a), mvTxt = mapOn() && a.p ? '👣 Déplacement ' + mvLeft(a) + '/' + mvTotal(a) + ' cases' : '👣 Vitesse ' + esc(spdStr(a) || '9 m');
h += '<div class="ecobar" role="group" aria-label="Actions du tour">' +
'<span class="ecop' + (spent ? ' used' : '') + '">Action' + (ec.n ? ' · ' + ec.n + (ex > 1 ? '/' + ex : '') + ' attaque' + (ec.n > 1 ? 's' : '') : '') + '</span>' +
(bl.length || ec.b ? '<span class="ecop' + (ec.b ? ' used' : '') + '">Action bonus</span>' : '<span class="ecop none">Pas d\'action bonus</span>') +
(rl.length || ec.r ? '<span class="ecop' + (ec.r ? ' used' : '') + '">Réaction</span>' : '<span class="ecop none">Pas de réaction</span>') +
'<span class="ecop info">' + mvTxt + (a.dash ? ' (Foncer)' : '') + '</span>' +
(lg ? '<span class="ecop info">★ Légendaires ' + (lg.max - lg.used) + '/' + lg.max + '</span>' : '') + '</div>';
var left = [];
if (!spent) left.push('action'); if (bl.length && !ec.b) left.push('action bonus'); if (rl.length && !ec.r) left.push('réaction');
h += '<div class="mt-sum">' + (!mine ? 'Tour d\'une joueuse : elle joue depuis son écran.' : inc ? '⚠ ' + esc(a.name) + ' ne peut pas agir (' + (a.hp <= 0 ? 'à 0 PV' : esc(a.conds.filter(function (x) { return INCAP.indexOf(x) >= 0; }).join(', '))) + ').' : flowPending(a.id) ? 'Termine l\'attaque en cours (applique ou ferme le résultat) avant de passer au suivant.' : left.length ? 'Il reste : ' + left.join(', ') + '.' : 'Rien à dépenser : le tour peut se terminer.') + '</div>';
if (s.note) h += '<div class="mt-note">' + esc(s.note) + '</div>';
if (mine) h += '<div class="mt-opt"><button type="button" class="chip' + (mjAutoOn ? ' on' : '') + '" data-mtp="auto" aria-pressed="' + mjAutoOn + '">Appliquer les dégâts directement (si touché)</button></div>';
if (false && mine && mayProcess() && s.hold !== s.tk && mtDone(a)) h += '<div class="mt-auto">⏭ Fin du tour automatique dans un instant. ' + mtBtn('hold', 'Attendre', false) + '</div>';
if (mine) {
var canA = !inc && !ecoCan(a, 'a', { atk: true }), canAny = !inc && !ecoCan(a, 'a'), canB = !inc && !ecoCan(a, 'b'), at = atksFor(a);
if (s.m === 'main' || s.m === 'rea' || s.m === 'leg') {
h += '<div class="mt-grid">' + mtBtn('m:atk', '⚔ Attaquer', !canA, 'atk') + mtBtn('m:act', '🛡 Actions', !canAny && !(ec.a && ec.g < 2)) + mtBtn('m:bon', '⚡ Action bonus', !canB) + mtBtn('m:mv', '👣 Déplacement', false) + mtBtn('end', '⏭ Terminer le tour', false, 'primary') + '</div>';
} else {
h += '<div class="mt-grid">' + mtBtn('m:main', '↩ Retour', false) + mtBtn('end', '⏭ Terminer le tour', false, 'primary') + '</div>';
}
if (s.m === 'atk') {
var m0 = advMode[a.id] || 'n', pend = flowPending(a.id);
canA = canA && !pend;
h += '<div class="mt-sec"><b>Attaquer</b><span class="muted"> · choisis la cible une fois' + (mapOn() ? ' (ou touche son pion sur la carte)' : '') + ', puis l\'attaque : touché ou raté est calculé d\'après sa CA.</span>' + mtTgtHTML(a) + (pend ? '<p class="hint" style="margin:0">Applique ou ferme le résultat ci-dessous avant l\'attaque suivante.</p>' : '') + '<div class="chips" role="group" aria-label="Avantage">' + [['n', 'Normal'], ['a', 'Avantage'], ['d', 'Désavantage']].map(function (x) {
return '<button type="button" class="chip' + (m0 === x[0] ? ' on' : '') + '" data-mtp="adv:' + x[0] + '" aria-pressed="' + (m0 === x[0]) + '">' + x[1] + '</button>';
}).join('') + '</div>' + (at.length ? '<div class="atklist">' + at.map(function (x, i) { return '<button type="button" class="btn sm atk" data-mtp="atk:' + i + '"' + (canA ? '' : ' disabled') + '>' + mtAtkLine(x) + '</button>'; }).join('') + '</div>' : '<p class="hint">Aucune attaque détectée. Écris-les dans les notes de la bibliothèque, par exemple « Griffe +4 (1d6+3 tranchant) ».</p>') + multiHTML(a, at) + '</div>';
} else if (s.m === 'act') {
h += '<div class="mt-sec"><b>Actions</b><div class="mt-grid">' + ['Esquive', 'Foncer', 'Se désengager', 'Se cacher', 'Aider', 'Se tenir prêt', 'Utiliser un objet'].map(function (x) { return mtBtn('std:' + x, x, !canAny); }).join('') + mtBtn('xa:0', '➕ Action supplémentaire', !(ec.a && ec.g < 2)) + '</div></div>';
} else if (s.m === 'bon') {
h += '<div class="mt-sec"><b>Action bonus</b>' + (bl.length ? '' : '<span class="muted"> · aucune action bonus détectée sur la fiche : utilise « Autre » si tu en as une.</span>') + '<div class="mt-grid">' + bl.map(function (x, i) { return mtBtn('bon:' + i, esc(x.n), !canB); }).join('') + mtBtn('bon:g', 'Autre action bonus', !canB) + '</div></div>';
} else if (s.m === 'mv') {
h += '<div class="mt-sec"><b>Déplacement</b><p class="hint" style="margin:4px 0">Se déplacer n\'est pas une action : on bouge avant, après ou pendant son action, et on peut fractionner. Foncer (une action) double la distance.</p>' +
(mapOn() && a.p ? '<p style="margin:4px 0">Reste <b>' + mvLeft(a) + '/' + mvTotal(a) + '</b> cases (' + fmtM(mvLeft(a)) + ')' + (a.md ? ' · déplacement terminé' : '') + '.</p>' : '<p class="hint" style="margin:4px 0">Pas de carte : annonce le déplacement à l\'oral.</p>') +
'<div class="mt-grid">' + (mapOn() && a.p ? mtBtn('mv:open', '🗺 Ouvrir la carte, pion sélectionné', false) : '') + mtBtn('mv:done', a.md ? 'Déplacement terminé ✓' : 'Déplacement terminé', !!a.md) + '</div></div>';
}
} else {
h += '<div class="mt-grid">' + mtBtn('end', '⏭ Terminer son tour', false, 'primary') + '</div>';
}
var fids = [];
if (mine) fids.push(a.id);
if ((s.m === 'rea' || s.m === 'leg') && s.rid && fids.indexOf(s.rid) < 0) fids.push(s.rid);
fids.forEach(function (id) { if (flows[id]) h += flowHTML(id); });
return h.replace('<div class="mtp">', '<div class="mtp">' + legAskHTML()) + oaMjHTML() + mtSide(a) + '</div>';
}
var mjPk = true;
try { if (localStorage.getItem('tylchronicle-mjpoke') === '0') mjPk = false; } catch (e) { mjPk = true; }
function mjPoke() { var b = $('mjSceneBox'); return !simple() && !!mjPk && role !== 'joueur' && !!b && b.open; }
var _renderBar95 = renderBar;
renderBar = function () { _renderBar95(); if (mjPoke()) scRender($('mjScene'), 'mj'); };
var PK_SKIP = /^(vitesse|for\s|résistances?\b|immunités?|vulnérabilités?|sauvegardes?\b|compétences?|langues?|sens\b|vision|perception|attaques? multiples?|multiattaque|légendaire\s*$|résistance légendaire|seul)/i;
function mtEffect(t) {
var sv = '', dc = 0, m = /(?:JdS|sauvegarde)\s*(?:de\s+)?(For|Dex|Con|Int|Sag|Cha)[a-zéèê]*\s*,?\s*DD\s*(\d+)/i.exec(t);
if (m) { sv = m[1].slice(0, 3).toUpperCase(); dc = int(m[2], 10); }
else { m = /DD\s*(\d+)\s*\(?\s*(?:JdS\s*)?(For|Dex|Con|Int|Sag|Cha)/i.exec(t); if (m) { sv = m[2].slice(0, 3).toUpperCase(); dc = int(m[1], 10); } }
var parts = [], re = /(\d+d\d+(?:\s*[+−-]\s*\d+)?)\)?\s*(?:d[ée]g[âa]ts?\s+)?(?:d[e'’]\s*)?(contondant|tranchant|perforant|feu|froid|foudre|tonnerre|poison|acide|nécrotique|radiant|force|psychique)?/gi, mm;
while ((mm = re.exec(t)) && parts.length < 4) parts.push({ d: mm[1].replace(/\s/g, ''), t: mm[2] || '' });
return { sv: sv, dc: dc, parts: parts, half: /moiti[eé]/i.test(t), heal: !sv && parts.length > 0 && /r[ée]cup[eè]re|regagne|soigne|rend\s+\d+d\d+\s*(?:\+\s*\d+\s*)?PV/i.test(t) };
}
function mtSpecials(c) {
var L = ctext(c).split(/\n|\s\|\s/), out = [], seen = {}, atn = atksFor(c).map(function (x) { return x.n.toLowerCase(); }), caps = capsOf(c), i;
for (i = 0; i < L.length; i++) {
var l = L[i].replace(/^[•\-\s*#]+/, '').trim();
if (/^(actions? légendaires?|actions? de repaire|effets? régionaux)\b/i.test(l)) break;
if (l.length < 6 || PK_SKIP.test(l) || /[+−-]\d+\s*\(/.test(l) || /\bFP\s*\d/.test(l)) continue;
var nm = mtName(l), low = nm.toLowerCase();
if (!nm || seen[low] || /^\d/.test(nm)) continue;
if (/^(réduit|réduction|résistances?|immunités?|vulnérabilités?|sens|langues?)\b/i.test(nm)) continue;
if (atn.some(function (n) { return low.indexOf(n) === 0 || n.indexOf(low) === 0; })) continue;
var cap = null;
caps.forEach(function (p) { if (p.k.toLowerCase() === low) cap = p; });
if (!cap && !/JdS|sauvegarde|DD\s*\d|\d+d\d+|action|réaction|souffle|vortex|cône|rayon|recharge/i.test(l)) continue;
seen[low] = 1;
out.push({ n: nm, t: l.slice(0, 230), cap: cap, kind: /action bonus/i.test(l.slice(0, 70)) ? 'b' : /\(réaction\)|^réaction|, réaction\b/i.test(l.slice(0, 80)) ? 'r' : 'a', fx: mtEffect(l) });
if (out.length >= 14) break;
}
return out;
}
function mtLair(c) {
var L = ctext(c).split('\n'), out = [], on = false, i;
for (i = 0; i < L.length; i++) {
var l = L[i].trim();
if (!l) { if (on && out.length) break; continue; }
if (!on) { if (/^[•\-\s#*]*actions? de repaire\b/i.test(l)) on = true; continue; }
if (/^[•\-\s#*]*(réactions?|actions? légendaires?|effets? régionaux|actions?)\s*[:.]?\s*$/i.test(l)) break;
var t = l.replace(/^[•\-\s*]+/, ''), nm = mtName(t);
if (nm) out.push({ n: nm, t: t.slice(0, 200) });
if (out.length >= 6) break;
}
return out;
}
function legWhy(lc) {
if (!lc) return 'aucune créature';
if (S.activeId === lc.id) return 'C\'est son tour : une action légendaire se joue à la fin du tour d\'un autre combattant.';
if (mtIncap(lc)) return lc.name + ' ne peut pas agir (état ou 0 PV).';
if (rlOn('surp') && condHas(lc, 'Surpris')) return lc.name + ' est surpris : pas d\'action légendaire avant la fin de son premier tour.';
return '';
}
function legAskOn() { try { return localStorage.getItem('tylchronicle-legask') !== '0'; } catch (e) { return true; } }
function legElig() {
if (!S.activeId || !byId(S.activeId)) return [];
return S.combatants.filter(function (c) { var l = lgOf(c); return c.kind === 'mj' && !c.owner && c.hp > 0 && l && l.max - l.used > 0 && !legWhy(c); });
}
function legAskHTML() {
var s = mtSt();
if (s.legAsk !== s.tk || !S.activeId) return '';
var el = legElig(), a = byId(S.activeId);
return '<div class="pk-alert leg-ask">★ <b>Fin du tour de ' + esc(a ? a.name : '') + '</b>' + (el.length ? ' : ' + el.map(function (c) { var l = lgOf(c); return '<button type="button" class="chip' + (s.m === 'leg' && s.rid === c.id ? ' on' : '') + '" data-mtp="m:leg:' + esc(c.id) + '">' + esc(c.name) + ' ' + (l.max - l.used) + '/' + l.max + '</button>'; }).join(' ') + ' peut jouer une action légendaire maintenant.' : ' : plus d\'action légendaire disponible.') +
' <button type="button" class="btn sm primary" data-mtp="legpass">Passer au tour suivant ›</button> <button type="button" class="chip" data-mtp="legoff">Ne plus demander</button></div>';
}
function stepGate(dir) {
if (dir !== 1 || !S.activeId || !byId(S.activeId) || !legAskOn()) { step(dir); return; }
var s = mtSt(), el = legElig();
if (el.length && s.legAsk !== s.tk) {
s.legAsk = s.tk; s.m = 'leg'; s.rid = el[0].id; s.note = '';
renderBar(); renderMjScene(); try { renderList(); } catch (e) { /* ignoré */ }
return;
}
s.legAsk = ''; step(dir);
}
function pkLres(c) { var r = []; capsOf(c).forEach(function (p, i) { if (p.t === 'jr' && /résistance légendaire/i.test(p.k)) r.push({ p: p, i: i, left: p.max - Math.min(p.max, int(c.pw && c.pw[p.k], 0)) }); }); return r; }
function pkB(k, lbl, dis, cl) { return '<button type="button" class="sc-btn ' + (cl || '') + '" data-mtp="' + esc(k) + '"' + (dis ? ' disabled' : '') + '>' + lbl + '</button>'; }
function pkRow(k, nm, tag, desc, dis, attr) { return '<button type="button" class="sc-row-btn" ' + (attr || 'data-mtp="' + esc(k) + '"') + (dis ? ' disabled' : '') + '><b>' + nm + '</b>' + (tag ? '<span class="t">' + tag + '</span>' : '') + (desc ? '<span class="d">' + esc(desc) + '</span>' : '') + '</button>'; }
function pkTarget(a) {
var cur = mtTgtDef(a), t = cur ? byId(cur) : null;
return '<div class="pk-tgt">🎯 Cible : ' + (t ? '<b>' + esc(t.name) + '</b> · CA ' + acNow(t) + ' · ' + t.hp + '/' + t.max + ' PV' + (mapOn() && a.p && t.p ? ' · à ' + cheb2(a, t) + ' c.' : '') : '<i>aucune pour l\'instant</i>') + '</div><span class="sc-lbl">' + (mapOn() ? 'Touche le pion de la cible sur la carte, ou choisis-la ici :' : 'Touche une créature dans la scène, ou choisis-la ici :') + '</span>' + mtTgtHTML(a);
}
function pkChips(arr, cur, mk) { return '<div class="pk-chips">' + arr.map(function (x) { return '<button type="button" class="chip' + (cur === x[0] ? ' on' : '') + '" data-mtp="' + esc(mk(x)) + '" aria-pressed="' + (cur === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
function mjMenuHTML(a) {
var s = mtSt(), mine = mtMine(a), inc = mtIncap(a), ec = ecoOf(a), ex = extraAtk(a), lg = lgOf(a), bl = mtBonus(a), rl = mtReact(a);
var h = '<div class="sc-menu pk" role="group" aria-label="Menu du monstre"><div class="pk-head"><b>' + esc(a.name) + '</b><span class="sc-lbl">CA ' + a.ac + ' · PV ' + a.hp + '/' + a.max + '</span><button type="button" class="chip" data-mtp="poke:0">Vue classique</button></div>';
var back = pkB('m:main', '↩ Retour', false, 'back');
var legs = S.combatants.filter(function (c) { return c.kind === 'mj' && !c.owner && c.hp > 0 && lgOf(c); });
var lairs = S.combatants.filter(function (c) { return c.kind === 'mj' && !c.owner && c.hp > 0 && mtLair(c).length; });
var reas = S.combatants.filter(function (c) { return c.kind === 'mj' && c.hp > 0 && !mtIncap(c) && !ecoCan(c, 'r'); });
if (mine) {
h += '<div class="ecobar" role="group" aria-label="Actions du tour"><span class="ecop' + (mtActSpent(a) ? ' used' : '') + '">Action' + (ec.n ? ' · ' + ec.n + (ex > 1 ? '/' + ex : '') + ' attaque' + (ec.n > 1 ? 's' : '') : '') + '</span>' +
'<span class="ecop' + (ec.b ? ' used' : '') + '">Action bonus</span><span class="ecop' + (ec.r ? ' used' : '') + '">Réaction</span>' +
'<span class="ecop info">' + (mapOn() && a.p ? '👣 ' + mvLeft(a) + '/' + mvTotal(a) + ' cases' : '👣 ' + esc(spdStr(a) || '9 m')) + (a.dash ? ' (Foncer)' : '') + '</span>' +
(lg ? '<span class="ecop info">★ ' + (lg.max - lg.used) + '/' + lg.max + '</span>' : '') + '</div>';
var rcw = capsOf(a).filter(function (p) { return p.t === 'rc' && int(a.pw && a.pw[p.k], 0); });
if (rcw.length && s.m === 'main') h += '<div class="pk-alert">⏳ En recharge : ' + rcw.map(function (p) { var n0 = rcLeft(a, p.k); return esc(p.k) + ' (' + n0 + ' tour' + (n0 > 1 ? 's' : '') + ') <button type="button" class="chip" data-pw="rcnow" data-id2="' + esc(a.id) + '" data-k="' + esc(p.k) + '">Recharger maintenant</button>'; }).join(' · ') + '</div>';
} else h += '<span class="sc-lbl">Tour de ' + esc(a.name) + ' (joueuse) : elle joue depuis son écran. Tes monstres peuvent quand même agir entre les tours.</span>';
if (s.note) h += '<div class="pk-err">' + esc(s.note) + '</div>';
if (false && mine && !inc && mayProcess() && s.hold !== s.tk && mtDone(a)) h += '<div class="pk-alert">⏭ Fin du tour automatique dans un instant. <button type="button" class="chip" data-mtp="hold">Attendre</button></div>';
if (mine && flows[a.id]) { h += '<div class="mt-flowbox">' + flowHTML(a.id); var ff = flows[a.id]; if (ff.aoe && ff.step === 'done') h += '<div class="btnrow"><button type="button" class="btn sm" data-mtp="aoe2">➕ Autre cible (même jet)</button></div>'; h += '</div>'; }
if ((s.m === 'rea' || s.m === 'leg') && s.rid && s.rid !== a.id && flows[s.rid]) h += '<div class="mt-flowbox">' + flowHTML(s.rid) + '</div>';
h = legAskHTML() + h;
var canA = mine && !inc && !ecoCan(a, 'a', { atk: true }), canAny = mine && !inc && !ecoCan(a, 'a'), canB = mine && !inc && !ecoCan(a, 'b'), pend = mine && flowPending(a.id);
var sps = mine ? mtSpecials(a) : [], m = s.m;
if (!mine && (m === 'atk' || m === 'cap' || m === 'act' || m === 'bon' || m === 'mv')) m = 'main';
if (m === 'atk' && mine) {
var at = atksFor(a), m0 = advMode[a.id] || 'n', txt = ctext(a), marker = /attaques? multiples?|multiattaque|attaque suppl[ée]mentaire/i.test(txt);
h += '<b>⚔ Attaquer</b>' + pkTarget(a) + pkChips([['n', 'Normal'], ['a', 'Avantage'], ['d', 'Désavantage']], m0, function (x) { return 'adv:' + x[0]; });
h += '<div class="sc-list">' + (at.length ? at.map(function (x, i) { return pkRow('atk:' + i, esc(x.n) + ' ' + sgn(x.b), '', (x.dmg.length ? 'Dégâts : ' + x.dmg.map(function (d0) { return d0.d + (d0.t ? ' ' + d0.t : ''); }).join(' + ') : 'Dégâts non renseignés') + ' · d20 ' + sgn(x.b) + ' contre la CA', !canA || pend); }).join('') : '<p style="margin:0">Aucune attaque détectée. Écris-les dans les notes de la bibliothèque, par exemple « Griffe +4 (1d6+3 tranchant) ».</p>') + '</div>';
if (at.length > 1 || marker) {
var mm0 = multiSt[a.id] || (multiSt[a.id] = { tgt: '', mode: /attaque suppl[ée]mentaire/i.test(txt) ? '0:2' : 'all', lines: [] }), opts = [['all', 'Toutes les attaques, une fois chacune']];
at.forEach(function (x, i) { opts.push([i + ':2', x.n + ' ×2']); opts.push([i + ':3', x.n + ' ×3']); });
h += '<div class="pk-multi"><b>⚔⚔ Multiattaque</b><select data-mm="' + esc(a.id) + '" aria-label="Enchaînement">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (mm0.mode === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>' +
(mm0.done ? '<button type="button" class="sc-btn back" data-pw="multireset" data-id2="' + esc(a.id) + '">Nouvelle série</button>' : '<button type="button" class="sc-btn atk" data-pw="multi" data-id2="' + esc(a.id) + '"' + (canA && !pend ? '' : ' disabled') + '>Enchaîner sur la cible</button>') +
(mm0.lines.length ? '<div class="mt-flowbox">' + mm0.lines.map(function (l) { return '<div class="fl-line">' + esc(l) + '</div>'; }).join('') + '</div>' : '') + '</div>';
}
return h + back + '</div>';
}
if (m === 'cap' && mine) {
var lr = pkLres(a);
h += '<b>✨ Capacités</b>' + pkTarget(a) + '<span class="sc-lbl">Les capacités à jet de sauvegarde sont calculées toutes seules (DD, dégâts, moitié si réussite). Les autres sont notées au journal.</span><div class="sc-list">';
h += sps.length ? sps.map(function (x, i) {
var cp = x.cap, used = cp ? int(a.pw && a.pw[cp.k], 0) : 0, off = cp && ((cp.t === 'rc' && used) || (cp.t === 'jr' && used >= cp.max)), why = ecoCan(a, x.kind);
var tags = [x.kind === 'b' ? 'Action bonus' : x.kind === 'r' ? 'Réaction' : 'Action'];
if (cp && cp.t === 'rc') tags.push('Recharge ' + rcTurns(cp.thr) + ' tour' + (rcTurns(cp.thr) > 1 ? 's' : '') + ' : ' + (used ? 'revient dans ' + used + ' tour' + (used > 1 ? 's' : '') : 'prêt'));
if (cp && cp.t === 'jr') tags.push((cp.max - Math.min(cp.max, used)) + '/' + cp.max + ' par ' + (cp.r === 'jour' ? 'jour' : cp.r));
if (x.fx.sv) tags.push('JdS ' + x.fx.sv + ' DD ' + x.fx.dc);
if (x.fx.parts.length) tags.push(x.fx.parts.map(function (p0) { return p0.d + (p0.t ? ' ' + p0.t : ''); }).join(' + '));
return pkRow('cap:' + i, esc(x.n), esc(tags.join(' · ')), x.t, !mine || inc || !!off || !!why || pend);
}).join('') : '<p style="margin:0">Aucune capacité spéciale détectée sur la fiche.</p>';
h += '</div>';
capsOf(a).forEach(function (p) { if (p.t === 'rc' && int(a.pw && a.pw[p.k], 0)) h += '<button type="button" class="sc-btn act" data-pw="rcnow" data-id2="' + esc(a.id) + '" data-k="' + esc(p.k) + '">↻ Recharger maintenant : ' + esc(p.k) + ' (encore ' + rcLeft(a, p.k) + ' tour' + (rcLeft(a, p.k) > 1 ? 's' : '') + ')</button>'; });
lr.forEach(function (r) { h += '<button type="button" class="sc-btn mag" data-mtp="lres:' + esc(a.id) + ':' + r.i + '"' + (r.left > 0 ? '' : ' disabled') + '>🛡 ' + esc(r.p.k) + ' : réussir la sauvegarde (' + r.left + '/' + r.p.max + ')</button>'; });
return h + back + '</div>';
}
if (m === 'leg') {
var lc = byId(s.rid), lids = legs.map(function (c) { return c.id; });
if (!lc || lids.indexOf(lc.id) < 0) lc = legs[0] || null;
h += '<b>★ Actions légendaires</b>';
if (!lc) return h + '<p style="margin:0">Aucun monstre légendaire dans ce combat.</p><div class="sc-grid">' + back + '</div></div>';
var lg2 = lgOf(lc), acts = mtLegActs(lc), left2 = lg2 ? lg2.max - lg2.used : 0, own = !!legWhy(lc), lr2 = pkLres(lc);
h += pkChips(legs.map(function (c) { var l9 = lgOf(c); return [c.id, esc(c.name) + ' ' + (l9.max - l9.used) + '/' + l9.max]; }), lc.id, function (x) { return 'm:leg:' + x[0]; });
h += '<span class="sc-lbl">' + left2 + '/' + (lg2 ? lg2.max : 0) + ' restantes · une seule à la fois, à la fin du tour d\'un autre combattant · elles reviennent au début de son propre tour.' + (own ? ' ' + esc(legWhy(lc)) : '') + '</span><div class="sc-list">';
h += acts.length ? acts.map(function (x, i) { return pkRow('leg:' + lc.id + ':' + i, esc(x.n), 'Coût ' + x.cost, x.t, own || left2 < x.cost); }).join('') : [1, 2, 3].map(function (n) { return pkRow('leg:' + lc.id + ':g' + n, 'Dépenser ' + n + ' action' + (n > 1 ? 's' : ''), '', '', own || mtIncap(lc) || left2 < n); }).join('');
h += '</div>';
lr2.forEach(function (r) { h += '<button type="button" class="sc-btn mag" data-mtp="lres:' + esc(lc.id) + ':' + r.i + '"' + (r.left > 0 ? '' : ' disabled') + '>🛡 ' + esc(r.p.k) + ' : réussir la sauvegarde (' + r.left + '/' + r.p.max + ')</button>'; });
h += '<button type="button" class="chip" data-mtp="' + (legAskOn() ? 'legoff' : 'legon') + '">Rappel en fin de tour : ' + (legAskOn() ? 'oui' : 'non') + '</button>';
return h + back + '</div>';
}
if (m === 'lair') {
h += '<b>🏰 Actions de repaire</b><span class="sc-lbl">Au décompte d\'initiative 20, une seule par round, jamais deux fois de suite la même.</span><div class="sc-list">';
lairs.forEach(function (c) { var done = c.pw && c.pw.__lair === S.round; mtLair(c).forEach(function (x, i) { h += pkRow('lair:' + c.id + ':' + i, esc(x.n), esc(c.name) + (done ? ' · déjà utilisée ce round' : ''), x.t, !!done); }); });
return h + '</div>' + back + '</div>';
}
if (m === 'rea') {
var rcid = reas.some(function (c) { return c.id === s.rid; }) ? s.rid : (reas[0] ? reas[0].id : ''), rc = rcid ? byId(rcid) : null;
h += '<b>↩ Réactions</b>';
if (!rc) return h + '<p style="margin:0">Aucun monstre n\'a de réaction disponible.</p><div class="sc-grid">' + back + '</div></div>';
var rl2 = mtReact(rc), at2 = atksFor(rc);
h += pkChips(reas.map(function (c) { return [c.id, esc(c.name)]; }), rc.id, function (x) { return 'm:rea:' + x[0]; }) + '<span class="sc-lbl">Une par round, elle revient au début de son tour.</span><div class="sc-list">';
h += at2.map(function (x, i) { return pkRow('oa:' + rc.id + ':' + i, 'Attaque d\'opportunité · ' + esc(x.n) + ' ' + sgn(x.b), '', x.dmg.map(function (d0) { return d0.d + (d0.t ? ' ' + d0.t : ''); }).join(' + '), false); }).join('') + rl2.map(function (x, i) { return pkRow('rt:' + rc.id + ':' + i, esc(x.n), 'Réaction', x.t || '', false); }).join('') + pkRow('rg:' + rc.id, 'Autre réaction', '', '', false);
return h + '</div>' + back + '</div>';
}
if (m === 'act' && mine) {
return h + '<b>🛡 Actions</b><div class="sc-grid">' + ['Esquive', 'Foncer', 'Se désengager', 'Se cacher', 'Aider', 'Se tenir prêt', 'Utiliser un objet'].map(function (x) { return pkB('std:' + x, x, !canAny, 'act'); }).join('') + pkB('xa:0', '➕ Action supplémentaire', !(ecoOf(a).a && ecoOf(a).g < 2), 'act') + '</div>' + back + '</div>';
}
if (m === 'bon' && mine) {
return h + '<b>⚡ Action bonus</b>' + (bl.length ? '' : '<span class="sc-lbl">Aucune action bonus détectée sur la fiche : utilise « Autre » si besoin.</span>') + '<div class="sc-grid">' + bl.map(function (x, i) { return pkB('bon:' + i, esc(x.n), !canB, 'act'); }).join('') + pkB('bon:g', 'Autre action bonus', !canB, 'act') + '</div>' + back + '</div>';
}
if (m === 'mv' && mine) {
return h + '<b>👣 Déplacement</b><span class="sc-lbl">Se déplacer n\'est pas une action : avant, après ou pendant, en plusieurs fois. Foncer double la distance.</span>' +
(mapOn() && a.p ? '<p style="margin:0">Il reste <b>' + mvLeft(a) + '/' + mvTotal(a) + '</b> cases (' + fmtM(mvLeft(a)) + ')' + (a.md ? ' · déplacement terminé' : '') + '. Glisse le pion de ' + esc(a.name) + ' sur la carte ci-dessus.</p>' : '<p style="margin:0">Pas de carte : annonce le déplacement à l\'oral.</p>') +
'<div class="sc-grid">' + pkB('mv:done', a.md ? 'Déplacement terminé ✓' : '✅ Déplacement terminé', !!a.md, 'obj') + back + '</div></div>';
}
var nUse = sps.filter(function (x) { var cp = x.cap, used = cp ? int(a.pw && a.pw[cp.k], 0) : 0; return !(cp && ((cp.t === 'rc' && used) || (cp.t === 'jr' && used >= cp.max))) && !ecoCan(a, x.kind); }).length;
var pl = '';
if (mine && inc) pl = '<p style="margin:0">⚠ ' + esc(a.name) + ' ne peut pas agir (' + (a.hp <= 0 ? 'à 0 PV' : esc(a.conds.filter(function (x) { return INCAP.indexOf(x) >= 0; }).join(', '))) + ').</p>';
var mmx = mine ? multiSt[a.id] : null;
if (mmx && mmx.lines.length) h += '<div class="mt-flowbox">' + mmx.lines.map(function (l) { return '<div class="fl-line">' + esc(l) + '</div>'; }).join('') + (mmx.done ? '<div class="btnrow"><button type="button" class="btn sm" data-pw="multireset" data-id2="' + esc(a.id) + '">Nouvelle série</button></div>' : '') + '</div>';
h += pl + '<div class="sc-grid">';
if (mine && !inc) {
h += pkB('m:atk', '⚔ Attaquer', !canA || pend, 'atk') + pkB('m:cap', '✨ Capacités' + (nUse ? '<span class="bdg">' + nUse + '</span>' : ''), !sps.length && !pkLres(a).length, 'mag');
}
if (legs.length) h += pkB('m:leg', '★ Légendaire' + (legs.length === 1 ? ' ' + (lgOf(legs[0]).max - lgOf(legs[0]).used) + '/' + lgOf(legs[0]).max : ''), false, 'leg');
if (lairs.length) h += pkB('m:lair', '🏰 Repaire', false, 'obj');
if (reas.length) h += pkB('m:rea', '↩ Réaction', false, 'act');
if (mine && !inc) h += pkB('m:act', '🛡 Actions', !canAny && !(ecoOf(a).a && ecoOf(a).g < 2), 'act') + pkB('m:bon', '⚡ Action bonus', !canB, 'act') + pkB('m:mv', '👣 Déplacement', false, 'obj');
h += pkB('end', '⏭ Terminer le tour', false, 'end') + '</div>';
return h + '</div>';
}
function mtSide(a) {
var s = mt, h = '', legs = S.combatants.filter(function (c) { return c.kind === 'mj' && !c.owner && c.hp > 0 && lgOf(c); });
var reas = S.combatants.filter(function (c) { return c.kind === 'mj' && c.hp > 0 && !mtIncap(c) && !ecoCan(c, 'r'); });
if (legs.length) h += '<div class="mt-side"><span class="muted">★ Légendaires :</span> ' + legs.map(function (c) { var lg = lgOf(c); return mtBtn('m:leg:' + c.id, esc(c.name) + ' ' + (lg.max - lg.used) + '/' + lg.max, false, s.m === 'leg' && s.rid === c.id ? 'primary' : ''); }).join('') + '</div>';
if (s.m === 'leg' && s.rid && byId(s.rid)) {
var lc = byId(s.rid), lg2 = lgOf(lc), acts = mtLegActs(lc), left2 = lg2 ? lg2.max - lg2.used : 0, own = !!legWhy(lc);
h += '<div class="mt-sec"><b>Actions légendaires de ' + esc(lc.name) + '</b> · ' + left2 + '/' + (lg2 ? lg2.max : 0) + ' restantes' +
'<p class="hint" style="margin:4px 0">Une seule, à la fin du tour d\'un autre combattant. Elles reviennent au début de son propre tour.' + (own ? ' <b>' + esc(legWhy(lc)) + '</b>' : '') + '</p><div class="atklist">' +
(acts.length ? acts.map(function (x, i) { return '<button type="button" class="btn sm" data-mtp="leg:' + esc(lc.id) + ':' + i + '"' + (own || left2 < x.cost ? ' disabled' : '') + ' title="' + esc(x.t) + '"><b>' + esc(x.n) + '</b> · coût ' + x.cost + '</button>'; }).join('') :
[1, 2, 3].map(function (n) { return '<button type="button" class="btn sm" data-mtp="leg:' + esc(lc.id) + ':g' + n + '"' + (own || mtIncap(lc) || left2 < n ? ' disabled' : '') + '>Dépenser ' + n + '</button>'; }).join('')) + '</div></div>';
}
if (reas.length) h += '<div class="mt-side"><span class="muted">↩ Réactions disponibles :</span> ' + reas.map(function (c) { return mtBtn('m:rea:' + c.id, esc(c.name), false, s.m === 'rea' && s.rid === c.id ? 'primary' : ''); }).join('') + '</div>';
if (s.m === 'rea' && s.rid && byId(s.rid)) {
var rc = byId(s.rid), rl2 = mtReact(rc), at2 = atksFor(rc), okr = !ecoCan(rc, 'r');
h += '<div class="mt-sec"><b>Réaction de ' + esc(rc.name) + '</b><span class="muted"> · une par round, elle revient au début de son tour.</span><div class="atklist">' +
at2.map(function (x, i) { return '<button type="button" class="btn sm atk" data-mtp="oa:' + esc(rc.id) + ':' + i + '"' + (okr ? '' : ' disabled') + '>Attaque d\'opportunité · ' + mtAtkLine(x) + '</button>'; }).join('') +
rl2.map(function (x, i) { return '<button type="button" class="btn sm" data-mtp="rt:' + esc(rc.id) + ':' + i + '"' + (okr ? '' : ' disabled') + '>' + esc(x.n) + '</button>'; }).join('') +
'<button type="button" class="btn sm" data-mtp="rg:' + esc(rc.id) + '"' + (okr ? '' : ' disabled') + '>Autre réaction</button></div></div>';
}
return h;
}
function mtClick(e) {
var b = e.target && e.target.closest ? e.target.closest('[data-mtp]') : null;
if (!b) return;
var k = b.getAttribute('data-mtp').split(':'), a = byId(S.activeId), s = mtSt(), c, why, id2, x, i;
if (!a) return;
s.note = '';
function deny(m) { s.note = m; renderBar(); }
if (k[0] === 'm') {
s.m = k[1] || 'main'; s.rid = k[2] || '';
if (s.m === 'mv' && mapOn() && a.p && mtMine(a)) { mjm.sel = a.id; mjm.tool = 'move'; mjm.note = ''; try { mjSyncCtl(); } catch (er) { /* ignoré */ } }
renderBar(); renderList(); return;
}
if (k[0] === 'poke') { mjPk = k[1] === '1'; try { localStorage.setItem('tylchronicle-mjpoke', mjPk ? '1' : '0'); } catch (er) { /* ignoré */ } var pc = $('mjPoke'); if (pc) pc.checked = mjPk; renderBar(); renderMjScene(); return; }
if (k[0] === 'cap') {
var sp = mtSpecials(a)[int(k[1], 0)];
if (!sp) return;
why = ecoCan(a, sp.kind);
if (why) { deny(a.name + ' ' + why); return; }
if (flowPending(a.id)) { deny('Applique ou ferme d\'abord le résultat en cours.'); return; }
var cp = sp.cap, used = cp ? int(a.pw && a.pw[cp.k], 0) : 0;
if (cp && cp.t === 'rc' && used) { deny(sp.n + ' est épuisé : revient dans ' + rcLeft(a, cp.k) + ' tour' + (rcLeft(a, cp.k) > 1 ? 's' : '') + ' de ' + a.name + ' (ou « Recharger maintenant »).'); return; }
if (cp && cp.t === 'jr' && used >= cp.max) { deny(sp.n + ' : plus d\'utilisation disponible.'); return; }
var fx0 = sp.fx, tg0 = s.tgt ? byId(s.tgt) : null, tid0 = tg0 && tg0.id !== a.id ? tg0.id : '';
if (fx0.sv && fx0.parts.length) flows[a.id] = { src: a.id, owner: a.name, title: sp.n, step: 'save', sv: fx0.sv, dc: fx0.dc, parts: fx0.parts, tgt: tid0, halfOk: fx0.half, aoe: true, note: '', txt: sp.t };
else if (fx0.heal) { var hf = { src: a.id, owner: a.name, title: sp.n, heal: true, parts: fx0.parts, tgt: tid0, aoe: true }; flows[a.id] = hf; doDamage(hf, false, false); }
mutate(function () {
var e0 = ecoOf(a); if (sp.kind === 'a') e0.a = 1; else if (sp.kind === 'b') e0.b = 1; else e0.r = 1; a.eco = e0;
if (cp) { a.pw = a.pw || {}; a.pw[cp.k] = cp.t === 'rc' ? rcTurns(cp.thr) : used + 1; if (cp.t === 'rc') a.pw['@' + cp.k] = S.round + rcTurns(cp.thr); }
fxCap = ''; setFx('cast', a.id, tid0, 0, sp.n);
}, a.name + ' utilise ' + sp.n + (fx0.sv ? ' (JdS ' + fx0.sv + ' DD ' + fx0.dc + ')' : '') + (cp && cp.t === 'jr' ? ' (' + (cp.max - used - 1) + '/' + cp.max + ' restantes)' : cp && cp.t === 'rc' ? ' (recharge : ' + rcTurns(cp.thr) + ' tour' + (rcTurns(cp.thr) > 1 ? 's' : '') + ')' : ''));
return;
}
if (k[0] === 'aoe2') {
var fa2 = flows[a.id];
if (fa2 && fa2.aoe && fa2.step === 'done') { fa2.step = 'res'; fa2.applied = false; fa2.done = null; fa2.mod = 'n'; fa2.tgt = ''; fa2.note = 'Choisis la cible suivante : même jet de dégâts (« Résistance ½ » si elle réussit sa sauvegarde).'; refreshFlow(a.id); }
return;
}
if (k[0] === 'lres') {
var lc0 = byId(k[1]), lp = lc0 ? capsOf(lc0)[int(k[2], -1)] : null;
if (!lc0 || !lp || lp.t !== 'jr') return;
var lu = int(lc0.pw && lc0.pw[lp.k], 0);
if (lu >= lp.max) { deny(lc0.name + ' : plus de ' + lp.k + '.'); return; }
mutate(function () { lc0.pw = lc0.pw || {}; lc0.pw[lp.k] = lu + 1; fxCap = ''; setFx('shield', lc0.id, '', 0, lp.k); }, lc0.name + ' utilise ' + lp.k + ' : la sauvegarde ratée devient réussie (' + (lp.max - lu - 1) + '/' + lp.max + ' restantes)');
return;
}
if (k[0] === 'lair') {
var lc1 = byId(k[1]), la1 = lc1 ? mtLair(lc1)[int(k[2], 0)] : null;
if (!lc1 || !la1) return;
if (lc1.pw && lc1.pw.__lair === S.round) { deny('Une seule action de repaire par round pour ' + lc1.name + '.'); return; }
mutate(function () { lc1.pw = lc1.pw || {}; lc1.pw.__lair = S.round; fxCap = ''; setFx('cast', lc1.id, '', 0, la1.n); }, 'Action de repaire (' + lc1.name + ') : ' + la1.n);
return;
}
if (k[0] === 'hold') { s.hold = s.tk; mtClear(); renderBar(); return; }
if (k[0] === 'end') {
if (flowPending(a.id) && s.warn !== s.tk) { s.warn = s.tk; s.note = 'Des dégâts ne sont pas encore appliqués : applique-les ou ferme le résultat. Re-clique sur « Terminer le tour » pour passer quand même.'; renderBar(); return; }
mtClear(); stepGate(1); return;
}
if (k[0] === 'legpass') { s.legAsk = ''; mtClear(); step(1); return; }
if (k[0] === 'legoff') { try { localStorage.setItem('tylchronicle-legask', '0'); } catch (er) { /* ignoré */ } s.legAsk = ''; s.note = 'Rappel désactivé : les légendaires restent dans le bouton « ★ Légendaire » (tu peux le réactiver dans ce panneau).'; renderBar(); renderMjScene(); return; }
if (k[0] === 'legon') { try { localStorage.setItem('tylchronicle-legask', '1'); } catch (er) { /* ignoré */ } s.note = 'Rappel activé : à la fin de chaque tour, le jeu propose les actions légendaires disponibles.'; renderBar(); renderMjScene(); return; }
if (k[0] === 'auto') { mjAutoOn = !mjAutoOn; try { localStorage.setItem('tylchronicle-mjauto', mjAutoOn ? '1' : '0'); } catch (er) { /* ignoré */ } renderBar(); return; }
if (k[0] === 'adv') { advMode[a.id] = k[1]; renderBar(); return; }
if (k[0] === 'atk') {
x = atksFor(a)[int(k[1], 0)]; why = ecoCan(a, 'a', { atk: true });
if (!x) return;
if (why) { deny(a.name + ' ' + why); return; }
if (flowPending(a.id)) { deny('Applique ou ferme d\'abord le résultat en cours.'); return; }
var tg = s.tgt ? byId(s.tgt) : null;
if (tg && mapOn()) { var wr = tgtCheck(a, tg, atkProf(x), true); if (wr) { deny(wr); return; } }
atkFlow(a.id, a.name, x.n, x.b, advMode[a.id] || 'n', x.dmg, tg && tg.id !== a.id ? tg.id : '');
ecoApply(a, 'a', { atk: true });
if (!flowPending(a.id)) { mtAfter(a.id); renderBar(); }
return;
}
if (k[0] === 'xa') { why = ecoExtra(a, 'Fougue d\'action, Hâte…'); if (why) deny(a.name + ' ' + why); return; }
if (k[0] === 'std') {
why = ecoCan(a, 'a');
if (why) { deny(a.name + ' ' + why); return; }
var nm = k.slice(1).join(':');
mutate(function () { var e0 = ecoOf(a); e0.a = 1; a.eco = e0; if (nm === 'Foncer') a.dash = 1; if (nm === 'Se désengager') a.dg = 1; if (nm === 'Esquive' && rlOn('esq') && a.conds.indexOf('Esquive') < 0) a.conds.push('Esquive'); fxSay(a, 'utilise l\'action ' + nm); }, a.name + ' utilise l\'action ' + nm + (nm === 'Foncer' ? ' (déplacement doublé)' : nm === 'Se désengager' ? ' (pas d\'attaque d\'opportunité ce tour)' : ''));
return;
}
if (k[0] === 'bon') {
why = ecoCan(a, 'b');
if (why) { deny(a.name + ' ' + why); return; }
var bl = mtBonus(a), bx = k[1] === 'g' ? null : bl[int(k[1], 0)];
mutate(function () { var e1 = ecoOf(a); e1.b = 1; a.eco = e1; if (bx && bx.dis) a.dg = 1; fxCap = ''; setFx(bx && bx.dis ? 'diseng' : 'ready', a.id, '', 0, ''); }, a.name + ' : action bonus' + (bx ? ' — ' + bx.n : ''));
return;
}
if (k[0] === 'mv') {
if (k[1] === 'done') { mutate(function () { a.md = 1; }, a.name + ' a fini de se déplacer'); return; }
if (k[1] === 'open') {
mjm.sel = a.id; mjm.tool = 'move'; mjm.note = '';
var bx2 = $('mjSceneBox'); if (bx2) bx2.open = true;
renderMjScene(); mjSyncCtl();
try { bx2.scrollIntoView({ block: 'nearest' }); } catch (er) { /* ignoré */ }
}
return;
}
id2 = k[1]; c = byId(id2);
if (k[0] === 'oa' || k[0] === 'rt' || k[0] === 'rg') {
if (!c) return;
why = ecoCan(c, 'r');
if (why) { deny(c.name + ' ' + why); return; }
if (k[0] === 'oa') {
x = atksFor(c)[int(k[2], 0)];
if (!x) return;
atkFlow(c.id, c.name, x.n + ' (attaque d\'opportunité)', x.b, advMode[c.id] || 'n', x.dmg);
} else if (k[0] === 'rt') { x = mtReact(c)[int(k[2], 0)]; logLine(c.name + ' utilise sa réaction' + (x ? ' : ' + x.n : '')); }
else logLine(c.name + ' utilise sa réaction');
ecoApply(c, 'r');
return;
}
if (k[0] === 'oaig') { mutate(function () { S.oa = oaList().filter(function (o) { return o.id !== k[1]; }); }, null); return; }
if (k[0] === 'oax') {
var oe = oaEntry(k[1]), hc = oe ? byId(oe.h) : null, mc = oe ? byId(oe.m) : null, ax = hc ? atksFor(hc)[int(k[2], 0)] : null;
if (!oe || !hc || !mc || !ax) return;
why = ecoCan(hc, 'r');
if (why) { deny(hc.name + ' ' + why); return; }
atkFlow(hc.id, hc.name, ax.n + ' (attaque d\'opportunité)', ax.b, advMode[hc.id] || 'n', ax.dmg, mc.id, true);
mutate(function () { S.oa = oaList().filter(function (o) { return o.id !== oe.id; }); }, null);
ecoApply(hc, 'r');
s.m = 'rea'; s.rid = hc.id; renderBar(); renderList();
return;
}
if (k[0] === 'leg') {
if (!c) return;
var lg = lgOf(c), acts = mtLegActs(c), la = k[2] && k[2].charAt(0) === 'g' ? null : acts[int(k[2], 0)], cost = la ? la.cost : int((k[2] || 'g1').slice(1), 1);
var lw = legWhy(c);
if (lw) { deny(lw); return; }
if (!lg || lg.max - lg.used < cost) { deny(c.name + ' n\'a plus assez d\'actions légendaires.'); return; }
if (flowPending(c.id)) { deny('Applique ou ferme d\'abord le résultat en cours de ' + c.name + '.'); return; }
var lt = s.tgt ? byId(s.tgt) : null, ltid = lt && lt.id !== c.id ? lt.id : '', lplan = null, lfx = la ? mtEffect(la.t) : null;
if (la && lfx && lfx.sv && lfx.dc && lfx.parts.length) lplan = { fx: lfx };
else if (la && /attaque/i.test(la.t)) {
var lat = atksFor(c), lfold = fold(la.t), lhit = null;
lat.forEach(function (x) { if (!lhit && lfold.indexOf(fold(String(x.n).split(/\s+/)[0])) >= 0) lhit = x; });
if (!lhit && lat.length) lhit = lat[0];
if (lhit) lplan = { atk: lhit };
}
snLegN[c.id] = la ? la.n : '';
mutate(function () { c.lg = { max: lg.max, used: lg.used + cost }; fxCap = ''; setFx('legend', c.id, ltid, cost, la ? la.n : ''); }, function () { return c.name + ' utilise une action légendaire' + (la ? ' : ' + la.n : '') + ' (reste ' + (c.lg.max - c.lg.used) + '/' + c.lg.max + ')'; });
s.m = 'leg'; s.rid = c.id;
if (lplan && lplan.atk) atkFlow(c.id, c.name, la.n + ' (action légendaire)', lplan.atk.b, advMode[c.id] || 'n', lplan.atk.dmg, ltid);
else if (lplan && lplan.fx) { flows[c.id] = { src: c.id, owner: c.name, title: la.n + ' (action légendaire)', step: 'save', sv: lplan.fx.sv, dc: lplan.fx.dc, parts: lplan.fx.parts, tgt: ltid, halfOk: lplan.fx.half, aoe: true, note: '', txt: la.t }; refreshFlow(c.id); }
renderBar(); renderMjScene();
}
}
document.addEventListener('click', mtClick);
document.addEventListener('change', function (e) {
var el = e.target;
if (!el || !el.hasAttribute || !el.hasAttribute('data-mtt')) return;
mt.tgt = el.value; mt.note = '';
renderBar();
});

/* ---------- Attaque d'opportunité (règles AideDD) : un ennemi visible quitte ton allonge -> réaction, une attaque de mêlée.
Pas de déclenchement si l'ennemi s'est désengagé, se téléporte ou est déplacé de force. ---------- */
function fxSay(c, text) {
var k = '', dst = '', txt = '';
if (/Esquive/i.test(text)) k = 'dodge'; else if (/Foncer/i.test(text)) k = 'dash'; else if (/d[ée]sengag/i.test(text)) k = 'diseng';
else if (/cacher/i.test(text)) k = 'hide'; else if (/Aider/.test(text)) { k = 'help'; S.combatants.forEach(function (o) { if (o.id !== c.id && text.indexOf(o.name) >= 0) dst = o.id; }); }
else if (/fuir/i.test(text)) k = 'run'; else if (/objet/i.test(text)) k = 'item'; else if (/pr[êe]t/i.test(text)) k = 'ready';
if (k) { fxCap = ''; setFx(k, c.id, dst, 0, txt); }
}
function oaList() { return Array.isArray(S.oa) ? S.oa : []; }
function oaEntry(id) { return oaList().filter(function (o) { return o.id === id; })[0] || null; }
function oaValid(o) { var h = byId(o.h), m = byId(o.m); return !!(h && m && h.hp > 0 && m.hp > 0 && !mtIncap(h) && !ecoOf(h).r); }
function oaMelee(c) { var r = []; atksFor(c).forEach(function (x, i) { if (!atkProf(x).ranged) r.push({ x: x, i: i }); }); return r; }
function oaRegisterPre(c, path, from) { var np = c.p; c.p = from; try { oaRegister(c, path); } finally { c.p = np; } }
function oaRegister(c, path) {
if (simple()) return;
var hs = oppHolders(c, path);
S.oa = oaList().filter(function (o) { return o.m !== c.id; }).concat(hs.map(function (h) { return { id: uid(), m: c.id, h: h.id }; })).slice(-8);
}
function oaPlayerHTML() {
if (simple()) return '';
var who = pvActor();
if (!who) return '';
var ls = oaList().filter(function (o) { return o.h === who.id && oaValid(o); });
if (!ls.length) return '';
var ml = oaMelee(who);
return ls.map(function (o) {
var m = byId(o.m);
return '<div class="sc-oa"><b>⚡ Attaque d\'opportunité !</b><span class="sc-lbl">' + esc(m.name) + ' quitte ton allonge. Tu peux utiliser ta réaction pour lui faire une attaque de mêlée.</span><div class="sc-grid">' +
ml.map(function (r) { return '<button type="button" class="sc-btn atk" data-sc="oa:' + esc(o.id) + ':' + r.i + '">⚔ ' + esc(r.x.n) + ' ' + sgn(r.x.b) + '</button>'; }).join('') +
'<button type="button" class="sc-btn back" data-sc="oai:' + esc(o.id) + '">Ignorer</button></div></div>';
}).join('');
}
function oaMjHTML() {
if (simple()) return '';
var ls = oaList().filter(oaValid);
if (!ls.length) return '';
return '<div class="mt-sec mt-oa"><b>⚡ Attaques d\'opportunité possibles</b><span class="muted"> · réaction, une attaque de mêlée, juste avant que la cible quitte l\'allonge.</span>' + ls.map(function (o) {
var h = byId(o.h), m = byId(o.m), mine = h.kind === 'mj' && !h.owner;
return '<div class="mt-grid"><span><b>' + esc(h.name) + '</b> peut attaquer <b>' + esc(m.name) + '</b></span>' + (mine ? oaMelee(h).map(function (r) { return mtBtn('oax:' + o.id + ':' + r.i, '⚔ ' + esc(r.x.n) + ' ' + sgn(r.x.b), false, 'atk'); }).join('') : '<span class="muted">(joueuse : elle choisit sur son écran)</span>') + mtBtn('oaig:' + o.id, 'Ignorer', false) + '</div>';
}).join('') + '</div>';
}

var fast = { st: 0, act: 0, errS: 0, errA: 0, busyS: false, busyA: false, lastTs: 0, w: null, ok: false, room: null, again: false };
function fastGap(err, base) {
var g = base * (S.activeId ? 1 : 2.5) * (roomUp() ? 2 : 1) * Math.pow(2, Math.min(4, err));
return document.hidden && role === 'joueur' ? Math.max(g, 8000) : g;
}
function roomUp() { try { return !!(fast.room && fast.room.connected()); } catch (e) { return false; } }
function fastEmit(t, d) {
var r = fast.room;
if (!r) return;
try { Promise.resolve(r.emit(t, d)).catch(function () { /* ignoré : le polling rattrape */ }); } catch (e) { /* ignoré */ }
}
function actMsg(id, o) {
var m = { id: id, a: o };
try { if (unescape(encodeURIComponent(JSON.stringify(m))).length > 3600) m = { id: id }; } catch (e) { m = { id: id }; }
return m;
}
function flushNow() { if (dbDirty && !dbBusy) { clearTimeout(dbTimer); flushDb(); } }
function fastRoom() {
var p;
try { p = window.claude && window.claude.use ? window.claude.use('room') : null; } catch (e) { p = null; }
Promise.resolve(p).then(function (r) {
if (!r || fast.room) return;
fast.room = r;
var lost = function () { fast.room = null; };
try {
r.on('sync', function (m) {
if (m.isMe || (role !== 'joueur' && mayProcess())) return;
var t = m.data && m.data.t;
if (t && t === fast.lastTs) return;
pollState(true);
}, lost);
r.on('act', function (m) {
if (m.isMe || !mayProcess()) return;
var d = m.data || {};
if (!d.id || processed[d.id]) return;
/* Audit E2 : le contenu d'un message Broadcast n'est pas authentifié (auteur falsifiable, RLS contournée) :
   il ne sert que de signal ; l'action est relue en base (from = uid de l'autrice, imposé par le serveur). */
pollActs();
}, lost);
r.onConnection(function (c) { if (c) { fast.st = 0; fast.act = 0; } }, function () { /* ignoré */ });
} catch (e) { fast.room = null; }
}, function () { /* pas de salle */ });
}
function pollState(force) {
if (force && fast.errS > 2) return;
if (!docRef || dbBusy || dbDirty) return;
if (fast.busyS) { if (force) fast.again = true; return; }
fast.busyS = true;
var p;
try { p = docRef.get(); } catch (e) { fast.busyS = false; fast.errS++; return; }
Promise.resolve(p).then(function (snap) {
fast.busyS = false; fast.errS = 0;
var dd = snap && snap.exists ? snap.data() : null, ts = dd && dd.updatedAt ? dd.updatedAt : 0;
if (!(ts && ts === fast.lastTs)) { fast.lastTs = ts; onRemote(snap); }
if (fast.again) { fast.again = false; pollState(true); }
}, function () { fast.busyS = false; fast.errS++; fast.again = false; });
}
function pollActs() {
if (!actCol || fast.busyA || !mayProcess()) return;
fast.busyA = true;
var p;
try { p = actCol.get(); } catch (e) { fast.busyA = false; fast.errA++; return; }
Promise.resolve(p).then(function (snap) {
fast.busyA = false; fast.errA = 0;
if (!snap || !snap.docs) return;
var list = snap.docs.map(function (ds) { return { id: ds.id, d: ds.data() || {} }; });
if (list.length || lastActs.length) { lastActs = list; procActs(); }
}, function () { fast.busyA = false; fast.errA++; });
}
function fastTick() {
var now = Date.now();
if (!loaded || window.__nopoll) return;
if (role !== 'joueur' && mayProcess()) { if (now - fast.act >= fastGap(fast.errA, 1500)) { fast.act = now; pollActs(); } }
else if (now - fast.st >= fastGap(fast.errS, 2000)) { fast.st = now; pollState(); try { if (window.tylPJ) window.tylPJ.poll(); } catch (e) { /* ignoré */ } }
}
function fastStart() {
if (fast.w || fast.ok) return;
fast.ok = true;
var fb = function () { fast.w = null; setInterval(fastTick, 1000); };
try {
var bl = new Blob(['setInterval(function(){postMessage(1)},1000)'], { type: 'text/javascript' }), w = new Worker(URL.createObjectURL(bl));
w.onmessage = fastTick; w.onerror = fb; fast.w = w;
} catch (e) { fb(); }
document.addEventListener('visibilitychange', function () { if (!document.hidden) { fast.st = 0; fast.act = 0; fastTick(); } });
}
/* Règles de la table : regles-table.js. Absent ou en erreur : options toutes actives (le réglage par défaut), écran Règles vide, le reste du site continue. */
try { if (window.tylRegles) window.tylRegles.bind({ $: $, esc: esc, int: int, uid: uid, base: window.TD.RL_BASE, setView: function (v) { setView(v); } }); } catch (e) { /* ignoré */ }
function rlOn(k) { try { return window.tylRegles.on(k); } catch (e) { return true; } }
function rlMount(pre) { try { window.tylRegles.mount(pre); } catch (e) { /* ignoré */ } }
function rlLocalLoad() { try { window.tylRegles.localLoad(); } catch (e) { /* ignoré */ } }
$('tabRules').addEventListener('click', function () { setView('rules'); });

var CLP_DATA = window.TD.CLP_DATA;
/* Tableau de progression : progression.js. Absent ou en erreur : ces trois entrées ne font rien, le reste du site continue. */
try { if (window.tylProg) window.tylProg.bind({ $: $, esc: esc, int: int, myEntry: myEntry, classesFromX: classesFromX, pcol: PCOL, data: function () { return CLP_DATA; }, role: function () { return role; } }); } catch (e) { /* ignoré */ }
function clpIx(n) { try { return window.tylProg.ix(n); } catch (e) { return -1; } }
function clpSubIx(d, n) { try { return window.tylProg.subIx(d, n); } catch (e) { return -1; } }
function clpMount(pre) { try { window.tylProg.mount(pre); } catch (e) { /* ignoré */ } }
$('tabProg').addEventListener('click', function () { setView('prog'); });

function acNow(t) {
var a = int(t && t.ac, 10);
if (t && rlOn('cov')) { if (condHas(t, 'Couvert ¾')) a += 5; else if (condHas(t, 'Couvert ½')) a += 2; }
return a;
}
function condLbl(c, x) { return x === 'Épuisement' ? 'Épuisement ' + Math.max(1, int(c && c.ex, 1)) : x; }

/* Histoire (carnet de séance, résumés, « Histoire jusqu'ici ») : histoire.js. Absent ou en erreur : les notes déjà écrites restent où elles sont, le bouton
   « Carnet » le dit au MJ, et le reste du site continue. */
var snDb = null, snCur = null, snM20 = 0, snLegN = {};
try { window.tylHistoire.bind({ $: $, esc: esc, int: int, uid: uid, snapDoc: snapDoc, cpPara: cpPara, role: function () { return role; }, isOwner: function () { return isOwner; }, loaded: function () { return loaded; }, S: function () { return S; }, isAlly: isAlly, isNeutral: isNeutral, libFor: libFor, lgOf: lgOf, base: function () { return snDb; }, basePerdue: function () { snDb = null; }, cpJ: function () { return cpJ; }, cpSt: function () { return cpSt; }, cpStCol: function () { return cpStCol; }, cpJCol: function () { return cpJCol; }, cpJSave: cpJSave, snCur: function () { return snCur; }, snLegN: snLegN }); } catch (e) { histoireKo(); }
function histoireKo() {
var b = $('snBtn');
if (b) {
b.textContent = '📓 Carnet indisponible';
b.title = 'Carnet de séance indisponible : recharge la page (Ctrl+F5).';
b.addEventListener('click', function () { uxToast('Carnet de séance indisponible : recharge la page (Ctrl+F5). Les notes déjà écrites sont gardées.'); });
}
var h = $('pvStory');
if (h) h.innerHTML = '<p class="hint" role="status">Histoire indisponible : recharge la page (Ctrl+F5).</p>';
}
function renderPvStory() { try { window.tylHistoire.render(); } catch (e) { /* ignoré */ } }
function pvStoryList() { try { return window.tylHistoire.liste(); } catch (e) { return []; } }
function snLocalInit() { try { window.tylHistoire.local(); } catch (e) { /* ignoré */ } }
function snWatch() { try { window.tylHistoire.suivre(); } catch (e) { /* ignoré */ } }
function snAuto(tag, txt, hint) { try { window.tylHistoire.auto(tag, txt, hint); } catch (e) { /* ignoré */ } }
function snNat1(who, what) { try { window.tylHistoire.nat1(who, what); } catch (e) { /* ignoré */ } }
function snOnDmg(c, hp0) { try { window.tylHistoire.degats(c, hp0); } catch (e) { /* ignoré */ } }

function initStorage() {
try { var raw = localStorage.getItem(LS_KEY); if (raw) localState = JSON.parse(raw); } catch (e) { localState = null; }
var usePromise = null;
try { if (window.claude && window.claude.use) usePromise = window.claude.use('db'); } catch (e) { usePromise = null; }
Promise.resolve(usePromise).then(function (db) {
if (!db) { startLocal(); return; }
docRef = db.doc('combat/state');
try { if (window.tylCS && window.tylCS.attachDb) window.tylCS.attachDb(db); } catch (e) { /* ignoré */ }
try { if (window.tylPJ && window.tylPJ.attachDb) window.tylPJ.attachDb(db); } catch (e) { /* ignoré */ }
protLoad(db);
cpInit(db);
snDb = db;
mlInit(db);
cilInit(db);
fastStart();
fastRoom();
docRef.onSnapshot(onRemote, function () { if (role === 'joueur' && window.tylPJ && window.tylPJ.hasView()) { loaded = true; setSync('shared'); render(); return; } loaded = true; setSync('local'); docRef = null; render(); });
try { spellsCol = db.collection('spells'); spellsCol.onSnapshot(function (snap) { spcApply(snap.docs.map(function (ds) { return spcNorm(ds.data() || {}, ds.id); })); }, function () { spellsCol = null; spcLocal(); }); } catch (e) { spellsCol = null; spcLocal(); }
migAttach(db);
itemsCol = db.collection('items');
itemsCol.onSnapshot(function (snap) {
items = snap.docs.map(function (ds) { return normItem(ds.data() || {}, ds.id); });
sortItems(); render();
}, function () { itemsCol = null; loadLocalItems(); render(); });
try { asgCol = db.collection('assign'); asgWatch(); } catch (e) { asgCol = null; }
plCol = db.collection('players');
plCol.onSnapshot(function (snap) { players = snap.docs.map(function (ds) { return snapDoc(ds); }); renderPlayersPanel(); renderMjDot(); presTick(); if (isOwner === true && role === 'mj') mjHeartbeat(); }, function () { plCol = null; });
actCol = db.collection('actions');
actCol.onSnapshot(function (snap) { lastActs = snap.docs.map(function (ds) { return { id: ds.id, d: ds.data() || {} }; }); procActs(); }, function () { actCol = null; });
try { window.tylHistoire.attach(db); } catch (e) { /* ignoré */ }
nAttach(db);
try { window.tylSon.attach(db); } catch (e) { /* ignoré */ }
try { grpAttach(db.collection('sync')); } catch (e) { /* ignoré */ }
try { var pa = window.claude.use('assets'); if (pa && pa.then) pa.then(function (as) { snd.assets = as || null; snd.sig = ''; renderSnd(); }, function () { snd.assets = null; }); } catch (e) { snd.assets = null; }
try { if (window.tylRegles) window.tylRegles.attach(db); } catch (e) { /* ignoré */ }
libCol = db.collection('library');
libCol.onSnapshot(function (snap) {
lib = snap.docs.map(function (ds) { return normLib(ds.data() || {}, ds.id); });
coupsVoir();
sortLib();
libLoaded = true;
render(); announce(); renderPvSpells(); migChSync();
}, function () { libCol = null; libLoaded = true; loadLocalLib(); render(); });
try { if (window.tylDK && window.tylDK.attach) window.tylDK.attach(db); } catch (e) { /* ignoré */ }
}).catch(startLocal);
}
function loadLocalLib() {
try { var r = localStorage.getItem(LIB_LS); lib = r ? JSON.parse(r).map(function (x) { return normLib(x, x.id || uid()); }) : []; } catch (e) { lib = []; }
sortLib(); libLoaded = true;
}
function startLocal() {
try { migLocal(); } catch (e) { /* ignoré */ }
nLocal();
try { window.tylHistoire.sansBase(); } catch (e) { /* ignoré */ }
if (localState) S = normalize(localState);
loadLocalLib(); loadLocalItems(); rlLocalLoad(); spcLocal();
snLocalInit();
loaded = true; setSync('local'); render();
}

var tkOpen = {}, tkMsgs = {}, tkAdd = { n: '', max: '1', r: 'l' };
function tkOK(e) { var l = e && e.x ? classesFromX(e.x) : []; return !!(l.length && classByName(l[0].n)); }
function tkMod(e, k) { var ab = (e.x && e.x.ab) || {}; return Math.floor((int(ab[k], 10) - 10) / 2); }
function tkUse(e) {
var u = (e && e.x && e.x.use) || {};
var o = { sl: u.sl && typeof u.sl === 'object' ? u.sl : {}, pa: int(u.pa, 0), rs: u.rs && typeof u.rs === 'object' ? u.rs : {}, hd: u.hd && typeof u.hd === 'object' ? u.hd : {}, conc: String(u.conc || '') };
if (int(u.lr, 0) > 0) o.lr = int(u.lr, 0);   /* repos longs pris (decks de sorts : changement de deck autorisé après un repos long) */
return o;
}
function tkW(e, fn) {
e.x = e.x || {};
var u = e.x.use = tkUse(e);
fn(u);
libSave(e);
if (libCol) render();
}
function tkSlots(e) {
var shared = [], slots = [], pact = null;
classesFromX(e.x).forEach(function (c) {
var cls = classByName(c.n);
if (isThird(c)) shared.push({ t: 3, lv: c.lv });
else if (cls && cls.cast && c.n !== 'Occultiste') shared.push({ t: HALF_CAST[c.n] ? 2 : 1, lv: c.lv, cls: cls });
if (cls && cls.cast && c.n === 'Occultiste') pact = spellCounts(cls, c.lv, 0).pact;
});
if (shared.length === 1) slots = shared[0].t === 3 ? THIRD[shared[0].lv - 1].slice() : spellCounts(shared[0].cls, shared[0].lv, 0).slots.slice();
else if (shared.length > 1) {
var cl = 0;
shared.forEach(function (z) { cl += z.t === 3 ? Math.floor(z.lv / 3) : z.t === 2 ? Math.floor(z.lv / 2) : z.lv; });
if (cl > 0) slots = SLOTS_FULL[Math.min(20, cl) - 1].slice();
}
return { slots: slots, pact: pact };
}
var MAN = [
{ n: 'Attaque menaçante', k: 'dmg', sv: 'Sagesse', d: 'dé en dégâts en plus ; la cible effrayée si elle rate un jet de Sagesse' },
{ n: 'Attaque précise', k: 'att', d: 'ajoute le dé au jet d\'attaque' },
{ n: 'Balayage', k: 'dmg', d: 'si tu touches, une autre créature à 1,50 m de la cible subit le dé en dégâts' },
{ n: 'Croc-en-jambe', k: 'dmg', sv: 'Force', d: 'dé en dégâts en plus ; la cible tombe à terre si elle rate un jet de Force (taille G ou moins)' },
{ n: 'Désarmement', k: 'dmg', sv: 'Force', d: 'dé en dégâts en plus ; la cible lâche un objet au choix si elle rate un jet de Force' },
{ n: 'Diversion', k: 'dmg', d: 'dé en dégâts en plus ; le prochain allié qui attaque la cible a l\'avantage' },
{ n: 'Feinte', k: 'dmg', e: 'b', d: 'action bonus : avantage à ta prochaine attaque contre une créature à 1,50 m ; dé en dégâts si elle touche' },
{ n: 'Fente', k: 'dmg', d: 'allonge de 1,50 m pour cette attaque ; dé en dégâts si elle touche' },
{ n: 'Instruction', k: 'oth', d: 'tu renonces à une attaque : un allié attaque en réaction, avec le dé en dégâts' },
{ n: 'Jeu de jambes défensif', k: 'ac', d: 'pendant ton déplacement, ajoute le dé à ta CA' },
{ n: 'Manœuvre tactique', k: 'dmg', d: 'dé en dégâts en plus ; un allié se déplace sans provoquer d\'attaque d\'opportunité' },
{ n: 'Parade', k: 'par', e: 'r', d: 'réaction : réduit les dégâts reçus au corps à corps de dé + mod. de DEX' },
{ n: 'Provocation', k: 'dmg', sv: 'Sagesse', d: 'dé en dégâts en plus ; la cible a le désavantage contre les autres si elle rate un jet de Sagesse' },
{ n: 'Regain', k: 'rall', e: 'b', d: 'action bonus : un allié gagne dé + mod. de CHA en PV temporaires' },
{ n: 'Repousser', k: 'dmg', sv: 'Force', d: 'dé en dégâts en plus ; la cible repoussée de 4,50 m si elle rate un jet de Force (taille G ou moins)' },
{ n: 'Riposte', k: 'dmg', e: 'r', d: 'réaction quand une créature te rate au corps à corps : tu l\'attaques, dé en dégâts si tu touches' }
];
function manBy(n) { for (var i = 0; i < MAN.length; i++) if (MAN[i].n === n) return MAN[i]; return null; }
function mgOf(e, c) {
if (!c || c.n !== 'Guerrier' || c.sub !== 'Maître de guerre' || c.lv < 3) return null;
var tot = 0; classesFromX(e.x).forEach(function (k) { tot += k.lv; });
var pb = 2 + Math.floor((Math.max(1, tot) - 1) / 4);
return { nd: 4 + (c.lv >= 7 ? 1 : 0) + (c.lv >= 15 ? 1 : 0), dv: c.lv >= 18 ? 12 : c.lv >= 10 ? 10 : 8, nm: 3 + (c.lv >= 7 ? 2 : 0) + (c.lv >= 10 ? 2 : 0) + (c.lv >= 15 ? 2 : 0), pb: pb, dd: 8 + pb + Math.max(tkMod(e, 'for'), tkMod(e, 'dex')) };
}
function manHTML(sel, id) {
sel = Array.isArray(sel) ? sel : [];
return '<div class="wide cbox" id="' + id + '" hidden><h3>Manœuvres du Maître de guerre</h3><p class="hint" data-maninfo></p><div class="mangrid">' + MAN.map(function (m) {
return '<label class="manc"><input type="checkbox" data-man="' + esc(m.n) + '"' + (sel.indexOf(m.n) >= 0 ? ' checked' : '') + '><span><b>' + esc(m.n) + '</b>' + (m.sv ? ' <i>(jet de ' + m.sv + ')</i>' : '') + (m.e === 'b' ? ' <i>(action bonus)</i>' : m.e === 'r' ? ' <i>(réaction)</i>' : '') + '<br><small>' + esc(m.d) + '</small></span></label>';
}).join('') + '</div></div>';
}
function manRead(id) { return Array.prototype.map.call(document.querySelectorAll('#' + id + ' [data-man]:checked'), function (el) { return el.getAttribute('data-man'); }); }
function manUpdate(mcId, sc) {
var id = mcId === 'cf-mc' ? 'cf-man' : 'pve-man', box = $(id);
if (!box) return;
var list = mcRead(mcId), g = null, tot = 0;
list.forEach(function (c) { tot += c.lv; if (c.n === 'Guerrier') g = c; });
var pb = 2 + Math.floor((Math.max(1, tot) - 1) / 4);
var mg = g && g.sub === 'Maître de guerre' && g.lv >= 3 ? { nd: 4 + (g.lv >= 7 ? 1 : 0) + (g.lv >= 15 ? 1 : 0), dv: g.lv >= 18 ? 12 : g.lv >= 10 ? 10 : 8, nm: 3 + (g.lv >= 7 ? 2 : 0) + (g.lv >= 10 ? 2 : 0) + (g.lv >= 15 ? 2 : 0) } : null;
box.hidden = !mg;
if (!mg) return;
var n = manRead(id).length, dd = 8 + pb + Math.max(mod10(int(sc && sc.for, 10)), mod10(int(sc && sc.dex, 10)));
box.querySelector('[data-maninfo]').textContent = 'Tu connais ' + mg.nm + ' manœuvres (' + n + ' choisie' + (n > 1 ? 's' : '') + (n > mg.nm ? ' : trop, retire-en ' + (n - mg.nm) : n < mg.nm ? ' : encore ' + (mg.nm - n) + ' à choisir' : '') + '). Tu as ' + mg.nd + ' dés de supériorité d' + mg.dv + ', rendus au repos court. DD des manœuvres : ' + dd + ' (8 + maîtrise ' + sgn(pb) + ' + meilleur modificateur de FOR ou DEX).';
}
document.addEventListener('change', function (ev) {
var t = ev.target;
if (!t || !t.hasAttribute || !t.hasAttribute('data-man')) return;
var cr = t.closest('#cf-man') ? 'cf-mc' : 'pve-mc';
try { manUpdate(cr, cr === 'cf-mc' ? pjScores() : pvScores()); } catch (er) { /* ignoré */ }
});
function capList(e) {
var out = [];
classesFromX(e.x).forEach(function (c) {
if (c.n !== 'Guerrier') return;
out.push({ k: 'souffle', n: 'Second souffle', res: 'Second souffle', eco: 'b', cost: 'action bonus', d: 'regagne 1d10 + ' + c.lv + ' PV · 1 au repos court, tout au repos long', lv: c.lv });
if (c.lv >= 2) out.push({ k: 'fougue', n: 'Fougue', res: 'Fougue', eco: 'x', cost: 'après ton action', d: 'une action supplémentaire (attaques comprises) ce tour' });
if (c.lv >= 9) out.push({ k: 'inflex', n: 'Inflexible', res: 'Inflexible', eco: '', cost: 'sur un jet de sauvegarde raté', d: 'relance le jet, tu gardes le nouveau résultat' });
var mg = mgOf(e, c), chosen = Array.isArray(e.x.man) ? e.x.man : [];
if (mg) chosen.slice(0, mg.nm).forEach(function (nm) {
var m = manBy(nm);
if (m) out.push({ k: 'man:' + m.n, n: m.n, res: 'Dés de supériorité', eco: m.e || '', man: m, cost: (m.e === 'b' ? 'action bonus · ' : m.e === 'r' ? 'réaction · ' : '') + 'd' + mg.dv + (m.sv ? ' · DD ' + mg.dd + ' de ' + m.sv : ''), d: m.d, mg: mg });
});
});
return out;
}
function capLeft(e, key) {
var r = tkRes(e).filter(function (x) { return x.k === key; })[0];
return r ? Math.max(0, r.max - Math.min(r.max, int(tkUse(e).rs[key], 0))) : 0;
}
function capWhy(e, cp, me, myTurn) {
var ec = ecoOf(me);
if (capLeft(e, cp.res) < 1) return 'épuisé';
if (!S.activeId) return 'hors combat';
if (cp.eco === 'b') return !myTurn ? 'pas ton tour' : ec.b ? 'action bonus déjà utilisée' : '';
if (cp.eco === 'r') return ec.r ? 'réaction déjà utilisée' : '';
if (cp.eco === 'x') return !myTurn ? 'pas ton tour' : !ec.a ? 'utilise d\'abord ton action' : ec.g >= 2 ? 'déjà deux actions en plus' : '';
if (cp.man && !myTurn) return 'pas ton tour';
return '';
}
function capBtns(e, me, myTurn, mode, only) {
return capList(e).filter(only || function () { return true; }).map(function (cp) {
var why = capWhy(e, cp, me, myTurn), left = capLeft(e, cp.res);
if (mode === 'sc') return '<button type="button" class="sc-row-btn" data-cap="' + esc(cp.k) + '"' + (why ? ' disabled' : '') + '><b>' + esc(cp.n) + '</b><span class="t">' + esc(cp.cost) + ' · ' + left + ' restant' + (left > 1 ? 's' : '') + (why ? ' · ' + esc(why) : '') + '</span><span class="d">' + esc(cp.d) + '</span></button>';
return '<button type="button" class="btn sm" data-cap="' + esc(cp.k) + '"' + (why ? ' disabled' : '') + ' title="' + esc(cp.d + ' — ' + cp.cost) + '">' + esc(cp.n) + ' (' + left + ')' + (why ? ' · ' + esc(why) : '') + '</button>';
}).join('');
}
function capUse(k) {
var e = myEntry(), c = myC();
if (!e || !c) return;
var cp = capList(e).filter(function (x) { return x.k === k; })[0];
if (!cp) return;
var myTurn = S.activeId === c.id, why = capWhy(e, cp, c, myTurn);
if (why) { pv.msg = cp.n + ' : ' + why + '.'; pv.err = true; renderPlayer(); return; }
var o = { t: 'say', actor: c.id, text: '' };
if (cp.k === 'souffle') {
var r1 = dr(10), h = r1 + cp.lv;
o.text = 'reprend son souffle (Second souffle : d10 ' + r1 + ' + niveau ' + cp.lv + ' = ' + h + ' PV)'; o.eco = 'b'; o.heal = h;
} else if (cp.k === 'fougue') {
o.text = 'Fougue'; o.eco = 'x';
} else if (cp.k === 'inflex') {
o.text = 'utilise Inflexible : relance son jet de sauvegarde raté, nouveau d20 = ' + dr(20) + ' (+ son bonus de sauvegarde) ; il garde ce nouveau résultat';
} else if (cp.man) {
var m = cp.man, mg = cp.mg, r2 = dr(mg.dv), t2 = 'utilise ' + m.n + ' (dé de supériorité d' + mg.dv + ' = ' + r2 + ')';
if (m.k === 'dmg') t2 += ' → +' + r2 + ' dégâts' + (m.n === 'Balayage' ? ' à une autre créature à 1,50 m' : '');
else if (m.k === 'att') t2 += ' → +' + r2 + ' au jet d\'attaque';
else if (m.k === 'ac') t2 += ' → +' + r2 + ' à la CA jusqu\'à la fin du déplacement';
else if (m.k === 'par') t2 += ' → dégâts réduits de ' + r2 + ' ' + sgn(tkMod(e, 'dex')) + ' = ' + Math.max(0, r2 + tkMod(e, 'dex'));
else if (m.k === 'rall') t2 += ' → un allié gagne ' + r2 + ' ' + sgn(tkMod(e, 'cha')) + ' = ' + Math.max(0, r2 + tkMod(e, 'cha')) + ' PV temporaires';
else t2 += ' → +' + r2 + ' dégâts à l\'attaque de l\'allié';
if (m.sv) t2 += ' ; la cible fait un jet de sauvegarde de ' + m.sv + ' DD ' + mg.dd + ' : ' + m.d.split(' ; ')[1];
o.text = t2; if (m.e) o.eco = m.e;
}
tkW(e, function (u) { u.rs[cp.res] = int(u.rs[cp.res], 0) + 1; });
pv.msg = ''; pv.err = false;
if (scOn()) scState().m = 'main';
sendAction(o);
}
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-cap]') : null;
if (!b || b.disabled) return;
ev.preventDefault();
capUse(b.getAttribute('data-cap'));
});
function tkRes(e) {
var out = [], tot = 0;
classesFromX(e.x).forEach(function (c) { tot += c.lv; });
var pb = 2 + Math.floor((Math.max(1, tot) - 1) / 4);
classesFromX(e.x).forEach(function (c) {
var l = c.lv, n = c.n;
if (n === 'Barbare') out.push({ k: 'Rage', n: 'Rage', max: l >= 20 ? 99 : l >= 17 ? 6 : l >= 12 ? 5 : l >= 6 ? 4 : l >= 3 ? 3 : 2, r: 'l', d: 'dégâts +' + (l >= 16 ? 4 : l >= 9 ? 3 : 2) + ', résistance aux dégâts physiques' });
else if (n === 'Barde') out.push({ k: 'Inspiration bardique', n: 'Inspiration bardique (d' + (l >= 15 ? 12 : l >= 10 ? 10 : l >= 5 ? 8 : 6) + ')', max: Math.max(1, tkMod(e, 'cha')), r: l >= 5 ? 'c' : 'l', d: 'action bonus, un allié à 18 m' });
else if (n === 'Clerc' && l >= 2) out.push({ k: 'Conduit divin', n: 'Conduit divin', max: l >= 18 ? 3 : l >= 6 ? 2 : 1, r: 'c', d: 'renvoi des morts-vivants, capacité de domaine' });
else if (n === 'Druide' && l >= 2) out.push({ k: 'Forme sauvage', n: 'Forme sauvage', max: 2, r: 'c', d: 'prendre la forme d\'une bête' });
else if (n === 'Ensorceleur' && l >= 2) out.push({ k: 'Points de sorcellerie', n: 'Points de sorcellerie', max: l, r: 'l', d: 'métamagie, création d\'emplacements' });
else if (n === 'Guerrier') {
out.push({ k: 'Second souffle', n: 'Second souffle', max: l >= 10 ? 4 : l >= 4 ? 3 : 2, r: 'c', rc: 1, d: 'action bonus : 1d10 + niveau de guerrier PV' });
if (l >= 2) out.push({ k: 'Fougue', n: 'Fougue', max: l >= 17 ? 2 : 1, r: 'c', d: 'une action supplémentaire (une seule fois par tour)' });
if (l >= 9) out.push({ k: 'Inflexible', n: 'Inflexible', max: l >= 17 ? 3 : l >= 13 ? 2 : 1, r: 'l', d: 'relancer un jet de sauvegarde raté' });
var mg = mgOf(e, c);
if (mg) out.push({ k: 'Dés de supériorité', n: 'Dés de supériorité (d' + mg.dv + ')', max: mg.nd, r: 'c', d: 'manœuvres du Maître de guerre, DD ' + mg.dd });
}
else if (n === 'Magicien') out.push({ k: 'Restauration arcanique', n: 'Restauration arcanique', max: 1, r: 'l', d: 'après un repos court : récupère des emplacements (total ≤ ' + Math.ceil(l / 2) + ', niveau 5 max)' });
else if (n === 'Moine' && l >= 2) out.push({ k: 'Points de ki', n: 'Points de ki', max: l, r: 'c', d: 'Déluge de coups, Pas du vent, Défense patiente' });
else if (n === 'Occultiste') {
[6, 7, 8, 9].forEach(function (sl) { if (l >= ARC_LV[sl]) out.push({ k: 'Arcanum' + sl, n: 'Arcanum mystique (niv. ' + sl + ')', max: 1, r: 'l', d: 'un sort de niveau ' + sl + ' sans emplacement' }); });
}
else if (n === 'Druide (enfant de la mer)') {
if (l >= 2) out.push({ k: 'Défense ondoyante', n: 'Défense ondoyante', max: 1, r: 'c', d: 'réaction : désavantage à une attaque contre toi ou un allié à 3 m' });
if (l >= 7) out.push({ k: 'Bouclier des marées', n: 'Bouclier des marées', max: 1, r: 'c', d: 'résistance physique 1 min, 2d6 froid au corps à corps' });
if (l >= 10) out.push({ k: 'Bénédiction de l\'océan', n: 'Bénédiction de l\'océan', max: pb, r: 'l', d: 'respiration aquatique et nage, 1 h' });
if (l >= 14) out.push({ k: 'Invocation de navire', n: 'Invocation de navire', max: 1, r: 'l', d: 'navire de guerre et 25 matelots' });
if (c.sub === 'Voie de l\'océan sombre') {
if (l >= 3) out.push({ k: 'Armement sombre', n: 'Armement sombre', max: 1, r: 'c', d: 'dé d\'armement, critique 19-20' });
if (l >= 18) out.push({ k: 'Courroux de l\'océan', n: 'Courroux de l\'océan', max: 1, r: 'l', d: 'tourbillon de Contrôle de l\'eau' });
}
if (c.sub === 'Voie de la mer morte') {
if (l >= 2) out.push({ k: 'Toucher de vie', n: 'Toucher de vie (Soins)', max: pb, r: 'l', d: 'Soins des blessures sans emplacement' });
if (l >= 10) out.push({ k: 'Marée sans fin', n: 'Marée sans fin (Sanctification)', max: 1, r: 'l', d: 'Sanctification sans emplacement' });
if (l >= 18) out.push({ k: 'Mer éternelle', n: 'Mer éternelle (Résurrection)', max: 1, r: 'l', d: 'Résurrection sans emplacement, en pleine mer' });
}
}
else if (n === 'Chaman spirituel') {
out.push({ k: 'Conseil spirituel', n: 'Conseil spirituel', max: Math.max(1, tkMod(e, 'sag') + pb), r: 'l', d: 'Assistance (+1d4) pour toi ou une créature à 9 m' });
if (l >= 2) out.push({ k: 'Énergie spirituelle', n: 'Énergie spirituelle (PE)', max: (l + pb) * 2, r: 'l', d: 'Frappes liées à l\'âme 1 PE, canalisations et Ruine fantôme' });
if (l >= 3) out.push({ k: 'Forme d\'âme', n: 'Forme d\'âme', max: l >= 11 ? 4 : l >= 6 ? 3 : 2, r: 'l', d: 'un usage revient au repos court, ou 5 PE sans action' });
if (l >= 11) out.push({ k: 'Ruine fantôme', n: 'Ruine fantôme', max: 2 + (l >= 15 ? 1 : 0) + (l >= 17 ? 1 : 0), r: 'l', d: '4 PE, JdS de SAG, 2d10 force et étourdi' });
if (l >= 18) out.push({ k: 'Conduit éternel', n: 'Conduit éternel', max: 1, r: 'l', d: '12 PE, 1 min, Échos des disparus' });
}
else if (n === 'Maître de familier') {
if (l >= 9) out.push({ k: 'Forme du familier', n: 'Forme du familier', max: 1, r: 'c', d: 'fusion avec la forme animale' });
if (l >= 11) out.push({ k: 'Animal totem', n: 'Animal totem', max: c.sub === 'Familier sauvage' && l >= 14 ? 2 : 1, r: 'l', d: 'réaction, effet selon l\'animal' });
if (c.sub === 'Familier arcanique') {
if (l >= 6) out.push({ k: 'Toucher guérisseur', n: 'Toucher guérisseur', max: Math.max(1, tkMod(e, 'int')), r: 'l', d: 'le familier lance Soins des blessures' });
if (l >= 10) out.push({ k: 'Arcane de l\'arme', n: 'Arcane de l\'arme', max: 1, r: 'l', d: 'portée 15 m, +1d12 force' });
}
if (c.sub === 'Familier élémentaire') {
if (l >= 10) out.push({ k: 'Flux des éléments', n: 'Flux des éléments', max: 1, r: 'l', d: 'Absorption des éléments' });
if (l >= 17) out.push({ k: 'Déchaînement élémentaire', n: 'Déchaînement élémentaire', max: 1, r: 'l', d: 'le familier lance Cône de froid (élément choisi)' });
}
if (c.sub === 'Familier sauvage' && l >= 17) out.push({ k: 'Cri de la bête', n: 'Cri de la bête', max: 1, r: 'l', d: 'JdS Sagesse DD 18, peur dans 18 m' });
}
else if (n === 'Paladin') {
out.push({ k: 'Imposition des mains', n: 'Imposition des mains (PV)', max: 5 * l, r: 'l', d: 'réserve de soins' });
if (l >= 3) out.push({ k: 'Conduit divin', n: 'Conduit divin', max: 1, r: 'c', d: 'capacité de serment' });
}
});
(e.x && Array.isArray(e.x.cres) ? e.x.cres : []).forEach(function (r, i) {
if (r && r.n) out.push({ k: 'c:' + r.n, n: String(r.n), max: Math.max(1, int(r.max, 1)), r: r.r === 'c' ? 'c' : 'l', cu: i, d: '' });
});
spX(e).add.forEach(function (g) {
if (g && g.max != null && g.max > 0) { var rr = spByEn(g.e); if (rr) out.push({ k: 'sp:' + g.e, n: 'Sort : ' + rr.n, max: int(g.max, 1), r: g.r === 'c' ? 'c' : 'l', d: 'sort accordé par le MJ' }); }
});
var st0 = tkSlots(e);
if (!st0.slots.length && !st0.pact) SP.forEach(function (rr) {
if (rr.l > 0 && spHas(e, rr)) { var g2 = spGrant(e, rr); if (!g2 || g2.max == null) out.push({ k: 'sp:' + rr.e, n: 'Sort : ' + rr.n, max: 1, r: 'l', d: 'pas d\'emplacements : 1 lancer par repos long (le MJ peut changer)' }); }
});
return out;
}

var SPED = {}, SPEDU = {}, SPED_LS = 'tylchronicle-sped166', spedLoaded = false, SPEDF = { n: -1, m: {} }, spedPvSig = '';
var SPED_ALW = { 'Clerc': 'Toujours préparé (domaine)', 'Paladin': 'Toujours préparé (serment)', 'Druide (enfant de la mer)': 'Toujours connu (voie)' };
function spedArr(a) { return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x.length < 120; }).slice(0, 300) : []; }
function spedLs() {
if (spedLoaded) return;
spedLoaded = true;
try {
var o = JSON.parse(localStorage.getItem(SPED_LS) || '{}');
if (o && typeof o === 'object') Object.keys(o).forEach(function (k) {
var d = o[k], as = {};
if (!d || typeof d !== 'object') return;
if (d.as && typeof d.as === 'object') Object.keys(d.as).forEach(function (q) { if (typeof d.as[q] === 'string') as[q] = d.as[q].slice(0, 60); });
SPED[k] = { add: spedArr(d.add), del: spedArr(d.del), as: as };
});
} catch (e) { /* stockage indisponible : brouillon en mémoire seulement */ }
}
function spedPut() {
try {
var o = {}, n = 0;
Object.keys(SPED).forEach(function (k) { var d = SPED[k]; if (d && (d.add.length || d.del.length)) { o[k] = d; n++; } });
if (n) localStorage.setItem(SPED_LS, JSON.stringify(o)); else localStorage.removeItem(SPED_LS);
} catch (e) { /* ignoré */ }
}
function spedD(id) { spedLs(); var d = SPED[id]; if (!d) d = SPED[id] = { add: [], del: [], as: {} }; if (!d.as) d.as = {}; return d; }
function spedU(id) { return SPEDU[id] || (SPEDU[id] = { open: false, sc: '', lv: -1, q: '', cl: '', msg: '', err: false, ask: false }); }
function spedByName(t) {
if (SPEDF.n !== SP.length) { SPEDF = { n: SP.length, m: {} }; SP.forEach(function (r) { var k = fold(r.n).trim(); if (!SPEDF.m[k]) SPEDF.m[k] = r; }); }
return SPEDF.m[fold(t).trim()] || null;
}
function spedEnts(e) {
var x = e.x || {}, ab = x.ab || {}, out = [];
classesFromX(x).forEach(function (c) {
var cls = classByName(c.n), i;
if (!cls || !cls.cast || !CLASS_CODE[cls.n]) return;
for (i = 0; i < out.length; i++) if (out[i].n === cls.n) return;
var cnt = spellCounts(cls, c.lv, mod10(int(ab[cls.cast.ab], 10))), sub = subSpells(cls.n, c.sub, c.lv).map(function (r) { return r.e; });
out.push({ n: cls.n, code: CLASS_CODE[cls.n], s2: c.sub2, c: cnt, maxL: cnt.slots.length, alw: SPED_ALW[cls.n] ? sub : [], ext: SPED_ALW[cls.n] ? [] : sub });
});
return out;
}
function spedOnList(en, r) { return !!((r.cl && r.cl.indexOf(en.code) >= 0 && hbOk(r, en.s2)) || en.ext.indexOf(r.e) >= 0); }
function spedOk(en, r) { return r.l <= en.maxL && (r.l > 0 || en.c.cant > 0) && spedOnList(en, r); }
function spedToks(l) { var i = l.indexOf(':'); return i < 0 ? [] : l.slice(i + 1).split(',').map(function (t) { return t.trim(); }).filter(Boolean); }
function spedSetToks(l, t) { var i = l.indexOf(':'); return l.slice(0, i + 1) + (t.length ? ' ' + t.join(', ') : ''); }
function spedParse(txt, ents) {
var cur = ents.length === 1 ? ents[0].n : '';
return String(txt || '').split('\n').map(function (l) {
var m = /^(.+?) : sorts \(/.exec(l), o = { t: l, b: '', k: '', lv: -1, had: false };
if (m) for (var i = 0; i < ents.length; i++) if (ents[i].n === m[1]) cur = m[1];
o.b = cur;
if (/^Sorts mineurs\b/.test(l)) o.k = 'c';
else if ((m = /^Niveau (\d+) :/.exec(l))) { o.k = 's'; o.lv = +m[1]; }
else if (/^Sorts (connus|préparés) \(/.test(l)) o.k = 'h';
else if (/^Sorts supplémentaires ?:/.test(l)) o.k = 'x';
else if (/^(Sorts de domaine|Sorts de serment|Sorts de la voie|Liste étendue)/.test(l)) o.k = 'a';
else if (/^\s*(sorts?\b|tours?\b|cantrips?\b|grimoire)/i.test(l) && !/^Sorts \(caract/.test(l) && l.indexOf(':') > 0) o.k = 'o';
o.had = o.k !== 'h' && o.k !== 'a' && spedToks(l).length > 0;
return o;
});
}
function spedModel(e) {
var x = e.x || {}, ents = spedEnts(e), L = spedParse(String(x.sorts || ''), ents), loc = {}, M;
L.forEach(function (o, i) {
if (!o.k || o.k === 'h' || o.k === 'a') return;
spedToks(o.t).forEach(function (t) { var r = spedByName(t); if (r && !loc[r.e]) loc[r.e] = { i: i, b: o.b, k: o.k }; });
});
M = { e: e, ents: ents, L: L, loc: loc, X: spX(e), mine: {} };
SP.forEach(function (r) { if (spHas(e, r)) M.mine[r.e] = 1; });
return M;
}
function spedLock(M, r) {
for (var i = 0; i < M.ents.length; i++) if (M.ents[i].alw.indexOf(r.e) >= 0) return { k: 'alw', t: SPED_ALW[M.ents[i].n] };
if (spGrant(M.e, r)) return { k: 'gr', t: 'Accordé par le MJ' };
if (M.X.del.indexOf(r.e) >= 0) return { k: 'del', t: 'Retiré par le MJ' };
if (M.mine[r.e] && !M.loc[r.e]) return { k: 'note', t: 'Noté ailleurs' };
return null;
}
function spedEnt(M, r, pref) {
var lc = M.loc[r.e], i, en;
if (lc) for (i = 0; i < M.ents.length; i++) { en = M.ents[i]; if (en.n === lc.b && spedOk(en, r)) return en; }
if (pref) for (i = 0; i < M.ents.length; i++) { en = M.ents[i]; if (en.n === pref && spedOk(en, r)) return en; }
for (i = 0; i < M.ents.length; i++) if (spedOk(M.ents[i], r)) return M.ents[i];
return null;
}
function spedNorm(M, d) {
var a0 = d.add.length, d0 = d.del.length;
d.add = d.add.filter(function (k) { var r = spByEn(k); return r && !M.mine[k] && !spedLock(M, r); });
d.del = d.del.filter(function (k) { var r = spByEn(k); return r && M.mine[k] && !spedLock(M, r); });
Object.keys(d.as).forEach(function (k) { if (d.add.indexOf(k) < 0) delete d.as[k]; });
if (a0 !== d.add.length || d0 !== d.del.length) spedPut();
}
function spedOn(M, d, r) { return d ? d.add.indexOf(r.e) >= 0 || (!!M.mine[r.e] && d.del.indexOf(r.e) < 0) : !!M.mine[r.e]; }
function spedCount(M, d) {
var by = {}, o = { by: by, ex: 0, alw: 0, gr: 0 };
M.ents.forEach(function (en) { by[en.n] = { c: 0, s: 0 }; });
SP.forEach(function (r) {
if (!spedOn(M, d, r)) return;
var lk = spedLock(M, r);
if (lk && lk.k === 'alw') { o.alw++; return; }
if (lk && lk.k === 'gr') { o.gr++; return; }
var en = spedEnt(M, r, d && d.as[r.e]);
if (!en) { o.ex++; return; }
by[en.n][r.l === 0 ? 'c' : 's']++;
});
return o;
}
function spedKind(en, r) { return r.l === 0 ? 'sorts mineurs' : en.c.mode === 'known' ? 'sorts connus' : 'sorts préparés'; }
function spedDiff(d) {
var a = [];
d.del.forEach(function (k) { var r = spByEn(k); if (r) a.push({ s: '−', n: r.n }); });
d.add.forEach(function (k) { var r = spByEn(k); if (r) a.push({ s: '+', n: r.n }); });
return a;
}
function spedDiffTxt(df, max) { var l = df.slice(0, max || 99).map(function (x) { return x.s + ' ' + x.n; }); if (max && df.length > max) l.push('et ' + (df.length - max) + ' autre' + (df.length - max > 1 ? 's' : '')); return l.join(', '); }
function spedDiffHTML(df) {
if (!df.length) return '<span class="muted">Aucun changement pour l\'instant.</span>';
return '<b>Changements :</b> ' + df.map(function (x) { return '<span class="' + (x.s === '+' ? 'ad' : 'rm') + '">' + x.s + ' ' + esc(x.n) + '</span>'; }).join(' · ');
}
function spedCntHTML(M, d, you) {
var cn = spedCount(M, d), parts = [], ot = [];
if (!M.ents.length) parts.push('<div class="sped-c muted">' + (you ? 'Ta fiche n\'a' : 'Cette fiche n\'a') + ' pas de classe qui lance des sorts : seuls des sorts d\'autres listes peuvent être ajoutés (hors limite).</div>');
M.ents.forEach(function (en) {
var b = cn.by[en.n], seg = [], cl = function (v, m) { return v > m ? 'bad' : v === m ? 'full' : ''; };
if (en.c.cant) seg.push('<span class="' + cl(b.c, en.c.cant) + '">Sorts mineurs ' + b.c + '/' + en.c.cant + '</span>');
if (en.c.n && en.maxL) seg.push('<span class="' + cl(b.s, en.c.n) + '">' + (en.c.mode === 'known' ? 'Sorts connus ' : 'Sorts préparés ') + b.s + '/' + en.c.n + '</span>');
if (en.c.book) seg.push('<span class="muted">Grimoire : ' + en.c.book + ' sorts</span>');
if (!seg.length) seg.push('<span class="muted">pas encore de sorts à choisir</span>');
parts.push('<div class="sped-c"><b>' + esc(en.n) + '</b>' + seg.join('') + '</div>');
});
if (cn.alw) ot.push(cn.alw + ' toujours préparé' + (cn.alw > 1 ? 's' : '') + ' (hors limite)');
if (cn.gr) ot.push(cn.gr + ' accordé' + (cn.gr > 1 ? 's' : '') + ' par le MJ');
if (cn.ex) ot.push(cn.ex + ' d\'une autre liste (hors limite)');
if (ot.length) parts.push('<div class="sped-c muted">' + esc(ot.join(' · ')) + '</div>');
return parts.join('');
}
function spedAskHTML(df) {
return '<p><b>Jeter le brouillon ?</b> ' + esc(spedDiffTxt(df, 12)) + '</p><div class="sped-askb"><button type="button" class="btn sm danger" data-sped-a="drop">Oui, jeter mes changements</button><button type="button" class="btn sm" data-sped-a="keep">Non, continuer</button></div>';
}
function spedHTML(e, ctx) {
var id = e.id, d = spedD(id), u = spedU(id), you = ctx !== 'mj', h, df, M;
h = '<div class="sped' + (u.open ? ' open' : '') + '" data-sped="' + esc(id) + '" data-spedctx="' + esc(ctx) + '">';
if (!e.x) return h + '<p class="hint" style="margin:0">Pour changer les sorts ici, enregistre d\'abord la fiche une fois (« Ma fiche », crayon).</p></div>';
M = spedModel(e); spedNorm(M, d); df = spedDiff(d);
var who = you ? 'mes sorts' : 'les sorts', msg = '<p class="sped-msg' + (u.err ? ' err' : '') + '" role="status" aria-live="polite"' + (u.msg ? '' : ' hidden') + '>' + esc(u.msg) + '</p>';
if (!u.open) {
h += '<div class="sped-bar"><button type="button" class="btn primary sped-go" data-sped-a="open" aria-expanded="false">🔄 ' + (df.length ? 'Reprendre mes changements' : 'Changer ' + who) + '</button>' +
(df.length ? '<span class="sped-dirty">Modifications non enregistrées (' + df.length + ')</span>' : '') + '</div>';
return h + '<div class="sped-cnt sped-ro">' + spedCntHTML(M, null, you) + '</div>' + msg + '</div>';
}
h += '<div class="sped-hd"><h3 tabindex="-1">🔄 Changer ' + who + '</h3><span class="sped-dirty"' + (df.length ? '' : ' hidden') + '>Modifications non enregistrées</span></div>' +
'<p class="hint sped-hint">Brouillon : coche et décoche librement, rien n\'est enregistré avant « 💾 Enregistrer ».</p>' +
'<div class="sped-cnt" aria-live="polite">' + spedCntHTML(M, d, you) + '</div><div class="sped-diff">' + spedDiffHTML(df) + '</div><div class="sped-foot">' + msg +
'<div class="sped-ask" role="alertdialog" aria-label="Jeter le brouillon"' + (u.ask ? '' : ' hidden') + '>' + (u.ask ? spedAskHTML(df) : '') + '</div>' +
'<div class="sped-btns"><button type="button" class="btn primary" data-sped-a="save"' + (df.length ? '' : ' disabled') + '>💾 Enregistrer</button><button type="button" class="btn" data-sped-a="cancel">Annuler</button><button type="button" class="btn sm" data-sped-a="hide">Garder pour plus tard</button></div></div>';
var scs = (M.ents.length ? [['class', 'Ma liste de classe']] : []).concat([['mine', you ? 'Mes sorts' : 'Ses sorts'], ['other', 'Autres listes']]);
if (!scs.some(function (x) { return x[0] === u.sc; })) u.sc = scs[0][0];
if (M.ents.length && !M.ents.some(function (en) { return en.n === u.cl; })) u.cl = M.ents[0].n;
h += '<div class="chips" role="group" aria-label="Quels sorts afficher">' + scs.map(function (x) { return '<button type="button" class="chip' + (u.sc === x[0] ? ' on' : '') + '" data-sped-sc="' + x[0] + '" aria-pressed="' + (u.sc === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
if (M.ents.length > 1) h += '<label class="rowf">Classe <select data-sped-cl aria-label="Classe">' + M.ents.map(function (en) { return '<option' + (en.n === u.cl ? ' selected' : '') + '>' + esc(en.n) + '</option>'; }).join('') + '</select></label>';
var mx = 9;
if (u.sc === 'class') { mx = 0; M.ents.forEach(function (en) { if (M.ents.length < 2 || en.n === u.cl) mx = Math.max(mx, en.maxL); }); }
if (u.lv > mx) u.lv = -1;
h += '<div class="chips" role="group" aria-label="Niveau"><button type="button" class="chip' + (u.lv < 0 ? ' on' : '') + '" data-sped-lv="-1" aria-pressed="' + (u.lv < 0) + '">Tous</button>';
for (var i = 0; i <= mx; i++) h += '<button type="button" class="chip' + (u.lv === i ? ' on' : '') + '" data-sped-lv="' + i + '" aria-pressed="' + (u.lv === i) + '">' + (i === 0 ? 'Tours' : 'Niv. ' + i) + '</button>';
h += '</div><input type="search" data-sped-q data-key="spedq:' + esc(id) + '" placeholder="Chercher un sort" value="' + esc(u.q) + '" aria-label="Chercher un sort"><div class="sped-l spk-list" data-sped-l></div>';
return h + '</div>';
}
function spedRow(M, d, r, on, ctx) {
var lk = spedLock(M, r), u = spedU(M.e.id), en = spedEnt(M, r, d.as[r.e] || u.cl), wd;
if (lk) wd = ['🔒 ' + lk.t, '🔒 ' + lk.t];
else if (!en) wd = ['✓ Ajouté (autre liste)', '+ Ajouter (autre liste)'];
else if (r.l === 0 || en.c.mode === 'known') wd = ['✓ Connu', '+ Apprendre'];
else wd = ['✓ Préparé', '+ Préparer'];
var h = spkRow(r, { ctx: 'sped-' + ctx, on: on, pick: 'data-sped-k="' + r.ix + '"' + (lk ? ' aria-disabled="true"' : ''), on1: wd[0], off1: wd[1] });
return lk ? h.replace('<div class="spk-li', '<div class="spk-li sped-lk') : h;
}
function spedFill(host) {
var root = host.closest('[data-sped]');
if (!root) return;
var id = root.getAttribute('data-sped'), ctx = root.getAttribute('data-spedctx'), e = libById(id);
if (!e) return;
var d = spedD(id), u = spedU(id), M = spedModel(e), q = fold(String(u.q || '').trim()), sel = null;
spedNorm(M, d);
M.ents.forEach(function (en) { if (en.n === u.cl) sel = en; });
var pool = SP.filter(function (r) {
if (u.lv >= 0 && r.l !== u.lv) return false;
if (q && fold(r.n + ' ' + r.e).indexOf(q) < 0) return false;
if (u.sc === 'mine') return spedOn(M, d, r) || !!M.mine[r.e];
if (u.sc === 'other') return !M.ents.some(function (en) { return spedOnList(en, r); });
return M.ents.some(function (en) { return (M.ents.length < 2 || en === sel) && (spedOk(en, r) || en.alw.indexOf(r.e) >= 0); });
}).sort(function (a, b) { return a.l - b.l || a.n.localeCompare(b.n, 'fr'); });
spkFill(host, pool, function (r) { return spedOn(M, d, r); }, function (r, on) { return spedRow(M, d, r, on, ctx); },
'<p class="hint">' + (u.sc === 'mine' ? 'Aucun sort pour l\'instant : choisis « Ma liste de classe » ou « Autres listes ».' : 'Aucun sort ne correspond.') + '</p>', 'sped-' + ctx + '-' + id, u.sc + '|' + u.lv + '|' + q + '|' + u.cl);
}
function spedMountAll() { Array.prototype.forEach.call(document.querySelectorAll('[data-sped-l]'), function (h) { if (!h.__spk) spedFill(h); }); }
function spedRoots(id) { return Array.prototype.filter.call(document.querySelectorAll('[data-sped]'), function (el) { return el.getAttribute('data-sped') === id; }); }
function spedRefresh(id, focus) {
var e = libById(id);
spedRoots(id).forEach(function (el) {
if (!e) { el.innerHTML = ''; return; }
var w = document.createElement('div');
w.innerHTML = spedHTML(e, el.getAttribute('data-spedctx'));
if (w.firstChild) el.parentNode.replaceChild(w.firstChild, el);
});
spedMountAll(); spedPvCls(); spedTab();
if (focus) { var r0 = spedRoots(id)[0], f = r0 && r0.querySelector(focus); if (f) { try { f.focus(); } catch (er) { /* ignoré */ } } }
}
function spedSoft(root, M, d) {
var u = spedU(M.e.id), df = spedDiff(d), q = function (x) { return root.querySelector(x); }, you = root.getAttribute('data-spedctx') !== 'mj';
if (!q('.sped-hd')) { spedRefresh(M.e.id); return; }
q('.sped-cnt').innerHTML = spedCntHTML(M, d, you);
q('.sped-diff').innerHTML = spedDiffHTML(df);
var m = q('.sped-msg'); m.hidden = !u.msg; m.textContent = u.msg; m.className = 'sped-msg' + (u.err ? ' err' : '');
var ak = q('.sped-ask'); ak.hidden = !u.ask; ak.innerHTML = u.ask ? spedAskHTML(df) : '';
q('[data-sped-a="save"]').disabled = !df.length;
q('.sped-hd .sped-dirty').hidden = !df.length;
var host = q('[data-sped-l]'); if (host) spkSync(host, function (r) { return spedOn(M, d, r); });
spedTab();
}
function spedLockMsg(lk, r, you) {
if (lk.k === 'alw') return r.n + ' : ' + lk.t.toLowerCase() + ', hors limite. Il ne se retire pas.';
if (lk.k === 'gr') return r.n + ' est accordé par le MJ' + (you ? ' : demande-lui pour le retirer.' : ' : retire-le avec « Retirer » dans la liste du MJ.');
if (lk.k === 'del') return r.n + ' a été retiré par le MJ' + (you ? ' : demande-lui pour le rendre.' : ' : ajoute-le avec « Ajouter un sort » dans la liste du MJ.');
return r.n + ' est écrit ailleurs sur la fiche (pas dans le bloc « Sorts ») : modifie-le dans « Ma fiche ».';
}
function spedToggle(root, ix) {
var id = root.getAttribute('data-sped'), e = libById(id), r = spById(ix), you = root.getAttribute('data-spedctx') !== 'mj';
if (!e || !r) return;
var d = spedD(id), u = spedU(id), M = spedModel(e);
spedNorm(M, d);
var lk = spedLock(M, r);
u.ask = false; u.msg = ''; u.err = false;
if (lk) { u.msg = '🔒 ' + spedLockMsg(lk, r, you); u.err = true; }
else if (spedOn(M, d, r)) {
var i = d.add.indexOf(r.e);
if (i >= 0) { d.add.splice(i, 1); delete d.as[r.e]; } else d.del.push(r.e);
} else {
var en = spedEnt(M, r, M.ents.length > 1 ? u.cl : '');
if (en) {
var k = r.l === 0 ? 'c' : 's', lim = r.l === 0 ? en.c.cant : en.c.n, cur = spedCount(M, d).by[en.n][k];
if (cur + 1 > lim) {
u.msg = 'Limite atteinte : ' + cur + '/' + lim + ' ' + spedKind(en, r) + (M.ents.length > 1 ? ' (' + en.n + ')' : '') + '. Décoche d\'abord un sort pour prendre ' + r.n + '.'; u.err = true;
spedSoft(root, M, d); return;
}
}
var j = d.del.indexOf(r.e);
if (j >= 0) d.del.splice(j, 1); else { d.add.push(r.e); if (en) d.as[r.e] = en.n; }
}
spedPut(); spedSoft(root, M, d);
}
function spedOver(M, d) {
var a = spedCount(M, d).by, o = spedCount(M, null).by, bad = [];
M.ents.forEach(function (en) {
[['c', en.c.cant, 'sorts mineurs'], ['s', en.c.n, en.c.mode === 'known' ? 'sorts connus' : 'sorts préparés']].forEach(function (z) {
var v = a[en.n][z[0]]; if (v > z[1] && v > o[en.n][z[0]]) bad.push((M.ents.length > 1 ? en.n + ' : ' : '') + v + '/' + z[1] + ' ' + z[2]);
});
});
return bad.length ? 'Trop de sorts : ' + bad.join(' · ') + '. Décoche-en avant d\'enregistrer.' : '';
}
function spedAddTok(l, n) { var t = spedToks(l); t.push(n); return spedSetToks(l, t); }
function spedIns(L, M, en, r) {
var inB = function (o) { return o.b === en.n || (M.ents.length === 1 && !o.b); }, i, pos = -1, last = -1;
if (r.l === 0) {
for (i = 0; i < L.length; i++) if (inB(L[i]) && L[i].k === 'c') { L[i].t = spedAddTok(L[i].t, r.n); return; }
for (i = 0; i < L.length; i++) if (inB(L[i]) && (L[i].k === 'h' || L[i].k === 's')) { pos = i; break; }
if (pos < 0) { for (i = 0; i < L.length; i++) if (inB(L[i]) && L[i].k !== 'x' && L[i].k !== 'a') last = i; pos = last >= 0 ? last + 1 : L.length; }
L.splice(pos, 0, { t: 'Sorts mineurs (' + en.c.cant + ') : ' + r.n, b: en.n, k: 'c', lv: 0, had: true });
return;
}
for (i = 0; i < L.length; i++) if (inB(L[i]) && L[i].k === 's' && L[i].lv === r.l) { L[i].t = spedAddTok(L[i].t, r.n); return; }
for (i = 0; i < L.length; i++) if (inB(L[i]) && L[i].k === 's') { if (L[i].lv > r.l && pos < 0) pos = i; last = i; }
if (pos < 0 && last >= 0) pos = last + 1;
if (pos < 0) for (i = 0; i < L.length; i++) if (inB(L[i]) && (L[i].k === 'h' || L[i].k === 'c')) pos = i + 1;
if (pos < 0) { for (i = 0; i < L.length; i++) if (inB(L[i]) && L[i].k !== 'x' && L[i].k !== 'a') last = i; pos = last >= 0 ? last + 1 : L.length; }
L.splice(pos, 0, { t: 'Niveau ' + r.l + ' : ' + r.n, b: en.n, k: 's', lv: r.l, had: true });
}
function spedBuild(M, d) {
var L = M.L.map(function (o) { return { t: o.t, b: o.b, k: o.k, lv: o.lv, had: o.had }; }), extra = [], cn = spedCount(M, d);
d.del.forEach(function (k) {
var r = spByEn(k), lc = M.loc[k];
if (!r || !lc) return;
var o = L[lc.i], f = fold(r.n).trim();
o.t = spedSetToks(o.t, spedToks(o.t).filter(function (t) { return fold(t).trim() !== f; }));
});
d.add.forEach(function (k) {
var r = spByEn(k);
if (!r) return;
var en = spedEnt(M, r, d.as[k]);
if (en) spedIns(L, M, en, r); else extra.push(r.n);
});
L = L.filter(function (o) { return !(o.had && (o.k === 's' || o.k === 'x' || o.k === 'o') && !spedToks(o.t).length); });
L.forEach(function (o) {
if (o.k !== 'h') return;
M.ents.forEach(function (en) { if (en.n === o.b) o.t = o.t.replace(/^(Sorts (?:connus|préparés) \()[^)]*\)/, function (a0, p1) { return p1 + en.c.n + ' · ' + cn.by[en.n].s + ' choisis)'; }); });
});
var txt = L.map(function (o) { return o.t; }).join('\n');
if (extra.length) txt = spxWrite(txt, spxNames(txt).concat(extra));
return txt;
}
function spedNotes(e, oldS, newS) {
var n = String(e.notes || '');
if (oldS && n.split(oldS).length === 2) return n.replace(oldS, function () { return newS; });
if (!oldS) return n ? n + '\n' + newS : newS;
if (e.ct === 'pj' || hasTag(e, 'PJ')) { var v = pvVals(e); v.sorts = newS; return composeNotes('pj', v); }
return null;
}
function spedSave(id) {
var e = libById(id), d = spedD(id), u = spedU(id), you = role === 'joueur';
if (!e || !e.x) return;
if (you) { var me = myEntry(); if (!me || me.id !== id || !hasTag(e, 'PJ')) { u.msg = 'Ce personnage n\'a plus le tag PJ : seul le MJ peut le modifier.'; u.err = true; spedRefresh(id); return; } }
var M = spedModel(e);
spedNorm(M, d);
var df = spedDiff(d);
u.ask = false;
if (!df.length) { u.open = false; u.msg = ''; spedRefresh(id, '.sped-go'); return; }
var bad = spedOver(M, d);
if (bad) { u.msg = bad; u.err = true; spedRefresh(id); return; }
var oldS = String(e.x.sorts || ''), newS = spedBuild(M, d), newN = spedNotes(e, oldS, newS), miss = [];
if (newN != null) {
var own = spOwned(newN);
SP.forEach(function (r) { var has = M.X.del.indexOf(r.e) < 0 && (!!spGrant(e, r) || !!own[r.e]); if (has !== spedOn(M, d, r)) miss.push(r.n); });
}
if (newN == null || miss.length) { u.msg = 'Enregistrement impossible sans risque' + (miss.length ? ' (' + miss.slice(0, 4).join(', ') + ')' : '') + ' : modifie ces sorts dans « Ma fiche ».'; u.err = true; spedRefresh(id); return; }
var n = JSON.parse(JSON.stringify(e)), base = JSON.parse(JSON.stringify(e)), done = (you ? 'Sorts enregistrés' : 'Sorts de ' + e.name + ' enregistrés') + ' ✔';
n.x.sorts = newS; n.notes = newN;
if (libCol) saveNote = done;
if (libSave(n, base) === 'conflict') { saveNote = ''; u.msg = 'La fiche a changé pendant ce temps : vérifie puis enregistre à nouveau.'; u.err = true; spedRefresh(id); return; }
if (!libCol) toast(done);
SPED[id] = { add: [], del: [], as: {} }; spedPut();
u.open = false; u.err = false; u.msg = 'Enregistré : ' + spedDiffTxt(df) + '.';
var line = spedDiffTxt(df, 8);
if (you) { if (actCol) sendAction({ t: 'say', actor: '', who: e.name, text: 'change ses sorts : ' + line }); }
else { try { logLine('Le MJ change les sorts de ' + e.name + ' : ' + line); } catch (er) { /* ignoré */ } }
spedRefresh(id, '.sped-go');
}
function spedPvCls() { var b = $('pvSpellBox'), e = role === 'joueur' ? myEntry() : null; if (b) b.classList.toggle('sped-on', !!(e && e.x && spedU(e.id).open)); }
function spedTab() {
var b = $('pvTab-sorts');
if (!b) return;
var e = role === 'joueur' ? myEntry() : null, d = e ? SPED[e.id] : null, n = d ? d.add.length + d.del.length : 0, dot = b.querySelector('.sped-tdot');
if (n && !dot) { dot = document.createElement('span'); dot.className = 'sped-tdot'; dot.title = 'Modifications de sorts non enregistrées'; dot.innerHTML = '<span class="pvsr">Modifications non enregistrées</span>'; b.appendChild(dot); }
else if (!n && dot) dot.parentNode.removeChild(dot);
}
function spedPv(e) {
var host = $('pvSpEd');
if (!host) return;
if (!e || role !== 'joueur') { if (host.innerHTML) host.innerHTML = ''; spedPvSig = ''; spedPvCls(); return; }
var x = e.x || {}, sig = e.id + '|' + (e.notes || '') + '|' + String(x.sorts || '') + '|' + sj(x.spx || null) + '|' + sj(x.classes || null) + '|' + sj(x.ab || null) + '|' + sj(e.tags || []) + '|' + SP.length;
if (sig === spedPvSig && host.firstChild) return;
spedPvSig = sig;
host.innerHTML = spedHTML(e, 'pv');
spedMountAll(); spedPvCls(); spedTab();
}
function spedRootOk(root) {
if (role !== 'joueur') return true;
var me = myEntry();
return !!me && me.id === root.getAttribute('data-sped');
}
document.addEventListener('click', function (ev) {
var t = ev.target;
if (!t || !t.closest) return;
var root = t.closest('[data-sped]');
if (!root || !spedRootOk(root)) return;
var id = root.getAttribute('data-sped'), u = spedU(id), a = t.closest('[data-sped-a]'), k = t.closest('[data-sped-k]'), sc = t.closest('[data-sped-sc]'), lv = t.closest('[data-sped-lv]');
if (k) { ev.preventDefault(); spedToggle(root, int(k.getAttribute('data-sped-k'), -1)); return; }
if (sc) { u.sc = sc.getAttribute('data-sped-sc'); spedRefresh(id, '[data-sped-sc="' + u.sc + '"]'); return; }
if (lv) { u.lv = int(lv.getAttribute('data-sped-lv'), -1); spedRefresh(id, '[data-sped-lv="' + u.lv + '"]'); return; }
if (!a || a.disabled) return;
ev.preventDefault();
var act = a.getAttribute('data-sped-a'), e = libById(id), d = spedD(id), dirty = false, fo = '';
if (e && e.x) { var M = spedModel(e); spedNorm(M, d); dirty = spedDiff(d).length > 0; }
if (act === 'save') { spedSave(id); return; }
if (act === 'open') { u.open = true; u.msg = ''; u.err = false; u.ask = false; fo = '.sped-hd h3'; }
else if (act === 'hide') { u.open = false; u.ask = false; u.err = false; u.msg = dirty ? 'Brouillon gardé : il n\'est pas encore enregistré.' : ''; fo = '.sped-go'; }
else if (act === 'cancel') {
if (dirty) { u.ask = true; u.msg = ''; u.err = false; fo = '[data-sped-a="keep"]'; }
else { u.open = false; u.ask = false; u.msg = ''; fo = '.sped-go'; }
}
else if (act === 'keep') { u.ask = false; fo = '[data-sped-a="cancel"]'; }
else if (act === 'drop') { SPED[id] = { add: [], del: [], as: {} }; spedPut(); u.ask = false; u.open = false; u.err = false; u.msg = 'Changements annulés : les sorts n\'ont pas changé.'; fo = '.sped-go'; }
else return;
spedRefresh(id, fo);
});
document.addEventListener('input', function (ev) {
var t = ev.target;
if (!t || !t.hasAttribute || !t.hasAttribute('data-sped-q')) return;
var root = t.closest('[data-sped]');
if (!root || !spedRootOk(root)) return;
spedU(root.getAttribute('data-sped')).q = t.value;
var host = root.querySelector('[data-sped-l]'); if (host) spedFill(host);
});
document.addEventListener('change', function (ev) {
var t = ev.target;
if (!t || !t.hasAttribute || !t.hasAttribute('data-sped-cl')) return;
var root = t.closest('[data-sped]');
if (!root || !spedRootOk(root)) return;
var id = root.getAttribute('data-sped');
spedU(id).cl = t.value; spedRefresh(id, '[data-sped-cl]');
});

var spmjOpen = {}, spmjQ = {};
function spmjRes(e) {
var q = fold(spmjQ[e.id] || '').trim();
if (q.length < 2) return '<p class="hint" style="margin:4px 0">Tape au moins 2 lettres pour chercher un sort du grimoire.</p>';
var res = SP.filter(function (r) { return !spHas(e, r) && (fold(r.n).indexOf(q) >= 0 || fold(r.e).indexOf(q) >= 0); }).sort(function (a, b) { return (a.l - b.l) || a.n.localeCompare(b.n, 'fr'); }).slice(0, 10);
return res.length ? res.map(function (r) { return spkRow(r, { ctx: 'mj-' + e.id, on: false, act: 1, off1: '+ Ajouter', pick: 'data-spmj="add" data-e="' + esc(e.id) + '" data-s="' + esc(r.e) + '"' }); }).join('') : '<p class="hint" style="margin:4px 0">Aucun sort trouvé.</p>';
}
function spmjHTML(e) {
var open = !!spmjOpen[e.id], mine = SP.filter(function (r) { return spHas(e, r); }).sort(function (a, b) { return (a.l - b.l) || a.n.localeCompare(b.n, 'fr'); });
var h = '<div class="tkcard spmj"><button type="button" class="btn sm" data-spmj="toggle" data-e="' + esc(e.id) + '" aria-expanded="' + open + '">' + (open ? 'Fermer les sorts' : 'Sorts (' + mine.length + ')') + '</button>';
if (!open) return h + '</div>';
h += '<p class="hint" style="margin:6px 0">Tous les personnages peuvent lancer des sorts. Ajoute ou retire des sorts pour ' + esc(e.name) + '. « Utilisations » : vide = emplacements (ou 1 par repos long sans emplacements), 0 = illimité, un nombre = ce nombre par repos.</p>';
h += spedHTML(e, 'mj');
h += '<div class="spmj-list">' + (mine.length ? mine.map(function (r) {
var g = spGrant(e, r), mx = g && g.max != null ? g.max : '';
return '<div class="tkl"><span class="tkn">' + (r.l ? 'Niv. ' + r.l : 'Mineur') + ' · ' + esc(r.n) + '</span>' +
(r.l ? '<label class="rowf" style="gap:4px">Utilisations <input type="number" min="0" max="9" style="width:4em" data-spmj-max data-e="' + esc(e.id) + '" data-s="' + esc(r.e) + '" value="' + esc(mx) + '" placeholder="auto"></label>' +
'<select data-spmj-r data-e="' + esc(e.id) + '" data-s="' + esc(r.e) + '" aria-label="Récupération"><option value="l"' + (g && g.r === 'c' ? '' : ' selected') + '>repos long</option><option value="c"' + (g && g.r === 'c' ? ' selected' : '') + '>repos court</option></select>' : '') +
'<button type="button" class="btn sm danger" data-spmj="del" data-e="' + esc(e.id) + '" data-s="' + esc(r.e) + '" aria-label="Retirer ' + esc(r.n) + '">Retirer</button></div>';
}).join('') : '<p class="hint">Aucun sort pour l\'instant.</p>') + '</div>';
h += '<label class="rowf" style="margin-top:6px">Ajouter un sort <input type="text" data-spmj-q data-e="' + esc(e.id) + '" placeholder="Nom du sort (Bouclier, Boule de feu…)" value="' + esc(spmjQ[e.id] || '') + '" style="flex:1;min-width:0"></label><div class="spmj-res" id="spmj-res-' + esc(e.id) + '" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">' + spmjRes(e) + '</div>';
return h + '</div>';
}
function spmjEdit(e, fn) {
e.x = e.x || {};
var X = e.x.spx = { add: spX(e).add.slice(), del: spX(e).del.slice() };
fn(X);
libSave(e);
if (libCol) render();
}
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-spmj]') : null;
if (!b || role === 'joueur') return;
var e = libById(b.getAttribute('data-e')), k = b.getAttribute('data-spmj'), sid = b.getAttribute('data-s');
if (!e) return;
ev.preventDefault();
if (k === 'toggle') { spmjOpen[e.id] = !spmjOpen[e.id]; render(); return; }
if (k === 'add') {
spmjEdit(e, function (X) { X.del = X.del.filter(function (x) { return x !== sid; }); if (!X.add.some(function (g) { return g && g.e === sid; })) X.add.push({ e: sid, max: null, r: 'l' }); });
spmjQ[e.id] = ''; render();
} else if (k === 'del') {
spmjEdit(e, function (X) { X.add = X.add.filter(function (g) { return !g || g.e !== sid; }); var rr = spByEn(sid); if (rr && spInNotes(e, rr) && X.del.indexOf(sid) < 0) X.del.push(sid); });
render();
}
});
document.addEventListener('input', function (ev) {
var q = ev.target && ev.target.hasAttribute && ev.target.hasAttribute('data-spmj-q') ? ev.target : null;
if (!q || role === 'joueur') return;
var e = libById(q.getAttribute('data-e')), host = e ? document.getElementById('spmj-res-' + e.id) : null;
if (!e || !host) return;
spmjQ[e.id] = q.value; host.innerHTML = spmjRes(e);
});
document.addEventListener('change', function (ev) {
var t = ev.target;
if (!t || !t.hasAttribute || role === 'joueur' || !(t.hasAttribute('data-spmj-max') || t.hasAttribute('data-spmj-r'))) return;
var e = libById(t.getAttribute('data-e')), sid = t.getAttribute('data-s');
if (!e) return;
spmjEdit(e, function (X) {
var g = null; X.add.forEach(function (x) { if (x && x.e === sid) g = x; });
if (!g) { g = { e: sid, max: null, r: 'l' }; X.add.push(g); } else { var i0 = X.add.indexOf(g); g = { e: g.e, max: g.max, r: g.r }; X.add[i0] = g; }
if (t.hasAttribute('data-spmj-max')) g.max = t.value === '' ? null : Math.max(0, Math.min(9, int(t.value, 0)));
else g.r = t.value === 'c' ? 'c' : 'l';
});
render();
});

function tkHD(e) {
var o = {};
classesFromX(e.x).forEach(function (c) { var cl = classByName(c.n); if (cl) o[cl.dv] = (o[cl.dv] || 0) + c.lv; });
return o;
}
function tkRest(e, kind) {
if (e.x && e.x.benis) e.x.benis = null;   /* un repos met fin à la Bénédiction */
tkW(e, function (u) {
if (tkCharges(e, kind === 'long')) migChSync();
tkRes(e).forEach(function (r) {
if (kind !== 'long' && r.r !== 'c') return;
var reste = kind !== 'long' && r.rc ? Math.min(r.max, int(u.rs[r.k], 0)) - r.rc : 0;   /* rc : recharge partielle au repos court (nombre rendu) */
if (reste > 0) u.rs[r.k] = reste; else delete u.rs[r.k];
});
u.pa = 0;
if (kind === 'long') {
u.sl = {}; u.conc = ''; u.lr = int(u.lr, 0) + 1;
u.hd = {};   /* règles 2024 : le repos long rend tous les dés de vie */
}
});
}
function concOf(c) {
var e = c ? libFor(c) : null, s = e && e.x && e.x.use && e.x.use.conc ? String(e.x.use.conc) : '';
return s || (c && condHas(c, 'Concentration') ? 'sort' : '');   /* la fiche, ou la puce « Concentration » (monstres, PNJ) */
}
/* à chaque instance de dégâts (attaque, zone, retrait à la main, action joueuse) : un rappel « Jet de Constitution DD X », X = max(10, moitié des dégâts arrondie à l'inférieur), au plus 30 (règles 2024). Appelé dans mutate(). */
function concHit(c, n) {
var s = concOf(c);
if (!s || !(n >= 1)) return '';
if (c.hp <= 0) { delete c.cr; return ' · concentration sur ' + s + ' brisée'; }
var dd = Math.min(30, Math.max(10, Math.floor(n / 2)));
c.cr = (c.cr || []).concat([dd]).slice(-6);
return ' · ⚠ concentration (' + s + ') : jet de Con DD ' + dd;
}
function crHTML(c) {
return (c.cr || []).map(function (dd, i) { return '<div class="conc-rem" role="alert"><span>⚠ Concentration : <b>Jet de Constitution DD ' + int(dd, 10) + '</b></span><button type="button" class="btn sm" data-act="crok" data-i="' + i + '" aria-label="Écarter le rappel de concentration DD ' + int(dd, 10) + '">Fait</button></div>'; }).join('');
}
function tkCast(e, r, slot, dry) {
var res = { err: '', replaced: '' };
if (!tkOK(e)) return res;
var deny = spAccess(e, r);
if (deny) { res.err = deny; return res; }
var S0 = tkSlots(e), u0 = tkUse(e), use = null, g = spGrant(e, r), key = 'sp:' + r.e, lim = null;
if (r.l > 0) {
var noSlots = !(S0.slots.length || S0.pact);
if (g && g.max != null && g.max > 0) lim = { max: int(g.max, 1), r: g.r === 'c' ? 'c' : 'l' };
else if (g && g.max != null && g.max === 0) lim = null;
else if (noSlots) lim = { max: 1, r: 'l' };
if (lim) {
if (int(u0.rs[key], 0) >= lim.max) { res.err = 'Plus d\'utilisation de ' + r.n + ' (' + (lim.r === 'c' ? 'repos court' : 'repos long') + ' pour la recharger).'; return res; }
use = 'i';
} else if (!noSlots && !(g && g.max === 0)) {
var sharedOK = S0.slots.length && slot <= S0.slots.length && (S0.slots[slot - 1] || 0) - int(u0.sl[slot], 0) > 0;
var pactOK = S0.pact && slot <= 9 && r.l <= S0.pact.lvl && S0.pact.n - u0.pa > 0;
var arcOK = r.l >= 6 && slot === r.l && classesFromX(e.x).some(function (c) { return c.n === 'Occultiste' && c.lv >= (ARC_LV[r.l] || 99); }) && int((u0.rs || {})['Arcanum' + r.l], 0) < 1;
if (sharedOK) use = 's';
else if (pactOK) use = 'p';
else if (arcOK) use = 'a';
else {
res.err = 'Plus d\'emplacement pour ' + r.n + (S0.slots.length ? ' au niveau ' + slot : '') + '. Choisis un autre niveau ou fais un repos.';
return res;
}
}
}
if (!use && !r.k) return res;
if (dry) return res;
if (r.e === 'Bless' && e.x && e.x.benis) e.x.benis = null;   /* nouveau lancement : les anciennes cibles ne reviennent pas */
tkW(e, function (u) {
if (use === 'i') u.rs[key] = int(u.rs[key], 0) + 1;
else if (use === 's') u.sl[slot] = int(u.sl[slot], 0) + 1;
else if (use === 'p') u.pa = int(u.pa, 0) + 1;
else if (use === 'a') u.rs['Arcanum' + r.l] = 1;
if (r.k) { if (u.conc && u.conc !== r.n) res.replaced = u.conc; u.conc = r.n; }
});
return res;
}
function tkPips(e, key, mx, used, attrs) {
var h = '<span class="pips">';
for (var i = 0; i < mx; i++) {
var on = i < mx - used;
h += '<button type="button" class="pip' + (on ? ' on' : '') + '" ' + attrs + ' data-i="' + i + '" aria-pressed="' + on + '" aria-label="' + esc(key) + ' ' + (i + 1) + (on ? ', disponible' : ', utilisé') + '"></button>';
}
return h + '</span>';
}
function tkSummary(e) {
var s = tkSlots(e), u = tkUse(e), out = [];
s.slots.forEach(function (mx, i) { if (mx) out.push((i + 1) + ': ' + (mx - int(u.sl[i + 1], 0)) + '/' + mx); });
if (s.pact) out.push('Pacte ' + (s.pact.n - u.pa) + '/' + s.pact.n);
return out.join(' · ');
}
function tkInner(e, c, full) {
var s = tkSlots(e), u = tkUse(e), res = tkRes(e), hd = tkHD(e), id = esc(e.id), cid = c ? ' data-c="' + esc(c.id) + '"' : '', h = '<div class="tk">';
if (tkMsgs[e.id]) h += '<div class="msg">' + esc(tkMsgs[e.id]) + '</div>';
if (u.conc) h += '<div class="tkconc"><b>Concentration</b> : ' + esc(u.conc) + ' <button type="button" class="btn sm" data-tk="conc" data-e="' + id + '"' + cid + '>Arrêter</button></div>';
s.slots.forEach(function (mx, i) {
if (!mx) return;
h += '<div class="tkl"><span class="tkn">Niv. ' + (i + 1) + '</span>' + tkPips(e, 'Emplacement niv. ' + (i + 1), mx, Math.min(mx, int(u.sl[i + 1], 0)), 'data-tk="sl" data-e="' + id + '" data-l="' + (i + 1) + '"') + '<span class="tkv">' + (mx - int(u.sl[i + 1], 0)) + '/' + mx + '</span></div>';
});
if (s.pact) h += '<div class="tkl"><span class="tkn">Pacte niv. ' + s.pact.lvl + '</span>' + tkPips(e, 'Emplacement de pacte', s.pact.n, Math.min(s.pact.n, u.pa), 'data-tk="pa" data-e="' + id + '"') + '<span class="tkv">' + (s.pact.n - u.pa) + '/' + s.pact.n + ' · repos court</span></div>';
res.forEach(function (r) {
var used = Math.min(r.max, int(u.rs[r.k], 0)), k = esc(r.k);
h += '<div class="tkl"><span class="tkn" title="' + esc(r.d || '') + '">' + esc(r.n) + '</span>';
if (r.max <= 12) h += tkPips(e, r.n, r.max, used, 'data-tk="rs" data-e="' + id + '" data-k="' + k + '"');
else h += '<span class="tkctr"><button type="button" class="btn sm" data-tk="rd" data-e="' + id + '" data-k="' + k + '" data-d="5">−5</button><button type="button" class="btn sm" data-tk="rd" data-e="' + id + '" data-k="' + k + '" data-d="1">−1</button><button type="button" class="btn sm" data-tk="rd" data-e="' + id + '" data-k="' + k + '" data-d="-1">+1</button></span>';
h += '<span class="tkv">' + (r.max - used) + '/' + r.max + ' · ' + (r.rc ? r.rc + ' au repos court, tout au repos long' : r.r === 'c' ? 'repos court' : 'repos long') + '</span>';
if (full && r.cu != null) h += '<button type="button" class="btn sm" data-tk="cdel" data-e="' + id + '" data-k="' + r.cu + '" aria-label="Retirer ' + esc(r.n) + '">×</button>';
h += '</div>';
});
var hdk = Object.keys(hd).sort(function (a, b) { return b - a; });
if (hdk.length) {
h += '<div class="tkl"><span class="tkn">Dés de vie</span>' + hdk.map(function (k) {
var left = hd[k] - Math.min(hd[k], int(u.hd[k], 0));
return '<button type="button" class="btn sm" data-tk="hd" data-e="' + id + '"' + cid + ' data-die="' + k + '"' + (left ? '' : ' disabled') + '>d' + k + ' · ' + left + '/' + hd[k] + '</button>';
}).join(' ') + '<span class="tkv">toucher = dépenser</span></div>';
}
var lk = 'tkl:' + e.id;
h += '<div class="tkrest"><button type="button" class="btn sm" data-tk="rest" data-r="court" data-e="' + id + '"' + cid + '>Repos court</button><button type="button" class="btn sm' + (armed === lk ? ' armed' : '') + '" data-tk="rest" data-r="long" data-e="' + id + '"' + cid + '>' + (armed === lk ? 'Confirmer le repos long ?' : 'Repos long') + '</button></div>';
if (full) {
h += '<details class="tkadd"><summary>Ajouter une ressource (arme, objet, pouvoir…)</summary><div class="rowf"><input type="text" data-tkin="n" placeholder="Nom" value="' + esc(tkAdd.n) + '" aria-label="Nom de la ressource"><input type="number" data-tkin="max" min="1" max="99" value="' + esc(tkAdd.max) + '" aria-label="Utilisations"><select data-tkin="r" aria-label="Récupération"><option value="l"' + (tkAdd.r === 'l' ? ' selected' : '') + '>Repos long</option><option value="c"' + (tkAdd.r === 'c' ? ' selected' : '') + '>Repos court</option></select><button type="button" class="btn sm primary" data-tk="cadd" data-e="' + id + '">Ajouter</button></div></details>';
}
return h + '</div>';
}
function trackCard(e, c) {
if (!tkOK(e)) return '';
var open = !!tkOpen[e.id], u = tkUse(e), sum = tkSummary(e);
return '<div class="tkcard"><button type="button" class="btn sm" data-tk="toggle" data-e="' + esc(e.id) + '" aria-expanded="' + open + '">' + (open ? 'Fermer les ressources' : 'Ressources') + '</button>' +
'<span class="tksum">' + esc(sum) + (u.conc ? ' · Conc. : ' + esc(u.conc) : '') + '</span>' + (open ? tkInner(e, c, false) : '') + '</div>';
}
function renderPvTrack() {
var host = $('pvTrack'), e = myEntry();
if (!host) return;
if (!e || !tkOK(e)) { host.hidden = true; host.innerHTML = ''; return; }
var ae = document.activeElement;
if (ae && host.contains(ae) && ae.tagName === 'INPUT') return;
host.hidden = false;
host.innerHTML = '<h2>Mes ressources</h2>' + tkInner(e, myC(), true);
}
function tkHeal(c, n, text) {
if (!c || n < 1) return;
mutate(function () { var was = c.hp <= 0; c.hp = Math.min(c.max, c.hp + n); if (was && c.hp > 0) c.ds = { s: 0, f: 0 }; }, text + ' (+' + n + ' PV, ' + c.hp + '/' + c.max + ')');
}
function tkClick(ev) {
var b = ev.target.closest ? ev.target.closest('[data-tk]') : null;
if (!b) return;
var e = libById(b.dataset.e);
if (!e) return;
var k = b.dataset.tk, mine = role === 'joueur', cb = b.dataset.c ? byId(b.dataset.c) : null;
if (k === 'toggle') { tkOpen[e.id] = !tkOpen[e.id]; render(); return; }
if (k === 'sl') {
var l = b.dataset.l, i = int(b.dataset.i, 0);
tkW(e, function (u) {
var mx = tkSlots(e).slots[int(l, 1) - 1] || 0, used = Math.min(mx, int(u.sl[l], 0)), av = mx - used;
u.sl[l] = i < av ? used + 1 : Math.max(0, used - 1);
if (!u.sl[l]) delete u.sl[l];
});
} else if (k === 'pa') {
var i2 = int(b.dataset.i, 0);
tkW(e, function (u) { var pc = tkSlots(e).pact, mx = pc ? pc.n : 0, used = Math.min(mx, u.pa); u.pa = i2 < mx - used ? used + 1 : Math.max(0, used - 1); });
} else if (k === 'rs') {
var key = b.dataset.k, i3 = int(b.dataset.i, 0), def = tkRes(e).filter(function (r) { return r.k === key; })[0];
if (def) tkW(e, function (u) { var used = Math.min(def.max, int(u.rs[key], 0)); var nv = i3 < def.max - used ? used + 1 : Math.max(0, used - 1); if (nv) u.rs[key] = nv; else delete u.rs[key]; });
} else if (k === 'rd') {
var key2 = b.dataset.k, dl = int(b.dataset.d, 1), def2 = tkRes(e).filter(function (r) { return r.k === key2; })[0];
if (def2) tkW(e, function (u) { var nv = Math.max(0, Math.min(def2.max, int(u.rs[key2], 0) + dl)); if (nv) u.rs[key2] = nv; else delete u.rs[key2]; });
} else if (k === 'conc') {
tkW(e, function (u) { u.conc = ''; });
} else if (k === 'cadd') {
var nm = String(tkAdd.n || '').trim().slice(0, 40);
if (!nm) { tkMsgs[e.id] = 'Donne un nom à la ressource.'; renderPvTrack(); return; }
delete tkMsgs[e.id];
tkW(e, function () { var cr = Array.isArray(e.x.cres) ? e.x.cres.slice() : []; cr.push({ n: nm, max: Math.max(1, Math.min(99, int(tkAdd.max, 1))), r: tkAdd.r === 'c' ? 'c' : 'l' }); e.x.cres = cr; });
tkAdd = { n: '', max: '1', r: 'l' };
} else if (k === 'cdel') {
var ix = int(b.dataset.k, -1);
tkW(e, function (u) { var cr = Array.isArray(e.x.cres) ? e.x.cres.slice() : []; var gone = cr.splice(ix, 1)[0]; e.x.cres = cr; if (gone) delete u.rs['c:' + gone.n]; });
} else if (k === 'hd') {
var die = int(b.dataset.die, 8), hdm = tkHD(e), u0 = tkUse(e);
if ((hdm[die] || 0) - int(u0.hd[die], 0) < 1) return;
var roll = dr(die), mod = tkMod(e, 'con'), gain = Math.max(0, roll + mod);
tkW(e, function (u) { u.hd[die] = int(u.hd[die], 0) + 1; });
var txt = 'dé de vie d' + die + ' : ' + roll + (mod ? ' ' + sgn(mod) : '') + ' = ' + gain + ' PV';
tkMsgs[e.id] = (mine ? 'Tu dépenses un ' : e.name + ' dépense un ') + txt + '.';
if (mine) { var pc = myC(); if (pc) sendAction({ t: 'rest', actor: pc.id, kind: 'court', heal: gain, hd: die }); }
else if (cb) tkHeal(cb, gain, e.name + ' dépense un ' + txt.split(' = ')[0]);
render();
} else if (k === 'rest') {
var kind = b.dataset.r;
if (kind === 'long' && !confirmed('tkl:' + e.id)) return;
tkRest(e, kind);
tkMsgs[e.id] = kind === 'long' ? 'Repos long : emplacements, ressources et concentration restaurés.' : 'Repos court : ressources de repos court restaurées.';
if (mine) { var pc2 = myC(); if (pc2) sendAction({ t: 'rest', actor: pc2.id, kind: kind, heal: 0 }); }
else if (cb) {
mutate(function () { if (kind === 'long') { cb.hp = cb.max; cb.temp = 0; cb.ds = { s: 0, f: 0 }; } }, cb.name + ' : repos ' + (kind === 'long' ? 'long (PV, emplacements et ressources restaurés)' : 'court (ressources restaurées)'));
}
render();
}
}
document.addEventListener('click', tkClick);
document.addEventListener('input', function (ev) {
var t = ev.target;
if (t && t.dataset && t.dataset.tkin) tkAdd[t.dataset.tkin] = t.value;
});
document.addEventListener('change', function (ev) {
var t = ev.target;
if (t && t.dataset && t.dataset.tkin) tkAdd[t.dataset.tkin] = t.value;
});
$('restShort').addEventListener('click', function () {
lib.forEach(function (en) { if ((hasTag(en, 'PJ') || en.ct === 'pj') && (tkOK(en) || (en.x && en.x.chg))) tkRest(en, 'court'); });
logLine('Repos court : les ressources de repos court sont rechargées');
});

var multiSt = {}, encXp = null, encMsg = '';
var XPCR = { '0': 10, '0.125': 25, '0.25': 50, '0.5': 100, '1': 200, '2': 450, '3': 700, '4': 1100, '5': 1800, '6': 2300, '7': 2900, '8': 3900, '9': 5000, '10': 5900, '11': 7200, '12': 8400, '13': 10000, '14': 11500, '15': 13000, '16': 15000, '17': 18000, '18': 20000, '19': 22000, '20': 25000, '21': 33000, '22': 41000, '23': 50000, '24': 62000, '25': 75000, '26': 90000, '27': 105000, '28': 120000, '29': 135000, '30': 155000 };
var THR = [[25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500], [250, 500, 750, 1100], [300, 600, 900, 1400], [350, 750, 1100, 1700], [450, 900, 1400, 2100], [550, 1100, 1600, 2400], [600, 1200, 1900, 2800], [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500], [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400], [1600, 3200, 4800, 7200], [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500], [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700]];
var XPLV = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];
function dOf(c) { var r = c && c.cid ? bMap[c.cid] : null; return r && !r.custom && r.d ? r.d : null; }
function dFlat(s) { return String(s || '').replace(/[;·|]/g, ',').replace(/\s+/g, ' ').trim(); }
function dText(r) {
if (r._ct) return r._ct;
var d = r.d, L = [], at = String(r.a || '').split(' | ')[0];
if (at) L.push(at.split(' · ').join('\n'));
(d.tr || []).forEach(function (x) { if (x[0]) L.push(dFlat(x[0]) + '.' + (/recharge|\d+\s*\/\s*(jour|repos)/i.test(x[0]) ? ' ' + dFlat(x[1]).slice(0, 700) : '')); });
(d.ac_ || []).forEach(function (x) { if (x[0]) L.push(dFlat(x[0]) + '. ' + dFlat(x[1]).slice(0, 700)); });
(d.bo || []).forEach(function (x) { if (x[0]) L.push(dFlat(x[0]).replace(/\.$/, '') + ' (action bonus). ' + dFlat(x[1]).slice(0, 500)); });
(d.rx || []).forEach(function (x) { if (x[0]) L.push(dFlat(x[0]).replace(/\.$/, '') + ' (réaction). ' + dFlat(x[1]).slice(0, 500)); });
if (d.lg && d.lg.length) { L.push('Actions légendaires'); d.lg.forEach(function (x) { L.push((x[0] ? dFlat(x[0]) + '. ' : '') + dFlat(x[1]).slice(0, 500)); }); }
return (r._ct = L.join('\n'));
}
var ctMemo = {};
function ctext(c) {
var e = libFor(c), r = c.cid ? bMap[c.cid] : null, d = dOf(c);
var mk = (c.cid || '') + '|' + (c.notes || '') + '|' + (e ? e.notes : '');
var mm = ctMemo[c.id]; if (mm && mm.k === mk) return mm.v;
var out = ctext0(c, e, r, d); ctMemo[c.id] = { k: mk, v: out }; return out;
}
function ctext0(c, e, r, d) {
return (e ? e.notes : '') + '\n' + (r && !r.custom ? (d ? dText(r) : String(r.a || '').split(' | ').join('\n')) : '') + '\n' + (c.notes || '');
}
function rcTurns(thr) { thr = int(thr, 5); return thr >= 6 ? 6 : thr === 5 ? 3 : thr === 4 ? 2 : thr === 3 ? 2 : 1; }
function rcCap(c, k) { var t = 6; capsOf(c).forEach(function (p) { if (p.k === k && p.t === 'rc') t = rcTurns(p.thr); }); return t; }
/* « @clé » = round où la capacité est prête : seule référence. Le miroir pw[clé] (tours restants, borné par rcTurns) est recalculé ;
après l'expiration, « @ » est gardé 6 rounds pour qu'un recul de tour retrouve la recharge en cours. */
function rcSync() {
(S.combatants || []).forEach(function (c) {
if (!c.pw) return;
Object.keys(c.pw).forEach(function (k) {
if (k.charAt(0) === '@' || k.indexOf('__') === 0 || int(c.pw['@' + k], 0)) return;
var v = int(c.pw[k], 0);
if (v > 0 && v <= 6 && isRcKey(c, k)) c.pw['@' + k] = S.round + v;
});
Object.keys(c.pw).forEach(function (ak) {
if (ak.charAt(0) !== '@') return;
var k = ak.slice(1), rd = int(c.pw[ak], 0), left = rd - S.round;
if (!rd || left <= -6) { delete c.pw[ak]; delete c.pw[k]; return; }
if (left <= 0) delete c.pw[k]; else c.pw[k] = Math.min(left, rcCap(c, k));
});
});
}
function rcRoundSync() { rcSync(); }
function isRcKey(c, k) { var r = false; capsOf(c).forEach(function (p) { if (p.k === k && p.t === 'rc') r = true; }); return r; }
function rcClearAll() { (S.combatants || []).forEach(function (c) { if (!c.pw) return; Object.keys(c.pw).forEach(function (k) { if (k.charAt(0) === '@') { delete c.pw[k.slice(1)]; delete c.pw[k]; } else if (k.indexOf('__') !== 0 && isRcKey(c, k)) delete c.pw[k]; }); }); }
function rcLeft(c, k) { return Math.max(0, int(c.pw && c.pw[k], 0)); }
var cpMemo = {};
function capsOf(c) {
var tx = ctext(c), hit = cpMemo[tx];
if (hit) return hit.map(function (p) { var q = {}; for (var z in p) q[z] = p[z]; return q; });
var res = capsOf0(tx); cpMemo[tx] = res; if (Object.keys(cpMemo).length > 300) cpMemo = {};
return res.map(function (p) { var q = {}; for (var z in p) q[z] = p[z]; return q; });
}
function capsOf0(tx) {
var out = [], seen = {};
tx.split(/[\n·|;]/).forEach(function (seg) {
var m = /^\s*[•\-\s]*(?:Capacités\s*:\s*)?(.+?)\s*\([Rr]echarge\s*(\d)(?:\s*[–-]\s*\d)?\)/.exec(seg), m2 = /^\s*[•\-\s]*(?:Capacités\s*:\s*)?(.+?)\s*\((\d+)\s*\/\s*(jour|repos court|repos long)\)/.exec(seg);
if (m) { var n = m[1].trim().slice(0, 40); if (!seen[n]) { seen[n] = 1; out.push({ k: n, t: 'rc', thr: int(m[2], 5), max: 1 }); } }
else if (m2) { var n2 = m2[1].trim().slice(0, 40); if (!seen[n2]) { seen[n2] = 1; out.push({ k: n2, t: 'jr', max: int(m2[2], 1), r: m2[3] }); } }
});
return out;
}
function lgOf(c) {
if (c.lg) return c.lg;
var d0 = dOf(c);
if (d0 && d0.lg && d0.lg.length) {
var it = d0.lg.filter(function (x) { return !x[0]; })[0], mm = it ? /(\d+)\s+actions? légendaires?/i.exec(it[1]) : null;
return { max: mm ? Math.max(1, int(mm[1], 3)) : 3, used: 0 };
}
var r = c.cid ? bMap[c.cid] : null, txt = ctext(c), m = /actions? légendaires?[^\n(]*\((\d)/i.exec(txt);
if (m) return { max: int(m[1], 3), used: 0 };
if ((r && r.l) || /actions? légendaires?/i.test(txt)) return { max: 3, used: 0 };
return null;
}
function capsHTML(c) {
var caps = capsOf(c), lg = lgOf(c), h = '';
if (!caps.length && !lg) return '';
var id = esc(c.id);
caps.forEach(function (p) {
var used = int(c.pw && c.pw[p.k], 0);
h += '<div class="tkl"><span class="tkn">' + esc(p.k) + '</span>';
if (p.t === 'rc') h += '<button type="button" class="btn sm' + (used ? '' : ' heal') + '" data-pw="rc" data-id2="' + id + '" data-k="' + esc(p.k) + '" data-n="' + rcTurns(p.thr) + '">' + (used ? 'Épuisé · ' + used + ' tour' + (used > 1 ? 's' : '') : 'Prêt') + '</button>' + (used ? '<button type="button" class="btn sm" data-pw="rcnow" data-id2="' + id + '" data-k="' + esc(p.k) + '">Recharger</button>' : '') + '<span class="tkv">recharge : ' + rcTurns(p.thr) + ' tour' + (rcTurns(p.thr) > 1 ? 's' : '') + '</span>';
else {
h += '<span class="pips">';
for (var i = 0; i < p.max; i++) { var on = i < p.max - used; h += '<button type="button" class="pip' + (on ? ' on' : '') + '" data-pw="jr" data-id2="' + id + '" data-k="' + esc(p.k) + '" data-i="' + i + '" data-max="' + p.max + '" aria-pressed="' + on + '" aria-label="' + esc(p.k) + ' ' + (i + 1) + (on ? ', disponible' : ', utilisé') + '"></button>'; }
h += '</span><span class="tkv">' + (p.max - used) + '/' + p.max + ' par ' + (p.r === 'jour' ? 'jour' : p.r) + '</span>';
}
h += '</div>';
});
if (lg) {
h += '<div class="tkl"><span class="tkn">Actions légendaires</span><span class="pips">';
for (var j = 0; j < lg.max; j++) { var on2 = j < lg.max - lg.used; h += '<button type="button" class="pip' + (on2 ? ' on' : '') + '" data-pw="lg" data-id2="' + id + '" data-i="' + j + '" aria-pressed="' + on2 + '" aria-label="Action légendaire ' + (j + 1) + (on2 ? ', disponible' : ', utilisée') + '"></button>'; }
h += '</span><span class="tkv">' + (lg.max - lg.used) + '/' + lg.max + ' · se recharge au début de son tour</span></div>';
}
return '<div class="tk caps">' + h + '</div>';
}
function multiHTML(c, at) {
if (!at.length) return '';
var txt = ctext(c), marker = /attaques? multiples?|multiattaque|attaque suppl[ée]mentaire/i.test(txt);
if (at.length < 2 && !marker) return '';
var m = multiSt[c.id] || (multiSt[c.id] = { tgt: '', mode: /attaque suppl[ée]mentaire/i.test(txt) ? '0:2' : 'all', lines: [] });
var opts = [['all', 'Toutes les attaques, une fois chacune']];
at.forEach(function (a, i) { opts.push([i + ':2', a.n + ' ×2']); opts.push([i + ':3', a.n + ' ×3']); });
return '<div class="multi"><div class="fl-title">Multiattaque</div><div class="rowf"><select data-mm="' + esc(c.id) + '" aria-label="Enchaînement">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (m.mode === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>' +
'<select data-mt="' + esc(c.id) + '" aria-label="Cible"><option value="">— Cible —</option>' + S.combatants.filter(function (x) { return x.id !== c.id; }).map(function (x) { return '<option value="' + esc(x.id) + '"' + (mTgt(c, m) === x.id ? ' selected' : '') + '>' + esc(x.name) + ' (CA ' + x.ac + ', ' + x.hp + '/' + x.max + ')</option>'; }).join('') + '</select>' +
(m.done ? '<button type="button" class="btn sm" disabled>✓ Appliqué</button><button type="button" class="btn sm" data-pw="multireset" data-id2="' + esc(c.id) + '">Nouvelle série</button>' : '<button type="button" class="btn sm primary" data-pw="multi" data-id2="' + esc(c.id) + '">Enchaîner</button>') + '</div>' +
(m.lines.length ? '<div class="flow">' + m.lines.map(function (l) { return '<div class="fl-line">' + esc(l) + '</div>'; }).join('') + '</div>' : '') + '</div>';
}
function mTgt(c, m) { return m.tgt || (mtOwns(c.id) && mt.tgt && mt.tgt !== c.id ? mt.tgt : ''); }
function doMulti(c) {
var m = multiSt[c.id], t = m && byId(mTgt(c, m)), at = atksFor(c);
if (!m || m.done) return;
if (flowPending(c.id)) { m.lines = ['Applique ou ferme d\'abord le résultat de l\'attaque en cours.']; render(); return; }
if (!t) { m.lines = ['Choisis une cible d\'abord.']; render(); return; }
if (S.activeId === c.id) { var wm = ecoCan(c, 'a'); if (wm) { m.lines = [c.name + ' ' + wm]; render(); return; } ecoApply(c, 'a'); }
var plan = [], mm = /^(\d+):(\d+)$/.exec(m.mode);
if (mm && at[int(mm[1], 0)]) for (var i = 0; i < int(mm[2], 1); i++) plan.push(at[int(mm[1], 0)]); else plan = at.slice();
var mode = advMode[c.id] || 'n', lines = [], total = 0, hits = 0;
snM20 = 0;
if (rlOn('esq') && condHas(t, 'Esquive')) mode = mode === 'a' ? 'n' : 'd';
plan.forEach(function (a) {
var r = rollD20(a.b, mode), hit = r.nat === 20 || (r.nat !== 1 && r.total >= acNow(t));
if (r.nat === 1) snNat1(c.name, a.n);
if (hit && r.nat === 20) snM20 = 1;
if (!hit) { lines.push(a.n + ' : ' + r.text + ' contre CA ' + acNow(t) + ' → raté'); return; }
var res = rollParts(a.dmg, r.nat === 20, false);
total += res.total; hits++;
lines.push(a.n + ' : ' + r.text + (r.nat === 20 ? ' (critique)' : '') + ' → touche, ' + res.total + (res.lines.length ? ' [' + res.lines.join(' ; ') + ']' : ''));
});
m.lines = lines.concat(['Total : ' + total + ' dégâts sur ' + t.name + ' (' + hits + '/' + plan.length + ' touchent)']);
m.done = true; if (mtOwns(c.id)) mtAfter(c.id);
if (total > 0) { snCur = { who: c.name, what: 'multiattaque', n20: !!snM20 }; applyDelta(t, total, false, c.name + ' multiattaque ' + hits + '/' + plan.length); snCur = null; }
else { logLine(c.name + ' multiattaque ' + t.name + ' : aucune touche'); render(); }
}
function rcRemind() {
var a = byId(S.activeId);
if (!a) return;
var sp = capsOf(a).filter(function (p) { return p.t === 'rc' && int(a.pw && a.pw[p.k], 0); });
if (sp.length) logLine(a.name + ' : en recharge, ' + sp.map(function (p) { return p.k + ' (encore ' + rcLeft(a, p.k) + ' tour' + (rcLeft(a, p.k) > 1 ? 's' : '') + ')'; }).join(', '));
}
function pwClick(ev) {
var b = ev.target.closest ? ev.target.closest('[data-pw]') : null;
if (!b) return;
var c = byId(b.dataset.id2), k = b.dataset.pw;
if (!c) return;
if (k === 'rcnow') mutate(function () { if (c.pw) { delete c.pw[b.dataset.k]; delete c.pw['@' + b.dataset.k]; } }, function () { return c.name + ' : ' + b.dataset.k + ' rechargé (prêt à l\'emploi)'; });
else if (k === 'rc') mutate(function () { c.pw = c.pw || {}; if (c.pw[b.dataset.k]) { delete c.pw[b.dataset.k]; delete c.pw['@' + b.dataset.k]; } else { c.pw[b.dataset.k] = Math.max(1, int(b.dataset.n, 3)); c.pw['@' + b.dataset.k] = S.round + c.pw[b.dataset.k]; } }, function () { return c.name + ' : ' + b.dataset.k + (c.pw[b.dataset.k] ? ' utilisé' : ' de nouveau prêt'); });
else if (k === 'roll') {
var thr = int(b.dataset.thr, 5), v = dr(6), ok = v >= thr;
mutate(function () { if (ok) { delete c.pw[b.dataset.k]; delete c.pw['@' + b.dataset.k]; } }, c.name + ' : recharge de ' + b.dataset.k + ', d6 = ' + v + (ok ? ' → prêt !' : ' → pas encore'));
}
else if (k === 'jr') {
var mx = int(b.dataset.max, 1), i = int(b.dataset.i, 0);
mutate(function () { c.pw = c.pw || {}; var used = Math.min(mx, int(c.pw[b.dataset.k], 0)); var nv = i < mx - used ? used + 1 : Math.max(0, used - 1); if (nv) c.pw[b.dataset.k] = nv; else delete c.pw[b.dataset.k]; }, null);
}
else if (k === 'lg') {
var lg = lgOf(c), j = int(b.dataset.i, 0);
mutate(function () { var used = Math.min(lg.max, lg.used), nv = j < lg.max - used ? used + 1 : Math.max(0, used - 1); c.lg = { max: lg.max, used: nv }; }, function () { return nz(c.lg.used) ? c.name + ' dépense une action légendaire (' + (c.lg.max - c.lg.used) + '/' + c.lg.max + ')' : null; });
}
else if (k === 'dsv') mutate(function () { c.dsv = !c.dsv; }, function () { return c.name + (c.dsv ? ' : jets contre la mort activés' : ' : meurt à 0 PV'); });
else if (k === 'multi') doMulti(c);
else if (k === 'multireset') { var mr = multiSt[c.id]; if (mr) { mr.done = false; mr.lines = []; } render(); }
}
function nz(n) { return n > 0; }
document.addEventListener('click', pwClick);
document.addEventListener('change', function (ev) {
var t = ev.target;
if (!t || !t.dataset) return;
var id = t.dataset.mm || t.dataset.mt;
if (!id) return;
var m = multiSt[id] || (multiSt[id] = { tgt: '', mode: 'all', lines: [] });
if (t.dataset.mm) m.mode = t.value; else m.tgt = t.value;
if (m.done) { m.done = false; m.lines = []; render(); }
});
var _cardHTML3 = cardHTML;
cardHTML = function (c) {
var h = _cardHTML3(c);
var cp = capsHTML(c);
if (cp) h = h.replace(/<\/div><\/li>$/, cp + '</div></li>');
if (c.owner && byId(c.owner)) h = h.replace('<button type="button" class="btn sm" data-act="edit"', '<button type="button" class="btn sm" data-pw="dsv" data-id2="' + esc(c.id) + '" aria-pressed="' + !!c.dsv + '">' + (c.dsv ? 'Jets de mort : oui' : 'Jets de mort : non') + '</button><button type="button" class="btn sm" data-act="edit"');
return h;
};
function crOf(c) {
var r = c.cid ? bMap[c.cid] : null;
if (r && !r.custom) return r.fn;
var e = libFor(c);
if (e && e.fp) { var v = crNum(e.fp); return isNaN(v) ? 0 : v; }
return null;
}
function lvlOf(c) { var e = libFor(c), n = e && e.x ? int(e.x.niveau, 0) : 0; return Math.max(1, Math.min(20, n || 5)); }
function xpEntry(e) { return Math.max(0, int(e && e.x && e.x.xp, 0)); }
function lvlFromXp(x) { var l = 1; for (var i = 1; i < 20; i++) if (x >= XPLV[i]) l = i + 1; return l; }
function encCalc() {
var pcs = S.combatants.filter(function (c) { return c.kind === 'pj' && !c.owner; }), mons = S.combatants.filter(function (c) { return c.kind === 'mj' && !c.owner; });
var raw = 0, unk = 0;
mons.forEach(function (c) { var f = crOf(c); if (f == null) unk++; else raw += XPCR[String(f)] != null ? XPCR[String(f)] : 0; });
var nm = mons.length, mult = nm <= 1 ? 1 : nm === 2 ? 1.5 : nm <= 6 ? 2 : nm <= 10 ? 2.5 : nm <= 14 ? 3 : 4;
var steps = [1, 1.5, 2, 2.5, 3, 4], ix = steps.indexOf(mult);
if (pcs.length && pcs.length < 3) ix = Math.min(steps.length - 1, ix + 1);
else if (pcs.length >= 6) ix = Math.max(0, ix - 1);
mult = steps[ix];
var th = [0, 0, 0, 0];
pcs.forEach(function (c) { var t = THR[lvlOf(c) - 1]; for (var i = 0; i < 4; i++) th[i] += t[i]; });
var adj = Math.round(raw * mult), lab = !nm || !pcs.length ? '' : adj >= th[3] ? 'Mortelle' : adj >= th[2] ? 'Difficile' : adj >= th[1] ? 'Moyenne' : adj >= th[0] ? 'Facile' : 'Triviale';
return { pcs: pcs, mons: mons, raw: raw, adj: adj, mult: mult, th: th, lab: lab, unk: unk };
}
function renderEnc() {
var host = $('encBody');
if (!host) return;
var ae = document.activeElement;
if (ae && host.contains(ae) && ae.tagName === 'INPUT') return;
var E = encCalc(), pj = lib.filter(function (e) { return (hasTag(e, 'PJ') || e.ct === 'pj') && tkOK(e); });
var share = encXp != null ? encXp : (E.pcs.length ? Math.round(E.raw / E.pcs.length) : 0);
var h = '<p class="hint">Calculé avec les combattants présents (monstres sans maître). Les niveaux viennent des fiches (5 par défaut).</p>';
if (!E.mons.length) h += '<p class="muted">Ajoute des monstres au combat pour estimer la difficulté.</p>';
else {
h += '<div class="encsum"><b>' + (E.lab ? 'Rencontre ' + E.lab.toLowerCase() : 'Difficulté inconnue (aucun PJ)') + '</b><span class="tkv">XP des monstres ' + E.raw + ' × ' + E.mult + ' = ' + E.adj + ' · seuils : facile ' + E.th[0] + ', moyen ' + E.th[1] + ', difficile ' + E.th[2] + ', mortel ' + E.th[3] + '</span>' + (E.unk ? '<span class="tkv">' + E.unk + ' créature(s) sans FP (compte 0) : renseigne le FP dans la bibliothèque.</span>' : '') + '</div>';
}
h += '<div class="rowf"><label class="rowf">XP par personnage <input type="number" id="encXp" min="0" value="' + share + '" aria-label="XP par personnage"></label><button type="button" class="btn sm primary" data-enc="give">Distribuer aux PJ présents</button></div>';
if (encMsg) h += '<div class="msg">' + esc(encMsg) + '</div>';
h += '<ul class="xplist">' + pj.map(function (e) {
var xp = xpEntry(e), lv = classesFromX(e.x).reduce(function (a, c) { return a + c.lv; }, 0), nxt = lv < 20 ? XPLV[lv] : null, can = lvlFromXp(xp);
return '<li><b>' + esc(e.name) + '</b> niv. ' + lv + ' · <span class="tkv">' + xp + (nxt ? ' / ' + nxt + ' XP' : ' XP') + '</span>' + (can > lv ? ' <b class="ok">peut passer niveau ' + can + '</b>' : '') + '</li>';
}).join('') + '</ul>';
host.innerHTML = h;
}
document.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'encXp') encXp = Math.max(0, int(ev.target.value, 0)); });
document.addEventListener('click', function (ev) {
var b = ev.target.closest ? ev.target.closest('[data-enc]') : null;
if (!b || b.dataset.enc !== 'give') return;
var E = encCalc(), share = encXp != null ? encXp : (E.pcs.length ? Math.round(E.raw / E.pcs.length) : 0), n = 0;
if (!share) { encMsg = 'Rien à distribuer.'; renderEnc(); return; }
E.pcs.forEach(function (c) {
var e = libFor(c);
if (e && e.x) { e.x.xp = xpEntry(e) + share; libSave(e); n++; }
});
encXp = null;
encMsg = n ? share + ' XP donnés à ' + n + ' personnage(s).' : 'Aucun PJ avec fiche dans le combat.';
if (n) { logLine('Chaque PJ gagne ' + share + ' XP'); snAuto('', 'XP donnée aux PJ : ' + share + ' XP chacun', ''); }
if (libCol) render(); else renderEnc();
});

$('lt').innerHTML = bTypes.map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join('');
buildBestUI();
buildSpellUI();
buildPlayerUI();
if ($('pvMap')) { $('pvMap').innerHTML = wmHTML('pv'); wmApply(); }
pvlApply(true); pvlRender();
scInit();
render();
cpWire();
var scKey = '';
function scrollToMine() {
if (role !== 'joueur' || !S.map || !S.map.on || simple()) return;
var a = pvActor();
if (!a || !a.p) return;
var key = a.id + ':' + (a.fl | 0) + ':' + S.map.nm + ':' + S.map.w, sc = document.querySelector('#pvScene .mp-scroll'), t = sc ? sc.querySelector('.mp-tok[data-scu="' + a.id + '"]') : null;
if (!sc || !t || key === scKey) return;
scKey = key;
var r = t.getBoundingClientRect(), r0 = sc.getBoundingClientRect();
sc.scrollLeft += (r.left + r.width / 2) - (r0.left + r0.width / 2);
}
/* Mobile : le champ qui a le focus reste visible (clavier virtuel, barres fixes du bas). Aucun effet sur ordinateur. */
(function () {
function keep() {
try {
if (!window.matchMedia || !window.matchMedia('(max-width: 1023px)').matches) return;
var a = document.activeElement;
if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.type === 'checkbox' || a.type === 'radio') return;
var r = a.getBoundingClientRect(), vv = window.visualViewport, vt = vv ? vv.offsetTop : 0, h = vv ? vv.height : window.innerHeight, bar = $('pvTabs'), bt = vt + h;
if (bar && !bar.hidden && getComputedStyle(bar).position === 'fixed') bt = Math.min(bt, bar.getBoundingClientRect().top);
if (r.bottom > bt - 8 || r.top < vt + 8) a.scrollIntoView({ block: 'center' });
} catch (e) { /* ignoré */ }
}
var kT = 0, kH = window.visualViewport ? window.visualViewport.height : 0;
function later(ms) { clearTimeout(kT); kT = setTimeout(keep, ms); }
document.addEventListener('focusin', function () { later(350); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', function () {
var vv = window.visualViewport, shrink = vv.height < kH - 40; kH = vv.height;
if (vv.scale > 1.01 || !shrink) return;   /* seulement l'ouverture du clavier, jamais le zoom */
later(120);
});
})();
/* Mobile : la feuille de sorts (joueuse) se comporte en dialogue : Échap et retour arrière la ferment sans perte (= « Garder pour plus tard »), arrière-plan inerte. */
(function () {
function mob() { return !!(window.matchMedia && window.matchMedia('(max-width: 1023px)').matches); }
function sheet() { return mob() ? document.querySelector('#pvSpEd .sped.open, #list .sped.open') : null; }
function press(r, a) { var b = r && r.querySelector('[data-sped-a="' + a + '"]'); if (b) b.click(); }
function bg(on) {
['pbar', 'pvTabs', 'pvTurnTop'].forEach(function (id) {
var el = document.getElementById(id);
if (!el) return;
if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert');
});
var mb = document.querySelector('header.mjbar');
if (mb) { if (on && role !== 'joueur') mb.setAttribute('inert', ''); else mb.removeAttribute('inert'); }
}
var pushed = false;
function sync() {
var r = sheet();
if (r) { r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true'); r.setAttribute('aria-label', r.closest('#pvSpEd') ? 'Changer mes sorts' : 'Changer les sorts'); }
bg(!!r);
if (r && !pushed && window.history && history.pushState) { try { history.pushState({ sped: 1 }, ''); pushed = true; } catch (e) { /* ignoré */ } }
else if (!r && pushed) { pushed = false; try { if (history.state && history.state.sped) history.back(); } catch (e2) { /* ignoré */ } }
}
document.addEventListener('keydown', function (ev) {
if (ev.key === 'Escape' && mob() && role !== 'joueur') {
var sp = document.getElementById('snPanel'), ip = document.getElementById('inspPop'), cb;
if (!sheet()) {
if (ip && !ip.hidden && (cb = ip.querySelector('[data-inspclose]'))) { ev.preventDefault(); cb.click(); return; }
if (sp && !sp.hidden && (cb = document.getElementById('snClose'))) { ev.preventDefault(); cb.click(); return; }
}
}
var r = ev.key === 'Escape' ? sheet() : null;
if (!r) return;
ev.preventDefault();
press(r, r.querySelector('.sped-ask:not([hidden])') ? 'keep' : 'cancel');
});
document.addEventListener('click', function () { setTimeout(sync, 0); });
window.addEventListener('popstate', function () { if (!pushed) return; pushed = false; press(sheet(), 'hide'); });
})();
/* Barre d'onglets MJ défilante : l'onglet actif est ramené au centre de la barre (sans défiler la page). */
(function () {
function centre() {
try {
var n = document.querySelector('.mjbar > .tabs'), t = n && n.querySelector('.tab[aria-pressed="true"]');
if (!t || n.scrollWidth <= n.clientWidth + 2) return;
var nr = n.getBoundingClientRect(), tr = t.getBoundingClientRect();
if (nr.width > 0) n.scrollLeft += (tr.left + tr.width / 2) - (nr.left + nr.width / 2);
} catch (e) { /* ignoré */ }
}
document.addEventListener('click', function (ev) { if (ev.target && ev.target.closest && ev.target.closest('.mjbar > .tabs')) setTimeout(centre, 60); });
window.addEventListener('resize', centre);
setTimeout(centre, 400);
})();
var renderPlayer0 = uiWrap(renderPlayer);
renderPlayer = function () { var r = renderPlayer0.apply(this, arguments); try { scrollToMine(); } catch (e) { /* ignoré */ } return r; };
render = uiWrap(render); renderMjScene = uiWrap(renderMjScene); renderEd = uiWrap(renderEd);
['pointerdown', 'click', 'change', 'input', 'keydown'].forEach(function (ev) { document.addEventListener(ev, syncFl, true); });
initRole();
try {
if (window.tylCS && window.tylCS.bind) window.tylCS.bind({
S: function () { return S; }, byId: byId, esc: esc, mutate: mutate, save: save, render: render, addCreatures: addCreatures, addGroup: addGroup,
role: function () { return role; }, loaded: function () { return loaded; }, canPublish: function () { return isOwner === true && role !== 'joueur' && loaded; },
best: function () { return best(); }, fold: fold
});
} catch (e) { /* ignoré */ }
try {
if (window.tylPJ && window.tylPJ.bind) window.tylPJ.bind({
S: function () { return S; }, esc: esc, role: function () { return role; }, simple: simple, loaded: function () { return loaded; },
entry: myEntry, send: sendAction, cdesc: cdesc, canJoin: canJoin, pa: pvOnClick,
status: function () { return { pending: pv.pending, msg: pv.msg, err: pv.err }; },
rescrub: function () { if (csMustLave() && !csLave && csPlayerApply()) render(); },
stateAt: function () { return csRawAt; },
viewChanged: function () { if (csPlayerApply() && !loaded) { loaded = true; setSync('shared'); } render(); },
weapons: function (vc) { var c = myC() || (vc ? normalize({ combatants: [vc] }).combatants[0] : null); if (!c) return []; var raw = atksFor(c); if (!raw.length) { var e0 = myEntry(), xa = e0 && e0.x && Array.isArray(e0.x.atk) ? e0.x.atk : []; return xa.slice(0, 12).map(function (a) { return { n: String(a.n || 'Arme').slice(0, 60), b: int(a.b, 0), parts: parseDmg(String(a.d || '') + ' ' + String(a.t || '')) }; }); } return raw.map(function (x, i) { var L = atkLbl(c, x, i); return { n: x.n, b: L.b, parts: (L.parts || []).map(function (z) { return { d: z.d, t: z.t || '' }; }) }; }); }
/* onglets Sorts / Sac du panneau « Mon combat » (combat-onglets.js, combat-joueuse.js) : points d'entrée vers les fonctions existantes (sorts de la fiche, emplacements, équipement) */
, spells: function () { return pvMySpells(); },
castCheck: function (r, slot) { var e = myEntry(); return e ? tkCast(e, r, slot, true).err : 'Fiche introuvable.'; },
cast: function (r, slot) { var e = myEntry(); return e ? tkCast(e, r, slot) : { err: 'Fiche introuvable.', replaced: '' }; },
castInfo: function (r, slot) { var e = myEntry(); if (!e) return null; var cf = castFor(e, spellAb(r, e)), sv = cast, parts = []; cast = cf; try { parts = spellParts(r, slot); } finally { cast = sv; } return { parts: parts, atk: cf.atk, dc: cf.dc, heal: !!r.hd }; },
slotInfo: function () { var e = myEntry(); if (!e || !tkOK(e)) return null; var s = tkSlots(e), u = tkUse(e); return { n: s.slots.length, pact: s.pact ? s.pact.lvl : 0, max: s.slots.slice(), left: s.slots.map(function (mx, i) { return Math.max(0, mx - int(u.sl[i + 1], 0)); }) }; },
bag: function () { var e = myEntry(), x = e && e.x; return { text: String((x && x.equip) || ''), over: x && x.bagt && typeof x.bagt === 'object' && !Array.isArray(x.bagt) ? x.bagt : {} }; },
bagSet: function (text, over) { var e = myEntry(); if (!e) return false; e.x = e.x || {}; if (text != null) e.x.equip = String(text).slice(0, 4000); if (over) e.x.bagt = over; libSave(e); if (libCol) render(); return true; },
extra: function () { var c = myC(); return c ? extraAtk(c) : 1; },
exhOn: function () { return rlOn('exh'); },
critMin: function (vc) { var c = myC() || (vc ? normalize({ combatants: [vc] }).combatants[0] : null); return c ? critMin(c) : 20; }
});
} catch (e) { /* ignoré */ }
try {
if (window.tylTK && window.tylTK.bind) window.tylTK.bind({
S: function () { return S; }, esc: esc, role: function () { return role; }, simple: simple, loaded: function () { return loaded; }, render: render,
mine: function () { var c = role === 'joueur' ? myC() : null; return c ? c.id : ''; }
});
} catch (e) { /* ignoré */ }
try {
if (window.tylDK && window.tylDK.bind) window.tylDK.bind({
role: function () { return role; }, esc: esc, entry: myEntry, sp: function () { return SP; }, spById: spByEn,
/* decks de sorts (decks.js) : tout passe par l'éditeur de sorts existant, jamais de logique de plafonds en double */
spells: renderPvSpells, render: render,
/* vue MJ des decks (decks-mj.js) : fiches PJ, classes lanceuses, niveaux de sorts */
pjs: function () { return lib.filter(function (e) { return hasTag(e, 'PJ') && e.x; }); }, byId: libById, code: function (n) { return CLASS_CODE[n] || ''; },
cap: function (n, lv) { var c = classByName(/^Druide/.test(n) ? 'Druide' : n); return c ? spellCounts(c, lv, 0).slots.length : 9; },
ed: { levels: classesFromX, ents: spedEnts, ok: spedOk, onList: spedOnList, model: spedModel, lock: spedLock, entOf: spedEnt, norm: spedNorm, over: spedOver, draft: spedD, setDraft: function (id, d) { SPED[id] = d; }, put: spedPut, save: spedSave, ui: spedU, refresh: spedRefresh, rest: function (e) { return tkUse(e).lr; }, mine: function (e, r) { return spHas(e, r); } }
});
} catch (e) { /* ignoré */ }
/* lot 11A « Aujourd'hui » (aujourdhui.js) et lot 11B recherche globale (recherche.js) : seulement des lectures de l'état existant et des ouvertures d'écrans déjà là. */
function ajInfo() {
var e = myEntry();
if (!e || role !== 'joueur') return null;
var c = myC(), act = byId(S.activeId), fight = !!act && !S.won, kid = !!(c && act && act.owner === c.id), my = fight && !!(c && act && (act.id === c.id || kid));
var o = { id: e.id, name: e.name, line: '', fight: fight, round: S.round, myTurn: my, who: act ? act.name : '', kid: fight && kid, eco: null, slots: null, conds: [], casters: [], ab: [], equip: '', notes: [] }, seen = {}, u = null, abx = shAbs(e);
/* lot 11C : caractéristiques, sac et notes en LECTURE SEULE ; lanceuses = shCasters (même calcul que la fiche) */
o.ab = ABIL.map(function (k) { return { k: k[0], l: k[1], v: abx[k[0]], m: sgn(mod10(abx[k[0]])) }; });
o.equip = String((e.x && e.x.equip) || '').slice(0, 4000);
o.notes = nMes().slice(0, 30).map(function (n) { return { id: String(n.id || ''), t: String(n.title || ''), c: String(n.cat || ''), x: String(n.text || '').slice(0, 800), pin: !!n.pin }; });
if (fight && c) { var eo = ecoOf(c); o.eco = { a: eo.a, b: eo.b, r: eo.r }; }
if (tkOK(e)) {
var sl = tkSlots(e), lv = [];
u = tkUse(e);
sl.slots.forEach(function (mx, i) { if (mx > 0) lv.push({ l: i + 1, max: mx, used: Math.min(mx, int(u.sl[String(i + 1)], 0)) }); });
o.slots = { lv: lv, pact: sl.pact ? { n: sl.pact.n, lvl: sl.pact.lvl, used: Math.min(sl.pact.n, u.pa) } : null };
o.line = classLine(classesFromX(e.x));
o.casters = shCasters(e, true).map(function (z) { return { n: z.n, lv: z.lv, k: z.k.toUpperCase(), full: SH_AB[z.k] || '', dc: z.dc, atk: sgn(z.atk) }; });
}
if (c) {
(c.conds || []).forEach(function (k) { var d = durOf(c, k); seen[k] = 1; o.conds.push({ k: k === 'Concentration' && u && u.conc ? 'Concentration : ' + u.conc : k, n: d ? d.n : null }); });
(c.dur || []).forEach(function (d) { if (!seen[d.k]) o.conds.push({ k: d.k, n: d.n }); });
}
if (u && u.conc && !seen['Concentration']) o.conds.push({ k: 'Concentration : ' + u.conc, n: null });
return o;
}
function rcAud() { return role === 'mj' && isOwner !== false ? 'mj' : 'joueur'; }
function rcOpenPanel(id) {
var i = $(id), d = i && i.closest ? i.closest('details') : null;
if (d) d.open = true;
try { if (i) i.scrollIntoView({ block: 'center' }); } catch (e) { /* ignoré */ }
}
function rcGo(kind, id) {
var mj = rcAud() === 'mj', i = int(id, -1), r, o;
try { if (window.tylAuj && window.tylAuj.isOpen()) window.tylAuj.close(); } catch (e) { /* ignoré */ }
if (kind === 'sort') {
r = spByEn(id);
if (!r) return;
if (mj) { setView('combat'); $('sreset').click(); sf.q = r.n; $('ss').value = r.n; sChanged(); rcOpenPanel('ss'); }
else {
pvtGo('sorts', true); pv.slv = []; pv.scl = '';
Array.prototype.forEach.call($('pvslv').children, function (ch) { ch.classList.remove('on'); ch.setAttribute('aria-pressed', 'false'); });
$('pvscl').value = ''; $('pvsq').value = r.n; $('pvsmine').value = 'all'; $('pvSpellBox').open = true;
renderPvSpells(); rcOpenPanel('pvsq');
}
} else if (kind === 'regle') {
try { window.tylRegles.open(id, mj); } catch (e) { /* ignoré */ }
} else if (kind === 'objet') {
if (mj) { o = MI[i]; if (!o) return; setView('combat'); $('mirst').click(); miChercher(o.n); rcOpenPanel('miq'); }
else if (migExiste(id)) { pvtGo('sorts', true); migOuvrir(id); $('pvMiBox').open = true; renderPvMi(true); rcOpenPanel('pvMiBox'); }
} else if (kind === 'monstre' && mj) {
o = best()[i];
if (!o) return;
setView('combat'); $('breset').click(); try { window.tylBestiaire.chercher(o.n); } catch (e) { /* ignoré */ } rcOpenPanel('bs');
}
}
try {
if (window.tylAuj && window.tylAuj.bind) window.tylAuj.bind({ role: function () { return role; }, entry: myEntry, info: ajInfo, goPlay: function () { pvtGo('jouer'); },
/* lot 11C : « ouvrir dans la fiche » (notes, sac) : va à la section de la fiche existante et l'ouvre ; aucune écriture */
goSec: function (id) { try { pvtGoSec(id); } catch (e0) { /* ignoré */ } var b = $(id); if (b && b.tagName === 'DETAILS') b.open = true; try { if (b) b.scrollIntoView({ block: 'start' }); } catch (e1) { /* ignoré */ } } });
} catch (e) { /* ignoré */ }
try {
if (window.tylRech && window.tylRech.bind) window.tylRech.bind({
audience: rcAud,
spells: function () { return SP.map(function (r) { return { id: r.e, t: r.n, a: r.e, m: (r.l ? 'Niveau ' + r.l : 'Tour de magie') + (r.s ? ' · ' + r.s : '') }; }); },
/* règles : le filtre « réservé au MJ » et « masquée » est fait ICI, à la source (même règle que l'écran Règles) */
rules: function (mj) { var m = !!mj && rcAud() === 'mj'; var l = []; try { l = window.tylRegles.list(); } catch (er) { /* module absent */ } return l.filter(function (e) { return !e.hide && (m || !e.mj); }).map(function (e) { return { id: e.id, t: e.t, m: e.c, x: e.x }; }); },
/* objets : le MJ a le catalogue (titre, type, rareté : JAMAIS la description MI[].x, protégée) ; la joueuse seulement ses objets, sous le nom que le MJ lui montre */
items: function (mj) { if (mj && rcAud() === 'mj') return MI.map(function (o, i) { return { id: String(i), t: o.n, m: o.ty + ' · ' + o.r }; }); return pmiMine().map(function (g) { return { id: g.id, t: migNm(g), m: 'Mes objets magiques' }; }); },
monsters: function () { if (rcAud() !== 'mj') return []; return best().map(function (o, i) { return { id: String(i), t: o.n, a: o.e, m: o.t + (o.f ? ' · FP ' + o.f : '') }; }); },
sig: function (kind, mj) {
if (kind === 'sort') return rcRev.sp + ':' + SP.length + ':' + (SP.length ? SP[SP.length - 1].e : '');
if (kind === 'monstre') return best().length + ':' + (best().length ? best()[best().length - 1].n : '');
if (kind === 'regle') return window.tylRegles.version();
return mj ? String(MI.length) : pv.pid + ':' + pmiMine().map(function (g) { return g.id + ':' + migNm(g); }).join(',');
},
go: rcGo
});
} catch (e) { /* ignoré */ }
(function () { var rp2 = renderPlayer; renderPlayer = function () { rp2(); try { if (window.tylAuj) window.tylAuj.sync(); } catch (e) { /* ignoré */ } try { if (window.tylAuj) window.tylAuj.paint(); } catch (e2) { /* ignoré */ } }; })();
try {
if (window.tylPV && window.tylPV.bind) window.tylPV.bind({
role: function () { return role; }, esc: esc, entry: myEntry, lib: function () { return lib; }, S: function () { return S; },
/* écriture de la fiche : uniquement hpc / hpt, en fusion (update), jamais la fiche entière */
write: function (id, patch) { if (!libCol) return Promise.reject(new Error('hors ligne')); return libCol.doc(id).update(patch); },
canWrite: function () { return !!libCol && isOwner !== false; },
notify: function (t) { try { uxToast(t); } catch (e) { /* ignoré */ } }
});
} catch (e) { /* ignoré */ }
/* Nouvelle vue joueuse (nv-donnees.js, nv-coeur.js) : petit pont. Que des références aux fonctions existantes, aucune règle ici.
   aBlanc(fn) : libSave neutralisé le temps de fn (la façade écrit ensuite les seuls champs changés, jamais la fiche entière). */
/* Nouvelle vue : le pont n'est JAMAIS une variable globale (les noms cachés seraient lisibles depuis la console). Interrupteur à false : il n'existe pas ;
   sinon il est remis à tylNV.boot, qui le garde en fermeture. */
var nvDrapeau = window.TYL_CONFIG && window.TYL_CONFIG.nouvelleVue;
if ((nvDrapeau === true || nvDrapeau === 'choix') && window.tylNV && window.tylNV.boot) {
var pontNV = {
/* copie fraîche de la base : suis-je entrée en combat pendant que ma page ne le savait pas ? { hp, temp } ou null */
combatFrais: function (pid) {
if (!snDb) return Promise.resolve(null);
function lire(chemin) { return snDb.doc(chemin).get().then(function (s) { return (s && s.exists && s.data()) || {}; }, function () { return undefined; }); }
function moi(st) { var l = st && !st.won && st.combatants || [], i; for (i = 0; i < l.length; i++) if (l[i] && l[i].kind === 'pj' && l[i].libId === pid) return { hp: l[i].hp | 0, temp: l[i].temp | 0 }; return null; }
return lire('combat/state').then(function (d) {
if (d && d.state) return moi(d.state);
return lire('combatview/live').then(function (v) { if (d === undefined && v === undefined) return Promise.reject({ code: 'unavailable' }); return v && v.combatants ? moi(v) : null; });
});
},
/* message à la joueuse quand la nouvelle vue n'est pas affichée (celui de l'ancienne vue) */
dire: function (t) { toast(t, true); },
groupe: function () { return lib.filter(function (e) { return entryType(e) === 'pj'; }); },   /* personnages joueurs (Bénédiction) */
lib: function () { return lib; }, lieuGroupe: function () { return grpVille; }, texteVu: migTexteVu,
S: function () { return S; }, role: function () { return role; }, isOwner: function () { return isOwner; }, lectureSeule: function () { return roAccess; }, chargement: function () { return !loaded; },
libCol: function () { return libCol; }, actCol: function () { return actCol; }, entry: myEntry, myC: myC, pvActor: pvActor, byId: byId, byLib: libById, players: function () { return players; }, libSave: function (e) { return libSave(e); },
aBlanc: function (fn) { var s0 = libSave; libSave = function () { return 'ok'; }; try { return fn(); } finally { libSave = s0; } },
surRendu: function (fn) { var r0 = renderPlayer; renderPlayer = function () { var r = r0.apply(this, arguments); try { fn(); } catch (e) { if (window.console) console.error(e); } return r; }; },
simple: simple, canJoin: canJoin, send: sendAction, pvClic: pvOnClick, statut: function () { return { pending: pv.pending, msg: pv.msg, err: pv.err }; },
tkOK: tkOK, tkMod: tkMod, tkUse: tkUse, tkSlots: tkSlots, tkRes: tkRes, tkHD: tkHD, tkW: tkW, tkRest: tkRest, tkCast: tkCast, tkClick: tkClick, capList: capList, capLeft: capLeft, capWhy: capWhy, capUse: capUse,
classesFromX: classesFromX, shOf: shOf, shGet: shGet, shLevel: shLevel, shPb: shPb, shAbs: shAbs, shSvOf: shSvOf, shCasters: shCasters, ABIL: ABIL, SKILLS: SH_SK, abNom: function (k) { return SH_AB[k] || k; },
atksRaw: atksRaw, arModel: arModel, parseDmg: parseDmg, critMin: function (c, e) { return critMin(c || { kind: 'pj', libId: e.id }); },
mesSorts: pvMySpells, spell: spByEn, spellKind: spellKind, spellAb: spellAb, castFor: castFor,
parties: function (r, slot, cf) { var sv = cast; cast = cf; try { return spellParts(r, slot); } finally { cast = sv; } },
sorted: sorted, ecoOf: ecoOf, durOf: durOf, cdesc: cdesc, healthWord: healthWord,
mesObjets: pmiMine, migObj: migObj, migNm: migNm, miParas: miParas, rarete: miRarete, harmoniser: pmiHarm, harmoniserMsg: pmiMsg,
mesNotes: nMes, categories: nCats, effacerNote: nDelete, histoire: pvStoryList,
noter: nNoter,
extra: function () { var c = myC(); return c ? extraAtk(c) : 1; }, exhOn: function () { return rlOn('exh'); },
alea: d, partageJets: function () { var b = $('pvdshare'); return !b || b.checked; },
allerFiche: function (id) { if (id === 'combat') { pvtGo('jouer'); return; } try { pvtGoSec(id); } catch (e0) { /* ignoré */ } var b = $(id); if (b && b.tagName === 'DETAILS') b.open = true; try { if (b) b.scrollIntoView({ block: 'start' }); } catch (e1) { /* ignoré */ } }
};
try { window.tylNV.boot(pontNV); } catch (e) { if (window.console) console.error(e); }
}
initStorage();
})();
