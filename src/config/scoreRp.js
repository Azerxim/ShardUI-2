// ===== Score RP : affichage =====
// Les règles (types, points, limites, chaînes) viennent de l'API (getScoreCatalogue, Shard-API score_rp/catalogue.py) ;
// ce fichier ne garde que les icônes et les libellés.

export const UNITES = {
    UC: { label: "Unités civiles", court: "UC", icon: "fa-solid fa-people-group", aide: "1 UC = 1 habitant" },
    UM: { label: "Unités militaires", court: "UM", icon: "fa-solid fa-shield-halved", aide: "1 UM = 1 soldat" },
    UR: { label: "Unités religieuses", court: "UR", icon: "fa-solid fa-hands-praying", aide: "Puissance des religions dans la ville" },
};

export const CATEGORIE_ICONES = {
    civil: "fa-solid fa-house",
    militaire: "fa-solid fa-shield-halved",
    religieux: "fa-solid fa-place-of-worship",
    bonus: "fa-solid fa-hammer",
    source: "fa-solid fa-wheat-awn",
    special: "fa-solid fa-landmark",
    monument: "fa-solid fa-crown",
    connexion: "fa-solid fa-anchor",
};

// Ordre d'affichage des catégories sur une fiche : ce qui rapporte d'abord, puis ce qui le renforce
export const ORDRE_CATEGORIES = ["monument", "civil", "militaire", "religieux", "bonus", "source", "special", "connexion"];

const TYPE_ICONES = {
    maison: "fa-solid fa-house",
    immeuble: "fa-solid fa-building",
    caserne: "fa-solid fa-shield-halved",
    tour: "fa-solid fa-tower-observation",
    forteresse: "fa-solid fa-chess-rook",
    cimetiere: "fa-solid fa-cross",
    chapelle: "fa-solid fa-church",
    monastere: "fa-solid fa-place-of-worship",
    temple: "fa-solid fa-gopuram",
    cathedrale: "fa-solid fa-church",
    champ: "fa-solid fa-wheat-awn",
    paturage: "fa-solid fa-cow",
    foret: "fa-solid fa-tree",
    pecherie: "fa-solid fa-fish",
    mine: "fa-solid fa-gem",
    carriere: "fa-solid fa-mountain",
    rucher: "fa-solid fa-bug",
    vignoble: "fa-solid fa-wine-glass",
    jardin_herbes: "fa-solid fa-seedling",
    boulangerie: "fa-solid fa-bread-slice",
    taverne: "fa-solid fa-beer-mug-empty",
    boucherie: "fa-solid fa-drumstick-bite",
    tannerie: "fa-solid fa-scroll",
    tisserand: "fa-solid fa-shirt",
    menuiserie: "fa-solid fa-chair",
    poissonnerie: "fa-solid fa-fish",
    forge: "fa-solid fa-hammer",
    ecurie: "fa-solid fa-horse",
    archerie: "fa-solid fa-bullseye",
    tailleur_pierre: "fa-solid fa-cubes",
    ciergerie: "fa-solid fa-fire",
    pressoir: "fa-solid fa-wine-bottle",
    atelier_encens: "fa-solid fa-smog",
    marche: "fa-solid fa-store",
    entrepot: "fa-solid fa-warehouse",
    hotel_monnaies: "fa-solid fa-coins",
    relais: "fa-solid fa-signs-post",
    hotel_de_ville: "fa-solid fa-landmark",
    maison_conseil: "fa-solid fa-people-roof",
    tribunal: "fa-solid fa-gavel",
    ambassade: "fa-solid fa-handshake",
    cartographe: "fa-solid fa-map",
    bibliotheque: "fa-solid fa-book",
    hopital: "fa-solid fa-kit-medical",
    remparts: "fa-solid fa-dungeon",
    phare: "fa-solid fa-lightbulb",
    arene: "fa-solid fa-trophy",
    palais: "fa-solid fa-crown",
    grande_forteresse: "fa-solid fa-chess-king",
    grande_bibliotheque: "fa-solid fa-book-open",
    port: "fa-solid fa-anchor",
};

export const iconeBatiment = (type, categorie) => TYPE_ICONES[type] ?? CATEGORIE_ICONES[categorie] ?? "fa-solid fa-building";

const nombre = (valeur) => Number(valeur || 0).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
export { nombre as nombreScore };

// { UC: 7, UM: 0, UR: { 3: 2 }, UR_total: 2 } → [{ unite: "UC", valeur: 7 }, { unite: "UR", valeur: 2 }]
export const pointsListe = (points) => ["UC", "UM"]
    .map((unite) => ({ unite, valeur: points?.[unite] ?? 0 }))
    .concat([{ unite: "UR", valeur: points?.UR_total ?? 0 }])
    .filter(({ valeur }) => valeur);

// Items bruts produits par une source, comme l'API : un pâturage selon ses espèces d'au moins N animaux
export const itemsProduits = (batiment, catalogue) => {
    const type = catalogue?.batiments.find((t) => t.type === batiment.type);
    if (!type || type.categorie !== "source") return [];
    if (batiment.type !== "paturage") return type.produit;
    const minimum = catalogue.constantes.animaux_min;
    return [...new Set(catalogue.especes
        .filter((espece) => (batiment.animaux?.[espece.espece] ?? 0) >= minimum)
        .flatMap((espece) => espece.items))];
};

// { UC: 20, UM: 20 } (points d'un type du catalogue ou d'un monument proposé) → « 20 UC, 20 UM »
export const pointsTexte = (points) => ["UC", "UM", "UR"]
    .filter((unite) => points?.[unite])
    .map((unite) => `${nombre(points[unite])} ${unite}`)
    .join(", ") || "aucun point";

// Libellé d'un item, quel que soit son étage (brut, fini, complexe)
export const labelItem = (catalogue, item) => catalogue?.items_bruts.find((i) => i.item === item)?.label
    ?? catalogue?.items_finis.find((i) => i.item === item)?.label
    ?? catalogue?.items_complexes?.find((i) => i.item === item)?.label
    ?? item;

// Items finis et complexes qu'un type de bâtiment peut recevoir
export const itemsRecevables = (catalogue, type) => [...(catalogue?.items_finis ?? []), ...(catalogue?.items_complexes ?? [])]
    .filter((item) => item.donne_a.includes(type));

// État d'une production, d'une réception ou d'une cession (Shard-API score_rp/calcul.py)
export const STATUTS_DEMANDE = {
    servie: { texte: "Servie", classe: "badge-success", aide: "Tout ce qu'il faut est dans l'inventaire." },
    alerte: { texte: "En alerte", classe: "badge-warning", aide: "Les items passent encore par une connexion coupée ou occupée : rouvrez-la ou trouvez-les ailleurs avant la suspension." },
    partielle: { texte: "Partielle", classe: "badge-warning", aide: "L'inventaire ne suffit que pour une partie." },
    suspendue: { texte: "Suspendue", classe: "badge-error", aide: "Les items sont dans une ville coupée de son réseau depuis trop longtemps." },
    manque: { texte: "En manque", classe: "badge-error", aide: "Il manque des items dans l'inventaire." },
    sans_liaison: { texte: "Pas de liaison", classe: "badge-neutral", aide: "Rien ne passe tant que la liaison commerciale est coupée ou absente." },
};
