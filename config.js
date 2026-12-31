/* Configuration publique (aucun secret ici : la clé "publishable" est faite pour être dans la page).
   La clé secrète "service_role" ne doit JAMAIS apparaître dans ce dossier. */
window.TYL_CONFIG = {
  url: 'https://neiyezdentuijvezacfw.supabase.co',
  key: 'sb_publishable_xhqSkWcsFJEYydmH-trb-w_KInWjFp5',
  // signup: true VOLONTAIREMENT (revue mot de passe I5, 30/10) : Lyra n'a pas encore de compte et sa
  // 1re connexion par lien magique en dépend (shouldCreateUser). La barrière réelle est le trigger
  // d'invitation (tyl_require_invite) qui refuse toute adresse non invitée. Limite connue : l'API
  // répond 500 pour une adresse non invitée et 200 pour une invitée (l'écran affiche le même texte).
  // Passer à signup: false ET désactiver « Allow new users to sign up » dès que les 3 comptes existent.
  // flow: 'implicit' seulement pour revenir à l'ancien flux du lien magique (PKCE par défaut).
  // Attention : en flux implicite, un lien forgé peut connecter au compte d'un tiers (login CSRF) ;
  // l'écran « Choisis ton mot de passe » affiche donc le compte concerné.
  signup: true,
  // Nouvelle vue joueuse : false = absente ; 'choix' = bouton « Essayer la nouvelle vue » ; true = par défaut pour les joueuses (retour possible).
  nouvelleVue: false,
  redirect: (location.protocol === 'file:' ? 'http://localhost:5173' : location.origin + location.pathname.replace(/[^\/]*$/, ''))
};

/* Lien d'essai (pas un secret, aucun droit en plus) : ?essai=1 montre le bouton « Essayer la nouvelle vue » sur cet appareil, ?essai=0 le retire avec le choix de vue.
   Sans effet si nouvelleVue est déjà ouverte ci-dessus. Ne touche ni l'adresse ni la connexion. */
(function (c) {
  if (c.nouvelleVue !== false) return;
  var m = /(?:^\?|&)essai=([01])(?=&|$)/.exec(location.search || ''), v = m ? m[1] : '', oui = v === '1';
  try {
    if (v === '1') localStorage.setItem('tyl-essai', '1');
    else if (v === '0') { localStorage.removeItem('tyl-essai'); localStorage.removeItem('tyl-nv'); }
    else oui = localStorage.getItem('tyl-essai') === '1';
  } catch (e) { /* stockage refusé : l'essai vaut pour cette page */ }
  if (oui) c.nouvelleVue = 'choix';
})(window.TYL_CONFIG);

window.TYL_BLOB = window.TYL_CONFIG.url + '/storage/v1/object/public/assets/';
