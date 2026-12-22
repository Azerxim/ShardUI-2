import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";

import Navbar from "@/components/layout/Navbar";
import Skeleton from "@/components/ui/Skeleton";
import NotFoundPage from "@/pages/not-found/NotFoundPage";
import { getVilleById } from "@/services/api";

// /ville/:id : lien court vers la fiche d'une ville (commerce, occupations), qui renvoie vers
// /civilisation/:civ_id/ville/:id en gardant l'ancre (#inventaire, #batiments…)
export default function VilleRedirection() {
    const { id } = useParams();
    const [cible, setCible] = useState(undefined);

    useEffect(() => {
        getVilleById(id)
            .then((data) => setCible(data?.ville?.civilisation_id ? `/civilisation/${data.ville.civilisation_id}/ville/${data.ville.id}${window.location.hash}` : null))
            .catch(() => setCible(null));
    }, [id]);

    if (cible === undefined) {
        return (
            <>
                <Navbar active="civilisations" />
                <main className="container mx-auto p-4"><Skeleton /></main>
            </>
        );
    }
    return cible ? <Navigate to={cible} replace /> : <NotFoundPage />;
}
