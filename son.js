/* son.js : son et musique (effets synthétisés, musiques, playlists, synchro MJ / joueuses, panneau MJ, lecteur joueuse). ES5. Sorti d'app.js sans réécriture.
   Branché par app.js avec tylSon.bind({ $, esc, int, uid, mayProcess, confirmed, snapDoc, snd, role, armed, myViewer }) : snd reste déclaré dans app.js
   (l'éditeur de plan et la sauvegarde le lisent) ; role(), armed() et myViewer() donnent les valeurs du moment.
   Entrées : attach(db) abonne les collections audio, render() redessine, pvOpen(on) ouvre ou ferme le panneau joueuse. */
(function (root) {
'use strict';

var $, esc, int, uid, mayProcess, confirmed, snapDoc, snd, role, armed, myViewer;
var SND_LS = 'tylchronicle-snd-v1';
var SND_FADE = 1500, SND_TABS = ['scenes', 'musiques', 'effets'];
function sndSaveLocal() { try { localStorage.setItem(SND_LS, JSON.stringify({ mv: snd.mv, fv: snd.fv, lead: snd.lead, fav: snd.fav, tab: snd.tab, fade: snd.fade })); } catch (e) { /* ignoré */ } }
function sndCtx() { if (!snd.ctx) { var C = window.AudioContext || window.webkitAudioContext; if (C) { try { snd.ctx = new C(); } catch (e) { snd.ctx = null; } } } return snd.ctx; }
function sTone(c, t0, f0, f1, dur, type, g, dst) {
var o = c.createOscillator(), gn = c.createGain();
o.type = type; o.frequency.setValueAtTime(f0, t0);
if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), t0 + 0.012); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
o.connect(gn); gn.connect(dst); o.start(t0); o.stop(t0 + dur + 0.05);
}
function sNoise(c, t0, dur, ft, f0, f1, g, dst, q) {
var n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0), i;
for (i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
var s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
s.buffer = buf; f.type = ft; f.frequency.setValueAtTime(f0, t0); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur); f.Q.value = q || 1;
gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), t0 + 0.015); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
s.connect(f); f.connect(gn); gn.connect(dst); s.start(t0); s.stop(t0 + dur + 0.05);
}
function sPart(c, t, dst, fr, gs, dur, type) { fr.forEach(function (f, i) { sTone(c, t, f, f, dur / (1 + i * 0.25), type || 'sine', gs[i] || gs[gs.length - 1], dst); }); }
var SFX = [
['door', 'Porte qui s\'ouvre', 'Lieux', function (c, t, d) { sTone(c, t, 110, 175, 1.0, 'sawtooth', 0.09, d); sTone(c, t, 113, 182, 1.0, 'sawtooth', 0.07, d); sNoise(c, t, 1.0, 'bandpass', 900, 450, 0.06, d, 3); }],
['slam', 'Porte qui claque', 'Lieux', function (c, t, d) { sNoise(c, t, 0.4, 'lowpass', 700, 90, 0.8, d); sTone(c, t, 95, 38, 0.35, 'sine', 0.8, d); }],
['knock', 'On frappe à la porte', 'Lieux', function (c, t, d) { [0, 0.2, 0.42].forEach(function (x) { sTone(c, t + x, 190, 110, 0.09, 'sine', 0.6, d); sNoise(c, t + x, 0.06, 'lowpass', 500, 0, 0.5, d); }); }],
['steps', 'Pas', 'Lieux', function (c, t, d) { [0, 0.3, 0.6, 0.9].forEach(function (x) { sNoise(c, t + x, 0.1, 'lowpass', 350, 0, 0.45, d); sTone(c, t + x, 85, 55, 0.1, 'sine', 0.4, d); }); }],
['hit', 'Coup', 'Combat', function (c, t, d) { sNoise(c, t, 0.22, 'lowpass', 1400, 200, 0.8, d); sTone(c, t, 150, 50, 0.28, 'sine', 0.8, d); }],
['clang', 'Épées qui s\'entrechoquent', 'Combat', function (c, t, d) { sPart(c, t, d, [1200, 1870, 2950, 3800], [0.14, 0.1, 0.07, 0.05], 0.7, 'sine'); sNoise(c, t, 0.06, 'highpass', 3000, 0, 0.5, d); }],
['swoosh', 'Coup d\'épée (sifflement)', 'Combat', function (c, t, d) { sNoise(c, t, 0.38, 'bandpass', 400, 3200, 0.5, d, 2); }],
['arrow', 'Flèche', 'Combat', function (c, t, d) { sNoise(c, t, 0.26, 'bandpass', 1600, 3500, 0.35, d, 2); sTone(c, t + 0.28, 130, 60, 0.14, 'sine', 0.7, d); sNoise(c, t + 0.28, 0.08, 'lowpass', 600, 0, 0.4, d); }],
['fire', 'Boule de feu', 'Magie', function (c, t, d) { sNoise(c, t, 1.3, 'lowpass', 3200, 300, 0.7, d); sTone(c, t, 65, 30, 1.1, 'sine', 0.6, d); }],
['thunder', 'Tonnerre', 'Magie', function (c, t, d) { sNoise(c, t, 0.15, 'highpass', 2500, 0, 0.6, d); sNoise(c, t + 0.05, 3.2, 'lowpass', 900, 60, 0.9, d); sTone(c, t + 0.1, 55, 28, 2.5, 'sine', 0.6, d); }],
['magic', 'Éclat magique', 'Magie', function (c, t, d) { [660, 880, 1100, 1320, 1760, 2200].forEach(function (f, i) { sTone(c, t + i * 0.07, f, f * 1.01, 0.4, 'triangle', 0.13, d); }); }],
['heal', 'Soin', 'Magie', function (c, t, d) { [523, 659, 784, 1047].forEach(function (f, i) { sTone(c, t + i * 0.12, f, f, 1.0, 'triangle', 0.14, d); }); }],
['bell', 'Cloche', 'Ambiance', function (c, t, d) { sPart(c, t, d, [440, 1100, 1870, 2760], [0.3, 0.15, 0.1, 0.06], 2.8, 'sine'); }],
['gong', 'Gong', 'Ambiance', function (c, t, d) { sPart(c, t, d, [110, 170, 230, 310, 450], [0.2, 0.16, 0.12, 0.1, 0.07], 3.5, 'sine'); sNoise(c, t, 0.4, 'bandpass', 600, 200, 0.2, d); }],
['horn', 'Cor d\'alarme', 'Ambiance', function (c, t, d) { sTone(c, t, 220, 220, 0.55, 'sawtooth', 0.14, d); sTone(c, t + 0.65, 330, 330, 0.9, 'sawtooth', 0.14, d); }],
['wind', 'Vent', 'Ambiance', function (c, t, d) { sNoise(c, t, 3.2, 'bandpass', 300, 800, 0.35, d, 1.2); }],
['growl', 'Grognement', 'Créatures', function (c, t, d) { sTone(c, t, 75, 48, 1.2, 'sawtooth', 0.3, d); sTone(c, t, 80, 52, 1.2, 'square', 0.12, d); sNoise(c, t, 1.2, 'bandpass', 220, 140, 0.25, d, 2); }],
['howl', 'Hurlement', 'Créatures', function (c, t, d) { sTone(c, t, 350, 720, 0.9, 'sine', 0.3, d); sTone(c, t + 0.85, 720, 440, 1.1, 'sine', 0.3, d); sTone(c, t, 352, 722, 0.9, 'triangle', 0.1, d); }],
['coins', 'Pièces d\'or', 'Divers', function (c, t, d) { [0, 0.07, 0.15, 0.24, 0.31].forEach(function (x, i) { sTone(c, t + x, 4200 + i * 300, 4200 + i * 300, 0.16, 'sine', 0.2, d); sTone(c, t + x, 6300 + i * 200, 6300, 0.12, 'sine', 0.1, d); }); }],
['dice', 'Dés qui roulent', 'Divers', function (c, t, d) { for (var i = 0; i < 9; i++) { var x = Math.random() * 0.7; sNoise(c, t + x, 0.03, 'bandpass', 2200 + Math.random() * 1500, 0, 0.35, d, 3); sTone(c, t + x, 800 + Math.random() * 400, 700, 0.03, 'triangle', 0.15, d); } }],
['glass', 'Verre brisé', 'Divers', function (c, t, d) { for (var i = 0; i < 7; i++) { var x = Math.random() * 0.5; sNoise(c, t + x, 0.08, 'highpass', 4000, 0, 0.35, d); sTone(c, t + x, 3000 + Math.random() * 3000, 2500, 0.2, 'sine', 0.1, d); } }],
['fanfare', 'Fanfare de réussite', 'Divers', function (c, t, d) { [[392, 0, 0.16], [523, 0.17, 0.16], [659, 0.34, 0.16], [784, 0.51, 0.8]].forEach(function (n) { sTone(c, t + n[1], n[0], n[0], n[2], 'sawtooth', 0.12, d); sTone(c, t + n[1], n[0] * 2, n[0] * 2, n[2], 'triangle', 0.06, d); }); }],
['fail', 'Échec (trombone triste)', 'Divers', function (c, t, d) { sTone(c, t, 311, 293, 0.4, 'sawtooth', 0.14, d); sTone(c, t + 0.4, 277, 261, 0.4, 'sawtooth', 0.14, d); sTone(c, t + 0.8, 247, 185, 1.0, 'sawtooth', 0.14, d); }],
['death', 'Moment dramatique', 'Divers', function (c, t, d) { sTone(c, t, 220, 30, 2.2, 'sine', 0.6, d); sNoise(c, t, 1.8, 'lowpass', 500, 50, 0.5, d); }]
];
function sndFx(k) {
var c = sndCtx(); if (!c || !snd.on) return;
var def = SFX.filter(function (x) { return x[0] === k; })[0]; if (!def) return;
var fvol = snd.st && typeof snd.st.fvol === 'number' ? snd.st.fvol : 0.8;
var gm = c.createGain(); gm.gain.value = snd.muted ? 0 : Math.max(0, Math.min(1, snd.fv * fvol)); gm.connect(c.destination);
try { def[3](c, c.currentTime + 0.02, gm); } catch (e) { /* ignoré */ }
}
function snow() { return Date.now() + snd.skew; }
function sndAt() { return snow() + (role() === 'joueur' ? 0 : snd.lead); }
function sndEff(m) {
var t = snow(), off = +m.offset || 0, sa = int(m.startedAt, 0), pa = int(m.pauseAt, 0);
if (m.playing) { if (t < sa) return { play: false, pos: off, next: sa }; return { play: true, pos: off + (t - sa) / 1000 }; }
if (pa && t < pa) return { play: true, pos: Math.max(0, off - (pa - t) / 1000), next: pa };
return { play: false, pos: off };
}
function sndEl(m) { return sndEff(m).pos; }
function sndFadeMs() { return snd.fade ? SND_FADE : 0; }
function sndGain(m) {
var f = +m.fade || 0; if (f <= 0) return 1;
var t = snow(), pa = int(m.pauseAt, 0), sa = int(m.startedAt, 0);
if (!m.playing) return pa && t < pa ? Math.max(0, Math.min(1, (pa - t) / f)) : 1;
if (!(+m.offset > 0)) return Math.max(0, Math.min(1, (t - sa) / f));
return 1;
}
function sndFading(m) {
var f = +m.fade || 0; if (f <= 0) return false;
var t = snow();
if (!m.playing) return int(m.pauseAt, 0) > t;
return !(+m.offset > 0) && t < int(m.startedAt, 0) + f;
}
function sndPause(stop, fade) {
var m = (snd.st || {}).music || {}; if (!m.aid) return;
var at = sndAt(), e = sndEff(m), off, d = sndDur(m), f = fade && e.play && m.playing ? sndFadeMs() : 0;
if (stop && (!e.play || (!m.playing && int(m.pauseAt, 0) > snow()))) { clearTimeout(snd.stopTm); sndWrite({ music: { aid: '', name: '', playing: false } }); return; }
var atF = at + f; off = e.play ? e.pos + (atF - snow()) / 1000 : e.pos;
if (m.loop && d > 0) off = off % d;
var nm = Object.assign({}, m, { playing: false, offset: off, pauseAt: atF }); if (f) nm.fade = f; else delete nm.fade;
sndWrite({ music: nm });
if (stop) { clearTimeout(snd.stopTm); snd.stopTm = setTimeout(function () { var cm = (snd.st || {}).music || {}; if (cm.aid === m.aid && !cm.playing && cm.pauseAt === atF) sndWrite({ music: { aid: '', name: '', playing: false } }); }, Math.max(0, atF - snow()) + 150); }
}
/* Changement de morceau : l'ancien s'éteint en fondu, puis le nouveau entre en fondu (go reçoit la durée d'entrée, 0 = sans fondu). */
function sndSwitch(go) {
var m = (snd.st || {}).music || {}, f = sndFadeMs(), e = m.aid ? sndEff(m) : null;
if (snd.chgTm) { clearTimeout(snd.chgTm); snd.chgTm = 0; snd.chgGo = go; snd.chgTm = setTimeout(function () { snd.chgTm = 0; snd.chgGo(f); }, Math.max(0, snd.chgAt - Date.now())); return; }
if (!f) { go(0); return; }
if (m.aid && m.playing && e && e.play) {
sndPause(false, true); snd.chgGo = go; snd.chgAt = Date.now() + f + 40;
snd.chgTm = setTimeout(function () { snd.chgTm = 0; snd.chgGo(f); }, f + 40);
return;
}
go(f);
}
function sndCancelSwitch() { if (snd.chgTm) { clearTimeout(snd.chgTm); snd.chgTm = 0; } }
function fmtT(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
function sndDur(m) { var a = snd.au; if (a && snd.cur === (window.TYL_BLOB || '/_blob/') + m.aid && isFinite(a.duration) && a.duration > 0) return a.duration; return +m.dur || 0; }
function sndProg(ro) { return '<div class="sndprog" data-prog><span data-pt>0:00</span><input type="range" min="0" max="1000" value="0" data-sndseek' + (ro ? ' data-ro="1" disabled' : ' disabled') + ' aria-label="Position dans la musique"><span data-pd>--:--</span></div>'; }
function sndSeek(t) {
var m = (snd.st || {}).music || {}; if (!m.aid || role() === 'joueur') return;
var dur = sndDur(m); if (dur > 0 && !m.loop && t > dur - 1) t = Math.max(0, dur - 1);
if (!snd.on) sndJoin();
sndWrite({ music: Object.assign({}, m, { offset: Math.max(0, t), startedAt: snow(), pauseAt: 0 }) });
}
function sndTick() {
var els = document.querySelectorAll('[data-prog]'); if (!els.length) return;
var m = (snd.st || {}).music || {}, has = !!m.aid, dur = has ? sndDur(m) : 0, pos = has ? sndEl(m) : 0;
if (dur > 0) { if (m.loop) pos = pos % dur; else pos = Math.min(pos, dur); }
Array.prototype.forEach.call(els, function (el) {
var r = el.querySelector('input'), pt = el.querySelector('[data-pt]'), pd = el.querySelector('[data-pd]');
if (snd.seeking && r === snd.seekEl) { pt.textContent = fmtT(r.value / 1000 * dur); return; }
pt.textContent = has ? fmtT(pos) : '0:00'; pd.textContent = dur > 0 ? fmtT(dur) : '--:--';
if (r) { r.value = dur > 0 ? Math.round(pos / dur * 1000) : 0; if (!r.hasAttribute('data-ro')) r.disabled = !(has && dur > 0); }
});
}
function sndApply() {
if (!snd.on || !snd.au) return;
var st = snd.st || {}, m = st.music, a = snd.au;
if (!m || !m.aid) { try { a.pause(); } catch (e) { /* ignoré */ } return; }
var src = (window.TYL_BLOB || '/_blob/') + m.aid, tr = snd.tracks.filter(function (x) { return x.aid === m.aid; })[0] || {}, enc = m.enc || tr.enc || '';
if (snd.cur !== src) {
var real = src;
if (enc === 'b64') { var rs = snd.res[m.aid]; if (!rs) { try { a.pause(); } catch (e) { /* ignoré */ } sndLoadB64(m.aid, m.mt || tr.mt); return; } real = rs.url; }
a.src = real; snd.cur = src; try { a.load(); } catch (e) { /* ignoré */ }
}
a.loop = !!m.loop;
var gn = sndGain(m);
a.volume = snd.muted ? 0 : Math.max(0, Math.min(1, snd.mv * (typeof m.vol === 'number' ? m.vol : 0.8) * gn));
clearTimeout(snd.ft); if (sndFading(m)) snd.ft = setTimeout(sndApply, 80);
var e = sndEff(m), el = e.pos, dur = a.duration;
clearTimeout(snd.tm); if (e.next) snd.tm = setTimeout(sndApply, Math.max(10, e.next - snow() + 8));
var over = false;
if (isFinite(dur) && dur > 0) { if (m.loop) el = el % dur; else if (el >= dur) over = true; }
if (e.play && !over) {
if (a.readyState > 0 && Math.abs(a.currentTime - el) > 0.35) { try { a.currentTime = el; } catch (x) { /* ignoré */ } }
if (a.paused) { var p = a.play(); if (p && p.catch) p.catch(function () { snd.msg = 'Le navigateur bloque le son : touche « Activer le son ».'; snd.on = false; renderSnd(); }); }
} else {
try { a.pause(); } catch (x) { /* ignoré */ }
if (!over && a.readyState > 0 && Math.abs(a.currentTime - el) > 0.05) { try { a.currentTime = el; } catch (x) { /* ignoré */ } }
}
}
function sndLoadB64(aid, mt) {
if (snd.loading[aid] || snd.res[aid]) return;
if (snd.fail[aid] && Date.now() - snd.fail[aid] < 10000) return;
snd.loading[aid] = 1;
fetch((window.TYL_BLOB || '/_blob/') + aid).then(function (r) { if (!r.ok) throw new Error('http'); return r.text(); }).then(function (t) {
t = t.replace(/\s+/g, '');
var bin = atob(t), n = bin.length, u = new Uint8Array(n), i;
for (i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
var bl = new Blob([u], { type: mt || 'audio/mpeg' });
snd.res[aid] = { url: URL.createObjectURL(bl), blob: bl, mt: mt || 'audio/mpeg' };
delete snd.loading[aid]; sndApply(); sndPump();
}).catch(function (er) { delete snd.loading[aid]; snd.fail[aid] = Date.now(); snd.msg = 'Impossible de charger la musique (' + String((er && er.message) || er || 'erreur').slice(0, 80) + ').'; snd.sig = ''; renderSnd(); sndPump(); });
}
function sndPump() {
if (snd.pq) return;
var budget = 60 * 1048576, used = 0, next = null;
snd.tracks.forEach(function (t) { if (t.enc !== 'b64' || !t.aid) return; if (snd.res[t.aid]) { used += +t.size || 0; return; } if (!next && !snd.loading[t.aid] && !snd.fail[t.aid]) next = t; });
if (!next || used + (+next.size || 0) > budget) return;
if (Object.keys(snd.loading).length) return;
snd.pq = true; sndLoadB64(next.aid, next.mt); snd.pq = false;
}
function sndPing() {
if (role() !== 'joueur' || !snd.syncCol || !myViewer()) return;
var t0 = Date.now(); snd.pend = t0;
try { var p = snd.syncCol.doc('q_' + myViewer()).set({ t0: t0 }); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (e) { /* ignoré */ }
}
function sndSyncInit() {
if (snd.syncOn || role() !== 'joueur' || !snd.syncCol || !myViewer()) return;
snd.syncOn = true;
try {
snd.syncCol.doc('r_' + myViewer()).onSnapshot(function (sn) {
var d = sn && sn.exists ? sn.data() : null, t2 = Date.now();
if (!d || !snd.pend || d.t0 !== snd.pend) return;
snd.pend = 0;
var rtt = t2 - d.t0; if (rtt < 0 || rtt > 10000) return;
snd.samples.push({ rtt: rtt, th: d.t1 - (d.t0 + t2) / 2 }); if (snd.samples.length > 6) snd.samples.shift();
var best = snd.samples.reduce(function (a, b) { return b.rtt < a.rtt ? b : a; });
snd.skew = Math.round(best.th); sndApply();
}, function () { /* ignoré */ });
} catch (e) { /* ignoré */ }
sndPing(); setTimeout(sndPing, 2500); setTimeout(sndPing, 7000); setInterval(sndPing, 60000);
}
function sndSyncMj(sn) {
if (role() === 'joueur' || !mayProcess() || !snd.syncCol) return;
sn.docs.forEach(function (ds) {
var id = ds.id, d = ds.data() || {};
if (id.indexOf('q_') !== 0 || !d.t0 || snd.ans[id] === d.t0) return;
snd.ans[id] = d.t0;
try { var p = snd.syncCol.doc('r_' + id.slice(2)).set({ t0: d.t0, t1: Date.now() }); if (p && p.catch) p.catch(function () { /* ignoré */ }); } catch (e) { /* ignoré */ }
});
}
function sndJoin() {
var c = sndCtx(); if (c && c.state === 'suspended') { try { c.resume(); } catch (e) { /* ignoré */ } }
if (!snd.au) { snd.au = new Audio(); snd.au.preload = 'auto'; snd.au.addEventListener('error', function () { var aid = String(snd.cur || '').slice(7), r = snd.res[aid]; if (r && r.url.indexOf('blob:') === 0 && r.blob) { var fr = new FileReader(); fr.onload = function () { r.url = String(fr.result); snd.cur = ''; sndApply(); }; fr.readAsDataURL(r.blob); } }); snd.au.addEventListener('loadedmetadata', function () { if (role() !== 'joueur') { var mm = (snd.st || {}).music; if (mm && mm.aid && !mm.dur && isFinite(snd.au.duration) && snd.au.duration > 0) { sndWrite({ music: Object.assign({}, mm, { dur: Math.round(snd.au.duration) }) }); return; } } sndApply(); }); snd.au.addEventListener('ended', function () { if (role() === 'joueur') return; var m = (snd.st || {}).music || {}; if (m.pl && m.playing) sndAdvance(1, true); }); }
snd.on = true; snd.msg = ''; sndSyncInit(); sndApply(); sndPump(); renderSnd();
}
function sndOnState(d) {
var prev = snd.st; snd.st = d || {};
var fx = snd.st.fx;
if (fx && fx.seq !== snd.lastFx) {
var first = snd.lastFx === null; snd.lastFx = fx.seq;
if (!first && snow() - int(fx.at, 0) < 6000) sndFx(fx.k);
} else if (!fx && snd.lastFx === null) snd.lastFx = 0;
sndApply(); renderSnd();
}
function sndWrite(patch) {
var cur = snd.st || {}, nx = Object.assign({}, cur);
if (patch.music) nx.music = patch.music;
if (patch.fx) nx.fx = patch.fx;
if (typeof patch.fvol === 'number') nx.fvol = patch.fvol;
snd.st = nx;
if (patch.fx) snd.lastFx = patch.fx.seq;
sndApply();
if (snd.docRef) { try { var p = snd.docRef.set(nx); if (p && p.catch) p.catch(function () { snd.msg = 'Envoi impossible, réessaie.'; renderSnd(); }); } catch (e) { /* ignoré */ } }
renderSnd();
}
function sndFile(file) {
if (!file) return;
if (!snd.assets) { snd.msg = 'Stockage indisponible : recharge la page (ou ouvre-la avec le compte propriétaire).'; renderSnd(); return; }
var ext = (file.name.match(/\.([a-z0-9]+)$/i) || [0, ''])[1].toLowerCase();
var types = { mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm', weba: 'audio/webm', aac: 'audio/aac', flac: 'audio/flac' };
var mt = types[ext] || (/^audio\//.test(file.type) ? file.type : '');
if (!mt) { snd.msg = 'Format .' + (ext || '?') + ' non reconnu : choisis un fichier audio (mp3, m4a, wav, ogg, flac…).'; renderSnd(); return; }
if (file.size > 14.5 * 1024 * 1024) { snd.msg = 'Fichier trop lourd (' + (file.size / 1048576).toFixed(1).replace('.', ',') + ' Mo, max 14 Mo). Un mp3 de 5 minutes fait environ 5 Mo : réduis le débit ou raccourcis.'; renderSnd(); return; }
var name = file.name.replace(/\.[^.]+$/, '');
snd.busy = true; snd.msg = 'Lecture de « ' + name + ' »…'; renderSnd();
function fail(t) { snd.busy = false; snd.msg = t; renderSnd(); }
var probeUrl = URL.createObjectURL(new Blob([file], { type: mt })), pa = new Audio(), done = false;
pa.preload = 'metadata';
pa.addEventListener('error', function () { if (done) return; done = true; URL.revokeObjectURL(probeUrl); fail('Ce navigateur ne sait pas lire ce fichier (.' + ext + '). Essaie un mp3, un m4a ou un wav.'); });
pa.addEventListener('loadedmetadata', function () {
if (done) return; done = true;
var dur = isFinite(pa.duration) ? Math.round(pa.duration) : 0; URL.revokeObjectURL(probeUrl);
var fr = new FileReader();
fr.onerror = function () { fail('Lecture du fichier impossible.'); };
fr.onload = function () {
var b64 = String(fr.result).split(',')[1] || '';
snd.msg = 'Envoi de « ' + name + ' »…'; renderSnd();
var tries = ['text/plain', 'text/csv', 'text/markdown'];
(function attempt(i) {
var p;
try { p = snd.assets.upload(new Blob([b64], { type: tries[i] })); } catch (e) { p = Promise.reject(e); }
p.then(function (r) {
snd.busy = false; snd.msg = '';
var rb = new Blob([file], { type: mt }); snd.res[r.id] = { url: URL.createObjectURL(rb), blob: rb, mt: mt };
if (snd.tkCol) snd.tkCol.doc(uid()).set({ name: name, aid: r.id, size: file.size, cat: 'Musique', at: Date.now(), ct: tries[i], enc: 'b64', mt: mt, dur: dur });
else snd.msg = 'Fichier envoyé mais la liste partagée est indisponible.';
snd.sig = ''; renderSnd();
}).catch(function (e) {
var code = e && e.code, det = (code || 'erreur') + (e && e.message ? ' : ' + String(e.message).slice(0, 140) : '');
if (i + 1 < tries.length && (code === 'unsupported_type' || code === 'invalid_request')) { attempt(i + 1); return; }
fail('Import refusé (' + det + '). Envoie-moi le fichier dans le chat : je l\'ajoute pour toi.');
});
})(0);
};
fr.readAsDataURL(file);
});
pa.src = probeUrl;
setTimeout(function () { if (!done) { done = true; URL.revokeObjectURL(probeUrl); fail('Le navigateur n\'arrive pas à lire ce fichier.'); } }, 15000);
}
function plTracks(pl) { return (pl && pl.tids || []).map(function (id) { return snd.tracks.filter(function (t) { return t.id === id; })[0]; }).filter(Boolean); }
function plPlay(pl, idx, nolead, fadeIn) {
var list = plTracks(pl), t = list[idx], m = (snd.st || {}).music || {};
if (!t) { snd.msg = 'Cette playlist est vide.'; snd.sig = ''; renderSnd(); return; }
var nm = { aid: t.aid, name: t.name, enc: t.enc || '', mt: t.mt || '', dur: +t.dur || 0, loop: false, playing: true, startedAt: nolead ? snow() : sndAt(), pauseAt: 0, offset: 0, vol: typeof m.vol === 'number' ? m.vol : 0.8, pl: pl.id, idx: idx };
if (fadeIn) nm.fade = fadeIn;
sndWrite({ music: nm });
}
function trackPlay(t, fadeIn) {
var m = (snd.st || {}).music || {};
var nm = { aid: t.aid, name: t.name, enc: t.enc || '', mt: t.mt || '', dur: +t.dur || 0, loop: m.loop !== false, playing: true, startedAt: sndAt(), pauseAt: 0, offset: 0, vol: typeof m.vol === 'number' ? m.vol : 0.8 };
if (fadeIn) nm.fade = fadeIn;
sndWrite({ music: nm });
}
function sndAdvance(dir, auto) {
var m = (snd.st || {}).music || {}, pl = snd.pls.filter(function (x) { return x.id === m.pl; })[0];
if (!pl) {
var ti = -1, n0 = snd.tracks.length; snd.tracks.forEach(function (t, i) { if (t.aid === m.aid) ti = i; });
if (!m.aid || n0 < 2 || ti < 0) return;
var nt = snd.tracks[(ti + dir + n0) % n0]; sndSwitch(function (f) { trackPlay(nt, f); }); return;
}
var n = plTracks(pl).length; if (!n) return;
var idx = int(m.idx, 0) + dir;
if (pl.shuf && n > 1) { do { idx = Math.floor(Math.random() * n); } while (idx === int(m.idx, 0)); }
else if (idx >= n) { if (pl.loop || !auto) idx = 0; else { sndWrite({ music: { aid: '', name: '', playing: false } }); return; } }
else if (idx < 0) idx = n - 1;
if (auto) plPlay(pl, idx, true); else sndSwitch(function (f) { plPlay(pl, idx, false, f); });
}
function sndPlNow(m) {
if (!m.pl) return '';
var pl = snd.pls.filter(function (x) { return x.id === m.pl; })[0]; if (!pl) return '';
var list = plTracks(pl), idx = int(m.idx, 0);
return '<div class="sndplnow"><b>Playlist « ' + esc(pl.name) + ' » · morceau ' + (idx + 1) + ' / ' + list.length + '</b><ol class="sndtracks">' + list.map(function (t, i) { return '<li' + (i === idx ? ' class="cur"' : '') + '><span>' + (i + 1) + '. ' + esc(t.name) + (i === idx ? ' ▶' : '') + '</span>' + sndBtn(i === idx ? 'Relancer' : '▶ Lancer', 'plgo', String(i), i === idx ? 'primary' : '') + '</li>'; }).join('') + '</ol></div>';
}
function renderSndPe() {
var el = $('sndPe'); if (!el) return;
var f = snd.pe;
if (!f || role() === 'joueur') { el.innerHTML = ''; return; }
var avail = snd.tracks.filter(function (t) { return f.tids.indexOf(t.id) < 0; });
el.innerHTML = '<div class="pnform"><label class="wzf">Nom de la playlist<input type="text" id="sndPn" value="' + esc(f.name) + '" placeholder="Ex. : Taverne du soir"></label>' +
'<ol class="sndtracks">' + (f.tids.length ? f.tids.map(function (id, i) { var t = snd.tracks.filter(function (x) { return x.id === id; })[0]; return '<li><span>' + (i + 1) + '. ' + esc(t ? t.name : '(morceau supprimé)') + '</span>' + sndBtn('↑', 'plup', String(i), '', i === 0) + sndBtn('↓', 'pldn', String(i), '', i === f.tids.length - 1) + sndBtn('✕', 'plrm', String(i)) + '</li>'; }).join('') : '<li class="hint">Aucun morceau pour l\'instant.</li>') + '</ol>' +
(avail.length ? '<div class="sndrow"><select id="sndPa" aria-label="Morceau à ajouter">' + avail.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>'; }).join('') + '</select>' + sndBtn('+ Ajouter', 'pladd') + '</div>' : (snd.tracks.length ? '' : '<p class="hint">Importe d\'abord des musiques.</p>')) +
'<div class="sndrow">' + sndBtn(f.loop ? '🔁 Boucler : oui' : '🔁 Boucler : non', 'plloop') + sndBtn(f.shuf ? '🔀 Aléatoire : oui' : '🔀 Aléatoire : non', 'plshuf') + '</div>' +
'<div class="btnrow">' + sndBtn('Enregistrer', 'plsave', undefined, 'primary') + sndBtn('Annuler', 'plcancel') + '</div></div>';
}
function plSave() {
var f = snd.pe; if (!f) return;
f.name = ($('sndPn') || {}).value || f.name;
if (!f.name.trim()) { snd.msg = 'Donne un nom à la playlist.'; snd.sig = ''; renderSnd(); return; }
var id = f.id || uid(), d = { name: f.name.trim(), tids: f.tids.slice(), loop: !!f.loop, shuf: !!f.shuf, upd: Date.now() };
var rec = Object.assign({ id: id }, d), found = false;
snd.pls = snd.pls.map(function (x) { if (x.id === id) { found = true; return rec; } return x; }); if (!found) snd.pls.push(rec);
if (snd.plCol) { try { var pr = snd.plCol.doc(id).set(d); if (pr && pr.catch) pr.catch(function () { snd.msg = 'Playlist non enregistrée, réessaie.'; snd.sig = ''; renderSnd(); }); } catch (e) { /* ignoré */ } }
snd.pe = null; snd.msg = ''; renderSndPe(); snd.sig = ''; renderSnd();
}
function sndPlAct(a, v) {
var f = snd.pe, i = int(v, -1), pl = snd.pls.filter(function (x) { return x.id === v; })[0];
if (a === 'plnew') { snd.pe = { id: '', name: '', tids: [], loop: true, shuf: false }; renderSndPe(); }
else if (a === 'pledit') { if (pl) { snd.pe = { id: pl.id, name: pl.name, tids: (pl.tids || []).slice(), loop: !!pl.loop, shuf: !!pl.shuf }; renderSndPe(); } }
else if (a === 'plcancel') { snd.pe = null; renderSndPe(); }
else if (a === 'plsave') plSave();
else if (f && a === 'pladd') { var sel = $('sndPa'); if (sel && sel.value) { f.name = ($('sndPn') || {}).value || f.name; f.tids.push(sel.value); renderSndPe(); } }
else if (f && (a === 'plup' || a === 'pldn' || a === 'plrm')) { f.name = ($('sndPn') || {}).value || f.name; if (a === 'plrm') f.tids.splice(i, 1); else { var j = a === 'plup' ? i - 1 : i + 1; if (j >= 0 && j < f.tids.length) { var tmp = f.tids[i]; f.tids[i] = f.tids[j]; f.tids[j] = tmp; } } renderSndPe(); }
else if (f && a === 'plloop') { f.name = ($('sndPn') || {}).value || f.name; f.loop = !f.loop; renderSndPe(); }
else if (f && a === 'plshuf') { f.name = ($('sndPn') || {}).value || f.name; f.shuf = !f.shuf; renderSndPe(); }
else if (a === 'plplay') { if (pl) { var i0 = pl.shuf ? Math.floor(Math.random() * Math.max(1, plTracks(pl).length)) : 0; sndSwitch(function (f) { plPlay(pl, i0, false, f); }); } }
else if (a === 'pldel') { if (!confirmed('pldel:' + v)) return; if (snd.plCol) { try { snd.plCol.doc(v).delete(); } catch (e) { /* ignoré */ } } snd.pls = snd.pls.filter(function (x) { return x.id !== v; }); snd.sig = ''; renderSnd(); }
else if (a === 'plgo') { var cm = (snd.st || {}).music || {}, pp = snd.pls.filter(function (x) { return x.id === cm.pl; })[0]; if (pp && i >= 0) sndSwitch(function (f) { plPlay(pp, i, false, f); }); }
else if (a === 'next') sndAdvance(1, false);
else if (a === 'prev') sndAdvance(-1, false);
}
function pvSndOpen(on) {
var pop = $('pvSndPop'); if (!pop) return;
pop.classList.toggle('open', on);
['pvSndBtn', 'pvSndTop'].forEach(function (id) { var e = $(id); if (e) e.setAttribute('aria-expanded', String(on)); });
if (on) { var mn = $('pvMenu'); if (mn) mn.open = false; }
}
function sndAct(a, v) {
var st = snd.st || {}, m = st.music || {};
if (a === 'join') { sndJoin(); return; }
if (role() !== 'joueur' && (a === 'fav' || a === 'tab' || a === 'lib' || a === 'fade' || a === 'xcat' || a === 'mflt')) { sndUiAct(a, v); return; }
if (a === 'open' && role() === 'joueur') { pvSndOpen(true); return; }
if (a === 'open') { try { $('tabCombat').click(); var pn = $('sndPanel'); if (pn) { pn.open = true; pn.scrollIntoView({ block: 'start' }); } } catch (e) { /* ignoré */ } return; }
if (/^(pl(?!ay$)|next$|prev$)/.test(a)) { if (role() !== 'joueur') { if (!snd.on) sndJoin(); sndPlAct(a, v); } return; }
if (a === 'mute') { snd.muted = !snd.muted; sndApply(); renderSnd(); return; }
if (role() === 'joueur' && a !== 'x') return;
if (!snd.on) sndJoin();
if (a === 'fx') { sndFx(v); sndWrite({ fx: { k: v, seq: Date.now() + Math.random(), at: snow() } }); }
else if (a === 'play') { var t = snd.tracks.filter(function (x) { return x.id === v; })[0]; if (t) sndSwitch(function (f) { trackPlay(t, f); }); }
else if (a === 'pause') { sndCancelSwitch(); sndPause(false); }
else if (a === 'resume') { if (m.aid) sndWrite({ music: Object.assign({}, m, { playing: true, startedAt: sndAt(), pauseAt: 0 }) }); }
else if (a === 'seek') { if (m.aid) sndSeek(sndEl(m) + (+v || 0)); }
else if (a === 'stop') { sndCancelSwitch(); if (m.aid) sndPause(true, true); }
else if (a === 'loop') { if (m.aid) sndWrite({ music: Object.assign({}, m, { loop: !m.loop, startedAt: snow(), pauseAt: 0, offset: sndEl(m) }) }); }
else if (a === 'tdel') { if (!confirmed('tdel:' + v)) return; if (snd.tkCol) { try { snd.tkCol.doc(v).delete(); } catch (e) { /* ignoré */ } } snd.tracks = snd.tracks.filter(function (x) { return x.id !== v; }); renderSnd(); }
}
function sndBtn(l, a, v, cls, dis) { return '<button type="button" class="btn sm ' + (cls || '') + '" data-snd="' + a + '"' + (v !== undefined ? ' data-v="' + esc(v) + '"' : '') + (dis ? ' disabled' : '') + '>' + l + '</button>'; }
/* ---- Lot 3 son : carte « En cours », onglets, favoris, bibliothèque repliée ---- */
function sndIcon(n) {
var x = String(n || '').toLowerCase(), r = [[/tavern|auberge|bar\b|festin/, '🍺'], [/combat|bataille|guerre|boss|duel/, '⚔'], [/for[êe]t|bois|nature/, '🌲'], [/march[ée]|ville|bourg|village/, '🏪'], [/donjon|cave|crypte|grotte|souterrain/, '🗝'], [/mer\b|port|navire|bateau|oc[ée]an/, '⛵'], [/magie|myst|temple|sanctuaire/, '✨'], [/nuit|lune|veill/, '🌙'], [/triste|deuil|mort|fun[èe]bre/, '🕯']], i;
for (i = 0; i < r.length; i++) if (r[i][0].test(x)) return r[i][1];
return '🎵';
}
function sndFavHas(k) { return snd.fav.indexOf(k) >= 0; }
function sndStar(k, label) {
var on = sndFavHas(k);
return '<button type="button" class="sndst' + (on ? ' on' : '') + '" data-snd="fav" data-v="' + esc(k) + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + esc((on ? 'Retirer des favoris : ' : 'Ajouter aux favoris : ') + label) + '">' + (on ? '★' : '☆') + '</button>';
}
function sndFocusKey(root) {
var a = document.activeElement; if (!a || !root || !root.contains(a) || a === root) return null;
var pn = a.closest ? a.closest('[role=tabpanel]') : null;
return { id: a.id || '', sn: a.getAttribute('data-snd') || '', v: a.getAttribute('data-v') || '', pn: pn ? pn.id : '' };
}
function sndFocusBack(root, k) {
if (!k) return;
var e = null;
if (k.id) e = document.getElementById(k.id);
if (!e && k.sn) { var sc = k.pn ? document.getElementById(k.pn) || root : root, q = sc.querySelectorAll('[data-snd="' + k.sn + '"]'), i; for (i = 0; i < q.length; i++) if ((q[i].getAttribute('data-v') || '') === k.v) { e = q[i]; break; } }
if (e && e.focus && !e.disabled) { try { e.focus(); } catch (x) { /* ignoré */ } }
}
function sndTrackRows() {
var q = String(snd.q || '').toLowerCase().trim(), m = (snd.st || {}).music || {}, inPl = {};
snd.pls.forEach(function (p) { (p.tids || []).forEach(function (id) { inPl[id] = 1; }); });
var list = snd.tracks.filter(function (t) { if (q && String(t.name).toLowerCase().indexOf(q) < 0) return false; if (snd.mf === 'fav') return sndFavHas('m:' + t.id); if (snd.mf === 'pl') return !!inPl[t.id]; return true; });
if (!list.length) return '<li class="sndrw empty"><span class="n">' + (snd.tracks.length ? 'Aucune musique ne correspond.' : 'Aucune musique importée : ouvre « Gérer la bibliothèque ».') + '</span></li>';
return list.map(function (t) { var cur = m.aid === t.aid;
return '<li class="sndrw' + (cur ? ' cur' : '') + '">' + sndStar('m:' + t.id, t.name) + '<span class="n">' + esc(t.name) + '<span class="d">' + (+t.dur > 0 ? fmtT(+t.dur) : '') + (cur ? ' · en cours' : '') + '</span></span><button type="button" class="sndgo" data-snd="play" data-v="' + esc(t.id) + '" aria-label="' + esc('Lancer : ' + t.name) + '">▶</button></li>'; }).join('');
}
function sndCardHtml(m, st) {
var has = !!m.aid, pl = m.pl ? snd.pls.filter(function (x) { return x.id === m.pl; })[0] : null, n = pl ? plTracks(pl).length : 0, canNav = has && (!!pl || snd.tracks.length > 1);
var sub = has ? (pl ? 'Playlist « ' + esc(pl.name) + ' » · morceau ' + (int(m.idx, 0) + 1) + ' / ' + n : 'Morceau seul') + ' · les joueuses l\'entendent' : 'Rien en cours';
var h = '<div class="sndcard' + (has && m.playing ? ' on' : '') + '" id="sndNow" role="group" aria-label="En cours">';
h += '<div class="sndch"><span class="eq' + (has && m.playing ? ' on' : '') + '" aria-hidden="true"><i></i><i></i><i></i></span><b class="sndtitle">' + (has ? esc(m.name || 'Musique') + (m.playing ? '' : ' (en pause)') : 'Rien en cours') + '</b></div><div class="sndsub">' + sub + '</div>';
h += '<div class="sndctl">' + sndBtn('⏮', 'prev', undefined, 'sndrnd', !canNav).replace('<button ', '<button aria-label="Morceau précédent" ') +
(m.playing ? sndBtn('⏸', 'pause', undefined, 'sndbig').replace('<button ', '<button aria-label="Pause" ') : sndBtn('▶', 'resume', undefined, 'sndbig', !has).replace('<button ', '<button aria-label="Lecture" ')) +
sndBtn('⏭', 'next', undefined, 'sndrnd', !canNav).replace('<button ', '<button aria-label="Morceau suivant" ') +
sndBtn('⏹', 'stop', undefined, 'sndrnd', !has).replace('<button ', '<button aria-label="Arrêter la musique (en fondu)" ') + '</div>';
h += '<div class="sndctl2">' + (has && !pl ? '<button type="button" class="btn sndtog" data-snd="loop" aria-pressed="' + (m.loop ? 'true' : 'false') + '">🔁 Boucle : ' + (m.loop ? 'oui' : 'non') + '</button>' : '') +
'<button type="button" class="btn sndtog" data-snd="fade" aria-pressed="' + (snd.fade ? 'true' : 'false') + '">🌫 Fondu : ' + (snd.fade ? 'oui' : 'non') + '</button></div>';
h += sndProg(false) + (has ? '<div class="sndseekbtns">' + sndBtn('⏪ 15 s', 'seek', '-15') + sndBtn('15 s ⏩', 'seek', '15') + '</div>' : '');
h += '<div class="sndvols"><label>Musique (joueuses) <input type="range" min="0" max="100" value="' + Math.round((typeof m.vol === 'number' ? m.vol : 0.8) * 100) + '" data-sndv="mjm"></label><label>Effets (joueuses) <input type="range" min="0" max="100" value="' + Math.round((typeof st.fvol === 'number' ? st.fvol : 0.8) * 100) + '" data-sndv="mjf"></label></div>';
h += '<div class="sndmine"><span>Mon écoute : ' + (snd.on ? (snd.muted ? 'coupée' : 'active') : 'pas activée') + '</span>' + (snd.on ? sndBtn(snd.muted ? '🔇 Son coupé' : '🔊 Couper', 'mute', undefined, snd.muted ? 'armed' : '') : sndBtn('🔊 Activer mon son', 'join', undefined, 'primary')) + '</div>';
if (snd.msg) h += '<p class="hint err">' + esc(snd.msg) + '</p>';
return h + '</div>';
}
function sndTabsHtml(m, st) {
var cats = []; SFX.forEach(function (x) { if (cats.indexOf(x[2]) < 0) cats.push(x[2]); });
var names = { scenes: 'Scènes', musiques: 'Musiques', effets: 'Effets' };
var h = '<div class="sndtabs" role="tablist" aria-label="Contenu du son">' + SND_TABS.map(function (k) { var on = snd.tab === k;
return '<button type="button" role="tab" id="sndTab-' + k + '" aria-selected="' + (on ? 'true' : 'false') + '" aria-controls="sndPan-' + k + '" tabindex="' + (on ? '0' : '-1') + '" data-snd="tab" data-v="' + k + '">' + names[k] + '</button>'; }).join('') + '</div>';
/* Scènes : playlists en tuiles, silence, favoris */
var tiles = snd.pls.map(function (pl) { var cur = m.pl === pl.id, n = plTracks(pl).length;
return '<button type="button" class="sndtile' + (cur ? ' cur' : '') + '" data-snd="plplay" data-v="' + esc(pl.id) + '"' + (cur ? ' aria-current="true"' : '') + '><span class="ic" aria-hidden="true">' + sndIcon(pl.name) + '</span><span class="nm">' + esc(pl.name) + '</span><span class="sb">' + n + ' morceau' + (n > 1 ? 'x' : '') + (pl.loop ? ' · boucle' : '') + (pl.shuf ? ' · aléatoire' : '') + '</span></button>'; }).join('');
tiles += '<button type="button" class="sndtile sil" data-snd="stop"' + (m.aid ? '' : ' disabled') + '><span class="ic" aria-hidden="true">🤫</span><span class="nm">Silence</span><span class="sb">' + (snd.fade ? 'en fondu' : 'arrêt net') + '</span></button>';
var favs = snd.fav.map(function (k) {
if (k.indexOf('m:') === 0) { var t = snd.tracks.filter(function (x) { return x.id === k.slice(2); })[0]; return t ? '<button type="button" class="sndfx mus' + (m.aid === t.aid ? ' cur' : '') + '" data-snd="play" data-v="' + esc(t.id) + '"><span aria-hidden="true">♪</span> ' + esc(t.name) + '</button>' : ''; }
var d = k.indexOf('x:') === 0 ? SFX.filter(function (x) { return x[0] === k.slice(2); })[0] : null; return d ? '<button type="button" class="sndfx" data-snd="fx" data-v="' + d[0] + '"><span aria-hidden="true">✦</span> ' + esc(d[1]) + '</button>' : '';
}).join('');
var sc = '<div class="sndlbl">Scènes (une touche lance la playlist)</div><div class="sndtiles">' + tiles + '</div>' + (snd.pls.length ? '' : '<p class="sndempty">Aucune scène : crée une playlist dans « Gérer la bibliothèque ».</p>') + sndPlNow(m) +
'<div class="sndlbl">Favoris</div><div class="sndfav" id="sndFav">' + (favs ? favs : '<p class="sndempty">Touche l\'étoile ☆ d\'une musique ou d\'un effet pour l\'ajouter ici.</p>') + '</div>';
/* Musiques */
var mu = '<input type="search" id="sndQ" class="sndsearch" placeholder="Chercher une musique…" aria-label="Chercher une musique" value="' + esc(snd.q) + '">' +
'<div class="sndchips">' + [['all', 'Toutes'], ['fav', '★ Favoris'], ['pl', 'Dans une playlist']].map(function (o) { return '<button type="button" class="sndchip" data-snd="mflt" data-v="' + o[0] + '" aria-pressed="' + (snd.mf === o[0] ? 'true' : 'false') + '">' + o[1] + '</button>'; }).join('') + '</div>' +
'<ul class="sndrows" id="sndTrList">' + sndTrackRows() + '</ul>';
/* Effets */
var list = SFX.filter(function (x) { return snd.xc === 'all' || (snd.xc === 'fav' ? sndFavHas('x:' + x[0]) : x[2] === snd.xc); });
list = list.filter(function (x) { return sndFavHas('x:' + x[0]); }).concat(list.filter(function (x) { return !sndFavHas('x:' + x[0]); }));
var fxc = [['all', 'Tous'], ['fav', '★ Favoris']].concat(cats.map(function (c) { return [c, c]; }));
var ef = '<div class="sndchips">' + fxc.map(function (o) { return '<button type="button" class="sndchip" data-snd="xcat" data-v="' + esc(o[0]) + '" aria-pressed="' + (snd.xc === o[0] ? 'true' : 'false') + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>' +
'<div class="sndfxg">' + (list.length ? list.map(function (x) { return '<div class="sndfxc"><button type="button" class="sndfx" data-snd="fx" data-v="' + x[0] + '">' + esc(x[1]) + '</button>' + sndStar('x:' + x[0], x[1]) + '</div>'; }).join('') : '<p class="sndempty">Aucun effet favori : touche l\'étoile d\'un effet.</p>') + '</div>';
var pans = { scenes: sc, musiques: mu, effets: ef };
return h + SND_TABS.map(function (k) { return '<div role="tabpanel" id="sndPan-' + k + '" class="sndpan stack" aria-labelledby="sndTab-' + k + '"' + (snd.tab === k ? '' : ' hidden') + '>' + pans[k] + '</div>'; }).join('');
}
function sndLibRender(mj, m, vols, leadSel) {
var box = $('sndLibBox'); if (!box) return;
box.hidden = !mj; if (!mj) return;
var btn = $('sndLibBtn'), reg = $('sndLib'), body = $('sndLibBody');
if (btn) { btn.setAttribute('aria-expanded', snd.lib ? 'true' : 'false'); btn.textContent = (snd.lib ? '▾ ' : '▸ ') + 'Gérer la bibliothèque'; }
if (reg) reg.hidden = !snd.lib;
if (!body || !snd.lib) return;
var h = '<div class="sndlbl">Musiques</div>';
h += snd.tracks.length ? '<ul class="sndtracks">' + snd.tracks.map(function (t) { return '<li><span>' + esc(t.name) + '</span>' + sndBtn('▶ Lancer', 'play', t.id, m.aid === t.aid ? 'primary' : '') + sndBtn(armed() === 'tdel:' + t.id ? 'Confirmer ?' : 'Supprimer', 'tdel', t.id, 'danger' + (armed() === 'tdel:' + t.id ? ' armed' : '')) + '</li>'; }).join('') + '</ul>' : '<p class="hint">Aucune musique importée.</p>';
h += snd.assets ? '<label class="wzf">Ajouter une musique (mp3, m4a, wav, ogg, flac… 14 Mo max)<input type="file" id="sndFile" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac,.opus,.webm,.mp4"></label>' : '<p class="hint">Import de fichiers indisponible dans cette vue.</p>';
h += '<div class="sndlbl">Playlists</div>' + (snd.pls.length ? '<ul class="sndtracks">' + snd.pls.map(function (pl) { return '<li><span><b>' + esc(pl.name) + '</b> <span class="hint">' + plTracks(pl).length + ' morceau(x)' + (pl.loop ? ' · boucle' : '') + (pl.shuf ? ' · aléatoire' : '') + '</span></span>' + sndBtn('▶ Lancer', 'plplay', pl.id, m.pl === pl.id ? 'primary' : '') + sndBtn('Modifier', 'pledit', pl.id) + sndBtn(armed() === 'pldel:' + pl.id ? 'Confirmer ?' : 'Supprimer', 'pldel', pl.id, 'danger' + (armed() === 'pldel:' + pl.id ? ' armed' : '')) + '</li>'; }).join('') + '</ul>' : '<p class="hint">Aucune playlist.</p>') + '<div class="btnrow">' + sndBtn('+ Nouvelle playlist', 'plnew') + '</div>';
h += '<div class="sndlbl">Mon écoute et synchro</div>' + vols + leadSel;
var fk = sndFocusKey(body); body.innerHTML = h; sndFocusBack(body, fk);
}
function sndFlash(k) {
var q = '#sndBody [data-snd="fx"][data-v="' + k + '"]';
Array.prototype.forEach.call(document.querySelectorAll(q), function (e) { e.classList.add('fl'); });
setTimeout(function () { Array.prototype.forEach.call(document.querySelectorAll(q), function (e) { e.classList.remove('fl'); }); }, 1000);
}
function sndUiAct(a, v) {
if (a === 'fav') { var i = snd.fav.indexOf(v); if (i >= 0) snd.fav.splice(i, 1); else if (snd.fav.length < 200) snd.fav.push(v); sndSaveLocal(); }
else if (a === 'tab') { if (SND_TABS.indexOf(v) < 0) return; snd.tab = v; sndSaveLocal(); }
else if (a === 'lib') snd.lib = !snd.lib;
else if (a === 'fade') { snd.fade = !snd.fade; sndSaveLocal(); }
else if (a === 'xcat') snd.xc = v || 'all';
else if (a === 'mflt') snd.mf = v || 'all';
snd.sig = ''; renderSnd();
}
function renderSnd() {
var mj = role() !== 'joueur', st = snd.st || {}, m = st.music || {}, mjEl = $('sndBody'), pvEl = $('pvSnd');
var sig = JSON.stringify([mj, snd.on, snd.muted, snd.mv, snd.fv, m.aid, m.playing, m.loop, m.vol, m.pl, m.idx, snd.pls.map(function (x) { return [x.id, x.name, x.tids, x.loop, x.shuf]; }), st.fvol, m.name, !!snd.docRef, snd.tracks.map(function (x) { return [x.id, x.name, x.dur]; }), snd.msg, snd.busy, armed() && /^(tdel|pldel):/.test(String(armed())) ? armed() : '', !!snd.assets, snd.fav, snd.tab, snd.fade, snd.lib, snd.mf, snd.xc, m.fade, !!(snd.chgTm)]);
if (sig === snd.sig) return;
snd.sig = sig;
var leadSel = role() !== 'joueur' ? '<div class="sndrow"><label>Délai de synchro avec les joueuses <select id="sndLead">' + [[0, 'aucun'], [500, '0,5 s'], [1000, '1 s'], [1500, '1,5 s'], [2500, '2,5 s']].map(function (o) { return '<option value="' + o[0] + '"' + (snd.lead === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>' : '';
var vols = '<div class="sndrow"><label>Mon volume musique <input type="range" min="0" max="100" value="' + Math.round(snd.mv * 100) + '" data-sndv="mv"></label><label>Mon volume effets <input type="range" min="0" max="100" value="' + Math.round(snd.fv * 100) + '" data-sndv="fv"></label>' + sndBtn(snd.muted ? '🔇 Son coupé' : '🔊 Couper', 'mute', undefined, snd.muted ? 'armed' : '') + '</div>';
if (pvEl) {
pvEl.hidden = mj;
if (!mj) pvEl.innerHTML = snd.on ? '<div class="sndbar"><b>🎵 ' + esc(m.aid && m.playing ? (m.name || 'Musique') : m.aid ? (m.name || 'Musique') + ' (en pause)' : 'Silence') + '</b>' + (m.aid ? sndProg(true) : '') + vols + '</div>' : '<div class="sndbar">' + sndBtn('🔊 Activer le son (musique et effets du MJ)', 'join', undefined, 'primary') + (snd.msg ? '<span class="hint err">' + esc(snd.msg) + '</span>' : '') + '</div>';
}
var mini = $('sndMini');
if (mini) {
var show = mj ? !!snd.docRef : !!m.aid;
mini.hidden = !show;
mini.className = m.aid ? '' : 'idle';
if (show) {
var mvol = '<input type="range" class="smvol" min="0" max="100" value="' + Math.round(snd.mv * 100) + '" data-sndv="mv" aria-label="Mon volume de la musique">';
var mmute = '<button type="button" class="btn sm' + (snd.muted ? ' armed' : '') + '" data-snd="mute" aria-pressed="' + (snd.muted ? 'true' : 'false') + '" aria-label="' + (snd.muted ? 'Remettre mon son' : 'Couper mon son') + '">' + (snd.muted ? '🔇' : '🔊') + '</button>';
var mttl = m.aid ? esc(m.name || 'Musique') + (m.playing ? '' : ' (en pause)') : '<span class="smidle">Rien en cours</span>';
var mh = '<div class="smhead"><span class="eq' + (m.aid && m.playing ? ' on' : '') + '" aria-hidden="true"><i></i><i></i><i></i></span><b>' + mttl + '</b>' + (mj || snd.on ? mmute : '') + sndBtn('🎵 Son', 'open') + '</div>';
if (mj && m.aid) mh += '<div class="smctl">' + (m.pl ? sndBtn('⏮', 'prev') : '') + (m.playing ? sndBtn('⏸', 'pause', undefined, 'primary') : sndBtn('▶', 'resume', undefined, 'primary')) + (m.pl ? sndBtn('⏭', 'next') : '') + sndBtn('⏹', 'stop') + mvol + '</div>';
else if (!mj && snd.on) mh += '<div class="smctl">' + mvol + '</div>';
else if (!mj) mh += '<div class="smctl">' + sndBtn('🔊 Toucher pour entendre le MJ', 'join', undefined, 'primary') + '</div>' + (snd.msg ? '<p class="smhint err">' + esc(snd.msg) + '</p>' : '');
mini.innerHTML = mh;
}
}
if (mjEl && mj) {
var fk = sndFocusKey(mjEl);
mjEl.innerHTML = sndCardHtml(m, st) + sndTabsHtml(m, st);
sndFocusBack(mjEl, fk);
} else if (mjEl) mjEl.innerHTML = '';
sndLibRender(mj, m, vols, leadSel);
}

function bind(d) {
$ = d.$; esc = d.esc; int = d.int; uid = d.uid; mayProcess = d.mayProcess; confirmed = d.confirmed; snapDoc = d.snapDoc; snd = d.snd; role = d.role; armed = d.armed; myViewer = d.myViewer;
try { var sv = JSON.parse(localStorage.getItem(SND_LS) || '{}'); if (typeof sv.mv === 'number') snd.mv = sv.mv; if (typeof sv.fv === 'number') snd.fv = sv.fv; if (typeof sv.lead === 'number') snd.lead = sv.lead;
if (Array.isArray(sv.fav)) snd.fav = sv.fav.filter(function (x) { return typeof x === 'string'; }).slice(0, 200); if (SND_TABS.indexOf(sv.tab) >= 0) snd.tab = sv.tab; if (typeof sv.fade === 'boolean') snd.fade = sv.fade; } catch (e) { /* ignoré */ }
setInterval(sndTick, 500);
setInterval(function () { var mm = (snd.st || {}).music; if (snd.on && mm && mm.aid && mm.playing) sndApply(); }, 2000);
document.addEventListener('keydown', function (ev) {
var t = ev.target; if (!t || !t.getAttribute || t.getAttribute('role') !== 'tab' || !t.closest || !t.closest('#sndBody')) return;
var i = SND_TABS.indexOf(String(t.getAttribute('data-v'))), n = SND_TABS.length, j = -1;
if (ev.key === 'ArrowRight') j = (i + 1) % n; else if (ev.key === 'ArrowLeft') j = (i + n - 1) % n; else if (ev.key === 'Home') j = 0; else if (ev.key === 'End') j = n - 1;
if (j < 0) return;
ev.preventDefault(); snd.tab = SND_TABS[j]; sndSaveLocal(); snd.sig = ''; renderSnd();
var e = $('sndTab-' + snd.tab); if (e) e.focus();
});
document.addEventListener('input', function (ev) {
var t = ev.target; if (!t || t.id !== 'sndQ') return;
snd.q = t.value; var ul = $('sndTrList'); if (ul) ul.innerHTML = sndTrackRows();
});
document.addEventListener('click', function (ev) {
var b = ev.target && ev.target.closest ? ev.target.closest('[data-snd]') : null;
if (b) { sndAct(b.getAttribute('data-snd'), b.getAttribute('data-v')); if (b.getAttribute('data-snd') === 'fx' && role() !== 'joueur') sndFlash(b.getAttribute('data-v')); }
});
document.addEventListener('input', function (ev) {
var t = ev.target; if (t && t.getAttribute && t.hasAttribute('data-sndseek')) { snd.seeking = true; snd.seekEl = t; sndTick(); }
});
document.addEventListener('change', function (ev) {
var t = ev.target; if (!t) return;
if (t.getAttribute && t.hasAttribute('data-sndseek')) { var m0 = (snd.st || {}).music || {}, d0 = sndDur(m0); snd.seeking = false; snd.seekEl = null; if (d0 > 0) sndSeek(int(t.value, 0) / 1000 * d0); return; }
if (t.id === 'sndLead') { snd.lead = Math.max(0, Math.min(5000, int(t.value, 1000))); sndSaveLocal(); snd.sig = ''; renderSnd(); return; }
if (t.id === 'sndFile' && t.files && t.files[0]) { sndFile(t.files[0]); t.value = ''; return; }
var k = t.getAttribute && t.getAttribute('data-sndv'); if (!k) return;
var v = Math.max(0, Math.min(100, int(t.value, 0))) / 100;
if (k === 'mv') { snd.mv = v; sndSaveLocal(); sndApply(); snd.sig = ''; renderSnd(); }
else if (k === 'fv') { snd.fv = v; sndSaveLocal(); snd.sig = ''; renderSnd(); }
else if (k === 'mjm' && role() !== 'joueur') { var m = (snd.st || {}).music || {}; if (m.aid) sndWrite({ music: Object.assign({}, m, { vol: v }) }); }
else if (k === 'mjf' && role() !== 'joueur') sndWrite({ fvol: v });
});
}
function attach(db) {
try {
snd.docRef = db.doc('audio/state');
snd.docRef.onSnapshot(function (sn) { sndOnState(sn && sn.exists ? sn.data() : {}); }, function () { snd.docRef = null; });
snd.plCol = db.collection('playlists');
snd.plCol.onSnapshot(function (sn) { snd.pls = sn.docs.map(function (ds) { return snapDoc(ds); }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'fr'); }); renderSnd(); }, function () { snd.plCol = null; });
snd.tkCol = db.collection('tracks');
snd.syncCol = db.collection('sync'); snd.syncCol.onSnapshot(sndSyncMj, function () { snd.syncCol = null; });
snd.tkCol.onSnapshot(function (sn) { snd.tracks = sn.docs.map(function (ds) { return snapDoc(ds); }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'fr'); }); renderSnd(); if (role() !== 'joueur' || snd.on) sndPump(); }, function () { snd.tkCol = null; });
} catch (e) { snd.docRef = null; snd.tkCol = null; }
}

root.tylSon = { bind: bind, attach: attach, render: renderSnd, pvOpen: pvSndOpen };
})(window);
