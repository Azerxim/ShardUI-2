import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import TitleH2 from "@/components/ui/TitleH2";
import EtatVide from "@/components/ui/EtatVide";
import BatimentFormModal from "@/components/scoreRp/BatimentFormModal";
import { ItemsModal, SourcesModal } from "@/components/scoreRp/ChaineModals";
import ConnexionFormModal from "@/components/scoreRp/ConnexionFormModal";
import ConnexionsListe from "@/components/scoreRp/ConnexionsListe";
import { actionConnexion, getScoreCatalogue, getScoreVille, supprimerBatiment, supprimerConnexion } from "@/services/api";
import { CATEGORIE_ICONES, ORDRE_CATEGORIES, UNITES, iconeBatiment, nombreScore, pointsListe } from "@/config/scoreRp";
import { alerteErreur } from "@/utils/alerteErreur";

// ===== Bâtiments et score RP d'une ville =====
// Score de la ville (UC, UM retenues sous le plafond de 75 % des UC, UR par religion) et bâtiments déclarés, rangés par
// catégorie (Shard-API score_rp). Tout le monde voit les bâtiments et le score d'une ville visible ; les chaînes
// (sources, items donnés, places libres, bonus inutilisés, règles enfreintes) sont réservées aux membres de la
// civilisation. Les dirigeants et les modérateurs RP déclarent, modifient et suppriment, choisissent les sources et
// répartissent les items : tout compte aussitôt, sans validation.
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
            {liste.map(({ unite, valeur }) => (
                <span key={unite} className="badge badge-sm badge-soft badge-primary tabular-nums font-semibold">+{nombreScore(valeur)} {unite}</span>
            ))}
        </span>
    );
}

const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

function Chaine({ batiment, parId, catalogue }) {
    const lignes = [];
    const nom = (id) => parId[id]?.nom ?? "bâtiment retiré";
    // « 2 × Mine » quand une même source alimente plusieurs fois le même bâtiment (ou l'inverse)
    const groupes = (noms) => Object.entries(noms.reduce((compte, n) => ({ ...compte, [n]: (compte[n] ?? 0) + 1 }), {}))
        .map(([n, fois]) => `${fois > 1 ? `${fois} × ` : ""}${n}`).join(", ");
    if (batiment.categorie === "source" && batiment.places !== undefined) {
        const utilisateurs = Object.values(parId).flatMap((b) => (b.sources ?? []).filter((s) => s === batiment.id).map(() => b.nom));
        const cedees = batiment.places_cedees ? ` · ${pluriel(batiment.places_cedees, "place cédée", "places cédées")}` : "";
        lignes.push(`${utilisateurs.length ? `Alimente ${groupes(utilisateurs)} · ` : ""}${batiment.places_libres} place${batiment.places_libres > 1 ? "s" : ""} libre${batiment.places_libres > 1 ? "s" : ""} sur ${batiment.places}${cedees}`);
    }
    if (batiment.categorie === "bonus") {
        const sources = batiment.sources ?? [];
        const achetees = batiment.sources_achetees ?? 0;
        const total = sources.length + achetees;
        const morceaux = [sources.length ? groupes(sources.map(nom)) : null, achetees ? pluriel(achetees, "place achetée", "places achetées") : null].filter(Boolean);
        lignes.push(total ? `Sources : ${morceaux.join(", ")} (${total}/${catalogue.batiments.find((t) => t.type === batiment.type)?.sources_max ?? catalogue.constantes.items_bruts_max_par_bonus})` : "Aucune source : ne produit rien");
    }
    if (batiment.items) {
        const item = catalogue.items_finis.find((i) => i.item === batiment.item);
        const donnes = batiment.items.map((i) => `${i.nombre > 1 ? `${i.nombre} × ` : ""}${nom(i.receveur_id)}`);
        const reste = batiment.bonus_inutilises ? `${batiment.bonus_inutilises} bonus inutilisé${batiment.bonus_inutilises > 1 ? "s" : ""}` : null;
        const cedes = batiment.bonus_cedes ? `${batiment.bonus_cedes} bonus cédé${batiment.bonus_cedes > 1 ? "s" : ""}` : null;
        if (donnes.length || reste || cedes) lignes.push([donnes.length ? `${item?.label ?? "Items"} → ${donnes.join(", ")}` : null, cedes, reste].filter(Boolean).join(" · "));
    }
    if (batiment.items_recus) {
        const achetes = batiment.items_achetes ? ` (dont ${batiment.items_achetes} acheté${batiment.items_achetes > 1 ? "s" : ""})` : "";
        lignes.push(`${batiment.items_recus} item${batiment.items_recus > 1 ? "s" : ""} reçu${batiment.items_recus > 1 ? "s" : ""} sur ${catalogue.constantes.items_finis_max_par_batiment}${achetes}`);
        // Connexion coupée depuis peu : l'entrepôt de la ville garde encore ces items
        if (batiment.items_gardes) lignes.push(`${batiment.items_gardes} item${batiment.items_gardes > 1 ? "s" : ""} gardé${batiment.items_gardes > 1 ? "s" : ""} par l'entrepôt malgré la coupure`);
    }
    if (!lignes.length && !batiment.anomalies) return null;
    return (
        <div className="flex flex-col text-xs opacity-80 pl-7">
            {lignes.map((ligne) => <span key={ligne}>{ligne}</span>)}
            {(batiment.anomalies ?? []).map((message) => (
                <span key={message} className="text-error flex items-center gap-1"><FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" />{message}</span>
            ))}
        </div>
    );
}

function LigneBatiment({ batiment, parId, catalogue, details, peutModifier, actions }) {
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
                    {batiment.occupe ? <span className="badge badge-sm badge-warning ml-2" title="Ne rapporte plus que la moitié de ses points ; ses items ne valent que +1">Occupé{batiment.occupe_par ? ` par ${batiment.occupe_par.title}` : ""}</span> : null}
                    {type?.effet && !pointsListe(batiment.points).length ? <span className="block text-xs opacity-60">{type.effet}</span> : null}
                </span>
                <Points batiment={batiment} />
                {peutModifier ? (
                    <div className="dropdown dropdown-end shrink-0">
                        <button type="button" tabIndex={0} className="btn btn-xs btn-ghost btn-square" aria-label={`Actions pour ${batiment.nom}`}>
                            <FontAwesomeIcon icon="fa-solid fa-ellipsis-vertical" />
                        </button>
                        <ul tabIndex={0} className="dropdown-content menu bg-base-100 rounded-box z-10 w-48 p-2 shadow">
                            {batiment.categorie === "bonus" ? <li><button type="button" onClick={() => actions.sources(batiment)}><FontAwesomeIcon icon="fa-solid fa-link" />Sources</button></li> : null}
                            {batiment.items ? <li><button type="button" onClick={() => actions.items(batiment)}><FontAwesomeIcon icon="fa-solid fa-share-nodes" />Répartir les items</button></li> : null}
                            <li><button type="button" onClick={() => actions.modifier(batiment)}><FontAwesomeIcon icon="fa-solid fa-pen" />Modifier</button></li>
                            <li><button type="button" className="text-error" onClick={() => actions.supprimer(batiment)}><FontAwesomeIcon icon="fa-solid fa-trash" />Supprimer</button></li>
                        </ul>
                    </div>
                ) : null}
            </div>
            {details ? <Chaine batiment={batiment} parId={parId} catalogue={catalogue} /> : null}
        </li>
    );
}

// onChange : appelé après chaque modification (la population et les religions de la ville en découlent)
export default function BatimentsSection({ ville, onChange = () => { } }) {
    const [donnees, setDonnees] = useState(null);
    const [catalogue, setCatalogue] = useState(null);
    const [erreur, setErreur] = useState(false);
    // { mode: "creer" | "modifier" | "sources" | "items", batiment, cle }
    const [modale, setModale] = useState(null);

    useEffect(() => {
        let actif = true;
        Promise.all([getScoreVille(ville.id), getScoreCatalogue()])
            .then(([score, regles]) => { if (actif) { setDonnees(score); setCatalogue(regles); } })
            .catch(() => { if (actif) setErreur(true); });
        return () => { actif = false; };
    }, [ville.id]);

    const tous = useMemo(() => [...(donnees?.batiments ?? []), ...(donnees?.autres_batiments ?? [])], [donnees]);
    const parId = useMemo(() => Object.fromEntries(tous.map((b) => [b.id, b])), [tous]);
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
            text: "Ses chaînes disparaissent avec lui : les sources qu'il utilisait sont libérées, les items qu'il donnait ou recevait sont perdus.",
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
            text: proposition ? "L'autre civilisation n'aura plus à y répondre." : "Les villes ne sont plus reliées : leurs points ne s'additionnent plus et les chaînes entre elles s'arrêtent.",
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
        sources: (batiment) => ouvrir("sources", batiment),
        items: (batiment) => ouvrir("items", batiment),
        supprimer,
    };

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

                    {categories.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-chess-rook"
                            texte="Aucun bâtiment n'est déclaré dans cette ville."
                            aide={peutModifier
                                ? "Déclarez logements, casernes, lieux de culte, et les chaînes qui les renforcent : le score de la ville se calcule aussitôt."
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
                                    <LigneBatiment key={batiment.id} batiment={batiment} parId={parId} catalogue={catalogue} details={donnees.details} peutModifier={peutModifier} actions={actions} />
                                ))}
                            </ul>
                        </div>
                    ))}

                    <ConnexionsListe connexions={donnees.connexions ?? []} peutModifier={peutModifier} actions={actionsConnexions} />

                    {donnees.details && (donnees.inventaire?.bonus_inutilises.length || donnees.inventaire?.places_libres.length) ? (
                        <p className="text-sm opacity-80 flex items-start gap-2">
                            <FontAwesomeIcon icon="fa-solid fa-box-open" className="mt-0.5" />
                            <span>
                                À céder : {[
                                    ...donnees.inventaire.places_libres.map((p) => `${p.nombre} place${p.nombre > 1 ? "s" : ""} de ${parId[p.source_id]?.nom}`),
                                    ...donnees.inventaire.bonus_inutilises.map((p) => `${p.nombre} ${(catalogue.items_finis.find((i) => i.item === p.item)?.label ?? p.item).toLowerCase()} de ${parId[p.producteur_id]?.nom}`),
                                ].join(", ")}.{" "}
                                <a href={`/civilisation/${donnees.ville.civilisation_id}#commerce`} className="link">Céder à une civilisation voisine</a>
                            </span>
                        </p>
                    ) : null}
                </>
            )}

            {/* Fenêtres montées à l'ouverture seulement, avec une clé par ouverture : elles repartent du bâtiment choisi */}
            {peutModifier && catalogue && (modale?.mode === "creer" || modale?.mode === "modifier") ? (
                <BatimentFormModal
                    key={modale.cle}
                    ouverte
                    batiment={modale.mode === "modifier" ? modale.batiment : null}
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
            {peutModifier && catalogue && modale?.mode === "sources" && parId[modale.batiment.id] ? (
                <SourcesModal
                    key={modale.cle}
                    ouverte
                    bonus={parId[modale.batiment.id]}
                    tous={tous}
                    villeId={ville.id}
                    catalogue={catalogue}
                    onFermer={() => setModale(null)}
                    onEnregistre={enregistre}
                />
            ) : null}
            {peutModifier && catalogue && modale?.mode === "items" && parId[modale.batiment.id] ? (
                <ItemsModal
                    key={modale.cle}
                    ouverte
                    producteur={parId[modale.batiment.id]}
                    tous={tous}
                    villeId={ville.id}
                    catalogue={catalogue}
                    onFermer={() => setModale(null)}
                    onEnregistre={enregistre}
                />
            ) : null}
        </section>
    );
}
