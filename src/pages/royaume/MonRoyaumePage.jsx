import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Navbar from "@/components/layout/Navbar";
import Skeleton from "@/components/ui/Skeleton";
import EnTeteFiche from "@/components/ui/EnTeteFiche";
import Blason from "@/components/ui/Blason";
import CopyBtn from "@/components/ui/CopyButton";
import EtatVide from "@/components/ui/EtatVide";
import InfoLine from "@/components/ui/InfoLine";
import TitleH2 from "@/components/ui/TitleH2";
import Parcours from "@/components/home/Parcours";
import DemandesAdhesion from "@/components/membres/DemandesAdhesion";
import TemporaliteRp from "@/components/temps/TemporaliteRp";
import ActionsEnAttente from "@/components/users/ActionsEnAttente";
import UserPersonnages from "@/components/users/UserPersonnages";
import {
    getAlliancesOfCivilisation, getCivilisations, getGuerresOfEntity, getMesDemandesAdhesion, getMesFermes, getMesInvitationsAlliances,
    getPostes, getScoreCivilisation, getScrutins, getTroupesGuerre, retirerDemandeAdhesion,
} from "@/services/api";
import { useSessionUser } from "@/services/session";
import { nombreScore } from "@/config/scoreRp";
import { alerteErreur } from "@/utils/alerteErreur";
import { encreSur, metalSur } from "@/utils/couleurFiche";
import { useParcours } from "@/utils/parcours";
import { DEFAULT_CIVILISATION_ICON, civilisationIcon, useCouleurCivilisation } from "@/utils/useCouleurCivilisation";

// ===== Mon royaume =====
// Page d'accueil du joueur connecté (« / », voir HomePage), aussi à l'adresse /mon-royaume : la civilisation dont il est
// membre, ce qui attend une décision, ses villes, ses guerres et ses personnages. Membre de plusieurs civilisations : un
// sélecteur, dont le choix est retenu dans ce navigateur. Sans civilisation : comment en fonder ou en rejoindre une.
// Chaque bloc se charge de son côté : l'échec de l'un n'empêche pas les autres.

const serverURL = import.meta.env.VITE_SERVER_URL;
// Étapes du parcours que le site sait vérifier : une fois faites, le parcours disparaît (le reste n'est retenu que par le navigateur)
const ETAPES_DU_SITE = ["civilisation", "personnage"];
const CLE_CHOIX = "royaume.civilisation";
const RANGS = { Fondateur: 0, Admin: 1 };
const asList = (value) => (Array.isArray(value) ? value : []);
const pluriel = (n, mot, mots = `${mot}s`) => `${nombreScore(n)} ${n > 1 ? mots : mot}`;

const lireChoix = () => {
    try { return Number(localStorage.getItem(CLE_CHOIX)) || null; } catch { return null; }
};
const retenirChoix = (id) => {
    try { localStorage.setItem(CLE_CHOIX, String(id)); } catch { /* stockage indisponible : choix non retenu */ }
};

// Résultat d'un appel, relu quand la clé change ; undefined tant qu'il charge, null s'il a échoué
function useDonnees(cle, charger) {
    const [lu, setLu] = useState({ cle: null, valeur: undefined });
    useEffect(() => {
        if (cle === null) return undefined;
        let annule = false;
        charger()
            .then((valeur) => { if (!annule) setLu({ cle, valeur }); })
            .catch(() => { if (!annule) setLu({ cle, valeur: null }); });
        return () => { annule = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cle]);
    return lu.cle === cle ? lu.valeur : undefined;
}

export default function MonRoyaumePage() {
    const user = useSessionUser();
    return (
        <>
            <Navbar active="royaume" />
            <main className="container mx-auto p-4">
                {user ? <Royaume key={user.id} user={user} /> : (
                    <div className="flex flex-col gap-4">
                        <h1 className="text-3xl">Mon royaume</h1>
                        <EtatVide
                            icon="fa-solid fa-crown"
                            texte="Connectez-vous pour retrouver votre royaume."
                            aide="Votre civilisation, vos villes, vos personnages et ce qui attend votre décision, sur une seule page."
                            action={{ label: "Se connecter", icon: "fa-solid fa-right-to-bracket", href: "/login" }}
                        />
                    </div>
                )}
            </main>
        </>
    );
}

function Royaume({ user }) {
    const [choix, setChoix] = useState(lireChoix);
    const parcours = useParcours();
    const liste = useDonnees("civilisations", getCivilisations);

    // Celles où il a le plus de pouvoir d'abord
    const miennes = useMemo(() => asList(liste)
        .flatMap(({ civilisation, members }) => {
            const role = asList(members).find((membre) => membre.user_id === user.id)?.role;
            return role && civilisation ? [{ civilisation, role }] : [];
        })
        .sort((a, b) => (RANGS[a.role] ?? 2) - (RANGS[b.role] ?? 2) || a.civilisation.title.localeCompare(b.civilisation.title, "fr")), [liste, user.id]);
    const courante = miennes.find(({ civilisation }) => civilisation.id === choix) ?? miennes[0];

    const choisir = (id) => {
        setChoix(id);
        retenirChoix(id);
    };

    return (
        <div className="flex flex-col gap-6">
            {/* Date du jour dans le RP et règle du temps, comme sur l'accueil du site */}
            <TemporaliteRp />
            {liste === undefined ? <Skeleton /> : liste === null ? (
                <>
                    <h1 className="text-3xl">Mon royaume</h1>
                    <div role="alert" className="alert alert-error alert-soft rounded-2xl">
                        <FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" />
                        <span>Impossible de charger vos civilisations pour l'instant.</span>
                        <button type="button" className="btn btn-sm" onClick={() => window.location.reload()}>Réessayer</button>
                    </div>
                </>
            ) : (
                <>
                    {miennes.length > 1 ? (
                        <div role="group" aria-label="Mes civilisations" className="flex flex-wrap gap-2">
                            {miennes.map(({ civilisation }) => (
                                <button key={civilisation.id} type="button" aria-pressed={civilisation === courante.civilisation} onClick={() => choisir(civilisation.id)}
                                    className={`btn btn-sm rounded-3xl ${civilisation === courante.civilisation ? "btn-secondary" : "bg-base-200"}`}>
                                    {civilisation.title}
                                </button>
                            ))}
                        </div>
                    ) : null}
                    {courante ? <Civilisation key={courante.civilisation.id} {...courante} /> : <SansCivilisation />}
                </>
            )}

            <UserPersonnages userId={user.id} own className="w-full" />
            {/* Nouveau joueur : les étapes qui restent */}
            {!parcours.chargement && parcours.etapes.some((etape) => ETAPES_DU_SITE.includes(etape.id) && !etape.fait) ? (
                <div className="flex flex-col items-center gap-4 mt-4">
                    <Parcours parcours={parcours} className="w-full" />
                    <CopyBtn text="Copier l'IP du serveur" textCopy={serverURL} icon={<FontAwesomeIcon icon="fa-solid fa-network-wired" />} classes="btn btn-sm"
                        style={{}} tooltip={{ text: `Adresse du serveur : ${serverURL}`, position: "top" }} onCopy={parcours.copierIp} />
                </div>
            ) : null}
        </div>
    );
}

function SansCivilisation() {
    const [demandes, setDemandes] = useState([]);

    useEffect(() => {
        let annule = false;
        getMesDemandesAdhesion().then((liste) => { if (!annule) setDemandes(asList(liste)); }).catch(() => { });
        return () => { annule = true; };
    }, []);

    const retirer = async (demande) => {
        try {
            await retirerDemandeAdhesion(demande.id);
            setDemandes((liste) => liste.filter((item) => item.id !== demande.id));
        } catch (error) {
            alerteErreur("Retrait de la demande impossible", error);
        }
    };

    return (
        <>
            <h1 className="text-3xl">Mon royaume</h1>
            <ActionsEnAttente />
            <EtatVide
                icon="fa-solid fa-crown"
                texte="Vous n'avez pas encore de royaume."
                aide="Fondez votre civilisation, ou demandez à en rejoindre une depuis sa page : elle s'affichera ici."
                action={{ label: "Fonder ou rejoindre une civilisation", icon: "fa-solid fa-flag", href: "/civilisations" }}
            />
            {demandes.length ? (
                <section className="flex flex-col gap-2">
                    <TitleH2 text="Mes demandes d'adhésion" icon="fa-solid fa-hourglass-half" />
                    <ul className="flex flex-col gap-2">
                        {demandes.map((demande) => (
                            <li key={demande.id} className="flex flex-wrap items-center gap-3 bg-base-200 rounded-2xl p-3">
                                <span className="flex-1 min-w-0">
                                    <a href={`/civilisation/${demande.civilisation_id}`} className="font-semibold link link-hover">
                                        {demande.civilisation ?? "Civilisation"}
                                    </a>
                                    <span className="text-sm opacity-70"> · en attente de la réponse de ses dirigeants</span>
                                </span>
                                <button type="button" className="btn btn-sm btn-ghost bg-base-100" onClick={() => retirer(demande)}>Retirer</button>
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}
        </>
    );
}

// Raccourcis de la grande carte : les onglets de la fiche de la civilisation
const RACCOURCIS = [
    { ancre: "villes", icon: "fa-solid fa-city", text: "Villes" },
    { ancre: "economie", icon: "fa-solid fa-coins", text: "Économie" },
    { ancre: "politique", icon: "fa-solid fa-landmark", text: "Politique" },
    { ancre: "diplomatie", icon: "fa-solid fa-handshake", text: "Diplomatie" },
    { ancre: "personnages", icon: "fa-solid fa-masks-theater", text: "Personnages" },
];

function Civilisation({ civilisation, role }) {
    const { id } = civilisation;
    const dirigeant = role in RANGS;
    const couleur = useCouleurCivilisation(id, civilisation.color ?? null);

    const score = useDonnees(`score-${id}`, () => getScoreCivilisation(id));
    const alliances = useDonnees(`alliances-${id}`, () => getAlliancesOfCivilisation(id));
    // Guerres en cours, avec les troupes de la civilisation (un camp invisible n'en montre aucune)
    const guerres = useDonnees(`guerres-${id}`, async () => {
        const enCours = asList(await getGuerresOfEntity("civilisation", id)).filter(({ guerre }) => guerre.status === "en_cours");
        return Promise.all(enCours.map(async ({ guerre, camps }) => {
            const troupes = await getTroupesGuerre(guerre.id).catch(() => null);
            const siennes = Object.values(troupes?.troupes ?? {}).flatMap(asList).filter((t) => t.status === "mobilisee" && t.civilisation?.id === id);
            const levee = asList(troupes?.levees).find((l) => l.civilisation.id === id);
            return {
                guerre,
                engagee: Object.values(camps).flat().some((b) => b.status === "engage" && b.entite.type === "civilisation" && b.entite.id === id),
                troupes: siennes.length,
                soldats: siennes.reduce((total, t) => total + t.effectif, 0),
                disponibles: levee ? levee.villes.reduce((total, ville) => total + ville.disponibles, 0) : null,
            };
        }));
    });

    const villes = score ? [...score.villes].sort((a, b) => Number(Boolean(b.is_capital)) - Number(Boolean(a.is_capital)) || a.title.localeCompare(b.title, "fr")) : [];
    const encre = encreSur(couleur);
    const voile = encre === "#ffffff" ? "bg-white/15 hover:bg-white/25" : "bg-black/10 hover:bg-black/20";
    const fiche = `/civilisation/${id}`;

    return (
        <>
            <EnTeteFiche
                couleur={couleur}
                embleme={<Blason champ={couleur} meuble={metalSur(couleur)} contour={metalSur(couleur)} icon={civilisationIcon(civilisation)} iconFallback={DEFAULT_CIVILISATION_ICON} largeur={88} />}
                surtitre={`Mon royaume · ${role}`}
                titre={<a href={fiche} className="hover:underline">{civilisation.title}</a>}
                infos={(
                    <>
                        {score ? (
                            <>
                                <InfoLine icon="fa-solid fa-people-group">{pluriel(Math.floor(score.total.UC), "habitant")}</InfoLine>
                                <InfoLine icon="fa-solid fa-chess-knight">{pluriel(Math.floor(score.total.UM), "soldat")}</InfoLine>
                                <InfoLine icon="fa-solid fa-city">{pluriel(villes.length, "ville")}</InfoLine>
                            </>
                        ) : null}
                    </>
                )}
            >
                <nav aria-label="Raccourcis de la civilisation" className="flex flex-wrap gap-2">
                    {RACCOURCIS.map(({ ancre, icon, text }) => (
                        <a key={ancre} href={`${fiche}#${ancre}`} className={`btn btn-sm border-0 shadow-none rounded-3xl ${voile}`} style={{ color: encre }}>
                            <FontAwesomeIcon icon={icon} />
                            {text}
                        </a>
                    ))}
                </nav>
            </EnTeteFiche>

            <ActionsEnAttente />
            <ATraiter id={id} fiche={fiche} dirigeant={dirigeant} score={score} />
            {dirigeant ? <DemandesAdhesion civilisationId={id} /> : null}

            <section className="flex flex-col gap-3">
                <TitleH2 text="Mes villes" icon="fa-solid fa-city" />
                {score === undefined ? <VillesEnChargement /> : score === null ? (
                    <p className="italic opacity-70">Impossible de charger les villes pour l'instant.</p>
                ) : villes.length ? (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {villes.map((ville) => (
                            <li key={ville.id}>
                                <a href={`${fiche}/ville/${ville.id}`} className="flex flex-col gap-1 h-full bg-base-200 hover:bg-base-300 transition-colors rounded-2xl p-3 border-l-4" style={{ borderColor: couleur }}>
                                    <span className="flex flex-wrap items-center gap-2">
                                        <span className="font-semibold break-words min-w-0">{ville.title}</span>
                                        {ville.is_capital ? <span className="badge badge-sm badge-primary">Capitale</span> : null}
                                    </span>
                                    <span className="text-sm opacity-70">
                                        {pluriel(Math.floor(ville.UC), "habitant")} · {pluriel(Math.floor(ville.UM_retenues), "soldat")} · {pluriel(ville.batiments, "bâtiment")}
                                    </span>
                                </a>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <EtatVide icon="fa-solid fa-city" texte="Aucune ville pour l'instant."
                        aide={dirigeant ? "Fondez la première depuis la fiche de votre civilisation." : "Ses dirigeants fonderont la première."}
                        action={dirigeant ? { label: "Fonder une ville", icon: "fa-solid fa-plus", href: `${fiche}#villes` } : null} />
                )}
            </section>

            {guerres?.length ? (
                <section className="flex flex-col gap-3">
                    <TitleH2 text="Guerres et troupes" icon="fa-solid fa-shield-halved" />
                    <ul className="flex flex-col gap-2">
                        {guerres.map(({ guerre, engagee, troupes, soldats, disponibles }) => (
                            <li key={guerre.id}>
                                <Ligne icon="fa-solid fa-shield-halved" href={`/guerre/${guerre.id}#troupes`} texte={guerre.title}
                                    detail={!engagee ? "Votre civilisation est appelée, mais pas engagée" : [
                                        troupes ? `${pluriel(troupes, "troupe levée", "troupes levées")}, ${pluriel(soldats, "soldat")}` : "Aucune troupe levée",
                                        disponibles === null ? null : `${pluriel(disponibles, "soldat")} encore disponible${disponibles > 1 ? "s" : ""}`,
                                    ].filter(Boolean).join(" · ")} />
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}

            {alliances?.length ? (
                <section className="flex flex-col gap-3">
                    <TitleH2 text="Alliances" icon="fa-solid fa-handshake" />
                    <div className="flex flex-wrap gap-2">
                        {alliances.map(({ alliance, role: rang }) => (
                            <a key={alliance.id} href={`/alliance/${alliance.id}`} className="flex items-center gap-2 bg-base-200 hover:bg-base-300 transition-colors rounded-full px-3 py-1.5">
                                {alliance.title}
                                <span className="badge badge-sm badge-ghost">{rang}</span>
                            </a>
                        ))}
                    </div>
                </section>
            ) : null}
        </>
    );
}

// Tuiles vides à la taille de celles des villes : la page ne bouge pas quand elles arrivent
function VillesEnChargement() {
    return (
        <div role="status" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <span className="sr-only">Chargement des villes…</span>
            {["w-28", "w-36", "w-24"].map((largeur) => (
                <div key={largeur} aria-hidden="true" className="flex flex-col gap-1 bg-base-200 rounded-2xl p-3 border-l-4 border-base-300">
                    <span className="flex items-center h-6"><span className={`skeleton h-4 ${largeur}`} /></span>
                    <span className="flex items-center h-5"><span className="skeleton h-3 w-48 max-w-full" /></span>
                </div>
            ))}
        </div>
    );
}

function Ligne({ icon, texte, detail, href }) {
    return (
        <a href={href} className="flex items-center gap-3 bg-base-200 hover:bg-base-300 transition-colors rounded-2xl p-3">
            <FontAwesomeIcon icon={icon} className="text-primary w-5" />
            <span className="flex flex-col flex-1 min-w-0">
                <span className="break-words">{texte}</span>
                {detail ? <span className="text-sm opacity-70 break-words">{detail}</span> : null}
            </span>
            <FontAwesomeIcon icon="fa-solid fa-chevron-right" className="opacity-50" />
        </a>
    );
}

// Ce qui demande une action et n'est pas déjà dans ActionsEnAttente (appels aux armes, votes, modération) ni dans les
// demandes d'adhésion : invitations d'alliance, fermes à corriger, scrutins, postes vacants, items en manque.
function ATraiter({ id, fiche, dirigeant, score }) {
    const fermes = useDonnees("fermes", getMesFermes);
    const invitations = useDonnees("invitations", getMesInvitationsAlliances);
    const scrutins = useDonnees(`scrutins-${id}`, () => getScrutins("civilisation", id));
    const postes = useDonnees(dirigeant ? `postes-${id}` : null, () => getPostes("civilisation", id));

    const enCours = asList(scrutins).filter((s) => !["clos", "annule"].includes(s.phase));
    const enJeu = new Set(enCours.map((s) => s.poste?.id).filter(Boolean));
    const vacants = asList(postes).filter((poste) => !poste.personnage && !enJeu.has(poste.id));
    const manques = asList(score?.alertes);

    const lignes = [
        ...asList(invitations).map((invitation) => ({
            cle: `invitation-${invitation.id}`, icon: "fa-solid fa-envelope", href: `/alliance/${invitation.alliance.id}`,
            texte: invitation.direction === "invitation"
                ? `${invitation.civilisation.title} est invitée dans l'alliance ${invitation.alliance.title}`
                : `${invitation.civilisation.title} demande à rejoindre l'alliance ${invitation.alliance.title}`,
        })),
        ...asList(fermes).filter((ferme) => ferme.status === "a_corriger").map((ferme) => ({
            cle: `ferme-${ferme.id}`, icon: "fa-solid fa-wheat-awn", href: "/fermes", texte: `Ferme à mettre en conformité : ${ferme.title}`, detail: ferme.decision_note,
        })),
        ...enCours.map((scrutin) => ({
            cle: `scrutin-${scrutin.id}`, icon: "fa-solid fa-check-to-slot", href: `/election/${scrutin.id}`, texte: `Scrutin : ${scrutin.title}`,
            detail: scrutin.phase === "candidatures" ? "Candidatures ouvertes" : scrutin.phase === "second_tour" ? "Second tour en cours" : "Vote en cours",
        })),
        ...(vacants.length ? [{
            cle: "postes", icon: "fa-solid fa-landmark", href: `${fiche}#politique`,
            texte: vacants.length > 1 ? `${vacants.length} postes du gouvernement sont vacants` : `Le poste « ${vacants[0].title} » est vacant`,
            detail: vacants.length > 1 ? vacants.map((poste) => poste.title).join(", ") : "Nommez un titulaire, ou ouvrez un scrutin",
        }] : []),
        ...(manques.length ? [{
            cle: "manques", icon: "fa-solid fa-boxes-stacked", href: `${fiche}#economie`,
            texte: manques.length > 1 ? `${manques.length} productions ou réceptions ne sont pas servies normalement` : "Une production ou réception n'est pas servie normalement",
            detail: [...new Set(manques.map((alerte) => `${alerte.nom} (${alerte.label})`))].slice(0, 4).join(", ") + (manques.length > 4 ? "…" : ""),
        }] : []),
    ];
    if (!lignes.length) return null;

    return (
        <section id="a-traiter" className="flex flex-col gap-3 scroll-mt-24">
            <TitleH2 text={`À suivre (${lignes.length})`} icon="fa-solid fa-bell" />
            <ul className="flex flex-col gap-2">
                {lignes.map(({ cle, ...ligne }) => <li key={cle}><Ligne {...ligne} /></li>)}
            </ul>
        </section>
    );
}
