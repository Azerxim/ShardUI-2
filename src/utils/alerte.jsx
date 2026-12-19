import { createRoot } from "react-dom/client";

import Alerte from "@/components/ui/Alerte";
import { toast, viderToasts } from "@/utils/fenetres";

// ===== alerte(options) : ce que faisait Swal.fire, au style du site =====
// Mêmes options que SweetAlert2 (icon, title, text, showCancelButton, showDenyButton, confirmButtonText,
// cancelButtonText, denyButtonText, input « text » | « textarea » | « select » | « checkbox », inputOptions,
// inputPlaceholder, inputLabel, inputValue, inputValidator, timer) et même résultat :
// { isConfirmed, isDenied, isDismissed, value }.
// - Sans question (ni bouton Annuler, ni Non, ni champ) : un message en bas de l'écran (utils/fenetres.jsx, toast),
//   qui ne bloque rien ; la promesse se résout aussitôt (isConfirmed vrai).
// - Avec une question : une petite fenêtre (components/ui/Alerte.jsx), au-dessus de toute fenêtre ouverte.
// Pour du code neuf, préférer toast(), confirmer() et demander() de utils/fenetres.jsx.

const TYPES = { success: "succes", error: "erreur", warning: "info", info: "info", question: "info" };

export function alerte(options = {}) {
    const question = options.showCancelButton || options.showDenyButton || options.input;
    if (!question) {
        const { icon, title, text, timer } = options;
        toast(title || text || "", { texte: title ? text : null, type: TYPES[icon] ?? "info", duree: timer });
        return Promise.resolve({ isConfirmed: true, isDenied: false, isDismissed: false, value: true });
    }
    viderToasts();
    return new Promise((resolve) => {
        const conteneur = document.createElement("div");
        document.body.appendChild(conteneur);
        const racine = createRoot(conteneur);
        racine.render(
            <Alerte
                options={options}
                onFin={(resultat) => {
                    resolve(resultat);
                    setTimeout(() => { racine.unmount(); conteneur.remove(); }, 0);
                }}
            />,
        );
    });
}

export default alerte;
