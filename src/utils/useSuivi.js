import { useEffect, useState } from "react";
import { estSuivi, nePlusSuivreFiche, suivreFiche } from "@/services/api";
import { getSessionUser } from "@/services/session";
import { alerteErreur } from "@/utils/alerteErreur";

// Bouton « Suivre » de l'en-tête d'une fiche (fonctions d'EnTeteFiche) : être prévenu de ce qui lui arrive sans en être
// membre. Réglages et liste des fiches suivies : /notifications. actif : la fiche peut être suivie.
export function useSuivi(type, id, actif = true) {
    const connecte = Boolean(getSessionUser());
    const [suivi, setSuivi] = useState(null);

    useEffect(() => {
        if (!connecte || !id || !actif) return;
        let annule = false;
        estSuivi(type, id).then((data) => { if (!annule) setSuivi(data.suivi); }).catch(() => { });
        return () => { annule = true; };
    }, [type, id, connecte, actif]);

    const basculer = async () => {
        try {
            setSuivi((await (suivi ? nePlusSuivreFiche(type, id) : suivreFiche(type, id))).suivi);
        } catch (error) {
            alerteErreur("Action impossible", error);
        }
    };

    if (suivi === null || !actif) return [];
    return [{
        id: "suivre", title: suivi ? "Ne plus suivre" : "Suivre", icon: suivi ? "fa-solid fa-bell-slash" : "fa-solid fa-bell",
        class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: true, function: basculer,
    }];
}
