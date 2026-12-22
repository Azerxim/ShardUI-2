import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import TitleH2 from "@/components/ui/TitleH2";
import { getSourcesCommerce, retirerSourceCommerce } from "@/services/api";
import { iconeBatiment } from "@/config/scoreRp";
import { alerte } from "@/utils/alerte";
import { alerteErreur } from "@/utils/alerteErreur";

// ===== Sources qu'exploite un commerce =====
// Mines, champs, pâturages… que les dirigeants d'une civilisation ont confiés à ce commerce en les déclarant
// (BatimentFormModal). Ce qu'elles produisent n'est montré qu'aux membres du commerce ou de la civilisation ; les
// dirigeants du commerce peuvent s'en retirer. Rien n'est affiché tant qu'aucune source n'est liée.
export default function SourcesSection({ commerceId }) {
    const [donnees, setDonnees] = useState(null);

    useEffect(() => {
        let annule = false;
        getSourcesCommerce(commerceId)
            .then((data) => { if (!annule) setDonnees(data); })
            .catch((error) => console.error("Error fetching sources:", error));
        return () => { annule = true; };
    }, [commerceId]);

    // Lien direct (#sources) : la section arrive après la page
    const chargee = Boolean(donnees?.sources?.length);
    useEffect(() => {
        if (chargee && window.location.hash === "#sources") document.getElementById("sources")?.scrollIntoView({ block: "start" });
    }, [chargee]);

    if (!chargee) return null;

    const retirer = async (source) => {
        const reponse = await alerte({
            icon: "warning",
            title: `Ne plus exploiter « ${source.nom} » ?`,
            text: "La source reste à sa ville, dont la civilisation est prévenue. Ses dirigeants pourront vous la confier de nouveau.",
            showCancelButton: true,
            confirmButtonText: "Ne plus exploiter",
            cancelButtonText: "Annuler",
        });
        if (!reponse.isConfirmed) return;
        try {
            setDonnees(await retirerSourceCommerce(source.id));
        } catch (error) {
            alerteErreur("Retrait impossible", error);
        }
    };

    return (
        <section id="sources" className="flex flex-col gap-2 w-full scroll-mt-24">
            <TitleH2 text="Sources exploitées" icon="fas fa-industry" />
            <ul className="flex flex-col w-full">
                {donnees.sources.map((source) => (
                    <li key={source.id} data-source={source.id} className="flex flex-wrap items-center gap-3 ligne-fiche py-2">
                        <FontAwesomeIcon icon={iconeBatiment(source.type, source.categorie)} className="w-5 opacity-70 shrink-0" />
                        <span className="flex flex-col flex-1 min-w-0">
                            <span className="break-words">
                                <span className="font-semibold">{source.nom}</span>
                                {source.nom !== source.label ? <span className="text-sm opacity-70"> · {source.label}</span> : null}
                                {source.occupe ? <span className="badge badge-sm badge-warning ml-2">Occupé</span> : null}
                            </span>
                            <span className="text-sm opacity-70 break-words">
                                {source.ville.visible ? <a href={`/ville/${source.ville.id}`} className="link link-hover">{source.ville.title}</a> : source.ville.title}
                                {source.civilisation ? ` · ${source.civilisation.title}` : ""}
                            </span>
                            {source.production ? (
                                <span className="text-sm opacity-70">
                                    Produit {source.production.length ? source.production.map((p) => `${p.nombre} × ${p.label}`).join(", ") : "rien"}
                                </span>
                            ) : null}
                        </span>
                        {donnees.peut_retirer ? (
                            <button type="button" className="btn btn-sm btn-ghost bg-base-200" aria-label={`Ne plus exploiter ${source.nom}`} onClick={() => retirer(source)}>Retirer</button>
                        ) : null}
                    </li>
                ))}
            </ul>
        </section>
    );
}
