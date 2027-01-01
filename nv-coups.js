/* nv-coups.js : attaquer en combat Simplifié (choix de la cible, « Dégâts » après « Touché », vrais dés). ES5.
   Aucune règle ici : le MJ compare à la CA et retire les PV (combat-coups.js). Cette page envoie le jet et lit « touché / raté » dans son personnage. */
(function (w) {
  'use strict';
  var NV = w.tylNV, doc = w.document;
  if (!NV || !NV.section || !NV.d || !NV.d.cbt) return;
  var el = NV.el, J = NV.jets, K = NV.coups = {};
  var PAS_DE_REPONSE = 10000, CLE = 'tyl-nv-coups';
  var prochaine = null, dialogue = null, envois = lire(), repris = false, ouvert = Date.now();   /* ref -> { at, t, nom, dit, vrai } */

  function lire() { try { var x = JSON.parse(w.sessionStorage.getItem(CLE)); if (x && typeof x === 'object') return x; } catch (e) { /* stockage indisponible */ } return {}; }
  function garder() { try { w.sessionStorage.setItem(CLE, JSON.stringify(envois)); } catch (e) { /* stockage indisponible */ } }
  function note(ref) { return envois[ref] || (envois[ref] = { at: Date.now(), t: '', nom: '', dit: 0, vrai: 0 }); }
  function ref() { return Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36); }
  function etat() { return NV.d.etat(); }
  function actif(e) { e = e || etat(); return !!(e.combat && e.combat.mode === 'simple' && e.combat.inscrit && e.combat.commence); }
  function carnet() { var m = NV.d.cbt.moi(); return m && m.co && m.co.l ? m.co.l : []; }
  function btn(cls, t, fn, k) { var b = el('button', cls, t); b.type = 'button'; if (k) b.setAttribute('data-k', k); b.addEventListener('click', fn); return b; }
  function repeins() { NV.d.verifie(true); }

  /* ---------------- cibles ---------------- */
  /* seulement ce que la vue publiée montre : ennemis debout d'abord, puis alliés ; la dernière cible en tête */
  function cibles() {
    var e = etat(), l, der = '';
    if (!e.combat) return [];
    l = e.combat.ordre.filter(function (x) { return !x.moi && (x.allie || !x.aTerre); }).map(function (x) { return { id: x.id, nom: x.nom, allie: x.allie, mot: x.allie ? x.pv + ' / ' + x.max + ' PV' : x.etat, etats: x.conditions || [] }; });
    l.sort(function (a, b) { return (a.allie ? 1 : 0) - (b.allie ? 1 : 0); });
    try { der = w.sessionStorage.getItem(CLE + '-cible') || ''; } catch (x) { /* stockage indisponible */ }
    l.sort(function (a, b) { return (b.id === der) - (a.id === der); });
    return l;
  }
  function nomDe(id) { var x = etat().combat; x = x && x.ordre.filter(function (o) { return o.id === id; })[0]; return x ? x.nom : 'la cible'; }
  function retenir(id) { try { w.sessionStorage.setItem(CLE + '-cible', id); } catch (e) { /* stockage indisponible */ } }
  /* rien ne se dépense sans MJ pour répondre */
  function joignable() {
    var e = etat();
    if (e.lectureSeule) { NV.annonce(e.raison); return false; }
    if ((w.navigator && w.navigator.onLine === false) || !e.mjEnLigne) { NV.annonce('Le MJ est injoignable : attaque non envoyée, rien n\'est dépensé.'); return false; }
    return true;
  }

  /* ---------------- panneaux ---------------- */
  function ferme() { var d = dialogue; if (!d) return; dialogue = null; if (d.n.parentNode) d.n.parentNode.removeChild(d.n); doc.removeEventListener('keydown', d.clavier, true); doc.removeEventListener('focusin', d.foyer, true); d.lache(); if (d.retour && doc.body.contains(d.retour) && !d.retour.disabled) d.retour.focus({ preventScroll: true }); }
  function ouvre(titre, remplir) {
    ferme();
    var n = el('div'), boite = el('div', 'nv-cp-boite'), h = el('h2', '', titre), d = { n: n, lache: function () {}, retour: doc.activeElement };
    n.id = 'nv-cible'; boite.setAttribute('role', 'dialog'); boite.setAttribute('aria-modal', 'true'); boite.setAttribute('aria-label', titre);
    boite.appendChild(h); remplir(boite);
    boite.appendChild(btn('nv-cp-non', 'Annuler', ferme, 'cp-non'));
    n.appendChild(boite); (doc.getElementById('nv') || doc.body).appendChild(n);
    n.addEventListener('click', function (ev) { if (ev.target === n) ferme(); });
    function actifs() { return Array.prototype.filter.call(boite.querySelectorAll('button,input'), function (x) { return !x.disabled; }); }
    /* écoutes sur le document : Tab reste dans le panneau, Échap le ferme même si le focus est parti */
    d.clavier = function (ev) {
      if (ev.key === 'Escape' || ev.key === 'Esc') { ev.preventDefault(); ev.stopPropagation(); ferme(); return; }
      if (ev.key !== 'Tab') return;
      var l = actifs(), i = l.indexOf(doc.activeElement);
      ev.preventDefault();
      if (l.length) l[i < 0 ? 0 : (i + (ev.shiftKey ? l.length - 1 : 1)) % l.length].focus();
    };
    d.foyer = function (ev) { var toast = doc.getElementById('nv-toast'); if (!n.contains(ev.target) && !(toast && toast.contains(ev.target))) { var l = actifs(); if (l.length) l[0].focus(); } };
    doc.addEventListener('keydown', d.clavier, true); doc.addEventListener('focusin', d.foyer, true);
    dialogue = d;
    d.lache = NV.couche(function () { if (dialogue === d) ferme(); });
    var x = boite.querySelector('button:not([disabled]),input'); if (x) x.focus({ preventScroll: true });
  }
  function ligneCible(c, fn) { var b = btn('nv-cp-cible' + (c.allie ? ' nv-cp-allie' : ''), '', fn, 'cible:' + c.id); b.appendChild(el('b', '', c.nom)); b.appendChild(el('small', '', (c.allie ? 'allié, ' : '') + [c.mot].concat(c.etats).join(', '))); return b; }

  /* « Qui attaques-tu ? » : un seul ennemi = choisi d'office */
  K.viser = function (titre, fn) {
    var l = cibles(), ennemis = l.filter(function (c) { return !c.allie; });
    function choisi(c) { if (!joignable()) return; retenir(c.id); ferme(); fn(c); }
    if (ennemis.length === 1) { choisi(ennemis[0]); return; }
    if (!l.length) { NV.annonce('Personne à viser pour le moment.'); return; }
    ouvre('Qui attaques-tu ? ' + titre, function (b) { l.forEach(function (c) { b.appendChild(ligneCible(c, function () { choisi(c); })); }); });
  };
  /* sauvegarde de zone : une ou plusieurs cibles */
  K.plusieurs = function (titre, fn) {
    var l = cibles(), sel = {}, ennemis = l.filter(function (c) { return !c.allie; });
    if (ennemis.length === 1) sel[ennemis[0].id] = 1;
    if (!l.length) { NV.annonce('Personne à viser pour le moment.'); return; }
    ouvre('Qui est pris dedans ? ' + titre, function (b) {
      var ok;
      function maj() { ok.disabled = !Object.keys(sel).length; }
      l.forEach(function (c) {
        var x = ligneCible(c, function () { if (sel[c.id]) delete sel[c.id]; else sel[c.id] = 1; x.setAttribute('aria-pressed', sel[c.id] ? 'true' : 'false'); maj(); });
        x.setAttribute('aria-pressed', sel[c.id] ? 'true' : 'false'); b.appendChild(x);
      });
      ok = btn('nv-cp-ok nv-go', 'Valider', function () { var ids = l.map(function (c) { return c.id; }).filter(function (id) { return sel[id]; }); if (!ids.length || !joignable()) return; retenir(ids[0]); ferme(); fn(ids); }, 'cp-ok');
      b.appendChild(ok); maj();
    });
  };
  /* projectiles : n à répartir */
  K.repartir = function (titre, n, fn) {
    var l = cibles(), q = {}, ennemis = l.filter(function (c) { return !c.allie; });
    function liste() { var out = []; l.forEach(function (c) { for (var i = 0; i < (q[c.id] || 0); i++) out.push(c.id); }); return out; }
    if (ennemis.length === 1) { q[ennemis[0].id] = n; fn(liste()); return; }
    if (!l.length) { NV.annonce('Personne à viser pour le moment.'); return; }
    ouvre(titre + ' : répartis ' + n + ' projectiles', function (b) {
      var reste = el('p', 'nv-cp-reste'), ok, lignes = [];
      reste.setAttribute('role', 'status');
      function maj() {
        var r = n - liste().length;
        reste.textContent = r ? 'Encore ' + r + ' à placer.' : 'Tout est placé.';
        lignes.forEach(function (x) { x.qte.textContent = String(q[x.id] || 0); x.moins.disabled = !q[x.id]; x.plus.disabled = !r; });
        ok.disabled = !!r;
      }
      l.forEach(function (c) {
        var r = el('div', 'nv-cp-rep'), nom = el('span'), moins, plus, qte = el('b', 'nv-num');
        nom.appendChild(el('b', '', c.nom)); nom.appendChild(el('small', '', c.mot));
        moins = btn('', '−', function () { if (q[c.id]) q[c.id]--; maj(); }, 'moins:' + c.id); moins.setAttribute('aria-label', 'Un projectile de moins sur ' + c.nom);
        plus = btn('', '+', function () { if (liste().length < n) q[c.id] = (q[c.id] || 0) + 1; maj(); }, 'plus:' + c.id); plus.setAttribute('aria-label', 'Un projectile de plus sur ' + c.nom);
        r.appendChild(nom); r.appendChild(moins); r.appendChild(qte); r.appendChild(plus); b.appendChild(r);
        lignes.push({ id: c.id, qte: qte, moins: moins, plus: plus });
      });
      b.appendChild(reste);
      ok = btn('nv-cp-ok nv-go', 'Valider', function () { var x = liste(); if (x.length !== n || !joignable()) return; ferme(); fn(x); }, 'cp-ok');
      b.appendChild(ok); maj();
    });
  };

  /* ---------------- envoi au MJ ---------------- */
  function envoyer(a, dit) {
    var m = NV.d.cbt.moi(), r;
    if (!m) return false;
    a.actor = m.id;
    r = NV.d.cbt.coup(a);
    if (!r.ok) { NV.annonce(r.raison); return false; }
    var x = note(a.ref); x.at = Date.now(); x.t = a.t; x.nom = dit; x.dit = 0; x.att = 0; x.tard = 0; garder();
    repeins();
    return true;
  }
  /* le jet qui part : appelée par le lanceur de dés (nv-jets) pour le jet préparé par avec() */
  K.prend = function () { var c = prochaine; prochaine = null; return c; };
  K.avec = function (coup, fn) { prochaine = coup; try { return fn(); } finally { prochaine = null; } };
  function parTypes(parts, j) {   /* un nombre par part ; le MJ connaît les types */
    var lances = (j.propres || []).slice(), i = 0, out = [], reste = j.total, fois = j.crit ? 2 : 1;
    parts.forEach(function (p, k) {
      var m = /(\d*)d\d+/i.exec(p.d), n = m ? (parseInt(m[1], 10) || 1) * fois : 0, s = 0, q;
      for (q = 0; q < n && i < lances.length; q++, i++) s += lances[i].v;
      if (k) { s = Math.min(s, reste); reste -= s; out.push(s); }
    });
    out.unshift(Math.max(0, reste));
    return out.map(function (x) { return Math.min(999, x); });
  }
  function attaqueMsg(c, total, nat, vrais) {
    var a = { t: 'atq', ref: c.ref, tgt: c.tgt, total: total, nat: nat, vrais: vrais };
    if (c.sort) { a.sort = c.sort; a.niv = c.niv || 0; } else a.arme = c.arme;
    return a;
  }
  /* jet pour toucher : gardé sur l'appareil jusqu'à la réponse du MJ ; après un rechargement il est renvoyé une fois (le MJ ignore un doublon) */
  function memorise(a, dit) { try { w.sessionStorage.setItem(CLE + '-jet', JSON.stringify({ a: a, dit: dit, at: Date.now() })); } catch (e) { /* stockage indisponible */ } }
  function enAttente() { try { var x = JSON.parse(w.sessionStorage.getItem(CLE + '-jet')); return x && x.a && Date.now() - x.at < 600000 ? x : null; } catch (e) { return null; } }
  function oublie(ref) { var x = enAttente(); if (x && (!ref || x.a.ref === ref)) try { w.sessionStorage.removeItem(CLE + '-jet'); } catch (e) { /* stockage indisponible */ } }
  function reprendre() {
    var x = enAttente(), m = NV.d.cbt.moi();
    if (repris || !x) { repris = true; return; }
    if (!m || !actif() || !etat().mjEnLigne || etat().lectureSeule) return;
    repris = true;
    if (!carnet().some(function (r) { return r.ref === x.a.ref; })) envoyer(x.a, x.dit);
  }
  K.garde = function (j) { var c = j.coup; if (!c || c.t !== 'atq') return; repris = true; memorise(attaqueMsg(c, j.garde + j.mods.reduce(function (s, m) { return s + m.val; }, 0), j.garde, 0), c.nom + ' sur ' + nomDe(c.tgt)); repeins(); };
  K.niveau = function (n) { var c = prochaine || (saisie && saisie.coup); if (c) c.niv = n; };
  K.envoi = function (j) {
    var c = j.coup, a, n, plat, msg, dit;
    if (c.t === 'atq') {
      msg = attaqueMsg(c, j.total, j.nat, 0); dit = c.nom + ' sur ' + nomDe(c.tgt);
      repris = true; memorise(msg, dit);
      envoyer(msg, dit);
    } else if (c.t === 'dgt') {
      envoyer({ t: 'dgt', ref: c.ref, par: parTypes(c.parts, j), vrais: c.vrais ? 1 : 0 }, c.nom);
    } else if (c.tirs) {
      n = c.tirs.length; plat = (j.total - (j.propres || []).reduce(function (s, d) { return s + d.v; }, 0)) / n;
      a = c.tirs.map(function (id, i) { return { tgt: id, n: Math.max(0, Math.round(((j.propres || [])[i] ? j.propres[i].v : 0) + plat)) }; });
      envoyer({ t: 'sorz', ref: c.ref, sort: c.sort, niv: c.niv || 0, tirs: a }, c.nom);
    } else {
      envoyer({ t: 'sorz', ref: c.ref, sort: c.sort, niv: c.niv || 0, cibles: c.cibles, par: [Math.min(999, j.total)] }, c.nom);
    }
  };

  /* ---------------- « Dégâts » : grisé tant que rien n'a touché ---------------- */
  function duCoup(x, nom, sort) { return sort ? x.sort === sort : !x.sort && x.nom === nom; }
  function parti(r) { var x = envois[r]; return !!(x && x.t === 'dgt' && Date.now() - x.at < PAS_DE_REPONSE); }
  /* null : hors combat (ou combat complet), rien à bloquer */
  K.degats = function (nom, sort) {
    var e = etat(), l, x, i, der = null, visibles = {}, att = false, k;
    if (!actif(e)) return null;
    var jet = enAttente();
    e.combat.ordre.forEach(function (o) { if (o.allie || !o.aTerre) visibles[o.id] = 1; });
    l = carnet();
    for (i = 0; i < l.length; i++) {
      x = l[i];
      if (!duCoup(x, nom, sort)) continue;
      der = x;
      if (!x.dg && !x.att && x.vif && (x.r === 't' || x.r === 'c') && visibles[x.tgt] && !parti(x.ref)) return { bloque: false, ref: x.ref, crit: x.r === 'c', niv: x.niv, tgt: x.tgt, cible: nomDe(x.tgt), vrai: !!(envois[x.ref] && envois[x.ref].vrai) };
    }
    for (k in envois) if (!envois[k].dit && envois[k].t === 'atq' && envois[k].nom.indexOf(nom + ' sur ') === 0 && Date.now() - envois[k].at < PAS_DE_REPONSE) att = true;
    if (jet && !l.some(function (r) { return r.ref === jet.a.ref; }) && !envois[jet.a.ref] && jet.dit.indexOf(nom + ' sur ') === 0) return { bloque: true, raison: 'Jet pas encore envoyé : « Garder ce jet ».' };
    if (der && (der.att || der.r === 'w')) att = true;
    return { bloque: true, raison: att ? 'En attente du MJ…' : der && der.vif && der.r === 'r' ? 'Raté : pas de dégâts.' : der && der.vif && der.why ? der.why : 'Lance « Toucher » d\'abord.' };
  };
  /* des dégâts touchés ce tour n'ont pas encore été lancés */
  function aFaire(x) { return !x.dg && !x.att && x.vif && (x.r === 't' || x.r === 'c') && !parti(x.ref); }
  K.aLancer = function () { return actif() && carnet().some(aFaire); };
  /* un jet pour toucher parti, sans réponse du MJ */
  K.enCours = function () { return actif() && Object.keys(envois).some(function (k) { var x = envois[k]; return x.t === 'atq' && !x.dit && !x.att && Date.now() - x.at < PAS_DE_REPONSE; }); };
  /* « Fin du tour » avec un jet ou des dégâts en attente : on le dit, la joueuse choisit */
  K.rappel = function (finir) {
    var x = carnet().filter(aFaire)[0];
    ouvre(x ? 'Tes dégâts ne sont pas encore lancés.' : 'Ton jet attend la réponse du MJ.', function (b) {
      b.appendChild(btn('nv-cp-ok nv-go', 'Lancer les dégâts', function () {
        ferme();
        if (NV.va) NV.va(x && x.sort ? 'sorts' : 'heros');
        w.setTimeout(function () {
          var n = doc.querySelector(x && x.sort ? '#nv [data-k="degats:' + x.sort + '"]' : '#nv .nv-armes .nv-dmg:not([disabled])') || doc.querySelector('#nv .nv-armes .nv-dmg');
          if (n) { n.scrollIntoView({ block: 'center' }); n.focus({ preventScroll: true }); }
        }, 200);
      }, 'cp-lancer'));
      b.appendChild(btn('nv-cp-site', 'Finir quand même', function () { ferme(); finir(); }, 'cp-finir'));
    });
  };

  /* ---------------- vrais dés ---------------- */
  var saisie = null;
  K.saisie = function () { return !!saisie; };
  function champ(b, libelle, max) {
    var lab = el('label', 'nv-cp-champ'), c = el('input');
    c.type = 'number'; c.inputMode = 'numeric'; c.min = '0'; c.max = String(max);
    lab.appendChild(el('span', '', libelle)); lab.appendChild(c); b.appendChild(lab);
    return c;
  }
  function entier(c, lo, hi) { var v = /^\s*-?\d+\s*$/.test(c.value) ? parseInt(c.value, 10) : NaN; return v >= lo && v <= hi ? v : null; }
  /* appelée par le combat à la place du d20 : le total a déjà été saisi */
  K.saisirToucher = function (compte) {
    var s = saisie, c;
    saisie = null; prochaine = null;
    if (!s) return;
    c = s.coup;
    note(c.ref).vrai = 1;
    if (envoyer(attaqueMsg(c, s.total, s.nat, 1), c.nom + ' sur ' + nomDe(c.tgt))) compte();
  };
  /* le panneau s'ouvre avant le lancement du sort : « Annuler » ne dépense rien. lancer() n'est appelée qu'à « Envoyer » */
  K.vrai = function (coup, lancer) {
    ouvre('Vrais dés : ' + coup.nom + ' sur ' + nomDe(coup.tgt), function (b) {
      var total = champ(b, 'Ton total pour toucher', 80), nat = 10, groupe = el('div', 'nv-cp-nat'), deux = [];
      [['1 naturel', 1], ['20 naturel', 20]].forEach(function (x) {
        var k = btn('', x[0], function () { nat = nat === x[1] ? 10 : x[1]; deux.forEach(function (d) { d.b.setAttribute('aria-pressed', nat === d.v ? 'true' : 'false'); }); }, 'nat' + x[1]);
        k.setAttribute('aria-pressed', 'false'); deux.push({ b: k, v: x[1] }); groupe.appendChild(k);
      });
      b.appendChild(groupe);
      b.appendChild(btn('nv-cp-ok nv-go', 'Envoyer au MJ', function () {
        var t = entier(total, -20, 80);
        if (t === null) { NV.annonce('Écris ton total (un nombre entier).'); total.focus(); return; }
        if (!joignable()) return;
        ferme();
        saisie = { coup: coup, total: t, nat: nat };
        try { lancer(); } finally { saisie = null; }
      }, 'cp-ok'));
    });
  };
  /* dégâts d'un coup lancé aux vrais dés : saisir le total, ou lancer ceux du site */
  K.saisirDegats = function (nom, st, parts, lancer) {
    ouvre('Dégâts : ' + nom + ' sur ' + st.cible + (st.crit ? ' (critique)' : ''), function (b) {
      var champs = parts.map(function (p, i) { return champ(b, 'Total de tes dés' + (parts.length > 1 ? ' (' + (p.t || 'part ' + (i + 1)) + ')' : p.t ? ' (' + p.t + ')' : ''), 999); });
      b.appendChild(btn('nv-cp-ok nv-go', 'Envoyer au MJ', function () {
        var par = champs.map(function (c) { return entier(c, 0, 999); });
        if (par.some(function (x) { return x === null; })) { NV.annonce('Écris le total des dégâts (un nombre entier).'); return; }
        if (!joignable()) return;
        ferme(); envoyer({ t: 'dgt', ref: st.ref, par: par, vrais: 1 }, nom);
      }, 'cp-ok'));
      b.appendChild(btn('nv-cp-site', 'Lancer les dés du site', function () { ferme(); lancer(); }, 'cp-site'));
    });
  };

  /* ---------------- réponses du MJ ---------------- */
  var MOTS = { t: 'Touché', c: 'Touché, critique', r: 'Raté', s: 'sauvegarde réussie', e: 'sauvegarde ratée' };
  function reponses() {
    var l = carnet(), k, x, miens, change = false;
    reprendre();
    x = enAttente();
    if (x && l.some(function (r) { return r.ref === x.a.ref; })) oublie(x.a.ref);
    for (k in envois) {
      x = envois[k];
      if (x.dit) continue;
      miens = l.filter(function (r) { return r.ref === k || r.ref.indexOf(k + '.') === 0; });
      if (miens.length && (miens[0].att || miens[0].r === 'w')) {   /* « À valider » chez le MJ : le résultat viendra */
        if (!x.att) { x.att = 1; x.at = Date.now(); change = true; NV.annonce('En attente du MJ', x.nom); }
        continue;
      }
      /* la demande a disparu chez le MJ : on n'attend plus */
      if (x.att && Date.now() - ouvert > 5000 && (!miens.length || (x.t === 'dgt' && !miens[0].att && !miens[0].dg))) {
        x.att = 0; x.dit = 1; x.at = 0; change = true; NV.annonce('La demande n\'est plus en attente chez le MJ.', x.nom);
        continue;
      }
      if (x.t === 'dgt') {
        if (miens.length && miens[0].dg) { x.dit = 1; change = true; NV.annonce(miens[0].why || 'Dégâts appliqués', x.nom); }
      } else if (miens.length) {
        x.dit = 1; change = true;
        NV.annonce(miens[0].r === 'x' ? miens[0].why || 'Refusé' : miens.map(function (r) { var m = MOTS[r.r] || ''; return (r.tgt ? nomDe(r.tgt) + ' : ' : '') + (r.r === 't' && x.t === 'sorz' ? 'touché' : m); }).join(' · '), x.nom);
      }
      if (!x.dit && !x.tard && !x.att && Date.now() - x.at >= PAS_DE_REPONSE) { x.tard = 1; change = true; NV.annonce('Pas encore de réponse du MJ.', x.nom); }
    }
    for (k in envois) if (!envois[k].att && Date.now() - envois[k].at > 3600000) { delete envois[k]; change = true; }
    if (change) { garder(); repeins(); }
  }

  K.actif = actif;
  K.cibles = cibles;
  K.joignable = joignable;
  K.ref = ref;
  K.ferme = ferme;
  K.sig = function () { return actif() ? JSON.stringify([carnet(), Object.keys(envois).filter(function (k) { return !envois[k].dit && !envois[k].att && Date.now() - envois[k].at < PAS_DE_REPONSE; })]) : ''; };
  NV.d.abonne(function () { reponses(); if (dialogue && !actif()) ferme(); });
  w.setInterval(function () { if (NV.actif()) reponses(); }, 700);
})(window);
