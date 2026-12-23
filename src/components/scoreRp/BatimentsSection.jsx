import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import TitleH2 from "@/components/ui/TitleH2";
import EtatVide from "@/components/ui/EtatVide";
import Conseils from "@/components/scoreRp/Conseils";
import ConnexionsListe from "@/components/scoreRp/ConnexionsListe";
import { CarteBatiment, GroupeLogements } from "@/components/scoreRp/CarteBatiment";
import { actionConnexion, supprimerConnexion } from "@/services/api";
import { CATEGORIE_ICONES, UNITES, labelItem, nombreScore } from "@/config/scoreRp";
import { grouperLogements } from "@/utils/scoreVille";
import { alerteErreur } from "@/utils/alerteErreur";
import { confirmer } from "@/utils/fenetres";

// ===== Bâtiments et score RP d'une ville =====
// Le score (UC, UM retenues sous le plafond de 75 % des UC, UR par religion), ce qu'il y a à régler, puis les bâtiments
// dans l'ordre de la chaîne : les sources remplissent l'inventaire, les ateliers le transforment, les bâtiments servis
// reçoivent les items et rapportent les points. Monuments et bâtiments spéciaux en dessous, puis les connexions.
// Tout le monde voit les bâtiments et le score d'une ville visible ; les cases (ce que chacun produit et reçoit) sont
// réservées aux membres de la civilisation. Les dirigeants et les modérateurs RP ouvrent un bâtiment d'un clic.
// ouvrages : useOuvrages ; misEnAvant : item dont l'onglet Inventaire a demandé les bâtiments (les autres pâlissent).

const CONFIRMATIONS = {
    refuser: { titre: "Refuser cette connexion ?", texte: "La proposition est retirée. L'autre civilisation en est prévenue.", valider: "Refuser" },
    couper: { titre: "Couper cette connexion ?", texte: "Plus rien n'y passe : les villes ne partagent plus leurs points et aucun item ne circule. Vous seuls pourrez la rouvrir.", valider: "Couper" },
};

const COLONNES = [
    { id: "sources", titre: "Sources", aide: "Remplissent l'inventaire", categories: ["source"], vide: "Aucune source : rien n'entre dans l'inventaire." },
    { id: "ateliers", titre: "Ateliers", aide: "Transforment ce qui s'y trouve", categories: ["bonus"], vide: "Aucun atelier." },
    { id: "servis", titre: "Bâtiments servis", aide: "Reçoivent les items et rapportent les points", categories: ["civil", "militaire", "religieux"], vide: "Aucun logement, bâtiment militaire ou religieux." },
];
const AUTRES = ["monument", "special", "connexion"];

function Compteur({ unite, titre, valeur, children }) {
    const info = UNITES[unite];
    return (
        <div title={info.aide}>
            <span className="flex items-center gap-2 text-sm opacity-80"><FontAwesomeIcon icon={info.icon} />{titre}</span>
            <span className="text-2xl sm:text-3xl font-bold tabular-nums leading-tight">{nombreScore(valeur)} <span className="text-base font-normal opacity-70">{info.court}</span></span>
            <span className="text-xs sm:text-sm opacity-80 break-words">{children}</span>
        </div>
    );
}

function Score({ score, groupe, relie }) {
    const plafonne = score.UM_retenues < score.UM;
    const part = groupe?.plafond_UM > 0 ? Math.min(100, (groupe.UM_retenues / groupe.plafond_UM) * 100) : 0;
    return (
        <div className="compteurs-ville">
            <Compteur unite="UC" titre="Habitants" valeur={score.UC}>1 UC par habitant</Compteur>
            <Compteur unite="UM" titre="Soldats" valeur={score.UM_retenues}>
                <progress className="progress progress-secondary w-full h-1.5 block my-1" value={part} max="100" aria-label="Part du plafond de soldats utilisée" />
                {plafonne
                    ? `${nombreScore(score.UM)} déclarées, plafonnées à 75 % des UC${relie ? " des villes reliées" : ""}`
                    : `Plafond : ${nombreScore(groupe?.plafond_UM ?? 0)}, soit 75 % des UC${relie ? " des villes reliées" : ""}`}
            </Compteur>
            <Compteur unite="UR" titre={score.religions.length > 1 ? "Religions" : "Religion"} valeur={score.UR_total}>
                {score.religions.length ? score.religions.map(({ religion, UR }, index) => (
                    <span key={religion.id}>{index ? ", " : ""}<a href={`/religion/${religion.id}`} className="link link-hover">{religion.title}</a> : {nombreScore(UR)}</span>
                )) : "Aucune religion"}
            </Compteur>
        </div>
    );
}

export default function BatimentsSection({ ville, ouvrages, misEnAvant = null, onToutMontrer }) {
    const { donnees, catalogue, erreur, libres, peutModifier, occupe, enregistrer, declarer, suivre, ouvrirBatiment, ouvrirConnexion } = ouvrages;
    // Sur téléphone, une colonne à la fois
    const [colonne, setColonne] = useState("servis");

    if (erreur) {
        return (
            <section id="batiments" className="w-full scroll-mt-24">
                <TitleH2 text="Bâtiments et score" icon="fas fa-chess-rook" />
                <p role="alert" className="mt-3">Les bâtiments n'ont pas pu être chargés. Rechargez la page pour réessayer.</p>
            </section>
        );
    }

    const statutConnexion = async (connexion, action) => {
        if (CONFIRMATIONS[action] && !(await confirmer({ ...CONFIRMATIONS[action], danger: true }))) return;
        try {
            enregistrer(await actionConnexion(connexion.id, action, ville.id));
        } catch (error) {
            alerteErreur("Action impossible", error);
        }
    };
    const supprimerLien = async (connexion) => {
        const proposition = connexion.status === "proposee";
        const accord = await confirmer({
            titre: proposition ? "Retirer la proposition ?" : `Supprimer la connexion vers ${connexion.autre.title} ?`,
            texte: proposition ? "L'autre civilisation n'aura plus à y répondre." : "Les villes ne sont plus reliées : leurs points ne s'additionnent plus et leurs inventaires se séparent.",
            valider: proposition ? "Retirer" : "Supprimer",
            danger: true,
        });
        if (!accord) return;
        try {
            enregistrer(await supprimerConnexion(connexion.id, ville.id));
        } catch (error) {
            alerteErreur("Suppression impossible", error);
        }
    };

    const fonctions = [
        { id: 1, title: "Déclarer", icon: "fas fa-plus", class: "bg-primary text-primary-content hover:brightness-95 font-semibold", connected: true, authorisation: peutModifier, tooltip: { text: "Déclarer un bâtiment", position: "left" }, function: () => declarer() },
        { id: 2, title: "Relier", icon: "fas fa-route", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: peutModifier, tooltip: { text: "Relier à une autre ville", position: "left" }, function: () => ouvrirConnexion() },
    ];

    const batiments = donnees?.batiments ?? [];
    const groupe = donnees?.groupe;
    const relie = (groupe?.villes ?? []).length > 1;
    const de = (categories) => batiments.filter((b) => categories.includes(b.categorie));
    const communs = { catalogue, libres, misEnAvant, onOuvrir: peutModifier ? ouvrirBatiment : null };
    const cartes = (liste) => liste.map((b) => <CarteBatiment key={b.id} batiment={b} {...communs} />);
    const autres = AUTRES.flatMap((categorie) => de([categorie]));

    return (
        <section id="batiments" className="flex flex-col gap-5 w-full scroll-mt-24">
            <TitleH2 text="Bâtiments et score" icon="fas fa-chess-rook" fonctions={fonctions} aide="score_rp" />
            {!donnees || !catalogue ? (
                <div className="flex justify-center py-6 w-full"><span className="loading loading-spinner"></span></div>
            ) : (
                <>
                    <Score score={donnees.score} groupe={groupe} relie={relie} />

                    {relie ? (
                        <p className="text-sm opacity-80 flex items-start gap-2">
                            <FontAwesomeIcon icon="fa-solid fa-route" className="mt-0.5" />
                            <span>
                                Reliée à {groupe.villes.filter((v) => v.id !== ville.id).map((v) => v.title).join(", ")} : leurs points s'additionnent
                                ({nombreScore(groupe.total.UC)} UC, {nombreScore(groupe.UM_retenues)} UM, {nombreScore(groupe.total.UR_total)} UR en tout).
                            </span>
                        </p>
                    ) : null}

                    {donnees.details ? (
                        <Conseils conseils={donnees.conseils} alertes={donnees.alertes} catalogue={catalogue} occupe={occupe} onAction={peutModifier ? suivre : null} />
                    ) : null}

                    {misEnAvant ? (
                        <p role="status" className="flex flex-wrap items-center gap-3 bg-base-200 rounded-xl px-4 py-2">
                            <span className="flex-1 min-w-0 basis-56">Bâtiments qui produisent, prennent ou reçoivent : <b>{labelItem(catalogue, misEnAvant)}</b>.</span>
                            <button type="button" className="btn btn-sm" onClick={onToutMontrer}>Tout montrer</button>
                        </p>
                    ) : null}

                    {batiments.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-chess-rook"
                            texte="Aucun bâtiment n'est déclaré dans cette ville."
                            aide={peutModifier
                                ? "Déclarez logements, casernes, lieux de culte, et les sources et ateliers qui les renforcent : le score de la ville se calcule aussitôt."
                                : "Les dirigeants de la civilisation déclarent ses bâtiments ; le score de la ville en découle."}
                            action={peutModifier ? { label: "Déclarer un bâtiment", icon: "fa-solid fa-plus", onClick: () => declarer() } : null}
                        />
                    ) : (
                        <>
                            <div className="grid grid-cols-3 gap-1.5 sm:hidden" role="group" aria-label="Bâtiments à montrer">
                                {COLONNES.map((c) => (
                                    <button key={c.id} type="button" aria-pressed={colonne === c.id} onClick={() => setColonne(c.id)}
                                        className={`btn btn-sm h-11 px-1 rounded-full ${colonne === c.id ? "btn-neutral" : "btn-ghost bg-base-200"}`}>
                                        {c.id === "servis" ? "Servis" : c.titre} <span className="tabular-nums opacity-80">{de(c.categories).length}</span>
                                    </button>
                                ))}
                            </div>
                            <div className="colonnes-batiments">
                                {COLONNES.map((c) => {
                                    const liste = de(c.categories);
                                    return (
                                        <div key={c.id} data-colonne={c.id} className={`flex-col gap-3 min-w-0 ${colonne === c.id ? "flex" : "hidden sm:flex"}`}>
                                            <div className="border-b-2 border-base-content pb-1.5">
                                                <h3 className="text-lg font-bold leading-tight">{c.titre}</h3>
                                                <p className="text-sm opacity-70">{c.aide}</p>
                                            </div>
                                            {liste.length === 0 ? <p className="italic opacity-70">{c.vide}</p> : c.categories.length === 1 ? (
                                                <ul className="cartes-colonne">{cartes(liste)}</ul>
                                            ) : c.categories.filter((categorie) => de([categorie]).length).map((categorie) => (
                                                <div key={categorie} className="flex flex-col gap-2">
                                                    <h4 className="flex items-center gap-2 font-semibold">
                                                        <FontAwesomeIcon icon={CATEGORIE_ICONES[categorie]} className="opacity-70" />{catalogue.categories[categorie]}
                                                        <span className="badge badge-sm badge-ghost">{de([categorie]).length}</span>
                                                    </h4>
                                                    <ul className="cartes-deux">
                                                        {categorie === "civil"
                                                            ? grouperLogements(de(["civil"])).map(({ cle, batiments: identiques }) => (identiques.length > 1
                                                                ? <GroupeLogements key={cle} batiments={identiques} {...communs} />
                                                                : cartes(identiques)))
                                                            : cartes(de([categorie]))}
                                                    </ul>
                                                </div>
                                            ))}
                                        </div>
                                    );
                                })}
                            </div>
                            {autres.length ? (
                                <div className="flex flex-col gap-3">
                                    <h3 className="text-lg font-bold">Monuments et bâtiments spéciaux</h3>
                                    <ul className="cartes-quatre">{cartes(autres)}</ul>
                                </div>
                            ) : null}
                        </>
                    )}

                    <ConnexionsListe connexions={donnees.connexions ?? []} peutModifier={peutModifier}
                        actions={{ creer: () => ouvrirConnexion(), modifier: ouvrirConnexion, supprimer: supprimerLien, statut: statutConnexion }} />
                </>
            )}
        </section>
    );
}
