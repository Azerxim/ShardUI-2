// ===== Items du score RP : icône et couleur de leur case =====
// Les items viennent du catalogue de l'API ; un item ajouté par les administrateurs, inconnu ici, prend un cube gris.
// Le raisin et le lingot n'existent pas dans FontAwesome : dessinés au même format (FontAwesomeIcon les accepte tels quels).

const disque = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const dessin = (iconName, trace) => ({ prefix: "fas", iconName, icon: [512, 512, [], "", trace] });
const RAISIN = dessin("tetrago-raisin", [[130, 190], [256, 190], [382, 190], [193, 300], [319, 300], [256, 410]]
    .map(([x, y]) => disque(x, y, 60)).join("") + "M236 20h40v110h-40Z");
const LINGOT = dessin("tetrago-lingot", "M150 130h212l40 110H110ZM90 270h332l50 130H40Z");

const APPARENCES = {
    ble: ["fa-solid fa-wheat-awn", "#a87408"],
    carotte: ["fa-solid fa-carrot", "#c2601a"],
    patate: ["fa-solid fa-seedling", "#8a6a35"],
    raisin: [RAISIN, "#7a3f94"],
    sucre: ["fa-solid fa-cubes", "#7f8a94"],
    citrouille: ["fa-solid fa-cookie", "#c2601a"],
    champignon: ["fa-solid fa-spa", "#a04a3c"],
    coton: ["fa-solid fa-cloud", "#7f8a94"],
    laine: ["fa-solid fa-cloud", "#8c7b66"],
    viande: ["fa-solid fa-drumstick-bite", "#b3443c"],
    lait: ["fa-solid fa-droplet", "#6c8aa8"],
    cuir: ["fa-solid fa-vest", "#8a5428"],
    oeuf: ["fa-solid fa-egg", "#a8845a"],
    poisson: ["fa-solid fa-fish", "#2f7f9c"],
    fer: [LINGOT, "#6f7a88"],
    charbon: ["fa-solid fa-gem", "#4a4654"],
    or: [LINGOT, "#b98308"],
    pierre: ["fa-solid fa-cube", "#77737f"],
    bois: ["fa-solid fa-tree", "#3d7a3a"],
    miel: ["fa-solid fa-jar", "#b98308"],
    cire: ["fa-solid fa-cubes-stacked", "#a87e2c"],
    pomme: ["fa-solid fa-apple-whole", "#b3263a"],
    cacao: ["fa-solid fa-leaf", "#7a4a26"],
    pain: ["fa-solid fa-bread-slice", "#a8691c"],
    habits: ["fa-solid fa-shirt", "#2e4fb0"],
    outils: ["fa-solid fa-hammer", "#6f7a88"],
    biere: ["fa-solid fa-beer-mug-empty", "#b98308"],
    roti: ["fa-solid fa-drumstick-bite", "#8a4a26"],
    soupe_poisson: ["fa-solid fa-bowl-food", "#2f7f9c"],
    fromage: ["fa-solid fa-cheese", "#b98308"],
    armes: ["fa-solid fa-khanda", "#6f7a88"],
    arc: ["fa-solid fa-bullseye", "#7a5230"],
    chevaux: ["fa-solid fa-horse", "#7a5230"],
    bougie: ["fa-solid fa-fire", "#c2601a"],
    habits_luxe: ["fa-solid fa-vest", "#7a3f94"],
    outils_precis: ["fa-solid fa-screwdriver-wrench", "#4a6a88"],
    patisserie: ["fa-solid fa-cake-candles", "#b04a7a"],
    tarte: ["fa-solid fa-cookie", "#c2601a"],
    bonbons: ["fa-solid fa-candy-cane", "#b3263a"],
    bijoux: ["fa-solid fa-ring", "#b98308"],
    saucisses: ["fa-solid fa-bacon", "#b3443c"],
    bouillabaisse: ["fa-solid fa-bowl-food", "#c2601a"],
    armes_lourdes: ["fa-solid fa-shield", "#4a4654"],
    arbalete: ["fa-solid fa-bullseye", "#4a4654"],
    vin: ["fa-solid fa-wine-bottle", "#8c2348"],
    savoir: ["fa-solid fa-book", "#2e4fb0"],
    soins: ["fa-solid fa-kit-medical", "#b3263a"],
    administration: ["fa-solid fa-landmark", "#7a5230"],
    entrainement: ["fa-solid fa-dumbbell", "#4a4654"],
};
const DEFAUT = ["fa-solid fa-cube", "#77737f"];

// item : clé, ou ingrédient au choix (« coton|laine » : le premier)
export function apparenceItem(item) {
    const [icone, couleur] = APPARENCES[String(item ?? "").split("|")[0]] ?? DEFAUT;
    return { icone, couleur };
}
