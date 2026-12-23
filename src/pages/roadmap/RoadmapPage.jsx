import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Navbar from "@/components/layout/Navbar";
import GrimoireHero from "@/components/layout/GrimoireHero";
import TitleH2 from "@/components/ui/TitleH2";
import { CARTE } from "@/config/navbar";

// ===== Feuille de route =====
// Page publique : ce qui viendra, ce qui est en chantier, les nouveautés de la version en cours (2.2), celles de la
// version 2.1, puis ce qui existe déjà sur Tetrago (version 2.0). `version` d'une section : badge sur chacune de ses cartes.
// Les tâches internes restent dans TACHES_RESTANTES.md ; ici, seulement ce qui change quelque chose pour les joueurs.

const ETATS = {
    disponible: { label: "Disponible", icon: "fa-solid fa-circle-check", badge: "badge-success", puce: "text-success" },
    chantier: { label: "En chantier", icon: "fa-solid fa-hammer", badge: "badge-warning", puce: "text-warning" },
    avenir: { label: "À venir", icon: "fa-solid fa-hourglass-start", badge: "badge-ghost", puce: "opacity-60" },
    nouveau: { label: "Nouveau", icon: "fa-solid fa-star", badge: "badge-info", puce: "text-info" },
    "version-2-1": { label: "Version 2.1", icon: "fa-solid fa-tag", badge: "badge-accent", puce: "text-accent" },
};

// Catégories des fonctionnalités, dans leur ordre d'affichage à l'intérieur de chaque section
const CATEGORIES = {
    carte: { label: "Carte & monde", icon: "fa-solid fa-map" },
    civilisations: { label: "Civilisations & politique", icon: "fa-solid fa-crown" },
    guerres: { label: "Guerres & intrigues", icon: "fa-solid fa-shield-halved" },
    economie: { label: "Économie", icon: "fa-solid fa-coins" },
    recit: { label: "Personnages & récit", icon: "fa-solid fa-masks-theater" },
    bibliotheque: { label: "Bibliothèque", icon: "fa-solid fa-book-open" },
    site: { label: "Compte & site", icon: "fa-solid fa-user-shield" },
};

const SECTIONS = [
    {
        etat: "avenir",
        titre: "À venir",
        dek: "Les chantiers suivants, dans le désordre : l'ordre se décidera avec vous.",
        fonctionnalites: [
            {
                titre: "Calque « Vie RP »",
                categorie: "carte",
                icon: "fa-solid fa-masks-theater",
                texte: "La vie du monde sur la carte : événements du calendrier qui ont un lieu, élections en cours dans les villes, fermes validées.",
                details: [
                    "Des fermes, seule la position est montrée : la photo de la déclaration reste privée.",
                ],
            },
            {
                titre: "Frontières au fil du temps",
                categorie: "carte",
                icon: "fa-solid fa-clock-rotate-left",
                texte: "Un curseur de date RP pour revoir l'étendue des civilisations à une époque donnée, d'après les fondations et les chroniques.",
            },
            {
                titre: "Réseau du Nether",
                categorie: "carte",
                icon: "fa-solid fa-dungeon",
                texte: "Les portails et les chemins du Nether reportés sur la carte de la surface, pour voir d'un coup d'œil par où passer.",
            },
            {
                titre: "Suivre un journal ou un auteur",
                categorie: "bibliotheque",
                icon: "fa-solid fa-bell",
                texte: "Être prévenu à chaque nouveau chapitre ou nouveau message d'un journal ou d'un auteur qu'on suit.",
            },
            {
                titre: "Écrits les plus lus",
                categorie: "bibliotheque",
                icon: "fa-solid fa-chart-line",
                texte: "Le nombre de lectures de chaque écrit, et sur l'accueil les plus lus de la semaine et les dernières parutions.",
            },
            {
                titre: "Rayons de la bibliothèque",
                categorie: "bibliotheque",
                icon: "fa-solid fa-book",
                texte: "Une page par catégorie, avec sa présentation, une vitrine des écrits récents et les plus anciens ; le rayon « Monde » devient la vitrine officielle du serveur.",
            },
            {
                titre: "Page d'un auteur RP",
                categorie: "bibliotheque",
                icon: "fa-solid fa-user-pen",
                texte: "Tout ce qu'un personnage a écrit au même endroit : ses livres, ses journaux et les messages qu'il a signés.",
            },
            {
                titre: "L'atelier de l'auteur",
                categorie: "bibliotheque",
                icon: "fa-solid fa-pen-nib",
                texte: "Le tableau de bord de vos écrits : publics ou privés, journaux sans salon, liens à compléter, co-auteurs, et plus tard les brouillons.",
            },
            {
                titre: "Archives d'une civilisation",
                categorie: "bibliotheque",
                icon: "fa-solid fa-box-archive",
                texte: "Tous les écrits liés à une civilisation, une religion ou une guerre, rangés sur une frise en dates RP : l'histoire d'un royaume se lit comme un dossier.",
            },
            {
                titre: "Recueils",
                categorie: "bibliotheque",
                icon: "fa-solid fa-layer-group",
                texte: "Des sélections composées par les joueurs ou les modérateurs, qui mêlent livres, journaux et messages : « Les traités de la guerre du Nord », « Légendes de l'an 1 »…",
            },
            {
                titre: "Appels à écrits",
                categorie: "bibliotheque",
                icon: "fa-solid fa-bullhorn",
                texte: "Les modérateurs RP lancent un thème avec une date limite RP, et chacun y rattache ses écrits ; les meilleurs entrent dans les chroniques ou un recueil.",
            },
        ],
    },
    // {
    //     etat: "chantier",
    //     titre: "En chantier",
    //     dek: "Les fonctionnalités actuellement en chantier.",
    //     fonctionnalites: [
    //         {
    //             titre: "Frontières de toutes les villes",
    //             icon: "fa-solid fa-draw-polygon",
    //             texte: "Tant qu'une ville n'a pas de frontières tracées, sa population est mesurée dans un simple rayon autour de son point : le chiffre reste approximatif.",
    //         },
    //     ],
    // },
    {
        etat: "nouveau",
        titre: "Nouvelles fonctionnalités",
        version: "2.2",
        dek: "Les dernières nouveautés, celles de la version 2.2.",
        fonctionnalites: [
            {
                titre: "Créer un commerce depuis une ville",
                categorie: "economie",
                icon: "fa-solid fa-shop",
                lien: "/civilisations",
                texte: "Un bouton « Créer un commerce » sur la fiche des villes : le siège y est placé aussitôt.",
                details: [
                    "La fiche d'une civilisation, onglet « Économie », réunit trois raccourcis : publier une annonce, proposer un contrat, créer un commerce.",
                ],
            },
            {
                titre: "Quêtes et contrats",
                categorie: "recit",
                icon: "fa-solid fa-file-signature",
                lien: "/contrats",
                texte: "Escorte, construction, livraison : un joueur propose un contrat contre des tetras, un autre l'accepte.",
                details: [
                    "Le premier qui accepte prend le contrat ; il annonce quand c'est fait, et l'auteur confirme ou dit ce qui manque.",
                    "On peut signer au nom d'un personnage, situer le contrat dans une ville et fixer une date limite RP.",
                    "Le paiement se fait en jeu : le site garde la trace de l'accord.",
                ],
            },
            {
                titre: "Petites annonces entre civilisations",
                categorie: "economie",
                icon: "fa-solid fa-bullhorn",
                lien: "/petites-annonces",
                texte: "Publier ce qu'on cherche ou ce qu'on offre : « cherche 4 pains », « offre 6 fers ». Une civilisation intéressée répond, et la cession s'ouvre déjà remplie.",
                details: [
                    "Publiées par les dirigeants d'une civilisation, lisibles par tous pendant 14 jours.",
                    "Les règles du commerce ne changent pas : il faut toujours une liaison commerciale entre elles.",
                ],
            },
            {
                titre: "Des pages qui s'enchaînent",
                categorie: "site",
                icon: "fa-solid fa-gauge-high",
                texte: "Un clic sur un lien change de page sans recharger tout le site : la barre du haut reste en place et la page suivante arrive plus vite.",
                details: [
                    "En revenant en arrière, vous retrouvez l'endroit où vous étiez dans la page.",
                ],
            },
            {
                titre: "Sa civilisation en un clic",
                categorie: "civilisations",
                icon: "fa-solid fa-flag",
                lien: "/mon-royaume",
                texte: "Un bouton de la barre du haut, avec le blason de votre civilisation, ouvre sa fiche depuis n'importe quelle page, sur téléphone aussi.",
                details: [
                    "Le menu liste vos civilisations et les villes de celle que vous avez choisie sur « Mon royaume ».",
                    "Votre civilisation est aussi en tête de la page des civilisations, sans avoir à la chercher.",
                ],
            },
            {
                titre: "Bâtiments et inventaire redessinés",
                categorie: "economie",
                icon: "fa-solid fa-chess-rook",
                texte: "La fiche d'une ville a un onglet « Bâtiments » et un onglet « Inventaire » : chaque bâtiment montre dans ses cases ce qu'il produit, ce qu'il reçoit et ce qui lui manque.",
                details: [
                    "Une seule fenêtre déclare et règle un bâtiment, avec son effet sur le score et l'inventaire avant d'enregistrer.",
                    "Dans l'inventaire, un clic sur un item montre d'où il vient, où il va et à qui le donner. Il reste réservé aux membres de la civilisation.",
                    "Les logements identiques sont regroupés sur une seule carte.",
                ],
            },
            {
                titre: "Conseils pour la ville",
                categorie: "economie",
                icon: "fa-solid fa-lightbulb",
                texte: "Des pistes pour développer une ville, d'après son inventaire et ses bâtiments : un atelier qui servirait des items libres, un logement qui manque…",
                details: [
                    "Sur la fiche de la ville, sous « À régler » dans l'onglet « Bâtiments », pour ceux qui voient son inventaire.",
                    "Un bouton ouvre la bonne fenêtre ou donne l'item libre ; rien ne se fait sans un clic des dirigeants.",
                ],
            },
            {
                titre: "Registre des ventes d'un commerce",
                categorie: "economie",
                icon: "fa-solid fa-receipt",
                lien: "/commerces",
                texte: "Un commerce note ses ventes en tetras et retrouve son bilan, mois RP par mois RP.",
                details: [
                    "Sur la fiche du commerce, tenu et vu par ses seuls dirigeants.",
                ],
            },
            {
                titre: "Évolution d'une civilisation",
                categorie: "civilisations",
                icon: "fa-solid fa-chart-line",
                lien: "/civilisations",
                texte: "Trois courbes sur la fiche d'une civilisation, onglet « Économie » : ses habitants, ses soldats et ses bâtiments au fil des années RP.",
                details: [
                    "Un relevé par jour, à partir de la mise en place : les chiffres plus anciens n'ont pas été conservés.",
                ],
            },
            {
                titre: "Abonnements aux notifications",
                categorie: "site",
                icon: "fa-solid fa-bell",
                lien: "/notifications",
                texte: "Suivre une civilisation, une religion, un commerce, une alliance, une guerre ou une maison sans en être membre, et choisir quelles notifications recevoir, et où : sur le site, sur Discord ou sur ses appareils.",
                details: [
                    "Le bouton « Suivre » est en haut de chaque fiche.",
                    "Sur téléphone ou ordinateur, un appel aux armes ou une demande d'adhésion arrive même quand le site est fermé.",
                    "Sur iPhone, il faut d'abord installer le site sur l'écran d'accueil.",
                ],
            },
            {
                titre: "Fenêtres du site redessinées",
                categorie: "site",
                icon: "fa-solid fa-window-restore",
                texte: "Toutes les fenêtres du site ont la même allure : un titre, la croix pour fermer, et en bas « Annuler » et le bouton pour valider, toujours visibles même dans une longue fenêtre.",
                details: [
                    "Sur téléphone, la fenêtre monte depuis le bas de l'écran et ses boutons restent au-dessus du clavier.",
                    "Une erreur s'affiche dans la fenêtre, qui reste ouverte avec ce que vous avez saisi : plus rien à retaper.",
                    "Plus de listes déroulantes : les choix sont des boutons, une liste avec une recherche, ou des tuiles par catégorie pour les bâtiments des Ouvrages Tempérance.",
                    "Un succès s'annonce par un court message en bas de l'écran, qui part tout seul ; seules les questions demandent un clic.",
                ],
            },
            {
                titre: "Mon royaume",
                categorie: "civilisations",
                icon: "fa-solid fa-crown",
                lien: "/mon-royaume",
                texte: "La page d'accueil des joueurs connectés : votre civilisation, vos villes et ce qui attend une décision, sur un seul écran.",
                details: [
                    "Demandes d'adhésion à accepter sur place, invitations d'alliance, scrutins, postes vacants, fermes à mettre en conformité et productions en manque.",
                    "Vos guerres en cours, avec les troupes levées et les soldats encore disponibles.",
                    "Membre de plusieurs civilisations : passez de l'une à l'autre, le choix est retenu.",
                    "L'accueil du site reste accessible depuis le menu.",
                ],
            },
            {
                titre: "Fiches en onglets",
                categorie: "civilisations",
                icon: "fa-solid fa-table-columns",
                lien: "/civilisations",
                texte: "Les fiches des civilisations, des villes, des quartiers, des commerces, des religions, des personnages, des alliances, des guerres et des maisons se lisent onglet par onglet, au lieu d'une seule longue page.",
                details: [
                    "La présentation s'ouvre d'abord ; le reste est rangé par thème : économie, politique, magasins, famille, front, historique…",
                    "Les informations essentielles restent visibles à côté, quel que soit l'onglet.",
                    "Une maison a maintenant une introduction et une description complète, que son chef écrit directement sur sa fiche.",
                ],
            },
            {
                titre: "Un site plus léger",
                categorie: "site",
                icon: "fa-solid fa-gauge-high",
                texte: "Chaque page ne télécharge plus que ce dont elle a besoin : la première visite de l'accueil est plus de quinze fois plus légère, et la carte deux fois.",
                details: [
                    "Les polices viennent du site lui-même, sans passer par Google.",
                    "Si une page ne se charge pas, un message propose de la recharger, au lieu d'un écran vide.",
                ],
            },
            {
                titre: "Les Ouvrages Tempérance",
                categorie: "civilisations",
                icon: "fa-solid fa-ranking-star",
                lien: "/codex#royaumes",
                texte: "Le score RP des civilisations a son nom et ses règles : les dirigeants déclarent les bâtiments de chaque ville sur sa fiche, et ce sont eux qui font ses habitants, son armée et ses religions.",
                details: [
                    "Rien à faire valider : un bâtiment déclaré compte tout de suite, et se modifie ou se retire à tout moment.",
                    "Ni niveaux, ni tracé, ni coordonnées : un nom facultatif, un type de bâtiment et sa ville suffisent.",
                    "Un même bâtiment en jeu peut avoir plusieurs fonctions, comme une maison avec une boulangerie au rez-de-chaussée : une déclaration pour chacune.",
                ],
            },
            {
                titre: "Habitants et logements",
                categorie: "civilisations",
                icon: "fa-solid fa-house-chimney",
                lien: "/codex#royaumes",
                texte: "La population d'une ville vient de ses logements, et plus des lits posés : une unité civile (UC) vaut un habitant.",
                details: [
                    "Une maison apporte 1 habitant, un immeuble 3.",
                    "Pain, habits, outils ou bijoux reçus par un logement en ajoutent.",
                    "Chaque source et chaque atelier emploie un habitant : il est retiré de la population de sa ville.",
                ],
            },
            {
                titre: "Armée des villes",
                categorie: "guerres",
                icon: "fa-solid fa-chess-rook",
                lien: "/codex#royaumes",
                texte: "Les soldats viennent des casernes et des forteresses : une unité militaire (UM) vaut un soldat.",
                details: [
                    "Une caserne apporte 1 soldat, une forteresse 3 ; armes, arcs et chevaux en ajoutent.",
                    "L'armée ne dépasse jamais 75 % de la population ; les villes reliées entre elles comptent ensemble.",
                ],
            },
            {
                titre: "Religions et lieux de culte",
                categorie: "civilisations",
                icon: "fa-solid fa-place-of-worship",
                lien: "/codex#royaumes",
                texte: "L'influence des religions dans une ville se calcule à partir de ses lieux de culte, au lieu d'être saisie à la main.",
                details: [
                    "Une église, une chapelle ou un temple apporte 1 unité religieuse (UR) à sa religion, une cathédrale 3.",
                    "Les bougies et le vin reçus par un lieu de culte renforcent sa religion.",
                ],
            },
            {
                titre: "Capitale et bâtiments spéciaux",
                categorie: "civilisations",
                icon: "fa-solid fa-landmark",
                lien: "/codex#royaumes",
                texte: "Certains bâtiments ne logent ni n'arment personne, mais changent ce qu'une ville peut faire.",
                details: [
                    "Une capitale doit avoir un hôtel de ville ou une maison du conseil.",
                    "Bibliothèque, hôpital, hôtel de ville et arène donnent chacun un bonus de 2 points, sans rien consommer.",
                    "Des remparts protègent d'une occupation les bâtiments qu'ils entourent, tant qu'ils tiennent.",
                ],
            },
            {
                titre: "Sources et ateliers",
                categorie: "economie",
                icon: "fa-solid fa-industry",
                lien: "/codex#production",
                texte: "Un bâtiment ne se relie plus à un autre : il choisit ce qu'il produit. Les sources donnent des items bruts, les ateliers les transforment.",
                details: [
                    "Un champ, une mine, un rucher ou un pâturage produit 6 items bruts d'un type à choisir ; un pâturage, selon ses animaux.",
                    "Une forge, une boulangerie ou une taverne produit jusqu'à 4 items, à répartir entre ses recettes.",
                    "Une source peut être confiée à un commerce que l'on dirige : elle apparaît alors sur sa fiche. C'est facultatif et sans effet sur le score.",
                ],
            },
            {
                titre: "Items finis et complexes",
                categorie: "economie",
                icon: "fa-solid fa-gem",
                lien: "/codex#production",
                texte: "Les items produits renforcent les bâtiments qui les reçoivent : +1 point pour un item fini, +2 pour un item complexe.",
                details: [
                    "Une maison, une caserne ou une église reçoit 1 item ; un immeuble, une forteresse ou une cathédrale, 2.",
                    "Les items complexes (habits de luxe, armes lourdes, vin…) demandent un ingrédient de plus que les items finis.",
                    "Toutes les recettes sont dans le Codex, tenues à jour avec les règles du site.",
                ],
            },
            {
                titre: "Inventaire des villes",
                categorie: "economie",
                icon: "fa-solid fa-boxes-stacked",
                lien: "/codex#production",
                texte: "Tout ce qui est produit passe par un inventaire, commun aux villes d'une civilisation reliées entre elles. Une ville isolée a le sien.",
                details: [
                    "Ce n'est pas un stock qui s'accumule, mais un bilan permanent de ce qui est produit et de ce qui est pris.",
                    "Il n'est jamais négatif : ce qui demande plus qu'il n'y a est refusé, avec ce qui manque.",
                    "Une route coupée ou occupée laisse passer les items 3 jours RP, en alerte (7 avec un entrepôt), puis ce qui passait par elle est suspendu jusqu'à sa réouverture.",
                ],
            },
            {
                titre: "Routes et liaisons maritimes",
                categorie: "civilisations",
                icon: "fa-solid fa-route",
                lien: "/codex#royaumes",
                texte: "Sur la fiche d'une ville, ses dirigeants la relient aux autres villes par une route ou une liaison maritime : entre villes d'une même civilisation, leurs points s'additionnent et elles partagent le même inventaire.",
                details: [
                    "La longueur part de la distance à vol d'oiseau entre les deux villes, à corriger selon le tracé réel.",
                    "La distance n'est pas limitée. Une liaison maritime demande un port à chaque bout et un bateau à quai ; un phare permet à un port de se relier à deux ports de plus.",
                    "Relier une ville d'une autre civilisation se propose : ses dirigeants sont prévenus et acceptent ou refusent depuis la fiche de leur ville.",
                    "Chaque côté peut couper une connexion ; seul celui qui l'a coupée peut la rouvrir.",
                ],
            },
            {
                titre: "Monuments proposés par les joueurs",
                categorie: "civilisations",
                icon: "fa-solid fa-crown",
                lien: "/codex#royaumes",
                texte: "Les dirigeants d'une civilisation proposent un nouveau monument depuis la section « Monuments » de sa fiche : son nom, ce qu'il est, ses points.",
                details: [
                    "Un modérateur RP le retient, en corrigeant ses points s'il le faut, ou le refuse en expliquant pourquoi.",
                    "Retenu, il s'ajoute à la liste des monuments pour toutes les civilisations, une fois chacune.",
                    "La fondation d'un monument entre dans les chroniques.",
                ],
            },
            {
                titre: "Occupations pendant les guerres",
                categorie: "guerres",
                icon: "fa-solid fa-flag",
                lien: "/codex#guerres",
                texte: "Sur la fiche d'une guerre, une civilisation engagée déclare les bâtiments et les routes ennemis qu'elle tient en RP : ils ne rapportent plus que la moitié de leurs points.",
                details: [
                    "Un item produit par une source ou un atelier occupé ne vaut lui aussi que la moitié.",
                    "Ce qui est à l'intérieur des remparts reste à l'abri tant que les remparts de la ville tiennent.",
                    "La civilisation occupée déclare la reprise ; l'occupant peut la contester une fois, et un modérateur RP tranche depuis son tableau de bord.",
                    "Chaque occupation et chaque reprise s'inscrit dans la chronologie de la guerre ; la paix les lève toutes.",
                ],
            },
            {
                titre: "Commerce entre civilisations",
                categorie: "economie",
                icon: "fa-solid fa-scale-balanced",
                lien: "/codex#royaumes",
                texte: "Deux civilisations reliées par une route avec caravanier, ou par une liaison maritime, se cèdent les items libres de leur inventaire, depuis la nouvelle section « Commerce » de leur fiche.",
                details: [
                    "Celle qui cède choisit la date RP de fin ; d'ici là, les items quittent son inventaire, et reviennent tout seuls à la date prévue.",
                    "Ils arrivent dans l'inventaire de la ville choisie chez l'autre, dont les bâtiments s'en servent comme des siens ; elle peut y renoncer à tout moment.",
                    "Par mer, le commerce va dans le sens des bateaux : le bateau d'un port envoie. Une liaison coupée ne laisse plus rien passer.",
                    "Les deux civilisations sont prévenues à chaque cession, renonciation et fin de cession.",
                ],
            },
            {
                titre: "Recherche sur la carte",
                categorie: "carte",
                icon: "fa-solid fa-magnifying-glass-location",
                lien: CARTE.href,
                texte: "Un champ « Aller à… » en haut de la carte retrouve une ville, un quartier, une civilisation, un magasin, une zone commerciale ou une foire, ou des coordonnées : la carte s'y centre et ouvre sa fiche.",
                details: [
                    "Les accents ne comptent pas : « ebene » trouve « Ébène ».",
                    "Une civilisation mène à sa capitale, un commerce à son siège.",
                    "Les coordonnées se tapent comme on veut : « 120 -340 », « x=120 z=-340 », ou les trois nombres copiés de F3.",
                ],
            },
            {
                titre: "Règle de mesure",
                categorie: "carte",
                icon: "fa-solid fa-ruler",
                lien: CARTE.href,
                texte: "Deux clics sur la carte pour connaître la distance en blocs et le temps de trajet, à pied et à cheval, en temps réel comme dans le récit, au rythme d'un jour Minecraft pour un jour RP.",
                details: [
                    "Sur la carte du Nether, la distance équivalente à la surface s'affiche aussi.",
                ],
            },
            {
                titre: "Carte plus rapide à charger",
                categorie: "carte",
                icon: "fa-solid fa-gauge-high",
                texte: "La feuille de style de la carte est préparée à l'avance au lieu d'être construite par le navigateur : environ 85 Ko au lieu de 1,4 Mo, la carte s'ouvre plus vite, surtout sur téléphone.",
            },
            {
                titre: "Les fiches présentées sur la carte",
                categorie: "carte",
                icon: "fa-solid fa-message",
                lien: CARTE.href,
                texte: "La fenêtre d'une civilisation, d'une ville ou d'un quartier sur la carte reprend l'introduction de sa fiche, avec un lien pour lire la suite sur le site.",
                details: [
                    "Dans l'éditeur de la carte, l'introduction d'une civilisation ou d'une ville se modifie directement depuis ses marqueurs et ses frontières : c'est la même que sur sa fiche.",
                ],
            },
            {
                titre: "Fenêtres de la carte redessinées",
                categorie: "carte",
                icon: "fa-solid fa-window-maximize",
                lien: CARTE.href,
                texte: "Un clic sur une ville, un magasin, une religion, une alliance ou une guerre ouvre une fenêtre à ses couleurs : son blason, son nom, l'essentiel en quelques pastilles et un bouton pour ouvrir sa fiche.",
                details: [
                    "Une ville montre ses habitants, ses soldats et sa religion majoritaire, tirés des Ouvrages Tempérance.",
                    "Les religions d'une ville s'affichent en une barre de leurs parts ; une guerre, avec ses deux camps.",
                    "Les coordonnées se copient d'un clic depuis la fenêtre.",
                    "Sur téléphone, les boutons sont plus grands et la fenêtre ne passe plus sous la barre de recherche.",
                ],
            },
            {
                titre: "Coordonnées sous la main",
                categorie: "carte",
                icon: "fa-solid fa-crosshairs",
                lien: CARTE.href,
                texte: "En bas à gauche de la carte, les coordonnées du curseur, ou celles du centre quand le curseur n'est pas sur la carte (et sur écran tactile). Un clic les copie, prêtes à coller.",
                details: [
                    "Sur la carte du Nether, l'équivalent à la surface s'affiche à côté.",
                ],
            },
            {
                titre: "La carte sur téléphone et tablette",
                categorie: "carte",
                icon: "fa-solid fa-mobile-screen",
                lien: CARTE.href,
                texte: "Sur un écran étroit, les boutons de la carte passent dans un bandeau en bas de l'écran, et la recherche, la légende et le choix des calques s'ouvrent l'un après l'autre au lieu de se recouvrir.",
                details: [
                    "L'éditeur de la carte s'utilise aussi sur tablette.",
                    "Les boutons de zoom prennent le style des outils de la carte, sur toutes ses pages.",
                ],
            },
            {
                titre: "Les guerres dans la vue unifiée",
                categorie: "carte",
                icon: "fa-solid fa-shield-halved",
                lien: CARTE.href,
                texte: "Les guerres rejoignent les civilisations et les commerces dans la vue unifiée, masquées au départ : une case de la légende les affiche par-dessus les frontières.",
            },
            {
                titre: "Date du rendu de la carte",
                categorie: "carte",
                icon: "fa-solid fa-calendar-day",
                lien: CARTE.href,
                texte: "En tête du menu de la carte, la date à laquelle le terrain a été dessiné. Les frontières, les villes et les commerces, eux, sont toujours à jour.",
            },
            {
                titre: "Page « À propos » de la carte",
                categorie: "carte",
                icon: "fa-solid fa-circle-info",
                texte: "Une présentation refaite de la carte du monde : ses vues, ses cartes, ses outils (recherche, règle, coordonnées, calques, partage, téléphone), d'où viennent le terrain et le récit, et le monde à télécharger.",
            },
            {
                titre: "Introduction et description des villes",
                categorie: "civilisations",
                icon: "fa-solid fa-city",
                texte: "Comme une civilisation, une ville a désormais une introduction de quelques phrases, affichée sur la carte, et une description complète rédigée directement sur sa fiche avec l'éditeur Markdown.",
            },
            {
                titre: "Fiche de ville plus complète",
                categorie: "civilisations",
                icon: "fa-solid fa-city",
                texte: "La date de fondation toujours affichée dans les informations de la ville (ou signalée inconnue), et ses habitants célèbres à côté des postes de son gouvernement.",
                details: [
                    "La date de fondation se lit dans le calendrier du récit : « fondée le 1er septembre de l'an 2 ».",
                    "Habitants célèbres : les personnages de la ville qui occupent un poste du gouvernement, dirigent une maison noble ou portent un grade. Rien à saisir, la liste suit leurs fiches.",
                ],
            },
            {
                titre: "Fiche de quartier redessinée",
                categorie: "civilisations",
                icon: "fa-solid fa-map-location-dot",
                texte: "La fiche d'un quartier prend la présentation de celle d'une ville : en-tête aux couleurs de la civilisation avec son blason, sommaire, carte et religions à côté du contenu, et ses habitants célèbres.",
            },
            {
                titre: "Historique des modifications",
                categorie: "site",
                icon: "fa-solid fa-clock-rotate-left",
                texte: "Dans l'onglet Historique des civilisations, des villes, des quartiers, des religions, des commerces, des alliances et des personnages : qui a changé quoi et quand, avec la valeur d'avant et celle d'après.",
                details: [
                    "Le nom, la description, la date de fondation, la visibilité… mais aussi la devise et l'hymne du gouvernement, et les frontières ou les zones tracées sur la carte.",
                    "Les retouches faites d'affilée par la même personne sont regroupées en une seule ligne.",
                    "L'historique d'une fiche privée reste réservé à ses membres et à la modération.",
                ],
            },
            {
                titre: "Recherche dans le texte des livres",
                categorie: "bibliotheque",
                icon: "fa-solid fa-magnifying-glass",
                texte: "Retrouver un passage, pas seulement un titre : la recherche de la bibliothèque parcourt aussi les chapitres et mène au bon endroit.",
                details: [
                    "Sans se soucier des accents ni des majuscules : « eglise » trouve « Église ».",
                    "Chaque passage trouvé s'affiche avec un extrait ; un clic ouvre le livre au bon chapitre, les mots cherchés surlignés.",
                    "Plusieurs mots : seuls les chapitres qui les contiennent tous sont retenus.",
                ],
            },
            {
                titre: "Chapitres à réordonner",
                categorie: "bibliotheque",
                icon: "fa-solid fa-list-ol",
                texte: "Bouton « Réordonner » de la fiche d'un livre : faites glisser les chapitres, ou déplacez-les avec les flèches sur téléphone, puis enregistrez.",
            },
            {
                titre: "Marque-page",
                categorie: "bibliotheque",
                icon: "fa-solid fa-bookmark",
                texte: "Reprendre un livre là où on s'était arrêté, sans même avoir besoin d'un compte : « Reprendre au chapitre IV ».",
                details: [
                    "Le marque-page est gardé dans votre navigateur ; il suit le chapitre que vous lisez et se retire d'un clic.",
                ],
            },
            {
                titre: "Co-auteurs",
                categorie: "bibliotheque",
                icon: "fa-solid fa-user-group",
                texte: "Écrire un livre à plusieurs, ou tenir un journal à plusieurs plumes : l'auteur ajoute ses co-auteurs depuis la fiche de l'écrit.",
                details: [
                    "Un co-auteur modifie l'écrit, ses chapitres et ses liens comme l'auteur ; seul l'auteur le supprime et choisit les co-auteurs.",
                    "Le co-auteur est prévenu par une notification et peut se retirer quand il veut.",
                    "Un écrit privé est visible de ses co-auteurs, et figure dans leurs « Mes écrits ».",
                ],
            },
            {
                titre: "Livres qui se retournent sur l'étagère",
                categorie: "bibliotheque",
                icon: "fa-solid fa-book",
                texte: "Au survol, un livre sort de l'étagère et tourne pour montrer sa couverture : titre, icône et auteur.",
                details: [
                    "Aussi au clavier : le livre atteint avec la touche Tab se retourne.",
                ],
            },
            {
                titre: "Journaux : les derniers messages d'abord",
                categorie: "bibliotheque",
                icon: "fa-solid fa-arrow-down-wide-short",
                texte: "Un journal s'ouvre sur ses messages les plus récents ; les plus anciens suivent, et « Charger plus » les complète en fin de liste.",
            },
            {
                titre: "Choisir un personnage plus facilement",
                categorie: "recit",
                icon: "fa-solid fa-users-viewfinder",
                texte: "Partout où l'on choisit un personnage (inscription, signature, maison, poste, action secrète, lien de parenté…), la liste est rangée par civilisation, et vos propres personnages viennent en tête.",
            },
            {
                titre: "Publication à une date RP",
                categorie: "bibliotheque",
                icon: "fa-solid fa-hourglass-half",
                texte: "Un livre daté dans le futur du récit reste caché jusqu'à cette date : seuls ses auteurs le voient, avec « Paraîtra le … ». À sa parution, il entre dans les chroniques.",
            },
            {
                titre: "Écrits réservés",
                categorie: "bibliotheque",
                icon: "fa-solid fa-key",
                texte: "Entre public et privé : un livre ou un journal réservé n'est lu que par les membres des civilisations et des religions qui lui sont liées. Archives secrètes et textes sacrés ont enfin leur place.",
            },
            {
                titre: "Écrits reliés aux chroniques",
                categorie: "bibliotheque",
                icon: "fa-solid fa-timeline",
                texte: "Les modérateurs RP citent un chapitre ou un message dans un fait des chroniques, existant ou nouveau ; le fait montre le passage cité, et l'écrit les faits qui le citent. Un journal « Monde » propose ses messages comme faits marquants.",
            },
            {
                titre: "Lecture chapitre par chapitre",
                categorie: "bibliotheque",
                icon: "fa-solid fa-book-open-reader",
                texte: "Une page par chapitre, avec le précédent, le suivant (aussi aux flèches du clavier) et une adresse à partager. L'auteur choisit la lecture proposée par défaut dans les paramètres du livre ; chaque lecteur peut passer à l'autre.",
            },
            {
                titre: "Le fil du monde",
                categorie: "bibliotheque",
                icon: "fa-solid fa-scroll",
                texte: "Tous les journaux du serveur en un seul fil, comme une gazette, les derniers messages d'abord : à filtrer par catégorie (« Monde » en tête), par civilisation liée ou par personnage signataire, avec une adresse à partager.",
            },
            {
                titre: "Livres en jeu",
                categorie: "bibliotheque",
                icon: "fa-solid fa-cube",
                texte: "Un livre ou un chapitre devient un livre écrit dans Minecraft : la commande est prête à copier, en plusieurs tomes s'il dépasse 100 pages. Dans l'autre sens, un livre écrit en jeu devient un chapitre du site.",
            },
            {
                titre: "Export et impression",
                categorie: "bibliotheque",
                icon: "fa-solid fa-print",
                texte: "Chaque livre s'imprime ou s'enregistre en PDF, mis en page comme un grimoire : couverture, table des chapitres, lettrines, un chapitre par page.",
            },
        ],
    },
    {
        etat: "version-2-1",
        titre: "Version 2.1",
        version: "2.1",
        dek: "Les nouveautés de la version 2.1.",
        fonctionnalites: [
            {
                titre: "Fiches redessinées",
                categorie: "site",
                icon: "fa-solid fa-scroll",
                texte: "Civilisations, villes, quartiers, commerces, personnages, journaux et livres ont une fiche aux couleurs de leur blason : un en-tête héraldique, le contenu à gauche et les chiffres clés à droite.",
            },
            {
                titre: "Couleur et icône des civilisations",
                categorie: "civilisations",
                icon: "fa-solid fa-palette",
                texte: "Chaque civilisation choisit sa couleur et l'icône de son blason : l'en-tête de sa fiche, ses marqueurs et les frontières de ses villes et de ses quartiers la prennent sur la carte.",
                details: [
                    "Les alliances ont aussi leur icône.",
                ],
            },
            {
                titre: "Demandes d'adhésion",
                categorie: "civilisations",
                icon: "fa-solid fa-user-plus",
                texte: "Un joueur demande à rejoindre une civilisation depuis sa fiche, et ses dirigeants acceptent ou refusent. Seuls ses membres peuvent y établir la résidence de leur personnage.",
            },
            {
                titre: "Civilisations inactives",
                categorie: "civilisations",
                icon: "fa-solid fa-moon",
                lien: "/aides#moderateurs",
                texte: "La modération RP peut mettre en sommeil une civilisation abandonnée : elle, ses villes et ses quartiers sont retirés de la vue du public, et retrouvent leur visibilité à sa réactivation.",
                details: [
                    "La liste des modérateurs RP est publique, dans un onglet de la page des aides.",
                ],
            },
            {
                titre: "Élections plus complètes",
                categorie: "civilisations",
                icon: "fa-solid fa-check-to-slot",
                texte: "Les scrutins gagnent un programme en Markdown pour chaque candidat, le vote blanc, le désistement pendant le vote, une règle d'égalité au choix et la fin anticipée du vote.",
                details: [
                    "Les civilisations dirigées comptent leurs candidats et leurs électeurs.",
                    "Un joueur aux plusieurs personnages choisit celui qui vote.",
                    "Le vote blanc compte dans la participation, pas dans les suffrages exprimés.",
                ],
            },
            {
                titre: "Dates RP des guerres",
                categorie: "guerres",
                icon: "fa-solid fa-timeline",
                texte: "La déclaration et les étapes d'une guerre se datent dans le calendrier RP, et les modérateurs RP peuvent corriger les dates de sa chronologie.",
            },
            {
                titre: "Salons du serveur dans la bibliothèque",
                categorie: "bibliotheque",
                icon: "fa-solid fa-comments",
                texte: "La taverne, les rumeurs et la diplomatie du Discord se lisent dans la bibliothèque, et chaque message peut y être signé du nom d'un personnage.",
            },
            {
                titre: "Le temps RP à l'accueil",
                categorie: "recit",
                icon: "fa-solid fa-hourglass-half",
                texte: "La date du jour dans le récit s'affiche sur l'accueil, et les dates saisies dans les fenêtres du site se relisent en date RP.",
            },
            {
                titre: "Cabine photo",
                categorie: "recit",
                icon: "fa-solid fa-camera",
                lien: "/outils#cabine-photo",
                texte: "Le portrait 3D d'un skin Minecraft, tête et corps entier, à faire pivoter puis à enregistrer en image, sur fond transparent ou coloré.",
            },
            {
                titre: "Tenir sa boutique en jeu",
                categorie: "economie",
                icon: "fa-solid fa-shop",
                lien: "/aides#guide-boutique",
                texte: "Un guide pour installer en jeu un marchand qui vend à votre place, même quand vous n'êtes pas connecté, avec les boutiques du datapack Minted Coins.",
            },
            {
                titre: "Aide à la candidature",
                categorie: "site",
                icon: "fa-solid fa-file-signature",
                lien: "/outils#candidature",
                texte: "Préparer à tête reposée les réponses du formulaire « Postuler pour rejoindre » du Discord, présentation de sa civilisation comprise, puis les copier une à une.",
                details: [
                    "Le brouillon est gardé dans ce navigateur.",
                ],
            },
            {
                titre: "Mods et datapacks du serveur",
                categorie: "site",
                icon: "fa-solid fa-cubes",
                lien: "/aides",
                texte: "Un onglet « Le serveur » de la page des aides présente chaque mod et datapack installé, et ce qu'il change en jeu.",
            },
            {
                titre: "Connexion depuis la barre",
                categorie: "site",
                icon: "fa-solid fa-right-to-bracket",
                texte: "Le panneau Connexion de la barre du site propose directement la connexion avec Discord ou Microsoft.",
            },
            {
                titre: "Annonces Discord en encadré",
                categorie: "site",
                icon: "fa-brands fa-discord",
                texte: "Les annonces que le site publie sur Discord prennent la forme d'encadrés, plus lisibles qu'un simple message.",
            },
            {
                titre: "Textes de la carte",
                categorie: "carte",
                icon: "fa-solid fa-font",
                texte: "Les noms posés sur la carte (mers, montagnes, régions) se règlent dans l'éditeur : taille, avec ou sans fond, à l'échelle du zoom ou figés.",
            },
            {
                titre: "Carte mise à jour à la demande",
                categorie: "carte",
                icon: "fa-solid fa-arrows-rotate",
                texte: "Les administrateurs relancent la mise à jour de la carte depuis la page des statistiques du monde, sans attendre la génération de chaque semaine.",
                details: [
                    "Les statistiques du monde gagnent une courbe d'historique, la population totale et des tableaux triables.",
                ],
            },
            {
                titre: "Monde à télécharger",
                categorie: "carte",
                icon: "fa-solid fa-download",
                lien: "/outils#monde",
                texte: "Le monde qui a servi à la dernière mise à jour de la carte, à télécharger et à ouvrir en solo : pour visiter, repérer un terrain ou préparer un tournage.",
            },
            {
                titre: "Pactes secrets",
                categorie: "guerres",
                icon: "fa-solid fa-handshake",
                lien: "/actions-secretes",
                texte: "Une civilisation, une alliance ou un commerce propose un pacte secret à une autre partie, qui le signe tel quel ou le refuse. Signé, il est scellé dans le registre des actions secrètes sans dire entre qui ; chacune des deux parties peut le révéler.",
                details: [
                    "Le texte est figé dès la proposition, et celui qui propose peut la retirer tant qu'elle n'est pas signée.",
                    "Un pacte non signé n'existe que pour ses deux parties.",
                ],
            },
            {
                titre: "Catégories des journaux",
                categorie: "bibliotheque",
                icon: "fa-solid fa-newspaper",
                lien: "/bibliotheque#journaux",
                texte: "Chaque journal choisit sa catégorie (gazette, chronique, correspondance, carnet, proclamation…) : elle se filtre dans la bibliothèque, et son salon Discord est rangé dans la catégorie correspondante du serveur.",
                details: [
                    "« Monde », réservée aux administrateurs pour les récits officiels, toujours en tête.",
                ],
            },
            {
                titre: "Salon Discord d'un journal",
                categorie: "bibliotheque",
                icon: "fa-brands fa-discord",
                lien: "/bibliotheque#journaux",
                texte: "Un administrateur peut relier un journal à un salon qui existe déjà sur le serveur. À la suppression d'un journal, son salon peut être gardé sur Discord au lieu d'être supprimé.",
            },
            {
                titre: "Journaux en couleur, datés dans le RP",
                categorie: "bibliotheque",
                icon: "fa-solid fa-palette",
                lien: "/bibliotheque#journaux",
                texte: "Une couleur au choix teinte la tuile du journal et l'en-tête de sa page ; sa date de publication se saisit en date RP, sans rien de rempli d'office.",
            },
            {
                titre: "Sauts de ligne respectés",
                categorie: "bibliotheque",
                icon: "fa-solid fa-paragraph",
                texte: "Dans les messages des journaux et les textes du site, un simple retour à la ligne (ou <br>) passe à la ligne, comme on l'a écrit.",
            },
            {
                titre: "Programmes des candidats plus lisibles",
                categorie: "civilisations",
                icon: "fa-solid fa-check-to-slot",
                lien: "/elections",
                texte: "Sur la page d'un scrutin, chaque candidat occupe toute la largeur ; un long programme est replié sur cinq lignes avec « Voir plus », et l'éditeur du dépôt s'ouvre plus grand.",
            },
            {
                titre: "Version du jeu",
                categorie: "site",
                icon: "fa-solid fa-cube",
                texte: "La version du serveur Minecraft s'affiche en bas du panneau des joueurs connectés.",
            },
            {
                titre: "Feuille de route par catégorie",
                categorie: "site",
                icon: "fa-solid fa-route",
                lien: "/roadmap",
                texte: "Cette page range désormais les fonctionnalités par catégorie (carte, civilisations, guerres, économie, récit, bibliothèque, site), avec des pastilles pour n'en afficher qu'une.",
            },
            {
                titre: "Catégories des livres",
                categorie: "bibliotheque",
                icon: "fa-solid fa-tags",
                lien: "/bibliotheque#livres",
                texte: "Comme les journaux, les livres sont rangés par catégorie (lois, histoire, légendes, religion, traités, récits, savoirs…) : une étagère par catégorie dans la bibliothèque, et un filtre pour n'en garder qu'une.",
                details: [
                    "« Textes officiels », réservée aux administrateurs, toujours en tête.",
                ],
            },
            {
                titre: "Journaux plus rapides à ouvrir",
                categorie: "bibliotheque",
                icon: "fa-solid fa-gauge-high",
                lien: "/bibliotheque#journaux",
                texte: "Les messages des journaux sont gardés quelques minutes par le site au lieu d'être relus sur Discord à chaque visite ; les longs journaux s'ouvrent sur leurs 100 derniers messages, et « Charger plus » remonte le fil.",
                details: [
                    "« Rafraîchir » relit le salon Discord tout de suite.",
                ],
            },
            {
                titre: "Rôles pris en compte sans recharger",
                categorie: "site",
                icon: "fa-solid fa-user-shield",
                texte: "Un rôle accordé ou retiré par un administrateur apparaît dans la minute, ou dès le retour sur l'onglet, sans avoir à recharger la page ; une annonce le signale.",
                details: [
                    "Une fenêtre en cours de saisie n'est jamais fermée : la page attend qu'elle le soit.",
                ],
            },
            {
                titre: "Tetrago sur l'écran d'accueil",
                categorie: "site",
                icon: "fa-solid fa-mobile-screen",
                lien: "/aides#guide-installer",
                texte: "Le site s'installe comme une application sur téléphone et sur ordinateur, et les pages déjà consultées se relisent même sans réseau.",
                details: [
                    "Les pages gardées hors ligne sont effacées à la déconnexion.",
                ],
            },
        ],
    },
    {
        etat: "disponible",
        titre: "Fonctionnalités de base",
        dek: "Tout ceci fonctionne aujourd'hui, sur le site comme sur le serveur.",
        fonctionnalites: [
            {
                titre: "Civilisations, villes et quartiers",
                categorie: "civilisations",
                icon: "fa-solid fa-flag",
                lien: "/civilisations",
                texte: "Fonder une civilisation, y rattacher des villes et découper celles-ci en quartiers, avec leurs dirigeants et leurs habitants.",
            },
            {
                titre: "Religions",
                categorie: "civilisations",
                icon: "fa-solid fa-cross",
                lien: "/religions",
                texte: "Créer un culte, accueillir ses fidèles, l'implanter dans les villes qui l'adoptent.",
            },
            {
                titre: "Commerces",
                categorie: "economie",
                icon: "fa-solid fa-shop",
                lien: "/commerces",
                texte: "Déclarer une échoppe, son enseigne, sa ville et les membres qui la tiennent.",
            },
            {
                titre: "Zones commerciales",
                categorie: "economie",
                icon: "fa-solid fa-store",
                lien: "/commerces",
                texte: "Marchés et quartiers marchands tracés sur la carte par chaque ville, avec les boutiques qui s'y tiennent : visibles sur la carte, sur la fiche de la ville et sur la page des commerces.",
            },
            {
                titre: "Règles des guerres",
                categorie: "guerres",
                icon: "fa-solid fa-chess-knight",
                lien: "/codex#guerres",
                texte: "Le règlement d'une guerre RP dans le Codex, pour que chaque camp joue avec les mêmes cartes en main.",
                details: [
                    "Troupes à la mesure des casernes de chaque ville, réparties et déclarées au modérateur RP.",
                    "Déplacements publics dans la chronologie, secrets scellés en action secrète.",
                    "Assassinat par piège : mortel seulement s'il a été scellé avant et validé après.",
                ],
            },
            {
                titre: "Cohérence historique",
                categorie: "recit",
                icon: "fa-solid fa-landmark",
                lien: "/codex#coherence",
                texte: "Un Moyen Âge où la magie existe : ni poudre ni machines, des villes bâties selon leur temps et une mécanique qui se dissimule.",
            },
            {
                titre: "Fermes justifiées en RP",
                categorie: "economie",
                icon: "fa-solid fa-wheat-awn",
                lien: "/codex#fermes",
                texte: "Toute ferme automatique se déclare avec sa raison d'être dans l'histoire et s'habille d'un bâtiment qui lui ressemble : plus de boîte de redstone posée au milieu d'un champ.",
            },
            {
                titre: "Actions secrètes",
                categorie: "guerres",
                icon: "fa-solid fa-user-secret",
                lien: "/actions-secretes",
                texte: "Sceller une action à la date et à l'heure réelles, puis la révéler plus tard (soi-même, par un modérateur RP ou à une date fixée) : la preuve qu'elle a été décidée avant, et non après coup. Le conflit d'intérêts de l'équipe, qui joue aussi, est levé par la lecture tracée : chaque lecture d'un administrateur ou d'un modérateur RP est rendue publique.",
            },
            {
                titre: "Zones et bâtiments destructibles",
                categorie: "guerres",
                icon: "fa-solid fa-house-crack",
                lien: "/civilisations",
                texte: "Savoir, avant la bataille, ce qui peut tomber : chaque ville désigne sur la carte les bâtiments et les zones qu'une guerre RP autorise à détruire, listés sur sa fiche.",
            },
            {
                titre: "La monnaie officielle : le tetra",
                categorie: "economie",
                icon: "fa-solid fa-coins",
                lien: "/codex#monnaie",
                texte: "Une vraie pièce en jeu, frappée par la Monnaie de Tetrago : 8 tetras par diamant, 8 petits tetras par tetra, impossible à contrefaire. Elle s'obtient par le commerce, la frappe ou le trésor d'une civilisation, et c'est la seule monnaie admise entre joueurs.",
            },
            {
                titre: "Catalogue des boutiques",
                categorie: "economie",
                icon: "fa-solid fa-tags",
                lien: "/commerces#ou-acheter",
                texte: "Chaque magasin publie ses articles et leurs prix en tetras et petits tetras, et la recherche « Où acheter ? » de la page des commerces trouve les boutiques qui les vendent, de la moins chère à la plus chère.",
            },
            {
                titre: "Jours de marché et foires",
                categorie: "economie",
                icon: "fa-solid fa-calendar-day",
                lien: "/commerces#foires",
                texte: "Chaque zone commerciale affiche ses jours d'ouverture, et une ville peut annoncer une foire datée : sur sa fiche, sur la page des commerces, sur la carte et sur Discord.",
            },
            {
                titre: "Cibles d'une guerre",
                categorie: "guerres",
                icon: "fa-solid fa-house-crack",
                lien: "/guerres",
                texte: "Sur la fiche d'une guerre, les bâtiments et zones destructibles des villes des deux camps, avec leur carte : ce que la guerre autorise à détruire.",
            },
            {
                titre: "Levée des troupes",
                categorie: "guerres",
                icon: "fa-solid fa-people-group",
                lien: "/guerres",
                texte: "Pendant une guerre, chaque civilisation engagée lève ses troupes ville par ville, au plus un soldat par habitant. Une troupe est toujours sur un champ de bataille ou en mouvement ; ses déplacements publics entrent dans la chronologie, et seuls son camp et les modérateurs RP la voient, y compris sur la carte de la guerre, jusqu'à la fin de celle-ci.",
            },
            {
                titre: "Compagnies de mercenaires",
                categorie: "guerres",
                icon: "fa-solid fa-coins",
                lien: "/guerres#mercenaires",
                texte: "Une civilisation loue ses soldats en compagnies de mercenaires, avec leur tarif, sans entrer dans les guerres : le camp qui les engage les commande, et leur civilisation peut les rappeler en rompant le contrat.",
            },
            {
                titre: "Tableau de bord des modérateurs RP",
                categorie: "site",
                icon: "fa-solid fa-gavel",
                texte: "Une seule page pour tout ce qui attend une décision de la modération RP : déclarations de guerre, fermes déclarées, pièges révélés. Le suivi des guerres en cours et l'historique de chaque décision y sont rassemblés.",
                details: [
                    "Un piège déclaré comme tel au dépôt ne tue qu'une fois validé après sa révélation.",
                    "Un modérateur RP peut aussi trancher ses propres demandes et ses propres pièges.",
                ],
            },
            {
                titre: "Carte unifiée",
                categorie: "carte",
                icon: "fa-solid fa-layer-group",
                lien: CARTE.href,
                texte: "Civilisations et commerces ensemble sur une même carte, avec une légende : chaque thème s'affiche ou se masque, et l'adresse garde la vue choisie pour la partager.",
            },
            {
                titre: "Notifications sur le site",
                categorie: "site",
                icon: "fa-solid fa-bell",
                texte: "Une cloche dans la barre, une fois connecté, pour ce qui vous concerne : appels aux armes, invitations d'alliance, liens de parenté à accepter, lectures tracées et révélations de vos actions secrètes, décisions de la modération RP.",
                details: [
                    "Un clic sur une notification mène à la page concernée et la marque comme lue.",
                    "Les modérateurs RP y voient arriver les déclarations de guerre, les fermes et les pièges à juger.",
                ],
            },
            {
                titre: "Déclaration des fermes sur le site",
                categorie: "economie",
                icon: "fa-solid fa-wheat-awn",
                lien: "/fermes",
                texte: "Déclarer une ferme automatique sur le site (position, justification RP, photo) plutôt que par ticket, et suivre son statut : en attente, validée ou à mettre en conformité.",
            },
            {
                titre: "Chroniques de Tetrago",
                categorie: "recit",
                icon: "fa-solid fa-timeline",
                lien: "/chroniques",
                texte: "Une frise de l'histoire du monde, année après année du calendrier RP, remplie toute seule : fondations, alliances, guerres et batailles, naissances, morts et mariages des maisons nobles, plus les faits marquants qu'y inscrivent les modérateurs RP.",
            },
            {
                titre: "Lignées et généalogie",
                categorie: "recit",
                icon: "fa-solid fa-sitemap",
                lien: "/maisons",
                texte: "Des liens de parenté entre personnages (parents, conjoints, héritiers), acceptés par le joueur de chacun, et les maisons nobles : blason, devise, chef et l'arbre de leur lignée.",
            },
            {
                titre: "Calendrier des événements RP",
                categorie: "recit",
                icon: "fa-solid fa-calendar-days",
                lien: "/calendrier",
                texte: "Batailles prévues, fêtes, couronnements, tournois : chacun annonce ses événements et s'inscrit à ceux des autres, sous les traits de son personnage. Chaque annonce est publiée sur Discord et reproduite parmi les événements du serveur.",
            },
            {
                titre: "Alliances",
                categorie: "civilisations",
                icon: "fa-solid fa-handshake",
                lien: "/alliances",
                texte: "Sceller un pacte entre civilisations, avec son chef de file et ses membres.",
            },
            {
                titre: "Guerres",
                categorie: "guerres",
                icon: "fa-solid fa-shield-halved",
                lien: "/guerres",
                texte: "Déclarer une guerre, rallier un camp, tenir la chronologie des batailles, sièges et traités, tracer les zones de conflit sur la carte. Chaque étape est annoncée sur le Discord.",
            },
            {
                titre: "Personnages RP",
                categorie: "recit",
                icon: "fa-solid fa-masks-theater",
                lien: "/personnages",
                texte: "Espèce, classe, grade, skin et résidence : votre personnage vit sur le site autant que sur le serveur.",
            },
            {
                titre: "Bibliothèque",
                categorie: "bibliotheque",
                icon: "fa-solid fa-book",
                lien: "/bibliotheque",
                texte: "Livres et journaux du monde, avec les messages signés par les personnages.",
            },
            {
                titre: "Codex",
                categorie: "bibliotheque",
                icon: "fa-solid fa-scroll",
                lien: "/codex",
                texte: "La loi du serveur et les règles du rôle-play, réunies en deux livres.",
            },
            {
                titre: "Élections RP",
                categorie: "civilisations",
                icon: "fa-solid fa-check-to-slot",
                lien: "/elections",
                texte: "Ouvrir un scrutin au sein d'une civilisation, d'une alliance ou d'une religion : candidatures, vote entre deux heures, dépouillement, et l'élu qui prend son poste au gouvernement.",
                details: [
                    "Vote secret, ou public avec les bulletins nommés ; second tour sans majorité absolue.",
                    "Civilisation : ses habitants votent. Alliance : chaque civilisation, par son représentant. Religion : ses fidèles, ou les villes où elle domine.",
                    "Postes de gouvernement pour les civilisations et les villes ; résultat inscrit dans les chroniques.",
                ],
            },
            {
                titre: "Aides et utilitaires",
                categorie: "site",
                icon: "fa-solid fa-life-ring",
                lien: "/outils",
                texte: "Les guides pour bien démarrer et les rappels de commandes sur la page des aides, et les petits outils du quotidien sur la leur, pour ne plus fouiller le Discord.",
                details: [
                    "Conversion des coordonnées entre la surface et le Nether.",
                    "Distance et temps de trajet entre deux villes.",
                    "Conversion entre tetras, petits tetras et diamants ; fiche de personnage à coller sur Discord.",
                ],
            },
            {
                titre: "Carte interactive",
                categorie: "carte",
                icon: "fa-solid fa-map",
                texte: "Le monde vu d'en haut : villes, quartiers, commerces, alliances et zones de guerre, chacun sur son calque. Les frontières se tracent dans l'éditeur.",
            },
            {
                titre: "Protection des constructions",
                categorie: "carte",
                icon: "fa-solid fa-lock",
                lien: "/aides#guide-proteger",
                texte: "Le mod Flan protège en jeu les terrains revendiqués à la houe en or : rien n'y est détruit sans l'accord de leur propriétaire, qui donne ses droits à qui il veut.",
            },
            {
                titre: "Comptes Discord et Minecraft",
                categorie: "site",
                icon: "fa-brands fa-discord",
                texte: "Se connecter au site avec son compte Discord, et lier son compte Minecraft pour retrouver son pseudo et son skin.",
            },
            {
                titre: "Statistiques du monde",
                categorie: "carte",
                icon: "fa-solid fa-chart-simple",
                texte: "La sauvegarde du serveur est relevée régulièrement : zones les plus vécues, villageois, présence de chaque joueur.",
            },
        ],
    },
];

// Ancre d'une fonctionnalité (#carte-unifiee), pour la partager ou y revenir
const slug = (texte) => texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const normaliser = (texte) => (texte || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const correspond = (fonctionnalite, recherche) => !recherche
    || [fonctionnalite.titre, fonctionnalite.texte, CATEGORIES[fonctionnalite.categorie]?.label, ...(fonctionnalite.details || [])].some((texte) => normaliser(texte).includes(recherche));

// Fonctionnalités d'une section regroupées par catégorie, dans l'ordre de CATEGORIES : [[clé, [fonctionnalités]], …]
const parCategorie = (fonctionnalites) => Object.keys(CATEGORIES)
    .map((cle) => [cle, fonctionnalites.filter((f) => f.categorie === cle)])
    .filter(([, liste]) => liste.length > 0);

// Sections repliées, gardées dans ce navigateur seulement (simple confort de lecture)
const CLE_REPLIEES = "roadmap-sections-repliees";
const lireRepliees = () => {
    try {
        return new Set(JSON.parse(localStorage.getItem(CLE_REPLIEES) || "[]"));
    } catch {
        return new Set();
    }
};
const ecrireRepliees = (repliees) => {
    try {
        localStorage.setItem(CLE_REPLIEES, JSON.stringify([...repliees]));
    } catch {
        // stockage indisponible (navigation privée) : le choix vaut pour cette visite
    }
};

function Fonctionnalite({ fonctionnalite, etat, version = null }) {
    const { titre, icon, texte, lien, details, question } = fonctionnalite;
    const ancre = slug(titre);
    return (
        <article id={ancre} className="group bg-base-200 rounded-3xl p-4 shadow-md flex flex-col gap-2 scroll-mt-40 target:ring-2 target:ring-primary">
            <div className="flex flex-row items-center gap-3">
                <FontAwesomeIcon icon={icon} className={`text-xl ${etat.puce}`} />
                <h4 className="font-bold text-lg flex-1">
                    {lien ? <a href={lien} className="link link-hover">{titre}</a> : titre}
                </h4>
                {version ? <span className={`badge badge-sm ${etat.badge}`} title={`Fonctionnalité de la version ${version}`}>v{version}</span> : null}
                <a href={`#${ancre}`} className="opacity-0 group-hover:opacity-60 focus:opacity-60 text-sm" aria-label={`Lien vers « ${titre} »`}>
                    <FontAwesomeIcon icon="fa-solid fa-link" />
                </a>
            </div>
            <p className="opacity-80">{texte}</p>
            {details && (
                <ul className="flex flex-col gap-1 list-disc list-inside opacity-70 text-sm">
                    {details.map((detail) => <li key={detail}>{detail}</li>)}
                </ul>
            )}
            {question && (
                <p className="flex flex-row gap-2 items-start text-sm bg-base-100 rounded-2xl p-3">
                    <FontAwesomeIcon icon="fa-solid fa-circle-question" className="mt-1 text-warning" />
                    <span className="opacity-80">{question}</span>
                </p>
            )}
        </article>
    );
}

export default function RoadmapPage() {
    const [repliees, setRepliees] = useState(lireRepliees);
    const [recherche, setRecherche] = useState("");
    // Catégorie affichée (null : toutes)
    const [categorie, setCategorie] = useState(null);
    const [actif, setActif] = useState(SECTIONS[0].etat);
    const [enHaut, setEnHaut] = useState(true);

    const terme = normaliser(recherche.trim());
    const sections = useMemo(
        () => SECTIONS.map((section) => ({
            ...section,
            visibles: section.fonctionnalites.filter((f) => correspond(f, terme) && (!categorie || f.categorie === categorie)),
        })),
        [terme, categorie]
    );
    // Nombre de fonctionnalités de chaque catégorie, toutes sections confondues (selon la recherche)
    const parCategorieTotal = useMemo(() => {
        const totaux = {};
        SECTIONS.forEach((section) => section.fonctionnalites.forEach((f) => {
            if (correspond(f, terme)) totaux[f.categorie] = (totaux[f.categorie] || 0) + 1;
        }));
        return totaux;
    }, [terme]);
    const trouvees = sections.reduce((total, section) => total + section.visibles.length, 0);

    const changer = (etat, replier) => setRepliees((avant) => {
        const apres = new Set(avant);
        if (replier) apres.add(etat);
        else apres.delete(etat);
        ecrireRepliees(apres);
        return apres;
    });
    const toutes = (replier) => {
        const apres = new Set(replier ? SECTIONS.map((section) => section.etat) : []);
        ecrireRepliees(apres);
        setRepliees(apres);
    };

    // Un lien vers une section ou une fonctionnalité repliée la déplie avant d'y aller
    useEffect(() => {
        const ouvrirCible = () => {
            const id = decodeURIComponent(window.location.hash.slice(1));
            if (!id) return;
            const section = SECTIONS.find((s) => s.etat === id || s.fonctionnalites.some((f) => slug(f.titre) === id));
            if (!section) return;
            setCategorie(null);
            setRepliees((avant) => {
                if (!avant.has(section.etat)) return avant;
                const apres = new Set(avant);
                apres.delete(section.etat);
                ecrireRepliees(apres);
                return apres;
            });
            requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
        };
        ouvrirCible();
        window.addEventListener("hashchange", ouvrirCible);
        return () => window.removeEventListener("hashchange", ouvrirCible);
    }, []);

    // Section en cours de lecture, soulignée dans la barre de navigation
    useEffect(() => {
        const visibles = new Map();
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => visibles.set(entry.target.id, entry.isIntersecting));
            const premiere = SECTIONS.find((section) => visibles.get(section.etat));
            if (premiere) setActif(premiere.etat);
        }, { rootMargin: "-170px 0px -55% 0px" });
        SECTIONS.forEach((section) => {
            const element = document.getElementById(section.etat);
            if (element) observer.observe(element);
        });
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const surDefilement = () => setEnHaut(window.scrollY < 600);
        window.addEventListener("scroll", surDefilement, { passive: true });
        return () => window.removeEventListener("scroll", surDefilement);
    }, []);

    return (
        <>
            <Navbar active="roadmap" />
            <div className="bg-base-100">
                <main className="container mx-auto p-4">

                    <GrimoireHero
                        icon="fa-solid fa-route"
                        title="La feuille de route"
                        description="Ce qui vous attend, ce qui se construit en ce moment, et ce que Tetrago sait déjà faire. Une idée, un désaccord sur l'ordre des chantiers ? Le Discord est là pour ça."
                    />

                    {/* Navigation : suit la lecture, filtre et replie les sections */}
                    <nav aria-label="Sections de la feuille de route" className="sticky top-24 z-20 mt-2 py-2 px-3 rounded-3xl bg-base-200 backdrop-blur shadow-md flex flex-col md:flex-row md:items-center gap-2">
                        <div className="flex flex-wrap gap-2 flex-1">
                            {sections.map((section) => {
                                const etat = ETATS[section.etat];
                                return (
                                    <a
                                        key={section.etat}
                                        href={`#${section.etat}`}
                                        aria-current={actif === section.etat ? "true" : undefined}
                                        className={`btn btn-sm rounded-full ${actif === section.etat ? "btn-primary" : "bg-base-200"}`}
                                    >
                                        <FontAwesomeIcon icon={etat.icon} />
                                        <span>{etat.label}</span>
                                        <span className="badge badge-sm">{section.visibles.length}</span>
                                    </a>
                                );
                            })}
                        </div>
                        <div className="flex flex-row items-center gap-2">
                            <label className="input input-sm rounded-full bg-base-200 flex-1 md:w-64">
                                <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" className="opacity-60" />
                                <input type="search" aria-label="Rechercher dans la feuille de route" placeholder="Rechercher…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
                            </label>
                            <button type="button" className="btn btn-sm btn-ghost rounded-full" onClick={() => toutes(repliees.size < SECTIONS.length)}>
                                <FontAwesomeIcon icon={repliees.size < SECTIONS.length ? "fa-solid fa-compress" : "fa-solid fa-expand"} />
                                <span className="hidden sm:inline">{repliees.size < SECTIONS.length ? "Tout replier" : "Tout déplier"}</span>
                            </button>
                        </div>
                    </nav>

                    {/* Catégories : une seule à la fois, un second clic revient à toutes */}
                    <div role="group" aria-label="Catégories de la feuille de route" className="mt-3 flex flex-wrap gap-2">
                        <button type="button" aria-pressed={!categorie} onClick={() => setCategorie(null)} className={`btn btn-xs rounded-full ${!categorie ? "btn-primary" : "btn-ghost bg-base-200"}`}>
                            Toutes
                        </button>
                        {Object.entries(CATEGORIES).map(([cle, { label, icon }]) => (
                            <button
                                key={cle}
                                type="button"
                                aria-pressed={categorie === cle}
                                onClick={() => setCategorie(categorie === cle ? null : cle)}
                                className={`btn btn-xs rounded-full ${categorie === cle ? "btn-primary" : "btn-ghost bg-base-200"}`}
                            >
                                <FontAwesomeIcon icon={icon} />
                                {label}
                                <span className="badge badge-xs">{parCategorieTotal[cle] || 0}</span>
                            </button>
                        ))}
                    </div>

                    {terme || categorie ? (
                        <p role="status" className="mt-4 opacity-80">
                            {trouvees === 0 ? "Aucune fonctionnalité ne correspond à votre recherche." : `${trouvees} fonctionnalité${trouvees > 1 ? "s" : ""} trouvée${trouvees > 1 ? "s" : ""}.`}
                        </p>
                    ) : null}

                    {sections.map((section) => {
                        const etat = ETATS[section.etat];
                        // Une recherche déplie les sections, pour montrer tous les résultats
                        const repliee = repliees.has(section.etat) && !terme;
                        if ((terme || categorie) && section.visibles.length === 0) return null;
                        return (
                            <section key={section.etat} id={section.etat} className="mb-10 mt-6 scroll-mt-40">
                                <div className="flex flex-row items-center gap-2">
                                    <div className="flex-1 min-w-0"><TitleH2 text={section.titre} icon={etat.icon} /></div>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-ghost bg-base-200 rounded-full"
                                        aria-expanded={!repliee}
                                        aria-controls={`${section.etat}-contenu`}
                                        onClick={() => changer(section.etat, !repliee)}
                                    >
                                        <FontAwesomeIcon icon="fa-solid fa-chevron-down" className={`transition-transform ${repliee ? "-rotate-90" : ""}`} />
                                        <span>{repliee ? "Afficher" : "Masquer"}</span>
                                    </button>
                                </div>
                                <p className="mt-3 mb-4 opacity-80 max-w-2xl flex flex-row flex-wrap items-center gap-2">
                                    <span className={`badge ${etat.badge}`}>{etat.label}</span>
                                    <span>{section.dek}</span>
                                    {repliee ? <span className="text-sm opacity-70">· {section.fonctionnalites.length} fonctionnalité{section.fonctionnalites.length > 1 ? "s" : ""} masquée{section.fonctionnalites.length > 1 ? "s" : ""}</span> : null}
                                </p>
                                <div id={`${section.etat}-contenu`} hidden={repliee} className="flex flex-col gap-6">
                                    {parCategorie(section.visibles).map(([cle, liste]) => (
                                        <div key={cle} role="group" aria-labelledby={`${section.etat}-${cle}`} className="flex flex-col gap-3">
                                            <h3 id={`${section.etat}-${cle}`} className="flex flex-row items-center gap-2 font-semibold text-base opacity-80 px-1">
                                                <FontAwesomeIcon icon={CATEGORIES[cle].icon} />
                                                {CATEGORIES[cle].label}
                                                <span className="badge badge-sm badge-ghost">{liste.length}</span>
                                            </h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {liste.map((fonctionnalite) => (
                                                    <Fonctionnalite key={fonctionnalite.titre} fonctionnalite={fonctionnalite} etat={etat} version={section.version} />
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        );
                    })}

                    <section className="bg-base-200 rounded-3xl p-6 text-center flex flex-col items-center gap-3 mb-6">
                        <FontAwesomeIcon icon="fa-solid fa-comments" size="2x" className="text-warning" />
                        <h2 className="text-2xl font-bold">Cette liste vous appartient</h2>
                        <p className="max-w-xl opacity-80">
                            Rien n'est gravé : un chantier peut monter dans la liste parce que vous en avez besoin,
                            ou en descendre parce qu'il ne sert personne. Dites-le.
                        </p>
                        <a href="https://discord.gg/pcVFzYA534" target="_blank" rel="noopener noreferrer" className="btn btn-ghost bg-base-100">
                            <FontAwesomeIcon icon="fa-brands fa-discord" />
                            Proposer une idée sur le Discord
                        </a>
                    </section>

                    {enHaut ? null : (
                        <a href="#" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="btn btn-circle btn-base-200 fixed bottom-6 right-6 z-30 shadow-lg" aria-label="Revenir en haut de la page">
                            <FontAwesomeIcon icon="fa-solid fa-arrow-up" />
                        </a>
                    )}

                </main>
            </div>
        </>
    );
}
