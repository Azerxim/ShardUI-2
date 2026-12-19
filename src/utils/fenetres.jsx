import { createRoot } from "react-dom/client";

import { Confirmation, Question, Toasts } from "@/components/ui/FenetresGlobales";

// ===== Messages et questions sans fenêtre à déclarer =====
// Remplaçants de SweetAlert2, au style des fenêtres du site (components/ui/Fenetre.jsx) :
// - toast(titre, { texte, type, duree }) : message en bas de l'écran, qui part seul (4 s ; une erreur reste jusqu'à
//   ce qu'on la ferme). Pour un succès ou une information : rien à décider, donc rien à cliquer. Un seul message à la
//   fois : le suivant remplace le précédent.
// - await confirmer({ titre, texte, valider, danger, icone }) : vrai ou faux. « Annuler » reçoit le curseur ;
//   danger : liseré et bouton gueules (suppression).
// - await demander({ titre, label, aide, valeur, longue, requis, valider, icone, sousTitre }) : le texte saisi, ou
//   null si l'on renonce.
// Chaque question s'ouvre au-dessus de toute fenêtre déjà ouverte.

const DUREE = 4000;

// --- Messages ---

let hote = null;
let poser = null;
const enAttente = [];
let suivant = 1;

// Retire les messages affichés (une question qui s'ouvre les remplace)
export function viderToasts() {
    if (poser) poser(null);
    else enAttente.splice(0);
}

export function toast(titre, { texte = null, type = "succes", duree } = {}) {
    if (!hote) {
        hote = document.createElement("div");
        hote.className = "toasts";
        hote.setAttribute("popover", "manual");
        hote.setAttribute("aria-live", "polite");
        document.body.appendChild(hote);
        // Les messages envoyés avant le premier rendu attendent qu'il soit fait
        createRoot(hote).render(<Toasts brancher={(f) => { poser = f; enAttente.splice(0).forEach(f); }} />);
    }
    // Navigateur piloté par les tests (navigator.webdriver) : le message reste jusqu'à ce qu'on le ferme, pour qu'un
    // test lent le lise encore
    const pilote = typeof navigator !== "undefined" && navigator.webdriver;
    const message = { id: suivant++, titre, texte, type, duree: pilote ? 0 : duree ?? (type === "erreur" ? 0 : DUREE) };
    // Le popover repasse au premier plan, au-dessus d'une fenêtre ouverte depuis
    if (hote.matches(":popover-open")) hote.hidePopover();
    hote.showPopover();
    if (poser) poser(message);
    else enAttente.push(message);
}

// --- Questions ---

function monter(rendu) {
    const conteneur = document.createElement("div");
    document.body.appendChild(conteneur);
    const racine = createRoot(conteneur);
    const demonter = () => setTimeout(() => { racine.unmount(); conteneur.remove(); }, 0);
    racine.render(rendu(demonter));
}

export function confirmer({ titre, texte = null, valider = "Confirmer", danger = false, icone = null }) {
    return new Promise((resolve) => {
        monter((demonter) => (
            <Confirmation titre={titre} texte={texte} valider={valider} danger={danger} icone={icone}
                onFin={(reponse) => { resolve(reponse); demonter(); }} />
        ));
    });
}

export function demander({ titre, sousTitre = null, label, aide = null, valeur = "", longue = false, requis = true, valider = "Valider", icone = null }) {
    return new Promise((resolve) => {
        monter((demonter) => (
            <Question titre={titre} sousTitre={sousTitre} label={label} aide={aide} valeur={valeur} longue={longue}
                requis={requis} valider={valider} icone={icone} onFin={(reponse) => { resolve(reponse); demonter(); }} />
        ));
    });
}
