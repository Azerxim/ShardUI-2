import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

// ===== Connexions d'une ville =====
// Routes et liaisons maritimes vers d'autres villes (lot 6 du score RP). Chaque ligne dit vers où, sa longueur, ses
// relais ou ses bateaux, et son état : proposée (en attente de l'autre civilisation), ouverte, coupée (et par qui),
// occupée. Une connexion qui enfreint une règle « ne relie pas » et la règle s'affiche pour les membres. Les actions
// (accepter, refuser, modifier, couper, rouvrir, supprimer) viennent de BatimentsSection.

const STATUTS = {
    proposee: { texte: "En attente", classe: "badge-info" },
    ouverte: { texte: "Ouverte", classe: "badge-success" },
    coupee: { texte: "Coupée", classe: "badge-neutral" },
    occupee: { texte: "Occupée", classe: "badge-warning" },
};

function details(c) {
    const morceaux = [`${c.longueur ?? "?"} blocs`];
    if (c.type === "route") {
        if (c.relais) morceaux.push(`${c.relais} relais`);
        if (c.caravanier) morceaux.push("caravanier");
    } else {
        const bateaux = [c.bateau_ici ? "ici" : null, c.bateau_la ? "en face" : null].filter(Boolean);
        morceaux.push(bateaux.length === 2 ? "bateaux dans les deux ports" : `bateau ${bateaux[0] ?? "manquant"}`);
    }
    morceaux.push(c.entre_civilisations ? commerce(c) : "points partagés");
    return morceaux.join(" · ");
}

// Liaison commerciale (lot 7) : une route avec caravanier dans les deux sens, une liaison maritime dans le sens de ses
// bateaux (le bateau d'un port envoie)
function commerce(c) {
    if (c.type === "route") return c.caravanier ? "commerce dans les deux sens" : "pas de commerce sans caravanier";
    if (c.bateau_ici && c.bateau_la) return "commerce dans les deux sens";
    return c.bateau_ici ? "commerce : vous pouvez céder" : "commerce : vous pouvez recevoir";
}

const dateCourte = (iso) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function statut(c) {
    if (c.status === "proposee") {
        if (c.peut_accepter) return { texte: "À accepter", classe: "badge-info" };
        return { texte: c.propose_par_nous ? "Proposée" : "En attente", classe: "badge-info" };
    }
    if (c.status === "coupee") {
        // Ce qui passait par elle reste en alerte quelques jours RP (plus avec un entrepôt), puis est suspendu
        const maintenant = new Date();
        const alerte = c.alerte_jusqu_a && new Date(c.alerte_jusqu_a) > maintenant
            ? ` · alerte jusqu'au ${dateCourte(c.alerte_jusqu_a)}`
            : c.alerte_entrepot_jusqu_a && new Date(c.alerte_entrepot_jusqu_a) > maintenant
                ? ` · avec un entrepôt, alerte jusqu'au ${dateCourte(c.alerte_entrepot_jusqu_a)}` : "";
        return { texte: `${c.coupe_par_nous ? "Coupée par vous" : "Coupée"}${alerte}`, classe: "badge-neutral" };
    }
    return STATUTS[c.status] ?? { texte: c.status, classe: "badge-ghost" };
}

function LigneConnexion({ connexion: c, actions }) {
    const etat = statut(c);
    const lien = c.autre.id ? <a href={`/ville/${c.autre.id}`} className="link link-hover font-semibold">{c.autre.title}</a> : <span className="font-semibold">{c.autre.title}</span>;
    const menu = [
        c.peut_accepter ? { cle: "accepter", texte: "Accepter", icon: "fa-solid fa-check" } : null,
        c.peut_accepter ? { cle: "refuser", texte: "Refuser", icon: "fa-solid fa-xmark", danger: true } : null,
        c.peut_modifier && c.status !== "occupee" ? { cle: "modifier", texte: "Modifier", icon: "fa-solid fa-pen" } : null,
        c.peut_modifier && c.status === "ouverte" ? { cle: "couper", texte: "Couper", icon: "fa-solid fa-scissors" } : null,
        c.peut_rouvrir ? { cle: "rouvrir", texte: "Rouvrir", icon: "fa-solid fa-rotate-right" } : null,
        c.peut_modifier && c.status !== "occupee" && !c.peut_accepter
            ? { cle: "supprimer", texte: c.status === "proposee" ? "Retirer la proposition" : "Supprimer", icon: "fa-solid fa-trash", danger: true }
            : null,
    ].filter(Boolean);
    return (
        <li className="flex flex-col gap-1 ligne-fiche py-2" data-connexion={c.id}>
            <div className="flex items-center gap-2 min-w-0">
                <FontAwesomeIcon icon={c.type === "maritime" ? "fa-solid fa-anchor" : "fa-solid fa-route"} className="w-5 opacity-70 shrink-0" />
                <span className="flex-1 min-w-0">
                    <span className="opacity-70">{c.label}{c.nom ? ` « ${c.nom} »` : ""} vers </span>{lien}
                    {c.autre.civilisation && c.entre_civilisations ? <span className="text-sm opacity-70"> ({c.autre.civilisation.title})</span> : null}
                    <span className="block text-xs opacity-70">{details(c)}</span>
                </span>
                {!c.valide ? <span className="badge badge-sm badge-error badge-soft shrink-0">Ne relie pas</span> : null}
                <span className={`badge badge-sm badge-soft shrink-0 ${etat.classe}`}>{etat.texte}</span>
                {c.peut_accepter ? (
                    <span className="flex gap-1 shrink-0">
                        <button type="button" className="btn btn-xs btn-primary" onClick={() => actions.statut(c, "accepter")}>Accepter</button>
                        <button type="button" className="btn btn-xs btn-ghost" onClick={() => actions.statut(c, "refuser")}>Refuser</button>
                    </span>
                ) : menu.length ? (
                    <div className="dropdown dropdown-end shrink-0">
                        <button type="button" tabIndex={0} className="btn btn-xs btn-ghost btn-square" aria-label={`Actions pour la connexion vers ${c.autre.title}`}>
                            <FontAwesomeIcon icon="fa-solid fa-ellipsis-vertical" />
                        </button>
                        <ul tabIndex={0} className="dropdown-content menu bg-base-100 rounded-box z-10 w-52 p-2 shadow">
                            {menu.map((m) => (
                                <li key={m.cle}>
                                    <button type="button" className={m.danger ? "text-error" : ""} onClick={() => actions[m.cle === "modifier" || m.cle === "supprimer" ? m.cle : "statut"](c, m.cle)}>
                                        <FontAwesomeIcon icon={m.icon} />{m.texte}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}
            </div>
            {c.anomalie ? (
                <span className="text-xs text-error flex items-center gap-1 pl-7"><FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" />{c.anomalie}</span>
            ) : null}
        </li>
    );
}

export default function ConnexionsListe({ connexions, peutModifier, actions }) {
    if (!connexions.length && !peutModifier) return null;
    return (
        <div className="flex flex-col" id="connexions">
            <h3 className="flex items-center gap-2 font-semibold text-sm uppercase tracking-wide opacity-70 mt-1">
                <FontAwesomeIcon icon="fa-solid fa-route" />
                Connexions
                <span className="badge badge-sm badge-ghost">{connexions.length}</span>
                {peutModifier ? (
                    <button type="button" className="btn btn-xs btn-ghost ml-auto normal-case tracking-normal" onClick={actions.creer}>
                        <FontAwesomeIcon icon="fa-solid fa-plus" />Relier à une ville
                    </button>
                ) : null}
            </h3>
            {connexions.length ? (
                <ul className="flex flex-col">
                    {connexions.map((c) => <LigneConnexion key={c.id} connexion={c} actions={actions} />)}
                </ul>
            ) : (
                <p className="text-sm opacity-70 py-2">
                    Aucune route ni liaison maritime. Reliez cette ville aux autres villes de la civilisation pour additionner leurs points,
                    ou à une autre civilisation pour commercer.
                </p>
            )}
        </div>
    );
}
