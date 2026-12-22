import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import TitleH2 from "@/components/ui/TitleH2";
import EtatVide from "@/components/ui/EtatVide";
import Aide from "@/components/aide/Aide";
import Conseils from "@/components/scoreRp/Conseils";
import BatimentFormModal from "@/components/scoreRp/BatimentFormModal";
import { ChoixSourceModal, ProductionModal, ReceptionsModal } from "@/components/scoreRp/ProductionModals";
import ConnexionFormModal from "@/components/scoreRp/ConnexionFormModal";
import ConnexionsListe from "@/components/scoreRp/ConnexionsListe";
import { actionConnexion, getScoreCatalogue, getScoreVille, supprimerBatiment, supprimerConnexion } from "@/services/api";
import { CATEGORIE_ICONES, ORDRE_CATEGORIES, STATUTS_DEMANDE, UNITES, iconeBatiment, labelItem, nombreScore, pointsListe } from "@/config/scoreRp";
import { alerteErreur } from "@/utils/alerteErreur";

// ===== Bâtiments et score RP d'une ville =====
// Score de la ville (UC, UM retenues sous le plafond de 75 % des UC, UR par religion) et bâtiments déclarés, rangés par
// catégorie (Shard-API score_rp). Tout le monde voit les bâtiments et le score d'une ville visible ; la production
// (ce que chaque bâtiment produit et reçoit, son état, l'inventaire du réseau de villes, les alertes) est réservée aux
// membres de la civilisation. Les dirigeants et les modérateurs RP déclarent, modifient et suppriment, choisissent ce
// qu'un bâtiment à bonus produit et ce qu'un bâtiment reçoit : tout compte aussitôt, sans validation. Tout passe par
// l'inventaire : un bâtiment ne se relie plus à un autre.
// Sous les bâtiments, les connexions de la ville (routes, liaisons maritimes) : entre villes de la civilisation, elles
// additionnent les points ; vers une autre civilisation, elles sont proposées puis acceptées par ses dirigeants.

const CONFIRMATIONS = {
    refuser: { titre: "Refuser cette connexion ?", texte: "La proposition est retirée. L'autre civilisation en est prévenue.", bouton: "Refuser" },
    couper: { titre: "Couper cette connexion ?", texte: "Plus rien n'y passe : les villes ne partagent plus leurs points et aucun item ne circule. Vous seuls pourrez la rouvrir.", bouton: "Couper" },
};

function Compteur({ unite, valeur, detail, children }) {
    const info = UNITES[unite];
    return (
        <div className="flex flex-col gap-1 bg-base-200 rounded-2xl p-3 min-w-0" title={info.aide}>
            <span className="flex items-center gap-2 text-sm opacity-70">
                <FontAwesomeIcon icon={info.icon} />
                {info.label}
            </span>
            <span className="text-3xl font-bold tabular-nums">{nombreScore(valeur)} <span className="text-base font-normal opacity-60">{info.court}</span></span>
            {detail ? <span className="text-xs opacity-70">{detail}</span> : null}
            {children}
        </div>
    );
}

function Points({ batiment }) {
    if (!batiment.actif) return <span className="badge badge-sm badge-error badge-soft shrink-0">Ne compte pas</span>;
    const liste = pointsListe(batiment.points);
    if (!liste.length) return null;
    return (
        <span className="flex flex-wrap gap-1 shrink-0 justify-end">
            {liste.map(({ unite, valeur }) => valeur < 0 ? (
                // Une source ou un atelier : les habitants qui y travaillent
                <span key={unite} className="badge badge-sm badge-soft badge-neutral tabular-nums font-semibold" title="Les habitants qui y travaillent">
                    −{nombreScore(-valeur)} {unite}
                </span>
            ) : (
                <span key={unite} className="badge badge-sm badge-soft badge-primary tabular-nums font-semibold">+{nombreScore(valeur)} {unite}</span>
            ))}
        </span>
    );
}

function Statut({ statut }) {
    const info = STATUTS_DEMANDE[statut];
    if (!info || statut === "servie") return null;
    return <span className={`badge badge-xs badge-soft ${info.classe}`} title={info.aide}>{info.texte}</span>;
}

// « 2 × Armes, Pain »
const compteItems = (items, catalogue) => Object.entries(items.reduce((c, i) => ({ ...c, [i]: (c[i] ?? 0) + 1 }), {}))
    .map(([item, n]) => `${n > 1 ? `${n} × ` : ""}${labelItem(catalogue, item)}`).join(", ");

function Production({ batiment, catalogue }) {
    const lignes = [];
    if (batiment.production) {
        const produits = Object.entries(batiment.production).filter(([, n]) => n > 0);
        lignes.push(<span key="source">Produit {produits.length ? produits.map(([item, n]) => `${n} × ${labelItem(catalogue, item)}`).join(", ") : "rien"}</span>);
    }
    if (batiment.categorie === "bonus") {
        const choisies = (batiment.recettes ?? []).filter((r) => r.quantite > 0);
        lignes.push(choisies.length
            ? (
                <span key="bonus" className="flex flex-wrap items-center gap-1">
                    Produit {choisies.map((r) => `${r.produits} / ${r.quantite} × ${r.label}`).join(", ")} (au plus {batiment.production_max} en tout)
                    {[...new Set(choisies.map((r) => r.statut))].map((statut) => <Statut key={statut} statut={statut} />)}
                </span>
            )
            : <span key="bonus">Ne produit rien : choisissez ce qu'il produit ({(batiment.recettes ?? []).map((r) => r.label.toLowerCase()).join(", ")})</span>);
    } else if (batiment.item) {
        lignes.push(<span key="sans-source">Produit 1 × {labelItem(catalogue, batiment.item)} sans source</span>);
    }
    if (batiment.receptions !== undefined) {
        const recues = batiment.receptions;
        lignes.push(recues.length ? (
            <span key="recoit" className="flex flex-wrap items-center gap-1">
                Reçoit {compteItems(recues.map((r) => r.item), catalogue)} ({batiment.items_recus} / {batiment.emplacements})
                {[...new Set(recues.map((r) => r.statut))].map((statut) => <Statut key={statut} statut={statut} />)}
            </span>
        ) : <span key="recoit">Ne reçoit aucun item ({batiment.emplacements} emplacement{batiment.emplacements > 1 ? "s" : ""})</span>);
    }
    if (!lignes.length && !batiment.anomalies) return null;
    return (
        <div className="flex flex-col text-xs opacity-80 pl-7" data-production={batiment.id}>
            {lignes}
            {(batiment.anomalies ?? []).map((message) => (
                <span key={message} className="text-error flex items-center gap-1"><FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" />{message}</span>
            ))}
        </div>
    );
}

// Inventaire du réseau de la ville : ce que chaque item a pour origine (produit, acheté) et pour destination (pris par
// un bâtiment, cédé), et ce qui reste libre ; puis ce qui n'est pas servi
function Inventaire({ inventaire, alertes, civilisationId }) {
    const items = (inventaire?.items ?? []).filter((i) => i.produit || i.achete || i.pris || i.cede);
    const autres = (inventaire?.villes ?? []).length > 1 ? ` (réseau : ${inventaire.villes.map((v) => v.title).join(", ")})` : "";
    const ordre = { brut: 0, fini: 1, complexe: 2 };
    return (
        <div className="flex flex-col gap-2" id="inventaire">
            <h3 className="flex items-center gap-2 font-semibold text-sm uppercase tracking-wide opacity-70 mt-1">
                <FontAwesomeIcon icon="fa-solid fa-boxes-stacked" />Inventaire{autres}
                <Aide terme="inventaire" />
            </h3>
            <p className="text-xs opacity-70">
                Ce que tout le réseau met en commun. <a href="/codex#production" className="link">Ce que produit chaque bâtiment</a>
            </p>
            {items.length === 0 ? (
                <p className="text-sm italic opacity-70">L'inventaire est vide : les sources et les bâtiments sans source le remplissent.</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="table table-sm">
                        <thead>
                            <tr><th>Item</th><th className="text-right">Produit</th><th className="text-right">Acheté</th><th className="text-right">Pris</th><th className="text-right">Cédé</th><th className="text-right">Libre</th></tr>
                        </thead>
                        <tbody>
                            {[...items].sort((a, b) => ordre[a.etage] - ordre[b.etage] || a.label.localeCompare(b.label, "fr")).map((i) => (
                                <tr key={i.item} data-item={i.item}>
                                    <td>{i.label}</td>
                                    {["produit", "achete", "pris", "cede", "libre"].map((cle) => (
                                        <td key={cle} className={`text-right tabular-nums ${cle === "libre" && i.libre ? "font-semibold" : ""} ${!i[cle] ? "opacity-40" : ""}`}>{i[cle]}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {alertes?.length ? (
                <ul className="flex flex-col gap-1 text-sm" aria-label="Alertes">
                    {alertes.map((a, index) => (
                        <li key={`${a.genre}-${a.batiment_id}-${a.item}-${index}`} className="flex flex-wrap items-center gap-2">
                            <FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" className={a.statut === "alerte" || a.statut === "partielle" ? "text-warning" : "text-error"} />
                            <span><b>{a.nom}</b> : {a.genre === "production" ? "produit" : "reçoit"} {a.label.toLowerCase()}</span>
                            <Statut statut={a.statut} />
                        </li>
                    ))}
                </ul>
            ) : null}
            {items.some((i) => i.libre > 0) ? (
                <p className="text-sm opacity-80">
                    Les items libres peuvent se céder : <a href={`/civilisation/${civilisationId}#commerce`} className="link">commerce de la civilisation</a>.
                </p>
            ) : null}
        </div>
    );
}

function LigneBatiment({ batiment, catalogue, details, peutModifier, actions }) {
    const type = catalogue.batiments.find((t) => t.type === batiment.type);
    const infos = [
        batiment.label,
        batiment.religion?.title,
        batiment.animaux ? Object.entries(batiment.animaux).map(([e, n]) => `${n} ${catalogue.especes.find((x) => x.espece === e)?.label.toLowerCase() ?? e}`).join(", ") : null,
        batiment.interieur_remparts ? "dans les remparts" : null,
    ].filter(Boolean);
    return (
        <li className="flex flex-col gap-1 ligne-fiche py-2" data-batiment={batiment.id}>
            <div className="flex items-center gap-2 min-w-0">
                <FontAwesomeIcon icon={iconeBatiment(batiment.type, batiment.categorie)} className="w-5 opacity-70 shrink-0" />
                <span className="flex-1 min-w-0">
                    <span className="font-semibold break-words">{batiment.nom}</span>
                    <span className="text-sm opacity-70"> · {infos.join(" · ")}</span>
                    {batiment.commerce ? <span className="text-sm opacity-70"> · exploité par <a href={`/commerce/${batiment.commerce.id}#sources`} className="link link-hover">{batiment.commerce.title}</a></span> : null}
                    {batiment.occupe ? <span className="badge badge-sm badge-warning ml-2" title="Ne rapporte plus que la moitié de ses points ; ses items ne valent que la moitié">Occupé{batiment.occupe_par ? ` par ${batiment.occupe_par.title}` : ""}</span> : null}
                    {type?.effet && !pointsListe(batiment.points).length ? <span className="block text-xs opacity-60">{type.effet}</span> : null}
                </span>
                <Points batiment={batiment} />
                {peutModifier ? (
                    <div className="dropdown dropdown-end shrink-0">
                        <button type="button" tabIndex={0} className="btn btn-xs btn-ghost btn-square" aria-label={`Actions pour ${batiment.nom}`}>
                            <FontAwesomeIcon icon="fa-solid fa-ellipsis-vertical" />
                        </button>
                        <ul tabIndex={0} className="dropdown-content menu bg-base-100 rounded-box z-10 w-48 p-2 shadow">
                            {batiment.categorie === "bonus" ? <li><button type="button" onClick={() => actions.production(batiment)}><FontAwesomeIcon icon="fa-solid fa-industry" />Production</button></li> : null}
                            {batiment.categorie === "source" && (batiment.produits_possibles ?? []).length > 1 ? <li><button type="button" onClick={() => actions.choixSource(batiment)}><FontAwesomeIcon icon="fa-solid fa-wheat-awn" />Production</button></li> : null}
                            {batiment.receptions !== undefined ? <li><button type="button" onClick={() => actions.receptions(batiment)}><FontAwesomeIcon icon="fa-solid fa-box-open" />Items reçus</button></li> : null}
                            <li><button type="button" onClick={() => actions.modifier(batiment)}><FontAwesomeIcon icon="fa-solid fa-pen" />Modifier</button></li>
                            <li><button type="button" className="text-error" onClick={() => actions.supprimer(batiment)}><FontAwesomeIcon icon="fa-solid fa-trash" />Supprimer</button></li>
                        </ul>
                    </div>
                ) : null}
            </div>
            {details ? <Production batiment={batiment} catalogue={catalogue} /> : null}
        </li>
    );
}

// onChange : appelé après chaque modification (la population et les religions de la ville en découlent)
export default function BatimentsSection({ ville, onChange = () => { } }) {
    const [donnees, setDonnees] = useState(null);
    const [catalogue, setCatalogue] = useState(null);
    const [erreur, setErreur] = useState(false);
    // { mode: "creer" | "modifier" | "connexion" | "production" | "source" | "receptions", batiment, cle }
    const [modale, setModale] = useState(null);

    useEffect(() => {
        let actif = true;
        Promise.all([getScoreVille(ville.id), getScoreCatalogue()])
            .then(([score, regles]) => { if (actif) { setDonnees(score); setCatalogue(regles); } })
            .catch(() => { if (actif) setErreur(true); });
        return () => { actif = false; };
    }, [ville.id]);

    const parId = useMemo(() => Object.fromEntries((donnees?.batiments ?? []).map((b) => [b.id, b])), [donnees]);
    const categories = useMemo(() => ORDRE_CATEGORIES
        .map((categorie) => ({ categorie, batiments: (donnees?.batiments ?? []).filter((b) => b.categorie === categorie) }))
        .filter(({ batiments }) => batiments.length), [donnees]);

    if (erreur) return null;

    const enregistre = (score) => {
        setDonnees(score);
        setModale(null);
        onChange(score);
    };

    const supprimer = async (batiment) => {
        const reponse = await alerte({
            icon: "warning",
            title: `Supprimer « ${batiment.nom} » ?`,
            text: "Ce qu'il produisait quitte l'inventaire, et ce qu'il prenait y revient. Les bâtiments qui se servaient de ses items passent en manque.",
            showCancelButton: true,
            confirmButtonText: "Supprimer",
            cancelButtonText: "Annuler",
        });
        if (!reponse.isConfirmed) return;
        try {
            const score = await supprimerBatiment(batiment.id);
            setDonnees(score);
            onChange(score);
        } catch (error) {
            alerteErreur("Suppression impossible", error);
        }
    };

    const statutConnexion = async (connexion, action) => {
        const confirmation = CONFIRMATIONS[action];
        if (confirmation) {
            const reponse = await alerte({
                icon: "warning", title: confirmation.titre, text: confirmation.texte,
                showCancelButton: true, confirmButtonText: confirmation.bouton, cancelButtonText: "Annuler",
            });
            if (!reponse.isConfirmed) return;
        }
        try {
            const score = await actionConnexion(connexion.id, action, ville.id);
            setDonnees(score);
            onChange(score);
        } catch (error) {
            alerteErreur("Action impossible", error);
        }
    };

    const supprimerLien = async (connexion) => {
        const proposition = connexion.status === "proposee";
        const reponse = await alerte({
            icon: "warning",
            title: proposition ? "Retirer la proposition ?" : `Supprimer la connexion vers ${connexion.autre.title} ?`,
            text: proposition ? "L'autre civilisation n'aura plus à y répondre." : "Les villes ne sont plus reliées : leurs points ne s'additionnent plus et leurs inventaires se séparent.",
            showCancelButton: true,
            confirmButtonText: proposition ? "Retirer" : "Supprimer",
            cancelButtonText: "Annuler",
        });
        if (!reponse.isConfirmed) return;
        try {
            const score = await supprimerConnexion(connexion.id, ville.id);
            setDonnees(score);
            onChange(score);
        } catch (error) {
            alerteErreur("Suppression impossible", error);
        }
    };

    const ouvrir = (mode, batiment = null) => setModale({ mode, batiment, cle: Date.now() });
    const actionsConnexions = {
        creer: () => ouvrir("connexion"),
        modifier: (connexion) => ouvrir("connexion", connexion),
        supprimer: supprimerLien,
        statut: statutConnexion,
    };
    const actions = {
        modifier: (batiment) => ouvrir("modifier", batiment),
        production: (batiment) => ouvrir("production", batiment),
        choixSource: (batiment) => ouvrir("source", batiment),
        receptions: (batiment) => ouvrir("receptions", batiment),
        supprimer,
    };

    const suivreConseil = ({ genre, type, batiment_id }) => (genre === "declarer" ? setModale({ mode: "creer", batiment: null, type, cle: Date.now() }) : ouvrir(genre, parId[batiment_id]));

    const peutModifier = Boolean(donnees?.peut_modifier);
    const fonctions = [
        { id: 1, title: "Déclarer", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: peutModifier, tooltip: { text: "Déclarer un bâtiment", position: "left" }, function: () => ouvrir("creer") },
        { id: 2, title: "Relier", icon: "fas fa-route", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: peutModifier, tooltip: { text: "Relier à une autre ville", position: "left" }, function: () => ouvrir("connexion") },
    ];

    const score = donnees?.score;
    const groupe = donnees?.groupe;
    const plafonne = score && score.UM_retenues < score.UM;
    const relie = (groupe?.villes ?? []).length > 1;
    const remparts = (donnees?.batiments ?? []).some((b) => b.type === "remparts" && b.actif);

    return (
        <section id="batiments" className="flex flex-col gap-3 w-full scroll-mt-24">
            <TitleH2 text="Bâtiments et score" icon="fas fa-chess-rook" fonctions={fonctions} aide="score_rp" />
            {!donnees || !catalogue ? (
                <div className="flex justify-center py-6 w-full"><span className="loading loading-spinner"></span></div>
            ) : (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <Compteur unite="UC" valeur={score.UC} detail="habitants" />
                        <Compteur
                            unite="UM"
                            valeur={score.UM_retenues}
                            detail={plafonne ? `${nombreScore(score.UM)} déclarées, plafonnées à 75 % des UC${relie ? " des villes reliées" : ""}` : "soldats"}
                        />
                        <Compteur unite="UR" valeur={score.UR_total}>
                            {score.religions.length ? (
                                <span className="flex flex-wrap gap-1">
                                    {score.religions.map(({ religion, UR }) => (
                                        <a key={religion.id} href={`/religion/${religion.id}`} className="badge badge-sm badge-ghost hover:badge-neutral">{religion.title} · {nombreScore(UR)}</a>
                                    ))}
                                </span>
                            ) : <span className="text-xs opacity-70">aucune religion</span>}
                        </Compteur>
                    </div>

                    {relie ? (
                        <p className="text-sm opacity-80 flex items-start gap-2">
                            <FontAwesomeIcon icon="fa-solid fa-route" className="mt-0.5" />
                            <span>
                                Reliée à {groupe.villes.filter((v) => v.id !== ville.id).map((v) => v.title).join(", ")} : leurs points s'additionnent
                                ({nombreScore(groupe.total.UC)} UC, {nombreScore(groupe.UM_retenues)} UM, {nombreScore(groupe.total.UR_total)} UR en tout).
                            </span>
                        </p>
                    ) : null}

                    <Conseils conseils={donnees.conseils} onAction={peutModifier ? suivreConseil : null} />

                    {categories.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-chess-rook"
                            texte="Aucun bâtiment n'est déclaré dans cette ville."
                            aide={peutModifier
                                ? "Déclarez logements, casernes, lieux de culte, et les sources et ateliers qui les renforcent : le score de la ville se calcule aussitôt."
                                : "Les dirigeants de la civilisation déclarent ses bâtiments ; le score de la ville en découle."}
                            action={peutModifier ? { label: "Déclarer un bâtiment", icon: "fa-solid fa-plus", onClick: () => ouvrir("creer") } : null}
                        />
                    ) : categories.map(({ categorie, batiments }) => (
                        <div key={categorie} className="flex flex-col">
                            <h3 className="flex items-center gap-2 font-semibold text-sm uppercase tracking-wide opacity-70 mt-1">
                                <FontAwesomeIcon icon={CATEGORIE_ICONES[categorie]} />
                                {catalogue.categories[categorie]}
                                <span className="badge badge-sm badge-ghost">{batiments.length}</span>
                            </h3>
                            <ul className="flex flex-col">
                                {batiments.map((batiment) => (
                                    <LigneBatiment key={batiment.id} batiment={batiment} catalogue={catalogue} details={donnees.details} peutModifier={peutModifier} actions={actions} />
                                ))}
                            </ul>
                        </div>
                    ))}

                    <ConnexionsListe connexions={donnees.connexions ?? []} peutModifier={peutModifier} actions={actionsConnexions} />

                    {donnees.details && donnees.inventaire ? (
                        <Inventaire inventaire={donnees.inventaire} alertes={donnees.alertes} civilisationId={donnees.ville.civilisation_id} />
                    ) : null}
                </>
            )}

            {/* Fenêtres montées à l'ouverture seulement, avec une clé par ouverture : elles repartent du bâtiment choisi */}
            {peutModifier && catalogue && (modale?.mode === "creer" || modale?.mode === "modifier") ? (
                <BatimentFormModal
                    key={modale.cle}
                    ouverte
                    batiment={modale.mode === "modifier" ? modale.batiment : null}
                    typeInitial={modale.type}
                    villeId={ville.id}
                    catalogue={catalogue}
                    remparts={remparts}
                    onFermer={() => setModale(null)}
                    onEnregistre={enregistre}
                />
            ) : null}
            {peutModifier && catalogue && modale?.mode === "connexion" ? (
                <ConnexionFormModal
                    key={modale.cle}
                    ouverte
                    connexion={modale.batiment}
                    villeId={ville.id}
                    villeTitre={donnees?.ville?.title ?? ville.title}
                    catalogue={catalogue}
                    onFermer={() => setModale(null)}
                    onEnregistre={enregistre}
                />
            ) : null}
            {peutModifier && catalogue && modale?.mode === "production" && parId[modale.batiment.id] ? (
                <ProductionModal key={modale.cle} ouverte batiment={parId[modale.batiment.id]} inventaire={donnees?.inventaire} catalogue={catalogue}
                    onFermer={() => setModale(null)} onEnregistre={enregistre} />
            ) : null}
            {peutModifier && catalogue && modale?.mode === "source" && parId[modale.batiment.id] ? (
                <ChoixSourceModal key={modale.cle} ouverte batiment={parId[modale.batiment.id]} catalogue={catalogue}
                    onFermer={() => setModale(null)} onEnregistre={enregistre} />
            ) : null}
            {peutModifier && catalogue && modale?.mode === "receptions" && parId[modale.batiment.id] ? (
                <ReceptionsModal key={modale.cle} ouverte batiment={parId[modale.batiment.id]} inventaire={donnees?.inventaire} catalogue={catalogue}
                    onFermer={() => setModale(null)} onEnregistre={enregistre} />
            ) : null}
        </section>
    );
}
