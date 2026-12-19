import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import TitleH2 from "@/components/ui/TitleH2";
import Modale from "@/components/scoreRp/Modale";
import { getMonumentsCivilisation, proposerMonument } from "@/services/api";
import { UNITES, pointsTexte } from "@/config/scoreRp";
import { alerteErreur } from "@/utils/alerteErreur";

// ===== Monuments d'une civilisation (score RP, lot 9) =====
// Réservé aux dirigeants de la civilisation et aux modérateurs RP (pour les autres, la section ne s'affiche pas).
// La liste des monuments que l'on peut déclarer (une fois par civilisation chacun), et les propositions de nouveaux
// monuments : un modérateur RP les retient (le monument s'ajoute à la liste pour tout le monde) ou les refuse.

const STATUTS = {
    proposee: { label: "En attente", classe: "badge-warning" },
    retenu: { label: "Retenu", classe: "badge-success" },
    refuse: { label: "Refusé", classe: "badge-error" },
};

function ProposerModal({ ouverte, civilisationId, pointsMax, onFermer, onEnregistre }) {
    const [titre, setTitre] = useState("");
    const [description, setDescription] = useState("");
    const [points, setPoints] = useState({ UC: 0, UM: 0, UR: 0 });
    const [occupe, setOccupe] = useState(false);
    const total = Object.values(points).reduce((somme, n) => somme + (n || 0), 0);

    const enregistrer = async () => {
        setOccupe(true);
        try {
            onEnregistre(await proposerMonument({ civilisation_id: civilisationId, title: titre, description, points }));
        } catch (error) {
            alerteErreur("Proposition non envoyée", error);
        } finally {
            setOccupe(false);
        }
    };

    return (
        <Modale ouverte={ouverte} titre="Proposer un monument" onFermer={onFermer} onValider={enregistrer} valider="Proposer"
            occupe={occupe} desactive={!titre.trim() || !description.trim() || !total || total > pointsMax}>
            <p className="text-sm opacity-80">
                Un modérateur RP lira votre proposition. S'il la retient, peut-être avec d'autres points, le monument
                s'ajoute à la liste pour toutes les civilisations.
            </p>
            <label className="flex flex-col gap-1">
                <span className="font-semibold">Nom</span>
                <input className="input input-ghost bg-base-200 w-full" value={titre} maxLength={80} required
                    placeholder="Grand phare, arène impériale…" onChange={(e) => setTitre(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1">
                <span className="font-semibold">Ce qu'il est</span>
                <textarea className="textarea textarea-ghost bg-base-200 w-full" rows={3} value={description} maxLength={1000} required
                    placeholder="Sa taille, son rôle dans votre civilisation…" onChange={(e) => setDescription(e.target.value)} />
            </label>
            <fieldset className="flex flex-col gap-2">
                <legend className="font-semibold mb-1">Points</legend>
                <div className="grid grid-cols-3 gap-2">
                    {Object.keys(points).map((unite) => (
                        <label key={unite} className="flex flex-col gap-1 text-sm">
                            <span><FontAwesomeIcon icon={UNITES[unite].icon} className="mr-1 opacity-70" />{unite}</span>
                            <input type="number" min={0} max={pointsMax} className="input input-ghost bg-base-200 w-full" value={points[unite]}
                                aria-label={UNITES[unite].label}
                                onChange={(e) => setPoints((prev) => ({ ...prev, [unite]: Math.max(0, Number(e.target.value) || 0) }))} />
                        </label>
                    ))}
                </div>
                <p className={`text-sm ${total > pointsMax ? "text-error" : "opacity-70"}`}>{total} / {pointsMax} points au plus en tout</p>
            </fieldset>
        </Modale>
    );
}

export default function MonumentsSection({ civilisationId }) {
    const [donnees, setDonnees] = useState(null);
    const [modale, setModale] = useState(null);

    useEffect(() => {
        let actif = true;
        getMonumentsCivilisation(civilisationId)
            .then((data) => { if (actif) setDonnees(data); })
            .catch(() => { if (actif) setDonnees(null); });
        return () => { actif = false; };
    }, [civilisationId]);

    if (!donnees?.peut_proposer) return null;

    return (
        <section id="monuments" className="flex flex-col gap-3 w-full scroll-mt-24">
            <TitleH2 text="Monuments" icon="fas fa-crown" aide="monument" />
            <p className="text-sm opacity-80">
                Chaque monument se déclare une fois par civilisation, depuis la fiche d'une ville. Vous pouvez en proposer
                un nouveau.
            </p>
            <ul className="flex flex-col">
                {donnees.liste.map((m) => (
                    <li key={m.type} className="flex flex-wrap items-center gap-2 ligne-fiche py-2" data-monument={m.type}>
                        <FontAwesomeIcon icon="fa-solid fa-crown" className="opacity-70" />
                        <span className="font-semibold">{m.label}</span>
                        <span className="text-xs opacity-70">{pointsTexte(m.points)}</span>
                        {m.propose ? <span className="badge badge-sm badge-ghost">proposé par un joueur</span> : null}
                        {m.effet ? <span className="basis-full text-xs opacity-60">{m.effet}</span> : null}
                    </li>
                ))}
            </ul>
            <div>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setModale(Date.now())}>
                    <FontAwesomeIcon icon="fa-solid fa-lightbulb" />Proposer un monument
                </button>
            </div>
            {donnees.propositions.length ? (
                <div className="flex flex-col gap-1">
                    <h3 className="font-semibold">Vos propositions</h3>
                    <ul className="flex flex-col">
                        {donnees.propositions.map((p) => (
                            <li key={p.id} className="flex flex-col gap-1 ligne-fiche py-2" data-proposition={p.id}>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">{p.title}</span>
                                    <span className="text-xs opacity-70">{pointsTexte(p.points)}</span>
                                    <span className="flex-1" />
                                    <span className={`badge badge-sm badge-soft ${STATUTS[p.status]?.classe ?? ""}`}>{STATUTS[p.status]?.label ?? p.status}</span>
                                </div>
                                {p.motif ? <p className="text-xs opacity-80"><strong>Modération :</strong> {p.motif}</p> : null}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
            {modale ? (
                <ProposerModal key={modale} ouverte civilisationId={civilisationId} pointsMax={donnees.points_max}
                    onFermer={() => setModale(null)} onEnregistre={(data) => { setDonnees(data); setModale(null); }} />
            ) : null}
        </section>
    );
}
