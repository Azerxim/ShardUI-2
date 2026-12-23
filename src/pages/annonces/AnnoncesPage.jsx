import { useEffect, useState } from "react";
import { aller } from "@/services/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Navbar from "@/components/layout/Navbar";
import GrimoireHero from "@/components/layout/GrimoireHero";
import EtatVide from "@/components/ui/EtatVide";
import BarreFiltres from "@/components/ui/BarreFiltres";
import Choix from "@/components/ui/Choix";
import Modale from "@/components/scoreRp/Modale";
import { catalogueActif } from "@/utils/scoreVille";
import { fermerAnnonce, getAnnonces, getCivilisations, getScoreCatalogue, publierAnnonce, repondreAnnonce, retirerReponseAnnonce } from "@/services/api";
import { getSessionUser } from "@/services/session";
import { alerte } from "@/utils/alerte";
import { alerteErreur, messageErreur } from "@/utils/alerteErreur";
import { isModerateur, managedEntities, runAction, toOptions } from "@/utils/conflits";
import { correspond, normalize } from "@/utils/filtres";
import { requireLogin } from "@/utils/requireLogin";

// ===== Petites annonces entre civilisations =====
// Une civilisation cherche ou offre des items de l'inventaire (Shard-API annonces_commerce.py). Une autre se déclare
// intéressée ; celle qui cède prépare ensuite la cession, déjà remplie, sur sa fiche (CommerceSection). La cession garde
// ses règles : il faut une liaison commerciale.
const DEFAUT = { recherche: "", sens: "tous", miennes: false };
const SENS = { tous: "Cherche et offre", cherche: "Cherche", offre: "Offre" };
const GROUPES = { brut: "Bruts", fini: "Finis", complexe: "Complexes" };

// Arrivée depuis la fiche d'une civilisation : ?publier=<id> ouvre la fenêtre en son nom, ?civilisation=<id> n'affiche
// que ses annonces
const parametre = (nom) => Number(new URLSearchParams(window.location.search).get(nom)) || null;
const oublierParametres = () => window.history.replaceState(null, "", window.location.pathname);

const lienCession = (annonce, reponse) => `/civilisation/${reponse.cedant_id}?${new URLSearchParams({
    cession: annonce.id, item: annonce.item, nombre: annonce.nombre, acheteur: reponse.acheteur_id,
})}#commerce`;

function optionsItems(catalogue) {
    if (!catalogue) return [];
    return [
        ...[["items_bruts", "brut"], ["items_finis", "fini"], ["items_complexes", "complexe"]]
            .flatMap(([liste, groupe]) => (catalogue[liste] ?? []).map(({ item, label }) => ({ value: item, label, groupe }))),
    ].sort((a, b) => a.label.localeCompare(b.label, "fr"));
}

function AnnonceModal({ civilisations, pour = null, onFermer, onPubliee }) {
    const [catalogue, setCatalogue] = useState(null);
    const [annonce, setAnnonce] = useState({ civilisation_id: String(pour ?? civilisations[0]?.value ?? ""), sens: "cherche", item: "", nombre: 1, message: "" });
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(null);
    const set = (champ) => (valeur) => setAnnonce((a) => ({ ...a, [champ]: valeur }));

    useEffect(() => { getScoreCatalogue().then((data) => setCatalogue(catalogueActif(data))).catch((error) => setErreur(messageErreur(error))); }, []);

    const publier = async () => {
        setOccupe(true);
        setErreur(null);
        try {
            await publierAnnonce({ ...annonce, civilisation_id: Number(annonce.civilisation_id), nombre: Number(annonce.nombre) });
            onPubliee();
        } catch (error) {
            setErreur(messageErreur(error));
        } finally {
            setOccupe(false);
        }
    };

    return (
        <Modale ouverte titre="Publier une annonce" valider="Publier" onFermer={onFermer} onValider={publier} erreur={erreur} occupe={occupe}
            desactive={!annonce.civilisation_id || !annonce.item || Number(annonce.nombre) < 1}>
            <p className="text-sm opacity-80">Lisible par tous pendant 14 jours. L'échange se fait ensuite par une cession, entre civilisations reliées par une liaison commerciale.</p>
            {civilisations.length > 1 ? (
                <Choix label="Au nom de" champ="civilisation_id" options={civilisations} value={annonce.civilisation_id} required onChange={set("civilisation_id")} />
            ) : null}
            <Choix label="Votre civilisation" champ="sens" options={[{ value: "cherche", label: "Cherche" }, { value: "offre", label: "Offre" }]} value={annonce.sens} required onChange={set("sens")} />
            <div className="flex flex-col gap-1">
                <span className="label-text">Item</span>
                <Choix label="Item" champ="item" options={optionsItems(catalogue)} groupes={GROUPES} value={annonce.item} required onChange={set("item")} />
            </div>
            <label className="form-control">
                <span className="label-text">Nombre</span>
                <input type="number" className="input input-bordered w-full" min={1} value={annonce.nombre} onChange={(e) => set("nombre")(e.target.value)} />
            </label>
            <label className="form-control">
                <span className="label-text">Message (facultatif)</span>
                <textarea className="textarea textarea-bordered w-full" maxLength={300} value={annonce.message} onChange={(e) => set("message")(e.target.value)} placeholder="Ce que vous proposez en échange, pour combien de temps…" />
            </label>
        </Modale>
    );
}

function AnnonceCard({ annonce, peutRepondre, moderateur, actions }) {
    const cherche = annonce.sens === "cherche";
    return (
        <article id={`annonce-${annonce.id}`} className="flex flex-col gap-2 bg-base-200 rounded-2xl p-4 scroll-mt-24 target:ring-2 target:ring-primary min-w-0">
            <div className="flex flex-wrap items-center gap-2">
                <span className={`badge ${cherche ? "badge-info" : "badge-success"}`}>
                    <FontAwesomeIcon icon={cherche ? "fa-solid fa-magnifying-glass" : "fa-solid fa-box-open"} />{SENS[annonce.sens]}
                </span>
                <h2 className="font-bold text-lg">{annonce.nombre} × {annonce.label}</h2>
            </div>
            <span className="text-sm">
                <a href={`/civilisation/${annonce.civilisation.id}`} className="link link-hover font-semibold">{annonce.civilisation.title}</a>
                <span className="opacity-70"> · jusqu'au {new Date(annonce.expire_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</span>
            </span>
            {annonce.message ? <p className="break-words whitespace-pre-line">{annonce.message}</p> : null}
            {annonce.reponses.length ? (
                <ul className="flex flex-col gap-2 text-sm bg-base-100 rounded-xl p-3" aria-label="Civilisations intéressées">
                    {annonce.reponses.map((reponse) => (
                        <li key={reponse.civilisation.id} className="flex flex-wrap items-center gap-2">
                            <span className="flex-1 min-w-32"><a href={`/civilisation/${reponse.civilisation.id}`} className="link link-hover">{reponse.civilisation.title}</a> est intéressée</span>
                            {reponse.peut_ceder ? <a href={lienCession(annonce, reponse)} className="btn btn-xs btn-primary">Préparer la cession</a> : null}
                            {reponse.sienne ? <button type="button" className="btn btn-xs" onClick={() => actions.retirerReponse(annonce, reponse)}>Se retirer</button> : null}
                        </li>
                    ))}
                </ul>
            ) : null}
            <div className="flex flex-wrap gap-2 mt-auto">
                {peutRepondre ? <button type="button" className="btn btn-sm btn-primary" onClick={() => actions.repondre(annonce)}>Je suis intéressé</button> : null}
                {annonce.peut_gerer || moderateur ? <button type="button" className="btn btn-sm btn-ghost" onClick={() => actions.fermer(annonce)}>Retirer l'annonce</button> : null}
            </div>
        </article>
    );
}

export default function AnnoncesPage() {
    const [annonces, setAnnonces] = useState(null);
    const [erreur, setErreur] = useState(false);
    const [civilisations, setCivilisations] = useState([]);
    const [filtres, setFiltres] = useState(DEFAUT);
    const [saisie, setSaisie] = useState(null);
    const [reponse, setReponse] = useState(null); // { annonce, civilisation }
    const [version, setVersion] = useState(0);
    const [seule, setSeule] = useState(() => parametre("civilisation"));
    const user = getSessionUser();
    const moderateur = isModerateur(user);

    useEffect(() => { getAnnonces().then(setAnnonces).catch(() => setErreur(true)); }, [version]);
    useEffect(() => {
        getCivilisations().then((liste) => {
            const gerees = toOptions(managedEntities(liste, "civilisation").filter((c) => c.is_public !== false));
            setCivilisations(gerees);
            const publierPour = parametre("publier");
            if (publierPour && gerees.some((c) => c.value === publierPour)) setSaisie({ cle: Date.now(), pour: publierPour });
            if (publierPour) oublierParametres();
        }).catch(() => { });
    }, []);
    const chargee = Boolean(annonces);
    useEffect(() => {
        const cible = window.location.hash.slice(1);
        if (chargee && cible) requestAnimationFrame(() => document.getElementById(cible)?.scrollIntoView({ block: "start" }));
    }, [chargee]);

    const recharger = () => setVersion((v) => v + 1);
    const publier = () => requireLogin(() => {
        if (civilisations.length) setSaisie({ cle: Date.now() });
        else alerte({ icon: "info", title: "Réservé aux dirigeants", text: "Les annonces sont publiées par le Fondateur et les Admins d'une civilisation publique." });
    }, "publier une annonce");

    const repondantes = (annonce) => civilisations.filter((c) => c.value !== annonce.civilisation.id && !annonce.reponses.some((r) => r.civilisation.id === c.value));
    const envoyer = async (annonce, civilisationId) => {
        try {
            const { liaison, annonce: nouvelle } = await repondreAnnonce(annonce.id, Number(civilisationId));
            setReponse(null);
            recharger();
            const sienne = nouvelle.reponses.find((r) => r.civilisation.id === Number(civilisationId));
            const cede = annonce.sens === "cherche";
            if (liaison && cede) {
                const suite = await alerte({ icon: "success", title: "Réponse envoyée", text: "Vos civilisations sont reliées : vous pouvez préparer la cession dès maintenant.", showCancelButton: true, confirmButtonText: "Préparer la cession", cancelButtonText: "Plus tard" });
                if (suite.isConfirmed && sienne) aller(lienCession(annonce, sienne));
                return;
            }
            alerte({
                icon: "success", title: "Réponse envoyée",
                text: liaison ? `${annonce.civilisation.title} est prévenue et peut vous céder les items.`
                    : `${annonce.civilisation.title} est prévenue. Pour échanger, il vous faudra d'abord une liaison commerciale : une route avec caravanier, ou une liaison maritime avec un bateau.`,
            });
        } catch (error) {
            alerteErreur("Réponse impossible", error);
        }
    };
    const actions = {
        repondre: (annonce) => {
            const choix = repondantes(annonce);
            if (choix.length === 1) envoyer(annonce, choix[0].value);
            else setReponse({ annonce, civilisation: String(choix[0].value) });
        },
        retirerReponse: async (annonce, r) => { if (await runAction(() => retirerReponseAnnonce(annonce.id, r.civilisation.id))) recharger(); },
        fermer: async (annonce) => {
            if (await runAction(() => fermerAnnonce(annonce.id), { confirm: { title: "Retirer cette annonce ?", text: `${SENS[annonce.sens]} ${annonce.nombre} × ${annonce.label}.`, button: "Retirer" } })) recharger();
        },
    };

    const texte = normalize(filtres.recherche.trim());
    const visibles = (annonces ?? [])
        .filter((a) => correspond(texte, [a.label, a.civilisation.title, a.message]))
        .filter((a) => filtres.sens === "tous" || a.sens === filtres.sens)
        .filter((a) => !seule || a.civilisation.id === seule)
        .filter((a) => !filtres.miennes || a.peut_gerer || a.reponses.some((r) => r.sienne));

    return (
        <>
            <Navbar active="annonces" />
            <main className="container mx-auto px-4 pb-10">
                <div className="flex flex-col gap-4 w-full">
                    <GrimoireHero icon="fa-solid fa-bullhorn" title="Petites annonces" description="Ce que les civilisations cherchent, et ce qu'elles ont à offrir.">
                        <button type="button" className="btn btn-primary" onClick={publier}><FontAwesomeIcon icon="fa-solid fa-plus" />Publier une annonce</button>
                    </GrimoireHero>
                    <BarreFiltres filtres={filtres} defauts={DEFAUT} onChange={setFiltres} recherche={{ label: "Rechercher une annonce", placeholder: "Item, civilisation…" }}
                        selects={[{ name: "sens", label: "Sens", options: SENS }]} toggles={civilisations.length ? [{ name: "miennes", label: "Mes civilisations" }] : []} />
                    {seule ? <button type="button" className="btn btn-sm self-start" onClick={() => { setSeule(null); oublierParametres(); }}><FontAwesomeIcon icon="fa-solid fa-xmark" />Annonces d'une seule civilisation : voir toutes les annonces</button> : null}
                    {erreur ? <EtatVide icon="fa-solid fa-triangle-exclamation" texte="Les annonces n'ont pas pu être chargées." action={{ label: "Réessayer", onClick: () => { setErreur(false); recharger(); } }} />
                        : !annonces ? <div className="flex justify-center py-8"><span className="loading loading-dots" aria-label="Chargement"></span></div>
                            : !visibles.length ? <EtatVide icon="fa-solid fa-bullhorn" texte={annonces.length ? "Aucune annonce ne correspond à vos filtres." : "Aucune annonce pour l'instant."} aide={annonces.length ? null : "Il vous manque du pain ? Vous avez trop de fer ? Faites-le savoir."} />
                                : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                                        {visibles.map((annonce) => <AnnonceCard key={annonce.id} annonce={annonce} moderateur={moderateur} peutRepondre={!annonce.peut_gerer && repondantes(annonce).length > 0} actions={actions} />)}
                                    </div>
                                )}
                </div>
            </main>
            {saisie ? <AnnonceModal key={saisie.cle} pour={saisie.pour} civilisations={civilisations} onFermer={() => setSaisie(null)} onPubliee={() => { setSaisie(null); recharger(); }} /> : null}
            {reponse ? (
                <Modale ouverte titre="Répondre à l'annonce" valider="Répondre" onFermer={() => setReponse(null)} onValider={() => envoyer(reponse.annonce, reponse.civilisation)}>
                    <Choix label="Au nom de" options={repondantes(reponse.annonce)} value={reponse.civilisation} required onChange={(civilisation) => setReponse((r) => ({ ...r, civilisation }))} />
                </Modale>
            ) : null}
        </>
    );
}
