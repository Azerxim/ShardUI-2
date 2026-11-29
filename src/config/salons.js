// ===== Salons du serveur Discord lus par la bibliothèque =====
// Mêmes clés que l'API (Shard-API services/salons_lecture.SALONS, qui donne aussi leur nom et leur description).
// Lecture seule : le site affiche les messages, on écrit sur Discord. icon et couleur : carte et en-tête du salon.
export const SALONS_SERVEUR = {
  taverne: { icon: "fa-solid fa-beer-mug-empty", couleur: "#b3263a" },
  rumeurs: { icon: "fa-solid fa-user-secret", couleur: "#17131f" },
  diplomatie: { icon: "fa-solid fa-handshake", couleur: "#2e4fb0" },
};

export const salonServeur = (cle) => SALONS_SERVEUR[cle] ?? { icon: "fa-brands fa-discord", couleur: "#5865F2" };
