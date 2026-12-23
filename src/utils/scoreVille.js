// ===== Calculs d'affichage des bâtiments et de l'inventaire d'une ville =====
// donnees : getScoreVille ; catalogue : getScoreCatalogue. Rien ici ne refait le calcul du score, qui reste à l'API.

export const sansAccents = (texte) => String(texte ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr");

export const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

export const libresParItem = (inventaire) => Object.fromEntries((inventaire?.items ?? []).map((i) => [i.item, i.libre]));

// Ce que les joueurs peuvent choisir : le catalogue sans ce que les administrateurs ont désactivé (actif: false). Le
// catalogue entier sert à afficher ce que des villes en ont encore.
export function catalogueActif(catalogue) {
    const ouvert = (x) => x.actif !== false;
    const itemsOuverts = new Set([...catalogue.items_bruts, ...catalogue.items_finis, ...(catalogue.items_complexes ?? [])].filter(ouvert).map((i) => i.item));
    return {
        ...catalogue,
        batiments: catalogue.batiments.filter(ouvert).map((b) => ({ ...b, produit: b.produit.filter((i) => itemsOuverts.has(i)), recettes: b.recettes.filter(ouvert) })),
        items_bruts: catalogue.items_bruts.filter(ouvert),
        items_finis: catalogue.items_finis.filter(ouvert),
        items_complexes: (catalogue.items_complexes ?? []).filter(ouvert),
        especes: catalogue.especes.map((e) => ({ ...e, items: e.items.filter((i) => itemsOuverts.has(i)) })),
    };
}

// Items bruts qu'une source peut produire (un pâturage : ceux de ses espèces assez nombreuses, ou de toutes sans animaux)
export function produitsPossibles(catalogue, type, animaux = null) {
    if (!type?.champs?.includes("animaux")) return type?.produit ?? [];
    const minimum = catalogue.constantes.animaux_min;
    return [...new Set(catalogue.especes
        .filter((espece) => !animaux || (animaux[espece.espece] || 0) >= minimum)
        .flatMap((espece) => espece.items))];
}

// Tout ce qu'un type de bâtiment met dans l'inventaire
export const itemsProduits = (catalogue, type) => (type.categorie === "source" ? produitsPossibles(catalogue, type)
    : type.categorie === "bonus" ? type.recettes.map((r) => r.item)
        : type.sans_source && type.item ? [type.item] : []);

export const producteurs = (catalogue, item) => catalogue.batiments
    .filter((type) => itemsProduits(catalogue, type).some((produit) => String(item).split("|").includes(produit)));

// Un bâtiment produit, prend ou reçoit-il cet item ?
export function concerne(batiment, item) {
    return Boolean(batiment.production?.[item])
        || batiment.item === item
        || (batiment.receptions ?? []).some((r) => r.item === item)
        || (batiment.recettes ?? []).some((r) => r.quantite > 0
            && (r.item === item || r.entrees.some((e) => e.ingredient.split("|").includes(item))));
}

// Logements identiques : même type, mêmes items dans le même état, rien de particulier à signaler. Renvoie, dans l'ordre
// des bâtiments, { cle, batiments } : un seul bâtiment, ou un groupe de deux et plus.
export function grouperLogements(batiments) {
    const groupes = new Map();
    for (const b of batiments) {
        const ordinaire = b.actif && !b.occupe && !(b.anomalies ?? []).length;
        const cle = ordinaire
            ? JSON.stringify([b.type, b.interieur_remparts, (b.receptions ?? []).map((r) => `${r.item}:${r.statut}`).sort(), b.points])
            : `seul-${b.id}`;
        if (!groupes.has(cle)) groupes.set(cle, []);
        groupes.get(cle).push(b);
    }
    return [...groupes].map(([cle, liste]) => ({ cle, batiments: liste }));
}
