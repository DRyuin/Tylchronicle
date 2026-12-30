/* livre-file.js : file locale de « Mon livre » (lot 9, tranche 5) : ce qui n'est pas encore dans la base reste sur CET appareil, avant tout envoi.
   Partie PURE (testée sous Node) : une entrée par page (la dernière version locale), le sommaire, les suppressions de page, les images en attente
   (le blob est à part), les images à supprimer du bucket ; plafonds ; encodage / décodage prudents (ce qui vient du stockage local n'est jamais cru :
   clés validées, objets sans prototype). Partie NAVIGATEUR : documents dans localStorage (synchrone : sûr à la fermeture de l'onglet), blobs d'images
   dans IndexedDB ; tout est en try/catch, l'appli marche sans (la file est alors seulement en mémoire). ES5. */
(function (root) {
  'use strict';
  var hasOwn = Object.prototype.hasOwnProperty;
  var LIM = { docs: 70, bytes: 2500000, imgs: 12, imgBytes: 5000000, rm: 100 };
  var KEY_RE = /^(som|p:[a-z0-9]{8}|del:[a-z0-9]{8})$/, IMG_RE = /^l:[0-9a-f]{32}\.(webp|jpg)$/, ID_RE = /^[a-z0-9]{8}$/;
  var LS_PREFIX = 'tyl-livre-q-', SOM_PREFIX = 'tyl-livre-som-', PAGE_PREFIX = 'tyl-livre-page-', DB = 'tyl-livre', ST = 'blobs';

  /* UNE base IndexedDB PAR COMPTE (tablette partagée : la déconnexion de l'une ne touche pas aux images en attente de l'autre). shim.js utilise le même nom. */
  function dbName(uid) { return DB + '-' + String(uid); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function empty(uid) { return { v: 1, uid: String(uid || ''), docs: {}, imgs: {}, rm: [] }; }
  function size(v) { try { return JSON.stringify(v).length; } catch (e) { return 1e9; } }
  function bytes(f) { var k, n = 0; for (k in f.docs) if (hasOwn.call(f.docs, k)) n += size(f.docs[k]); return n; }
  function imgBytes(f) { var k, n = 0; for (k in f.imgs) if (hasOwn.call(f.imgs, k)) n += (f.imgs[k].size || 0); return n; }
  function count(o) { var k, n = 0; for (k in o) if (hasOwn.call(o, k)) n++; return n; }
  function isEmpty(f) { return !count(f.docs) && !count(f.imgs) && !f.rm.length; }
  var FULL = 'Cet appareil ne peut plus garder tes modifications hors ligne (espace plein) : reste connecté pour qu\'elles partent.';

  /* Dernière version locale d'un document (clé : « som », « p:<id> », « del:<id> »). srv = date `maj` du document sur le serveur que cette version prolonge
     (-1 : document créé ici, pas encore sur le serveur). { ok } ou { ok:false, msg } sans rien changer. */
  function putDoc(f, key, data, srv, t, tm) {
    var old, e, had;
    if (typeof key !== 'string' || !KEY_RE.test(key) || !isObj(data)) return { ok: false, msg: 'Entrée refusée.' };
    had = hasOwn.call(f.docs, key); old = had ? f.docs[key] : null;
    if (!had && count(f.docs) >= LIM.docs) return { ok: false, msg: FULL };
    e = { data: data, srv: typeof srv === 'number' && isFinite(srv) ? srv : -1, t: t || 0 };
    if (typeof tm === 'number' && isFinite(tm)) e.tm = tm;   /* date d'un envoi parti dont la réponse n'est pas revenue */
    f.docs[key] = e;
    if (bytes(f) > LIM.bytes) { if (had) f.docs[key] = old; else delete f.docs[key]; return { ok: false, msg: FULL }; }
    return { ok: true };
  }
  function dropDoc(f, key) { if (hasOwn.call(f.docs, key)) delete f.docs[key]; }
  function putImg(f, a, info) {
    var had = hasOwn.call(f.imgs, a), sz = info && +info.size > 0 ? +info.size : 0;
    if (typeof a !== 'string' || !IMG_RE.test(a)) return { ok: false, msg: 'Image refusée.' };
    if (!had && count(f.imgs) >= LIM.imgs) return { ok: false, msg: 'Trop d\'images en attente sur cet appareil (' + LIM.imgs + ' au plus) : reste connecté pour qu\'elles partent.' };
    if (imgBytes(f) - (had ? f.imgs[a].size : 0) + sz > LIM.imgBytes) return { ok: false, msg: 'Trop d\'images en attente sur cet appareil : reste connecté pour qu\'elles partent.' };
    f.imgs[a] = { size: sz, type: info && info.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp', page: info && ID_RE.test(String(info.page)) ? String(info.page) : '' };
    return { ok: true };
  }
  function dropImg(f, a) { if (hasOwn.call(f.imgs, a)) delete f.imgs[a]; }
  function addRm(f, list) { var i; for (i = 0; i < list.length; i++) if (IMG_RE.test(String(list[i])) && f.rm.indexOf(list[i]) < 0 && f.rm.length < LIM.rm) f.rm.push(list[i]); }
  function takeRm(f) { var l = f.rm; f.rm = []; return l; }
  /* Ordre d'envoi : les pages d'abord, puis le sommaire (qui les cite), puis les suppressions. */
  function order(f) {
    var ks = Object.keys(f.docs), p = [], d = [], som = false;
    ks.forEach(function (k) { if (k === 'som') som = true; else if (k.indexOf('p:') === 0) p.push(k); else if (k.indexOf('del:') === 0) d.push(k); });
    p.sort(); d.sort();
    return p.concat(som ? ['som'] : [], d);
  }
  function encode(f) { return JSON.stringify(f); }
  /* Ce qui vient du stockage local est NON FIABLE : null si illisible ou d'un autre compte ; sinon une file saine (entrées invalides ignorées). */
  function decode(str, uid) {
    var raw, f = empty(uid), k, e, i;
    if (typeof str !== 'string' || !str) return null;
    try { raw = JSON.parse(str); } catch (x) { return null; }
    if (!isObj(raw) || raw.v !== 1 || raw.uid !== String(uid)) return null;
    if (isObj(raw.docs)) for (k in raw.docs) if (hasOwn.call(raw.docs, k) && KEY_RE.test(k)) { e = raw.docs[k]; if (isObj(e) && isObj(e.data)) f.docs[k] = { data: e.data, srv: typeof e.srv === 'number' && isFinite(e.srv) ? e.srv : -1, t: typeof e.t === 'number' ? e.t : 0 }; if (typeof e.tm === 'number' && isFinite(e.tm)) f.docs[k].tm = e.tm; }
    if (isObj(raw.imgs)) for (k in raw.imgs) if (hasOwn.call(raw.imgs, k) && IMG_RE.test(k) && isObj(raw.imgs[k])) putImg(f, k, raw.imgs[k]);
    if (Array.isArray(raw.rm)) for (i = 0; i < raw.rm.length; i++) if (typeof raw.rm[i] === 'string') addRm(f, [raw.rm[i]]);
    return f;
  }

  /* ---------- navigateur : localStorage (documents) + IndexedDB (blobs d'images) ---------- */
  function ls() { try { return root.localStorage || null; } catch (e) { return null; } }
  /* opts.storage : un « localStorage » de remplacement (tests sous Node). Une CLÉ PAR DOCUMENT (« tyl-livre-q-<uid>#p:<id> », « #som », « #del:<id> », « #i:<image> », « #r:<image> ») :
     deux onglets du même compte n'écrasent plus la file l'un de l'autre. L'ancienne clé unique « tyl-livre-q-<uid> » est relue (puis retirée à la première écriture). */
  function store(uid, opts) {
    var key = LS_PREFIX + uid, sep = key + '#', somKey = SOM_PREFIX + uid, pageKey = PAGE_PREFIX + uid, dbp = null, dbClosed = false, known = {}, ext = opts && opts.storage ? opts.storage : null;
    function lsx() { return ext || ls(); }
    function idb() {
      if (dbp) return dbp;
      dbp = new Promise(function (res) {
        var rq;
        try {
          if (!root.indexedDB || dbClosed) { res(null); return; }
          rq = root.indexedDB.open(dbName(uid), 1);
          rq.onupgradeneeded = function () { try { rq.result.createObjectStore(ST); } catch (e) { /* ignoré */ } };
          /* Un autre onglet (déconnexion) veut supprimer la base : on la FERME tout de suite, sinon notre connexion bloquerait sa suppression. Plus de blobs ici ensuite. */
          rq.onsuccess = function () { var db = rq.result; try { db.onversionchange = function () { dbClosed = true; dbp = null; try { db.close(); } catch (e) { /* ignoré */ } }; } catch (e1) { /* ignoré */ } res(db); };
          rq.onerror = function () { res(null); }; rq.onblocked = function () { res(null); };
        } catch (e2) { res(null); }
      });
      return dbp;
    }
    function tx(mode, fn) {
      return idb().then(function (db) {
        if (!db) return null;
        return new Promise(function (res) {
          var t, r;
          try { t = db.transaction(ST, mode); r = fn(t.objectStore(ST)); t.oncomplete = function () { res(r && r.result !== undefined ? r.result : true); }; t.onerror = t.onabort = function () { res(null); }; } catch (e) { res(null); }
        });
      });
    }
    return {
      /* La file de cet appareil pour ce compte (vide si rien, abîmée ou d'un autre compte) : l'ancienne clé unique, puis chaque clé « #<document> » (qui l'emporte). */
      load: function () {
        var s = lsx(), f = null, keys = [], i, k, raw, it, part, e;
        known = {};
        if (!s) return empty(uid);
        try { f = decode(s.getItem(key), uid); } catch (e0) { f = null; }
        f = f || empty(uid);
        try {
          for (i = 0; i < s.length; i++) { k = s.key(i); if (typeof k === 'string' && k.indexOf(sep) === 0) keys.push(k); }
          for (i = 0; i < keys.length; i++) {
            k = keys[i]; part = k.slice(sep.length); raw = s.getItem(k); it = null;
            try { it = JSON.parse(raw); } catch (e1) { it = null; }
            if (!isObj(it) || it.v !== 1 || it.uid !== String(uid)) continue;
            if (KEY_RE.test(part)) { e = it.e; if (isObj(e) && isObj(e.data)) { f.docs[part] = { data: e.data, srv: typeof e.srv === 'number' && isFinite(e.srv) ? e.srv : -1, t: typeof e.t === 'number' ? e.t : 0 }; if (typeof e.tm === 'number' && isFinite(e.tm)) f.docs[part].tm = e.tm; known[k] = raw; } }
            else if (part.indexOf('i:') === 0) { if (IMG_RE.test(part.slice(2)) && isObj(it.i)) { putImg(f, part.slice(2), it.i); known[k] = raw; } }
            else if (part.indexOf('r:') === 0) { if (IMG_RE.test(part.slice(2))) { addRm(f, [part.slice(2)]); known[k] = raw; } }
          }
        } catch (e2) { /* ignoré : on garde ce qui a pu être lu */ }
        return f;
      },
      /* Écrit la file (une clé par document, seulement ce qui a changé) et retire les clés que CET onglet avait écrites ou relues et qui ne sont plus à envoyer
         (sauf si un autre onglet les a réécrites depuis). true si tout est fait. Synchrone : sûr à la fermeture de l'onglet. */
      save: function (f) {
        var s = lsx(), target = {}, k, a, i, ok = true, ks;
        if (!s) return false;
        for (k in f.docs) if (hasOwn.call(f.docs, k)) target[sep + k] = JSON.stringify({ v: 1, uid: String(uid), e: f.docs[k] });
        for (a in f.imgs) if (hasOwn.call(f.imgs, a)) target[sep + 'i:' + a] = JSON.stringify({ v: 1, uid: String(uid), i: f.imgs[a] });
        for (i = 0; i < f.rm.length; i++) target[sep + 'r:' + f.rm[i]] = JSON.stringify({ v: 1, uid: String(uid) });
        try {
          for (k in target) if (hasOwn.call(target, k)) {
            try { if (s.getItem(k) !== target[k]) s.setItem(k, target[k]); known[k] = target[k]; } catch (e) { ok = false; }
          }
          ks = Object.keys(known);
          for (i = 0; i < ks.length; i++) if (!hasOwn.call(target, ks[i])) { try { if (s.getItem(ks[i]) === known[ks[i]]) s.removeItem(ks[i]); } catch (e3) { ok = false; } delete known[ks[i]]; }
          if (ok && s.getItem(key) !== null) s.removeItem(key);
        } catch (e4) { return false; }
        return ok;
      },
      /* Dernier sommaire connu (lecture hors ligne) : le sommaire seul, jamais le contenu des pages. */
      saveSom: function (som) { var s = ls(); try { if (s) s.setItem(somKey, JSON.stringify(som)); } catch (e) { /* ignoré */ } },
      loadSom: function () { var s = ls(), v = null; try { v = s ? JSON.parse(s.getItem(somKey) || 'null') : null; } catch (e) { v = null; } return isObj(v) ? v : null; },
      /* Dernière page affichée (lecture hors ligne) : { id, data, srv }. Une seule, remplacée à chaque fois. */
      savePage: function (rec) { var s = ls(); try { if (s && rec && ID_RE.test(String(rec.id)) && isObj(rec.data)) s.setItem(pageKey, JSON.stringify({ id: rec.id, data: rec.data, srv: typeof rec.srv === 'number' ? rec.srv : -1 })); } catch (e) { /* ignoré */ } },
      loadPage: function () { var s = ls(), v = null; try { v = s ? JSON.parse(s.getItem(pageKey) || 'null') : null; } catch (e) { v = null; } return (isObj(v) && ID_RE.test(String(v.id)) && isObj(v.data)) ? { id: v.id, data: v.data, srv: typeof v.srv === 'number' && isFinite(v.srv) ? v.srv : -1 } : null; },
      putBlob: function (a, blob) { return tx('readwrite', function (os) { return os.put(blob, a); }).then(function (r) { return !!r; }); },
      getBlob: function (a) { return tx('readonly', function (os) { return os.get(a); }).then(function (r) { return (r && typeof r === 'object' && typeof r.size === 'number') ? r : null; }); },
      delBlob: function (a) { return tx('readwrite', function (os) { return os['delete'](a); }).then(function () { return true; }); }
    };
  }

  var api = { dbName: dbName, LIM: LIM, empty: empty, bytes: bytes, isEmpty: isEmpty, putDoc: putDoc, dropDoc: dropDoc, putImg: putImg, dropImg: dropImg, addRm: addRm, takeRm: takeRm, order: order, encode: encode, decode: decode, store: store, FULL: FULL };
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root) root.tylLivreFile = api;
})(typeof window !== 'undefined' ? window : this);
