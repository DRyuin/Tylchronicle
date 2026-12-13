/* shim-livres.js : capacité « livres » = images PRIVÉES de « Mon livre » (lot 9, tranche 4), par Supabase Storage.
   Bucket PRIVÉ « livres » (migration 022 : 300 Ko, webp/jpeg, dossier <uid>/, 200 fichiers). JAMAIS le bucket « assets » (public).
   Lecture = download() authentifié (aucune URL publique). Chemin = <uid>/<32 hex>.webp|jpg ; la page ne parle que de « l:<32 hex>.webp|jpg ».
   Usage : var livres = window.__tylLivres(supabaseClient, { uid }); (null sans identifiant de compte). shim.js l'appelle à la demande. ES5. */
(function () {
  var BUCKET = 'livres';
  var MAX = 307200;
  var NAME_RE = /^l:([0-9a-f]{32})\.(webp|jpg)$/;
  var TYPES = { webp: 'image/webp', jpg: 'image/jpeg' };

  function mkErr(code, msg, orig) {
    var e = new Error(msg || code);
    e.code = code;
    if (orig) { e.cause = orig; }
    return e;
  }
  /* Codes : invalid_argument (refus définitif : droit, type, nom), resource_exhausted (trop gros), not_found, exists (déjà envoyé : 409),
     upstream_error (réseau, serveur : à réessayer plus tard). */
  function mapErr(err) {
    var m = String((err && (err.message || err.error)) || '').toLowerCase();
    var st = String((err && (err.statusCode || err.status)) || '');
    if (st === '409' || m.indexOf('already exists') >= 0 || m.indexOf('duplicate') >= 0) { return mkErr('exists', 'déjà envoyée', err); }
    if (st === '413' || m.indexOf('exceeded the maximum') >= 0 || m.indexOf('too large') >= 0 || m.indexOf('payload') >= 0) { return mkErr('resource_exhausted', 'fichier trop gros', err); }
    if (st === '404' || m.indexOf('not found') >= 0) { return mkErr('not_found', 'image introuvable', err); }
    if (st === '400' || st === '401' || st === '403' || st === '415' || m.indexOf('row-level security') >= 0 || m.indexOf('violates') >= 0 ||
        m.indexOf('unauthorized') >= 0 || m.indexOf('mime') >= 0 || m.indexOf('not allowed') >= 0) {
      return mkErr('invalid_argument', (err && err.message) || 'refusé', err);
    }
    return mkErr('upstream_error', (err && err.message) || 'erreur de stockage', err);
  }
  function parse(a) {
    var m = NAME_RE.exec(String(a == null ? '' : a));
    if (!m) { throw mkErr('invalid_argument', 'nom d\'image invalide'); }
    return { hex: m[1], ext: m[2] };
  }

  window.__tylLivres = function (client, ctx) {
    var uid = ctx && ctx.uid ? String(ctx.uid) : '';
    if (!uid || !/^[0-9a-f-]{8,64}$/i.test(uid)) { return null; }
    function bucket() { return client.storage.from(BUCKET); }
    function pathOf(a) { var p = parse(a); return uid + '/' + p.hex + '.' + p.ext; }
    function guard(fn) { try { return Promise.resolve(fn()); } catch (e) { return Promise.reject(e && e.code ? e : mapErr(e)); } }
    function fail(e) { throw (e && e.code ? e : mapErr(e)); }

    /* Envoie le blob (déjà réduit et ré-encodé) sous le nom « a ». 409 = déjà là (reprise après coupure) : { exists: true }, pas d'erreur. */
    // Lot 10B : le MJ LIT les livres, il n'envoie ni ne supprime jamais d'image (la base le refuse aussi) : refus ici, avant toute requête.
    function roGuard() { if (ctx && ctx.isMj) { throw mkErr('invalid_argument', 'le MJ ne modifie pas les images d\'un livre'); } }
    function upload(a, blob) {
      return guard(function () {
        roGuard();
        var p = parse(a), path = uid + '/' + p.hex + '.' + p.ext, type = TYPES[p.ext];
        if (!blob || typeof blob.size !== 'number') { throw mkErr('invalid_argument', 'blob attendu'); }
        if (blob.size < 1) { throw mkErr('invalid_argument', 'fichier vide'); }
        if (blob.size > MAX) { throw mkErr('resource_exhausted', 'image trop lourde (300 Ko au plus)'); }
        if (blob.type !== type) { throw mkErr('invalid_argument', 'type refusé : ' + (blob.type || 'inconnu') + ' (webp ou jpeg seulement)'); }
        return bucket().upload(path, blob, { contentType: type, upsert: false }).then(function (r) {
          if (r && r.error) { var e = mapErr(r.error); if (e.code === 'exists') { return { a: a, path: path, sizeBytes: blob.size, exists: true }; } throw e; }
          return { a: a, path: path, sizeBytes: blob.size };
        });
      }).then(null, fail);
    }
    /* Télécharge l'image (authentifié, jamais d'URL publique) : un Blob. */
    function download(a) {
      return guard(function () {
        var path = pathOf(a);
        return bucket().download(path).then(function (r) {
          if (r && r.error) { throw mapErr(r.error); }
          if (!r || !r.data) { throw mkErr('not_found', 'image introuvable'); }
          return r.data;
        });
      }).then(null, fail);
    }
    /* Supprime des images de SON dossier ; { deleted: n }. */
    function remove(list) {
      return guard(function () {
        roGuard();
        var paths = (list || []).map(pathOf);
        if (!paths.length) { return { deleted: 0 }; }
        return bucket().remove(paths).then(function (r) {
          if (r && r.error) { throw mapErr(r.error); }
          return { deleted: ((r && r.data) || []).length };
        });
      }).then(null, fail);
    }
    /* Noms (« l:… ») des images de SON dossier. */
    function list() {
      return guard(function () {
        return bucket().list(uid, { limit: 1000 }).then(function (r) {
          if (r && r.error) { throw mapErr(r.error); }
          var out = [];
          ((r && r.data) || []).forEach(function (o) {
            var m = o && o.id !== null && /^([0-9a-f]{32})\.(webp|jpg)$/.exec(String(o.name || ''));
            if (m) { out.push('l:' + m[1] + '.' + m[2]); }
          });
          return out;
        });
      }).then(null, fail);
    }
    return { upload: upload, download: download, remove: remove, list: list, MAX: MAX };
  };

  /* Lot 10B : « Salle de lecture » du MJ. LECTURE SEULE : une seule fonction, download(uid, a), qui lit « l:<32 hex>.webp|jpg » dans le dossier <uid>/ du bucket
     PRIVÉ « livres » (la base ne l'autorise qu'au MJ pour un autre dossier : livres_select). Ni envoi, ni suppression, ni liste : l'objet n'en a pas. */
  window.__tylLivresLecture = function (client) {
    var UID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    function download(uid, a) {
      return Promise.resolve().then(function () {
        var p = parse(a);
        if (!UID_RE.test(String(uid || ''))) { throw mkErr('invalid_argument', 'compte invalide'); }
        return client.storage.from(BUCKET).download(String(uid) + '/' + p.hex + '.' + p.ext).then(function (r) {
          if (r && r.error) { throw mapErr(r.error); }
          if (!r || !r.data) { throw mkErr('not_found', 'image introuvable'); }
          return r.data;
        });
      }).then(null, function (e) { throw (e && e.code ? e : mapErr(e)); });
    }
    return Object.freeze({ download: download });
  };
})();
