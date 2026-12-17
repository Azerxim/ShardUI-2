// ===== Visibilité et lecture des écrits (livres, journaux) =====
// Mêmes clés que Shard-API (services/acces_ecrits.py). Ceux qui gèrent l'écrit (auteur, co-auteurs, administrateurs,
// dirigeants d'une civilisation liée à un livre) le lisent toujours.
export const VISIBILITES_ECRITS = {
  public: { label: "Public", icon: "fa-solid fa-earth-europe", aide: "Lisible par tous." },
  reserve: { label: "Réservé", icon: "fa-solid fa-key", aide: "Lisible par les membres des civilisations et des religions liées à l'écrit." },
  prive: { label: "Privé", icon: "fa-solid fa-lock", aide: "Lisible par ceux qui le gèrent seulement." },
};

export const visibiliteEcrit = (ecrit) => ecrit?.visibilite && VISIBILITES_ECRITS[ecrit.visibilite]
  ? ecrit.visibilite
  : ecrit?.is_public === false ? "prive" : "public";

// Lecture proposée par défaut sur la fiche d'un livre ; le lecteur peut passer de l'une à l'autre
export const MODES_LECTURE = {
  continu: { label: "Tout le livre", icon: "fa-solid fa-scroll", aide: "Tous les chapitres se lisent à la suite, sur la fiche du livre." },
  chapitres: { label: "Chapitre par chapitre", icon: "fa-solid fa-book-open", aide: "Un chapitre par page, avec précédent et suivant." },
};
export const MODE_LECTURE_DEFAUT = "continu";

// Choix du lecteur pour un livre (ce navigateur) : il l'emporte sur la lecture par défaut du livre
const CLE_MODES = "modes-lecture-livres";

function modesChoisis() {
  try {
    const valeur = JSON.parse(localStorage.getItem(CLE_MODES));
    return valeur && typeof valeur === "object" && !Array.isArray(valeur) ? valeur : {};
  } catch {
    return {};
  }
}

export function modeLecture(livre) {
  const choisi = livre ? modesChoisis()[String(livre.id)] : null;
  if (MODES_LECTURE[choisi]) return choisi;
  return MODES_LECTURE[livre?.mode_lecture] ? livre.mode_lecture : MODE_LECTURE_DEFAUT;
}

export function choisirModeLecture(livre, mode) {
  const modes = modesChoisis();
  // Revenir au mode par défaut du livre efface le choix : un changement de l'auteur s'appliquera de nouveau
  if (mode === (MODES_LECTURE[livre.mode_lecture] ? livre.mode_lecture : MODE_LECTURE_DEFAUT)) delete modes[String(livre.id)];
  else modes[String(livre.id)] = mode;
  try {
    localStorage.setItem(CLE_MODES, JSON.stringify(modes));
  } catch {
    // Stockage refusé : le choix vaut pour cette visite seulement
  }
}
