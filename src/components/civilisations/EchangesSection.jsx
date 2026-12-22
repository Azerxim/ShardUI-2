import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import TitleH2 from "@/components/ui/TitleH2";
import Choix from "@/components/ui/Choix";
import Modale from "@/components/scoreRp/Modale";
import DynamicModal from "@/components/modals/DynamicModal";
import { commerceModal, commerceModalVille } from "@/config/modals/commerce";
import { getSessionUser } from "@/services/session";
import { requireLogin } from "@/utils/requireLogin";
import { showModal } from "@/utils/showModal";
import { placerSiege } from "@/utils/siegeCommerce";

// ===== Échanges, sur la fiche d'une civilisation =====
// Raccourcis vers les petites annonces (publier : ses dirigeants, si elle est publique), les contrats et la création d'un
// commerce, dont le siège est placé dans l'une de ses villes (choisie d'abord quand il y en a plusieurs).
export default function EchangesSection({ civilisation, villes, auth }) {
    const navigate = useNavigate();
    const publiques = villes.filter((v) => v.is_public !== false);
    const [choixVille, setChoixVille] = useState(null); // id de la ville, pendant le choix
    const [creation, setCreation] = useState(null); // { ville (null : sans siège), cle }
    const publier = auth && civilisation.is_public !== false;

    // La fenêtre du commerce est celle de la ville choisie : on l'ouvre une fois affichée
    useEffect(() => { if (creation) showModal(commerceModal, "add"); }, [creation]);

    const creerCommerce = () => requireLogin(() => {
        if (publiques.length > 1) setChoixVille(String((publiques.find((v) => v.is_capital) ?? publiques[0]).id));
        else setCreation({ ville: publiques[0] ?? null, cle: Date.now() });
    }, "créer un commerce");
    const commerceCree = async ({ commerce }) => {
        if (creation.ville) await placerSiege(commerce, creation.ville);
        navigate(`/commerce/${commerce.id}`);
    };

    return (
        <section id="echanges" className="flex flex-col gap-3 w-full scroll-mt-24">
            <TitleH2 text="Échanges" icon="fas fa-handshake" />
            <div className="flex flex-wrap gap-2">
                <a href={`/petites-annonces?${publier ? "publier" : "civilisation"}=${civilisation.id}`} className="btn btn-sm">
                    <FontAwesomeIcon icon="fa-solid fa-bullhorn" />{publier ? "Publier une annonce" : "Petites annonces"}
                </a>
                <button type="button" className="btn btn-sm" onClick={() => requireLogin(() => navigate("/contrats?proposer=1"), "proposer un contrat")}>
                    <FontAwesomeIcon icon="fa-solid fa-file-signature" />Proposer un contrat
                </button>
                <button type="button" className="btn btn-sm" onClick={creerCommerce}>
                    <FontAwesomeIcon icon="fa-solid fa-shop" />Créer un commerce
                </button>
            </div>
            {choixVille ? (
                <Modale ouverte titre="Dans quelle ville ?" valider="Continuer" onFermer={() => setChoixVille(null)}
                    onValider={() => { setCreation({ ville: publiques.find((v) => String(v.id) === choixVille), cle: Date.now() }); setChoixVille(null); }}>
                    <p className="text-sm opacity-80">Le siège du commerce y sera placé.</p>
                    <Choix label="Ville" options={publiques.map((v) => ({ value: String(v.id), label: v.title, detail: v.is_capital ? "Capitale" : null }))} value={choixVille} required onChange={setChoixVille} />
                </Modale>
            ) : null}
            {creation && getSessionUser() ? (
                <DynamicModal key={creation.cle} config={creation.ville ? commerceModalVille(creation.ville) : commerceModal} mode="add" onSubmit={commerceCree} />
            ) : null}
        </section>
    );
}
