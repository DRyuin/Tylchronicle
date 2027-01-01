/* personnage-regles.js : données et règles pures de personnage (races, classes, sous-classes, traits). ES5, sans DOM.
   Chargé avant app.js (window.tylPerso, alias dans app.js). Sous Node : définir global.window et charger data.js d'abord
   (les sous-classes viennent de window.TD.SUBS). Test : tools/personnage-pur.js. */
(function (root) {
'use strict';
/* copies de app.js (esc, int), pour que le module se suffise */
function esc(s) { return String(s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
function int(v, fb) { var n = parseInt(v, 10); return isNaN(n) ? fb : n; }

var SUBS = (root && root.TD && root.TD.SUBS) || {};
var SUB2 = {"Ensorceleur":{"l": "Ancêtre draconique", "lv": 1, "if": "Lignée draconique", "o": {"Dragon d'airain": "dégâts de feu pour l'affinité élémentaire (niveau 6) ; parle le draconique", "Dragon d'argent": "dégâts de froid pour l'affinité élémentaire (niveau 6) ; parle le draconique", "Dragon blanc": "dégâts de froid pour l'affinité élémentaire (niveau 6) ; parle le draconique", "Dragon bleu": "dégâts de foudre pour l'affinité élémentaire (niveau 6) ; parle le draconique", "Dragon de bronze": "dégâts de foudre pour l'affinité élémentaire (niveau 6) ; parle le draconique", "Dragon de cuivre": "dégâts de acide pour l'affinité élémentaire (niveau 6) ; parle le draconique", "Dragon noir": "dégâts de acide pour l'affinité élémentaire (niveau 6) ; parle le draconique", "Dragon d'or": "dégâts de feu pour l'affinité élémentaire (niveau 6) ; parle le draconique", "Dragon rouge": "dégâts de feu pour l'affinité élémentaire (niveau 6) ; parle le draconique", "Dragon vert": "dégâts de poison pour l'affinité élémentaire (niveau 6) ; parle le draconique", "Dragon de brume": "homebrew : donne accès aux sorts de brume (Volute, Voile de brume, Riposte de brume, Dragonnet de brume) ; mode de brume choisi à la fin de chaque repos long (Brûlante : feu, Glaciale : froid, Asphyxiante : contrôle sans dégâts) ; parle le draconique"}},"Guerrier":{"l":"Style de combat","lv":1,"o":{"Archerie":"+2 aux attaques à distance","Arme à deux mains":"relance les 1 et 2 aux dégâts","Combat à deux armes":"ajoute le modificateur aux dégâts de la seconde attaque","Défense":"+1 CA en armure","Duel":"+2 aux dégâts avec une arme à une main","Protection":"désavantage à l'attaque contre un allié proche (bouclier)"}},"Maître de familier":{"l":"Style de combat","lv":1,"o":{"Archerie":"+2 aux attaques à distance","Arme à deux mains":"relance les 1 et 2 aux dégâts","Combat à deux armes":"ajoute le modificateur aux dégâts de la seconde attaque","Défense":"+1 CA en armure","Duel":"+2 aux dégâts avec une arme à une main","Protection":"désavantage à l'attaque contre un allié proche (bouclier)"}},"Paladin":{"l":"Style de combat","lv":2,"o":{"Arme à deux mains":"relance les 1 et 2 aux dégâts","Défense":"+1 CA en armure","Duel":"+2 aux dégâts avec une arme à une main","Protection":"désavantage à l'attaque contre un allié proche (bouclier)"}},"Rôdeur":{"l":"Style de combat","lv":2,"o":{"Archerie":"+2 aux attaques à distance","Combat à deux armes":"ajoute le modificateur aux dégâts de la seconde attaque","Défense":"+1 CA en armure","Duel":"+2 aux dégâts avec une arme à une main"}},"Occultiste":{"l":"Faveur de pacte","lv":3,"o":{"Pacte de la chaîne":"sort familier ; familier spécial (diablotin, pseudodragon, quasit, sprite…)","Pacte de la lame":"invoque une arme de pacte à la demande, maîtrise","Pacte du grimoire":"Livre des ombres : 3 sorts mineurs de n'importe quelle classe"}}};
var RACES = [
{ g: 'Elfe', o: [
{ n: 'Haut-elfe', asi: { dex: 2, int: 1 }, sp: '9 m', tr: ['Vision dans le noir 18 m', 'Sens aiguisés (Perception)', 'Ascendance féerique', 'Transe', 'Armes elfiques', 'Un sort mineur de magicien (INT)'] },
{ n: 'Elfe des bois', asi: { dex: 2, sag: 1 }, sp: '10,5 m', tr: ['Vision dans le noir 18 m', 'Sens aiguisés (Perception)', 'Ascendance féerique', 'Transe', 'Armes elfiques', 'Cachette naturelle'] },
{ n: 'Drow', asi: { dex: 2, cha: 1 }, sp: '9 m', tr: ['Vision dans le noir 36 m', 'Sensibilité au soleil', 'Ascendance féerique', 'Transe', 'Magie drow (lumières dansantes)', 'Armes drows'] }] },
{ g: 'Elfe-fée', o: [{ n: 'Elfe-fée', asi: { cha: 2, dex: 1 }, sp: '9 m, vol 9 m', tr: ['Vol 9 m (10 × bonus de maîtrise rounds entre deux repos longs)', 'Vision dans le noir 18 m', 'Particularité féerique (d8, esthétique)', 'Magie féerique (feu féerique niv. 3, pas brumeux niv. 5)', 'Langues : commun, elfique, sylvestre'] }] },
{ g: 'Halfelin', o: [
{ n: 'Halfelin pied-léger', asi: { dex: 2, cha: 1 }, sp: '7,5 m', z: 'P', tr: ['Chanceux (relance les 1)', 'Brave', 'Agilité halfeline', 'Discrétion naturelle'] },
{ n: 'Halfelin robuste', asi: { dex: 2, con: 1 }, sp: '7,5 m', z: 'P', tr: ['Chanceux (relance les 1)', 'Brave', 'Agilité halfeline', 'Résistance des robustes (poison)'] }] },
{ g: 'Humain', o: [{ n: 'Humain', asi: {}, sp: '9 m', tr: ['+1 à deux caractéristiques au choix (à régler à la main)', 'Une compétence au choix', 'Un don au choix'] }, { n: 'Humain (variante)', asi: {}, sp: '9 m', tr: ['+1 à deux caractéristiques au choix (à régler à la main)', 'Une compétence au choix', 'Un don au choix'] }] },
{ g: 'Nain', o: [
{ n: 'Nain des collines', asi: { con: 2, sag: 1 }, sp: '7,5 m', tr: ['Vision dans le noir 18 m', 'Résistance naine (poison)', 'Ténacité naine (+1 PV par niveau)'], hpl: 1 },
{ n: 'Nain des montagnes', asi: { con: 2, for: 2 }, sp: '7,5 m', tr: ['Vision dans le noir 18 m', 'Résistance naine (poison)', 'Armures légères et intermédiaires'] }] },
{ g: 'Demi-elfe', o: [{ n: 'Demi-elfe', asi: { cha: 2 }, sp: '9 m', tr: ['+1 à deux autres caractéristiques au choix (à régler à la main)', 'Vision dans le noir 18 m', 'Ascendance féerique'] }] },
{ g: 'Demi-orc', o: [{ n: 'Demi-orc', asi: { for: 2, con: 1 }, sp: '9 m', tr: ['Vision dans le noir 18 m', 'Menaçant (maîtrise de Intimidation)', 'Acharnement (à 0 PV, repasse à 1 PV ; 1/repos long)', 'Sauvagerie (critique au corps à corps : un dé de dégâts de plus)'] }] },
{ g: 'Drakéide', o: [{ n: 'Drakéide', asi: { for: 2, cha: 1 }, sp: '9 m', tr: ['Ascendance draconique', 'Souffle', 'Résistance aux dégâts'] }] },
{ g: 'Gnome', o: [
{ n: 'Gnome des forêts', asi: { int: 2, dex: 1 }, sp: '7,5 m', z: 'P', tr: ['Vision dans le noir 18 m', 'Ruse gnome', 'Illusionniste-né (illusion mineure)', 'Communication avec les petits animaux'] },
{ n: 'Gnome des roches', asi: { int: 2, con: 1 }, sp: '7,5 m', z: 'P', tr: ['Vision dans le noir 18 m', 'Ruse gnome', 'Connaissance en ingénierie', 'Bricoleur'] }] },
{ g: 'Tieffelin', o: [{ n: 'Tieffelin', asi: { int: 1, cha: 2 }, sp: '9 m', tr: ['Vision dans le noir 18 m', 'Résistance infernale (feu)', 'Ascendance infernale (thaumaturgie)'] }] },
{ g: 'Andromorphes', o: [
{ n: 'Aarakocra', asi: { dex: 2, sag: 1 }, sp: '7,5 m, vol 15 m', tr: ['Vol 15 m', 'Serres (1d4 tranchant)'], atk: ['Serres', 'for', '1d4', 'tranchant'] },
{ n: 'Anuran des forêts', asi: { dex: 2, sag: 1 }, sp: '4,5 m', z: 'TP', tr: ['Amphibien', 'Agilité amphibienne', 'Saut prodigieux', 'Langue adhésive', 'Camouflage forestier', 'Grimpeur arboricole'] },
{ n: 'Anuran des marais', asi: { dex: 2, con: 1 }, sp: '4,5 m', z: 'TP', tr: ['Amphibien', 'Agilité amphibienne', 'Saut prodigieux', 'Langue adhésive', 'Eaux des marais (avantage contre le poison)', 'Pieds palmés'] },
{ n: 'Anuran de la jungle', asi: { dex: 2, cha: 1 }, sp: '4,5 m', z: 'TP', tr: ['Amphibien', 'Agilité amphibienne', 'Saut prodigieux', 'Langue adhésive', 'Planeur', 'Poison naturel'] },
{ n: 'Axolotl', asi: { dex: 2, con: 1 }, sp: '7,5 m, nage', z: 'P', tr: ['Vision dans le noir 18 m', 'Amphibie', 'Régénération d\'axolotl', 'Dépendance à l\'eau', 'Visage attendrissant'] },
{ n: 'Rhinofolk', asi: { for: 2, con: 1 }, sp: '9 m', tr: ['Charge (attaque de corne)', 'Peau résistante (CA 12 + DEX sans armure)', 'Poitrine large', 'Constitution puissante', 'Élan'] },
{ n: 'Otterfolk combattant', asi: { for: 2, int: 1 }, sp: '7,5 m, nage 9 m', z: 'P', tr: ['Vision dans l\'obscurité 18 m', 'Résilience de loutre', 'Retenir sa respiration', 'Griffes (1d4 tranchant)', 'Athlète naturel (Athlétisme)'], atk: ['Griffes', 'for', '1d4', 'tranchant'] },
{ n: 'Otterfolk bâtisseur', asi: { for: 1, int: 1, con: 1 }, sp: '7,5 m, nage 9 m', z: 'P', tr: ['Vision dans l\'obscurité 18 m', 'Résilience de loutre', 'Retenir sa respiration', 'Travailleur acharné', 'Artisan naturel (un outil au choix)'] },
{ n: 'Otterfolk pêcheur', asi: { for: 1, int: 1, dex: 1 }, sp: '7,5 m, nage 12 m', z: 'P', tr: ['Vision dans l\'obscurité 18 m', 'Résilience de loutre', 'Retenir sa respiration', 'Nageur rapide', 'Instinct de survivant'] },
{ n: 'Crabfolk', asi: { con: 2, for: 1 }, sp: '7,5 m, nage', tr: ['Respiration marine', 'Armure naturelle (CA 13 + CON sans armure)', 'Pinces déchirantes (1d6 + FOR tranchant)', 'Habitant des profondeurs'], atk: ['Pinces', 'for', '1d6', 'tranchant'] },
{ n: 'Foxfolk', asi: { dex: 2, cha: 1 }, sp: '10,5 m', tr: ['Vision dans le noir 18 m', 'Nature sournoise (Escamotage, Persuasion)', 'Griffes (1d6 tranchant)', 'Filou de nature', 'Agilité féline', 'Transe'], atk: ['Griffes', 'for', '1d6', 'tranchant'] },
{ n: 'Walrusfolk (longues défenses)', asi: { for: 1, con: 1, sag: 1 }, sp: '9 m', tr: ['Apnée 25 minutes', 'Né des régions arctiques', 'Couches de graisse', 'Défenses (1d6 + FOR perforant)'], atk: ['Défenses', 'for', '1d6', 'perforant'] },
{ n: 'Walrusfolk (courtes défenses)', asi: { for: 1, con: 1, int: 1 }, sp: '9 m', tr: ['Apnée 25 minutes', 'Né des régions arctiques', 'Magie des défenses courtes (rayon de givre, tempête de grêle au niveau 5)', 'Défenses (1d4 + FOR perforant)'], atk: ['Défenses', 'for', '1d4', 'perforant'] }] }
];
var CLASSES = [
{ n: 'Barbare', dv: 12, ca: 'barb', sv: 'FOR, CON', arm: 'légères, intermédiaires, boucliers', wp: 'simples et martiales', sk: '2 parmi dressage, athlétisme, intimidation, nature, perception, survie',
eq: ['Grande hache (ou arme de mêlée martiale)', 'Deux haches de jet (ou arme simple)', 'Sac d\'explorateur', 'Quatre javelots'],
atk: [['Grande hache', 'for', '1d12', 'tranchant'], ['Hache de jet', 'for', '1d6', 'tranchant'], ['Javelot', 'for', '1d6', 'perforant']] },
{ n: 'Barde', dv: 8, ca: 'leather', sv: 'DEX, CHA', arm: 'légères', wp: 'simples, arbalètes de poing, épées longues, rapières, épées courtes', sk: '3 au choix', cast: { ab: 'cha', type: 'full', cant: 2 },
eq: ['Rapière', 'Sac de diplomate', 'Luth', 'Armure de cuir', 'Dague'],
atk: [['Rapière', 'fin', '1d8', 'perforant'], ['Dague', 'fin', '1d4', 'perforant']],
sc: ['Vicious Mockery', 'Minor Illusion', 'Mage Hand', 'Prestidigitation', 'Dancing Lights', 'Message'],
ss: ['Healing Word', 'Dissonant Whispers', 'Faerie Fire', 'Charm Person', 'Hold Person', 'Invisibility', 'Suggestion', 'Hypnotic Pattern', 'Dispel Magic', 'Polymorph', 'Dimension Door', 'Greater Invisibility', 'Mass Cure Wounds', 'Dominate Person', 'Heal', 'Teleport'] },
{ n: 'Clerc', dv: 8, ca: 'scale+sh', sv: 'SAG, CHA', arm: 'légères, intermédiaires, boucliers', wp: 'simples', sk: '2 parmi histoire, intuition, médecine, persuasion, religion', cast: { ab: 'sag', type: 'full', cant: 3 },
eq: ['Masse d\'armes', 'Armure d\'écailles', 'Arbalète légère et 20 carreaux', 'Sac d\'ecclésiastique', 'Bouclier', 'Symbole sacré'],
atk: [['Masse d\'armes', 'for', '1d6', 'contondant'], ['Arbalète légère', 'dex', '1d8', 'perforant']],
sc: ['Sacred Flame', 'Guidance', 'Thaumaturgy', 'Spare the Dying', 'Light', 'Toll the Dead'],
ss: ['Cure Wounds', 'Bless', 'Healing Word', 'Guiding Bolt', 'Shield of Faith', 'Spiritual Weapon', 'Lesser Restoration', 'Spirit Guardians', 'Revivify', 'Dispel Magic', 'Banishment', 'Death Ward', 'Mass Cure Wounds', 'Flame Strike', 'Heal', 'Raise Dead'] },
{ n: 'Druide', dv: 8, ca: 'leather+sh', sv: 'INT, SAG', arm: 'légères, intermédiaires, boucliers (pas de métal)', wp: 'massues, poignards, fléchettes, javelots, masses, bâtons, cimeterres, faucilles, frondes, lances', sk: '2 parmi arcanes, dressage, intuition, médecine, nature, perception, religion, survie', cast: { ab: 'sag', type: 'full', cant: 2 },
eq: ['Bouclier en bois', 'Cimeterre', 'Armure de cuir', 'Sac d\'explorateur', 'Focaliseur druidique'],
atk: [['Cimeterre', 'fin', '1d6', 'tranchant'], ['Gourdin', 'for', '1d4', 'contondant']],
sc: ['Druidcraft', 'Shillelagh', 'Produce Flame', 'Guidance', 'Thorn Whip', 'Primal Savagery'],
ss: ['Healing Word', 'Entangle', 'Goodberry', 'Faerie Fire', 'Moonbeam', 'Barkskin', 'Call Lightning', 'Conjure Animals', 'Polymorph', 'Wall of Fire', 'Ice Storm'] },
{ n: 'Druide (enfant de la mer)', dv: 8, ca: 'sea', sv: 'SAG, CHA', arm: 'aucune', wp: 'simples, trident', sk: '2 parmi acrobaties, dressage, histoire, intuition, intimidation, perception, survie, médecine, discrétion', cast: { ab: 'sag', type: 'full', cant: 4 },
eq: ['Trident (ou arme simple)', 'Luth (ou autre instrument)', 'Sac d\'explorateur ou d\'érudit', 'Focaliseur (symbole de l\'océan)'],
atk: [['Trident', 'for', '1d6', 'perforant']],
sc: ['Shape Water', 'Frostbite', 'Guidance', 'Gust'],
ss: ['Absorb Elements', 'Fog Cloud', 'Shield', 'Create or Destroy Water', 'Hold Person', 'Gust of Wind', 'Pass without Trace', 'Water Breathing', 'Call Lightning', 'Control Water', 'Ice Storm', 'Cone of Cold', 'Maelstrom'] },
{ n: 'Maître de familier', dv: 10, ca: 'studded', sv: 'DEX, INT', arm: 'légères', wp: 'simples et martiales', sk: '2 parmi acrobaties, dressage, arcanes, tromperie, intimidation, persuasion, escamotage, discrétion, survie',
eq: ['Deux épées courtes', 'Arbalète légère et 20 carreaux', 'Armure de cuir clouté', 'Sac d\'explorateur', 'Un familier (à choisir avec le MJ)'],
atk: [['Épée courte', 'fin', '1d6', 'perforant'], ['Arbalète légère', 'dex', '1d8', 'perforant']] },
{ n: 'Ensorceleur', dv: 6, ca: 'unarm', sv: 'CON, CHA', arm: 'aucune', wp: 'dagues, fléchettes, frondes, bâtons, arbalètes légères', sk: '2 parmi arcanes, intimidation, intuition, persuasion, religion, tromperie', cast: { ab: 'cha', type: 'full', cant: 4 },
eq: ['Arbalète légère et 20 carreaux', 'Sacoche à composantes', 'Sac d\'exploration souterraine', 'Deux dagues'],
atk: [['Arbalète légère', 'dex', '1d8', 'perforant'], ['Dague', 'fin', '1d4', 'perforant']],
sc: ['Fire Bolt', 'Ray of Frost', 'Shocking Grasp', 'Mage Hand', 'Minor Illusion', 'Prestidigitation'],
ss: ['Magic Missile', 'Shield', 'Burning Hands', 'Sleep', 'Misty Step', 'Scorching Ray', 'Hold Person', 'Fireball', 'Counterspell', 'Haste', 'Fly', 'Polymorph', 'Wall of Fire', 'Cone of Cold', 'Chain Lightning'] },
{ n: 'Guerrier', dv: 10, ca: 'chain+sh', sv: 'FOR, CON', arm: 'toutes, boucliers', wp: 'simples et martiales', sk: '2 parmi acrobaties, athlétisme, dressage, histoire, intimidation, intuition, perception, survie',
eq: ['Cotte de mailles', 'Arme de guerre (épée longue) et bouclier', 'Arbalète légère et 20 carreaux', 'Sac d\'exploration souterraine'],
atk: [['Épée longue', 'for', '1d8', 'tranchant'], ['Arbalète légère', 'dex', '1d8', 'perforant'], ['Hachette', 'for', '1d6', 'tranchant']] },
{ n: 'Magicien', dv: 6, ca: 'unarm', sv: 'INT, SAG', arm: 'aucune', wp: 'dagues, fléchettes, frondes, bâtons, arbalètes légères', sk: '2 parmi arcanes, histoire, intuition, investigation, médecine, religion', cast: { ab: 'int', type: 'full', cant: 3 },
eq: ['Bâton', 'Sacoche à composantes', 'Sac d\'érudit', 'Grimoire'],
atk: [['Bâton', 'for', '1d6', 'contondant'], ['Dague', 'fin', '1d4', 'perforant']],
sc: ['Fire Bolt', 'Mage Hand', 'Prestidigitation', 'Light', 'Ray of Frost', 'Minor Illusion'],
ss: ['Magic Missile', 'Shield', 'Mage Armor', 'Sleep', 'Detect Magic', 'Misty Step', 'Invisibility', 'Scorching Ray', 'Fireball', 'Counterspell', 'Fly', 'Haste', 'Dimension Door', 'Polymorph', 'Wall of Force', 'Cone of Cold', 'Teleport'] },
{ n: 'Moine', dv: 8, ca: 'monk', sv: 'FOR, DEX', arm: 'aucune', wp: 'simples, épées courtes', sk: '2 parmi acrobaties, athlétisme, discrétion, histoire, intuition, religion',
eq: ['Épée courte', 'Sac d\'exploration souterraine', '10 fléchettes'],
atk: [['Coup à mains nues', 'fin', '1d4', 'contondant'], ['Épée courte', 'fin', '1d6', 'perforant'], ['Fléchette', 'dex', '1d4', 'perforant']] },
{ n: 'Occultiste', dv: 8, ca: 'leather', sv: 'SAG, CHA', arm: 'légères', wp: 'simples', sk: '2 parmi arcanes, histoire, intimidation, investigation, nature, religion, tromperie', cast: { ab: 'cha', type: 'pact', cant: 2 },
eq: ['Arbalète légère et 20 carreaux', 'Sacoche à composantes', 'Sac d\'érudit', 'Armure de cuir', 'Deux dagues'],
atk: [['Arbalète légère', 'dex', '1d8', 'perforant'], ['Dague', 'fin', '1d4', 'perforant']],
sc: ['Eldritch Blast', 'Minor Illusion', 'Mage Hand', 'Prestidigitation', 'Chill Touch'],
ss: ['Hex', 'Hellish Rebuke', 'Armor of Agathys', 'Misty Step', 'Hold Person', 'Darkness', 'Counterspell', 'Fear', 'Hunger of Hadar', 'Banishment', 'Dimension Door'] },
{ n: 'Paladin', dv: 10, ca: 'chain+sh', sv: 'SAG, CHA', arm: 'toutes, boucliers', wp: 'simples et martiales', sk: '2 parmi athlétisme, intimidation, intuition, médecine, persuasion, religion', cast: { ab: 'cha', type: 'half', cant: 0 },
eq: ['Cotte de mailles', 'Arme de guerre (épée longue) et bouclier', 'Cinq javelines', 'Sac d\'ecclésiastique', 'Symbole sacré'],
atk: [['Épée longue', 'for', '1d8', 'tranchant'], ['Javeline', 'for', '1d6', 'perforant']],
ss: ['Bless', 'Cure Wounds', 'Shield of Faith', 'Compelled Duel', 'Thunderous Smite', 'Divine Favor', 'Lesser Restoration', 'Branding Smite', 'Revivify', 'Aura of Vitality', 'Banishing Smite', 'Death Ward'] },
{ n: 'Rôdeur', dv: 10, ca: 'scale', sv: 'FOR, DEX', arm: 'légères, intermédiaires, boucliers', wp: 'simples et martiales', sk: '3 parmi athlétisme, discrétion, dressage, intuition, investigation, nature, perception, survie', cast: { ab: 'sag', type: 'half', cant: 0 },
eq: ['Armure d\'écailles', 'Deux épées courtes', 'Arc long et carquois de 20 flèches', 'Sac d\'exploration souterraine'],
atk: [['Arc long', 'dex', '1d8', 'perforant'], ['Épée courte', 'fin', '1d6', 'perforant']],
ss: ['Hunter\'s Mark', 'Cure Wounds', 'Goodberry', 'Ensnaring Strike', 'Pass without Trace', 'Lesser Restoration', 'Spike Growth', 'Conjure Animals', 'Lightning Arrow', 'Freedom of Movement'] },
{ n: 'Roublard', dv: 8, ca: 'leather', sv: 'DEX, INT', arm: 'légères', wp: 'simples, arbalètes de poing, épées courtes et longues, rapières', sk: '4 parmi acrobaties, athlétisme, discrétion, escamotage, intimidation, intuition, investigation, perception, persuasion, représentation, tromperie',
eq: ['Rapière', 'Arc court et carquois de 20 flèches', 'Sac de cambrioleur', 'Armure de cuir', 'Deux dagues', 'Outils de voleur'],
atk: [['Rapière', 'fin', '1d8', 'perforant'], ['Arc court', 'dex', '1d6', 'perforant'], ['Dague', 'fin', '1d4', 'perforant']] },
{ n: 'Chaman spirituel', dv: 8, ca: 'unarm', sv: 'SAG, CON', arm: 'légères, intermédiaires, boucliers', wp: 'simples, martiales sans les propriétés lourde ou à deux mains', sk: '2 parmi dressage, arcanes, histoire, intuition, médecine, nature, persuasion, perception, religion, discrétion, survie',
eq: ['Bâton ou lance (ou arme simple)', 'Arbalète légère et 20 carreaux, ou arc court et 20 flèches', 'Sac d\'explorateur ou de prêtre', 'Focus druidique (totem, bâton ou baguette ornée)', 'Trousse de soins'],
atk: [['Bâton', 'for', '1d6', 'contondant'], ['Arc court', 'dex', '1d6', 'perforant']] },
{ n: 'Clerc (variante)', dv: 8, ca: 'scale+sh', sv: 'SAG, CHA', arm: 'légères, intermédiaires, boucliers', wp: 'simples', sk: '2 au choix' }
];
CLASSES.pop();
function raceByName(n) { if (n === 'Otterfolk nageur') n = 'Otterfolk pêcheur'; for (var i = 0; i < RACES.length; i++) for (var j = 0; j < RACES[i].o.length; j++) if (RACES[i].o[j].n === n) return RACES[i].o[j]; return null; }
function classByName(n) { for (var i = 0; i < CLASSES.length; i++) if (CLASSES[i].n === n) return CLASSES[i]; return null; }
function mod10(n) { return Math.floor((n - 10) / 2); }

function subDef(cn) { return SUBS[cn] || null; }
function sub2Def(cn) { return SUB2[cn] || null; }
function sub2On(d, sub) { return !!d && (!d.if || sub === d.if); }
function hbOk(r, sub2) { return !r.hb || r.hb === sub2; }
function subOptHTML(def, cur) {
if (!def) return '<option value=""></option>';
var names = Object.keys(def.o), known = false;
return '<option value="">— Choisir —</option>' + names.map(function (n) { if (n === cur) known = true; return '<option' + (n === cur ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + (cur && !known ? '<option selected>' + esc(cur) + '</option>' : '');
}

var BASEF = { 'Guerrier': [
[1, 'Style de combat', 'un style au choix (Archerie +2 à distance, Défense +1 CA en armure, Duel +2 dégâts à une main, Arme à deux mains, Protection, Combat à deux armes)'],
[1, 'Second souffle', 'action bonus : regagne 1d10 + niveau de guerrier PV ; 2 utilisations (3 au niveau 4, 4 au niveau 10) ; 1 au repos court, tout au repos long'],
[2, 'Fougue', 'une action supplémentaire pendant ton tour ; 1 utilisation par repos court ou long (2 au niveau 17)'],
[4, 'Amélioration de caractéristiques', '+2 à une caractéristique ou +1 à deux (aussi aux niveaux 6, 8, 12, 14, 16 et 19)'],
[5, 'Attaque supplémentaire', '2 attaques par action Attaquer (3 au niveau 11, 4 au niveau 20)'],
[9, 'Inflexible', 'relance un jet de sauvegarde raté et garde le nouveau résultat ; 1 utilisation par repos long (2 au niveau 13, 3 au niveau 17)']
], 'Druide (enfant de la mer)': [
[1, 'Né de l\'océan', 'vitesse de nage égale à ta vitesse de marche'],
[1, 'Défense sans armure', 'sans armure : CA = 10 + mod. de CHA + mod. de SAG'],
[1, 'Voie des 7 mers', 'niv. 3 Marin (maîtrise des véhicules aquatiques, avantage aux tests, navigation sans carte) ; niv. 10 Bénédiction de l\'océan (toucher : respiration aquatique et vitesse de nage = vitesse, 1 h, bonus de maîtrise fois/repos long) ; niv. 14 Invocation de navire (1 min, à 36 m d\'une grande étendue d\'eau : navire de guerre et 25 matelots pendant 24 h ; 1/repos long ou emplacement de niv. 7+)'],
[2, 'Flux des marées : défense ondoyante', 'réaction, toi ou un allié à 3 m touché : désavantage au jet d\'attaque ; 1/repos court'],
[3, 'Voie de l\'océan', 'océan sombre, mer morte ou maelström éternel (voir la sous-classe)'],
[5, 'Montée des profondeurs', 'Résilience abyssale : résistance au froid, avantage aux JdS contre empoigné ou entravé ; Renforcement aquatique : action bonus, 1 min : +3 m, ignore le terrain difficile non magique, respire sous l\'eau, vision dans le noir 18 m'],
[7, 'Courants de puissance : bouclier des marées', 'action bonus, 1 min : résistance contondant/perforant/tranchant, 2d6 froid aux créatures qui te touchent au corps à corps ; 1/repos court ou long'],
[9, 'Marche des vagues', 'tu te déplaces sur les surfaces verticales et les liquides pendant ton tour sans tomber'],
[15, 'Courroux des profondeurs', 'indiqué au tableau de la source mais non décrit : à préciser avec le MJ']
], 'Chaman spirituel': [
[1, 'Perception des esprits', 'tu vois les esprits des morts (fantômes, spectres, incorporels, même invisibles ou éthérés) à 18 m et sens les lieux hantés ; Conseil spirituel : toi ou une créature à 9 m gagne l\'effet d\'Assistance (+1d4), mod. de SAG + bonus de maîtrise fois/repos long, avantage en Intuition avec esprits et morts-vivants ; Communion avec les morts : rituel de 10 min = Communication avec les morts sans emplacement, ou en action pour 1 PE'],
[2, 'Énergie spirituelle', 'réserve de PE = (niveau + bonus de maîtrise) × 2, récupérée au repos long ; DD de chaman = 8 + bonus de maîtrise + mod. de SAG'],
[2, 'Frappes liées à l\'âme', 'action bonus, 1 PE, 1 min : +1d8 radiant, nécrotique ou psychique aux attaques d\'arme ; +2 PE pour l\'effet : radiant = Marque empyréenne (avantage contre la cible, plus d\'invisibilité), nécrotique = Déchirure abyssale (tu récupères des PV), psychique = Étreinte des limbes (désavantage aux JdS d\'INT, SAG et CHA jusqu\'à la fin de son prochain tour)'],
[3, 'Réservoir d\'âmes', 'objet qui garde les âmes capturées : capacité 5 (niv. 3), 6 (4), 7 (5), 8 (6), 9 (8), 10 (10), 11 (12), 12 (14), 13 (16), 14 (18), illimitée (20) ; Moisson d\'âme : créature morte à 9 m dont le corps est intact, action, d20 + SAG + bonus de maîtrise contre DD 10 + FP ; +2 par heure écoulée (max +8), +3 et +2 PE cumulés par échec précédent, +2 par FP au-dessus de ta limite de Forme d\'âme, − bonus de maîtrise si toi ou un allié avez porté le coup fatal ; sans jet si la créature est consentante ; inutilisable sur les créatures sans âme'],
[3, 'Forme d\'âme', 'action bonus : tu te transformes en créature dont l\'âme est dans le réservoir, durée niveau/2 heures, FP max = niveau/2 (arrondi sup.) ; 2 utilisations (3 au niv. 6, 4 au niv. 11), 1 récupérée au repos court, toutes au repos long, ou 5 PE sans action ; PV temporaires (niveau + mod. de SAG) × 3 ; CA = 13 + mod. de SAG si supérieure ; tu gardes PV, INT, SAG, CHA, capacités de classe et langues'],
[6, 'Frappes libérées', 'tes attaques en Forme d\'âme sont magiques ; Frappes liées à l\'âme utilisables en forme'],
[6, 'Canalisation spirituelle : guérison des âmes', 'toucher, action : 1d8 PV par PE dépensé + mod. de SAG (max bonus de maîtrise PE par usage) ; en combat, bonus de maîtrise fois avant 10 min de recharge ; chaque PE supplémentaire à l\'activation divise par deux la recharge (min 1 min)'],
[7, 'Canalisation spirituelle : garde-spectre', 'action bonus, 3 PE : toi ou une créature à 9 m résiste au contondant, perforant et tranchant 1 min ; +1 PE par minute en plus (max 10 min) ; +1 PE par créature en plus (jusqu\'au mod. de SAG) ; recharge 10 min'],
[9, 'Canalisation spirituelle : résonance astrale', 'action bonus, 5 PE : tu hérites d\'un déplacement, d\'un sens, d\'un trait ou d\'une attaque d\'une âme du réservoir (autre que ta Forme d\'âme) pendant 1 min, DD = DD de chaman ; +1 PE : +1 min (max 10) ; +2 PE : autre déplacement ; +3 PE : second trait ou seconde attaque (même âme au niv. 9, autre âme au niv. 15) ; ni sorts ni actions légendaires ; recharge 1 h'],
[11, 'Ruine fantôme', 'action, 4 PE, créature visible à 18 m : JdS de SAG, échec = 2d10 force et étourdie jusqu\'à la fin de ton prochain tour (paralysée si échec de 5 ou plus), moitié si réussite ; +2 PE = +1d10 (max 10d10) ; 2 utilisations par repos long (3 au niv. 15, 4 au niv. 17)'],
[14, 'Canalisation spirituelle : éclipse éthérée', 'action, 6 PE, concentration, 1 min : aura de 9 m autour de toi ; JdS de SAG à l\'entrée ou au début du tour : désavantage aux JdS de FOR, DEX et CON, aux tests d\'INT, SAG et CHA et aux attaques jusqu\'au début de son prochain tour (réussite : immunisé au désavantage d\'attaque 24 h) ; +1 PE rayon 18 m ; +2 PE tests de FOR, DEX, CON ; +3 PE pas de réactions ; +4 PE vitesse réduite de moitié ; recharge 1 h'],
[18, 'Zénith du lieur d\'âmes', 'au début de chacun de tes tours tu regagnes 1 PE si le réservoir contient une âme ; Conseil sans fin : +1d4 aux jets de SAG, INT et CHA ; Résilience : résistance radiant et psychique, immunité nécrotique, ni charmé, effrayé ni possédé'],
[18, 'Conduit éternel', 'action, 12 PE, 1 min : Convergence spectrale (Résonance astrale : deux traits, attaques ou déplacements d\'une même âme) ; Fantôme vivant (réaction, 4 PE : résistance à tous les dégâts d\'une attaque) ; Frappes d\'âme (+mod. de SAG aux dégâts d\'une attaque, psychique, nécrotique ou radiant) ; Échos des disparus (réaction, 5 PE, créature morte à 9 m : écho 1 min = gardien (PV temporaires = moitié de ses PV, max 50), ombre vengeresse (une attaque) ou savoir d\'outre-tombe (une question)) ; 1/repos long']
], 'Maître de familier': [
[1, 'Familier du maître', 'forme permanente, parle ta langue et t\'appelle « maître » ; PV 10 (20 au niv. 4, 30 au niv. 10, 40 au niv. 16), CA = la tienne +1 ; s\'il meurt, tu le ramènes au repos long ; tu ne peux que le renvoyer temporairement'],
[2, 'Arme du familier', 'action du familier : il devient une arme selon son animal (chauve-souris glaive, chat hache d\'armes, crabe deux marteaux légers, grenouille/crapaud fléau, faucon/aigle épée longue, lézard deux serpes, pieuvre fouet, chouette pique, quipper morgenstern, rat lance, corbeau rapière, hippocampe bouclier, serpent dague empoisonnée, araignée filet, belette pic de guerre) ; dégâts magiques ; reprend sa forme après 5 coups réussis, puis 2 minutes avant de pouvoir se retransformer'],
[3, 'Voie du familier', 'élémentaire, sauvage ou arcanique (voir la sous-classe)'],
[5, 'Attaque supplémentaire', 'deux attaques par action Attaquer (trois au niv. 14)'],
[7, 'Sens du familier', 'télépathie à 45 m ; tu peux choisir de percevoir par sa vue ou son ouïe'],
[9, 'Forme du familier', 'action : tu fusionnes avec la forme animale (tes PV et tes caractéristiques mentales restent) ; 1/repos court ou long ; fin à 0 PV, après 5 min ou par action ; niv. 15 : forme géante ; niv. 18 : à 0 PV tu reviens à 1 PV (le familier tombe à 0), durée 10 min'],
[11, 'Animal totem', 'réaction, 1/repos long, selon l\'animal : chat/grenouille/rat = double mod. de DEX à un JdS de DEX ; chauve-souris/faucon/chouette/corbeau = moitié des dégâts de chute et pas de renversement ; pieuvre/quipper/hippocampe = pas de désavantage sous l\'eau 1 min ; crabe/lézard/belette = avantage aux attaques et JdS de For ; serpent/araignée = fin de l\'état empoisonné'],
[13, 'Arme du familier améliorée', 'dés de dégâts doublés ; l\'arme tient 10 coups réussis'],
[20, 'Familier ultime', 'dépense une utilisation d\'Animal totem en réaction pour deux attaques d\'arme supplémentaires ; Animal totem soigne aussi 1d10 + 20 PV']
] };
function baseTraits(cn, lvl) {
var l = BASEF[cn];
if (!l) return '';
return 'Capacités de ' + cn + ' :\n' + l.filter(function (f) { return f[0] <= lvl; }).map(function (f) { return '• niv. ' + f[0] + ' ' + f[1] + ' : ' + f[2]; }).join('\n');
}
function subTraits(cn, lvl, sub, sub2) {
var out = [], d = subDef(cn), d2 = sub2Def(cn);
if (d && sub) {
var fs = d.o[sub];
if (fs) {
if (lvl < d.lv) out.push(d.l + ' : ' + sub + ' (choisie au niveau ' + d.lv + ').');
else out.push(d.l + ' : ' + sub + '.\n' + fs.filter(function (f) { return f[0] <= lvl; }).map(function (f) { return '• niv. ' + f[0] + ' ' + f[1] + (f[2] ? ' : ' + f[2] : ''); }).join('\n'));
}
}
if (d2 && sub2On(d2, sub) && sub2 && d2.o[sub2] != null) out.push(d2.l + ' : ' + sub2 + (lvl < d2.lv ? ' (au niveau ' + d2.lv + ')' : ' — ' + d2.o[sub2]) + '.');
return out.join('\n');
}
function classesFromX(x) {
x = x || {};
if (Array.isArray(x.classes) && x.classes.length) return x.classes.map(function (c) { return { n: String(c.n || ''), lv: Math.max(1, Math.min(20, int(c.lv, 1))), sub: String(c.sub || ''), sub2: String(c.sub2 || '') }; });
return [{ n: String(x.classe || ''), lv: Math.max(1, Math.min(20, int(x.niveau, 5))), sub: String(x.sub || ''), sub2: String(x.sub2 || '') }];
}
function classLine(list) {
return list.filter(function (c) { return c.n; }).map(function (c) { return c.n + ' ' + c.lv + (c.sub || c.sub2 ? ' (' + [c.sub, c.sub2].filter(Boolean).join(', ') + ')' : ''); }).join(' / ');
}

var api = { SUBS: SUBS, SUB2: SUB2, RACES: RACES, CLASSES: CLASSES, BASEF: BASEF, raceByName: raceByName,
  classByName: classByName, mod10: mod10, subDef: subDef, sub2Def: sub2Def, sub2On: sub2On, hbOk: hbOk,
  subOptHTML: subOptHTML, baseTraits: baseTraits, subTraits: subTraits, classesFromX: classesFromX, classLine: classLine };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (root) root.tylPerso = api;
})(typeof window !== 'undefined' ? window : null);
