/* nv-sorts.js : le lieu « Sorts » de la nouvelle vue joueuse. ES5.
   Toute écriture passe par tylNV.d (emplacement, lancerSort, pv, annuler) ; les jets par tylNV.jets. Contrat : ../CONTRAT.md */
(function (w) {
  'use strict';
  var NV = w.tylNV;
  if (!NV || !NV.section) return;
  var doc = w.document;
  var VERROU = 700;   /* une rafale de touchers ne dépense qu'une fois */
  /* sorts à plusieurs rayons ou projectiles : nombre par lancement (aucune fonction d'app.js ne le donne) */
  var RAYONS = {
    'Scorching Ray': { nom: 'Rayon', n: function (niv) { return 3 + Math.max(0, niv - 2); } },
    'Magic Missile': { nom: 'Projectile', n: function (niv) { return 3 + Math.max(0, niv - 1); } },
    'Eldritch Blast': { nom: 'Rayon', n: function (niv, perso) { return 1 + (perso >= 5 ? 1 : 0) + (perso >= 11 ? 1 : 0) + (perso >= 17 ? 1 : 0); } }
  };
  var SAUV = { FOR: 'Force', DEX: 'Dextérité', CON: 'Constitution', INT: 'Intelligence', SAG: 'Sagesse', CHA: 'Charisme' };
  var mem, vus = 0, liste = null, emplBox = null;
  function neuve(pid) { return { pid: pid, ouverts: {}, niv: {}, cours: {}, filtre: '', confirme: '', verrou: {} }; }
  mem = neuve(null);

  function el(t, c, x) { return NV.el(t, c, x); }
  function bouton(cls, texte, fn, cle, nom) {
    var b = el('button', cls, texte); b.type = 'button';
    if (cle) b.setAttribute('data-k', cle);
    if (nom) b.setAttribute('aria-label', nom);
    b.addEventListener('click', fn);
    return b;
  }
  /* redessine sans faire perdre le focus */
  function redessine(box, fn) {
    var a = doc.activeElement, k = a && box.contains(a) ? a.getAttribute('data-k') : null, i, l;
    box.textContent = '';
    fn(box);
    if (!k) return;
    l = box.querySelectorAll('[data-k]');
    for (i = 0; i < l.length; i++) if (l[i].getAttribute('data-k') === k && !l[i].disabled) { l[i].focus({ preventScroll: true }); return; }
  }
  /* verrou rendu par une minuterie (ordre respecté même si la page est lente) ; chaque toucher ignoré le repousse */
  function fait(cle) { var v = mem.verrou; clearTimeout(v[cle]); v[cle] = setTimeout(function () { delete v[cle]; }, VERROU); }
  function libre(cle) { var pris = !!mem.verrou[cle]; fait(cle); return !pris; }
  function signe(n) { return (n < 0 ? '−' : '+') + Math.abs(n); }
  function suit(e) { if (e.pid !== mem.pid) mem = neuve(e.pid); }
  function repeins() { var e = NV.d.etat(); if (emplBox) peintEmpl(emplBox, e, true); if (liste) peintListe(e, true); }

  /* ---------------- emplacements et caractéristiques de lanceur ---------------- */
  function toucheEmpl(niv, delta, nom) {
    if (!libre('empl' + niv)) return;
    var r = NV.d.emplacement(niv, delta);
    if (!r.ok) NV.annonce(r.raison);
    else NV.annonce(nom + (delta < 0 ? ' : un emplacement dépensé' : ' : un emplacement rendu'), '', { annuler: r.ecriture });
  }
  function rangPips(box, titre, niv, x, nom, ro) {
    var l = el('div', 'nv-so-empl'), p = el('div', 'nv-pips'), i;
    l.appendChild(el('b', '', titre));
    p.setAttribute('role', 'group'); p.setAttribute('aria-label', nom + ' : ' + x.reste + ' sur ' + x.max);
    for (i = 0; i < x.max; i++) (function (i) {
      var plein = i < x.reste;
      var b = bouton('nv-pip' + (plein ? '' : ' nv-off'), '', function () { toucheEmpl(niv, plein ? -1 : 1, nom); }, 'pip:' + niv + ':' + i,
        nom + (plein ? ', disponible : toucher pour dépenser' : ', dépensé : toucher pour récupérer'));
      b.disabled = ro; p.appendChild(b);
    })(i);
    l.appendChild(p); box.appendChild(l);
  }
  function peintEmpl(box, e, forcer) {
    var sig = JSON.stringify([e.pid, e.nom, e.magie, e.emplacements, e.pacte, e.lectureSeule, e.sorts.length]);
    if (!forcer && box.nvSig === sig) return;
    box.nvSig = sig;
    redessine(box, function () {
      if (!e.magie.length && !e.sorts.length && !e.emplacements.length && !e.pacte) { box.appendChild(el('p', 'nv-soft', (e.nom || 'Ce personnage') + ' n\'a pas de sorts.')); return; }
      e.magie.forEach(function (m) {
        var p = el('p', 'nv-so-lanceur nv-num');
        if (e.magie.length > 1) p.appendChild(el('span', 'nv-so-classe', m.classe + ' : '));
        p.appendChild(el('b', '', 'DD ' + m.dd));
        p.appendChild(doc.createTextNode(', attaque '));
        p.appendChild(el('b', '', signe(m.attaque)));
        p.appendChild(doc.createTextNode(', ' + m.abNom));
        box.appendChild(p);
      });
      e.emplacements.forEach(function (x) { rangPips(box, 'Niveau ' + x.niv, x.niv, x, 'Emplacements de niveau ' + x.niv, e.lectureSeule); });
      if (e.pacte) rangPips(box, 'Pacte ' + e.pacte.niv, 'pacte', e.pacte, 'Emplacements de pacte de niveau ' + e.pacte.niv, e.lectureSeule);
      if (!e.sorts.length) box.appendChild(el('p', 'nv-soft', 'Aucun sort sur la fiche pour l\'instant.'));
    });
  }

  /* ---------------- un sort : niveaux, lancement, jets ---------------- */
  function niveaux(e, s) {
    var vus_ = {}, l = [];
    if (!s.niv || s.inne) return l;
    e.emplacements.forEach(function (x) { if (x.niv >= s.niv && x.reste > 0) vus_[x.niv] = 1; });
    if (e.pacte && e.pacte.reste > 0 && e.pacte.niv >= s.niv) vus_[e.pacte.niv] = 1;
    Object.keys(vus_).forEach(function (k) { l.push(+k); });
    return l.sort(function (a, b) { return a - b; });
  }
  function epuise(e, s) { if (s.inne) return !s.inne.reste; return !!s.niv && !!(e.emplacements.length || e.pacte) && !niveaux(e, s).length; }
  function durable(s) { return !/^instant/i.test(s.duree || ''); }
  function concentre(e, s) { return s.conc && e.conc === s.n; }
  function combien(s, niv, e) { var r = RAYONS[s.e]; return r ? r.n(niv, e.niveau) : 1; }
  /* « 1d8 », « 1d8 » : « 2d8 » (mêmes faces réunies ; ce qui porte un bonus reste tel quel) */
  function reunit(l) {
    var out = [], par = {};
    l.forEach(function (d) {
      var m = /^(\d+)d(\d+)$/.exec(d), i;
      if (!m) { out.push(d); return; }
      i = par[m[2]];
      if (i === undefined) { par[m[2]] = out.length; out.push(d); } else out[i] = (parseInt(out[i], 10) + +m[1]) + 'd' + m[2];
    });
    return out.join('+');
  }
  function sig(e) { return JSON.stringify([e.emplacements, e.pacte, e.conc, e.pv, e.bourse, e.sac, e.ressources, e.objets]); }
  function fiche(s, niv, des, e) { return { niv: niv, des: des, max: combien(s, niv, e), a: 0, d: 0, persiste: durable(s), ecrit: false, sig: '', soin: 0, note: '' }; }
  function peut(c, quoi) { return !!c && (c.persiste || (quoi === 'touche' ? c.a < c.max : quoi === 'degats' && c.d < c.max)); }

  function annuleLancement(s, c) {
    var r;
    if (sig(NV.d.etat()) !== c.sig) return { ok: false, raison: 'Ça a changé depuis : je ne peux plus annuler ce lancement.' };
    r = NV.d.annuler(c.n);
    if (r.ok && mem.cours[s.e] === c) { delete mem.cours[s.e]; repeins(); }
    return r;
  }
  function bene(e) { return e.benie ? [['Bénédiction', '1d4']] : []; }

  /* ---------------- Bénédiction : « Qui bénis-tu ? » ---------------- */
  var BENI = 'Bless';
  function niveauBeni(e, s) { var l = niveaux(e, s); return l.indexOf(mem.niv[s.e]) >= 0 ? mem.niv[s.e] : l[0] || s.niv; }
  function ouvreBeni(sid) {
    if (mem.beni && mem.beni.sid === sid) return;
    var b = mem.beni = { sid: sid, sel: {} };
    b.lache = NV.couche(function () { if (mem.beni === b) { mem.beni = null; mem.confirme = ''; repeins(); } });
    repeins();
    var x = liste && liste.corps.querySelector('.nv-so-beni button'); if (x) x.focus();
  }
  function fermeBeni() { var b = mem.beni; if (!b) return; mem.beni = null; b.lache(); }
  function panneauBeni(e, s) {
    var b = mem.beni, d = el('div', 'nv-so-avis nv-so-beni'), max = 2 + niveauBeni(e, s), l = NV.d.beniCibles().liste, noms = el('div', 'nv-so-qui'), ids, n, ok, a = el('div', 'nv-acts');
    d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Qui bénis-tu ?');
    ids = l.map(function (x) { return x.pid; }).filter(function (id) { return b.sel[id]; }).slice(0, max);
    b.sel = {}; ids.forEach(function (id) { b.sel[id] = true; });
    n = ids.length;
    d.appendChild(el('p', '', 'Qui bénis-tu ? ' + n + ' sur ' + max + (max > 1 ? ' cibles.' : ' cible.')));
    l.forEach(function (x) {
      var t = bouton('', x.nom + (x.moi ? ' (toi)' : ''), function () { if (b.sel[x.pid]) delete b.sel[x.pid]; else b.sel[x.pid] = true; repeins(); }, 'beni:' + x.pid);
      t.setAttribute('aria-pressed', b.sel[x.pid] ? 'true' : 'false'); t.disabled = !b.sel[x.pid] && n >= max; noms.appendChild(t);
    });
    d.appendChild(noms);
    ok = bouton('nv-go', 'Lancer ' + s.n, function () {
      var choix = Object.keys(b.sel);
      if (mem.beni !== b || !libre('lancer')) return;   /* un seul lancement */
      fermeBeni(); action(s.e, 'lancer', choix);
    }, 'beni-ok');
    ok.disabled = !n;
    a.appendChild(ok);
    a.appendChild(bouton('', 'Annuler', function () { fermeBeni(); mem.confirme = ''; repeins(); var x = liste.corps.querySelector('[data-k="lancer:' + s.e + '"]'); if (x) x.focus(); }, 'beni-non'));
    d.appendChild(a);
    return d;
  }
  function cercle(s) { return { ecole: s.ecole, effet: s.soin ? 'soin' : s.typeDegats }; }

  /* quoi : 'touche', 'degats' ou 'lancer' ; premier : ce jet vient du lancement lui-même */
  function jette(s, c, quoi, e, premier) {
    var r = RAYONS[s.e], o, j, expr = c.des;
    if (quoi === 'touche') {
      c.a++;
      NV.jets.d20({ nom: 'Toucher, ' + s.n + (c.max > 1 ? ' (' + r.nom.toLowerCase() + ' ' + (((c.a - 1) % c.max) + 1) + ' sur ' + c.max + ')' : ''), type: 'attaque', mods: [['Attaque de sort', s.bonus]].concat(bene(e)) });
      return;
    }
    o = cercle(s); o.genre = 'sort'; o.titre = s.n; o.nom = s.n; o.expr = expr;
    if (expr) {
      c.d++;
      if (c.max > 1) o.nom += ' (' + r.nom.toLowerCase() + ' ' + (((c.d - 1) % c.max) + 1) + ' sur ' + c.max + ')';
      o.unite = s.soin ? 'PV rendus' : 'Dégâts';
      o.critiquable = !!s.attaque;
    }
    o.ecriture = function () { return c.n; };
    if (premier && c.ecrit) o.annulable = function () { return annuleLancement(s, c); };
    j = NV.jets.des(o);
    if (s.soin && expr && j) c.soin = j.total;
  }

  /* combat Simplifié : la cible se choisit AVANT toute dépense ; rend vrai si la suite a été prise en main */
  function viser(sid, quoi, vrai) {
    vrai = vrai || mem.vrai === sid;
    var K = NV.coups, e = NV.d.etat(), s = e.sorts.filter(function (x) { return x.e === sid; })[0], c, st, niv, l;
    if (!K || !K.actif() || !s || e.lectureSeule) return false;
    var zone = !s.attaque && s.des && !s.soin && (s.sauvegarde || sid === 'Magic Missile');
    if (!zone && !(s.attaque && s.des)) return false;
    c = oublieSiPerdu(s, e);
    if (quoi === 'degats' && s.attaque) {
      st = K.degats(s.n, sid);
      if (!st) return false;
      if (st.bloque) { NV.annonce(st.raison); return true; }
      if (!K.joignable() || !libre('jet' + sid + quoi)) return true;
      if (!c) c = mem.cours[sid] = fiche(s, st.niv || s.niv, s.des, e);
      c.d = Math.min(c.d, c.max - 1);
      var parts = [{ d: c.des, t: s.typeDegats || '' }];   /* un sort : un seul total */
      var lancer = function () { NV.jets.critique(st.crit); K.avec({ t: 'dgt', ref: st.ref, nom: s.n, parts: parts, vrais: st.vrai }, function () { jette(s, c, 'degats', NV.d.etat()); }); repeins(); };
      if (st.vrai) K.saisirDegats(s.n, st, parts, lancer); else lancer();
      return true;
    }
    if (s.conc && e.conc && e.conc !== s.n && mem.confirme !== sid) { mem.vrai = vrai ? sid : null; return false; }   /* d'abord « Lancer quand même » */
    mem.vrai = null;
    if (!K.joignable()) return true;
    if (s.attaque) {
      K.viser(s.n, function (cible) {
        /* un sort déjà payé garde son niveau, même sans emplacement restant */
        var x = NV.d.etat(), y = mem.cours[sid], suite = y && (peut(y, 'touche') || concentre(x, s));
        var coup = { t: 'atq', ref: K.ref(), tgt: cible.id, nom: s.n, sort: sid, niv: !s.niv ? 0 : suite ? y.niv : niveauBeni(x, s) };
        (vrai ? K.vrai : K.avec)(coup, function () { action(sid, 'touche', null, true); });
      });
      return true;
    }
    l = niveaux(e, s); niv = l.indexOf(mem.niv[sid]) >= 0 ? mem.niv[sid] : l[0] || s.niv;
    if (c && c.persiste) niv = c.niv || niv;
    function partir(coup) { coup.t = 'sorz'; coup.ref = K.ref(); coup.sort = sid; coup.niv = niv; coup.nom = s.n; coup.type = s.typeDegats || ''; K.avec(coup, function () { action(sid, quoi, null, true, coup.tirs); }); }
    if (sid === 'Magic Missile') K.repartir(s.n, combien(s, niv, e), function (tirs) { partir({ tirs: tirs }); });
    else K.plusieurs(s.n, function (ids) { partir({ cibles: ids }); });
    return true;
  }
  /* concentration perdue : le lancement ne vaut plus, il faudra relancer le sort */
  function oublieSiPerdu(s, e) {
    var c = mem.cours[s.e];
    if (c && s.conc && c.persiste && e.conc !== s.n) { delete mem.cours[s.e]; c = undefined; }
    return c;
  }
  function action(sid, quoi, cibles, vise, tirs) {
    var e = NV.d.etat(), s, c, r, niv, opts, choix, l;
    s = e.sorts.filter(function (x) { return x.e === sid; })[0];
    if (!s) return;
    if (!vise && viser(sid, quoi)) return;
    if (e.lectureSeule) { NV.annonce(e.raison); return; }
    c = oublieSiPerdu(s, e);
    if (sid === BENI && c && (cibles || !concentre(e, s))) { delete mem.cours[sid]; c = undefined; }
    if (quoi === 'lancer') { if (c && c.persiste && c.des) quoi = 'degats'; }
    if (peut(c, quoi)) { if (libre('jet' + sid + quoi)) { jette(s, c, quoi, e); repeins(); } return; }
    if (concentre(e, s) && (quoi === 'touche' || s.des)) {   /* le sort est déjà actif : aucune nouvelle dépense */
      if (!libre('jet' + sid + quoi)) return;
      c = mem.cours[sid] = fiche(s, s.niv, s.des, e);
      c.note = 'Niveau du lancement non retenu : dés du niveau de base.';
      jette(s, c, quoi, e); repeins(); return;
    }
    if (s.conc && e.conc && e.conc !== s.n && mem.confirme !== sid) { mem.confirme = sid; repeins(); return; }
    if (sid === BENI && !cibles) { ouvreBeni(sid); return; }
    if (!cibles && !libre('lancer')) return;
    l = niveaux(e, s); choix = mem.niv[sid];
    niv = choix && l.indexOf(choix) >= 0 ? choix : l[0];
    opts = s.inne ? { niv: s.niv } : niv ? { niv: niv } : {};
    if (cibles) opts.cibles = cibles;
    r = NV.d.lancerSort(sid, opts);
    mem.confirme = '';
    if (!r.ok) { NV.annonce(r.raison); repeins(); return; }
    e = NV.d.etat();
    c = mem.cours[sid] = fiche(s, r.niv, reunit(r.des.map(function (x) { return x.d; })), e);
    if (NV.coups) NV.coups.niveau(r.niv);   /* le niveau réellement dépensé part avec l'attaque */
    c.ecrit = r.ecrit && NV.d.annulable();
    c.n = r.ecriture;
    c.sig = sig(e);
    if (tirs) { c.max = 1; c.des = tirs.length + 'd4+' + tirs.length; }   /* tous les projectiles d'un coup */
    if (r.niv > s.niv && !RAYONS[sid]) {
      if (!c.des) c.note = 'Lancé au niveau ' + r.niv + ' : l\'effet en plus est écrit dans la description.';
      else if (c.des.replace(/\s/g, '') === s.des.replace(/\s/g, '')) c.note = 'Au niveau ' + r.niv + ', les dés restent les mêmes : lis la description pour le reste.';
    }
    jette(s, c, quoi === 'touche' ? 'touche' : 'degats', e, true);
    repeins();
    fait('lancer');
    /* le bouton « Me soigner » doit se voir au-dessus du panneau de résultat */
    if (c.soin) montreCours(sid);
  }

  function montreCours(sid) {
    var l = liste ? liste.corps.querySelectorAll('[data-sort]') : [], i, n;
    for (i = 0; i < l.length; i++) if (l[i].getAttribute('data-sort') === sid) { n = l[i].querySelector('.nv-so-cours'); if (n) n.scrollIntoView({ block: 'center' }); }
  }
  function soigne(s, c) {
    var n = c.soin, r;
    if (!n || !libre('soin' + s.e)) return;
    r = NV.d.pv(n, { soin: s.n });
    if (!r.ok) { NV.annonce(r.raison); return; }
    c.soin = 0;
    NV.annonce('+' + n + ' PV pour toi', '', { annuler: r.ecriture });
    repeins();
  }

  /* ---------------- la liste ---------------- */
  function vignette(s) {
    var c = el('canvas', 'nv-so-vg');
    c.width = c.height = 46; c.setAttribute('aria-hidden', 'true'); c.title = s.ecole;
    if (w.Des && w.Des.vignette) { try { w.Des.vignette(c, s.ecole, s.soin ? 'soin' : s.typeDegats, 1, 46); vus++; } catch (x) { /* pas de cercle : la ligne reste lisible */ } }
    return c;
  }
  function resume(s) {
    var l = [], t = String(s.temps || '').replace(/^1 /, '');
    if (t) l.push(t.charAt(0).toUpperCase() + t.slice(1));
    if (s.conc) l.push('concentration');
    if (s.rituel) l.push('rituel');
    if (s.des) l.push(s.soin ? 'soigne ' + s.des : s.des + (s.typeDegats ? ' ' + s.typeDegats : ''));
    if (s.inne) l.push(s.inne.reste + ' sur ' + s.inne.max + (s.inne.max > 1 ? ' utilisations' : ' utilisation') + (s.inne.recharge === 'c' ? ' (repos court)' : ' (repos long)'));
    if (s.sauvegarde) l.push('sauvegarde ' + (SAUV[s.sauvegarde] || s.sauvegarde) + ' DD ' + s.dd);
    return l.join(', ');
  }
  function ligne(box, e, s) {
    var li = el('li', 'nv-so-sort'), rang = el('div', 'nv-so-rang'), tete, txt, acts, c = mem.cours[s.e], ouvert = !!mem.ouverts[s.e], l = niveaux(e, s), vide = epuise(e, s) && !peut(c, 'degats') && !peut(c, 'touche') && !concentre(e, s), det, idd = 'nv-so-d-' + s.e.replace(/\W/g, '-');
    li.setAttribute('data-sort', s.e);
    tete = bouton('nv-so-tete', '', function () { mem.ouverts[s.e] = !mem.ouverts[s.e]; repeins(); }, 'tete:' + s.e);
    tete.setAttribute('aria-expanded', ouvert ? 'true' : 'false'); tete.setAttribute('aria-controls', idd);
    tete.appendChild(vignette(s));
    txt = el('span', 'nv-so-txt'); txt.appendChild(el('b', '', s.n)); txt.appendChild(el('span', 'nv-soft', resume(s))); tete.appendChild(txt);
    rang.appendChild(tete);
    acts = el('div', 'nv-acts');
    function b(texte, quoi, nom) { var x = bouton('', texte, function () { action(s.e, quoi); }, quoi + ':' + s.e, nom); x.disabled = e.lectureSeule; if (vide) x.className = 'nv-so-vide'; acts.appendChild(x); }
    var st = s.attaque && s.des && NV.coups && NV.coups.actif() ? NV.coups.degats(s.n, s.e) : null;
    if (s.attaque) {
      b('Toucher ' + signe(s.bonus), 'touche', 'Toucher ' + signe(s.bonus) + ', ' + s.n);
      if (s.des) b(st && !st.bloque && st.crit ? 'Dégâts critiques' : 'Dégâts', 'degats', 'Dégâts, ' + s.n);
      if (st) {
        if (st.bloque) acts.lastChild.disabled = true;
        var v = bouton('nv-cp-vrais', 'Vrais dés', function () { if (NV.coups.joignable()) viser(s.e, 'touche', true); }, 'vrai:' + s.e, 'Vrais dés, ' + s.n);
        v.disabled = e.lectureSeule; acts.appendChild(v);
      }
    } else if (concentre(e, s) && s.des) b(s.soin ? 'Soins' : 'Dégâts', 'degats', (s.soin ? 'Soins, ' : 'Dégâts, ') + s.n);
    else b(vide ? 'Épuisé' : 'Lancer', 'lancer', (vide ? 'Épuisé, ' : 'Lancer ') + s.n);
    rang.appendChild(acts); li.appendChild(rang);
    if (st) li.appendChild(el('p', 'nv-cp-raison', st.bloque ? 'Dégâts : ' + st.raison : 'Touché : ' + st.cible + (st.crit ? ' (critique)' : '') + '.'));

    if (l.length > 1 && (s.superieur || RAYONS[s.e])) {
      var g = el('div', 'nv-so-niv'), choisi = l.indexOf(mem.niv[s.e]) >= 0 ? mem.niv[s.e] : l[0];
      g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Niveau d\'emplacement pour ' + s.n);
      g.appendChild(el('span', 'nv-soft', 'Au niveau'));
      l.forEach(function (n) {
        var x = bouton('', String(n), function () { mem.niv[s.e] = n; if (c && !c.persiste) delete mem.cours[s.e]; repeins(); }, 'niv:' + s.e + ':' + n, 'Niveau ' + n);
        x.setAttribute('aria-pressed', n === choisi ? 'true' : 'false'); g.appendChild(x);
      });
      li.appendChild(g);
    }
    if (mem.confirme === s.e && e.conc && e.conc !== s.n) {
      var q = el('div', 'nv-so-avis'); q.setAttribute('role', 'alert');
      q.appendChild(el('p', '', 'Tu te concentres sur ' + e.conc + '. Lancer ' + s.n + ' y mettra fin.'));
      q.appendChild(bouton('nv-go', 'Lancer quand même', function () { action(s.e, s.attaque ? 'touche' : 'lancer'); }, 'oui:' + s.e));
      q.appendChild(bouton('', 'Garder ' + e.conc, function () { mem.confirme = ''; repeins(); }, 'non:' + s.e));
      li.appendChild(q);
    }
    if (mem.beni && mem.beni.sid === s.e) li.appendChild(panneauBeni(e, s));
    if (c && s.niv > 0) li.appendChild(enCours(e, s, c));   /* sort mineur : rien à terminer (la concentration a son bandeau) */
    det = el('div', 'nv-so-desc'); det.id = idd; det.hidden = !ouvert;
    if (ouvert) {
      det.appendChild(el('p', 'nv-soft', [s.niv ? 'Niveau ' + s.niv : 'Sort mineur', s.ecole, s.portee && 'portée ' + s.portee, s.duree && 'durée ' + s.duree].filter(Boolean).join(', ')));
      det.appendChild(el('p', 'nv-so-pre', s.texte));
      if (s.superieur) det.appendChild(el('p', 'nv-so-pre', s.superieur));
    }
    li.appendChild(det);
    box.appendChild(li);
  }
  function enCours(e, s, c) {
    var d = el('div', 'nv-so-cours'), r = RAYONS[s.e], t = [];
    d.appendChild(el('b', '', c.persiste ? 'Sort actif' + (c.niv ? ' (niveau ' + c.niv + ')' : '') : 'Lancé' + (c.niv ? ' au niveau ' + c.niv : '')));
    if (c.max > 1) {
      if (s.attaque) t.push('attaques ' + Math.min(c.a, c.max) + ' sur ' + c.max);
      t.push(r.nom.toLowerCase() + 's ' + Math.min(c.d, c.max) + ' sur ' + c.max);
    }
    if (s.sauvegarde) t.push('la cible fait une sauvegarde de ' + (SAUV[s.sauvegarde] || s.sauvegarde) + ' DD ' + s.dd);
    if (c.persiste) t.push('rejouer les dés ne dépense rien');
    if (c.des) t.unshift('dés : ' + c.des.replace(/\+/g, ' + ') + (s.typeDegats && !s.soin ? ' ' + s.typeDegats : ''));
    if (t.length) d.appendChild(el('p', 'nv-num', t.join(', ')));
    if (c.note) d.appendChild(el('p', 'nv-so-note', c.note));
    var a = el('div', 'nv-acts');
    if (c.max > 1 && !s.attaque && c.d < c.max) a.appendChild(bouton('nv-go', r.nom + ' suivant', function () { action(s.e, 'degats'); }, 'suite:' + s.e));
    if (c.soin && e.pv.modifiable) a.appendChild(bouton('nv-go', 'Me soigner (+' + c.soin + ' PV)', function () { soigne(s, c); }, 'soin:' + s.e));
    if (c.ecrit && c.n === NV.d.derniere() && c.sig === sig(e)) a.appendChild(bouton('', 'Annuler le lancement', function () {
      var x = annuleLancement(s, c);
      if (x.ok) { if (NV.jets.ferme) NV.jets.ferme(); NV.annonce('Lancement annulé'); } else NV.annonce(x.raison);
    }, 'annule:' + s.e));
    a.appendChild(bouton('', 'Terminer', function () {
      var r;
      delete mem.cours[s.e];
      if (concentre(NV.d.etat(), s)) {   /* « Terminer » un sort sous concentration y met fin */
        r = NV.d.finConcentration();
        if (r.ok) NV.annonce('Concentration terminée', s.n, { annuler: r.ecriture }); else NV.annonce(r.raison);
      }
      repeins();
    }, 'fin:' + s.e, 'Terminer ' + s.n + (concentre(e, s) ? ' : arrête la concentration' : '')));
    d.appendChild(a);
    return d;
  }

  function sansAccent(t) { return String(t).toLowerCase().replace(/[àâä]/g, 'a').replace(/[éèêë]/g, 'e').replace(/[îï]/g, 'i').replace(/[ôö]/g, 'o').replace(/[ûùü]/g, 'u').replace(/ç/g, 'c'); }
  function groupes(e, l) {
    var out = [], deck = [], par = {};
    l.forEach(function (s) {
      if (e.deck && s.deck) deck.push(s);
      else (par[s.niv] = par[s.niv] || []).push(s);
    });
    if (deck.length) out.push({ titre: 'Deck : ' + e.deck.nom + (e.deck.appliquer ? ' (à appliquer)' : ''), l: deck.sort(function (a, b) { return a.niv - b.niv; }) });
    Object.keys(par).sort(function (a, b) { return a - b; }).forEach(function (n) { out.push({ titre: +n ? 'Niveau ' + n : 'Sorts mineurs', l: par[n] }); });
    return out;
  }
  function peintListe(e, forcer) {
    var box = liste.corps, k, cle;
    liste.champ.parentNode.hidden = e.sorts.length <= 8;
    liste.decks.hidden = !e.nbDecks;
    if (e.sorts.length <= 8) mem.filtre = '';
    for (k in mem.cours) if (!e.sorts.some(function (s) { return s.e === k && (!s.conc || e.conc === s.n); })) delete mem.cours[k];
    cle = JSON.stringify([e.pid, e.sorts, e.emplacements, e.pacte, e.conc, e.deck, e.lectureSeule, e.pv, e.niveau, e.bourse, e.sac, e.ressources, e.objets, NV.coups ? NV.coups.sig() : '']);
    if (!forcer && box.nvSig === cle && liste.des === !!w.Des) return;
    box.nvSig = cle; liste.des = !!w.Des;
    redessine(box, function () {
      var f = sansAccent(mem.filtre), l = e.sorts.filter(function (s) { return !f || sansAccent(s.n).indexOf(f) >= 0; });
      if (!l.length) { box.appendChild(el('p', 'nv-soft', 'Aucun sort ne porte ce nom.')); return; }
      groupes(e, l).forEach(function (g) {
        box.appendChild(el('h3', 'nv-so-grp', g.titre));
        var u = el('ul'); box.appendChild(u);
        g.l.forEach(function (s) { ligne(u, e, s); });
      });
    });
  }

  /* lancement abandonné (jamais enregistré) : la carte ne le montre plus comme lancé */
  if (NV.d && NV.d.surAbandon) NV.d.surAbandon(function (nums) {
    var k;
    for (k in (mem && mem.cours || {})) if (nums.indexOf(mem.cours[k].n) >= 0) delete mem.cours[k];
    repeins();
  });
  NV.section({ id: 'nv-sorts-empl', lieu: 'sorts', col: 2, ordre: 50, titre: 'Sorts',
    monte: function (box) { emplBox = box; box.nvSig = null; },
    maj: function (e) { suit(e); peintEmpl(emplBox, e); } });
  NV.section({ id: 'nv-sorts-liste', lieu: 'sorts', col: 2, ordre: 60, titre: 'Mes sorts prêts',
    visible: function (e) { return e.sorts.length > 0; },
    monte: function (box) {
      var lab = el('label', 'nv-so-cherche'), champ = el('input'), corps = el('div'), decks;
      champ.type = 'search'; champ.setAttribute('aria-label', 'Chercher un sort'); champ.placeholder = 'Chercher'; champ.autocomplete = 'off';
      champ.value = mem.filtre;
      champ.addEventListener('input', function () { mem.filtre = champ.value; peintListe(NV.d.etat(), true); });
      lab.appendChild(champ); box.appendChild(lab);
      decks = bouton('nv-so-decks', 'Mes decks', function () { var r = NV.d.ouvrirDecks(); if (!r.ok) NV.annonce(r.raison); });
      box.appendChild(decks); box.appendChild(corps);
      liste = { champ: champ, decks: decks, corps: corps, des: false };
    },
    maj: function (e) { suit(e); peintListe(e); } });
})(window);
