import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import TitleH2 from "@/components/ui/TitleH2";
import { getHistorique } from "@/services/api";
import { dateRp } from "@/config/chroniques";

// ===== Historique des modifications d'une fiche =====
// Auteur, date et champs changés (Shard-API crud_historique) : champs de la fiche, description, gouvernement (devise,
// hymne…) et tracés de la carte. Section repliée en bas de la fiche, ou
// affichée en entier dans l'onglet Historique des fiches à onglets (deplie) ; première page lue avec la fiche, puis par 20.
// Fiche privée : l'API refuse l'historique à qui n'en est pas membre (403) et la section disparaît.
// cle : change quand la fiche est modifiée sur la page, pour relire l'historique s'il est ouvert.

const ACTIONS = {
    modification: { label: "Fiche", icon: "fa-solid fa-pen" },
    description: { label: "Description", icon: "fa-solid fa-book" },
    gouvernement: { label: "Gouvernement", icon: "fa-solid fa-landmark" },
    frontieres: { label: "Carte", icon: "fa-solid fa-draw-polygon" },
    batiments: { label: "Bâtiments", icon: "fa-solid fa-chess-rook" },
};

const quand = (iso) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })} à ${date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
};

function Valeur({ format, valeur }) {
    if (valeur === null || valeur === undefined || valeur === "") return <i className="opacity-60">vide</i>;
    if (format === "date") return <span>{dateRp(String(valeur).slice(0, 10)) ?? valeur}</span>;
    if (format === "couleur") {
        return (
            <span className="inline-flex items-center gap-1">
                <span className="inline-block w-3 h-3 rounded-full border border-base-300" style={{ background: valeur }} />
                <span className="font-mono text-xs">{valeur}</span>
            </span>
        );
    }
    return <span className="break-words">{valeur}</span>;
}

function Champ({ champ }) {
    if (champ.format === "texte") {
        // Textes longs : seulement « modifié », les deux versions à la demande
        const action = !champ.avant ? "ajoutée" : !champ.apres ? "effacée" : "modifiée";
        return (
            <li className="flex flex-col gap-1">
                <details>
                    <summary className="cursor-pointer">
                        <span className="font-semibold">{champ.label}</span> {action}
                    </summary>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                        {[["Avant", champ.avant], ["Après", champ.apres]].map(([titre, texte]) => (
                            <div key={titre} className="flex flex-col gap-1 min-w-0">
                                <span className="text-xs uppercase opacity-60">{titre}</span>
                                <pre className="whitespace-pre-wrap break-words text-xs bg-base-100 rounded-xl p-2 max-h-60 overflow-auto font-sans">{texte || "—"}</pre>
                            </div>
                        ))}
                    </div>
                </details>
            </li>
        );
    }
    return (
        <li className="flex flex-row flex-wrap items-baseline gap-x-2">
            <span className="font-semibold">{champ.label}</span>
            <span className="line-through opacity-60"><Valeur format={champ.format} valeur={champ.avant} /></span>
            <FontAwesomeIcon icon="fa-solid fa-arrow-right" className="opacity-50 text-xs" />
            <Valeur format={champ.format} valeur={champ.apres} />
        </li>
    );
}

function Entree({ entree }) {
    const action = ACTIONS[entree.action] ?? ACTIONS.modification;
    const auteur = entree.auteur;
    return (
        <li className="flex flex-col gap-1 ligne-fiche" data-testid="historique-entree">
            <span className="flex flex-row flex-wrap items-center gap-2 text-sm">
                <span className="badge badge-sm badge-ghost gap-1">
                    <FontAwesomeIcon icon={action.icon} />
                    {action.label}
                </span>
                <span className="opacity-70">{quand(entree.date)}</span>
                <span className="opacity-70">·</span>
                {auteur?.id ? (
                    <a href={`/profil/${auteur.id}`} className="link link-hover">{auteur.nom || "Joueur"}</a>
                ) : (
                    <span className="opacity-70">{auteur?.nom || "Auteur inconnu"}</span>
                )}
            </span>
            <ul className="flex flex-col gap-1 pl-1 text-sm">
                {entree.champs.map((champ) => <Champ key={champ.champ} champ={champ} />)}
            </ul>
        </li>
    );
}

export default function HistoriqueSection({ type, id, cle = null, deplie = false }) {
    const [ouvert, setOuvert] = useState(false);
    const [entrees, setEntrees] = useState([]);
    const [suite, setSuite] = useState(false);
    const [etat, setEtat] = useState("chargement"); // chargement, pret, refuse, erreur
    // Section montrée seulement après la première réponse : rien n'apparaît puis disparaît pour une fiche privée
    const [lu, setLu] = useState(false);

    // Première page : avec la fiche, puis à chaque modification de la fiche sur la page
    useEffect(() => {
        if (!id) return undefined;
        // Relecture après une modification : l'historique affiché reste en place jusqu'à la réponse
        let annule = false;
        getHistorique(type, id)
            .then((data) => {
                if (annule) return;
                setEntrees(data.entrees ?? []);
                setSuite(Boolean(data.suite));
                setEtat("pret");
                setLu(true);
            })
            .catch((error) => {
                if (annule) return;
                setEtat(error.status === 403 ? "refuse" : "erreur");
                setLu(true);
            });
        return () => { annule = true; };
    }, [type, id, cle]);

    const plus = () => {
        setEtat("chargement");
        getHistorique(type, id, entrees.length)
            .then((data) => {
                setEntrees((avant) => [...avant, ...(data.entrees ?? [])]);
                setSuite(Boolean(data.suite));
                setEtat("pret");
            })
            .catch(() => setEtat("erreur"));
    };

    if (etat === "refuse" || !lu) return null;
    const derniere = entrees[0];

    const contenu = (
        <div className="flex flex-col gap-2 mt-2">
            {etat === "erreur" ? <i>L'historique n'a pas pu être chargé.</i> : null}
            {deplie && etat === "pret" && !derniere ? <i>Aucune modification enregistrée depuis la mise en place de l'historique.</i> : null}
            {entrees.length > 0 ? (
                <ul className="flex flex-col w-full">
                    {entrees.map((entree) => <Entree key={entree.id} entree={entree} />)}
                </ul>
            ) : null}
            {etat === "chargement" ? <span className="loading loading-dots loading-sm" /> : null}
            {suite && etat === "pret" ? (
                <button type="button" className="btn btn-sm btn-ghost bg-base-200 self-start" onClick={plus}>
                    Voir plus
                </button>
            ) : null}
        </div>
    );

    return (
        <>
            <TitleH2 text="Historique des modifications" icon="fas fa-clock-rotate-left" />
            {deplie ? contenu : (
                <details className="w-full" open={ouvert} onToggle={(event) => setOuvert(event.currentTarget.open)}>
                    <summary className="cursor-pointer select-none text-sm opacity-80 hover:opacity-100">
                        {ouvert
                            ? "Masquer l'historique"
                            : derniere
                                ? `Dernière modification le ${quand(derniere.date)}${derniere.auteur?.nom ? ` par ${derniere.auteur.nom}` : ""} : voir le détail`
                                : etat === "erreur" ? "L'historique n'a pas pu être chargé." : "Aucune modification enregistrée depuis la mise en place de l'historique."}
                    </summary>
                    {contenu}
                </details>
            )}
        </>
    );
}
