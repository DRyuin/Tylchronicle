/* histoire.js : l'histoire de la campagne. Carnet de séance du MJ (notes, suivi automatique du combat, bilan, résumé avec ou sans IA, publication) et page
   « Histoire jusqu'ici » des joueuses. ES5. Sorti d'app.js sans réécriture.
   Branché par app.js avec tylHistoire.bind({ $, esc, int, uid, snapDoc, cpPara, role, isOwner, loaded, S, isAlly, isNeutral, libFor, lgOf, base, basePerdue,
   cpJ, cpSt, cpStCol, cpJCol, cpJSave, snCur, snLegN }) : ce qui change en cours de route (role, isOwner, loaded, S, base, journal de campagne, coup en cours)
   est lu par des fonctions. snLegN est un objet partagé, jamais remplacé.
   Entrées : attach(db) (base partagée) ou sansBase() puis local() (sans base), render, liste (pont de la nouvelle vue), suivre (à chaque rendu),
   auto, nat1, degats (ce que le combat ajoute au carnet). */
(function (root) {
'use strict';

var $, esc, int, uid, snapDoc, cpPara, role, isOwner, loaded, S, isAlly, isNeutral, libFor, lgOf, base, basePerdue;
var cpJ, cpSt, cpStCol, cpJCol, cpJSave, snCur, snLegN;
var pvStorySig = '', pvStoryDocs = null, pvStoryState = 'Chargement…', pvStoryCol = null;
function pvStoryList() { return Array.isArray(pvStoryDocs) ? pvStoryDocs : cpJ(); }
function renderPvStory() {
var el = $('pvStory');
if (!el) return;
var all = pvStoryList();
var list = all.filter(function (e) { return e && e.pub; }).sort(function (a, b) { return int(a.ord, 0) - int(b.ord, 0); });
var sig = JSON.stringify([pvStoryState, all.length, list.map(function (e) { return [e.id, e.title, e.date, e.text]; })]);
if (sig === pvStorySig) return;
pvStorySig = sig;
var st = '<p class="hint" role="status">' + esc(pvStoryState) + ' <button type="button" class="btn sm" data-pvstory="reload">Actualiser</button></p>';
el.innerHTML = (list.length ? list.map(function (e, i) {
return '<details' + (i === list.length - 1 ? ' open' : '') + '><summary><b>' + esc(e.title || 'Sans titre') + '</b> <span class="hint">' + esc(e.date || '') + '</span></summary><div class="cpjr">' + cpPara(e.text || '') + '</div></details>';
}).join('') : '<p class="hint">Le MJ n\'a pas encore publié de résumé.</p>') + (list.length ? '' : st) ;
}
function pvStoryLoad() {
if (!pvStoryCol) { pvStoryState = 'Mode local : pas de base partagée.'; renderPvStory(); return; }
pvStoryState = 'Chargement…'; renderPvStory();
try {
var p = pvStoryCol.get ? pvStoryCol.get() : null;
if (p && p.then) p.then(function (snap) { pvStoryApply(snap, 'get'); }, function (err) { pvStoryState = 'Lecture impossible : ' + String((err && (err.message || err.code)) || err); renderPvStory(); });
} catch (e) { pvStoryState = 'Lecture impossible : ' + String(e && e.message || e); renderPvStory(); }
}
function pvStoryApply(snap, how) {
try {
pvStoryDocs = snap.docs.map(function (ds) { return snapDoc(ds); });
pvStoryState = pvStoryDocs.length + ' entrée(s) lue(s), ' + pvStoryDocs.filter(function (e) { return e.pub; }).length + ' visible(s).';
} catch (e) { pvStoryState = 'Lecture impossible : ' + String(e && e.message || e); }
renderPvStory();
}

var SN_LS = 'tylchronicle-session-v1', SN_OUT_LS = 'tylchronicle-snout-v1', SN_MAX = 400;
var SN_TAG = { lieu: ['📍', 'Lieu'], dlg: ['💬', 'Dialogue'], dec: ['⚖️', 'Décision'], obj: ['🎒', 'Objet trouvé'] };
var SN_TT = { note: 1, auto: 1, combat: 1 };
var snRef = null, snLoaded = false, snT = 0, snDirty = false, snSt = { lines: [], cbs: {}, cur: '' };
var snPrev = null, snQ = [], snView = 'carnet', snBil = '', snEdit = '', snBD = {}, snArm = '', snArmT = 0;
var snBusy = false, snCtl = null, snSamP = null, snPubArm = null;
function snOn() { return role() !== 'joueur' && isOwner() !== false; }
function snNorm(r) {
var o = { lines: [], cbs: {}, cur: '' };
if (!r || typeof r !== 'object') return o;
if (Array.isArray(r.lines)) o.lines = r.lines.filter(function (x) { return x && typeof x === 'object'; }).slice(-SN_MAX).map(function (x) {
return { id: String(x.id || ('l' + uid())), t: SN_TT[x.t] ? x.t : 'note', tag: SN_TAG[x.tag] ? x.tag : '', txt: String(x.txt || '').slice(0, 2000), ts: int(x.ts, 0) || Date.now(), cb: String(x.cb || ''), k: String(x.k || ''), hint: String(x.hint || '').slice(0, 300), skip: !!x.skip };
});
if (r.cbs && typeof r.cbs === 'object') Object.keys(r.cbs).forEach(function (k) {
var c = r.cbs[k]; if (!c || typeof c !== 'object') return;
var f = c.f && typeof c.f === 'object' ? c.f : {};
o.cbs[k] = { id: k, ts0: int(c.ts0, 0), ts1: int(c.ts1, 0), foes: Array.isArray(c.foes) ? c.foes.slice(0, 8).map(String) : [], imp: !!c.imp, man: !!c.man, won: !!c.won, f: { boss: !!f.boss, leg: !!f.leg, down: !!f.down } };
});
o.cur = typeof r.cur === 'string' && o.cbs[r.cur] ? r.cur : '';
return o;
}
function snPlain() { return { lines: snSt.lines, cbs: snSt.cbs, cur: snSt.cur, updatedAt: Date.now() }; }
function snLocalInit() {
if (snLoaded) return;
try { var raw = localStorage.getItem(SN_LS); snSt = snNorm(raw ? JSON.parse(raw) : null); } catch (e) { snSt = snNorm(null); }
snLoaded = true; snFlushQ(); snRender();
}
function snInit() {
if (snRef || !base()) return;
try {
snRef = base().doc('session/current');
snRef.onSnapshot(function (snap) {
if (snap.metadata && snap.metadata.hasPendingWrites) return;
if (!snT && !snDirty) snSt = snNorm(snap.exists ? snap.data() : null);
var first = !snLoaded; snLoaded = true;
if (first) { snFlushQ(); try { snWatch(); } catch (e) { /* ignoré */ } }
snRender(); snBadge();
}, function () { snRef = null; basePerdue(); snLoaded = false; snLocalInit(); });
} catch (e) { snRef = null; basePerdue(); snLocalInit(); }
}
function snSave() {
try { localStorage.setItem(SN_LS, JSON.stringify(snPlain())); } catch (e) { /* ignoré */ }
if (!snRef) return;
snDirty = true; clearTimeout(snT);
snT = setTimeout(function () {
snT = 0; snDirty = false;
try { var p = snRef.set(snPlain()); if (p && p.catch) p.catch(function () { snMsg('Échec de la sauvegarde du carnet : réessaie.'); }); } catch (e) { /* ignoré */ }
}, 700);
}
function snFlushQ() { var q = snQ; snQ = []; q.forEach(function (f) { try { f(); } catch (e) { /* ignoré */ } }); }
function snPush(l) {
l.id = 'l' + Date.now().toString(36) + uid().slice(0, 4); l.ts = Date.now();
snSt.lines.push(l); if (snSt.lines.length > SN_MAX) snSt.lines = snSt.lines.slice(-SN_MAX);
snSave(); snRender(); snBadge();
return l;
}
function snMk(t, tag, txt, cb, k, hint) { return { id: '', t: t, tag: tag || '', txt: String(txt || '').slice(0, 2000), ts: 0, cb: cb || '', k: k || '', hint: String(hint || '').slice(0, 300), skip: false }; }
function snAuto(tag, txt, hint) {
if (!snOn()) return;
var go = function () { snPush(snMk('auto', tag, txt, S().activeId ? snSt.cur : '', '', hint)); };
if (snLoaded) go(); else snQ.push(go);
}
function snCombatLine(k, hint) {
if (!snOn() || !S().activeId) return;
var go = function () {
if (!snSt.cur) snStart(true);
var cb = snSt.cbs[snSt.cur]; if (!cb) return;
if (k === 'leg') { cb.f.leg = true; snAutoImp(cb); }
snPush(snMk('combat', '', '', cb.id, k, hint));
};
if (snLoaded) go(); else snQ.push(go);
}
function snNat1(who, what) { if (S().activeId) snCombatLine('n1', (who || '?') + ' — 1 naturel sur ' + (what || 'une attaque')); }
function snOnDmg(c, hp0) {
if (!snOn() || !S().activeId || !c) return;
var lost = hp0 - c.hp, cur = snCur() || {};
if (lost <= 0) return;
var foe = !isAlly(c) && !isNeutral(c), who = cur.who || '', what = cur.what || '';
if (foe && hp0 > 0 && c.hp <= 0 && cur.n20) snCombatLine('n20', (who || '?') + ' — 20 naturel, ' + c.name + ' tombe' + (what ? ' (' + what + ')' : ''));
else if (c.max > 0 && lost * 4 >= c.max) snCombatLine('big', (who ? who + ' — ' : '') + (what ? what + ' : ' : '') + 'coup massif sur ' + c.name + ' (au moins un quart de ses PV max)');
}
function snAutoImp(cb) { if (!cb.man) cb.imp = !!(cb.f.boss || cb.f.leg || cb.f.down); }
function snFoes() {
var seen = {}, out = [];
(S().combatants || []).forEach(function (c) { if (!c || isAlly(c) || isNeutral(c)) return; var n = String(c.base || c.name || ''); if (n && !seen[n]) { seen[n] = 1; out.push(n); } });
return out.slice(0, 8);
}
function snBossCheck(cb) {
var b = (S().combatants || []).some(function (c) {
if (!c || isAlly(c) || isNeutral(c)) return false;
var e = libFor(c), tg = (c.tags || []).concat(e && e.tags ? e.tags : []);
if (tg.indexOf('Boss') >= 0) return true;
try { return !!lgOf(c); } catch (x) { return false; }
});
if (b && !cb.f.boss) { cb.f.boss = true; snAutoImp(cb); }
}
function snStart(resumed) {
var id = 'cb' + Date.now().toString(36) + uid().slice(0, 3), foes = snFoes();
var cb = { id: id, ts0: Date.now(), ts1: 0, foes: foes, imp: false, man: false, won: false, f: { boss: false, leg: false, down: false } };
snSt.cbs[id] = cb; snSt.cur = id; snBossCheck(cb);
snPush(snMk('auto', '', (resumed ? 'Combat en cours' : 'Début du combat') + (foes.length ? ' contre ' + foes.join(', ') : ''), id, 'start', ''));
}
function snEnd(open, quiet) {
var cb = snSt.cbs[snSt.cur]; snSt.cur = '';
if (!cb) { snSave(); return; }
cb.ts1 = Date.now(); cb.won = !!S().won;
var has = snSt.lines.some(function (l) { return l.cb === cb.id && l.t === 'combat'; });
if (!quiet && !has && cb.ts1 - cb.ts0 < 15000) {
snSt.lines = snSt.lines.filter(function (l) { return l.cb !== cb.id; }); delete snSt.cbs[cb.id];
snSave(); snRender(); snBadge(); return;
}
snPush(snMk('auto', '', 'Fin du combat' + (cb.won ? ' : victoire' : ''), cb.id, 'end', ''));
if (open) { snBil = cb.id; snOpen('bilan'); }
}
function snSnap() {
var o = { act: !!S().activeId, n: (S().combatants || []).length, hp: {}, lg: {} };
(S().combatants || []).forEach(function (c) { o.hp[c.id] = c.hp; o.lg[c.id] = c.lg ? int(c.lg.used, 0) : 0; });
return o;
}
function snWatch() {
if (role() === 'joueur') { var pp = $('snPanel'); if (pp && !pp.hidden) snClose(); return; }
if (isOwner() === false) return;
if (base() && !snRef && isOwner() === true) snInit();
if (!snLoaded || !loaded()) return;
var act = !!S().activeId;
if (!snPrev) {
snPrev = snSnap();
if (act && !snSt.cur) snStart(true); else if (!act && snSt.cur) snEnd(false, true);
snBadge(); return;
}
if (act && !snPrev.act && !snSt.cur) snStart(false);
var cb = snSt.cur ? snSt.cbs[snSt.cur] : null, ch = false;
if (cb && (act || snPrev.act)) {
(S().combatants || []).forEach(function (c) {
var h0 = snPrev.hp[c.id], l0 = snPrev.lg[c.id];
if (c.kind === 'pj' && !c.owner && h0 != null && h0 > 0 && c.hp <= 0 && !cb.f.down) { cb.f.down = true; snAutoImp(cb); ch = true; }
if (c.lg && l0 != null && int(c.lg.used, 0) > l0 && !isAlly(c)) { var nm = snLegN[c.id] || ''; snLegN[c.id] = ''; snPrev.lg[c.id] = int(c.lg.used, 0); snCombatLine('leg', c.name + ' — action légendaire' + (nm ? ' : ' + nm : '')); }
});
if (act && (S().combatants || []).length !== snPrev.n) { var b0 = cb.f.boss; snBossCheck(cb); if (cb.f.boss !== b0) ch = true; }
if (ch) { snSave(); snRender(); }
}
if (!act && snPrev.act && snSt.cur) snEnd(true, false);
snPrev = snSnap();
}
function snTime(ts) { var d = new Date(ts); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function snTodo(cbid) { return snSt.lines.filter(function (l) { return l.t === 'combat' && !l.txt && !l.skip && (!cbid || l.cb === cbid); }); }
function snBadge() {
var n = snTodo('').length, b = $('snBadge'), bn = $('snBilN');
if (b) b.textContent = n ? ' (' + n + ')' : '';
if (bn) bn.textContent = n ? ' · ' + n : '';
var btn = $('snBtn'); if (btn) btn.setAttribute('aria-label', 'Carnet de séance' + (n ? ', ' + n + ' moment' + (n > 1 ? 's' : '') + ' de combat à décrire' : ''));
}
function snMsg(t) { var el = $('snMsg'); if (el) el.textContent = t || ''; }
function snOpen(v) {
var p = $('snPanel'); if (!p || role() === 'joueur') return;
if (v) snView = v;
p.hidden = false; var b = $('snBtn'); if (b) b.setAttribute('aria-expanded', 'true');
snRender();
var h = $('snTitle'); if (h && v) { try { h.focus(); } catch (e) { /* ignoré */ } }
}
function snClose() { var p = $('snPanel'); if (p) p.hidden = true; var b = $('snBtn'); if (b) b.setAttribute('aria-expanded', 'false'); }
function snTagHTML(l) {
if (l.t === 'combat') return '<span class="sn-tag t-combat">⚔ Combat</span>';
if (l.t === 'auto') return '<span class="sn-tag t-auto">' + (l.tag && SN_TAG[l.tag] ? esc(SN_TAG[l.tag][0] + ' ') : '') + 'Auto</span>';
return l.tag && SN_TAG[l.tag] ? '<span class="sn-tag">' + esc(SN_TAG[l.tag][0] + ' ' + SN_TAG[l.tag][1]) + '</span>' : '';
}
function snTagSel(id, v) {
return '<select id="' + id + '" aria-label="Type de ligne"><option value="">Note</option>' + Object.keys(SN_TAG).map(function (k) { return '<option value="' + k + '"' + (v === k ? ' selected' : '') + '>' + esc(SN_TAG[k][0] + ' ' + SN_TAG[k][1]) + '</option>'; }).join('') + '</select>';
}
function snRender() {
var p = $('snPanel'); snBadge();
if (!p || p.hidden) return;
Array.prototype.forEach.call(p.querySelectorAll('[data-snv]'), function (b) { var on = b.getAttribute('data-snv') === snView; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
$('snVCarnet').hidden = snView !== 'carnet'; $('snVBilan').hidden = snView !== 'bilan'; $('snVResume').hidden = snView !== 'resume';
if (snView === 'carnet') snRenderList();
else if (snView === 'bilan') snRenderBilan();
else snRenderPubSel();
}
function snRenderList() {
var el = $('snList'); if (!el) return;
var ed = snEdit && $('snEdT') ? { v: $('snEdT').value, g: ($('snEdG') || {}).value } : null;
var L = snSt.lines;
el.innerHTML = L.length ? L.map(function (l) {
if (snEdit === l.id) {
return '<li data-snl="' + esc(l.id) + '"><div class="sn-ed">' + (l.t === 'note' ? snTagSel('snEdG', ed ? ed.g : l.tag) : '') + '<label class="sn-lbl" for="snEdT">Texte de la ligne</label><input type="text" id="snEdT" maxlength="2000" value="' + esc(ed ? ed.v : l.txt) + '"></div>' +
(l.hint ? '<span class="sn-priv">🔒 Indice privé (MJ) : ' + esc(l.hint) + '</span>' : '') +
'<div class="sn-row"><button type="button" class="btn sm primary" data-sna="esave" data-id="' + esc(l.id) + '">Enregistrer</button><button type="button" class="btn sm" data-sna="ecancel">Annuler</button></div></li>';
}
var body = l.txt ? '<span class="sn-txt">' + esc(l.txt) + '</span>' : '<span class="sn-txt sn-empty">' + (l.skip ? 'Passé (ignoré dans le résumé)' : 'À décrire') + '</span>';
return '<li data-snl="' + esc(l.id) + '"' + (l.t === 'combat' && !l.txt && !l.skip ? ' class="todo"' : '') + '>' + snTagHTML(l) + body + '<span class="sn-time">' + esc(snTime(l.ts)) + '</span>' +
(l.hint ? '<span class="sn-priv">🔒 Indice privé (MJ) : ' + esc(l.hint) + '</span>' : '') +
'<div class="sn-row"><button type="button" class="btn sm" data-sna="edit" data-id="' + esc(l.id) + '">' + (l.txt ? 'Modifier' : 'Décrire') + '</button><button type="button" class="btn sm" data-sna="del" data-id="' + esc(l.id) + '" aria-label="Supprimer la ligne">Supprimer</button></div></li>';
}).join('') : '<li class="sn-none">Le carnet est vide. Note ici, au fil de la séance, les lieux, dialogues, décisions et objets trouvés.</li>';
var c = $('snClear'); if (c) { c.textContent = snArm === 'clear' ? 'Confirmer : tout effacer ?' : 'Nouvelle séance (vider le carnet)'; c.classList.toggle('armed', snArm === 'clear'); }
if (snEdit && $('snEdT') && !ed) { try { $('snEdT').focus(); } catch (e) { /* ignoré */ } }
}
function snCbName(cb) { return 'Combat' + (cb.foes.length ? ' contre ' + cb.foes.join(', ') : '') + ' · ' + snTime(cb.ts0); }
function snRenderBilan() {
var el = $('snVBilan'); if (!el) return;
Array.prototype.forEach.call(el.querySelectorAll('[data-snb]'), function (t) { snBD[t.getAttribute('data-snb')] = t.value; });
var ids = Object.keys(snSt.cbs).sort(function (a, b) { return snSt.cbs[a].ts0 - snSt.cbs[b].ts0; });
if (!ids.length) { el.innerHTML = '<p class="hint">Aucun combat dans ce carnet pour le moment. Le bilan s\'ouvre tout seul à la fin d\'un combat.</p>'; return; }
if (!snBil || !snSt.cbs[snBil]) snBil = ids[ids.length - 1];
var cb = snSt.cbs[snBil], todo = snTodo(cb.id), done = snSt.lines.filter(function (l) { return l.cb === cb.id && l.t === 'combat' && l.txt; }).length;
var why = []; if (cb.f.boss) why.push('boss'); if (cb.f.leg) why.push('action légendaire'); if (cb.f.down) why.push('PJ à terre');
var h = '<h3 class="sn-h3">Bilan du combat</h3>';
if (ids.length > 1) h += '<label class="sn-lbl" for="snBilSel">Combat</label><select id="snBilSel">' + ids.map(function (i) { return '<option value="' + esc(i) + '"' + (i === cb.id ? ' selected' : '') + '>' + esc(snCbName(snSt.cbs[i]) + (snSt.cur === i ? ' (en cours)' : '')) + '</option>'; }).join('') + '</select>';
else h += '<p class="sn-cbn">' + esc(snCbName(cb)) + (snSt.cur === cb.id ? ' <span class="hint">(en cours)</span>' : '') + '</p>';
h += '<label class="check sn-imp" for="snImp"><input type="checkbox" id="snImp"' + (cb.imp ? ' checked' : '') + '> Combat important : narration épique</label>' +
'<p class="hint">' + (why.length ? 'Coché automatiquement : ' + esc(why.join(', ')) + '.' : 'Se coche tout seul en cas de boss, d\'action légendaire ou de PJ à terre.') + (cb.man ? ' Choix modifié à la main.' : '') + '</p>';
h += '<p class="hint" role="status">' + (todo.length ? todo.length + ' moment' + (todo.length > 1 ? 's' : '') + ' à décrire en une phrase (ce qui s\'est passé à l\'écran, sans chiffres). Les moments passés sont ignorés.' : 'Tous les moments de ce combat sont décrits ou passés.') + (done ? ' ' + done + ' déjà décrit' + (done > 1 ? 's' : '') + '.' : '') + '</p>';
h += todo.length ? '<ol class="sn-list sn-bl">' + todo.map(function (l, i) {
var fid = 'snB-' + esc(l.id);
return '<li data-snl="' + esc(l.id) + '"><span class="sn-priv">🔒 Indice privé (MJ) : ' + esc(l.hint || 'moment du combat') + '</span>' +
'<label class="sn-lbl" for="' + fid + '">Moment ' + (i + 1) + ' : que s\'est-il passé ?</label><textarea id="' + fid + '" rows="2" data-snb="' + esc(l.id) + '" placeholder="Ex. : la lame d\'Elara glisse sur l\'armure et se plante dans une poutre.">' + esc(snBD[l.id] || '') + '</textarea>' +
'<div class="sn-row"><button type="button" class="btn sm primary" data-sna="bsave" data-id="' + esc(l.id) + '">Enregistrer</button><button type="button" class="btn sm" data-sna="bskip" data-id="' + esc(l.id) + '">Passer</button></div></li>';
}).join('') + '</ol>' : '';
h += '<div class="btnrow"><button type="button" class="btn sm" data-snv="carnet">Retour au carnet</button><button type="button" class="btn sm" data-snv="resume">Aller au résumé</button></div>';
el.innerHTML = h;
}
function snScrub(s) {
return String(s || '')
.replace(/\b\d*d\d+(\s*[+−-]\s*\d+)?\b/gi, '')
.replace(/\b(1|20)\s+naturels?\b/gi, '').replace(/\bnaturels?\b/gi, '')
.replace(/\b(DD|CA)\s*:?\s*\d+/g, '').replace(/\bjets?\s+(de\s+)?\d+/gi, '')
.replace(/\b\d+\s*(PV|pv|points? de vie)\b/g, '').replace(/\(\s*\d+\s*\/\s*\d+\s*\)/g, '')
.replace(/\s*:\s*\d+\s*XP\b(\s+chacun)?/gi, '').replace(/\b\d+\s*XP\b/gi, 'de l\'expérience')
.replace(/\(\s*\)/g, '').replace(/[ \t]+([,.])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim();
}
function snLeaks(t) {
var out = [], s = String(t || '');
var m = s.match(/\b\d*d\d+\b|\bDD\s*\d+|\bCA\s*\d+|\b\d+\s*PV\b|\bnaturel\b/gi); if (m) out = out.concat(m.slice(0, 4));
snSt.lines.forEach(function (l) {
if (l.hint && s.indexOf(l.hint) >= 0) out.push('indice privé');
var m2 = /^Vrai nom \(secret\) : (.+)$/.exec(l.hint || ''); if (m2 && s.indexOf(m2[1]) >= 0) out.push('indice privé');
});
return out;
}
function snUsable() { return snSt.lines.filter(function (l) { return !l.skip && String(l.txt || '').trim(); }); }
function snLbl(l) {
if (l.t === 'combat') return 'Moment du combat';
if (l.tag && SN_TAG[l.tag]) return l.t === 'auto' && l.tag === 'obj' ? 'Objet donné' : SN_TAG[l.tag][1];
return l.t === 'auto' ? 'Événement' : 'Note';
}
function snNotesText() {
var out = [], last = '';
snUsable().forEach(function (l) {
var cb = l.cb ? snSt.cbs[l.cb] : null;
if (cb && last !== cb.id) out.push('', '=== COMBAT' + (cb.foes.length ? ' contre ' + cb.foes.join(', ') : '') + (cb.imp ? ' — IMPORTANT : à raconter de façon épique' : '') + ' ===');
if (!cb && last) out.push('=== (fin du combat) ===', '');
last = cb ? cb.id : '';
var tx = snScrub(l.txt); if (!tx) return;
out.push('[' + snLbl(l) + '] ' + tx);
});
return out.join('\n').trim();
}
function snExamples() {
var src = (cpJ() && cpJ().length ? cpJ() : Object.keys(cpSt() || {}).map(function (k) { return cpSt()[k]; })).filter(function (e) { return e && e.pub && String(e.text || '').trim(); });
src = src.slice().sort(function (a, b) { return int(a.ord, 0) - int(b.ord, 0); }).slice(-2);
return src.map(function (e) { var t = String(e.text || ''); return { title: String(e.title || ''), text: t.length > 1400 ? t.slice(0, 1400).replace(/\s+\S*$/, '') + ' […]' : t }; });
}
function snPrompt() {
var ex = snExamples(), L = [
'Tu es le chroniqueur de « Tylchronicle », une campagne de Donjons et Dragons (5e édition) jouée en français.',
'Rédige le résumé de la séance à partir des NOTES DU MJ ci-dessous, pour la page « Histoire jusqu\'ici » lue par les joueuses.',
'', 'Consignes :',
'- Récit au présent de narration, en français, de 4 à 8 paragraphes séparés par une ligne vide.',
'- Emploie les noms propres (personnages, lieux, objets) exactement comme dans les notes.',
'- Dialogues entre guillemets français « ».',
'- Détails concrets tirés des notes, dans le même style et le même ton que les exemples.',
'- Reste fidèle aux notes : n\'invente aucun événement, personnage, lieu, objet ni dialogue. Ce qui n\'est pas dans les notes n\'existe pas.',
'- Aucun chiffre de jeu : pas de dés, de jets, de DD, de PV, de CA ni d\'XP, et pas de vocabulaire de règles.',
'- Aucune information secrète : ne révèle rien qui ne figure pas dans les notes.',
'- Les combats marqués IMPORTANT sont racontés de façon épique (rythme, tension, gestes héroïques) sans ajouter de faits. Les autres combats tiennent en quelques phrases.',
'- Réponds uniquement par le récit : ni titre, ni liste, ni commentaire.'
];
if (ex.length) { L.push('', 'EXEMPLES DE STYLE (entrées précédentes, tronquées ; ne pas les résumer ni les reprendre) :'); ex.forEach(function (e, i) { L.push('--- Exemple ' + (i + 1) + ' : ' + e.title + ' ---', e.text); }); }
L.push('', 'NOTES DU MJ (ordre chronologique) :', snNotesText());
return L.join('\n');
}
function snFallback() {
var sc = [], cur = null, ORD = ['lieu', 'dlg', 'dec', 'obj', 'combat', 'auto', 'note'], HD = { lieu: 'Lieux', dlg: 'Dialogues', dec: 'Décisions', obj: 'Objets', combat: 'Moments du combat', auto: 'Événements', note: 'Notes' };
function open(t, cb) { cur = { t: t, cb: cb || '', g: {} }; sc.push(cur); }
snUsable().forEach(function (l) {
var tx = snScrub(l.txt); if (!tx) return;
var cb = l.cb ? snSt.cbs[l.cb] : null;
if (cb) {
if (!cur || cur.cb !== cb.id) open('⚔ Combat' + (cb.foes.length ? ' contre ' + cb.foes.join(', ') : '') + (cb.imp ? ' (important)' : ''), cb.id);
if (l.k === 'start') return;
} else if (l.t === 'note' && l.tag === 'lieu') { open('📍 ' + tx, ''); return; }
else if (!cur || cur.cb) open(sc.length ? 'Suite' : 'Début de séance', '');
var g = l.t === 'combat' ? 'combat' : l.tag === 'obj' ? 'obj' : l.t === 'auto' ? 'auto' : l.tag || 'note';
(cur.g[g] = cur.g[g] || []).push(tx);
});
return sc.map(function (s) {
var h = [s.t];
ORD.forEach(function (k) { if (s.g[k] && s.g[k].length) { h.push(HD[k] + ' :'); s.g[k].forEach(function (x) { h.push('• ' + x); }); } });
return h.join('\n');
}).filter(function (x) { return x.indexOf('\n') > 0 || !/^Suite$|^Début de séance$/.test(x); }).join('\n\n');
}
function snSplit(text, max) {
max = max || 1900;
var out = [], buf = '';
function push(p) {
if (!p) return;
if (!buf) { buf = p; return; }
if (buf.length + 2 + p.length <= max) buf += '\n\n' + p; else { out.push(buf); buf = p; }
}
function pieces(p) {
if (p.length <= max) return [p];
var ss = p.match(/[^.!?…]+(?:[.!?…]+[»”"]?|$)\s*/g) || [p], r = [], b = '';
ss.forEach(function (s) {
while (s.length > max) { var cut = s.lastIndexOf(' ', max); if (cut < max / 2) cut = max; if (b) { r.push(b.trim()); b = ''; } r.push(s.slice(0, cut).trim()); s = s.slice(cut); }
if (b && (b + s).length > max) { r.push(b.trim()); b = s; } else b += s;
});
if (b.trim()) r.push(b.trim());
return r;
}
String(text || '').replace(/\r/g, '').split(/\n\s*\n/).forEach(function (p) { p = p.trim(); if (!p) return; pieces(p).forEach(function (q) { if (q.length > max) { out.push(buf); buf = ''; } push(q); }); });
if (buf) out.push(buf);
return out.filter(function (x) { return x; });
}
function snOutV() { var o = $('snOut'); return o ? String(o.value || '') : ''; }
function snSetOut(t) { var o = $('snOut'); if (o) o.value = t; try { localStorage.setItem(SN_OUT_LS, t); } catch (e) { /* ignoré */ } }
function snDisc() {
var el = $('snDisc'); if (!el) return;
var ms = snSplit(snOutV().trim(), 1900);
el.innerHTML = ms.length ? ms.map(function (m, i) {
return '<div class="sn-msg"><div class="sn-row sn-mh"><b>Message ' + (i + 1) + '/' + ms.length + '</b><span class="hint">' + m.length + ' caractères</span><button type="button" class="btn sm" data-sna="copy" data-i="' + i + '" aria-describedby="snCp' + i + '">Copier</button><span class="hint" id="snCp' + i + '" role="status" aria-live="polite"></span></div>' +
'<textarea readonly rows="4" id="snDm' + i + '" aria-label="Message Discord ' + (i + 1) + '">' + esc(m) + '</textarea></div>';
}).join('') : '<p class="hint">Rien à découper : crée ou écris d\'abord le résumé.</p>';
}
function snCopy(i) {
var ta = $('snDm' + i), st = $('snCp' + i); if (!ta) return;
var t = ta.value, ok = function () { if (st) st.textContent = 'Copié ✓'; }, fb = function () {
try { ta.focus(); ta.select(); ta.setSelectionRange(0, t.length); var r = document.execCommand && document.execCommand('copy'); if (st) st.textContent = r ? 'Copié ✓' : 'Texte sélectionné : Ctrl+C pour copier.'; } catch (e) { if (st) st.textContent = 'Texte sélectionné : Ctrl+C pour copier.'; }
};
try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, fb); else fb(); } catch (e) { fb(); }
}
function snGenSt(t) { var el = $('snGenSt'); if (el) el.textContent = t || ''; }
function snDoFallback(why) { snSetOut(snFallback()); snDisc(); snGenSt((why ? why + ' ' : '') + 'Résumé sans IA : liste par scène, à relire et compléter.'); }
function snGetSample() {
if (!snSamP) { try { snSamP = Promise.resolve(window.claude && window.claude.use ? window.claude.use('sample') : null); } catch (e) { snSamP = Promise.resolve(null); } }
return snSamP;
}
function snBusySet(b) { snBusy = b; var g = $('snGen'), s = $('snStop'), f = $('snFb'); if (g) g.disabled = b; if (f) f.disabled = b; if (s) s.hidden = !b; }
function snGenerate() {
if (snBusy) return;
var c = $('snConsent'); if (c) c.hidden = true;
snBusySet(true); snGenSt('Préparation…');
var prompt = snPrompt();
snGetSample().then(function (sample) {
if (!sample) { snBusySet(false); snDoFallback('IA indisponible ici.'); return; }
snCtl = typeof AbortController === 'function' ? new AbortController() : null;
var opts = { onText: function (o) { if (o && typeof o.text === 'string') { var ta = $('snOut'); if (ta) ta.value = o.text; snGenSt('Claude écrit…'); } } };
if (snCtl) opts.signal = snCtl.signal;
snGenSt('Claude réfléchit… (cela peut prendre une minute)');
var pr;
try { pr = sample(prompt, opts); } catch (e) { pr = Promise.reject(e); }
return Promise.resolve(pr).then(function (r) {
snCtl = null; snBusySet(false);
snSetOut(String(r && r.text || '').trim()); snDisc();
var lk = snLeaks(snOutV());
snGenSt('Résumé prêt : relis-le et corrige-le avant de le partager.' + (r && r.truncated ? ' Attention : le texte a été coupé.' : '') + (lk.length ? ' À vérifier : chiffres de jeu repérés (' + lk.join(', ') + ').' : ''));
}, function (e) {
snCtl = null; snBusySet(false);
var code = e && e.code, part = e && typeof e.text === 'string' ? e.text : '';
if (code === 'cancelled') { snSetOut(part || snOutV()); snDisc(); snGenSt('Arrêté. Le début du texte est conservé.'); return; }
if (code === 'not_granted' || code === 'sampling_disabled' || code === 'capability_disabled' || code === 'not_declared' || code === 'capability_removed' || code === 'session_expired') { snDoFallback(code === 'not_granted' ? 'Accès à Claude refusé.' : 'IA désactivée ici.'); return; }
if (part) snSetOut(part);
if (code === 'rate_limited' || code === 'queue_overflow') snGenSt('Trop de demandes pour le moment : attends un peu avant de réessayer (ou utilise « Résumé sans IA »).');
else if (code === 'prompt_too_large') snGenSt('Le carnet est trop long pour une seule demande : supprime des lignes ou utilise « Résumé sans IA ».');
else snGenSt('La rédaction a échoué (' + String(code || 'erreur') + '). Tu peux réessayer plus tard ou utiliser « Résumé sans IA ».');
});
}).catch(function () { snBusySet(false); snDoFallback('IA indisponible.'); });
}
function snEntries() {
var src = cpJ() && cpJ().length ? cpJ() : Object.keys(cpSt() || {}).map(function (k) { var e = cpSt()[k]; var o = {}; Object.keys(e).forEach(function (q) { o[q] = e[q]; }); o.id = k; return o; });
return src.filter(function (e) { return e && e.title; }).slice().sort(function (a, b) { return int(a.ord, 0) - int(b.ord, 0); });
}
function snNextTitles(E) {
var parts = {}, order = [];
E.forEach(function (e) { var m = /^(Part\s+\d+)\s*—\s*S(\d+)/i.exec(String(e.title)); if (m) { var k = m[1]; if (!(k in parts)) order.push(k); parts[k] = Math.max(parts[k] || 0, int(m[2], 0)); } });
return order.map(function (k) { return { t: k + ' — S' + (parts[k] + 1) + ' : ', d: k }; }).reverse();
}
function snRenderPubSel() {
var s = $('snPubSel'); if (!s) return;
var E = snEntries(), nx = snNextTitles(E), v = s.value, sig = JSON.stringify([E.map(function (e) { return e.id + e.title; }), nx]);
if (s.getAttribute('data-sig') === sig) return;
s.setAttribute('data-sig', sig);
s.innerHTML = (nx.length ? '<optgroup label="Séance suivante">' + nx.map(function (x) { return '<option value="n:' + esc(x.t) + '" data-d="' + esc(x.d) + '">' + esc(x.t + '…') + '</option>'; }).join('') + '</optgroup>' : '') +
(E.length ? '<optgroup label="Titres existants (remplace le texte)">' + E.map(function (e) { return '<option value="e:' + esc(e.id) + '">' + esc(e.title) + '</option>'; }).join('') + '</optgroup>' : '') +
'<option value="new">+ Nouveau titre…</option>';
var keep = false; Array.prototype.forEach.call(s.options, function (o) { if (v && o.value === v) keep = true; });
if (keep) s.value = v; else snPubPick();
}
function snPubPick() {
var s = $('snPubSel'), t = $('snPubT'), d = $('snPubD'); if (!s || !t || !d) return;
var v = s.value || '';
if (v.indexOf('n:') === 0) { t.value = v.slice(2); var o = s.options[s.selectedIndex]; d.value = o ? o.getAttribute('data-d') || '' : ''; }
else if (v.indexOf('e:') === 0) { var id = v.slice(2), e = snEntries().filter(function (x) { return x.id === id; })[0]; if (e) { t.value = e.title || ''; d.value = e.date || ''; } }
else { t.value = ''; try { t.focus(); } catch (x) { /* ignoré */ } }
snPubArm = null; var c = $('snPubC'); if (c) c.hidden = true;
}
function snPubAsk() {
var t = String(($('snPubT') || {}).value || '').trim(), d = String(($('snPubD') || {}).value || '').trim(), x = snOutV().trim(), st = $('snPubSt'), c = $('snPubC');
if (st) st.textContent = '';
if (!x) { if (st) st.textContent = 'Le résumé est vide.'; return; }
if (!t || /:\s*$/.test(t)) { if (st) st.textContent = 'Complète le titre (après « : »).'; try { $('snPubT').focus(); } catch (e) { /* ignoré */ } return; }
var lk = snLeaks(x);
if (lk.indexOf('indice privé') >= 0) { if (st) st.textContent = 'Publication bloquée : le texte contient un indice privé du MJ. Retire-le d\'abord.'; return; }
var ex = snEntries().filter(function (e) { return e.title === t; })[0];
snPubArm = { t: t, d: d, x: x, id: ex ? ex.id : '', ord: ex ? int(ex.ord, 0) : 0 };
if (c) {
c.innerHTML = '<p><b>Publier « ' + esc(t) + ' »' + (d ? ' (' + esc(d) + ')' : '') + ' dans « Histoire jusqu\'ici » ?</b> Les joueuses le verront.' + (ex ? ' <span class="sn-warn">Cette entrée existe déjà : son texte sera remplacé.</span>' : '') +
(lk.length ? ' <span class="sn-warn">À vérifier : chiffres de jeu repérés (' + esc(lk.join(', ')) + ').</span>' : '') + '</p>' +
'<div class="sn-row"><button type="button" class="btn sm primary" id="snPubOk">Confirmer la publication</button><button type="button" class="btn sm" id="snPubNo">Annuler</button></div>';
c.hidden = false; try { $('snPubOk').focus(); } catch (e) { /* ignoré */ }
}
}
function snPublish() {
var a = snPubArm, st = $('snPubSt'), c = $('snPubC'); if (!a) return;
snPubArm = null; if (c) c.hidden = true;
var id = a.id, ord = a.ord;
if (!id) { var mx = 0; snEntries().forEach(function (e) { mx = Math.max(mx, int(e.ord, 0)); }); id = 'j' + Date.now().toString(36) + uid().slice(0, 3); ord = mx + 1; }
var e = { id: id, title: a.t, date: a.d, text: a.x, ord: ord, pub: true };
cpJSave(e);
if (cpStCol()) { try { var p = cpStCol().doc(id).set({ title: e.title, date: e.date, text: e.text, ord: e.ord, pub: true }); if (p && p.catch) p.catch(function () { if (st) st.textContent = 'Échec de la publication : réessaie.'; }); } catch (x) { /* ignoré */ } }
else if (!cpJCol()) { pvStorySig = ''; renderPvStory(); }
if (st) st.textContent = 'Publié dans « Histoire jusqu\'ici » ✓ (' + a.t + ')';
var s = $('snPubSel'); if (s) s.setAttribute('data-sig', '');
}
function snBind() {
var p = $('snPanel'); if (!p) return;
try { var so = localStorage.getItem(SN_OUT_LS); if (so && $('snOut')) $('snOut').value = so; } catch (e) { /* ignoré */ }
(function () {
var hd = p.querySelector('.sn-head'), LS = 'sn155pos', dr = null;
function mob() { return window.innerWidth <= 560; }
function clamp(x, y) { var w = p.offsetWidth, h = p.offsetHeight; return [Math.max(0, Math.min(x, window.innerWidth - Math.min(w, 80))), Math.max(0, Math.min(y, window.innerHeight - 40))]; }
function put(x, y) { var c = clamp(x, y); p.style.left = c[0] + 'px'; p.style.top = c[1] + 'px'; p.style.right = 'auto'; }
function load() { if (mob()) return; try { var v = JSON.parse(localStorage.getItem(LS) || 'null'); if (v && typeof v.x === 'number') put(v.x, v.y); } catch (e) { /* ignoré */ } }
hd.style.cursor = 'move'; hd.style.touchAction = 'none'; hd.title = 'Glisser pour déplacer (double-clic : position d\u2019origine)';
hd.addEventListener('pointerdown', function (e) {
if (mob() || e.target.closest('button')) return;
var r = p.getBoundingClientRect(); dr = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
try { hd.setPointerCapture(e.pointerId); } catch (x) { /* ignoré */ }
});
hd.addEventListener('pointermove', function (e) { if (dr) put(e.clientX - dr.dx, e.clientY - dr.dy); });
function end() { if (!dr) return; dr = null; try { localStorage.setItem(LS, JSON.stringify({ x: parseInt(p.style.left, 10) || 0, y: parseInt(p.style.top, 10) || 0 })); } catch (e) { /* ignoré */ } }
hd.addEventListener('pointerup', end); hd.addEventListener('pointercancel', end);
hd.addEventListener('dblclick', function () { p.style.left = ''; p.style.top = ''; p.style.right = ''; try { localStorage.removeItem(LS); } catch (e) { /* ignoré */ } });
p.style.resize = 'both'; p.style.minWidth = '280px';
load();
})();
$('snBtn').addEventListener('click', function () { if ($('snPanel').hidden) snOpen(''); else snClose(); });
$('snClose').addEventListener('click', function () { snClose(); try { $('snBtn').focus(); } catch (e) { /* ignoré */ } });
p.addEventListener('keydown', function (e) { if (e.key === 'Escape') { snClose(); try { $('snBtn').focus(); } catch (x) { /* ignoré */ } } });
$('snForm').addEventListener('submit', function (e) {
e.preventDefault();
var inp = $('snIn'), v = String(inp.value || '').trim(); if (!v) return;
var tag = $('snTag').value || '';
var go = function () { snPush(snMk('note', tag, v, '', '', '')); };
if (snLoaded) go(); else snQ.push(go);
inp.value = ''; snMsg('Ligne ajoutée.'); inp.focus();
});
$('snOut').addEventListener('input', function () { try { localStorage.setItem(SN_OUT_LS, $('snOut').value); } catch (e) { /* ignoré */ } });
$('snPubSel').addEventListener('change', snPubPick);
p.addEventListener('change', function (e) {
var t = e.target;
if (t.id === 'snBilSel') { snBil = t.value; snRenderBilan(); }
else if (t.id === 'snImp') { var cb = snSt.cbs[snBil]; if (cb) { cb.imp = !!t.checked; cb.man = true; snSave(); snRenderBilan(); } }
});
p.addEventListener('input', function (e) { var t = e.target; if (t && t.hasAttribute && t.hasAttribute('data-snb')) snBD[t.getAttribute('data-snb')] = t.value; });
p.addEventListener('click', function (e) {
var t = e.target && e.target.closest ? e.target.closest('button') : null; if (!t || !p.contains(t)) return;
var v = t.getAttribute('data-snv');
if (v) { snView = v; snEdit = ''; snRender(); return; }
var id = t.id, a = t.getAttribute('data-sna'), lid = t.getAttribute('data-id'), l = null;
if (lid) snSt.lines.forEach(function (x) { if (x.id === lid) l = x; });
if (id === 'snClear') {
if (snArm !== 'clear') { snArm = 'clear'; clearTimeout(snArmT); snArmT = setTimeout(function () { snArm = ''; snRenderList(); }, 4000); snRenderList(); return; }
snArm = ''; var keep = snSt.cur; snSt.lines = snSt.lines.filter(function (x) { return keep && x.cb === keep; });
Object.keys(snSt.cbs).forEach(function (k) { if (k !== keep) delete snSt.cbs[k]; }); snBD = {}; snEdit = '';
snSave(); snRender(); snMsg('Carnet vidé : nouvelle séance.'); return;
}
if (id === 'snGen') { if (!snUsable().length) { snGenSt('Le carnet ne contient aucune ligne remplie.'); return; } $('snConsent').hidden = false; try { $('snGo').focus(); } catch (x) { /* ignoré */ } return; }
if (id === 'snGo') { snGenerate(); return; }
if (id === 'snNo') { $('snConsent').hidden = true; snGenSt(''); return; }
if (id === 'snFb') { $('snConsent').hidden = true; if (!snUsable().length) { snGenSt('Le carnet ne contient aucune ligne remplie.'); return; } snDoFallback(''); return; }
if (id === 'snStop') { if (snCtl) { try { snCtl.abort(); } catch (x) { /* ignoré */ } } return; }
if (id === 'snDiscB') { snDisc(); return; }
if (id === 'snPub') { snPubAsk(); return; }
if (id === 'snPubOk') { snPublish(); return; }
if (id === 'snPubNo') { snPubArm = null; $('snPubC').hidden = true; $('snPubSt').textContent = 'Publication annulée.'; return; }
if (a === 'copy') { snCopy(int(t.getAttribute('data-i'), 0)); return; }
if (a === 'edit' && l) { snEdit = l.id; snView = 'carnet'; snRenderList(); return; }
if (a === 'ecancel') { snEdit = ''; snRenderList(); return; }
if (a === 'esave' && l) {
l.txt = String(($('snEdT') || {}).value || '').trim().slice(0, 2000); if (l.t === 'note' && $('snEdG')) l.tag = SN_TAG[$('snEdG').value] ? $('snEdG').value : '';
if (l.txt) l.skip = false; snEdit = ''; snSave(); snRender(); return;
}
if (a === 'del' && l) { snSt.lines = snSt.lines.filter(function (x) { return x.id !== l.id; }); if (snEdit === l.id) snEdit = ''; snSave(); snRender(); snMsg('Ligne supprimée.'); return; }
if (a === 'bsave' && l) {
var ta = $('snB-' + l.id), val = String(ta ? ta.value : '').trim().slice(0, 2000);
if (!val) { if (ta) ta.focus(); return; }
l.txt = val; l.skip = false; delete snBD[l.id]; snSave(); snRenderBilan(); snBadge(); snBilFocus(); return;
}
if (a === 'bskip' && l) { l.skip = true; delete snBD[l.id]; snSave(); snRenderBilan(); snBadge(); snBilFocus(); return; }
});
p.addEventListener('keydown', function (e) {
var t = e.target;
if (e.key === 'Enter' && t && t.id === 'snEdT') { e.preventDefault(); var b = p.querySelector('[data-sna="esave"]'); if (b) b.click(); }
if (e.key === 'Enter' && !e.shiftKey && t && t.hasAttribute && t.hasAttribute('data-snb')) { e.preventDefault(); var b2 = p.querySelector('[data-sna="bsave"][data-id="' + t.getAttribute('data-snb') + '"]'); if (b2) b2.click(); }
});
}
function snBilFocus() { var n = document.querySelector('#snVBilan textarea[data-snb]'); if (n) { try { n.focus(); } catch (e) { /* ignoré */ } } }

function bind(dep) {
$ = dep.$; esc = dep.esc; int = dep.int; uid = dep.uid; snapDoc = dep.snapDoc; cpPara = dep.cpPara; role = dep.role; isOwner = dep.isOwner; loaded = dep.loaded; S = dep.S; isAlly = dep.isAlly; isNeutral = dep.isNeutral; libFor = dep.libFor; lgOf = dep.lgOf; base = dep.base; basePerdue = dep.basePerdue; cpJ = dep.cpJ; cpSt = dep.cpSt; cpStCol = dep.cpStCol; cpJCol = dep.cpJCol; cpJSave = dep.cpJSave; snCur = dep.snCur; snLegN = dep.snLegN;
document.addEventListener('click', function (ev) { var b = ev.target && ev.target.closest ? ev.target.closest('[data-pvstory]') : null; if (b) pvStoryLoad(); });
snBind();
}
function attach(db) {
try {
pvStoryCol = db.collection('story');
pvStoryCol.onSnapshot(function (snap) { pvStoryApply(snap, 'snap'); }, function (err) { pvStoryState = 'Lecture impossible : ' + String((err && (err.message || err.code)) || err); renderPvStory(); });
} catch (e) { pvStoryCol = null; pvStoryState = 'Lecture impossible : ' + String(e && e.message || e); }
}
function sansBase() {
pvStoryState = 'Mode local : pas de base partagée.'; renderPvStory();
}

root.tylHistoire = { bind: bind, attach: attach, sansBase: sansBase, local: snLocalInit, render: renderPvStory, liste: pvStoryList, suivre: snWatch, auto: snAuto, nat1: snNat1, degats: snOnDmg };
})(window);
