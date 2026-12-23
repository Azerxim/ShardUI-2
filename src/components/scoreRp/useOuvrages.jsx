import { useCallback, useEffect, useMemo, useState } from "react";

import BatimentFenetre from "@/components/scoreRp/BatimentFenetre";
import ConnexionFormModal from "@/components/scoreRp/ConnexionFormModal";
import { definirReceptions, getScoreCatalogue, getScoreVille } from "@/services/api";
import { labelItem } from "@/config/scoreRp";
import { libresParItem } from "@/utils/scoreVille";
import { alerteErreur } from "@/utils/alerteErreur";
import { toast } from "@/utils/fenetres";

// ===== Bâtiments, inventaire et score d'une ville =====
// Lus une seule fois pour les onglets « Bâtiments » et « Inventaire », qui ouvrent les mêmes fenêtres. Les fenêtres sont
// rendues hors des onglets (ouvrages.fenetres) : un onglet fermé les cacherait.
// onChange : appelé après chaque modification (la population et les religions de la ville en découlent).
export function useOuvrages(ville, onChange) {
    const villeId = ville?.id;
    const [donnees, setDonnees] = useState(null);
    const [catalogue, setCatalogue] = useState(null);
    const [erreur, setErreur] = useState(false);
    // { genre: "batiment" | "connexion", batiment?, connexion?, type?, item?, cle }
    const [fenetre, setFenetre] = useState(null);
    const [occupe, setOccupe] = useState(false);

    useEffect(() => {
        if (!villeId) return undefined;
        let actif = true;
        Promise.all([getScoreVille(villeId), getScoreCatalogue()])
            .then(([score, regles]) => { if (actif) { setDonnees(score); setCatalogue(regles); setErreur(false); } })
            .catch(() => { if (actif) setErreur(true); });
        return () => { actif = false; };
    }, [villeId]);

    const parId = useMemo(() => Object.fromEntries((donnees?.batiments ?? []).map((b) => [b.id, b])), [donnees]);
    const libres = useMemo(() => libresParItem(donnees?.inventaire), [donnees]);
    const peutModifier = Boolean(donnees?.peut_modifier && catalogue);

    const enregistrer = useCallback((score) => {
        setDonnees(score);
        onChange(score);
    }, [onChange]);
    const fermer = () => setFenetre(null);
    const ouvrir = (valeurs) => setFenetre({ ...valeurs, cle: Date.now() });

    const donner = async (batimentId, item) => {
        const batiment = parId[batimentId];
        if (!batiment || occupe) return;
        setOccupe(true);
        try {
            enregistrer(await definirReceptions(batimentId, [...(batiment.receptions ?? []).map((r) => r.item), item]));
            toast(`${labelItem(catalogue, item)} : donné à « ${batiment.nom} »`);
        } catch (error) {
            alerteErreur("Item non donné", error);
        } finally {
            setOccupe(false);
        }
    };

    const declarer = ({ type = null, item = null } = {}) => ouvrir({ genre: "batiment", type, item });
    const ouvrirBatiment = (batiment) => ouvrir({ genre: "batiment", batiment });
    const suivre = ({ genre, type, item, batiment_id }) => {
        if (genre === "declarer") declarer({ type, item });
        else if (genre === "donner") donner(batiment_id, item);
        else if (parId[batiment_id]) ouvrirBatiment(parId[batiment_id]);
    };

    const fenetres = !peutModifier || !fenetre ? null : fenetre.genre === "batiment" ? (
        <BatimentFenetre
            key={fenetre.cle}
            batiment={fenetre.batiment ?? null}
            typeInitial={fenetre.type}
            itemInitial={fenetre.item}
            villeId={villeId}
            donnees={donnees}
            catalogue={catalogue}
            onFermer={fermer}
            onEnregistre={(score, message) => { enregistrer(score); fermer(); toast(message); }}
        />
    ) : (
        <ConnexionFormModal
            key={fenetre.cle}
            ouverte
            connexion={fenetre.connexion ?? null}
            villeId={villeId}
            villeTitre={donnees.ville?.title ?? ville.title}
            catalogue={catalogue}
            onFermer={fermer}
            onEnregistre={(score) => { enregistrer(score); fermer(); }}
        />
    );

    return {
        donnees, catalogue, erreur, libres, parId, peutModifier, occupe, fenetres,
        enregistrer, declarer, donner, suivre, ouvrirBatiment,
        ouvrirConnexion: (connexion = null) => ouvrir({ genre: "connexion", connexion }),
    };
}
