import { useEffect, useState } from "react";

import TitleH2 from "@/components/ui/TitleH2";
import PersonnageChip from "@/components/personnages/PersonnageChip";
import { getPersonnalites } from "@/services/api";

const LIEUX = { civilisation: "cette civilisation", ville: "cette ville", quartier: "ce quartier" };

// Habitants célèbres d'un lieu (Shard-API crud_personnages.personnalites) : résidents qui tiennent un poste de
// gouvernement (le représentant d'abord), dirigent une maison noble ou portent un grade. Rien à saisir : la liste suit
// les postes, les maisons et les fiches des personnages.
export default function PersonnalitesSection({ type, id }) {
    const [fiches, setFiches] = useState([]);

    useEffect(() => {
        if (!id) return undefined;
        let annule = false;
        getPersonnalites(type, id)
            .then((list) => { if (!annule) setFiches(Array.isArray(list) ? list : []); })
            .catch((error) => console.error("Error fetching personnalites:", error));
        return () => { annule = true; };
    }, [type, id]);

    return (
        <>
            <TitleH2 text="Habitants célèbres" icon="fas fa-crown" aide="personnage" />
            {fiches.length === 0 ? (
                <i className="w-full">
                    Aucun habitant célèbre dans {LIEUX[type]} : un personnage qui y réside le devient en occupant un poste du
                    gouvernement, en dirigeant une maison noble ou en portant un grade.
                </i>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full" data-testid="personnalites">
                    {fiches.map((fiche) => (
                        <PersonnageChip
                            key={fiche.personnage.id}
                            fiche={fiche}
                            detail={fiche.distinctions.map((distinction) => distinction.title).join(" · ")}
                        />
                    ))}
                </div>
            )}
        </>
    );
}
