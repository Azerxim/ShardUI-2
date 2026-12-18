import { DISCORD_INVITE } from "@/utils/parcours";
import { MONNAIE } from "@/config/monnaie";

// ===== Aides et utilitaires =====
// Contenu de la page /aides (pages/aides/AidesPage.jsx) : guides pas à pas et rappel des commandes du serveur ;
// et de la page /outils (pages/outils/OutilsPage.jsx) : présentation et réglages des outils (components/aides/).

// Guides : chaque étape renvoie à la page du site où elle se fait
export const GUIDES = [
    {
        id: "rejoindre",
        titre: "Rejoindre le serveur",
        icon: "fa-brands fa-discord",
        etapes: [
            { texte: "Préparez votre candidature : les questions du formulaire, des conseils et vos réponses prêtes à copier.", lien: "/outils#candidature", libelle: "Aide à la candidature" },
            { texte: "Rejoignez le Discord et déposez votre candidature : elle seule ouvre la whitelist.", lien: DISCORD_INVITE, libelle: "Discord" },
            { texte: "Lisez le Codex : la loi du serveur et les règles du rôle-play.", lien: "/codex", libelle: "Codex" },
            { texte: "Une fois accepté, connectez-vous au site avec Discord et liez votre compte Minecraft depuis votre profil.", lien: "/profil", libelle: "Profil" },
        ],
    },
    {
        id: "personnage",
        titre: "Créer son personnage",
        icon: "fa-solid fa-masks-theater",
        etapes: [
            { texte: "Créez votre personnage : nom, espèce, classe, grade et histoire.", lien: "/personnages", libelle: "Personnages" },
            { texte: "Choisissez son skin (celui de votre compte Minecraft, un lien ou un fichier) et sa résidence." },
            { texte: "Présentez-le sur Discord avec la fiche à copier, dans les outils.", lien: "/outils#fiche-discord", libelle: "Fiche Discord" },
        ],
    },
    {
        id: "civilisation",
        titre: "Fonder une civilisation",
        icon: "fa-solid fa-flag",
        etapes: [
            { texte: "Fondez la civilisation, puis rattachez-lui ses villes et leurs quartiers.", lien: "/civilisations", libelle: "Civilisations" },
            { texte: "Tracez les frontières de vos villes dans l'éditeur de la carte, puis déclarez leurs bâtiments sur leur fiche : logements, casernes et lieux de culte font leurs habitants, leur armée et leurs religions." },
            { texte: "Déclarez vos fermes automatiques, chacune justifiée dans le RP et habillée d'un bâtiment ; les fermes manuelles n'ont pas à l'être.", lien: "/fermes", libelle: "Fermes" },
            { texte: "Protégez vos constructions en jeu avec Flan : les frontières de la carte ne les protègent pas.", lien: "#guide-proteger", libelle: "Protéger ses constructions" },
        ],
    },
    {
        id: "proteger",
        titre: "Protéger ses constructions",
        icon: "fa-solid fa-lock",
        etapes: [
            { texte: "Prenez une houe en or et faites un clic droit sur deux coins opposés de votre terrain : la zone est protégée, les autres joueurs ne peuvent plus rien y détruire." },
            { texte: "La houe en main, vous voyez vos blocs de revendication : ils fixent la surface que vous pouvez protéger, et vous en gagnez en jouant." },
            { texte: "Un clic droit avec un bâton sur un bloc montre la zone protégée à laquelle il appartient." },
            { texte: "Dans votre zone, ouvrez /flan menu pour donner des droits à vos proches : groupe Co-Owner (presque tout) ou Visitor (sans rien détruire)." },
            { texte: "Pour une maison ou une boutique à l'intérieur, passez en sous-zone avec /flan switchMode SUBCLAIM, puis tracez-la avec la houe." },
            { texte: "La zone protégée reste distincte du territoire RP : les frontières de vos villes se tracent dans l'éditeur de la carte.", lien: "/codex#royaumes", libelle: "Codex" },
        ],
    },
    {
        id: "installer",
        titre: "Installer Tetrago sur son téléphone",
        icon: "fa-solid fa-mobile-screen",
        etapes: [
            { texte: "Sur Android (Chrome) : ouvrez le site, touchez le menu ⋮ puis « Installer l'application » ou « Ajouter à l'écran d'accueil »." },
            { texte: "Sur iPhone ou iPad (Safari) : touchez le bouton Partager, puis « Sur l'écran d'accueil »." },
            { texte: "Sur ordinateur (Chrome, Edge) : le bouton « Installer l'application » du pied de page, ou l'icône d'installation dans la barre d'adresse." },
            { texte: "Sans réseau, les pages déjà consultées sur l'appareil restent lisibles ; elles sont effacées à la déconnexion." },
        ],
    },
    {
        id: "commerce",
        titre: "Ouvrir un commerce",
        icon: "fa-solid fa-shop",
        etapes: [
            { texte: "Déclarez votre échoppe, son enseigne et sa ville.", lien: "/commerces", libelle: "Commerces" },
            { texte: "Remplissez son catalogue : article, lot et prix en tetras et petits tetras.", lien: "/commerces#ou-acheter", libelle: "Où acheter ?" },
            { texte: "En jeu, installez un marchand qui vend à votre place, même quand vous n'êtes pas connecté.", lien: "#guide-boutique", libelle: "Tenir sa boutique en jeu" },
            { texte: "Annoncez vos jours de marché et vos foires aux joueurs de votre ville." },
        ],
    },
    // Boutiques du datapack Minted Coins 2.0 (dépôt MC-Minted-Coins : README, section Shops, et fonctions shop/) ;
    // noms des objets, des boutons et des messages repris de la traduction française de son pack de ressources
    // (MC-Minted-Coins-RP, lang/fr_fr.json). `problemes` : les messages du chat, et ce qu'ils demandent.
    {
        id: "boutique",
        titre: "Tenir sa boutique en jeu",
        icon: "fa-solid fa-store",
        large: true,
        intro: "Un marchand tient votre boutique à votre place, même quand vous n'êtes pas connecté : il vend la marchandise d'un coffre que vous remplissez, et y range les pièces gagnées.",
        etapes: [
            { texte: `Achetez une licence de boutique à ${MONNAIE.atelier}, au prix qu'elle affiche. Une licence sert à ouvrir une boutique, et vous est rendue quand vous la fermez.`, lien: "/codex#monnaie", libelle: "La monnaie" },
            { texte: "Choisissez le stock : un coffre, un coffre piégé ou un tonneau, avec 3 blocs d'air au-dessus, où se tiendra le marchand." },
            { texte: "Protégez-le d'abord avec Flan : en jeu, rien n'empêche de casser le coffre ou de le vider par un entonnoir placé dessous.", lien: "#guide-proteger", libelle: "Protéger ses constructions" },
            { texte: "La Licence de boutique en main, regardez le conteneur, à 5 blocs au plus, et maintenez le clic droit comme pour manger. Un marchand apparaît dessus, une enseigne flotte au-dessus de lui, et vous recevez la Clé de boutique : « ✔ Boutique ouverte »." },
            { texte: "Remplissez le stock. Le conteneur est désormais verrouillé : il ne s'ouvre qu'avec la clé en main principale. Mettez-y la marchandise à vendre ; pour racheter aux joueurs, mettez-y aussi les pièces qui les paieront." },
            { texte: `Ajoutez une offre. La clé dans l'inventaire, cliquez sur l'enseigne au-dessus du marchand. Tenez la marchandise en main principale et le prix, en ${MONNAIE.pluriel} ou ${MONNAIE.petit.pluriel}, en main secondaire : la taille des piles donne la quantité et le prix. 4 pains et 3 ${MONNAIE.pluriel}, c'est « 4 pains pour 3 ${MONNAIE.pluriel} ».` },
            { texte: "Choisissez « Vendre » (les clients paient et reçoivent la marchandise du stock) ou « Acheter » (ils vous la vendent et sont payés sur le stock). L'objet est repris tel quel, enchantements et nom compris." },
            { texte: "Le même menu liste vos offres, avec le nombre d'échanges que le stock permet encore, et un bouton « Retirer l'offre » pour chacune. 12 offres au plus par boutique." },
            { texte: "Donnez-lui un nom : renommez une étiquette sur une enclume, tenez-la en main principale, cliquez sur l'enseigne, puis « Renommer ». Sans cela, elle ne porte qu'un numéro (« Boutique n°12 »). « Afficher le nom » le fait flotter au-dessus du marchand ; sinon il ne se lit qu'en regardant le marchand en face." },
            { texte: "Vos clients font un clic droit sur le marchand, comme sur un villageois. Une vente marche tant qu'il reste de la marchandise, un achat tant qu'il reste des pièces ; ce que vous gagnez arrive dans le stock (posé dessus s'il est plein). Le marchand suit le stock en une seconde." },
            { texte: "Gardez la clé : celui qui la tient gère la boutique et ouvre le stock. La donner, c'est céder la boutique ; perdue, plus personne ne peut la gérer, et seule l'équipe peut retirer la boutique." },
            { texte: "Pour fermer : clé sur vous, cliquez sur l'enseigne, puis « Fermer la boutique… ». Le marchand s'en va, le conteneur est déverrouillé avec tout son contenu, et votre licence vous est rendue." },
            { texte: "Publiez les mêmes prix dans le catalogue de votre magasin, pour qu'on vous trouve sur le site.", lien: "/commerces#ou-acheter", libelle: "Où acheter ?" },
        ],
        problemes: [
            { message: "Regardez un coffre ou un tonneau en utilisant la licence.", solution: "Visez le conteneur lui-même, à 5 blocs au plus, sans bloc entre vous." },
            { message: "Le marchand a besoin de 3 blocs libres au-dessus du conteneur.", solution: "Dégagez les 3 blocs au-dessus (ni dalle, ni torche, ni tapis), puis recommencez." },
            { message: "Ce conteneur est déjà verrouillé, peut-être par une autre boutique.", solution: "Il appartient déjà à une boutique : prenez-en un autre." },
            { message: "Tenez la marchandise dans votre main principale.", solution: "La main principale ne doit pas être vide : la pile qu'elle tient est la marchandise." },
            { message: "Tenez le prix, en pièces, dans votre main secondaire.", solution: `Seules les pièces frappées comptent : des ${MONNAIE.pluriel} ou des ${MONNAIE.petit.pluriel}, pas des diamants.` },
            { message: "Une boutique a 12 offres au plus : retirez-en une d'abord.", solution: "Retirez une offre depuis le menu de l'enseigne." },
            { message: "Tenez un objet renommé sur une enclume, une étiquette par exemple.", solution: "« Renommer » prend le nom de l'objet en main principale." },
            { message: "… : commercez avec le marchand. Seul le détenteur de sa clé la gère.", solution: "Vous avez cliqué sur l'enseigne sans la clé : gardez-la dans l'inventaire pour ouvrir le menu." },
        ],
        note: "L'équipe voit toutes les boutiques et peut retirer une boutique abandonnée : le conteneur est alors déverrouillé avec son contenu, mais la licence n'est pas rendue.",
    },
    {
        id: "guerre",
        titre: "Mener une guerre",
        icon: "fa-solid fa-shield-halved",
        etapes: [
            { texte: "Relisez les règles des guerres : troupes, déplacements et assassinats.", lien: "/codex#guerres", libelle: "Règles des guerres" },
            { texte: "Déclarez la guerre et ses cibles ; un modérateur RP la valide.", lien: "/guerres", libelle: "Guerres" },
            { texte: "Scellez à l'avance vos mouvements secrets et vos pièges.", lien: "/actions-secretes", libelle: "Actions secrètes" },
        ],
    },
];

// Rappel des commandes, groupées par mod du serveur : à tenir à jour avec les mods installés
export const COMMANDES = [
    {
        id: "deplacements",
        titre: "Déplacements",
        icon: "fa-solid fa-person-walking-arrow-right",
        source: "Essential Commands",
        commandes: [
            { commande: "/spawn", texte: "Retourner au point d'apparition." },
            { commande: "/sethome <nom>", texte: "Enregistrer l'endroit où vous êtes comme résidence." },
            { commande: "/home <nom>", texte: "Revenir à une résidence enregistrée." },
            { commande: "/delhome <nom>", texte: "Oublier une résidence." },
            { commande: "/tpa <joueur>", texte: "Demander à rejoindre un joueur." },
            { commande: "/tpaccept · /tpdeny", texte: "Accepter ou refuser la demande reçue." },
            { commande: "/back", texte: "Revenir à votre position précédente." },
        ],
    },
    {
        id: "protection",
        titre: "Protection des zones",
        icon: "fa-solid fa-lock",
        source: "Flan",
        commandes: [
            { commande: "Houe en or", texte: "Clic droit sur deux coins opposés pour protéger une zone ; sur un coin puis un autre bloc pour la redimensionner." },
            { commande: "Bâton", texte: "Clic droit sur un bloc pour voir la zone protégée dont il fait partie." },
            { commande: "/flan menu", texte: "Ouvrir le menu de la zone où vous êtes : droits des joueurs, groupes Co-Owner et Visitor." },
            { commande: "/flan list", texte: "Lister vos zones protégées." },
            { commande: "/flan name <nom>", texte: "Nommer la zone où vous êtes." },
            { commande: "/flan expand <distance>", texte: "Agrandir la zone où vous êtes, dans la direction de votre regard." },
            { commande: "/flan switchMode SUBCLAIM · DEFAULT", texte: "Passer au tracé des sous-zones (une maison dans la ville), ou revenir aux zones." },
            { commande: "/flan transferClaim <joueur>", texte: "Donner la zone à un autre joueur." },
            { commande: "/flan delete", texte: "Supprimer la zone où vous êtes." },
            { commande: "/flan trapped", texte: "Coincé dans la zone d'un autre : vous en sortez au bout de 5 secondes." },
            { commande: "/flan help", texte: "Toutes les commandes de Flan." },
        ],
    },
    {
        id: "echanges",
        titre: "Échanges",
        icon: "fa-solid fa-comments",
        source: "Minecraft",
        commandes: [
            { commande: "/msg <joueur> <message>", texte: "Message privé à un joueur, hors-jeu." },
            { commande: "F3", texte: "Afficher vos coordonnées, utiles pour les outils ci-dessous." },
        ],
    },
];

// Rapport des coordonnées entre la surface et le Nether
export const RAPPORT_NETHER = 8;

// Vitesses de déplacement en blocs par seconde, pour estimer un temps de trajet
export const VITESSES = [
    { id: "marche", label: "À pied", icon: "fa-solid fa-person-walking", vitesse: 4.3 },
    { id: "course", label: "En courant", icon: "fa-solid fa-person-running", vitesse: 5.6 },
    { id: "bateau", label: "En bateau", icon: "fa-solid fa-sailboat", vitesse: 8 },
    { id: "cheval", label: "À cheval", icon: "fa-solid fa-horse", vitesse: 9.5, note: "selon la monture" },
];

// Temps de trajet RP : le trajet compté à l'échelle du récit (1 bloc = ECHELLE_RP mètres), au rythme du jeu,
// où un jour de Minecraft (20 minutes réelles) vaut un jour RP. Avec une échelle de 1 : les jours de Minecraft.
export const ECHELLE_RP = 10;
export const DUREE_JOUR_MINECRAFT = 1200; // secondes réelles

// Taille d'une pile d'objets dans l'inventaire
export const TAILLE_PILE = 64;

// Longueur maximale d'un message Discord
export const LIMITE_DISCORD = 2000;

// ===== Outils =====
// Accueil de la page /outils (pages/outils/OutilsPage.jsx) : les outils rangés par usage, chacun expliqué.
// L'id est l'ancre de l'outil (/outils#nether) et celle de sa section (components/aides/).
export const OUTILS = [
    {
        id: "candidature", onglet: "Candidature", icon: "fa-solid fa-file-signature", titre: "Aide à la candidature",
        resume: "Préparez à tête reposée les réponses du formulaire « Postuler pour rejoindre » du Discord, puis copiez-les une à une.",
        details: ["Les questions du formulaire, avec ce que l'équipe y regarde", "Vérification de votre pseudo Minecraft Java", "Brouillon gardé dans ce navigateur"],
    },
    {
        id: "cabine-photo", onglet: "Cabine photo", icon: "fa-solid fa-camera", titre: "Cabine photo",
        resume: "Le portrait 3D d'un skin Minecraft, tête et corps entier, à faire pivoter puis à enregistrer en PNG.",
        details: ["D'après un UUID, un pseudo ou un fichier de skin", "Fond transparent ou coloré, jusqu'à 2048 pixels"],
    },
    {
        id: "nether", onglet: "Nether", icon: "fa-solid fa-dungeon", titre: "Coordonnées du Nether",
        resume: "Où construire le portail de l'autre côté : saisissez les coordonnées d'un côté, l'autre se remplit.",
        details: [`Un bloc du Nether vaut ${RAPPORT_NETHER} blocs de la surface`, "Dans les deux sens, en X comme en Z"],
    },
    {
        id: "distance", onglet: "Trajets", icon: "fa-solid fa-route", titre: "Distance et temps de trajet",
        resume: "La distance entre deux villes de la carte, ou deux points saisis, et le temps pour s'y rendre.",
        details: ["À pied, à cheval, en bateau ou par le Nether", "En temps réel et en temps RP"],
    },
    {
        id: "monde", onglet: "Monde", icon: "fa-solid fa-earth-europe", titre: "Télécharger le monde",
        resume: "Le monde qui a servi à la dernière mise à jour de la carte, à ouvrir en solo pour le visiter.",
        details: ["Mis à jour avec la carte, chaque semaine", "Sans les données des joueurs"],
    },
    {
        id: "tetras", onglet: "Tetras", icon: MONNAIE.icon, titre: "Tetras et diamants",
        resume: "Combien de diamants porter à la Monnaie pour un montant, ou ce que vaut votre bourse.",
        details: [MONNAIE.valeur, MONNAIE.equivalence],
    },
    {
        id: "fiche-discord", onglet: "Fiche Discord", icon: "fa-brands fa-discord", titre: "Fiche de personnage pour Discord",
        resume: "La fiche d'un de vos personnages mise en forme pour un message Discord, avec le lien vers sa page.",
        details: ["Nécessite d'être connecté et d'avoir un personnage"],
    },
];

export const GROUPES_OUTILS = [
    { id: "demarrer", titre: "Pour bien démarrer", icon: "fa-solid fa-signs-post", outils: ["candidature"] },
    { id: "jeu", titre: "En jeu", icon: "fa-solid fa-cube", outils: ["nether", "distance", "tetras", "monde"] },
    { id: "personnages", titre: "Pour vos personnages", icon: "fa-solid fa-masks-theater", outils: ["fiche-discord", "cabine-photo"] },
];

// ===== Candidature =====
// Le formulaire « Postuler pour rejoindre » du Discord (STRUCTURE_DISCORD.md, § 1) : ses règles et ses questions,
// à tenir à jour si le formulaire change. `conseil` reprend ce que l'équipe regarde (critères de 📝|candidatures) ;
// `conseille` est une longueur indicative en caractères, pas une limite de Discord.
export const REGLES_CANDIDATURE = [
    "Le RP prime : on joue son personnage en jeu, les échanges HRP restent dans les salons HRP.",
    "Les combats sont mis en scène, pas subis ; les grands événements sont validés par l'équipe Lore.",
    "On respecte les constructions des autres : pas de grief ni de vol hors cadre RP validé.",
    "Pas de triche ; les mods cosmétiques sont tolérés sur demande.",
    "Respect entre joueurs, en RP comme en HRP.",
];

export const ORIGINES_CANDIDATURE = ["Un ami", "Une liste de serveurs", "YouTube", "TikTok", "Reddit", "Une ancienne saison de Tetrago"];

export const QUESTIONS_CANDIDATURE = [
    {
        id: "pseudo", type: "pseudo", question: "Pseudo Minecraft (Java)",
        conseil: "Exactement celui du jeu : c'est lui qui sera ajouté à la whitelist. Une faute, et la connexion sera refusée.",
    },
    {
        id: "age", type: "ouinon", question: "Avez-vous plus de 15 ans ?",
        conseil: "Répondez honnêtement : l'équipe vérifie que l'âge est conforme à la règle du serveur.",
    },
    {
        // Une seule question du formulaire, préparée en parties calquées sur une fiche de civilisation du site (nom,
        // description, bloc Gouvernement, capitale et religion) ; l'équipe lit d'abord le nom et l'histoire
        id: "civilisation", type: "parties", conseille: 300,
        question: "Présentez la civilisation RP que vous allez incarner (en prenant exemple sur le site tetrago.fr)",
        conseil: "La réponse la plus lue. Inspirez-vous des fiches de civilisation du site : un nom, une histoire, une organisation. Une civilisation déjà présente se rejoint aussi : dites laquelle et ce que vous y apportez.",
        exemple: { href: "/civilisations", label: "Voir les civilisations du site" },
        incomplet: "Complétez d'abord le nom et l'histoire de votre civilisation : c'est ce que l'équipe lit en premier.",
        parties: [
            {
                id: "civNom", titre: "Son nom", essentiel: true, intitule: "Civilisation", lignes: 1,
                aide: "Une civilisation à fonder, ou une existante à rejoindre : précisez-le.",
                placeholder: "Ex. : le Royaume d'Aldmor, à fonder",
            },
            {
                id: "civHistoire", titre: "Son histoire et sa culture", essentiel: true, intitule: "Histoire et culture",
                aide: "Comme la description d'une fiche : ses origines, ses valeurs, ce qui la distingue des autres.",
                placeholder: "Ex. : un peuple de marins chassé des îles du nord, qui s'installe sur la côte et vit du commerce du sel…",
            },
            {
                id: "civOrganisation", titre: "Son gouvernement et son territoire", essentiel: false, intitule: "Organisation",
                aide: "Les blocs Gouvernement et Villes d'une fiche : régime, devise, capitale, religion.",
                placeholder: "Régime, devise, capitale, religion…",
                modele: "Régime : \nDevise : \nCapitale : \nReligion : ",
            },
            {
                id: "civRole", titre: "Votre rôle", essentiel: false, intitule: "Mon rôle",
                aide: "Le personnage que vous y jouerez : fondateur, marchand, prêtre, soldat…",
                placeholder: "Qui est votre personnage, et quelle place tient-il dans cette civilisation ?",
                modele: "Personnage : \nRôle : ",
            },
        ],
    },
    {
        id: "origine", type: "origine", question: "Comment avez-vous connu le serveur ?",
        conseil: "Une réponse courte suffit ; si un joueur vous a invité, donnez son pseudo.",
        placeholder: "Ex. : un ami, Pseudo123",
    },
];
