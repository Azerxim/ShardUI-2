import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Navbar from "@/components/layout/Navbar";
import GrimoireHero from "@/components/layout/GrimoireHero";
import EtatVide from "@/components/ui/EtatVide";
import BarreFiltres from "@/components/ui/BarreFiltres";
import ChampTetras from "@/components/ui/ChampTetras";
import Choix from "@/components/ui/Choix";
import Modale from "@/components/scoreRp/Modale";
import InputDateRp from "@/components/temps/InputDateRp";
import { agirContrat, getContrats, getPersonnagesOfUser, getVilles, modifierContrat, proposerContrat } from "@/services/api";
import { getSessionUser } from "@/services/session";
import { montantTexte } from "@/config/monnaie";
import { alerte } from "@/utils/alerte";
import { alerteErreur, messageErreur } from "@/utils/alerteErreur";
import { correspond, normalize } from "@/utils/filtres";
import { requireLogin } from "@/utils/requireLogin";

// ===== Quêtes et contrats =====
// Un joueur propose une escorte, une construction, une livraison… contre des tetras ; un autre l'accepte (Shard-API
// crud_contrats.py). Le paiement se fait en jeu : le site garde la trace de l'accord. L'API dit, contrat par contrat,
// ce que le joueur connecté peut faire (`actions`).
const TYPES = { escorte: ["Escorte", "fa-solid fa-shield-halved"], construction: ["Construction", "fa-solid fa-hammer"], livraison: ["Livraison", "fa-solid fa-box-open"], recherche: ["Recherche", "fa-solid fa-magnifying-glass"], autre: ["Autre", "fa-solid fa-scroll"] };
const STATUTS = {
    ouvert: ["Ouvert", "badge-success"], en_cours: ["En cours", "badge-info"], a_confirmer: ["À confirmer", "badge-warning"],
    rempli: ["Rempli", "badge-neutral"], annule: ["Annulé", "badge-ghost"],
};
const DEFAUT = { recherche: "", type: "tous", statut: "ouvert", miens: false };
const OPTIONS_TYPES = { tous: "Tous les types", ...Object.fromEntries(Object.entries(TYPES).map(([cle, [label]]) => [cle, label])) };
const OPTIONS_STATUTS = { ouvert: "Ouverts", en_cours: "En cours", clos: "Terminés", tous: "Tous" };
const correspondStatut = (contrat, statut) => statut === "tous"
    || (statut === "ouvert" && contrat.status === "ouvert" && !contrat.expire)
    || (statut === "en_cours" && ["en_cours", "a_confirmer"].includes(contrat.status))
    || (statut === "clos" && (contrat.expire || ["rempli", "annule"].includes(contrat.status)));

const ACTIONS = {
    accepter: { label: "Accepter", classe: "btn-primary" },
    terminer: { label: "C'est fait", classe: "btn-primary", question: { title: "Annoncer le contrat rempli ?", text: "L'auteur est prévenu : à lui de confirmer.", confirmButtonText: "C'est fait" } },
    confirmer: { label: "Confirmer et clore", classe: "btn-primary", question: { title: "Le contrat est rempli ?", text: "Le site n'encaisse rien : remettez la récompense en jeu.", confirmButtonText: "Confirmer" } },
    renvoyer: { label: "Pas encore rempli", motif: true, question: { title: "Que reste-t-il à faire ?", confirmButtonText: "Envoyer" } },
    modifier: { label: "Modifier" },
    abandonner: { label: "Abandonner", question: { title: "Abandonner ce contrat ?", text: "Il redevient ouvert aux autres joueurs, et l'auteur est prévenu.", confirmButtonText: "Abandonner" } },
    annuler: { label: "Annuler le contrat", question: { title: "Annuler ce contrat ?", confirmButtonText: "Annuler le contrat" } },
};

function Personne({ partie }) {
    const joueur = partie?.joueur;
    if (!joueur) return "un compte supprimé";
    const nom = joueur.full_name || joueur.username;
    return partie.personnage ? <><a href={`/personnage/${partie.personnage.id}`} className="link link-hover font-semibold">{partie.personnage.name}</a> ({nom})</> : <a href={`/profil/${joueur.id}`} className="link link-hover font-semibold">{nom}</a>;
}

function ContratCard({ contrat, agir }) {
    const [type, icone] = TYPES[contrat.type] ?? TYPES.autre;
    const [statut, badge] = contrat.expire ? ["Date dépassée", "badge-ghost"] : STATUTS[contrat.status];
    return (
        <article id={`contrat-${contrat.id}`} className="flex flex-col gap-2 bg-base-200 rounded-2xl p-4 scroll-mt-24 target:ring-2 target:ring-primary min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="badge badge-ghost"><FontAwesomeIcon icon={icone} />{type}</span>
                <span className={`badge ${badge}`}>{statut}</span>
            </div>
            <h2 className="font-bold text-lg break-words">{contrat.title}</h2>
            <p className="break-words whitespace-pre-line">{contrat.description}</p>
            <p className="font-semibold"><FontAwesomeIcon icon="fa-solid fa-coins" className="text-warning mr-2" />{montantTexte(contrat.recompense_petits)}</p>
            <div className="flex flex-col gap-0.5 text-sm opacity-80">
                <span>Proposé par <Personne partie={contrat.auteur} /></span>
                {contrat.preneur ? <span>Accepté par <Personne partie={contrat.preneur} /></span> : null}
                {contrat.ville ? <span>Lieu : <a href={`/ville/${contrat.ville.id}`} className="link link-hover">{contrat.ville.title}</a></span> : null}
                {contrat.fin_rp_texte ? <span>Avant le {contrat.fin_rp_texte} (date RP)</span> : null}
            </div>
            {contrat.note ? <p className="text-sm bg-base-100 rounded-lg px-3 py-2 break-words"><FontAwesomeIcon icon="fa-solid fa-comment" className="opacity-70 mr-2" />{contrat.note}</p> : null}
            {contrat.actions.length ? (
                <div className="flex flex-wrap gap-2 mt-auto pt-1">
                    {contrat.actions.map((action) => <button key={action} type="button" className={`btn btn-sm ${ACTIONS[action].classe ?? "btn-ghost bg-base-100"}`} onClick={() => agir(contrat, action)}>{ACTIONS[action].label}</button>)}
                </div>
            ) : null}
        </article>
    );
}

const optionsPersos = (personnages) => personnages.map((p) => ({ value: String(p.id), label: p.name }));

function ContratModal({ contrat, personnages, villes, onFermer, onEnregistre }) {
    const [valeurs, setValeurs] = useState({
        title: contrat?.title ?? "", description: contrat?.description ?? "", type: contrat?.type ?? "escorte", recompense_petits: contrat?.recompense_petits ?? 0,
        ville_id: String(contrat?.ville?.id ?? ""), fin_rp: contrat?.fin_rp ?? "", personnage_id: String(contrat?.auteur?.personnage?.id ?? ""),
    });
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(null);
    const set = (champ) => (valeur) => setValeurs((v) => ({ ...v, [champ]: valeur }));

    const enregistrer = async () => {
        setOccupe(true);
        setErreur(null);
        try {
            const corps = { ...valeurs, ville_id: Number(valeurs.ville_id) || null, personnage_id: Number(valeurs.personnage_id) || null, fin_rp: valeurs.fin_rp || null };
            onEnregistre(await (contrat ? modifierContrat(contrat.id, corps) : proposerContrat(corps)));
        } catch (error) {
            setErreur(messageErreur(error));
        } finally {
            setOccupe(false);
        }
    };

    return (
        <Modale ouverte titre={contrat ? "Modifier le contrat" : "Proposer un contrat"} valider={contrat ? "Enregistrer" : "Proposer"} onFermer={onFermer} onValider={enregistrer}
            erreur={erreur} occupe={occupe} desactive={!valeurs.title.trim() || !valeurs.description.trim() || valeurs.recompense_petits < 1}>
            <label className="form-control">
                <span className="label-text">Titre</span>
                <input type="text" className="input input-bordered w-full" maxLength={120} value={valeurs.title} onChange={(e) => set("title")(e.target.value)} placeholder="Ex. Escorter un convoi jusqu'au port" />
            </label>
            <Choix label="Type" champ="type" options={Object.entries(TYPES).map(([value, [label, icone]]) => ({ value, label, icone }))} value={valeurs.type} required onChange={set("type")} />
            <label className="form-control">
                <span className="label-text">Ce qui est demandé</span>
                <textarea className="textarea textarea-bordered w-full" rows={4} maxLength={2000} value={valeurs.description} onChange={(e) => set("description")(e.target.value)} />
            </label>
            <ChampTetras label="Récompense" value={valeurs.recompense_petits} onChange={set("recompense_petits")} />
            <p className="text-sm opacity-70">Elle se remet en jeu, une fois le contrat rempli.</p>
            {personnages.length ? <Choix label="Au nom de" champ="personnage_id" vide="Moi-même" options={optionsPersos(personnages)} value={valeurs.personnage_id} onChange={set("personnage_id")} /> : null}
            <div className="flex flex-col gap-1">
                <span className="label-text">Ville (facultatif)</span>
                <Choix label="Ville" champ="ville_id" vide="Aucune ville" options={villes.map((v) => ({ value: String(v.id), label: v.title }))} value={valeurs.ville_id} onChange={set("ville_id")} />
            </div>
            <label className="form-control">
                <span className="label-text">Date limite RP (facultative)</span>
                <InputDateRp value={valeurs.fin_rp} className="input input-bordered w-full" onChange={(e) => set("fin_rp")(e.target.value)} />
            </label>
        </Modale>
    );
}

export default function ContratsPage() {
    const user = getSessionUser();
    const userId = user?.id;
    const [contrats, setContrats] = useState(null);
    const [erreur, setErreur] = useState(false);
    const [personnages, setPersonnages] = useState([]);
    const [villes, setVilles] = useState([]);
    // Lien d'une notification (#contrat-12) : le contrat visé peut être dans n'importe quel état
    const [filtres, setFiltres] = useState(() => (window.location.hash.startsWith("#contrat-") ? { ...DEFAUT, statut: "tous" } : DEFAUT));
    const [modale, setModale] = useState(() => {
        // Arrivée par « Proposer un contrat » d'une civilisation (?proposer=1)
        const proposer = userId && new URLSearchParams(window.location.search).has("proposer");
        return proposer ? { contrat: null, cle: "adresse" } : null;
    }); // { contrat (null : nouveau), cle } ou { accepter: contrat, personnage }
    const [version, setVersion] = useState(0);

    useEffect(() => { getContrats().then(setContrats).catch(() => setErreur(true)); }, [version]);
    useEffect(() => {
        if (!userId) return;
        getPersonnagesOfUser(userId).then((liste) => setPersonnages(Array.isArray(liste) ? liste.map((p) => p.personnage ?? p) : [])).catch(() => { });
        getVilles().then((liste) => setVilles((Array.isArray(liste) ? liste : []).filter((v) => v.is_public !== false).sort((a, b) => a.title.localeCompare(b.title)))).catch(() => { });
    }, [userId]);
    // Recharger la page ne rouvre pas la fenêtre
    useEffect(() => { if (window.location.search) window.history.replaceState(null, "", window.location.pathname + window.location.hash); }, []);
    const chargee = Boolean(contrats);
    useEffect(() => {
        const cible = window.location.hash.slice(1);
        if (chargee && cible) requestAnimationFrame(() => document.getElementById(cible)?.scrollIntoView({ block: "start" }));
    }, [chargee]);

    const recharger = () => setVersion((v) => v + 1);
    const executer = async (contrat, action, corps) => {
        try {
            await agirContrat(contrat.id, action, corps);
            setModale(null);
            // Le contrat accepté quitte la liste des ouverts : on montre au joueur où il est passé
            if (action === "accepter") setFiltres({ ...DEFAUT, statut: "en_cours", miens: true });
        } catch (error) {
            alerteErreur("Action impossible", error);
        }
        recharger();
    };
    const agir = async (contrat, action) => {
        if (action === "modifier") return setModale({ contrat, cle: Date.now() });
        if (action === "accepter") return setModale({ accepter: contrat, personnage: "" });
        const requis = action === "renvoyer" || (action === "annuler" && contrat.status !== "ouvert");
        const saisie = requis || action === "annuler" || action === "abandonner"
            ? { input: "textarea", inputPlaceholder: requis ? "Votre explication, envoyée à l'autre joueur" : "Un mot d'explication (facultatif)", inputValidator: (valeur) => (requis && !valeur?.trim() ? "Expliquez pourquoi." : null) } : {};
        const reponse = await alerte({ icon: "question", showCancelButton: true, cancelButtonText: "Retour", ...ACTIONS[action].question, ...saisie });
        if (reponse.isConfirmed) await executer(contrat, action, saisie.input ? { motif: reponse.value || null } : {});
    };

    const texte = normalize(filtres.recherche.trim());
    const visibles = (contrats ?? [])
        .filter((c) => correspond(texte, [c.title, c.description, c.ville?.title, c.auteur?.personnage?.name, c.auteur?.joueur?.full_name, c.auteur?.joueur?.username]))
        .filter((c) => filtres.type === "tous" || c.type === filtres.type)
        .filter((c) => correspondStatut(c, filtres.statut))
        .filter((c) => !filtres.miens || c.est_auteur || c.est_preneur);

    return (
        <>
            <Navbar active="contrats" />
            <main className="container mx-auto px-4 pb-10">
                <div className="flex flex-col gap-4 w-full">
                    <GrimoireHero icon="fa-solid fa-file-signature" title="Quêtes et contrats" description="Une escorte, un chantier, une livraison : proposez un travail contre des tetras, ou acceptez celui d'un autre joueur.">
                        <button type="button" className="btn btn-primary" onClick={() => requireLogin(() => setModale({ contrat: null, cle: Date.now() }), "proposer un contrat")}>
                            <FontAwesomeIcon icon="fa-solid fa-plus" />Proposer un contrat
                        </button>
                    </GrimoireHero>
                    <BarreFiltres filtres={filtres} defauts={DEFAUT} onChange={setFiltres} recherche={{ label: "Rechercher un contrat", placeholder: "Titre, ville, joueur…" }}
                        selects={[{ name: "type", label: "Type", options: OPTIONS_TYPES }, { name: "statut", label: "État", options: OPTIONS_STATUTS }]}
                        toggles={user ? [{ name: "miens", label: "Mes contrats" }] : []} />
                    {erreur ? <EtatVide icon="fa-solid fa-triangle-exclamation" texte="Les contrats n'ont pas pu être chargés." action={{ label: "Réessayer", onClick: () => { setErreur(false); recharger(); } }} />
                        : !contrats ? <div className="flex justify-center py-8"><span className="loading loading-dots" aria-label="Chargement"></span></div>
                            : !visibles.length ? <EtatVide icon="fa-solid fa-file-signature" texte={contrats.length ? "Aucun contrat ne correspond à vos filtres." : "Aucun contrat pour l'instant."} aide={contrats.length ? null : "Besoin de bras ou d'une escorte ? Proposez le premier."} />
                                : <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">{visibles.map((contrat) => <ContratCard key={contrat.id} contrat={contrat} agir={agir} />)}</div>}
                </div>
            </main>
            {modale && "contrat" in modale ? (
                <ContratModal key={modale.cle} contrat={modale.contrat} personnages={personnages} villes={villes} onFermer={() => setModale(null)} onEnregistre={() => { setModale(null); recharger(); }} />
            ) : null}
            {modale?.accepter ? (
                <Modale ouverte titre="Accepter ce contrat" valider="Accepter" onFermer={() => setModale(null)}
                    onValider={() => executer(modale.accepter, "accepter", { personnage_id: Number(modale.personnage) || null })}>
                    <p>« {modale.accepter.title} », pour {montantTexte(modale.accepter.recompense_petits)}. L'auteur est prévenu, et vous remettra la récompense en jeu.</p>
                    {personnages.length ? <Choix label="Au nom de" vide="Moi-même" options={optionsPersos(personnages)} value={modale.personnage} onChange={(personnage) => setModale((m) => ({ ...m, personnage }))} /> : null}
                </Modale>
            ) : null}
        </>
    );
}
