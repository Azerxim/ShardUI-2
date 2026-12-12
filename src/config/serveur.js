import { MONNAIE } from "@/config/monnaie";

// ===== Mods et datapacks du serveur =====
// Onglet « Le serveur » de la page /aides (components/aides/FonctionnalitesServeur.jsx) : ce que chaque mod ou datapack
// change pour le joueur, et comment s'en servir. À tenir à jour avec les mods installés sur le serveur.
// Les gestes viennent des pages des mods (Modrinth, GitHub, vanillatweaks.net), vérifiées en décembre 2026 ; un réglage
// du serveur peut les changer (coût d'une waystone, droits d'une commande…).
//
// Une fonctionnalité : { id, nom, source, type ("mod" | "datapack"), icon, resume, etapes?, commandes?, lien?, client? }
// - id : ancre de la carte (/aides#serveur-waystones) ;
// - client : "requis" (sans le mod dans votre jeu, la fonction manque) ou "facultatif" (confort en plus) ;
// - lien : { href, libelle } vers un guide ou une page du site.

// Mods à installer dans son propre jeu : en tête de l'onglet
export const MODS_CLIENT = [
    { nom: "Plasmo Voice", texte: "Le chat vocal : sans lui, vous jouez normalement mais n'entendez personne.", requis: true, ancre: "plasmo-voice" },
    { nom: "JEI", texte: "Les recettes en jeu, y compris celles ajoutées par les datapacks.", ancre: "jei" },
    { nom: "Item Swapper", texte: "La roue pour changer vite d'objet.", ancre: "item-swapper" },
    { nom: "Distant Horizons", texte: "La vue très lointaine, nourrie par le serveur.", ancre: "distant-horizons" },
];

export const GROUPES_SERVEUR = [
    {
        id: "explorer",
        titre: "Explorer le monde",
        icon: "fa-solid fa-compass",
        texte: "Un monde généré pour le voyage : continents, fleuves, nouvelles structures et dimensions reliées.",
        fonctionnalites: [
            {
                id: "terrain", nom: "Continents et fleuves", source: "Continents · Climate Rivers · Streams Reflowing", type: "mod", icon: "fa-solid fa-earth-europe",
                resume: "Le monde a de vrais continents séparés par les océans, et des fleuves qui traversent les climats jusqu'à la mer.",
                etapes: [
                    "Suivre un fleuve mène presque toujours à la côte : c'est le chemin naturel pour relier deux régions.",
                    "Pour changer de continent, prévoyez un bateau, ou passez par le Nether.",
                ],
                lien: { href: "/outils#distance", libelle: "Distance et temps de trajet" },
            },
            {
                id: "structures", nom: "Nouvelles structures", source: "Moog's Structures · Villages de Qrafty · navires", type: "mod", icon: "fa-solid fa-dungeon",
                resume: "Temples, villages et avant-postes nouveaux dans les trois dimensions : villages bambou, japonais, jungle, mangrove, montagne, champignon, Halloween, de l'End… mais aussi des bunkers, des sites de fouilles, des navires marchands, fantômes ou de guerre, et un avant-poste de villageois dans l'End.",
                etapes: [
                    "Les chemins de Moog's Paths relient les villages entre eux : suivez-les pour trouver le suivant.",
                    "Emportez un pinceau : les sites de fouilles cachent des blocs suspects à dégager.",
                    "Les épaves sont refaites (Revamped Shipwrecks) : elles valent le détour au fond de l'eau.",
                ],
            },
            {
                id: "ocean-breaths", nom: "Respirer sous la mer", source: "Ocean Breaths", type: "datapack", icon: "fa-solid fa-water",
                resume: "Des bulles d'oxygène montent du fond des océans, pour explorer plus longtemps sans potion.",
                etapes: [
                    "Une bulle attrapée rend 30 secondes d'air, une seule fois.",
                    "Les cheminées sous-marines donnent de l'air tant qu'on reste dedans.",
                ],
            },
            {
                id: "end-above-overworld", nom: "L'End au-dessus du monde", source: "End Above Overworld", type: "datapack", icon: "fa-solid fa-arrows-up-down",
                resume: "L'End se trouve au-dessus de la surface : montez assez haut et vous y êtes.",
                etapes: [
                    "Dans le monde normal, au-dessus de la hauteur 360, vous passez dans l'End.",
                    "Dans l'End, en tombant sous la hauteur -40, vous revenez dans le monde normal : gare à la chute à l'arrivée.",
                ],
            },
            {
                id: "portails", nom: "Portails du Nether", source: "Nether Portal Fix · Custom Nether Portals · Server-Sided Portals", type: "mod", icon: "fa-solid fa-torii-gate",
                resume: "Un portail ramène toujours au portail d'où l'on vient, et il peut prendre la forme que vous voulez.",
                etapes: [
                    "Repasser un portail vous ramène au portail de départ, et non à un autre portail voisin.",
                    "Le cadre d'obsidienne n'a pas besoin d'être un rectangle : toute forme fermée s'allume.",
                    "D'autres portails sur mesure existent : l'équipe en fixe le cadre et l'objet qui les allume.",
                ],
                lien: { href: "/outils#nether", libelle: "Coordonnées du Nether" },
            },
            {
                id: "distant-horizons", nom: "Vue lointaine", source: "Distant Horizons", type: "mod", icon: "fa-solid fa-mountain-sun", client: "facultatif",
                resume: "Le paysage s'affiche jusqu'à l'horizon, bien au-delà de la distance de rendu normale.",
                etapes: [
                    "Installez Distant Horizons dans votre jeu : le serveur lui envoie le paysage lointain.",
                    "Sans le mod, rien ne change pour vous.",
                ],
            },
            {
                id: "bedrock", nom: "Bedrock cassable", source: "Weakened Bedrock", type: "datapack", icon: "fa-solid fa-hammer",
                resume: "La bedrock peut être cassée : elle redevient de la pierre.",
            },
        ],
    },
    {
        id: "voyager",
        titre: "Voyager",
        icon: "fa-solid fa-route",
        texte: "Points de passage, boussole et commandes : se déplacer sans se perdre.",
        fonctionnalites: [
            {
                id: "waystones", nom: "Waystones", source: "KawaMood's Waystones", type: "datapack", icon: "fa-solid fa-monument",
                resume: "Des pierres de passage à construire : de l'une, on se téléporte vers toutes celles qu'on a découvertes.",
                etapes: [
                    "Fabriquez-en une : 1 magnétite, 2 éclats d'améthyste, 1 œil de l'Ender et 3 blocs de base. Le bloc de base donne son style (andésite, grès, briques du Nether, pierre moussue, ardoise, cuivre, prismarine, tuf, grès rouge ou quartz). JEI montre la disposition.",
                    "Renommez-la sur une enclume avant de la poser : c'est ce nom qui s'affiche dans la liste.",
                    "Posez-la, puis faites un clic droit sur sa partie haute : le menu liste les destinations. Un clic sur l'une d'elles vous y emmène, avec votre monture et vos animaux en laisse.",
                    "Dans le menu, choisissez qui la voit : découvrable (par défaut, il faut l'avoir visitée), privée ou publique. Pour une waystone privée, un livre et plume avec un pseudo par page la partage.",
                    "Activez sa protection pour que vous seul (et ceux que vous désignez) puissiez la casser.",
                ],
                commandes: [
                    { commande: "/trigger pk.waystones.trigger.hide_coordinates set 1", texte: "Masquer les coordonnées dans le menu (set 2 pour les revoir)." },
                    { commande: "/trigger pk.waystones.trigger.forget_waystone set <n°>", texte: "Retirer une waystone de votre liste." },
                ],
            },
            {
                id: "better-compass", nom: "Boussole améliorée", source: "Better Compass", type: "datapack", icon: "fa-solid fa-location-arrow",
                resume: "Une boussole en main affiche vos coordonnées et votre direction, sans F3.",
                etapes: ["Tenez une boussole dans l'une ou l'autre main : coordonnées et direction s'affichent au-dessus de la barre d'objets."],
                commandes: [{ commande: "/trigger my.pos", texte: "Partager votre position et votre dimension dans le chat." }],
            },
            {
                id: "essential-commands", nom: "Commandes de déplacement", source: "Essential Commands", type: "mod", icon: "fa-solid fa-person-walking-arrow-right",
                resume: "Résidences, demandes de téléportation et retour au spawn.",
                lien: { href: "/aides#commandes-deplacements", libelle: "Toutes les commandes" },
            },
            {
                id: "attract-villagers", nom: "Attirer les villageois", source: "Attract Villagers", type: "datapack", icon: "fa-solid fa-people-arrows",
                resume: "Déplacez des villageois sans wagonnet ni bateau.",
                etapes: [
                    "Tenez un bloc d'émeraude en main : les villageois et le marchand ambulant à moins de 10 blocs vous suivent.",
                    "Ou semez des émeraudes au sol : les villageois les ramassent et suivent la piste.",
                ],
            },
        ],
    },
    {
        id: "recolter",
        titre: "Récolter et fabriquer",
        icon: "fa-solid fa-wheat-awn",
        texte: "Moins de clics pour récolter, et des recettes en plus.",
        fonctionnalites: [
            {
                id: "falling-tree", nom: "Abattre un arbre d'un coup", source: "Falling Tree", type: "mod", icon: "fa-solid fa-tree",
                resume: "Couper une bûche du tronc abat l'arbre entier.",
                etapes: [
                    "Coupez le tronc avec une hache : toutes les bûches tombent, et la hache s'use pour chacune.",
                    "Accroupi, vous ne coupez que la bûche visée : pratique pour tailler un arbre décoratif ou une maison en rondins.",
                ],
            },
            {
                id: "simple-harvesting", nom: "Récolter d'un clic droit", source: "Simple Harvesting", type: "mod", icon: "fa-solid fa-seedling",
                resume: "Une culture mûre se récolte d'un clic droit et se replante toute seule.",
                etapes: [
                    "Clic droit sur une culture mûre : vous la récoltez, et la graine est replantée.",
                    "Avec une houe en main, le clic droit récolte aussi les cultures du même type autour (2 blocs).",
                ],
            },
            {
                id: "universal-bonemeal", nom: "Poudre d'os universelle", source: "Universal Bonemeal", type: "mod", icon: "fa-solid fa-bone",
                resume: "La poudre d'os fait pousser plus de plantes qu'en temps normal : cactus, canne à sucre, verrues du Nether…",
            },
            {
                id: "decoupeuses", nom: "Découpeuses", source: "Woodcutter · Woolcutter · Dyecutter · Cutter Unbound", type: "datapack", icon: "fa-solid fa-scissors",
                resume: "Le tailleur de pierre découpe aussi le bois, la laine et les teintures, et accepte bien plus de blocs.",
                etapes: [
                    "Posez une bûche ou des planches dans le tailleur de pierre : escaliers, dalles, barrières sortent sans perte.",
                    "Même chose pour la laine (tapis, couleurs) et pour les teintures.",
                ],
            },
            {
                id: "recettes", nom: "Nouvelles recettes", source: "Amethyst Reforge · Bastion Recipes · Unlock All Recipes", type: "datapack", icon: "fa-solid fa-book-open",
                resume: "De nouveaux usages pour l'améthyste, des recettes tirées des bastions du Nether, et toutes les recettes débloquées dès le départ.",
                etapes: ["Cherchez un objet dans JEI (touche U sur l'objet) pour voir ce qu'il permet de fabriquer, y compris avec ces recettes."],
                lien: { href: "#serveur-jei", libelle: "JEI" },
            },
            {
                id: "chaudrons", nom: "Béton et boue au chaudron", source: "Cauldron Concrete · Cauldron Mud", type: "datapack", icon: "fa-solid fa-fill-drip",
                resume: "Un chaudron rempli d'eau transforme la poudre de béton et la terre, sans chercher un lac.",
                etapes: [
                    "Jetez de la poudre de béton dans un chaudron d'eau : elle ressort en béton.",
                    "Jetez de la terre dans un chaudron d'eau : elle ressort en boue.",
                ],
            },
            {
                id: "oxidize-copper", nom: "Oxyder le cuivre", source: "Oxidize Copper", type: "datapack", icon: "fa-solid fa-flask",
                resume: "Une potion jetable vieillit le cuivre d'un coup, sans attendre des jours.",
                etapes: [
                    "Préparez une potion épaisse : des fioles d'eau et de la poudre de glowstone dans l'alambic.",
                    "Ajoutez de la poudre à canon pour la rendre jetable.",
                    "Lancez-la sur du cuivre : les blocs autour (3 × 3 × 3) s'oxydent. Le cuivre ciré n'est pas touché.",
                ],
            },
            {
                id: "butins", nom: "Butins améliorés", source: "Vanilla Tweaks", type: "datapack", icon: "fa-solid fa-gem",
                resume: "Quelques butins plus généreux qu'en temps normal.",
                etapes: [
                    "Les shulkers lâchent toujours deux carapaces.",
                    "Les zombies momifiés (husks) lâchent du sable.",
                    "Le dragon de l'End redonne un œuf et des élytres à chaque nouvelle victoire.",
                    "Un joueur tué par un autre lâche sa tête.",
                    "L'améthyste bourgeonnante se récupère avec Toucher de soie.",
                ],
            },
            {
                id: "outils", nom: "Outils plus efficaces", source: "More Effective Tools · Storm Channeling", type: "datapack", icon: "fa-solid fa-screwdriver-wrench",
                resume: "Les outils minent plus vite les blocs pour lesquels ils sont faits, et un trident Canalisation appelle la foudre sous une simple pluie, sans attendre l'orage.",
            },
            {
                id: "wandering-trades", nom: "Marchand ambulant", source: "Wandering Trades", type: "datapack", icon: "fa-solid fa-person-hiking",
                resume: "Le marchand ambulant propose des articles en plus, dont des têtes décoratives.",
            },
        ],
    },
    {
        id: "equipement",
        titre: "Équipement et inventaire",
        icon: "fa-solid fa-shield",
        texte: "Réparer, enchanter, retrouver ses affaires après une mort.",
        fonctionnalites: [
            {
                id: "graves", nom: "Tombes", source: "Graves", type: "mod", icon: "fa-solid fa-cross",
                resume: "À votre mort, vos objets ne se répandent pas au sol : ils restent dans une tombe, à l'endroit où vous êtes mort.",
                etapes: [
                    "Notez où vous êtes mort (F3, ou la boussole) et retournez-y.",
                    "Ouvrez la tombe pour reprendre vos objets. Les autres joueurs ne peuvent pas la piller tant qu'elle est protégée.",
                ],
            },
            {
                id: "better-than-mending", nom: "Réparer avec son XP", source: "Better Than Mending", type: "mod", icon: "fa-solid fa-wand-sparkles",
                resume: "Un objet enchanté Raccommodage se répare à la demande avec votre expérience.",
                etapes: ["L'objet en main, accroupissez-vous et faites un clic droit sans viser de bloc : il se répare en puisant dans votre XP."],
            },
            {
                id: "xp-bottling", nom: "Mettre son XP en fiole", source: "XP Bottling", type: "datapack", icon: "fa-solid fa-wine-bottle",
                resume: "Stockez votre expérience dans des fioles, pour la garder ou la donner.",
                etapes: ["Une fiole vide en main, faites un clic droit sur une table d'enchantement : elle se remplit d'une partie de votre XP, qu'on récupère en la lançant."],
            },
            {
                id: "universal-enchants", nom: "Enchantements étendus", source: "Universal Enchants", type: "mod", icon: "fa-solid fa-hat-wizard",
                resume: "Plus d'objets acceptent plus d'enchantements : Tranchant sur la hache, Infinité sur l'arbalète, Butin sur l'arc et le trident, protections sur les armures des chevaux et des loups…",
            },
            {
                id: "item-swapper", nom: "Roue des objets", source: "Item Swapper", type: "mod", icon: "fa-solid fa-circle-notch", client: "facultatif",
                resume: "Une roue pour changer d'objet ou de variante de bloc sans ouvrir l'inventaire.",
                etapes: [
                    "Installez Item Swapper dans votre jeu.",
                    "Maintenez R : une roue propose les objets liés à celui en main (laines, planches, outils…). Relâchez sur celui voulu.",
                ],
            },
            {
                id: "jei", nom: "Recettes en jeu", source: "JEI", type: "mod", icon: "fa-solid fa-book", client: "facultatif",
                resume: "La liste de tous les objets et de leurs recettes, à côté de l'inventaire.",
                etapes: [
                    "Installez JEI dans votre jeu, puis ouvrez votre inventaire : la liste des objets apparaît à droite.",
                    "Survolez un objet et appuyez sur R pour voir comment le fabriquer, ou sur U pour voir à quoi il sert.",
                ],
            },
        ],
    },
    {
        id: "decorer",
        titre: "Décorer et bâtir",
        icon: "fa-solid fa-paint-roller",
        texte: "Présentoirs, cadres, statues et têtes pour habiller vos constructions.",
        fonctionnalites: [
            {
                id: "racks", nom: "Râteliers", source: "Racks", type: "datapack", icon: "fa-solid fa-trowel",
                resume: "Des présentoirs à outils et à armes, au sol ou au mur.",
                etapes: [
                    "Fabriquez-en un avec 2 bâtons et 3 planches.",
                    "Clic droit avec l'outil en main pour l'y déposer : 2 au sol, 1 au mur. Main vide, un clic droit le reprend.",
                    "Accroupi, un clic droit change la pose.",
                ],
            },
            {
                id: "better-item-frames", nom: "Cadres invisibles", source: "Better Item Frames", type: "datapack", icon: "fa-regular fa-image",
                resume: "Des cadres qu'on rend invisibles ou qu'on bloque, pour exposer un objet seul.",
                etapes: [
                    "Accroupi, clic droit sur un cadre avec des cisailles : il devient invisible.",
                    "Accroupi, clic droit avec un pinceau : il redevient visible.",
                    "Accroupi, clic droit avec une vitre : l'objet ne tourne plus. Cassez et reposez le cadre pour le débloquer.",
                ],
            },
            {
                id: "statues", nom: "Supports d'armure", source: "Armor Poser · Armor Statues", type: "mod", icon: "fa-solid fa-person",
                resume: "Donnez des bras et une pose à vos supports d'armure, pour en faire des statues.",
                etapes: [
                    "Accroupi, clic droit sur un support d'armure : l'écran de pose s'ouvre (bras, socle, position de chaque membre).",
                    "Glissez des objets dans ses mains depuis cet écran.",
                ],
            },
            {
                id: "head-index", nom: "Catalogue de têtes", source: "Head Index", type: "mod", icon: "fa-solid fa-face-smile",
                resume: "Des milliers de têtes décoratives (nourriture, meubles, lettres…) à poser comme des blocs.",
                commandes: [
                    { commande: "/head", texte: "Ouvrir le catalogue." },
                    { commande: "/head search <mot>", texte: "Chercher une tête (en anglais)." },
                ],
            },
            {
                id: "rp-campfire", nom: "Feux de camp", source: "RP Campfire", type: "datapack", icon: "fa-solid fa-fire",
                resume: "Un feu de camp à allumer et à nourrir, qui réchauffe la veillée.",
                etapes: [
                    "Fabriquez un allume-feu avec 2 bâtons, puis maintenez le clic droit sur un feu de camp pour l'allumer.",
                    "Jetez-y des bûches, des planches ou des bâtons pour le nourrir : il soigne ceux qui se tiennent autour, cuit plus vite et ralentit les monstres.",
                    "Un feu qui faiblit fume : remettez du bois avant qu'il ne s'éteigne.",
                    "Jetés au feu, un bâton donne une torche, une bûche du charbon de bois, la chair putréfiée du cuir.",
                ],
            },
            {
                id: "deco-divers", nom: "Petits outils de décoration", source: "Painting Picker · Terracotta Rotation Wrench", type: "datapack", icon: "fa-solid fa-palette",
                resume: "Choisissez le motif d'un tableau au lieu de le tirer au hasard, et tournez la terre cuite émaillée déjà posée avec une clé.",
            },
            {
                id: "sans-degats", nom: "Monstres sans dégâts", source: "No Creeper Grief · No Ghast Grief · Anti Enderman Grief", type: "datapack", icon: "fa-solid fa-house-crack",
                resume: "Les creepers et les ghasts blessent toujours, mais leurs explosions ne cassent plus de blocs ; les endermen ne déplacent plus les blocs.",
            },
            {
                id: "ambiance", nom: "Moutons et villageois", source: "Sheep Variety · Villager Names", type: "mod", icon: "fa-solid fa-paw",
                resume: "Les moutons changent d'allure selon le biome, et chaque villageois porte un nom.",
            },
        ],
    },
    {
        id: "social",
        titre: "Parler et commercer",
        icon: "fa-solid fa-comments",
        texte: "Le vocal de proximité, les boutiques entre joueurs et le lien avec le Discord.",
        fonctionnalites: [
            {
                id: "plasmo-voice", nom: "Chat vocal de proximité", source: "Plasmo Voice", type: "mod", icon: "fa-solid fa-microphone", client: "requis",
                resume: "On entend les joueurs proches, de plus en plus fort à mesure qu'on s'approche.",
                etapes: [
                    "Installez Plasmo Voice dans votre jeu (Fabric ou NeoForge).",
                    "En jeu, appuyez sur V : choisissez votre micro, puis parler en maintenant une touche ou à la voix.",
                    "Pour parler à un groupe où qu'il soit, créez-le ou rejoignez-le, puis réglez l'activation « Groupes » dans l'onglet Activation du menu V.",
                ],
                commandes: [
                    { commande: "/groups", texte: "Parcourir les groupes vocaux." },
                    { commande: "/groups create name:<nom> password:<mot de passe>", texte: "Créer un groupe, avec un mot de passe s'il est privé." },
                    { commande: "/groups invite <joueur>", texte: "Inviter un joueur dans votre groupe." },
                    { commande: "/groups leave", texte: "Quitter le groupe." },
                    { commande: "/vm", texte: "Enregistrer un message vocal pour tous (60 secondes au plus)." },
                    { commande: "/vm direct <joueur>", texte: "Envoyer un message vocal à un seul joueur." },
                ],
            },
            {
                id: "universal-shops", nom: "Boutiques entre joueurs", source: "Universal Shops", type: "mod", icon: "fa-solid fa-cash-register",
                resume: "Un comptoir posé sur un coffre vend son contenu aux autres joueurs, même en votre absence.",
                etapes: [
                    "Fabriquez un comptoir (Trade Shop) : 4 planches, 1 laine et 1 lingot de fer.",
                    "Posez-le sur ou contre un coffre, et protégez le coffre avec Flan.",
                    "Dans ses réglages, cliquez sur la case de l'article avec l'objet à vendre au curseur, puis sur celle du prix.",
                    "Remplissez le coffre : les acheteurs cliquent sur le comptoir et prennent l'article (Maj pour l'envoyer dans l'inventaire).",
                ],
                lien: { href: "#guide-proteger", libelle: "Protéger ses constructions" },
            },
            {
                id: "minted-coins", nom: `Monnaie et marchands`, source: "Minted Coins", type: "datapack", icon: MONNAIE.icon,
                resume: `Les ${MONNAIE.pluriel} et ${MONNAIE.petit.pluriel} sont de vraies pièces en jeu, et une licence installe un marchand qui tient votre boutique.`,
                lien: { href: "#guide-boutique", libelle: "Tenir sa boutique en jeu" },
            },
            {
                id: "flan", nom: "Protection des terrains", source: "Flan", type: "mod", icon: "fa-solid fa-lock",
                resume: "Une houe en or protège une zone : personne d'autre n'y casse, n'y pose ni n'ouvre rien sans votre accord.",
                lien: { href: "#guide-proteger", libelle: "Protéger ses constructions" },
            },
            {
                id: "chat", nom: "Chat et Discord", source: "Styled Chat · Simple Discord Link · No Chat Reports", type: "mod", icon: "fa-brands fa-discord",
                resume: "Le chat du jeu est relié à un salon du Discord, dans les deux sens. Les messages ne peuvent pas être signalés à Mojang.",
            },
            {
                id: "bluemap", nom: "Carte 3D", source: "BlueMap", type: "mod", icon: "fa-solid fa-map",
                resume: "Une carte web en 3D du monde, en plus de la carte du site.",
                etapes: [
                    "Renommez une bannière sur une enclume et posez-la.",
                    "Faites un clic droit dessus avec une carte (l'objet) : son nom apparaît sur BlueMap. Recommencez pour l'en retirer.",
                ],
            },
        ],
    },
    {
        id: "coulisses",
        titre: "En coulisses",
        icon: "fa-solid fa-gears",
        texte: "Ce qui ne se voit pas, mais qu'il vaut mieux savoir.",
        fonctionnalites: [
            {
                id: "ledger", nom: "Historique des actions", source: "Ledger", type: "mod", icon: "fa-solid fa-clock-rotate-left",
                resume: "Chaque bloc posé ou cassé et chaque coffre ouvert est enregistré : un vol ou une destruction se retrouve, et se répare.",
            },
            {
                id: "anti-xray", nom: "Anti-triche", source: "AntiXray", type: "mod", icon: "fa-solid fa-eye-slash",
                resume: "Les minerais cachés dans la pierre sont masqués aux clients : un X-ray ne montre rien.",
            },
            {
                id: "versions", nom: "Versions du jeu", source: "ViaVersion · ViaBackwards", type: "mod", icon: "fa-solid fa-code-branch",
                resume: "Le serveur accepte des versions de Minecraft Java proches de la sienne : pas besoin d'avoir exactement la même.",
            },
            {
                id: "performances", nom: "Performances", source: "Lithium · C2ME · Spark · Chunky…", type: "mod", icon: "fa-solid fa-gauge-high",
                resume: "Des mods d'optimisation gardent le serveur fluide, et le monde peut être généré à l'avance pour que l'exploration ne le ralentisse pas.",
            },
        ],
    },
];
