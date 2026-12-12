import { getContrastTextColor } from "@/utils/contrastColor";

// ===== Couleurs des en-têtes de fiche (charte « Chancellerie + Héraldique ») =====
// Une fiche prend la couleur de son élément (maison, religion, alliance, couverture, frontière d'une civilisation…) ;
// sans couleur, un des émaux du logo, dérivé de l'identifiant : une fiche garde toujours la même couleur.
const EMAUX = [
  "#2e4fb0", // azur
  "#b3263a", // gueules
  "#1f7a55", // sinople
  "#17131f", // encre
];

export const OR = "#e3a82b";
export const ENCRE = "#17131f";

// Couleur CSS valide, sinon null
export function couleurValide(couleur) {
  const valeur = typeof couleur === "string" ? couleur.trim() : "";
  return valeur && CSS.supports("color", valeur) ? valeur : null;
}

export function couleurFiche(couleur, id) {
  return couleurValide(couleur) ?? EMAUX[Math.abs(parseInt(id) || 0) % EMAUX.length];
}

// Texte posé sur la couleur : encre ou blanc (même règle YIQ que contrastColor.js)
export function encreSur(couleur) {
  return getContrastTextColor(couleur) === "#000000" ? ENCRE : "#ffffff";
}

// Métal du blason posé sur l'aplat : de l'or, sauf sur une couleur claire où l'or ne se verrait pas (alors l'encre)
export function metalSur(couleur) {
  return encreSur(couleur) === ENCRE ? ENCRE : OR;
}

// ===== Palette des sélecteurs de couleur (components/ui/ColorPicker.jsx) =====
// Émaux de la charte (logo « Quatre bannières ») et teintures de bannière du jeu, celles des religions
// (religionColor.js, même ordre) : une couleur choisie dans la palette s'accorde au reste du site et de la carte.
export const PALETTE_COULEURS = [
  {
    groupe: "Émaux",
    couleurs: [
      { nom: "Gueules", valeur: "#b3263a" },
      { nom: "Azur", valeur: "#2e4fb0" },
      { nom: "Sinople", valeur: "#1f7a55" },
      { nom: "Or", valeur: "#e3a82b" },
      { nom: "Sable", valeur: "#17131f" },
      { nom: "Argent", valeur: "#e6e4ec" },
      { nom: "Bois", valeur: "#7a5230" },
    ],
  },
  {
    groupe: "Teintures",
    couleurs: [
      { nom: "Bleu", valeur: "#3c44aa" },
      { nom: "Rouge", valeur: "#b02e26" },
      { nom: "Vert", valeur: "#5e7c16" },
      { nom: "Orange", valeur: "#f9801d" },
      { nom: "Violet", valeur: "#8932b8" },
      { nom: "Cyan", valeur: "#169c9c" },
      { nom: "Magenta", valeur: "#c74ebd" },
      { nom: "Vert clair", valeur: "#80c71f" },
      { nom: "Marron", valeur: "#835432" },
      { nom: "Bleu clair", valeur: "#3ab3da" },
    ],
  },
];

// Couleur hexadécimale normalisée (#rrggbb en minuscules) depuis une saisie (« B3263A », « #b32 »…), sinon null
export function normaliserHex(saisie) {
  let hex = String(saisie ?? "").trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(hex)) hex = hex.split("").map((c) => c + c).join("");
  return /^[0-9a-f]{6}$/.test(hex) ? `#${hex}` : null;
}

// Nom d'une couleur de la palette (« Gueules »), sinon null
export function nomCouleur(couleur) {
  const valeur = normaliserHex(couleur);
  for (const { couleurs } of PALETTE_COULEURS) {
    const trouvee = couleurs.find((item) => item.valeur === valeur);
    if (trouvee) return trouvee.nom;
  }
  return null;
}
