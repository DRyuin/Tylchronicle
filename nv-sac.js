/* nv-sac.js : le lieu « Sac » de la nouvelle vue joueuse (bourse, objets magiques, sac). ES5.
   Toute écriture passe par tylNV.d (bourse, charge, harmoniser, sacQte, sacUtiliser, annuler). Contrat : ../CONTRAT.md */
(function (w) {
  'use strict';
  var NV = w.tylNV;
  if (!NV || !NV.section) return;
  var doc = w.document;
  var VERROU = 700;
  var PIECES = [['pp', 'Platine'], ['po', 'Or'], ['pe', 'Électrum'], ['pa', 'Argent'], ['pc', 'Cuivre']];
  var mem = { pid: null, piece: '', autres: false, ouverts: {}, verrou: {} };
  var bourse = null, objBox = null, sacBox = null, sacForm = null;
  var brouillon = { pid: null, v: '' };

  function el(t, c, x) { return NV.el(t, c, x); }
  function bouton(cls, texte, fn, cle, nom) {
    var b = el('button', cls, texte); b.type = 'button';
    if (cle) b.setAttribute('data-k', cle);
    if (nom) b.setAttribute('aria-label', nom);
    b.addEventListener('click', fn);
    return b;
  }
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
  function suit(e) { if (e.pid !== mem.pid) mem = { pid: e.pid, piece: '', autres: false, ouverts: {}, verrou: {} }; }
  function neuf(box, v) { var s = JSON.stringify(v); if (box.nvSig === s) return false; box.nvSig = s; return true; }
  function dit(r, texte, sous) { if (!r.ok) NV.annonce(r.raison); else if (texte) NV.annonce(texte, sous || '', { annuler: r.ecriture }); }

  /* ---------------- bourse ---------------- */
  function nomPiece(k) { return PIECES.filter(function (p) { return p[0] === k; })[0][1]; }
  function change(n) {
    var k = mem.piece, e = NV.d.etat(), r;
    if (!k) return;
    if (n < 0 && e.bourse[k] + n < 0) { NV.annonce('Tu n\'as que ' + e.bourse[k] + ' ' + k + '.'); return; }
    r = NV.d.bourse(k, n);
    dit(r, nomPiece(k) + ' : ' + (n < 0 ? '−' : '+') + Math.abs(n), r.ok ? 'Il te reste ' + r.reste + ' ' + k : '');
    if (r.ok) bourse.montant.value = '';
  }
  function libreMontant(sens) {
    var v = bourse.montant.value.replace(/\s/g, ''), n = /^\d{1,7}$/.test(v) ? parseInt(v, 10) : 0;
    if (!n) { NV.annonce('Écris un nombre de pièces.'); bourse.montant.focus(); return; }
    if (!libre('montant' + sens + n)) return;
    change(sens * n);
  }
  function monteBourse(box) {
    var coins = el('div', 'nv-bo'), autres, pas = el('div', 'nv-bo-pas'), m = el('input');
    box.appendChild(coins);
    autres = bouton('nv-bo-autres', 'Autres pièces', function () { mem.autres = !mem.autres; if (!mem.autres && (mem.piece === 'pp' || mem.piece === 'pe')) mem.piece = ''; peintBourse(NV.d.etat()); });
    box.appendChild(autres);
    pas.id = 'nv-bo-pas'; pas.setAttribute('role', 'group');
    [-10, -1, 1, 10].forEach(function (n) { var b = bouton('nv-num', (n < 0 ? '−' : '+') + Math.abs(n), function () { change(n); }); b.setAttribute('data-pas', n); pas.appendChild(b); });
    m.type = 'text'; m.setAttribute('inputmode', 'numeric'); m.maxLength = 7; m.setAttribute('aria-label', 'Montant libre'); m.placeholder = 'Montant'; m.autocomplete = 'off';
    pas.appendChild(m);
    pas.appendChild(bouton('', 'Gagner', function () { libreMontant(1); }));
    pas.appendChild(bouton('', 'Payer', function () { libreMontant(-1); }));
    box.appendChild(pas);
    bourse = { coins: coins, autres: autres, pas: pas, montant: m };
  }
  function peintBourse(e) {
    var c = e.bourse, rares = c.pp > 0 || c.pe > 0;
    redessine(bourse.coins, function (box) {
      PIECES.forEach(function (p) {
        var k = p[0];
        if ((k === 'pp' || k === 'pe') && !(c[k] > 0 || mem.autres)) return;
        var b = bouton('nv-bo-piece', '', function () { if (mem.piece !== k) bourse.montant.value = ''; mem.piece = mem.piece === k ? '' : k; peintBourse(NV.d.etat()); }, 'piece:' + k, p[1] + ' : ' + c[k]);
        b.appendChild(el('b', 'nv-num', String(c[k]))); b.appendChild(el('span', '', p[1]));
        b.setAttribute('aria-expanded', mem.piece === k ? 'true' : 'false'); b.setAttribute('aria-controls', 'nv-bo-pas'); b.setAttribute('data-piece', k);
        box.appendChild(b);
      });
    });
    bourse.autres.hidden = c.pp > 0 && c.pe > 0;
    bourse.autres.textContent = mem.autres ? 'Cacher les autres pièces' : 'Autres pièces';
    bourse.autres.setAttribute('aria-expanded', mem.autres ? 'true' : 'false');
    if (rares && c.pp > 0 && c.pe > 0) bourse.autres.hidden = true;
    bourse.pas.hidden = !mem.piece || e.lectureSeule;
    if (mem.piece) {
      bourse.pas.setAttribute('aria-label', 'Changer : ' + nomPiece(mem.piece));
      [].forEach.call(bourse.pas.querySelectorAll('[data-pas]'), function (b) { b.disabled = c[mem.piece] + (+b.getAttribute('data-pas')) < 0; });
    }
  }

  /* ---------------- objets magiques ---------------- */
  function chargeDe(id) { return NV.d.etat().objets.filter(function (o) { return o.id === id; })[0]; }
  /* les dés du pouvoir visible sont tirés d'abord (comme la potion), puis la charge est dépensée ; « pair / impair » : le d20 décide de l'effet */
  function utiliserObjet(id) {
    var o = chargeDe(id), e = NV.d.etat(), r, apres = '', c, j, expr;
    if (!libre('obj' + id)) return;
    if (!o || !o.charges) return;
    if (e.lectureSeule || !o.charges.reste) { NV.annonce(e.raison || 'Plus de charge.'); return; }
    c = o.charges; expr = o.effet ? '1d20' : o.de;
    function annuler() {
      var n = chargeDe(id);
      if (!n || JSON.stringify([n.charges, NV.d.etat().pv]) !== apres) return { ok: false, raison: 'Ça a changé depuis : je ne peux plus annuler.' };
      return NV.d.annuler(r.ecriture);
    }
    j = NV.jets.des({ nom: o.nom, titre: o.nom, expr: expr, unite: 'Total', genre: 'objet', charges: [c.reste - 1, c.max], critiquable: false, annulable: annuler,
      dit: o.effet ? function (n) { return n % 2 ? 'Impair : désavantage à ton prochain jet' : 'Pair : avantage à ton prochain jet'; } : null,
      ecriture: function () { return r && r.ecriture; } });
    r = NV.d.charge(id, -1, o.effet ? { d20: j.total } : null);
    if (!r.ok) { if (NV.jets.ferme) NV.jets.ferme(); NV.annonce(r.raison); return; }
    apres = JSON.stringify([chargeDe(id).charges, NV.d.etat().pv]);
    fait('obj' + id);
  }
  /* mention visible jusqu'au prochain jet ; sur grand écran les trois lieux sont côte à côte : une seule suffit */
  function mention(id, lieu, col, ordre) {
    var p = null;
    NV.section({ id: id, lieu: lieu, col: col, ordre: ordre,
      visible: function (e) { return !!e.fortune && (lieu === 'heros' || !(w.matchMedia && w.matchMedia('(min-width:1180px)').matches)); },
      monte: function (b) { p = el('p', 'nv-benie nv-fortune'); p.setAttribute('role', 'status'); b.appendChild(p); },
      maj: function (e) {
        var f = e.fortune, t;
        if (!f) return;
        t = 'Prochain jet : ' + (f.a && f.d ? 'normal (avantage et désavantage)' : f.a ? 'avantage' : 'désavantage') + ', ' + f.nom;
        if (p.textContent !== t) p.textContent = t;
      } });
  }
  mention('nv-fortune', 'heros', 2, -1);
  mention('nv-fortune-sorts', 'sorts', 2, 1);
  mention('nv-fortune-sac', 'sac', 3, 5);
  function toucheCharge(id, delta, nom) {
    if (!libre('obj' + id)) return;
    dit(NV.d.charge(id, delta), nom + (delta < 0 ? ' : une charge dépensée' : ' : une charge rendue'));
  }
  function peintObjets(e) {
    if (!neuf(objBox, [e.objets, e.lectureSeule, mem.ouverts])) return;
    redessine(objBox, function (box) {
      e.objets.forEach(function (o, ix) {
        var d = el('div', 'nv-ob'), rang = el('div', 'nv-row'), t = el('div'), a = el('div', 'nv-acts'), long = o.desc.length > 140, ouvert = !!mem.ouverts[o.id];
        t.appendChild(el('b', '', o.nom));
        if (o.desc) t.appendChild(el('p', 'nv-soft nv-ob-desc' + (long && !ouvert ? ' nv-court' : ''), o.desc));
        if (long) {
          var v = bouton('nv-ob-plus', ouvert ? 'Réduire' : 'Tout lire', function () { mem.ouverts[o.id] = !ouvert; peintObjets(NV.d.etat()); }, 'plus:' + ix, (ouvert ? 'Réduire ' : 'Tout lire : ') + o.nom);
          v.setAttribute('aria-expanded', ouvert ? 'true' : 'false'); t.appendChild(v);
        }
        rang.appendChild(t);
        if (o.charges) {
          var u = bouton('', o.charges.reste ? 'Utiliser' : 'Épuisé', function () { utiliserObjet(o.id); }, 'obj:' + ix, 'Utiliser ' + o.nom);
          u.disabled = e.lectureSeule || !o.charges.reste; a.appendChild(u);
        }
        if (o.harmonisable) {
          var h = bouton('', o.harmonise ? 'Harmonisé' : 'Harmoniser', function () {
            if (!libre('harmo' + o.id)) return;
            var r = NV.d.harmoniser(o.id, !o.harmonise);
            NV.annonce(r.ok ? r.message || 'Demande envoyée au MJ' : r.raison);
          }, 'harmo:' + ix, (o.harmonise ? 'Harmonisé, toucher pour arrêter : ' : 'Harmoniser ') + o.nom);
          h.setAttribute('aria-pressed', o.harmonise ? 'true' : 'false'); h.disabled = e.lectureSeule; a.appendChild(h);
        }
        if (a.firstChild) rang.appendChild(a);
        d.appendChild(rang);
        if (o.charges) {
          var p = el('div', 'nv-pips'), i;
          p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'Charges de ' + o.nom + ' : ' + o.charges.reste + ' sur ' + o.charges.max);
          for (i = 0; i < o.charges.max && i < 20; i++) (function (i) {
            var plein = i < o.charges.reste;
            var b = bouton('nv-pip' + (plein ? '' : ' nv-off'), '', function () { toucheCharge(o.id, plein ? -1 : 1, o.nom); }, 'chg:' + ix + ':' + i, 'Charge ' + (plein ? 'disponible : toucher pour dépenser' : 'dépensée : toucher pour récupérer'));
            b.disabled = e.lectureSeule; p.appendChild(b);
          })(i);
          d.appendChild(p);
          if (o.charges.max > 20) d.appendChild(el('p', 'nv-num', o.charges.reste + ' charges sur ' + o.charges.max));
          if (o.charges.recharge) d.appendChild(el('p', 'nv-soft', o.charges.recharge === 'c' ? 'Revient au repos court.' : 'Revient au repos long.'));
        }
        box.appendChild(d);
      });
    });
  }

  /* ---------------- sac ---------------- */
  function boisson(o) { return o.type === 'soin' || /^(potion|fiole|élixir|philtre)/i.test(o.nom); }
  function utiliser(i, nom) {
    var e = NV.d.etat(), o = e.sac.filter(function (x) { return x.i === i; })[0], j, r, apres;
    if (!libre('use' + i + nom)) return;
    if (!o || o.nom !== nom) { NV.annonce('Ton sac a changé : recommence.'); return; }
    if (e.lectureSeule) { NV.annonce(e.raison); return; }
    if (o.qte < 1) { NV.annonce('Il n\'en reste plus.'); return; }
    if (o.soin && o.de) {   /* le dé est tiré d'abord : l'objet et les PV partent ensemble, et s'annulent ensemble */
      j = NV.jets.des({ nom: o.nom, expr: o.de, unite: 'PV rendus', critiquable: false, annulable: e.combat ? false : function () {
        if (JSON.stringify([NV.d.etat().sac, NV.d.etat().pv]) !== apres) return { ok: false, raison: 'Ça a changé depuis : je ne peux plus annuler.' };
        return NV.d.annuler(r.ecriture);
      } });
      r = NV.d.sacUtiliser(i, { total: j.total, nom: nom });
      if (!r.ok) { if (NV.jets.ferme) NV.jets.ferme(); NV.annonce(r.raison); return; }
      e = NV.d.etat(); apres = JSON.stringify([e.sac, e.pv]);
      fait('use' + i + nom);
      return;
    }
    r = NV.d.sacUtiliser(i, { nom: nom });
    if (!r.ok) { NV.annonce(r.raison); return; }
    if (r.de) NV.jets.des({ nom: nom, expr: r.de, unite: 'Total', critiquable: false });
    else dit(r, nom + ' : ' + r.qte + (r.qte > 1 ? ' restants' : ' restant'));
  }
  function monteSac(box) {
    var liste = el('div'), f = el('form', 'nv-sac-neuf'), i = el('input'), b = el('button', '', 'Ajouter');
    i.type = 'text'; i.id = 'nv-sac-neuf'; i.maxLength = 200; i.autocomplete = 'off'; i.placeholder = 'Ajouter un objet'; i.setAttribute('aria-label', 'Ajouter un objet');
    b.type = 'submit'; f.appendChild(i); f.appendChild(b);
    f.addEventListener('submit', function (ev) {
      var r, t = i.value;
      ev.preventDefault();
      r = NV.d.sacAjouter(t);
      if (r.ok) i.value = brouillon.v = '';
      dit(r, 'Ajouté à ton sac');
    });
    i.addEventListener('input', function () { brouillon = { pid: NV.d.etat().pid, v: i.value }; });
    box.appendChild(liste); box.appendChild(f);
    sacBox = liste; liste.nvSig = null; sacForm = f;
  }
  function peintSac(e) {
    if (sacForm) {
      sacForm.hidden = e.lectureSeule;
      var champ = sacForm.querySelector('input');
      if (!champ.value && brouillon.v && brouillon.pid === e.pid) champ.value = brouillon.v;
    }
    if (!neuf(sacBox, [e.sac, e.lectureSeule])) return;
    redessine(sacBox, function (box) {
      var u = el('ul');
      e.sac.forEach(function (o) {
        var li = el('li', 'nv-row'), t = el('div'), a = el('div', 'nv-acts');
        t.appendChild(el('b', '', o.nom)); t.appendChild(el('p', 'nv-soft nv-num', 'Quantité : ' + o.qte)); li.appendChild(t);
        if (o.utilisable) {
          var b = bouton('', boisson(o) ? 'Boire' : 'Utiliser', function () { utiliser(o.i, o.nom); }, 'use:' + o.i, (boisson(o) ? 'Boire : ' : 'Utiliser : ') + o.nom);
          b.disabled = e.lectureSeule || !o.qte; a.appendChild(b);
        }
        [[-1, '−', 'Retirer : '], [1, '+', 'Ajouter : ']].forEach(function (x) {
          var q = bouton('nv-sac-pm', x[1], function () { dit(NV.d.sacQte(o.i, x[0], o.nom), o.nom + (x[0] < 0 ? ' : un de moins' : ' : un de plus')); }, 'q' + x[0] + ':' + o.i, x[2] + o.nom);
          q.disabled = e.lectureSeule || (x[0] < 0 && !o.qte); a.appendChild(q);
        });
        var s = bouton('nv-sac-pm', '×', function () { if (libre('sup' + o.i + o.nom)) dit(NV.d.sacRetirer(o.i, o.nom), o.nom + ' : supprimé du sac'); }, 'sup:' + o.i, 'Supprimer : ' + o.nom);
        s.disabled = e.lectureSeule; a.appendChild(s);
        li.appendChild(a); u.appendChild(li);
      });
      if (!e.sac.length) box.appendChild(el('p', 'nv-soft', 'Ton sac est vide.'));
      else box.appendChild(u);
      box.appendChild(bouton('nv-sac-fiche', 'Modifier dans ma fiche', function () { var r = NV.d.ouvrirFiche('pvShEq'); if (!r.ok) NV.annonce(r.raison); }, 'fiche', 'Ajouter ou modifier un objet dans ma fiche'));
    });
  }

  NV.section({ id: 'nv-sac-bourse', lieu: 'sac', col: 3, ordre: 10, titre: 'Bourse',
    monte: monteBourse, maj: function (e) { suit(e); peintBourse(e); } });
  NV.section({ id: 'nv-sac-objets', lieu: 'sac', col: 3, ordre: 20, titre: 'Objets magiques',
    visible: function (e) { return e.objets.length > 0; },
    monte: function (box) { objBox = box; box.nvSig = null; }, maj: function (e) { suit(e); peintObjets(e); } });
  NV.section({ id: 'nv-sac-sac', lieu: 'sac', col: 3, ordre: 30, titre: 'Sac',
    monte: monteSac, maj: function (e) { suit(e); peintSac(e); } });
})(window);
