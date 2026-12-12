import { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import { GROUPES_SERVEUR, MODS_CLIENT } from "@/config/serveur";

// ===== Le serveur : mods et datapacks =====
// Onglet de la page /aides : chaque fonctionnalité du serveur, ce qu'elle change et comment s'en servir.
// Contenu : config/serveur.js. Chaque carte a pour ancre serveur-<id> (/aides#serveur-waystones).

// Texte sans accents ni majuscules, pour une recherche tolérante (« échoppe » trouve « echoppe »)
const plat = (texte) => texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const texteDe = (item) => plat([
    item.nom, item.source, item.resume,
    ...(item.etapes ?? []),
    ...(item.commandes ?? []).flatMap((c) => [c.commande, c.texte]),
].join(" "));

function Fonctionnalite({ item }) {
    return (
        <article id={`serveur-${item.id}`} className="flex flex-col gap-3 bg-base-200 rounded-3xl p-5 shadow-md scroll-mt-24 target:ring-2 target:ring-primary min-w-0">
            <div className="flex flex-col gap-1">
                <h4 className="flex items-center gap-3 font-bold text-lg">
                    <FontAwesomeIcon icon={item.icon} className="text-secondary shrink-0" fixedWidth />
                    <span className="break-words">{item.nom}</span>
                </h4>
                <div className="flex flex-wrap items-center gap-1">
                    <span className="badge badge-ghost badge-sm h-auto py-0.5 break-words">{item.source}</span>
                    <span className="badge badge-outline badge-sm">{item.type === "datapack" ? "Datapack" : "Mod"}</span>
                    {item.client === "requis" ? <span className="badge badge-warning badge-sm">À installer dans votre jeu</span> : null}
                    {item.client === "facultatif" ? <span className="badge badge-info badge-sm">Facultatif, dans votre jeu</span> : null}
                </div>
            </div>
            <p className="text-sm opacity-90">{item.resume}</p>
            {item.etapes?.length ? (
                <ol className="flex flex-col gap-2">
                    {item.etapes.map((etape, index) => (
                        <li key={etape} className="flex gap-3 text-sm">
                            <span className="flex items-center justify-center w-6 h-6 shrink-0 rounded-full bg-base-100 font-semibold text-xs">{index + 1}</span>
                            <span className="opacity-90">{etape}</span>
                        </li>
                    ))}
                </ol>
            ) : null}
            {item.commandes?.length ? (
                <dl className="flex flex-col gap-2">
                    {item.commandes.map((commande) => (
                        <div key={commande.commande} className="flex flex-col gap-1 bg-base-100 rounded-xl px-3 py-2">
                            <dt><code className="font-mono text-sm font-semibold break-all">{commande.commande}</code></dt>
                            <dd className="text-sm opacity-80">{commande.texte}</dd>
                        </div>
                    ))}
                </dl>
            ) : null}
            {item.lien ? (
                <a href={item.lien.href} className="link link-hover font-semibold text-sm mt-auto">
                    {item.lien.libelle}
                    <FontAwesomeIcon icon="fa-solid fa-angle-right" className="ml-1 text-xs" />
                </a>
            ) : null}
        </article>
    );
}

export default function FonctionnalitesServeur() {
    const [recherche, setRecherche] = useState("");
    const cle = plat(recherche.trim());

    const groupes = useMemo(() => GROUPES_SERVEUR
        .map((groupe) => ({ ...groupe, fonctionnalites: cle ? groupe.fonctionnalites.filter((item) => texteDe(item).includes(cle)) : groupe.fonctionnalites }))
        .filter((groupe) => groupe.fonctionnalites.length), [cle]);

    return (
        <div className="flex flex-col gap-6">
            <section id="serveur-a-installer" className="flex flex-col gap-3 bg-base-200 rounded-3xl p-5 shadow-md scroll-mt-24">
                <h3 className="flex items-center gap-3 font-bold text-lg">
                    <FontAwesomeIcon icon="fa-solid fa-download" className="text-secondary" />
                    À installer dans votre jeu
                </h3>
                <p className="text-sm opacity-80">
                    Le reste fonctionne sans rien installer. Ces mods Fabric s'ajoutent à votre propre jeu ; seul le premier est vraiment utile au RP.
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {MODS_CLIENT.map((mod) => (
                        <li key={mod.nom}>
                            <a href={`#serveur-${mod.ancre}`} className="flex flex-col gap-1 h-full bg-base-100 hover:bg-base-300 transition-colors rounded-xl px-3 py-2">
                                <span className="flex flex-wrap items-center gap-2 font-semibold">
                                    {mod.nom}
                                    {mod.requis ? <span className="badge badge-warning badge-sm">Conseillé</span> : <span className="badge badge-ghost badge-sm">Facultatif</span>}
                                </span>
                                <span className="text-sm opacity-80">{mod.texte}</span>
                            </a>
                        </li>
                    ))}
                </ul>
            </section>

            <label className="input input-bordered flex items-center gap-2 w-full sm:max-w-md">
                <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" className="opacity-60" />
                <input
                    type="search"
                    value={recherche}
                    onChange={(event) => setRecherche(event.target.value)}
                    placeholder="Chercher : tombe, waystone, vocal, cuivre…"
                    aria-label="Chercher une fonctionnalité du serveur"
                    className="grow min-w-0"
                />
            </label>

            {groupes.length ? groupes.map((groupe) => (
                <section key={groupe.id} id={`serveur-${groupe.id}`} aria-labelledby={`serveur-${groupe.id}-titre`} className="flex flex-col gap-3 scroll-mt-24">
                    <div className="flex flex-col gap-1 px-1">
                        <h3 id={`serveur-${groupe.id}-titre`} className="flex items-center gap-3 font-bold text-xl">
                            <FontAwesomeIcon icon={groupe.icon} className="text-primary" />
                            {groupe.titre}
                        </h3>
                        <p className="text-sm opacity-70">{groupe.texte}</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
                        {groupe.fonctionnalites.map((item) => <Fonctionnalite key={item.id} item={item} />)}
                    </div>
                </section>
            )) : (
                <p className="opacity-70 px-1" role="status">Aucune fonctionnalité ne correspond à « {recherche} ».</p>
            )}
        </div>
    );
}
