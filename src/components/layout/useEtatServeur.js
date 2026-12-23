import { useEffect, useSyncExternalStore } from 'react';

// État du serveur Minecraft affiché dans la barre : { reseau, serveur } (réponses de mcapi.us). Gardé d'une page à l'autre,
// et relu quand il date de plus d'une minute : la barre ne repasse pas par « Chargement… » à chaque page.
const ADRESSES = {
    reseau: `${import.meta.env.VITE_MC_API}${import.meta.env.VITE_MC_PROXY}`,
    serveur: `${import.meta.env.VITE_MC_API}${import.meta.env.VITE_MC_SERVER}`,
};
const FRAICHEUR_MS = 60_000;

let etat = { reseau: null, serveur: null };
let luLe = 0;
const abonnes = new Set();
const abonner = (rappel) => {
    abonnes.add(rappel);
    return () => abonnes.delete(rappel);
};

function lire() {
    luLe = Date.now();
    for (const [cle, adresse] of Object.entries(ADRESSES)) {
        fetch(adresse)
            .then((reponse) => reponse.json())
            .then((data) => {
                etat = { ...etat, [cle]: data };
                abonnes.forEach((rappel) => rappel());
            })
            .catch((error) => {
                luLe = 0; // nouvel essai à la page suivante
                console.error(`État du serveur illisible (${cle}) :`, error);
            });
    }
}

export default function useEtatServeur() {
    const lu = useSyncExternalStore(abonner, () => etat);
    useEffect(() => { if (Date.now() - luLe > FRAICHEUR_MS) lire(); }, []);
    return { ...lu, actualiser: lire };
}
