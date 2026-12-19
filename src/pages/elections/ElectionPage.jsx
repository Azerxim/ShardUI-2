import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Navbar from "@/components/layout/Navbar";
import Skeleton from "@/components/ui/Skeleton";
import TitleH1 from "@/components/ui/TitleH1";
import TitleH2 from "@/components/ui/TitleH2";
import InfoLine from "@/components/ui/InfoLine";
import PersonnageAvatar from "@/components/personnages/PersonnageAvatar";
import MarkdownTextEditor, { MarkdownContent, MarkdownEditor } from "@/components/ui/MarkdownTextEditor";

import { usePageTitle } from "@/utils/pageTitle";
import { runAction } from "@/utils/conflits";
import { plural } from "@/utils/plural";
import { dateRp } from "@/config/chroniques";
import FormModal from "@/components/modals/FormModal";
import { postesEnJeu } from "@/components/elections/postesEnJeu";
import { CORPS, EGALITES, ENTITES_ELECTIONS, MODES, RESULTATS, finDuVote, heureScrutin, phaseScrutin } from "@/config/elections";
import { corpsScrutin, scrutinFields, valeursScrutin } from "@/config/modals/scrutin";
import { annulerScrutin, candidater, desisterCandidat, getCivilisationById, getScrutin, modifierProgramme, modifierScrutin, retirerCandidature, terminerScrutin, voter } from "@/services/api";
import { alerteErreur } from "@/utils/alerteErreur";
import { showModalID } from "@/utils/showModal";
import { alerte } from "@/utils/alerte";

const EDITION_ID = "scrutin-edition-modal";

// ===== Un scrutin =====
// Candidatures jusqu'à l'ouverture du vote, puis vote de chaque voix du joueur (ses personnages, ou la civilisation /
// la ville qu'il représente), et dépouillement à la clôture (Shard-API crud_elections). Voix et bulletins publics ne
// sont envoyés par l'API qu'une fois le scrutin clos. Le programme d'un candidat est en Markdown, et son joueur le modifie
// jusqu'au début du vote (programme_modifiable, envoyé par l'API). Pendant le vote, il peut désister son candidat
// (desistable) : la candidature reste affichée, mais ses voix de ce tour sont annulées, on ne vote plus pour lui, et ceux
// qui l'avaient choisi retrouvent leur voix (mes_voix repasse à a_vote: false).

// Même limite que l'API (PROGRAMME_MAX de crud_elections)
const PROGRAMME_MAX = 5000;
// Lignes du programme affichées avant « Voir plus »
const PROGRAMME_LIGNES = 15;

// Replie son contenu sur PROGRAMME_LIGNES lignes (unité lh : hauteur de ligne du texte), avec un bouton « Voir plus »
// seulement si le contenu dépasse. Un clic dans le contenu le déplie : l'éditeur du programme s'ouvre alors en entier.
function Repliable({ children, label }) {
    const contenuRef = useRef(null);
    const [ouvert, setOuvert] = useState(false);
    const [deborde, setDeborde] = useState(false);
    useEffect(() => {
        const element = contenuRef.current;
        if (!element || ouvert) return undefined;
        const mesurer = () => setDeborde(element.scrollHeight > element.clientHeight + 1);
        mesurer();
        const observer = new ResizeObserver(mesurer);
        observer.observe(element);
        if (element.firstElementChild) observer.observe(element.firstElementChild);
        return () => observer.disconnect();
    }, [ouvert, children]);
    const replie = !ouvert;
    return (
        <div className="flex flex-col gap-1">
            <div
                ref={contenuRef}
                onClickCapture={() => { if (deborde) setOuvert(true); }}
                className="relative overflow-hidden"
                style={replie ? { maxHeight: `${PROGRAMME_LIGNES}lh` } : undefined}
            >
                {children}
                {replie && deborde ? <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-base-100 to-transparent" /> : null}
            </div>
            {deborde ? (
                <button type="button" aria-expanded={ouvert} aria-label={`${ouvert ? "Voir moins" : "Voir plus"} : ${label}`} onClick={() => setOuvert((o) => !o)} className="btn btn-xs btn-ghost w-fit">
                    <FontAwesomeIcon icon={ouvert ? "fa-solid fa-chevron-up" : "fa-solid fa-chevron-down"} />{ouvert ? "Voir moins" : "Voir plus"}
                </button>
            ) : null}
        </div>
    );
}

function Candidat({ candidat, scrutin, elu, retirable, onRetirer, onDesister, onDone }) {
    const clos = scrutin.phase === "clos";
    // Voix annulées par le désistement : celles du tour où il s'est retiré, et du second s'il y était
    const annuleesT1 = candidat.desiste && candidat.desiste_tour === 1;
    const annuleesT2 = candidat.desiste;
    return (
        <li aria-label={candidat.nom} className={`flex flex-col gap-2 bg-base-100 rounded-2xl p-3 ${elu ? "ring-2 ring-warning" : ""} ${candidat.desiste ? "opacity-70" : ""}`}>
            <div className="flex flex-row items-center gap-3">
                {candidat.personnage ? <PersonnageAvatar personnage={candidat.personnage} /> : null}
                <span className="flex flex-col min-w-0 flex-1">
                    <span className="flex flex-row flex-wrap items-center gap-2">
                        {candidat.personnage
                            ? <a href={`/personnage/${candidat.personnage.id}`} className="font-semibold link link-hover break-words">{candidat.nom}</a>
                            : <span className="font-semibold break-words">{candidat.nom}</span>}
                        {elu ? <span className="badge badge-sm badge-warning"><FontAwesomeIcon icon="fa-solid fa-award" />Élu</span> : null}
                        {candidat.au_second_tour && scrutin.tour === 2 ? <span className="badge badge-sm badge-ghost">Second tour</span> : null}
                        {candidat.desiste ? (
                            <span className="badge badge-sm badge-error badge-outline" title={candidat.desiste_at ? `Le ${heureScrutin(candidat.desiste_at)}` : undefined}>
                                <FontAwesomeIcon icon="fa-solid fa-person-walking-arrow-right" />Désisté{scrutin.tour === 2 || scrutin.deux_tours ? (candidat.desiste_tour === 2 ? " au second tour" : " au premier tour") : ""}
                            </span>
                        ) : null}
                    </span>
                    {clos ? (
                        <span className="text-sm tabular-nums">
                            {annuleesT1 ? <s>{plural(candidat.voix, "voix", "voix")}</s> : plural(candidat.voix, "voix", "voix")}
                            {annuleesT1 ? (candidat.voix > 1 ? " annulées" : " annulée") : ""}
                            {scrutin.deux_tours && candidat.au_second_tour ? <> · second tour : {annuleesT2 ? <><s>{plural(candidat.voix_second_tour, "voix", "voix")}</s>{candidat.voix_second_tour > 1 ? " annulées" : " annulée"}</> : plural(candidat.voix_second_tour, "voix", "voix")}</> : null}
                        </span>
                    ) : null}
                </span>
                {candidat.desistable ? (
                    <button type="button" className="btn btn-xs btn-ghost bg-base-200 text-error" onClick={onDesister}>
                        <FontAwesomeIcon icon="fa-solid fa-person-walking-arrow-right" />Se désister
                    </button>
                ) : null}
                {retirable ? (
                    <button type="button" className="btn btn-xs btn-ghost bg-base-200 text-error" onClick={onRetirer}>
                        <FontAwesomeIcon icon="fa-solid fa-xmark" />Retirer
                    </button>
                ) : null}
            </div>
            {candidat.programme_modifiable ? (
                <section aria-label={`Programme de ${candidat.nom}`} className="flex flex-col gap-1 text-sm break-words">
                    <span className="text-xs opacity-60"><FontAwesomeIcon icon="fa-solid fa-pen" /> Cliquez sur le programme pour le modifier, jusqu'au début du vote le {heureScrutin(scrutin.vote_debut)}.</span>
                    <Repliable label={`programme de ${candidat.nom}`}>
                        <MarkdownTextEditor
                            value={candidat.programme || ""}
                            authorisation
                            maxLength={PROGRAMME_MAX}
                            placeholder="Aucun programme : cliquez pour écrire ce que votre personnage promet de faire…"
                            classes="bg-base-200/60"
                            onChange={async (texte) => {
                                // Promesse rejetée : l'éditeur reste ouvert avec le brouillon
                                try {
                                    const result = await modifierProgramme(scrutin.id, candidat.id, texte);
                                    if (result?.scrutin) onDone(result.scrutin);
                                } catch (error) {
                                    alerteErreur("Programme non enregistré", error);
                                    throw error;
                                }
                            }}
                        />
                    </Repliable>
                </section>
            ) : candidat.programme ? (
                <section aria-label={`Programme de ${candidat.nom}`} className="text-sm break-words opacity-90">
                    <Repliable label={`programme de ${candidat.nom}`}>
                        <MarkdownContent text={candidat.programme} />
                    </Repliable>
                </section>
            ) : null}
        </li>
    );
}

function Candidature({ scrutin, onDone }) {
    const [choix, setPersonnageId] = useState(String(scrutin.mes_candidats_possibles[0]?.id ?? ""));
    // Un joueur présente plusieurs personnages : le personnage déjà présenté quitte la liste, le choix passe au suivant
    const personnageId = scrutin.mes_candidats_possibles.some((p) => String(p.id) === choix) ? choix : String(scrutin.mes_candidats_possibles[0]?.id ?? "");
    const [programme, setProgramme] = useState("");
    const formRef = useRef(null);
    const envoyer = async (event) => {
        event.preventDefault();
        const result = await runAction(() => candidater(scrutin.id, Number(personnageId), programme));
        if (result?.scrutin) {
            setProgramme("");
            onDone(result.scrutin);
        }
    };
    return (
        <form ref={formRef} onSubmit={envoyer} aria-label="Se porter candidat" className="flex flex-col gap-3 w-full bg-base-200 rounded-3xl p-4">
            <span className="font-bold flex items-center gap-2"><FontAwesomeIcon icon="fa-solid fa-user-plus" />Se porter candidat</span>
            <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold opacity-70">Personnage</span>
                <select value={personnageId} onChange={(e) => setPersonnageId(e.target.value)} className="select select-ghost bg-base-100 w-full">
                    {scrutin.mes_candidats_possibles.map((personnage) => <option key={personnage.id} value={String(personnage.id)}>{personnage.name}</option>)}
                </select>
            </label>
            <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold opacity-70">Programme <span className="font-normal">(Markdown, modifiable jusqu'au début du vote)</span></span>
                <MarkdownEditor
                    value={programme}
                    onChange={setProgramme}
                    label="Programme"
                    placeholder="Ce que votre personnage promet de faire…"
                    maxLength={PROGRAMME_MAX}
                    rows={8}
                    onSubmit={() => formRef.current?.requestSubmit()}
                />
            </div>
            <button type="submit" className="btn btn-primary w-fit"><FontAwesomeIcon icon="fa-solid fa-user-plus" />Déposer la candidature</button>
        </form>
    );
}

function Voix({ scrutin, voix, candidats, onDone }) {
    const [choix, setChoix] = useState("");
    const qui = voix.type === "personnage" ? voix.title : `${voix.title}, par ${voix.personnage?.name}`;
    if (voix.a_vote) {
        return (
            <li className="flex flex-row items-center gap-2 bg-base-100 rounded-2xl px-3 py-2">
                <FontAwesomeIcon icon="fa-solid fa-circle-check" className="text-success" />
                <span><strong>{qui}</strong> a voté.</span>
            </li>
        );
    }
    // « blanc » : vote blanc, compté dans la participation mais pas dans les suffrages exprimés
    const blanc = choix === "blanc";
    const candidat = candidats.find((c) => String(c.id) === choix);
    const envoyer = async () => {
        const result = await runAction(() => voter(scrutin.id, voix.type, voix.id, blanc ? null : Number(choix)), {
            confirm: blanc
                ? { title: "Voter blanc ?", text: `${qui} vote blanc : sa participation compte, mais sa voix ne va à aucun candidat. Un vote ne se reprend pas.`, button: "Voter blanc" }
                : { title: `Voter pour ${candidat?.nom} ?`, text: `${qui} vote pour ${candidat?.nom}. Un vote ne se reprend pas.`, button: "Voter" },
        });
        if (result?.scrutin) onDone(result.scrutin);
    };
    return (
        <li aria-label={`Vote de ${voix.title}`} className="flex flex-col sm:flex-row sm:items-center gap-2 bg-base-100 rounded-2xl p-3">
            <span className="font-semibold flex-1 min-w-0 break-words">{qui}</span>
            <select value={choix} onChange={(e) => setChoix(e.target.value)} aria-label={`Bulletin de ${voix.title}`} className="select select-sm select-ghost bg-base-200 w-full sm:w-56">
                <option value="" disabled>Choisir un candidat</option>
                {candidats.map((c) => <option key={c.id} value={String(c.id)}>{c.nom}</option>)}
                <option value="blanc">Vote blanc</option>
            </select>
            <button type="button" disabled={!choix} onClick={envoyer} className="btn btn-sm btn-primary"><FontAwesomeIcon icon="fa-solid fa-check-to-slot" />Voter</button>
        </li>
    );
}

export default function ElectionPage() {
    const { id } = useParams();
    const [scrutin, setScrutin] = useState(null);
    const [loading, setLoading] = useState(true);
    const [edition, setEdition] = useState(0);
    const [postes, setPostes] = useState([]);
    usePageTitle(scrutin?.title);

    // Postes que la civilisation peut mettre en jeu (formulaire de modification), tant que les paramètres sont modifiables
    const civilisationModifiable = scrutin?.peut_organiser && scrutin.phase === "candidatures" && scrutin.entite.type === "civilisation" ? scrutin.entite.id : null;
    useEffect(() => {
        if (!civilisationModifiable) return;
        let annule = false;
        getCivilisationById(civilisationModifiable)
            .then((data) => postesEnJeu(civilisationModifiable, data.villes ?? []))
            .then((liste) => { if (!annule) setPostes(liste); })
            .catch(() => { });
        return () => { annule = true; };
    }, [civilisationModifiable]);

    useEffect(() => { if (edition) showModalID(EDITION_ID); }, [edition]);

    const charger = useCallback(() => getScrutin(id)
        .then((data) => setScrutin(data.scrutin))
        .catch(() => setScrutin(null))
        .finally(() => setLoading(false)), [id]);

    useEffect(() => { charger(); }, [charger]);

    const btnReturn = { text: "Retour aux élections", icon: "fas fa-arrow-left", class: "btn-ghost bg-base-200 hover:bg-base-300", link: "/elections" };

    let contenu;
    if (loading) {
        contenu = <Skeleton />;
    } else if (!scrutin) {
        contenu = (
            <>
                <TitleH1 text="Scrutin introuvable" icon="fas fa-check-to-slot" btn={btnReturn} />
                <p>Ce scrutin n'existe pas, ou a disparu avec son organisateur.</p>
            </>
        );
    } else {
        const phase = phaseScrutin(scrutin.phase);
        const entite = ENTITES_ELECTIONS[scrutin.entite.type];
        const mode = MODES[scrutin.mode];
        const enVote = scrutin.phase === "vote" || scrutin.phase === "second_tour";
        // Les candidats désistés restent affichés, mais on ne vote plus pour eux
        const candidatsDuTour = scrutin.candidats.filter((c) => !c.desiste && (scrutin.tour !== 2 || c.au_second_tour));
        const participation = scrutin.tour === 2 ? scrutin.participation.tour2 : scrutin.participation.tour1;
        const nomCandidat = Object.fromEntries(scrutin.candidats.map((c) => [c.id, c.nom]));
        const FctScrutin = [{
            id: 2, title: "Modifier", icon: "fas fa-pen", class: "bg-base-200 hover:bg-base-300", connected: true,
            authorisation: scrutin.peut_organiser && scrutin.phase === "candidatures",
            tooltip: { text: "Modifier les paramètres avant l'ouverture du vote", position: "bottom" },
            function: () => setEdition((n) => n + 1),
        }, {
            id: 3, title: "Terminer", icon: "fas fa-flag-checkered", class: "bg-base-200 hover:bg-base-300 text-success", connected: true,
            // Toutes les voix disponibles sont données : inutile d'attendre l'heure de clôture
            authorisation: scrutin.peut_organiser && scrutin.tous_ont_vote,
            tooltip: { text: "Tout le monde a voté : terminer le vote maintenant", position: "bottom" },
            function: async () => {
                const result = await runAction(() => terminerScrutin(scrutin.id), {
                    confirm: {
                        title: scrutin.tour === 2 ? "Terminer le second tour ?" : "Terminer le vote ?",
                        text: scrutin.deux_tours && scrutin.tour === 1
                            ? "Tous les votants ont voté : le dépouillement a lieu maintenant. Sans majorité absolue, le second tour s'ouvre aussitôt."
                            : "Tous les votants ont voté : le dépouillement a lieu maintenant.",
                        button: "Terminer",
                    },
                });
                if (result?.scrutin) setScrutin(result.scrutin);
            },
        }, {
            id: 1, title: "Annuler", icon: "fas fa-ban", class: "bg-base-200 hover:bg-base-300 text-error", connected: true,
            authorisation: scrutin.peut_organiser && !["clos", "annule"].includes(scrutin.phase),
            function: async () => {
                const result = await runAction(() => annulerScrutin(scrutin.id), {
                    confirm: { title: "Annuler ce scrutin ?", text: "Candidatures et votes sont abandonnés ; le scrutin reste visible comme annulé.", button: "Annuler le scrutin" },
                });
                if (result?.scrutin) setScrutin(result.scrutin);
            },
        }];

        contenu = (
            <>
                <TitleH1
                    text={scrutin.title}
                    icon="fas fa-check-to-slot"
                    btn={btnReturn}
                    fonctions={FctScrutin}
                    ariane={[{ label: "Élections", href: "/elections" }, { label: scrutin.title }]}
                />
                {edition ? (
                    <FormModal
                        key={edition}
                        id={EDITION_ID}
                        title="Modifier le scrutin"
                        intro="Les paramètres se modifient jusqu'à l'ouverture du vote ; les candidatures déjà déposées restent."
                        fields={scrutinFields({ entityType: scrutin.entite.type, postes, modification: true })}
                        initialValues={valeursScrutin(scrutin)}
                        submitLabel="Enregistrer"
                        submitIcon="fas fa-check"
                        onSubmit={async (values) => {
                            const result = await modifierScrutin(scrutin.id, corpsScrutin(values));
                            if (result?.scrutin) setScrutin(result.scrutin);
                            alerte({ icon: "success", title: "Succès", text: result?.text ?? "C'est fait." });
                        }}
                    />
                ) : null}

                <div className="flex flex-col gap-3 w-full bg-base-200 rounded-3xl p-4">
                    <div className="flex flex-row flex-wrap items-center gap-2">
                        <span className={`badge ${phase.badge}`}><FontAwesomeIcon icon={phase.icon} />{phase.label}</span>
                        <span className="badge badge-ghost"><FontAwesomeIcon icon={mode.icon} />Vote {mode.label.toLowerCase()}</span>
                        <span className="badge badge-ghost">{scrutin.deux_tours ? "Deux tours" : "Un tour"}</span>
                        <span className="badge badge-ghost">Égalité : {EGALITES[scrutin.egalite]?.label ?? EGALITES.personne.label}</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <InfoLine icon={entite.icon}>
                            {scrutin.entite.lien ? <a href={scrutin.entite.lien} className="link link-hover font-semibold">{scrutin.entite.title}</a> : scrutin.entite.title}
                        </InfoLine>
                        {scrutin.poste ? <InfoLine icon="fa-solid fa-crown">Poste en jeu : <strong>{scrutin.poste.title}</strong></InfoLine> : null}
                        <InfoLine icon="fa-solid fa-users">{CORPS[scrutin.corps]} ({plural(scrutin.votants_count, "voix", "voix")})</InfoLine>
                        <InfoLine icon="fa-solid fa-clock">
                            Vote du {heureScrutin(scrutin.vote_debut)} au {heureScrutin(scrutin.vote_fin)}
                            {scrutin.tour2_fin ? `, second tour jusqu'au ${heureScrutin(scrutin.tour2_fin)}` : ""}
                        </InfoLine>
                        {scrutin.date_rp ? <InfoLine icon="fa-solid fa-hourglass-half">Le {dateRp(scrutin.date_rp)}</InfoLine> : null}
                    </div>
                    <p className="text-sm opacity-80">{mode.texte} Les résultats restent cachés jusqu'à la clôture.</p>
                    {scrutin.description ? <p className="whitespace-pre-line break-words">{scrutin.description}</p> : null}
                    {scrutin.votants_sans_representant.length > 0 && scrutin.phase !== "clos" ? (
                        <p role="note" className="text-sm bg-warning/15 rounded-xl px-3 py-2">
                            Sans représentant dans leur gouvernement, ne peuvent pas voter : {scrutin.votants_sans_representant.join(", ")}.
                        </p>
                    ) : null}
                </div>

                {scrutin.phase === "clos" ? (
                    <section aria-label="Résultat" className="flex flex-col gap-2 w-full bg-base-200 rounded-3xl p-4">
                        <span className="font-bold text-lg flex items-center gap-2">
                            <FontAwesomeIcon icon="fa-solid fa-award" className="text-warning" />
                            {scrutin.elu ? `${scrutin.elu.nom} est élu${scrutin.poste ? ` : ${scrutin.poste.title}` : ""}${scrutin.tirage ? " (tirage au sort)" : ""}` : RESULTATS[scrutin.resultat]}
                        </span>
                        <span className="text-sm opacity-80">
                            Participation : {plural(scrutin.participation.tour1, "votant")}
                            {scrutin.tour === 2 ? `, puis ${plural(scrutin.participation.tour2, "votant")} au second tour` : ""} sur {plural(scrutin.votants_count, "voix", "voix")}.
                        </span>
                        {scrutin.blancs && (scrutin.blancs.tour1 > 0 || scrutin.blancs.tour2 > 0) ? (
                            <span className="text-sm opacity-80">
                                {scrutin.tour === 2
                                    ? `Votes blancs : ${scrutin.blancs.tour1} au premier tour, ${scrutin.blancs.tour2} au second.`
                                    : `${plural(scrutin.blancs.tour1, "vote blanc", "votes blancs")}.`}
                            </span>
                        ) : null}
                    </section>
                ) : null}

                {enVote ? (
                    <section aria-label="Voter" className="flex flex-col gap-2 w-full">
                        <TitleH2 text={scrutin.phase === "second_tour" ? "Voter au second tour" : "Voter"} icon="fas fa-check-to-slot" />
                        <p className="text-sm opacity-80 px-1">Jusqu'au {heureScrutin(finDuVote(scrutin))} · {plural(participation, "voix donnée", "voix données")} sur {scrutin.votants_count}.</p>
                        {scrutin.mes_voix.length === 0 ? (
                            <i className="px-1">Aucun de vos personnages ne vote dans ce scrutin.</i>
                        ) : (
                            <ul className="flex flex-col gap-2 w-full">
                                {scrutin.mes_voix.map((voix) => <Voix key={`${voix.type}-${voix.id}`} scrutin={scrutin} voix={voix} candidats={candidatsDuTour} onDone={setScrutin} />)}
                            </ul>
                        )}
                    </section>
                ) : null}

                <TitleH2 text={`Candidats (${scrutin.candidats.length})`} icon="fas fa-user-tie" />
                {scrutin.candidats.length === 0 ? (
                    <i className="w-full">{scrutin.phase === "candidatures" ? `Personne ne s'est encore présenté. Les candidatures sont ouvertes jusqu'au ${heureScrutin(scrutin.vote_debut)}.` : "Aucun candidat."}</i>
                ) : (
                    <ul className="flex flex-col gap-3 w-full">
                        {scrutin.candidats.map((candidat) => (
                            <Candidat
                                key={candidat.id}
                                candidat={candidat}
                                scrutin={scrutin}
                                elu={scrutin.elu?.id === candidat.id}
                                onDone={setScrutin}
                                retirable={scrutin.phase === "candidatures" && (scrutin.peut_organiser || candidat.user_id === JSON.parse(localStorage.getItem("user") || "null")?.id)}
                                onRetirer={async () => {
                                    const result = await runAction(() => retirerCandidature(scrutin.id, candidat.id), {
                                        confirm: { title: `Retirer la candidature de ${candidat.nom} ?`, button: "Retirer" },
                                    });
                                    if (result?.scrutin) setScrutin(result.scrutin);
                                }}
                                onDesister={async () => {
                                    const result = await runAction(() => desisterCandidat(scrutin.id, candidat.id), {
                                        confirm: {
                                            title: `Désister ${candidat.nom} ?`,
                                            text: `${candidat.nom} reste dans la liste des candidats, mais les voix reçues à ce tour sont annulées et plus personne ne peut voter pour lui : ceux qui l'avaient choisi votent à nouveau. Un désistement ne se reprend pas.`,
                                            button: "Se désister",
                                        },
                                    });
                                    if (result?.scrutin) setScrutin(result.scrutin);
                                }}
                            />
                        ))}
                    </ul>
                )}
                {scrutin.mes_candidats_possibles.length > 0 ? <Candidature scrutin={scrutin} onDone={setScrutin} /> : null}

                {scrutin.bulletins.length > 0 ? (
                    <>
                        <TitleH2 text="Bulletins" icon="fas fa-hand" />
                        <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2 w-full">
                            {scrutin.bulletins.map((bulletin) => (
                                <li key={`${bulletin.tour}-${bulletin.votant_type}-${bulletin.votant_id}-${bulletin.candidat_id}`} className="flex flex-row flex-wrap items-center gap-2 bg-base-200 rounded-xl px-3 py-2 text-sm">
                                    <strong className="break-words">{bulletin.votant_title}</strong>
                                    <FontAwesomeIcon icon="fa-solid fa-arrow-right" className="opacity-60" />
                                    <span className="break-words">{bulletin.candidat_id === null ? <i>Vote blanc</i> : bulletin.annule ? <s>{nomCandidat[bulletin.candidat_id]}</s> : nomCandidat[bulletin.candidat_id]}</span>
                                    {bulletin.annule ? <span className="badge badge-xs badge-error badge-outline">Annulé</span> : null}
                                    {scrutin.tour === 2 ? <span className="badge badge-xs badge-ghost">{bulletin.tour === 2 ? "2d tour" : "1er tour"}</span> : null}
                                </li>
                            ))}
                        </ul>
                    </>
                ) : null}
            </>
        );
    }

    return (
        <>
            <Navbar active="elections" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col items-center justify-center gap-2">{contenu}</div>
            </main>
        </>
    );
}
