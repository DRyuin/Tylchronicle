/* Dés 3D de Tylchronicle. Écrit en ES5, sans bibliothèque.
   Des.lancer({genre:'de'|'sort'|'objet', des:[{f:20,v:17,perdu:0,fixe:0}], ecole:'évocation', effet:'feu', titre:'', bon:0|1|-1, charges:[reste,max], haut:px, bas:px, pose:fn(vite), fin:fn})
   Le résultat est tiré AVANT l'animation : le dé est orienté pour montrer cette face. Rien ici ne bloque les boutons.
   Garantie : pose puis fin sont appelés UNE fois chacun, quoi qu'il arrive (pas de WebGL2, contexte perdu, page masquée, erreur, lancer suivant).
   Faces : 4, 6, 8, 10, 12, 20 et 100 (deux dés de dix). 20 dés au plus à l'écran.
   Des.vignette(canvas, ecole, effet, net, taille) ; Des.arreter() ; Des.simple = true coupe les animations. */
var Des = (function () {
  'use strict';
  /* effet du sort : couleur et mouvement. Clé = type de dégâts de la base des sorts (dt), « soin », ou l'école quand le sort ne blesse pas. */
  var EF = { radiant: [[1, .82, .42], 'rayon'], soin: [[.42, .95, .55], 'rameaux'], force: [[.52, .56, 1], 'spirale'], 'nécrotique': [[.62, .30, .95], 'aspire'], feu: [[1, .42, .12], 'braises'], froid: [[.62, .90, 1], 'neige'],
    foudre: [[.55, .72, 1], 'eclairs'], tonnerre: [[.72, .78, .90], 'ondes'], acide: [[.72, 1, .22], 'bulles'], poison: [[.36, .78, .22], 'bulles'], psychique: [[1, .42, .80], 'aspire'],
    contondant: [[.88, .74, .54], 'ondes'], perforant: [[.88, .74, .54], 'spirale'], tranchant: [[.88, .74, .54], 'spirale'], eau: [[.30, .66, 1], 'bulles'],
    abjuration: [[.66, .84, 1], 'braises'], transmutation: [[1, .62, .30], 'spirale'], invocation: [[.28, .88, .80], 'aspire'], enchantement: [[1, .52, .68], 'braises'], 'nécromancie': [[.62, .30, .95], 'aspire'], illusion: [[.78, .68, 1], 'neige'], 'évocation': [[1, .55, .25], 'braises'], divination: [[.98, .90, .62], 'rayon'] };
  function effet(k, ec) { return a_.call(EF, k) ? EF[k] : a_.call(EF, ec) ? EF[ec] : EF['évocation']; }
  var box, c1, cg, c2, x1, x2, gl, pr, U = {}, mesh = {}, W, H, D, cur = null, raf = 0, titre, glow = {}, vig = {}, mort = false, perdu = false, qualite = 1, MAXPX = 4200000, FACES = { 4: 1, 6: 1, 8: 1, 10: 1, 12: 1, 20: 1, 100: 1 };
  var a_ = Object.prototype.hasOwnProperty;
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var cl = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  var out = function (x) { return 1 - Math.pow(1 - cl(x), 3); };
  var doux = function (x) { x = cl(x); return x * x * (3 - 2 * x); };
  /* LUMIÈRE SANS FLASH, par construction (limite visée : 2 variations fortes par seconde au plus, à toute vitesse d'affichage) :
     - ce qui revient : éclairs toutes les ECLAIR secondes, ondes à ONDE passages par seconde, le reste sous 1 par seconde ;
     - ce qui n'arrive qu'une fois monte et descend en douceur (voile, onde de choc, braises, fin d'animation) ;
     - les braises naissent selon le temps simulé, jamais selon le nombre d'images ;
     - la mise en scène ne repart pas plus d'une fois toutes les Des.reprise ms : un lancer plus rapproché donne son résultat sans dés. */
  var ECLAIR = .7, ONDE = 1.2, voile = 0, debut = -1e9;
  function emet(o, cle, taux, depuis, t, fn) { var n = o.nes[cle] || 0, a = t - depuis; n = Math.max(n, Math.floor((a - 1.5) * taux)); while (n < a * taux) { var g = fn(); g.t0 = depuis + n / taux; o.gr.push(g); n++; } o.nes[cle] = n; }
  var css = function (c, a) { return 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + a + ')'; };
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function nor(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  /* matrices 3x3 par lignes */
  function mul(a, b) { var r = [], i, j; for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; }
  function rot(k, t) { var c = Math.cos(t), s = Math.sin(t), d = 1 - c, x = k[0], y = k[1], z = k[2]; return [c + x * x * d, x * y * d - z * s, x * z * d + y * s, y * x * d + z * s, c + y * y * d, y * z * d - x * s, z * x * d - y * s, z * y * d + x * s, c + z * z * d]; }

  function sommets(f) {
    var v = [], i, a, p = (1 + Math.sqrt(5)) / 2, s = [-1, 1];
    function each(fn) { s.forEach(function (x) { s.forEach(function (y) { s.forEach(function (z) { fn(x, y, z); }); }); }); }
    if (f === 4) return [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
    if (f === 6) { each(function (x, y, z) { v.push([x, y, z]); }); return v; }
    if (f === 8) return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    if (f === 10) { for (i = 0; i < 10; i++) { a = i * Math.PI / 5; v.push([Math.cos(a), Math.sin(a), (i % 2 ? -1 : 1) * .1056]); } v.push([0, 0, 1], [0, 0, -1]); return v; }
    if (f === 12) { each(function (x, y, z) { v.push([x, y, z]); }); s.forEach(function (x) { s.forEach(function (y) { v.push([0, x / p, y * p], [x / p, y * p, 0], [y * p, 0, x / p]); }); }); return v; }
    s.forEach(function (x) { s.forEach(function (y) { v.push([0, x, y * p], [x, y * p, 0], [y * p, 0, x]); }); }); return v;
  }
  /* f : 4, 6, 8, 10, 12, 20, ou pour le d100 : 'p' (dizaines, 00 à 90) et 'u' (unités, 0 à 9). Géométrie pure : sert aussi à la preuve d'orientation. */
  function solide(nom) {
    var f = nom === 'p' || nom === 'u' ? 10 : nom, v = sommets(f), m = 0, F = [], i, j, k; v.forEach(function (q) { m = Math.max(m, Math.sqrt(dot(q, q))); });
    v = v.map(function (q) { return [q[0] / m, q[1] / m, q[2] / m]; });
    for (i = 0; i < v.length; i++) for (j = i + 1; j < v.length; j++) for (k = j + 1; k < v.length; k++) {
      var n = nor(crs(sub(v[j], v[i]), sub(v[k], v[i]))), d = dot(n, v[i]); if (d < 0) { n = [-n[0], -n[1], -n[2]]; d = -d; }
      if (d < .01 || !v.every(function (q) { return dot(n, q) < d + 1e-3; }) || F.some(function (g) { return dot(g.n, n) > .999; })) continue;
      F.push({ n: n, p: v.filter(function (q) { return dot(n, q) > d - 1e-3; }) });
    }
    F.forEach(function (g) {
      var c = [0, 0, 0]; g.p.forEach(function (q) { c = [c[0] + q[0] / g.p.length, c[1] + q[1] / g.p.length, c[2] + q[2] / g.p.length]; }); g.c = c;
      var a = nor(sub(g.p[0], c)), b = crs(g.n, a); g.p.sort(function (q, r) { q = sub(q, c); r = sub(r, c); return Math.atan2(dot(q, b), dot(q, a)) - Math.atan2(dot(r, b), dot(r, a)); });
      var up = g.p[0]; if (f === 6) up = [(g.p[0][0] + g.p[1][0]) / 2, (g.p[0][1] + g.p[1][1]) / 2, (g.p[0][2] + g.p[1][2]) / 2];
      if (f === 10) g.p.forEach(function (q) { if (Math.abs(q[2]) > Math.abs(up[2])) up = q; });
      g.u = nor(sub(up, c)); g.r = crs(g.u, g.n);
      g.in = Math.min.apply(0, g.p.map(function (q, i2) { var r = g.p[(i2 + 1) % g.p.length], e = nor(sub(r, q)), w = sub(c, q), t = dot(w, e); return Math.sqrt(Math.max(0, dot(w, w) - t * t)); }));
    });
    /* faces opposées : leur somme vaut f + 1 */
    var lo = 1; F.forEach(function (g) { if (g.v) return; g.v = lo; var o = F.filter(function (h) { return !h.v && dot(h.n, g.n) < -.999; })[0]; if (o) o.v = f + 1 - lo; lo++; });
    /* v devient le numéro de case dans l'atlas : 21 à 30 = 00 à 90, 31 = 0 */
    if (nom === 'p') F.forEach(function (g) { g.v += 20; }); if (nom === 'u') F.forEach(function (g) { if (g.v === 10) g.v = 31; });
    var A = []; F.forEach(function (g) {
      function vx(q, e) { var w = sub(q, g.c), s = g.in * (f === 20 || f === 8 || f === 4 ? 1.32 : 1.3); A.push(q[0], q[1], q[2], g.n[0], g.n[1], g.n[2], dot(w, g.r) / s + .5, .5 - dot(w, g.u) / s, g.v, e * g.in); }
      g.p.forEach(function (q, i2) { vx(g.c, 1); vx(q, 0); vx(g.p[(i2 + 1) % g.p.length], 0); });
    });
    return { A: A, F: F };
  }
  function torque() {
    var A = [], N = 260, K = 22, i, j, P = function (i2, j2) {
      var u = i2 / N, th = -Math.PI / 2 + .42 + u * (Math.PI * 2 - .84), ph = j2 / K * Math.PI * 2, e = Math.min(u, 1 - u), b = Math.exp(-Math.pow((e - .022) / .017, 2)), r = .085 * (1 + .30 * Math.cos(3 * ph + th * 15) * cl((e - .05) * 40)) * (1 + 1.15 * b) * Math.sqrt(cl(e * 130)) * (1 + .3 * Math.sin(u * Math.PI));
      return [Math.cos(th) * (1 + r * Math.cos(ph)), Math.sin(th) * (1 + r * Math.cos(ph)), r * Math.sin(ph), u];
    };
    function vx(a, b) { var p = P(a, b), q = P(Math.min(N, a + .5), b), q0 = P(Math.max(0, a - .5), b), r = P(a, b + .4), r0 = P(a, b - .4), n = nor(crs(sub(r, r0), sub(q, q0))); A.push(p[0], p[1], p[2], n[0], n[1], n[2], p[3], 0, -1, 1); }
    for (i = 0; i < N; i++) for (j = 0; j < K; j++) { vx(i, j); vx(i + 1, j); vx(i + 1, j + 1); vx(i, j); vx(i + 1, j + 1); vx(i, j + 1); }
    return { A: A, F: [] };
  }
  function tampon(A) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(A), gl.STATIC_DRAW); return b; }

  var VS = '#version 300 es\nin vec3 p,n;in vec4 q;uniform mat3 M;uniform vec2 V,C;uniform float S;out vec3 P,N;out vec2 uv;flat out float id;out float ed;void main(){vec3 w=M*p;P=p;N=n;uv=q.xy;id=q.z;ed=q.w;vec2 s=C+w.xy*vec2(1.,-1.)*S/(1.-w.z*.16);gl_Position=vec4(s/V*vec2(2.,-2.)+vec2(-1.,1.),-w.z*.4,1.);}';
  var FS = '#version 300 es\nprecision highp float;in vec3 P,N;in vec2 uv;flat in float id;in float ed;uniform mat3 M;uniform sampler2D T;uniform vec3 K,G;uniform float lit,res,al,tm,heat,k;uniform int mode;out vec4 o;' +
    'float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}' +
    'vec3 env(vec3 r){float f=smoothstep(-.1,-.95,r.y);vec3 c=vec3(.05,.035,.03)+vec3(1.5,.55,.14)*f*f;c+=vec3(1.7,1.25,.8)*smoothstep(.93,.985,dot(r,normalize(vec3(-.45,.62,.64))));c+=vec3(.30,.38,.55)*smoothstep(.35,1.,r.y)*.6;return c;}' +
    'void main(){vec3 n0=normalize(N);if(id>0.)n0=normalize(mix(n0,normalize(P),smoothstep(.075,.0,ed)*.75));vec3 n=normalize(M*n0);float fr=pow(1.-clamp(n.z,0.,1.),3.);vec3 L=normalize(vec3(-.45,.62,.64));float df=max(dot(n,L),0.);vec3 R=reflect(vec3(0,0,-1),n);vec3 c;' +
    'if(mode==2){float g=n3(P*14.)*.6+n3(P*45.)*.4;c=vec3(.10,.09,.085)*(.35+g)*(.4+1.5*df)+env(R)*(.30+.5*fr)*(.5+.7*g);float hh=heat;if(id<0.){hh=heat*smoothstep(.0,.25,.5+.5*sin(uv.x*12.566-tm*5.)+heat*.6);}float hv=hh*(.55+.7*n3(P*5.+tm*.4));c+=mix(vec3(.9,.06,.0),vec3(2.2,.85,.16),hv)*hv*1.15;}' +
    'else{vec3 rd=transpose(M)*refract(vec3(0,0,-1),n,.66);float d=0.,b=0.;vec3 q=P;for(int i=0;i<8;i++){q+=rd*.15;float s=n3(q*2.6+tm*(mode==1?.35:.0))*.6+n3(q*6.5)*.4;d+=smoothstep(.42,.75,s);b+=smoothstep(.70,.80,n3(q*11.));}d/=8.;b/=8.;float core=exp(-dot(q,q)*1.3);' +
    'c=K*K*.16+K*(d*.95+core*.42)+K*b*.9;c*=.55+.75*df;c+=env(R)*(.20+.8*fr);c+=K*smoothstep(.030,.0,ed)*(mode==1?1.35:.42);if(mode==1)c+=K*fr*.9;}' +
    'if(id>0.){vec2 cell=vec2(mod(id-1.,6.),floor((id-1.)/6.));vec2 u=clamp(uv,.02,.98);float in1=step(abs(uv.x-.5),.48)*step(abs(uv.y-.5),.48);float a=texture(T,(cell+u)/6.).r*in1;float ha=(textureLod(T,(cell+u)/6.,3.).r*.7+textureLod(T,(cell+u)/6.,4.).r*.6)*in1;bool me=abs(id-lit)<.5;vec3 ink=mode==2?vec3(1.,.72,.42)*(.55+heat):vec3(1.,.90,.70)*(.62+.45*df);c=mix(c,ink,a*.93);if(me&&res>0.){c=mix(c,c*(mode==1?.9:.6),res);c+=G*(ha*2.1+smoothstep(.06,.0,ed)*.9)*res;c=mix(c,mix(vec3(1.),G,.18)*1.5,a*res);}else c*=1.-(mode==1?.22:.45)*res;}' +
    'c=c*k;c=c/(1.+max(max(c.r,c.g),c.b)*.22);c=pow(max(c,0.),vec3(.80));o=vec4(c*al,al);}';

  function atlas() {
    var a = document.createElement('canvas'), g = a.getContext('2d'), i, t; a.width = a.height = 1536; g.fillStyle = '#000'; g.fillRect(0, 0, 1536, 1536); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (i = 0; i < 31; i++) { var X = (i % 6) * 256 + 128, Y = Math.floor(i / 6) * 256 + 128; t = i < 20 ? String(i + 1) : i < 30 ? (i === 20 ? '00' : String((i - 20) * 10)) : '0'; g.font = '700 ' + (t.length > 1 ? 122 : 150) + 'px Metamorphous, Georgia, serif'; g.fillText(t, X, Y + 6); if (i === 5 || i === 8) g.fillRect(X - 38, Y + 72, 76, 10); }
    return a;
  }
  function texture() { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas()); gl.generateMipmap(gl.TEXTURE_2D); }
  function prepare() { /* au démarrage, et après un retour de contexte */
    function sh(t, s) { var q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); return q; }
    mesh = {}; pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    ['p', 'n', 'q'].forEach(function (a, i) { gl.bindAttribLocation(pr, i, a); }); gl.linkProgram(pr); gl.useProgram(pr);
    ['M', 'V', 'C', 'S', 'K', 'G', 'lit', 'res', 'al', 'tm', 'heat', 'k', 'mode'].forEach(function (u) { U[u] = gl.getUniformLocation(pr, u); });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); texture(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function init() {
    if (mort || perdu) return false;
    if (box) return !gl.isContextLost();
    try {
      box = document.createElement('div'); box.id = 'nv-des'; box.setAttribute('aria-hidden', 'true'); box.style.pointerEvents = 'none';
      c1 = document.createElement('canvas'); cg = document.createElement('canvas'); c2 = document.createElement('canvas'); titre = document.createElement('div');
      [c1, cg, c2, titre].forEach(function (e) { box.appendChild(e); }); titre.className = 'nv-des-t';
      x1 = c1.getContext('2d'); x2 = c2.getContext('2d'); gl = cg.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
      if (!gl || !window.Path2D) throw new Error('pas de WebGL2');
      prepare();
      cg.addEventListener('webglcontextlost', function (e) { e.preventDefault(); perdu = true; mesh = {}; arreter(); }, false);
      cg.addEventListener('webglcontextrestored', function () { try { prepare(); perdu = false; } catch (e) { mort = true; } }, false);
      document.body.appendChild(box);
      window.addEventListener('resize', redim); window.addEventListener('orientationchange', redim);
      document.addEventListener('visibilitychange', function () { if (document.hidden) arreter(); });
      window.addEventListener('pagehide', arreter);
      /* la police des chiffres arrive parfois après le premier lancer */
      if (document.fonts && document.fonts.load) document.fonts.load('700 150px Metamorphous').then(function (l) { if (l && l.length && !perdu) texture(); }, function () {});
    } catch (e) { mort = true; if (box && box.parentNode) box.parentNode.removeChild(box); box = null; return false; }
    return true;
  }
  /* densité 2 au plus, surface plafonnée sur grand écran, réduite si les images par seconde chutent */
  function taille() { W = box.clientWidth || innerWidth; H = box.clientHeight || innerHeight; D = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAXPX / (W * H))) * qualite; [c1, cg, c2].forEach(function (c) { if (c.width !== Math.round(W * D) || c.height !== Math.round(H * D)) { c.width = Math.round(W * D); c.height = Math.round(H * D); } }); gl.viewport(0, 0, cg.width, cg.height); }
  function redim() { if (!cur) return; try { taille(); place(cur); cur.br = null; cur.ecl = null; cur.gr.length = 0; } catch (e) { arreter(); } }
  /* couleurs arrondies : le cache des lueurs reste petit même avec des teintes tirées au hasard */
  function lueur(c) { var q = [Math.round(c[0] * 10) / 10, Math.round(c[1] * 10) / 10, Math.round(c[2] * 10) / 10], k = q.join(); if (glow[k]) return glow[k]; var a = document.createElement('canvas'), g, r; a.width = a.height = 64; g = a.getContext('2d'); r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, css(q, .85)); r.addColorStop(.5, css(q, .22)); r.addColorStop(1, css(q, 0)); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (glow[k] = a); }
  function pt(x, X, Y, r, c, a) { if (a <= 0 || r <= 0) return; x.globalAlpha = Math.min(1, a); x.drawImage(lueur(c), X - r, Y - r, r * 2, r * 2); x.globalAlpha = 1; }
  function trait(x, path, c, w, a) { x.globalCompositeOperation = 'lighter'; x.lineCap = 'round'; x.lineJoin = 'round'; [[w * 5, .10], [w * 2.4, .22], [w, .95]].forEach(function (z) { x.lineWidth = z[0]; x.strokeStyle = css(c, z[1] * a); x.stroke(path); }); x.globalCompositeOperation = 'source-over'; }

  function maille(f) { if (mesh[f]) return mesh[f]; var g = f === 't' ? torque() : solide(f); return (mesh[f] = { buf: tampon(g.A), n: g.A.length / 10 }); }
  function dessine(m, M, X, Y, S, o) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 40, a[2]); });
    gl.uniformMatrix3fv(U.M, true, M); gl.uniform2f(U.V, W, H); gl.uniform2f(U.C, X, Y); gl.uniform1f(U.S, S); gl.uniform3fv(U.K, o.K); gl.uniform3fv(U.G, o.G); gl.uniform1f(U.lit, o.lit || 0); gl.uniform1f(U.res, o.res || 0); gl.uniform1f(U.al, o.al); gl.uniform1f(U.tm, o.tm); gl.uniform1f(U.heat, o.heat || 0); gl.uniform1f(U.k, o.k || 1); gl.uniform1i(U.mode, o.mode);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }
  /* orientation finale : la face v vers l'écran, chiffre droit, avec un léger penché (.30 rad au plus) qui ne change jamais la face la plus visible */
  var faces = {};
  function face(f, v) { var F = faces[f] || (faces[f] = solide(f).F), i; for (i = 0; i < F.length; i++) if (F[i].v === v) return F[i]; throw new Error('face ' + v + ' absente du d' + f); }
  function pose(f, v, px, py, inc, z) { var g = face(f, v), B = [g.r[0], g.r[1], g.r[2], g.u[0], g.u[1], g.u[2], g.n[0], g.n[1], g.n[2]]; return mul(rot(nor([px === undefined ? rnd(-1, 1) : px, py === undefined ? rnd(-1, 1) : py, 0]), inc === undefined ? rnd(.16, .30) : inc), mul(rot([0, 0, 1], z === undefined ? rnd(-.22, .22) : z), B)); }

  /* arche de portail : deux serpents qui montent et se croisent */
  function arche(t, c, a) {
    var m = Math.min(W, 620), L = (W - m) / 2 + 13, R = W - L, top = 26, bas = H * .86, h = (R - L) / 2, cx = W / 2, s = cl(t), i, k;
    [-1, 1].forEach(function (sd) {
      for (k = 0; k < 2; k++) {
        var p = new Path2D(), n = Math.floor(120 * s); for (i = 0; i <= n; i++) { var u = i / 100, off = Math.sin(u * 26 + k * Math.PI) * 6, X, Y; if (u < .62) { X = h - off; Y = bas - (bas - top - h * .62) * (u / .62); } else { var an = (u - .62) / .38 * Math.PI / 2; if (u > 1) { var z = u - 1; X = -z * 170 - off * .3; Y = top - 0 + 46 * z * 4 * (k ? 1 : .55) + 4; } else { X = Math.cos(an) * (h - off); Y = top + h * .62 - Math.sin(an) * (h * .62 - off); } } p[i ? 'lineTo' : 'moveTo'](cx + sd * X, Y); }
        trait(x1, p, c, 2.1, a);
      }
    });
    if (s > .95) { var g = x1.createRadialGradient(cx, H * .4, 0, cx, H * .4, Math.max(W, H) * .6); g.addColorStop(0, css(c, .20 * a)); g.addColorStop(1, css(c, 0)); x1.fillStyle = g; x1.fillRect(0, 0, W, H); }
  }
  function rune(p, X, Y, an, s, n) { var c = Math.cos(an), d = Math.sin(an); function m(a, b, e, f) { p.moveTo(X + (a * c - b * d) * s, Y + (a * d + b * c) * s); p.lineTo(X + (e * c - f * d) * s, Y + (e * d + f * c) * s); } m(-.25, -1, -.25, 1); m(-.25, -1 + (n % 3) * .4, .45, -.45 + (n % 3) * .4); if (n % 2) m(-.25, -.1 + (n % 5) * .1, .45, .45 + (n % 5) * .1); }
  /* Un dessin par école de magie. x : contexte ; R : rayon ; s : avancée du tracé (0 à 1) ; tm : temps, pour la rotation. */
  function cercle(p, r, s, d) { p.moveTo(0, -r); p.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s * (d || 1), d < 0); }
  function poly(p, n, r, a0, s) { var i, m = Math.ceil(n * s); for (i = 0; i <= m; i++) { var an = a0 + i / n * Math.PI * 2; p[i ? 'lineTo' : 'moveTo'](Math.cos(an) * r, Math.sin(an) * r); } }
  function courbe(p, n, s, f) { for (var i = 0; i <= n * s; i++) { var q = f(i / n); p[i ? 'lineTo' : 'moveTo'](q[0], q[1]); } }
  var ECOLE = {
    /* protection : bouclier à huit pans, rempart double */
    abjuration: function (x, R, s, T, tm) { var p = new Path2D(), q = new Path2D(), i; poly(p, 8, R * 1.04, Math.PI / 8, s); poly(p, 8, R * .70, Math.PI / 8, s); T(p, 2.4); for (i = 0; i < 8 * s; i++) { var an = i * Math.PI / 4 + Math.PI / 8; q.moveTo(Math.cos(an) * R * .70, Math.sin(an) * R * .70); q.lineTo(Math.cos(an) * R * 1.04, Math.sin(an) * R * 1.04); } T(q, 1.6); p = new Path2D(); p.moveTo(-R * .36, -R * .36); p.lineTo(R * .36 * (2 * s - 1), -R * .36); if (s > .6) { p.moveTo(R * .36, -R * .36); p.quadraticCurveTo(R * .38, R * .22, 0, R * .50); p.quadraticCurveTo(-R * .38, R * .22, -R * .36, -R * .36); p.moveTo(0, -R * .36); p.lineTo(0, R * .5); } T(p, 2); },
    /* énergie brute : couronne de pointes qui dépassent du cercle */
    'évocation': function (x, R, s, T, tm) { var p = new Path2D(), i, n = 12; cercle(p, R * .62, s); T(p, 2); x.rotate(tm * .35); p = new Path2D(); for (i = 0; i <= n * 2 * s; i++) { var an = i / n * Math.PI, k = i % 2 ? (i % 4 === 1 ? 1.16 : .96) : .66; p[i ? 'lineTo' : 'moveTo'](Math.cos(an) * R * k, Math.sin(an) * R * k); } T(p, 2); x.rotate(-tm * .8); p = new Path2D(); for (i = 0; i < 6 * s; i++) { var a = i * Math.PI / 3; p.moveTo(Math.cos(a) * R * .56, Math.sin(a) * R * .56); p.quadraticCurveTo(Math.cos(a + .7) * R * .42, Math.sin(a + .7) * R * .42, Math.cos(a + .9) * R * .14, Math.sin(a + .9) * R * .14); } T(p, 1.6); },
    /* appel : trois portes autour d'un passage en spirale */
    invocation: function (x, R, s, T, tm) { var p = new Path2D(), i; cercle(p, R * .74, s); T(p, 2); p = new Path2D(); courbe(p, 120, s, function (u) { var a = u * Math.PI * 6 - tm * .9, k = R * (.08 + .58 * u); return [Math.cos(a) * k, Math.sin(a) * k]; }); T(p, 1.6); x.rotate(tm * .22); for (i = 0; i < 3; i++) { var a = i * Math.PI * 2 / 3 - Math.PI / 2; p = new Path2D(); p.moveTo(Math.cos(a) * R * .96 + R * .22, Math.sin(a) * R * .96); p.arc(Math.cos(a) * R * .96, Math.sin(a) * R * .96, R * .22, 0, Math.PI * 2 * s); p.moveTo(Math.cos(a) * R * .96 + R * .11, Math.sin(a) * R * .96); p.arc(Math.cos(a) * R * .96, Math.sin(a) * R * .96, R * .11, 0, Math.PI * 2 * s); T(p, 1.8); } },
    /* savoir : un œil entouré de rayons */
    divination: function (x, R, s, T, tm) { var p = new Path2D(), i, o = .5 + .5 * Math.min(1, s * 1.2), c = Math.pow(Math.max(0, Math.sin(tm * 1.1 - 1.2)), 40), h = R * .42 * o * (1 - c * .9); p.moveTo(-R * .74, 0); p.quadraticCurveTo(0, -h * 2, R * .74 * (2 * s - 1), 0); if (s > .5) { p.moveTo(-R * .74, 0); p.quadraticCurveTo(0, h * 2, R * .74, 0); } T(p, 2.4); if (c < .5) { p = new Path2D(); cercle(p, R * .27, s); p.moveTo(R * .11, 0); p.arc(0, 0, R * .11, 0, 7); T(p, 2); } p = new Path2D(); for (i = 0; i < 24 * s; i++) { var a = i * Math.PI / 12, k = i % 2 ? .92 : 1.08; p.moveTo(Math.cos(a) * R * .80, Math.sin(a) * R * .80); p.lineTo(Math.cos(a) * R * k, Math.sin(a) * R * k); } T(p, 1.6); },
    /* charme : rosace de fils entrelacés */
    enchantement: function (x, R, s, T, tm) { var p = new Path2D(); cercle(p, R, s); T(p, 1.6); x.rotate(tm * .2); [0, Math.PI].forEach(function (o) { var q = new Path2D(); courbe(q, 200, s, function (u) { var f = u * Math.PI * 4, k = R * (.60 + .32 * Math.cos(2.5 * f + o)); return [Math.cos(f) * k, Math.sin(f) * k]; }); T(q, 1.8); }); },
    /* faux-semblant : cercles dédoublés et croissants de lune */
    illusion: function (x, R, s, T, tm) { var p = new Path2D(), i, g = R * .07 * Math.sin(tm * 1.3); x.save(); x.translate(g + R * .04, 0); cercle(p, R * .94, s * .86); T(p, 1.6); x.restore(); x.save(); x.translate(-g - R * .04, 0); p = new Path2D(); cercle(p, R * .94, -s * .86 * -1); x.rotate(2.6); T(p, 1.6); x.restore(); x.rotate(-tm * .15); for (i = 0; i < 5; i++) { if (i / 5 > s) break; var a = i * Math.PI * 2 / 5 - Math.PI / 2, X = Math.cos(a) * R * .60, Y = Math.sin(a) * R * .60, k = R * .19; p = new Path2D(); p.arc(X, Y, k, a - 2.2, a + 2.2); p.arc(X - Math.cos(a) * k * (i % 2 ? .5 : .9), Y - Math.sin(a) * k * (i % 2 ? .5 : .9), k * .95, a + 1.75, a - 1.75, true); p.closePath(); T(p, 1.7); } p = new Path2D(); cercle(p, R * .20, s); T(p, 1.6); },
    /* mort : serpent hérissé qui se mord la queue */
    'nécromancie': function (x, R, s, T, tm) { x.rotate(-tm * .25); var p = new Path2D(), i, a; courbe(p, 160, s, function (u) { a = -1.2 + u * Math.PI * 1.93; var k = R * (.86 + .035 * Math.sin(u * 60)); return [Math.cos(a) * k, Math.sin(a) * k]; }); T(p, 3.4); p = new Path2D(); for (i = 1; i < 30 * s; i++) { a = -1.2 + i / 30 * Math.PI * 1.93; p.moveTo(Math.cos(a) * R * .92, Math.sin(a) * R * .92); p.lineTo(Math.cos(a - .10) * R * 1.13, Math.sin(a - .10) * R * 1.13); } T(p, 1.6); if (s > .9) { a = -1.2 - .07; var X = Math.cos(a) * R * .87, Y = Math.sin(a) * R * .87; x.save(); x.translate(X, Y); x.rotate(a - Math.PI / 2); p = new Path2D(); p.moveTo(R * .02, R * .12); p.lineTo(-R * .20, R * .10); p.lineTo(-R * .08, 0); p.lineTo(-R * .20, -R * .11); p.lineTo(R * .02, -R * .11); p.closePath(); T(p, 2); x.restore(); } x.rotate(tm * .25); p = new Path2D(); for (i = 0; i < 5; i++) { a = Math.PI / 2 + (i - 2) * .42; p.moveTo(0, -R * .46); p.bezierCurveTo(0, -R * .1, Math.cos(a) * R * .25, R * .05, Math.cos(a) * R * .60 * s, Math.sin(a) * R * .56 * s); } T(p, 1.7); },
    /* changement : cercle, carré et triangle qui tournent l'un dans l'autre */
    transmutation: function (x, R, s, T, tm) { var p = new Path2D(); cercle(p, R, s); T(p, 2); x.save(); x.rotate(tm * .4); p = new Path2D(); poly(p, 4, R, 0, s); T(p, 2); x.restore(); x.save(); x.rotate(-tm * .55); p = new Path2D(); cercle(p, R * .70, s); poly(p, 3, R * .70, -Math.PI / 2, s); T(p, 1.8); x.restore(); p = new Path2D(); cercle(p, R * .34, s); T(p, 1.6); }
  };
  function sceau(x, X, Y, R, t, c, a, tm, ec, net) {
    var s = out(t), i, q, k = R / 128, g = x.createRadialGradient(X, Y, 0, X, Y, R * 1.25); if (!net) { g.addColorStop(0, css(c, .34 * a * s)); g.addColorStop(.7, css(c, .12 * a * s)); g.addColorStop(1, css(c, 0)); x.fillStyle = g; x.fillRect(X - R * 1.3, Y - R * 1.3, R * 2.6, R * 2.6); }
    var T = net ? function (p, w) { x.lineWidth = Math.max(1.1, w * .62); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = css(c, 1); x.stroke(p); } : function (p, w) { trait(x, p, c, Math.max(1, w * Math.min(1.2, k)), a); };
    x.save(); x.translate(X, Y); if (!net) { q = new Path2D(); for (i = 0; i < 28 * s; i++) { var an = i / 28 * Math.PI * 2 - tm * .12; rune(q, Math.cos(an) * R * 1.27, Math.sin(an) * R * 1.27, an + Math.PI / 2, R * .05, i * 7 + 3); } trait(x, q, c, 1.3, a * .75); }
    (ECOLE[ec] || ECOLE['évocation'])(x, R, s, T, tm); x.restore();
  }
  function grains(o, n, f) { for (var i = 0; i < n; i++) { var g = f(i); g.t0 = g.t0 || 0; o.gr.push(g); } }
  function bougeGrains(o, t, dt) {
    x2.globalCompositeOperation = 'lighter';
    for (var i = o.gr.length - 1; i >= 0; i--) {
      var g = o.gr[i], a = t - g.t0; if (a < 0) continue; if (a > g.d) { o.gr.splice(i, 1); continue; } var u = a / g.d;
      g.vx += (g.ax || 0) * dt; g.vy += (g.ay || 0) * dt; if (g.vers) { g.vx += (g.vers[0] - g.x) * 5 * dt; g.vy += (g.vers[1] - g.y) * 5 * dt; } g.x += (g.vx + Math.sin(a * 3 + g.r * 9) * (g.ond || 0)) * dt; g.y += g.vy * dt;
      var al = Math.cos(u * Math.PI * .5) * doux(a / (g.trait ? .08 : .22)) * (g.a || 1) * o.ff;
      if (g.feuille) { x2.save(); x2.translate(g.x, g.y); x2.rotate(a * g.w + g.r * 6); x2.scale(Math.cos(a * 2.3 + g.r * 7), 1); x2.globalAlpha = al; x2.fillStyle = css(g.c, 1); x2.beginPath(); x2.moveTo(0, -g.r); x2.quadraticCurveTo(g.r * .8, 0, 0, g.r); x2.quadraticCurveTo(-g.r * .8, 0, 0, -g.r); x2.fill(); x2.restore(); x2.globalAlpha = 1; pt(x2, g.x, g.y, g.r * 2.2, g.c, al * .35); }
      else if (g.trait) { x2.strokeStyle = css(g.c, al); x2.lineWidth = g.r * .5; x2.beginPath(); x2.moveTo(g.x, g.y); x2.lineTo(g.x - g.vx * .045, g.y - g.vy * .045); x2.stroke(); pt(x2, g.x, g.y, g.r * 1.6, [1, .9, .7], al); }
      else if (g.bulle) { x2.strokeStyle = css(g.c, al); x2.lineWidth = 1.6; x2.beginPath(); x2.arc(g.x, g.y, g.r * (.5 + u * .5), 0, 7); x2.stroke(); pt(x2, g.x - g.r * .3, g.y - g.r * .3, g.r * .4, [1, 1, 1], al * .8); }
      else pt(x2, g.x, g.y, g.r * (g.gros ? 1 - u * .6 : 1), g.c, al);
    } x2.globalCompositeOperation = 'source-over';
  }
  function eclairs(o, t) { if (t < .4 || t > o.dur) return; if (!o.ecl || t - o.ecl.t >= ECLAIR) { o.ecl = { t: t, p: [] }; for (var i = 0; i < 3; i++) { var a = rnd(0, 6.28), p = new Path2D(), k, X = o.X + Math.cos(a) * o.R * .5, Y = o.Y + Math.sin(a) * o.R * .5; p.moveTo(X, Y); for (k = 0; k < 7; k++) { X += Math.cos(a + rnd(-.9, .9)) * o.R * .17; Y += Math.sin(a + rnd(-.9, .9)) * o.R * .17; p.lineTo(X, Y); } o.ecl.p.push(p); } } var age = t - o.ecl.t, f = doux(age / .18) * (1 - doux((age - .2) / (ECLAIR - .2))) * .75 * o.fa; o.ecl.p.forEach(function (p) { trait(x2, p, o.K, 1.7, f); }); }
  function ondes(o, t) { for (var i = 0; i < 3; i++) { var u = ((t * ONDE / 3 + i / 3) % 1); if (t < .5) return; var p = new Path2D(); p.ellipse(o.X, o.Y, o.R * (.7 + u * 1.1), o.R * (.7 + u * 1.1), 0, 0, 7); trait(x1, p, o.K, 3 * (1 - u) + .4, (1 - u) * doux(u / .25) * doux((t - .5) / .4) * .7 * o.fa); } }
  function branches(o, t) { /* sort de vie : des rameaux d'Yggdrasil poussent autour du sceau */
    if (!o.br) { o.br = []; var b = function (X, Y, an, l, n, t0) { var e = { x: X, y: Y, x2: X + Math.cos(an) * l, y2: Y + Math.sin(an) * l, k: rnd(-.25, .25), t0: t0, w: n }; o.br.push(e); if (n > 0) { b(e.x2, e.y2, an + rnd(.25, .6), l * .72, n - 1, t0 + .16); b(e.x2, e.y2, an - rnd(.25, .6), l * .72, n - 1, t0 + .16); } }; for (var i = 0; i < 6; i++) { var an = i / 6 * Math.PI * 2 + .3; b(o.X + Math.cos(an) * o.R * .98, o.Y + Math.sin(an) * o.R * .92, an, o.R * .34, 3, .55); } }
    o.br.forEach(function (e) { var u = out((t - e.t0) / .3); if (u <= 0) return; var p = new Path2D(), X = e.x + (e.x2 - e.x) * u, Y = e.y + (e.y2 - e.y) * u; p.moveTo(e.x, e.y); p.quadraticCurveTo((e.x + X) / 2 + (Y - e.y) * e.k, (e.y + Y) / 2 - (X - e.x) * e.k, X, Y); trait(x1, p, o.K, .8 + e.w * .6, o.fa * .9); if (!e.w) pt(x1, X, Y, 9 * u, o.K, o.fa * .8); });
  }

  /* [{f:100,v:57}] devient deux dés de dix ; null si une face ne sait pas se dessiner */
  function deplie(liste) {
    var r = [], i, d, k;
    for (i = 0; i < liste.length; i++) {
      d = liste[i]; if (!a_.call(FACES, d.f) || d.v !== Math.floor(d.v) || d.v < 1 || d.v > d.f) return null;
      if (d.f === 100) { k = d.v % 100; r.push({ f: 'p', v: 21 + Math.floor(k / 10), perdu: d.perdu, fixe: d.fixe }, { f: 'u', v: k % 10 || 31, perdu: d.perdu, fixe: d.fixe }); } else r.push({ f: d.f, v: d.v, perdu: d.perdu, fixe: d.fixe });
    }
    return r.slice(0, 20);
  }
  /* grille pour 3 dés et plus : la plus grande case possible, dernière rangée centrée. Rend les centres et le rayon. */
  function grille(n, larg, haut, max) {
    var c, r, t, best = 0, col = 1, p = [], i;
    for (c = 1; c <= n; c++) { r = Math.ceil(n / c); t = Math.min(larg / c, haut / r); if (t > best + .01) { best = t; col = c; } }
    r = Math.ceil(n / col); var S = Math.min(max, best / 2.15), pas = Math.min(best, S * 2.6);
    for (i = 0; i < n; i++) { var li = Math.floor(i / col), dans = li === r - 1 ? n - col * li : col; p.push([(i % col - (dans - 1) / 2) * pas, (li - (r - 1) / 2) * pas]); }
    return { S: S, p: p };
  }
  /* positions calculées à partir de tirages gardés : refaites telles quelles quand l'écran tourne */
  function place(o) {
    var n = o.d.length, m = Math.min(W, H * 1.2, 520), S = m * (n > 1 ? .16 : .19) * (o.genre === 'sort' ? .8 : 1), bas = Math.max(130, Math.min(o.bas || H - 230, H)), haut = Math.max(8, Math.min(o.haut || 90, H * .32, bas - 220)), larg = Math.min(W, 900), g = null, i;
    var marge = o.genre === 'de' ? S * (n > 1 ? 2.3 : 1.35) : m * .36; o.R = m * .33; o.zh = haut; o.zb = bas; if (n <= 2) S = Math.min(S, (bas - haut) / 2.8); marge = o.genre === 'de' ? Math.min(marge, (bas - haut) / 2) : marge;
    if (n > 2) { g = grille(n, larg - 16, bas - haut - 30, m * .15); S = g.S; o.X = W / 2; o.Y = (haut + bas - 30) / 2; }
    else {
      var x0 = (W - larg) / 2 + marge, x1_ = (W + larg) / 2 - marge, y0 = Math.min(haut + marge, (haut + bas) / 2), y1 = Math.max(y0, bas - marge), centre = o.bon && o.genre === 'de';
      o.X = centre ? W / 2 + (o.alea[0] - .5) * .12 * W : x0 + o.alea[0] * Math.max(0, x1_ - x0); if (x1_ < x0) o.X = W / 2;
      o.Y = centre ? (haut + bas) / 2 - 24 : y0 + o.alea[1] * (y1 - y0);
      if (o.genre !== 'de') o.X = Math.min(Math.max(o.X, o.R * 1.25), W - o.R * 1.25);
    }
    o.S = S; o.bas_ = 0;
    for (i = 0; i < n; i++) {
      var d = o.d[i], an = -Math.PI / 2 + (i + (n === 2 ? .5 : 0)) / n * Math.PI * 2, e = n === 2 ? S * 1.2 : 0;
      d.x = o.X + (g ? g.p[i][0] : Math.cos(an) * e); d.y = o.Y + (g ? g.p[i][1] : Math.sin(an) * e); d.dx = o.cote * d.kx * W; d.dy = -d.ky * H;
      d.S = S * (g ? 1 : d.f === 4 ? 1.12 : d.f === 6 ? 1.08 : 1); o.bas_ = Math.max(o.bas_, d.y + d.S);
    }
  }
  function lancer(o) {
    var essais = 0; while (cur && essais++ < 9) finir(cur, true);
    var liste = null; try { liste = deplie(o.des || []); } catch (e) {}
    if (!liste || (!liste.length && o.genre !== 'sort' && o.genre !== 'objet') || document.hidden || Des.simple || performance.now() - debut < Des.reprise || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || !init()) { rendre(o, true); return; }
    try {
      box.classList.add('on'); taille(); var n = liste.length;
      o.gr = []; o.nes = {}; o.ff = 1; o.t0 = debut = performance.now(); o.last = 0; o.prev = 0; o.nimg = 0; o.cumul = 0; o.ec = a_.call(ECOLE, o.ecole) ? o.ecole : 'évocation'; o.ef = effet(o.effet, o.ec); o.K = o.ef[0]; o.mv = o.ef[1]; o.G = o.bon < 0 ? [1, .10, .04] : o.genre === 'sort' ? o.K : [1, .72, .22];
      o.cote = Math.random() < .5 ? -1 : 1; o.alea = [Math.random(), Math.random()];
      var retard = Math.min(.07, .4 / Math.max(1, n));
      o.d = liste.map(function (d, i) { return { f: d.f, v: d.v, perdu: d.perdu, fixe: d.fixe, M: pose(d.f, d.v), ax: nor([rnd(-.5, .5) - .3, o.cote * -1, rnd(-.4, .4)]), tr: rnd(9, 13) * -o.cote, kx: rnd(.75, 1), ky: rnd(.35, .6), ret: i * retard }; });
      o.tp = o.genre === 'sort' ? 1.5 : o.genre === 'objet' ? 1.95 : 1.05; o.repos = o.tp + Math.max(0, n - 1) * retard; o.dur = o.repos + (o.bon && o.genre === 'de' ? 3.3 : 2.5);
      place(o); o.tq = rnd(0, 6); cur = o; titre.className = 'nv-des-t';
      /* filets de sécurité : si les images ne viennent pas, le résultat sort quand même */
      var v = Des.vitesse || 1;
      o.g1 = setTimeout(function () { poser(o, true); }, (o.repos + 2) * 1000 / v);
      o.g2 = setTimeout(function () { if (cur === o) arreter(); else rendre(o, true); }, (o.dur + 5) * 1000 / v);
      if (!raf) raf = requestAnimationFrame(trame);
    } catch (e) { mort = true; cur = null; eteins(); rendre(o, true); }
  }
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function appelle(f, a) { if (!f) return; try { f(a); } catch (e) { setTimeout(function () { throw e; }, 0); } }
  function poser(o, vite) { if (!o.pose1) { o.pose1 = 1; clearTimeout(o.g1); appelle(o.pose, vite); } }
  function rendre(o, vite) { poser(o, vite); if (!o.fini) { o.fini = 1; clearTimeout(o.g2); appelle(o.fin); } }
  function finir(o, vite) { if (cur === o) cur = null; if (titre) titre.className = 'nv-des-t'; rendre(o, vite); }
  function eteins() { if (raf) cancelAnimationFrame(raf); raf = 0; voile = 0; if (!box) return; box.classList.remove('on'); titre.className = 'nv-des-t'; [x1, x2].forEach(function (x) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c1.width, c1.height); }); if (!gl.isContextLost()) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); } }
  function arreter() { var o = cur; cur = null; eteins(); if (o) finir(o, true); }
  /* images trop lentes : on baisse la densité ; rapides : on la remonte doucement */
  function cadence(o, now) {
    var d = now - o.prev; if (o.prev && d < 250) { o.cumul += d; o.nimg++; } o.prev = now; if (o.nimg < 12) return;
    var moy = o.cumul / o.nimg, q = qualite; o.nimg = 0; o.cumul = 0; if (moy > 30) q = Math.max(.5, qualite * .75); else if (moy < 18) q = Math.min(1, qualite * 1.1);
    if (q !== qualite && !Des.qualiteFixe) { qualite = q; taille(); }
  }
  function hauteur(t) { /* trois rebonds */ var b = [[0, .46, 1.5], [.46, .74, .46], [.74, .91, .17], [.91, 1, .05]], i; for (i = 0; i < 4; i++) if (t < b[i][1]) { var u = (t - b[i][0]) / (b[i][1] - b[i][0]); return i ? 4 * u * (1 - u) * b[i][2] : (1 - u * u) * b[i][2]; } return 0; }

  function trame(now) { raf = 0; try { image(now); } catch (e) { mort = true; arreter(); setTimeout(function () { throw e; }, 0); } }
  function image(now) {
    var o = cur; if (!o) { eteins(); return; } cadence(o, now); x1.setTransform(D, 0, 0, D, 0, 0); x2.setTransform(D, 0, 0, D, 0, 0); x1.clearRect(0, 0, W, H); x2.clearRect(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var t = Des.gel != null ? Des.gel : Math.max(0, now - o.t0) / 1000 * (Des.vitesse || 1), dt = Math.min(.05, Math.max(0, t - o.last)); o.last = t; var fin = o.dur, sortie = cl((t - fin) / .35), fa = 1 - sortie, i; o.fa = fa;
    var cible = (o.bon && o.genre === 'de' ? .76 : o.genre === 'de' ? .6 : .76) * cl(t / .3) * fa, marche = dt * 2.6; voile += Math.max(-marche, Math.min(marche, cible - voile)); x1.fillStyle = 'rgba(6,3,1,' + voile + ')'; x1.fillRect(0, 0, W, H);
    o.ff = doux((fin + (o.bon && o.genre === 'de' ? 2.4 : .4) - t) / .35);
    if (!o.arrive && t >= o.repos + .12) { o.arrive = 1; poser(o, false); if (cur !== o) return; arrivee(o, t); }
    var res = out((t - o.repos - .02) / .35);
    if (o.genre === 'de') {
      if (o.bon) arche((t - .35) / .85, o.G, fa * (.75 + .25 * Math.sin(t * 5)));
      if (!o.choc && t > .5) { o.choc = 1; vib(18); grains(o, 14, function () { var a = rnd(0, 6.28), s = rnd(60, 230); return { x: o.d[0].x + o.d[0].dx * .12, y: o.d[0].y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ay: 200, r: rnd(3, 7), d: rnd(.3, .7), t0: t, c: [1, .6, .2] }; }); }
      o.d.forEach(function (d) {
        var u = d.fixe ? 1 : cl((t - d.ret) / o.tp), m = 1 - out(u * 1.02), h = hauteur(u), X = d.x + d.dx * m * .95, Y = d.y + d.dy * m * .55, sc = d.S * (1 + h * .55) * (d.perdu ? 1 - .22 * res : 1 + (o.bon ? .16 : .06) * res), ro = d.tr * Math.pow(1 - u, 1.7);
        if (o.bon) { sc *= 1 + .25 * res; }
        ombre(X, Y, d.S, h, fa); if (!d.perdu && res > 0) pt(x1, X, Y, d.S * (o.bon ? 3.6 : 2.3), o.G, .55 * res * fa);
        dessine(maille(d.f), mul(rot(d.ax, ro + (o.bon ? Math.sin(t * 1.6) * .05 * res : 0)), d.M), X, Y - h * d.S * .5, sc * (1 - .7 * sortie), { K: o.bon < 0 ? [1 - .1 * res, .50 - .40 * res, .10] : [1, .50, .10], G: o.G, lit: d.v, res: d.perdu ? 0 : res, al: fa * (d.perdu ? 1 - .5 * res : 1), tm: t, mode: 0, k: d.perdu ? 1 - .45 * res : 1 });
      });
    } else if (o.genre === 'sort') {
      sceau(x1, o.X, o.Y, o.R * .9 * (1 + .03 * Math.sin(t * 2)) * (1 + sortie * .5), t / .8, o.K, fa, t, o.ec); if (o.mv === 'rameaux') branches(o, t); if (o.mv === 'eclairs') eclairs(o, t); if (o.mv === 'ondes') ondes(o, t);
      if (o.mv === 'rayon') { var g = x1.createLinearGradient(o.X - o.R, 0, o.X + o.R, 0), a = .30 * out((t - .5) / .5) * fa; g.addColorStop(0, css(o.K, 0)); g.addColorStop(.5, css(o.K, a)); g.addColorStop(1, css(o.K, 0)); x1.globalCompositeOperation = 'lighter'; x1.fillStyle = g; x1.beginPath(); x1.moveTo(o.X - o.R * .35, 0); x1.lineTo(o.X + o.R * .35, 0); x1.lineTo(o.X + o.R, o.Y); x1.quadraticCurveTo(o.X, o.Y + o.R * .7, o.X - o.R, o.Y); x1.fill(); x1.globalCompositeOperation = 'source-over'; }
      if (t < o.dur - .5) emet(o, 'sort', 40, 0, t, function () {
        var a2 = rnd(0, 6.28), r = o.R * rnd(.2, 1), X = o.X + Math.cos(a2) * r, Y = o.Y + Math.sin(a2) * r;
        if (o.mv === 'aspire') return { x: o.X + Math.cos(a2) * o.R * 1.9, y: o.Y + Math.sin(a2) * o.R * 1.9, vx: -Math.sin(a2) * 190, vy: Math.cos(a2) * 190, vers: [o.X, o.Y], r: rnd(8, 20), d: rnd(.7, 1.2), t0: t, c: Math.random() < .6 ? o.K : [o.K[0] * .5, o.K[1] * .4, o.K[2] * .7] };
        if (o.mv === 'spirale') return { x: o.X + Math.cos(a2) * o.R, y: o.Y + Math.sin(a2) * o.R, vx: -Math.sin(a2) * 420, vy: Math.cos(a2) * 420, vers: [o.X, o.Y], r: 4, d: rnd(.4, .8), t0: t, c: o.K, trait: 1 };
        if (o.mv === 'neige') return { x: o.X + rnd(-1.3, 1.3) * o.R, y: o.Y - o.R * rnd(.6, 1.4), vx: rnd(-12, 12), vy: rnd(40, 95), ond: 34, r: rnd(3, 7), d: rnd(1.2, 2.2), t0: t, c: Math.random() < .5 ? [1, 1, 1] : o.K };
        if (o.mv === 'bulles') return { x: X, y: Y + o.R * .4, vx: rnd(-8, 8), vy: rnd(-70, -26), ond: 16, r: rnd(5, 15), d: rnd(.8, 1.7), t0: t, c: o.K, bulle: 1 };
        return { x: X, y: Y, vx: rnd(-14, 14), vy: o.mv === 'rayon' ? rnd(20, 60) : o.ef === EF.feu ? rnd(-190, -80) : rnd(-90, -40), ond: 26, r: rnd(3, 9), d: rnd(.9, 1.8), t0: t, c: o.K, feuille: o.mv === 'rameaux' && Math.random() < .5 };
      });
      o.d.forEach(function (d, i2) { var u = cl((t - .55 - d.ret) / (o.tp - .55)), e = out(u), an = (1 - e) * 5 + i2, X = o.X + (d.x - o.X) * e + Math.cos(an) * o.R * .55 * (1 - e) * u, Y = o.Y + (d.y - o.Y) * e + Math.sin(an) * o.R * .55 * (1 - e) * u - Math.sin(t * 2 + i2) * 4; if (u <= 0) return; pt(x1, X, Y, d.S * 2.1, o.K, .5 * e * fa);
        dessine(maille(d.f), mul(rot(d.ax, 9 * Math.pow(1 - u, 2)), d.M), X, Y, d.S * e * (1 + .1 * res) * (1 - .7 * sortie), { K: o.K, G: [1, 1, 1], lit: d.v, res: res, al: fa * .96, tm: t, mode: 1 }); });
    } else {
      var im = .5, ch = out((t - .55) / .6) * (1 - .78 * cl((t - 1.5) / .9)), hh = t < im ? 1 - (t / im) * (t / im) : 0, tr = t > im && t < im + .22 ? (im + .22 - t) * 34 : 0, Xo = o.X + Math.sin(t * 47) * tr, Yo = o.Y + Math.cos(t * 39) * tr, R = o.R * .82;
      if (t > im && !o.choc) { o.choc = 1; vib([30, 40, 18]); grains(o, 46, function () { var a3 = rnd(0, 6.28), s = rnd(160, 620); return { x: o.X + Math.cos(a3) * R, y: o.Y + Math.sin(a3) * R, vx: Math.cos(a3) * s, vy: Math.sin(a3) * s - 80, ay: 620, r: rnd(2.5, 5), d: rnd(.4, 1), t0: t, c: [1, .5, .12], trait: 1 }; }); }
      if (t > im) { var q = (t - im) / .55; if (q < 1) { var pp = new Path2D(); pp.ellipse(o.X, o.Y, R * (1 + q * 1.5), R * (1 + q * 1.4), 0, 0, 7); trait(x1, pp, [1, .5, .15], 5 * (1 - q), (1 - q) * doux(q / .3)); } }
      ombre(Xo, Yo, R * .9, hh * .8, fa * .7); pt(x1, Xo, Yo, R * 2.2, [1, .36, .08], .6 * ch * fa);
      dessine(maille('t'), mul(rot([1, 0, 0], -.42 + hh * 2.6), rot([0, 0, 1], (1 - out(t / im)) * 2 + Math.max(0, t - im) * .16)), Xo, Yo, R * (1 + hh * 1.5) * (1 - .6 * sortie), { K: [1, .4, .1], G: o.G, al: fa, tm: t, mode: 2, heat: ch, k: 1.25 });
      if (o.charges && o.charges[1] <= 12) { for (i = 0; i < o.charges[1]; i++) { var gx = o.X + (i - (o.charges[1] - 1) / 2) * Math.min(40, (W - 40) / o.charges[1]), gy = o.Y - R * 1.28, plein = i < o.charges[0], part = i === o.charges[0], ga = out((t - .6) / .4) * fa; gemme(gx, gy, 12, plein || (part && t < 1.05), ga); if (part && t >= 1.05 && !o.eclat) { o.eclat = 1; vib(25); grains(o, 26, function () { var a4 = rnd(0, 6.28), s2 = rnd(40, 260); return { x: gx, y: gy, vx: Math.cos(a4) * s2, vy: Math.sin(a4) * s2, vers: [o.X, o.Y], r: rnd(4, 9), d: rnd(.5, .95), t0: t, c: [1, .55, .16] }; }); } } }
      if (t < o.dur - .4 && t > .7) emet(o, 'forge', 28, .7, t, function () { var a5 = rnd(0, 6.28); return { x: o.X + Math.cos(a5) * R, y: o.Y + Math.sin(a5) * R * .9, vx: rnd(-16, 16), vy: rnd(-130, -50), ond: 30, r: rnd(3, 8), d: rnd(.9, 1.7), c: [1, .45, .1] }; });
      o.d.forEach(function (d) { var u = cl((t - 1.15 - d.ret) / (o.tp - 1.15)); if (u <= 0) return; var e = out(u), h2 = Math.sin(u * Math.PI) * .9; ombre(o.X + (d.x - o.X) * e, o.Y + (d.y - o.Y) * e, d.S, h2, fa); dessine(maille(d.f), mul(rot(d.ax, 11 * Math.pow(1 - u, 1.6)), d.M), o.X + (d.x - o.X) * e, o.Y + (d.y - o.Y) * e - h2 * d.S * .7, d.S * (.3 + .7 * e) * (1 + h2 * .4) * (1 - .7 * sortie), { K: [1, .4, .1], G: [1, .62, .18], lit: d.v, res: res, al: fa, tm: t, mode: 2, heat: 1.05 - .8 * cl((t - 1.4) / 1.1) }); });
    }
    if (o.bon && o.genre === 'de' && t > o.tp) apres(o, t, dt);
    bougeGrains(o, t, dt); if (t > fin + .35 && !o.fini) { rendre(o, false); titre.className = 'nv-des-t'; if (cur !== o) return; }
    if (t > fin + (o.bon && o.genre === 'de' ? 2.4 : .4)) { finir(o, false); eteins(); return; }
    raf = requestAnimationFrame(trame);
  }
  function ombre(X, Y, S, h, a) { var r = S * (1.15 + h * .5), g = x1.createRadialGradient(X + h * S * .6, Y + S * .28 + h * S * .9, S * .2, X + h * S * .6, Y + S * .28 + h * S * .9, r * 1.25); g.addColorStop(0, 'rgba(0,0,0,' + (.75 - h * .3) * a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); x1.fillStyle = g; x1.fillRect(X - S * 4, Y - S * 4, S * 8, S * 9); }
  function gemme(X, Y, r, plein, a) { x2.save(); x2.globalAlpha = a; x2.beginPath(); x2.moveTo(X, Y - r * 1.3); x2.lineTo(X + r, Y); x2.lineTo(X, Y + r * 1.3); x2.lineTo(X - r, Y); x2.closePath(); x2.lineWidth = 2; x2.strokeStyle = '#f39a3d'; if (plein) { x2.fillStyle = '#f0801f'; x2.fill(); x2.fillStyle = 'rgba(255,225,160,.75)'; x2.beginPath(); x2.moveTo(X, Y - r * 1.3); x2.lineTo(X - r, Y); x2.lineTo(X, Y); x2.fill(); } else x2.stroke(); x2.restore(); if (plein) pt(x2, X, Y, r * 2.4, [1, .5, .12], a * .5); }
  function arrivee(o, t) {
    if (o.titre) { titre.textContent = o.titre; titre.style.color = o.genre === 'sort' ? css(o.K.map(function (v) { return .35 + v * .65; }), 1) : o.bon < 0 ? '#ffb0a0' : '#ffe2a8'; titre.style.setProperty('--h', css(o.G, 1)); var by = o.d.length > 2 ? o.bas_ + 14 : o.Y + (o.genre === 'de' ? o.S * 2.1 : o.R * 1.32), hy = o.zb - (o.d.length > 2 ? 30 : 96); titre.style.top = Math.min(by, hy) + 'px'; titre.className = 'nv-des-t on' + (o.genre === 'sort' ? ' s' : ''); setTimeout(function () { if (cur === o || !cur) titre.className = 'nv-des-t'; }, (o.dur - o.tp - .25) * 1000 / (Des.vitesse || 1)); }
    if (o.bon) vib(o.bon > 0 ? [30, 50, 30, 50, 90] : [160]);
    var n = o.bon ? 70 : 18; o.d.forEach(function (d) { if (d.perdu) return; grains(o, Math.ceil(n / o.d.length), function () { var a = rnd(0, 6.28), s = rnd(40, o.bon ? 420 : 170); return { x: d.x + Math.cos(a) * d.S * .8, y: d.y + Math.sin(a) * d.S * .8, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ay: o.bon > 0 ? -40 : 60, r: rnd(3, o.bon ? 11 : 7), d: rnd(.5, o.bon ? 1.7 : .9), t0: t, c: Math.random() < .3 ? [1, .95, .8] : o.genre === 'objet' ? [1, .5, .12] : o.G }; }); });
  }
  function apres(o, t, dt) {
    if (o.bon > 0) { if (t > o.tp + .9 && t < o.dur + 1) emet(o, 'or', 22, o.tp + .9, t, function () { return { x: rnd(0, W), y: -20, vx: rnd(-20, 20), vy: rnd(90, 190), ond: 46, r: rnd(6, 13), w: rnd(-2, 2), d: rnd(2, 3.4), c: [1, rnd(.62, .82), .22], feuille: 1 }; }); }
    else if (t < o.dur + 1.3) { emet(o, 'flamme', 120, o.tp, t, function () { var g = Math.random() < .5, lim = H * (1 - .75 * cl((t - o.tp) / 1.8)); return { x: g ? rnd(-14, 16) : W + rnd(-16, 14), y: rnd(lim, H + 10), vx: (g ? 1 : -1) * rnd(0, 26), vy: rnd(-330, -130), ond: 40, r: rnd(18, 54), d: rnd(.8, 1.5), c: Math.random() < .35 ? [1, .66, .2] : [1, .24, .04], gros: 1, a: .55 }; }); }
  }
  /* cercle dessiné une fois par école, effet et taille, puis recopié ; net sur écran dense */
  function vignette(cv, ec, ef, net, taille_) {
    var d = Math.min(window.devicePixelRatio || 1, 3), w = taille_ || cv.clientWidth || 44, detache = !cv.clientWidth;
    ec = a_.call(ECOLE, ec) ? ec : 'évocation'; if (!a_.call(EF, ef)) ef = ec;
    var k = [ec, ef, net ? 1 : 0, w, d].join('|'); if (cv.nvCercle === k) return cv;
    var m = vig[k], x;
    if (!m) { m = vig[k] = document.createElement('canvas'); m.width = m.height = Math.round(w * d); x = m.getContext('2d'); if (window.Path2D) { x.scale(d, d); sceau(x, w / 2, w / 2, w * (net ? .42 : .36), 1, effet(ef, ec)[0], 1, .5, ec, net); } }
    cv.width = cv.height = m.width; if (taille_ || detache || cv.clientWidth !== w) cv.style.width = cv.style.height = w + 'px';
    x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(m, 0, 0); cv.nvCercle = k; return cv;
  }
  function etat() { return { boucle: !!raf, enCours: !!cur, webgl: !mort && !perdu, perdu: perdu, densite: D, qualite: qualite, toile: cg ? [cg.width, cg.height] : null, eclair: cur && cur.ecl ? cur.ecl.t : null, lueurs: Object.keys(glow).length, mailles: Object.keys(mesh).length, cercles: Object.keys(vig).length, des: cur ? cur.d.map(function (d) { return { x: d.x, y: d.y, S: d.S, f: d.f, v: d.v, M: d.M.slice() }; }) : [] }; }
  var Des = { lancer: lancer, vignette: vignette, ecoles: Object.keys(ECOLE), effets: Object.keys(EF), couleur: function (ef, ec) { return effet(ef, ec)[0].slice(); }, simple: false, reprise: 700, vitesse: 1, gel: null, qualiteFixe: false, arreter: arreter, etat: etat, preuve: { solide: solide, pose: pose, grille: grille, deplie: deplie } };
  return Des;
})();
